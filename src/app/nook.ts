import { createAudioEngine } from '../audio/engine';
import type { Mood } from '../audio/mix';
import { PRESETS, type RunningPhase, type TimerConfig } from '../core/timer/timer';
import {
  DEFAULT_SETTINGS,
  NookDatabase,
  openCheckIn,
  runningSession,
  summarize,
  type DaySummary,
  type Settings,
} from '../data/db';
import { addRating } from '../insights/soundTest';
import { openFloatingWindow } from '../pip/floatingWindow';
import { text } from '../ui/strings';
import {
  alertPermission,
  askForAlerts,
  closeAlert,
  showAlert,
  type AlertPermission,
} from './alerts';
import { startMetronome } from './metronome';
import { createSession, type SessionView } from './session';
import { claimTab } from './singleTab';
import { mixFor, soundNow } from './sound';
import { testRound, type TestRound } from './testRound';
import { createWellbeing, NO_WELLBEING, type WellbeingState } from './wellbeing';

export type Notice = 'slept' | 'notSaved' | 'soundFailed' | 'newSounds';

export interface NookState extends WellbeingState {
  status: 'loading' | 'ready' | 'otherTab';
  view: SessionView;
  settings: Settings;
  today: DaySummary;
  alerts: AlertPermission;
  /** Counts up once a minute, so that the sky around the house is looked at again. */
  minute: number;
  floating: Window | null;
  notice: Notice | null;
  /** The sound being tried out while no session runs. */
  listening: Mood | null;
  /** True after a reload, when the browser keeps sound off until the next click. */
  soundWaiting: boolean;
  /** Set for focus rounds that belong to a sound test. */
  testRound: TestRound | null;
  /** The one-tap question after such a round. */
  askFocus: boolean;
}

const MINUTE = 60_000;
const FLOATING_SIZE = { width: 320, height: 340 };

export function timerConfig({ rhythm, custom }: Settings): TimerConfig {
  if (rhythm !== 'custom') return PRESETS[rhythm];
  return {
    focusMs: custom.focus * MINUTE,
    breakMs: custom.rest * MINUTE,
    longBreakMs: custom.longRest * MINUTE,
    roundsBeforeLongBreak: 4,
  };
}

