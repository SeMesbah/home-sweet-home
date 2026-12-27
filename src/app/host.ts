/**
 * The Windows, Mac and Android apps (folder apps/) show this same page in a window of their own.
 * Each of them puts `sweetHome` on the page before it loads. The messages below are all that the
 * page tells them. In a browser there is no `sweetHome`, and nothing is sent.
 */
import type { TimerState } from '../core/timer/timer';
import { text } from '../ui/strings';

type Message =
  /** What runs now, so that a phone keeps the page alive with the screen off. Null: nothing runs. */
  | { type: 'session'; session: { title: string; endsAt: number | null } | null }
  | { type: 'alert'; title: string; body: string }
  | { type: 'closeAlert' }
  /** Only to an app that holds its window itself. `fullScreen` fills the screen or leaves it. */
  | { type: 'window'; change: 'fullScreen' | 'minimise' | 'close' }
  /** A file the user asked for. The app asks where to put it. */
  | { type: 'save'; name: string; mime: string; content: string };

declare global {
  interface Window {
    sweetHome?: {
      post(message: string): void;
      /**
       * The Windows app opens on the whole screen, which no page may do by itself. It tells the
       * page with the event `sweethome:screen` whether the screen is filled.
       */
      holdsWindow?: boolean;
    };
  }
}

export const inApp = (): boolean => 'window' in globalThis && window.sweetHome !== undefined;

export const appHoldsWindow = (): boolean => inApp() && window.sweetHome?.holdsWindow === true;

export const tellApp = (message: Message): void => window.sweetHome?.post(JSON.stringify(message));

export function sessionOf(timer: TimerState) {
  if (timer.phase === 'idle') return null;
  const paused = timer.pausedRemainingMs !== null;
  return {
    title: paused ? text.paused : text.phase[timer.phase],
    endsAt: paused ? null : timer.phaseEndsAt,
  };
}

/** Tells the app about every change of the session, and nothing in between. */
export function followSession(
  subscribe: (listener: () => void) => unknown,
  timer: () => TimerState,
): void {
  if (!inApp()) return;
  let told = 'null';
  subscribe(() => {
    const session = sessionOf(timer());
    const now = JSON.stringify(session);
    if (now === told) return;
    told = now;
    tellApp({ type: 'session', session });
  });
}
