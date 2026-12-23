import { lazy, Suspense, useCallback, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import type { Nook, NookState } from '../app/nook';
import { mixFor, musicHeard, soundNow } from '../app/sound';
import { breathAt } from '../checkins/breathing';
import type { Mood } from '../scene/mood';
import type { View } from '../scene/view';
import { Breather } from './Breather';
import { CheckIn, FocusRating, SupportLine } from './CheckIn';
import { clock } from './clock';
import { Volume } from './game/controls';
import { usePanels } from './game/Frame';
import { GameMenu } from './game/GameMenu';
import { useFullScreenKey, useStillness } from './game/screen';
import { SettingsMenu, type SettingsTab } from './game/SettingsMenu';
import { offersExtension, TimerBar } from './game/TimerBar';
import { MovementLine, useLessMotion } from './Movement';
import { Room } from './Room';
import { text } from './strings';

const Patterns = lazy(() =>
  import('./patterns/Patterns').then((module) => ({ default: module.Patterns })),
);
/** The scene shows that a break is near during the last minute of focus. */
const ENDING_SOON_SECONDS = 60;
/** From this many drawn rows on, there is earth enough under the house for the taller timer box. */
const TALL_BAR_ROWS = 262;

type Props = { nook: Nook; state: NookState };

const moodOf = ({ view: { timer } }: NookState): Mood =>
  timer.phase === 'idle' ? 'idle' : timer.phase === 'focus' ? 'focus' : 'rest';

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

type Page = 'patterns' | 'support';
type Panel = 'menu' | 'settings';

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
  const panels = usePanels<Panel>();
  const [tab, setTab] = useState<SettingsTab>('sound');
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

  // Breathing that starts in the floating window closes what is open here.
  if (state.breather && panels.open) panels.drop();
  const panel = state.breather ? null : panels.open;
  const paused = timer.phase !== 'idle' && timer.pausedRemainingMs !== null;
  const asking = state.breather !== null || state.askFocus || state.checkIn !== null;
  const told = state.notice !== null || state.soundWaiting || state.offerSupport;
  const still = useStillness(running && !paused && !asking && !told && !panel && !page);
  useFullScreenKey();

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
  /** MENU and SETTINGS. A second click closes the panel again. */
  const opener = (id: Panel) => (
    <button
      className={id}
      aria-haspopup="dialog"
      aria-expanded={panel === id}
      onClick={(e) => (panel === id ? panels.close() : panels.show(id, e.currentTarget))}
    >
      {text[id]}
    </button>
  );
  return (
    <main className="home" data-mood={mood} data-panel={panel} data-still={still || undefined}>
      <h1 className="visually-hidden">{text.appName}</h1>
      <Room {...scene} host={window} framing="page" onView={setView} />
      {panel && <div className={calm ? 'veil' : 'veil drops'} onClick={panels.close} />}
      {/* While you breathe there is nothing to open, so neither are the ways to it. */}
      {!state.breather && (
        <div className="corner">
          {opener('menu')}
          {opener('settings')}
        </div>
      )}
      <div className="middle">
        {panel === 'menu' && (
          <GameMenu
            nook={nook}
            state={state}
            calm={calm}
            onClose={panels.close}
            onLookBack={() => setPage('patterns')}
            onSupport={openSupport}
          />
        )}
        {panel === 'settings' && (
          <SettingsMenu
            nook={nook}
            state={state}
            calm={calm}
            tab={tab}
            onTab={setTab}
            onClose={panels.close}
          />
        )}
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
          {/* A question that arrives while a panel is open waits until it is closed. */}
          {!panel && (
            <Card nook={nook} state={state} host={window} calm={calm} onSupport={openSupport} />
          )}
          {state.offerSupport && !flow && <SupportLine onSupport={openSupport} />}
        </div>
      </div>
      <TimerBar
        nook={nook}
        state={state}
        // Beside a question the slim bar leaves enough earth free, so that nobody is covered.
        tall={view !== null && view.height >= TALL_BAR_ROWS && !(asking && !panel)}
        behindPanel={panel !== null}
        calmButtons={<CalmButtons nook={nook} state={state} />}
      />
      {floating}
    </main>
  );
}