/** Connects the timer to sound, alerts, storage and the floating window. */
export function createNook() {
  const db = new NookDatabase();
  const audio = createAudioEngine(Date.now() % 100_000);
  const listeners = new Set<() => void>();
  let stopBeats: (() => void) | undefined;
  let session: ReturnType<typeof createSession> | undefined;
  let state: NookState = {
    status: 'loading',
    view: { timer: { phase: 'idle' }, remainingSeconds: 0, canExtend: false },
    settings: DEFAULT_SETTINGS,
    today: { focusRounds: 0, focusMinutes: 0, breaksTaken: 0, breaksOffered: 0 },
    alerts: alertPermission(),
    minute: 0,
    floating: null,
    notice: null,
    listening: null,
    soundWaiting: false,
    testRound: null,
    askFocus: false,
    ...NO_WELLBEING,
  };
  /** "5 more minutes" from a break continues the round, so its test sound stays. */
  let extending = false;

  /** When the open phase began. A kept check-in belongs to the break with this start. */
  let phaseStart: number | undefined;

  /** Keeps the open check-in for a reload, or forgets it once it is closed. */
  function keepCheckIn() {
    const { checkIn: draft, view } = state;
    const { timer } = view;
    if (!draft || timer.phase === 'idle' || phaseStart === undefined) openCheckIn.save(null);
    else openCheckIn.save({ round: timer.round, breakStartedAt: phaseStart, draft });
  }

  function set(change: Partial<NookState>) {
    state = { ...state, ...change };
    if ('checkIn' in change) keepCheckIn();
    for (const listener of listeners) listener();
  }

  function lookOutside() {
    const minute = Math.floor(Date.now() / 60_000);
    if (minute !== state.minute) set({ minute });
  }

  const saving = (work: Promise<unknown>) => work.catch(() => set({ notice: 'notSaved' }));

  function playFor(fadeSeconds: number) {
    const mood = soundNow(state.view.timer, state.listening, state.breather !== null);
    const mix = mood ? mixFor(state.settings, mood, state.testRound?.preset) : null;
    audio.play(mix, mood ?? 'focus', fadeSeconds).catch(() => set({ notice: 'soundFailed' }));
  }

  /** The same question again, but only in the break it was asked in. */
  function restoreCheckIn() {
    const kept = openCheckIn.load();
    const { timer } = state.view;
    const sameBreak =
      (timer.phase === 'break' || timer.phase === 'longBreak') &&
      kept?.round === timer.round &&
      kept.breakStartedAt === phaseStart;
    if (kept && sameBreak && state.settings.checkIns) wellbeing.restore(kept.draft);
    else openCheckIn.save(null);
  }

  async function refreshToday() {
    const midnight = new Date();
    midnight.setHours(0, 0, 0, 0);
    set({ today: summarize(await db.sessionsSince(midnight.getTime())) });
  }

  const wellbeing = createWellbeing({
    db,
    get: () => state,
    set(change) {
      const breathing = state.breather !== null;
      set(change);
      if (breathing !== (state.breather !== null)) playFor(3);
    },
    notSaved: () => set({ notice: 'notSaved' }),
    pause() {
      audio.unlock();
      session?.pause();
    },
  });

  /** A test that began with older sounds ends, and says so. */
  async function endOutdatedTests() {
    const ended = await db.endOutdatedSoundTests(Date.now()).catch(() => false);
    if (ended) set({ notice: 'newSounds' });
  }

  async function beginRound() {
    const running = await db.currentSoundTest().catch(() => undefined);
    set({ testRound: testRound(running) });
  }

  function onPhase(phase: RunningPhase, automatic: boolean) {
    const round = state.testRound;
    const askFocus = phase !== 'focus' && automatic && round !== null && !round.rated;
    set({ askFocus });
    wellbeing.phaseStarted(phase, askFocus);
    // The new round's sound has to be known before it starts to play.
    if (phase === 'focus' && !extending) void beginRound().then(() => playFor(automatic ? 10 : 2));
    else playFor(automatic ? 10 : 2);
    if (automatic) {
      audio.ring(phase === 'focus' ? 'focus' : 'rest');
      showAlert(text.alert[phase], phase !== 'focus');
    } else {
      closeAlert();
    }
  }

  async function activate() {
    const settings = await db.loadSettings().catch(() => DEFAULT_SETTINGS);
    audio.setVolume(settings.volume);
    await endOutdatedTests();
    const saved = runningSession.load();
    session = createSession({
      now: () => Date.now(),
      config: () => timerConfig(state.settings),
      saved,
      onChange: (view, running) => {
        phaseStart = running.open?.startedAt;
        set({ view });
        runningSession.save(running);
      },
      onPhase,
      onInterrupted: () => {
        wellbeing.ended();
        set({ askFocus: false, testRound: null });
        playFor(1);
        set({ notice: 'slept' });
      },
      onLog: (log) => void saving(db.addSession(log, Date.now()).then(refreshToday)),
    });
    if (session.view().timer.phase === 'focus') await beginRound();
    set({ status: 'ready', settings, view: session.view(), soundWaiting: saved !== undefined });
    phaseStart = saved?.open.startedAt;
    restoreCheckIn();
    stopBeats = startMetronome(() => {
      session?.beat();
      wellbeing.beat();
      audio.tick();
      lookOutside();
    });
    await saving(refreshToday());
  }

  function deactivate() {
    stopBeats?.();
    stopBeats = undefined;
    set({ listening: null, askFocus: false, testRound: null, ...NO_WELLBEING });
    void audio.play(null, 'focus', 0.3);
    closeAlert();
    state.floating?.close();
    // The tab that took over runs its own session, so this one must not come back after a reload.
    if (session) runningSession.save({ timer: { phase: 'idle' } });
    session = undefined;
    set({ status: 'otherTab' });
  }

  const tab = claimTab((isActiveTab) => {
    if (isActiveTab) void activate();
    else deactivate();
  });

  async function float() {
    const floating = await openFloatingWindow(FLOATING_SIZE);
    if (!floating || floating === state.floating) return;
    floating.addEventListener('pagehide', () => set({ floating: null }));
    set({ floating });
  }

  function change(update: Partial<Settings>) {
    if (update.checkIns === false) wellbeing.closeCheckIn(false);
    const settings = { ...state.settings, ...update };
    set({ settings });
    if (update.volume !== undefined) audio.setVolume(update.volume);
    if (update.focusMix || update.breakMix) {
      // A new preset fades gently; a slider follows the hand.
      const picked = [update.focusMix, update.breakMix].some((m) => m && m.preset !== 'custom');
      playFor(picked ? 2 : 0.3);
    }
    void saving(db.saveSettings(settings, Date.now()));
  }

  return {
    db,
    wellbeing,
    change,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getState: () => state,
    takeOver: tab.takeOver,
    float,

    start() {
      audio.unlock();
      if (state.settings.floatOnStart) void float();
      set({ notice: null, soundWaiting: false, listening: null });
      session?.start();
      // Missing on addresses that a browser does not call secure.
      void navigator.storage?.persist();
    },
    stop() {
      session?.stop();
      wellbeing.ended();
      set({ askFocus: false, testRound: null });
      playFor(1);
      closeAlert();
    },
    skip: () => session?.skip(),
    /** The current phase from its beginning, running or paused as it was. */
    reset() {
      session?.reset();
      // The phase has a new start, and an open question belongs to it.
      keepCheckIn();
    },
    extend() {
      extending = state.view.timer.phase !== 'focus';
      session?.extend();
      extending = false;
    },
    pause() {
      session?.pause();
      playFor(1);
    },
    resume() {
      audio.unlock();
      session?.resume();
      set({ soundWaiting: false });
      playFor(2);
    },
    turnSoundOn() {
      audio.unlock();
      set({ soundWaiting: false });
      playFor(2);
    },
    /** Starts or stops trying out a sound. Only offered while no session runs. */
    listen(mood: Mood) {
      audio.unlock();
      set({ listening: state.listening === mood ? null : mood, soundWaiting: false });
      playFor(1);
    },
    async allowAlerts() {
      set({ alerts: await askForAlerts() });
    },
    pauseCheckIns: () => change({ checkIns: false }),
    /** The one tap after a sound test round. Null skips it, and the same sound comes again. */
    async rateFocus(rating: number | null) {
      const round = state.testRound;
      set({ askFocus: false });
      if (rating === null || !round) return;
      set({ testRound: { ...round, rated: true } });
      await saving(
        db.currentSoundTest().then(async (running) => {
          if (running?.id !== round.testId) return;
          await db.saveSoundTest(addRating(running, rating, Date.now()));
        }),
      );
    },
    /** Call after stored data was imported or deleted. */
    async dataReplaced() {
      const settings = await db.loadSettings();
      await endOutdatedTests();
      const running = await db.currentSoundTest();
      // A round keeps its sound only while its own test is still running.
      const round = state.testRound?.testId === running?.id ? state.testRound : null;
      // Dropped unsaved: it must not be written back into data that was just replaced.
      set({ checkIn: null });
      wellbeing.ended();
      set({ settings, testRound: round, askFocus: state.askFocus && round !== null });
      audio.setVolume(settings.volume);
      playFor(2);
      await refreshToday();
    },
    dismissNotice: () => set({ notice: null }),
  };
}

export type Nook = ReturnType<typeof createNook>;
