/**
 * MENU at the top right. Until the real menu is built it leads to the panel below the first screen,
 * so only these functions have to change when it opens a panel instead.
 */
import type { ReactNode } from 'react';
import { text } from '../strings';

const BUTTON = 'menu-button';
const BACK = 'menu-back';
const PANEL = 'menu-panel';

const behavior = (calm: boolean): ScrollBehavior => (calm ? 'instant' : 'smooth');

function openMenu(calm: boolean) {
  document.getElementById(PANEL)?.scrollIntoView({ behavior: behavior(calm) });
  document.getElementById(BACK)?.focus({ preventScroll: true });
}

function closeMenu(calm: boolean) {
  window.scrollTo({ top: 0, behavior: behavior(calm) });
  document.getElementById(BUTTON)?.focus({ preventScroll: true });
}

export function MenuButton({ calm }: { calm: boolean }) {
  return (
    <button id={BUTTON} className="menu" onClick={() => openMenu(calm)}>
      {text.menu}
    </button>
  );
}

export function MenuPanel({ calm, children }: { calm: boolean; children: ReactNode }) {
  return (
    <div
      id={PANEL}
      className="sheet"
      onKeyDown={(e) => {
        if (e.key === 'Escape') closeMenu(calm);
      }}
    >
      <button id={BACK} className="back" onClick={() => closeMenu(calm)}>
        {text.backToHouse}
      </button>
      {children}
    </div>
  );
}
