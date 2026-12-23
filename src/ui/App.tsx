import { lazy, Suspense, useCallback, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import type { Nook, NookState } from '../app/nook';
import { mixFor, musicHeard, soundNow } from '../app/sound';
import {
  CHANNELS,
  FOCUS_PRESET_IDS,
  FOCUS_PRESETS,
  REST_PRESET_IDS,
  REST_PRESETS,
  type Mix,
  type MixChoice,
  type Mood as SoundMood,
} from '../audio/mix';
import { breathAt } from '../checkins/breathing';
import type { Mood } from '../scene/mood';
import { canFloat } from '../pip/floatingWindow';
import type { View } from '../scene/view';
import { Breather } from './Breather';
import { CheckIn, FocusRating, SupportLine } from './CheckIn';
import { clock } from './clock';
import { MenuButton, MenuPanel } from './game/menu';
import { offersExtension, TimerBar } from './game/TimerBar';
import { MovementLine, useLessMotion } from './Movement';
import { Room } from './Room';
import { text } from './strings';

const Patterns = lazy(() =>
  import('./patterns/Patterns').then((module) => ({ default: module.Patterns })),
);
const MOTIONS = ['system', 'on', 'still'] as const;

const RHYTHMS = ['classic', 'deep', 'custom'] as const;
const NOISES = ['brown', 'pink', 'white'] as const;
/** The scene shows that a break is near during the last minute of focus. */
const ENDING_SOON_SECONDS = 60;
/** From this many drawn rows on, there is earth enough under the house for the taller timer box. */
const TALL_BAR_ROWS = 262;
const CUSTOM_LIMITS = { focus: 180, rest: 60, longRest: 60 } as const;

type Props = { nook: Nook; state: NookState };

const moodOf = ({ view: { timer } }: NookState): Mood =>
  timer.phase === 'idle' ? 'idle' : timer.phase === 'focus' ? 'focus' : 'rest';

function Volume({ nook, state }: Props) {
  return (
    <label className="volume">
      <span>{text.volume}</span>
      <input
        type="range"
        min="0"
        max="100"
        step="1"
        value={Math.round(state.settings.volume * 100)}
        onChange={(e) => nook.change({ volume: Number(e.target.value) / 100 })}
      />
    </label>
  );
}

/** Countdown and buttons of the floating window. */
function Session({ nook, state }: Props) {
  const { timer, remainingSeconds } = state.view;
  if (timer.phase === 'idle') {
    return (
      <button className="primary" onClick={nook.start}>
        {text.start}
      </button>
    );
  }
  const paused = timer.pausedRemainingMs !== null;
  const resting = timer.phase !== 'focus';
  return (
    <section className="session">
      <h2 aria-live="polite">{paused ? text.paused : text.phase[timer.phase]}</h2>
      <p className="clock" role="timer">
        {clock(remainingSeconds)}
      </p>
      <p className="hint">{text.hint[timer.phase]}</p>
      {!resting && state.testRound && (
        <p className="testing">{text.soundTest.playing(text.presets[state.testRound.preset])}</p>
      )}
      <div className="buttons">
        <button onClick={paused ? nook.resume : nook.pause}>
          {paused ? text.resume : text.pause}
        </button>
        {offersExtension(state.view) && <button onClick={nook.extend}>{text.extend}</button>}
        <button onClick={nook.skip}>{resting ? text.skipBreak : text.skipFocus}</button>
      </div>
    </section>
  );
}

function Choices<T extends string>(props: {
  legend: string;
  name: string;
  options: readonly T[];
  labels: Record<T, string>;
  value: T;
  onPick: (value: T) => void;
  note?: string;
}) {
  return (
    <fieldset>
      <legend>{props.legend}</legend>
      <div className="choices">
        {props.options.map((option) => (
          <label key={option}>
            <input
              type="radio"
              name={props.name}
              checked={props.value === option}
              onChange={() => props.onPick(option)}
            />
            <span>{props.labels[option]}</span>
          </label>
        ))}
      </div>
      {props.note && <p className="note">{props.note}</p>}
    </fieldset>
  );
}

function SoundPicker<P extends keyof typeof text.presets>(
  props: Props & {
    mood: SoundMood;
    legend: string;
    ids: readonly P[];
    presets: Record<P, Mix>;
    choice: MixChoice<P>;
    onChange: (choice: MixChoice<P>) => void;
  },
) {
  const { nook, state, mood, choice, onChange } = props;
  const listening = state.listening === mood;
  const custom = (change: Partial<Mix>) => onChange({ ...choice, ...change, preset: 'custom' });
  return (
    <fieldset>
      <legend>{props.legend}</legend>
      <div className="choices">
        {props.ids.map((id) => (
          <label key={id}>
            <input
              type="radio"
              name={mood}
              checked={choice.preset === id}
              // The pulse is a separate switch, so a new preset keeps it.
              onChange={() => onChange({ ...props.presets[id], pulse: choice.pulse, preset: id })}
            />
            <span>{text.presets[id]}</span>
          </label>
        ))}
        {choice.preset === 'custom' && <span className="custom-mix">{text.presets.custom}</span>}
      </div>
      <p className="note">{text.presetNotes[choice.preset as P | 'custom']}</p>
      {state.view.timer.phase === 'idle' && (
        <button className="listen" aria-pressed={listening} onClick={() => nook.listen(mood)}>
          {listening ? text.listenStop : text.listen}
        </button>
      )}
      <details className="mix">
        <summary>{text.adjust}</summary>
        {CHANNELS.map((channel) => (
          <label className="slider" key={channel}>
            <span>{text.channels[channel]}</span>
            <input
              type="range"
              min="0"
              max="100"
              step="5"
              value={Math.round(choice.levels[channel] * 100)}
              onChange={(e) =>
                custom({
                  levels: { ...choice.levels, [channel]: Number(e.target.value) / 100 },
                })
              }
            />
          </label>
        ))}
        <Choices
          legend={text.noiseKind}
          name={`${mood}-noise`}
          options={NOISES}
          labels={text.noiseKinds}
          value={choice.noise}
          onPick={(noise) => custom({ noise })}
          note={text.noiseNotes[choice.noise]}
        />
        {mood === 'focus' && (
          <div>
            <label className="check">
              <input
                type="checkbox"
                checked={choice.pulse}
                onChange={(e) => onChange({ ...choice, pulse: e.target.checked })}
              />
              <span>{text.pulse}</span>
            </label>
            <p className="note">{text.pulseNote}</p>
          </div>
        )}
      </details>
    </fieldset>
  );
}

function SettingsPanel({ nook, state }: Props) {
  const { settings, alerts } = state;
  return (
    <section className="panel">
      <Choices
        legend={text.rhythm}
        name="rhythm"
        options={RHYTHMS}
        labels={text.rhythms}
        value={settings.rhythm}
        onPick={(rhythm) => nook.change({ rhythm })}
      />
      {settings.rhythm === 'custom' && (
        <div className="custom">
          {(['focus', 'rest', 'longRest'] as const).map((key) => (
            <label key={key}>
              <span>{text.custom[key]}</span>
              <input
                type="number"
                min="1"
                max={CUSTOM_LIMITS[key]}
                value={settings.custom[key]}
                onChange={(e) => {
                  const typed = Math.round(Number(e.target.value)) || 1;
                  const minutes = Math.min(CUSTOM_LIMITS[key], Math.max(1, typed));
                  nook.change({ custom: { ...settings.custom, [key]: minutes } });
                }}
              />
            </label>
          ))}
        </div>
      )}
      <SoundPicker
        nook={nook}
        state={state}
        mood="focus"
        legend={text.focusSound}
        ids={FOCUS_PRESET_IDS}
        presets={FOCUS_PRESETS}
        choice={settings.focusMix}
        onChange={(focusMix) => nook.change({ focusMix })}
      />
      <SoundPicker
        nook={nook}
        state={state}
        mood="rest"
        legend={text.breakSound}
        ids={REST_PRESET_IDS}
        presets={REST_PRESETS}
        choice={settings.breakMix}
        onChange={(breakMix) => nook.change({ breakMix })}
      />
      <Choices
        legend={text.motion}
        name="motion"
        options={MOTIONS}
        labels={text.motions}
        value={settings.motion}
        onPick={(motion) => nook.change({ motion })}
      />
      <div>
        <label className="check">
          <input
            type="checkbox"
            checked={settings.checkIns}
            onChange={(e) => nook.change({ checkIns: e.target.checked })}
          />
          <span>{text.checkIns}</span>
        </label>
        <p className="note">{text.checkInsNote}</p>
      </div>
      <div>
        <Volume nook={nook} state={state} />
        <p className="note">{text.volumeTip}</p>
      </div>
      {canFloat() ? (
        <label className="check">
          <input
            type="checkbox"
            checked={settings.floatOnStart}
            onChange={(e) => nook.change({ floatOnStart: e.target.checked })}
          />
          <span>{text.floatOnStart}</span>
        </label>
      ) : (
        <p className="note">{text.noFloat}</p>
      )}
      {alerts === 'default' && (
        <button onClick={() => void nook.allowAlerts()}>{text.alertsAsk}</button>
      )}
      {alerts === 'granted' && <p className="note">{text.alertsOn}</p>}
      {alerts === 'denied' && <p className="note">{text.alertsBlocked}</p>}
    </section>
  );
}

function Today({ today }: { today: NookState['today'] }) {
  const empty = today.focusMinutes === 0 && today.focusRounds === 0 && today.breaksOffered === 0;
  return (
    <p className="today">
      <strong>{text.today}</strong>
      {empty ? (
        <span>{text.todayEmpty}</span>
      ) : (
        <>
          <span>{text.todayFocus(today.focusRounds, today.focusMinutes)}</span>
          {today.breaksOffered > 0 && (
            <span>{text.todayBreaks(today.breaksTaken, today.breaksOffered)}</span>
          )}
        </>
      )}
    </p>
  );
}

type Page = 'patterns' | 'support';

/** The breathing flow, or the question of this break, whichever is open. */
function Card(props: Props & { host: Window; calm: boolean; onSupport: () => void }) {
  const { nook, state, onSupport } = props;
  if (state.breather) return <Breather {...props} flow={state.breather} />;
  if (state.askFocus) return <FocusRating nook={nook} />;
  if (state.checkIn) {
    return <CheckIn nook={nook} state={state} draft={state.checkIn} onSupport={onSupport} />;
  }
  return null;
}

function CalmButtons({ nook, state }: Props) {
  return (
    <>
      <button className="calm" onClick={nook.wellbeing.anxious}>
        {text.anxiousNow}
      </button>
      {state.view.timer.phase === 'longBreak' && (
        <button className="calm" onClick={nook.wellbeing.breatheInBreak}>
          {text.breathe.offer}
        </button>
      )}
    </>
  );
}

/** What fills the floating window, where nothing should need scrolling. */
function Floating(props: {
  nook: Nook;
  state: NookState;
  host: Window;
  scene: Omit<Parameters<typeof Room>[0], 'host' | 'framing'>;
  onSupport: () => void;
}) {
  const { nook, state, host, scene, onSupport } = props;
  const lessMotion = useLessMotion(host);
  const { motion } = state.settings;
  const calm = motion === 'still' || (motion === 'system' && lessMotion);
  const { timer, remainingSeconds } = state.view;
  const breathing = state.breather?.step === 'breathing';
  const busy = !breathing && (state.breather !== null || state.askFocus || state.checkIn !== null);
  return (
    <div className={busy ? 'floating busy' : 'floating'} data-mood={scene.mood}>
      {!busy && <Room {...scene} host={host} framing="close" />}
      {!busy && !breathing && <MovementLine nook={nook} motion={motion} host={host} />}
      {busy && timer.phase !== 'idle' && (
        <p className="strip">
          <span>{timer.pausedRemainingMs === null ? text.phase[timer.phase] : text.paused}</span>
          <strong role="timer">{clock(remainingSeconds)}</strong>
        </p>
      )}
      <Card nook={nook} state={state} host={host} calm={calm} onSupport={onSupport} />
      {!busy && !breathing && <Session nook={nook} state={state} />}
      {state.offerSupport && !breathing && <SupportLine onSupport={onSupport} />}
      {!state.breather && (
        <div className="foot">
          <CalmButtons nook={nook} state={state} />
          {!busy && <Volume nook={nook} state={state} />}
        </div>
      )}
    </div>
  );
}

export function App({ nook }: { nook: Nook }) {
  const state = useSyncExternalStore(nook.subscribe, nook.getState);
  const [page, setPage] = useState<Page | null>(null);
  const lessMotion = useLessMotion(window);
  const [view, setView] = useState<View | null>(null);
  const { timer } = state.view;
  const running = timer.phase !== 'idle';
  const mood = moodOf(state);
  const playing = soundNow(timer, state.listening, state.breather !== null);
  const { motion } = state.settings;
  const calm = motion === 'still' || (motion === 'system' && lessMotion);

  const flow = state.breather?.step === 'breathing' ? state.breather : null;
  const startedAt = flow?.startedAt;
  const breath = useCallback(
    (still: boolean) => {
      const now = breathAt(Date.now() - (startedAt ?? 0));
      // Coarse steps let the tab and the floating window share one picture.
      return Math.round((still ? now.target : now.level) * 20) / 20;
    },
    [startedAt],
  );
  const scene = {
    mood,
    motion,
    breath: startedAt === undefined ? undefined : breath,
    endingSoon:
      timer.phase === 'focus' &&
      timer.pausedRemainingMs === null &&
      state.view.remainingSeconds <= ENDING_SOON_SECONDS,
    raining:
      playing !== null && mixFor(state.settings, playing, state.testRound?.preset).levels.rain > 0,
    music: musicHeard(state.settings, playing, state.soundWaiting, state.testRound?.preset),
  };

  if (state.status === 'loading') return null;
  if (state.status === 'otherTab') {
    return (
      <main className="page">
        <h1>{text.appName}</h1>
        <p>{text.otherTab}</p>
        <button className="primary" onClick={nook.takeOver}>
          {text.useThisTab}
        </button>
      </main>
    );
  }
  const openSupport = () => setPage('support');
  const floating =
    state.floating &&
    createPortal(
      <Floating
        nook={nook}
        state={state}
        host={state.floating}
        scene={scene}
        onSupport={() => {
          openSupport();
          // The page opens in the tab, so the tab has to come forward.
          window.focus();
        }}
      />,
      state.floating.document.body,
    );
  if (page) {
    return (
      <>
        <main className="page" data-mood={mood}>
          <Suspense fallback={<p>{text.opening}</p>}>
            <Patterns
              nook={nook}
              onClose={() => setPage(null)}
              {...(page === 'support' ? { section: 'support' as const } : {})}
            />
          </Suspense>
        </main>
        {floating}
      </>
    );
  }
  return (
    <main className="home" data-mood={mood}>
      <h1 className="visually-hidden">{text.appName}</h1>
      <Room {...scene} host={window} framing="page" onView={setView} />
      {/* The first screen: the house, the timer, and whatever must be seen without scrolling. */}
      <div className="stage">
        {/* The panel is not there while you breathe, so neither is the way to it. */}
        {!state.breather && <MenuButton calm={calm} />}
        <div className="above">
          {state.notice && (
            <p className="notice" role="status">
              {text[state.notice]} <button onClick={nook.dismissNotice}>OK</button>
            </p>
          )}
          {running && state.soundWaiting && (
            <button className="primary" onClick={nook.turnSoundOn}>
              {text.soundBack}
            </button>
          )}
          <Card nook={nook} state={state} host={window} calm={calm} onSupport={openSupport} />
          {state.offerSupport && !flow && <SupportLine onSupport={openSupport} />}
        </div>
        <TimerBar
          nook={nook}
          state={state}
          tall={view !== null && view.height >= TALL_BAR_ROWS}
          calmButtons={<CalmButtons nook={nook} state={state} />}
        />
      </div>
      {!state.breather && (
        <MenuPanel calm={calm}>
          {timer.phase !== 'idle' && <p className="hint">{text.hint[timer.phase]}</p>}
          {timer.phase === 'focus' && state.testRound && (
            <p className="testing">
              {text.soundTest.playing(text.presets[state.testRound.preset])}
            </p>
          )}
          <MovementLine nook={nook} motion={motion} host={window} />
          {running && (
            <div className="buttons quiet">
              {canFloat() && !state.floating && (
                <button onClick={() => void nook.float()}>{text.openFloat}</button>
              )}
              <button onClick={nook.stop}>{text.stop}</button>
            </div>
          )}
          <Today today={state.today} />
          <button className="patterns" onClick={() => setPage('patterns')}>
            {text.patterns}
          </button>
          {running ? (
            <details>
              <summary>{text.settings}</summary>
              <SettingsPanel nook={nook} state={state} />
            </details>
          ) : (
            <SettingsPanel nook={nook} state={state} />
          )}
        </MenuPanel>
      )}
      {floating}
    </main>
  );
}
