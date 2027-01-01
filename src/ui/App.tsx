import { lazy, Suspense, useCallback, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import type { Nook, NookState } from '../app/nook';
import { outsideAt } from '../app/outside';
import { lateNightHeard, musicHeard, soundNow, weatherHeard } from '../app/sound';
import { breathAt } from '../checkins/breathing';
import type { Mood } from '../scene/mood';
import type { View } from '../scene/view';
import { Breather } from './Breather';
import { CheckIn, FocusRating, SupportLine } from './CheckIn';
import { clock } from './clock';
import { Broken } from './game/Broken';
import { Volume } from './game/controls';
import { Dialogue } from './game/Dialogue';
import { usePanels } from './game/Frame';
import { GameMenu } from './game/GameMenu';
import { useHouseData } from './game/house';
import { usePhone, useTyping } from './game/phone';
import './game/phone.css';
import { useFullScreenKey, useStillness } from './game/screen';
import { SettingsMenu, type SettingsTab } from './game/SettingsMenu';
import { Sheet } from './game/Sheet';
import { Things } from './game/Things';
import { offersExtension, TimerBar } from './game/TimerBar';
import { MovementLine, useLessMotion } from './Movement';
import { Support } from './patterns/SupportPage';
import { Room } from './Room';
import { text } from './strings';
import { patternsText } from './strings.patterns';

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
        <button onClick={nook.reset} title={text.resetNote}>
          {text.reset}
        </button>
        {offersExtension(state.view) && <button onClick={nook.extend}>{text.extend}</button>}
        <button onClick={nook.skip}>{resting ? text.skipBreak : text.skipFocus}</button>
      </div>
    </section>
  );
}

/** MENU and SETTINGS drop from the corner, the other two are large and stand in the middle. */
type Panel = 'menu' | 'settings' | 'patterns' | 'support';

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
      {(busy || breathing) && (
        <div className="dialogue">
          <div className="talk">
            <Card nook={nook} state={state} host={host} calm={calm} onSupport={onSupport} />
          </div>
        </div>
      )}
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
  const menuButton = useRef<HTMLButtonElement>(null);
  const house = useHouseData();
  const [atFire, setAtFire] = useState(false);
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
    // The app publishes a new state every minute, so the sky is looked at again then.
    outside: outsideAt(
      state.settings,
      new Date(),
      weatherHeard(state.settings, playing, state.soundWaiting, state.testRound?.preset),
    ),
    music: musicHeard(state.settings, playing, state.soundWaiting, state.testRound?.preset),
    lateNight: lateNightHeard(state.settings, playing, state.soundWaiting, state.testRound?.preset),
  };

  // Breathing that starts in the floating window closes what is open here. Only Support may be open
  // beside it, because a very high answer after breathing leads there.
  const givesWay = state.breather !== null && panels.open !== 'support';
  if (givesWay && panels.open) panels.drop();
  const panel = givesWay ? null : panels.open;
  const paused = timer.phase !== 'idle' && timer.pausedRemainingMs !== null;
  const asking = state.breather !== null || state.askFocus || state.checkIn !== null;
  const told = state.notice !== null || state.soundWaiting || state.offerSupport;
  const still = useStillness(running && !paused && !asking && !told && !panel);
  useFullScreenKey();
  const phone = usePhone();
  useTyping();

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
  /** Looking back and Support. The focus goes back to what opened them. */
  const openSheet = (sheet: 'patterns' | 'support', from?: HTMLElement | null) => {
    const at = from ?? document.activeElement;
    const opener = at instanceof HTMLElement && at !== document.body ? at : menuButton.current;
    if (opener) panels.show(sheet, opener);
  };
  const openSupport = () => openSheet('support');
  const sheet = panel === 'patterns' || panel === 'support';
  const floating =
    state.floating &&
    createPortal(
      <Floating
        nook={nook}
        state={state}
        host={state.floating}
        scene={scene}
        onSupport={() => {
          openSheet('support', menuButton.current);
          // The panel opens in the tab, so the tab has to come forward.
          window.focus();
        }}
      />,
      state.floating.document.body,
    );
  /** MENU and SETTINGS. A second click closes the panel again. */
  const opener = (id: 'menu' | 'settings') => (
    <button
      ref={id === 'menu' ? menuButton : undefined}
      className={id}
      aria-haspopup="dialog"
      aria-expanded={panel === id}
      onClick={(e) => {
        setAtFire(false);
        if (panel === id) panels.close();
        else panels.show(id, e.currentTarget);
      }}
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
            atFire={atFire}
            onClose={panels.close}
            onLookBack={() => openSheet('patterns')}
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
        {panel === 'patterns' && (
          <Sheet title={patternsText.title} calm={calm} onClose={panels.close}>
            <Broken title={text.broken.lookBack} className="sheet-body">
              <Suspense fallback={<p className="sheet-body">{text.opening}</p>}>
                <Patterns nook={nook} />
              </Suspense>
            </Broken>
          </Sheet>
        )}
        {panel === 'support' && (
          <Sheet title={text.supportShort} calm={calm} onClose={panels.close}>
            <div className="sheet-body" tabIndex={0}>
              <Support />
            </div>
          </Sheet>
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
          {asking && (
            <Dialogue view={view} house={house} calm={calm} hidden={panel !== null}>
              <Card nook={nook} state={state} host={window} calm={calm} onSupport={openSupport} />
            </Dialogue>
          )}
          {state.offerSupport && !flow && (
            <div hidden={sheet}>
              <SupportLine onSupport={openSupport} />
            </div>
          )}
        </div>
      </div>
      <TimerBar
        nook={nook}
        state={state}
        // Beside a question the slim bar leaves enough earth free, so that nobody is covered.
        tall={!phone && view !== null && view.height >= TALL_BAR_ROWS && !(asking && !panel)}
        behindPanel={panel !== null}
        calmButtons={<CalmButtons nook={nook} state={state} />}
      />
      {view && house && (
        <Things
          view={view}
          house={house}
          hidden={panel !== null || asking}
          onPick={(thing, from) => {
            if (thing === 'computer') return openSheet('patterns', from);
            setAtFire(thing === 'fire');
            if (thing === 'gramophone') setTab('sound');
            panels.show(thing === 'fire' ? 'menu' : 'settings', from);
          }}
        />
      )}
      {floating}
    </main>
  );
}
