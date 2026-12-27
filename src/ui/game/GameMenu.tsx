/** MENU: everything you can go to, chosen with the arrow keys, the mouse or a tap. */
import { useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import type { Nook, NookState } from '../../app/nook';
import { canFloat } from '../../pip/floatingWindow';
import { appHoldsWindow, tellApp } from '../../app/host';
import { MovementLine } from '../Movement';
import { text } from '../strings';
import { Frame } from './Frame';
import { Icon, type IconName } from './icons';
import { usePhone } from './phone';
import { canFillScreen, toggleFullScreen, useFullScreen } from './screen';

interface EntryProps {
  icon: IconName;
  first?: boolean;
  onChoose: () => void;
  children: ReactNode;
}

function Entry({ icon, first, onChoose, children }: EntryProps) {
  return (
    <li>
      <button
        className="entry"
        data-first={first || undefined}
        onClick={onChoose}
        // One entry is always the chosen one, whether the mouse or the keys went there last.
        onPointerMove={(e) => {
          if (document.activeElement !== e.currentTarget) e.currentTarget.focus();
        }}
      >
        <Icon name={icon} />
        <span>{children}</span>
      </button>
    </li>
  );
}

const STEPS: Record<string, (at: number, count: number) => number> = {
  ArrowDown: (at, count) => (at + 1) % count,
  ArrowUp: (at, count) => (at <= 0 ? count : at) - 1,
  Home: () => 0,
  End: (_, count) => count - 1,
};

/** From the edge of an entry to the paw. */
const PAW_LEFT = 10;

/** The entries, with a paw that runs to the chosen one. */
function Entries({ children }: { children: ReactNode }) {
  const list = useRef<HTMLUListElement>(null);
  const paw = useRef<HTMLSpanElement>(null);

  const follow = () => {
    const entry = document.activeElement;
    if (!paw.current || !(entry instanceof HTMLElement)) return;
    if (list.current?.contains(entry)) {
      // On phones the entries stand in two columns.
      paw.current.style.left = `${entry.offsetLeft + PAW_LEFT}px`;
      paw.current.style.top = `${entry.offsetTop}px`;
      paw.current.style.height = `${entry.offsetHeight}px`;
    }
  };
  // An entry can appear above the chosen one while the menu is open.
  useLayoutEffect(follow);

  const onKeyDown = (e: KeyboardEvent) => {
    const step = STEPS[e.key];
    if (!step || !list.current) return;
    e.preventDefault();
    const entries = [...list.current.querySelectorAll<HTMLElement>('.entry')];
    const at = entries.findIndex((entry) => entry === document.activeElement);
    entries[step(at, entries.length)]?.focus();
  };

  return (
    <div className="entries" onFocus={follow} onKeyDown={onKeyDown}>
      <span ref={paw} className="marker">
        <Icon name="paw" />
      </span>
      <ul ref={list}>{children}</ul>
    </div>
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

interface GameMenuProps {
  nook: Nook;
  state: NookState;
  calm: boolean;
  /** Opened at the fire: "I'm anxious now" is chosen, and nothing starts by itself. */
  atFire?: boolean;
  /** Closes the menu and gives the keyboard focus back to its button. */
  onClose: () => void;
  onLookBack: () => void;
  onSupport: () => void;
}

export function GameMenu({
  nook,
  state,
  calm,
  atFire,
  onClose,
  onLookBack,
  onSupport,
}: GameMenuProps) {
  const fullScreen = useFullScreen();
  const phone = usePhone();
  const { phase } = state.view.timer;
  const running = phase !== 'idle';
  /** Every entry closes the menu first. */
  const then = (action: () => void) => () => {
    onClose();
    action();
  };
  return (
    <Frame label={text.menu} className="game-menu" calm={calm} onClose={onClose}>
      <Entries>
        <Entry icon="fire" first={!atFire} onChoose={onClose}>
          {text.continue}
        </Entry>
        <Entry icon="heart" first={atFire} onChoose={then(nook.wellbeing.anxious)}>
          {text.anxiousNow}
        </Entry>
        {phase === 'longBreak' && (
          <Entry icon="wind" onChoose={then(nook.wellbeing.breatheInBreak)}>
            {text.breathe.offer}
          </Entry>
        )}
        <Entry icon="book" onChoose={then(onLookBack)}>
          {text.lookingBack}
        </Entry>
        {running && !phone && canFloat() && !state.floating && (
          <Entry icon="window" onChoose={then(() => void nook.float())}>
            {text.openFloat}
          </Entry>
        )}
        {canFillScreen() && (
          <Entry icon="corners" onChoose={then(toggleFullScreen)}>
            {fullScreen ? text.leaveFullScreen : text.fullScreen}
          </Entry>
        )}
        <Entry icon="lantern" onChoose={then(onSupport)}>
          {text.supportShort}
        </Entry>
        {running && (
          <Entry icon="moon" onChoose={then(nook.stop)}>
            {text.stop}
          </Entry>
        )}
        {/* Without a title bar, these are the only buttons for it. */}
        {fullScreen && appHoldsWindow() && (
          <>
            <Entry
              icon="shelf"
              onChoose={then(() => tellApp({ type: 'window', change: 'minimise' }))}
            >
              {text.minimise}
            </Entry>
            <Entry icon="cross" onChoose={then(() => tellApp({ type: 'window', change: 'close' }))}>
              {text.closeApp}
            </Entry>
          </>
        )}
      </Entries>
      <div className="menu-foot">
        <MovementLine nook={nook} motion={state.settings.motion} host={window} />
        {phase !== 'idle' && <p className="hint">{text.hint[phase]}</p>}
        {phase === 'focus' && state.testRound && (
          <p className="testing">{text.soundTest.playing(text.presets[state.testRound.preset])}</p>
        )}
        <Today today={state.today} />
      </div>
    </Frame>
  );
}
