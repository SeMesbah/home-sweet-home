/** Full screen, and the buttons that step back while you work. */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { appHoldsWindow, tellApp } from '../../app/host';

const STILL_MS = 4000;
const BUTTONS = ':is(.corner, .side) button';
const TYPING = 'input, textarea, select, [contenteditable]';

let appFills = false;
// From the start on, because the app speaks once when the page has loaded.
if (appHoldsWindow())
  window.addEventListener('sweethome:screen', (e) => {
    appFills = (e as CustomEvent<boolean>).detail;
  });

export const canFillScreen = (): boolean => appHoldsWindow() || document.fullscreenEnabled;

export function toggleFullScreen() {
  if (appHoldsWindow()) return tellApp({ type: 'window', change: 'fullScreen' });
  const change = document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
  // Refused by the browser: the page simply stays as it is.
  change.catch(() => undefined);
}

function onScreenChange(changed: () => void) {
  document.addEventListener('fullscreenchange', changed);
  window.addEventListener('sweethome:screen', changed);
  return () => {
    document.removeEventListener('fullscreenchange', changed);
    window.removeEventListener('sweethome:screen', changed);
  };
}

export const useFullScreen = (): boolean =>
  useSyncExternalStore(onScreenChange, () => appFills || document.fullscreenElement !== null);

/** F by its letter, or by its place on keyboards that write no Latin letters. */
const isF = ({ key, code }: KeyboardEvent) =>
  /^[a-z]$/i.test(key) ? key.toLowerCase() === 'f' : code === 'KeyF';

/** The F key fills the screen, and leaves it again. */
export function useFullScreenKey() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isF(e) || e.repeat || !canFillScreen()) return;
      if (e.ctrlKey || e.altKey || e.shiftKey || e.metaKey) return;
      if (document.activeElement?.matches(TYPING)) return;
      e.preventDefault();
      toggleFullScreen();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

/** The mouse rests on a button, or the keyboard focus is on one. */
function inUse(): boolean {
  if (document.querySelector(`${BUTTONS}:focus-visible`)) return true;
  // After a tap, touch screens go on calling the button hovered.
  return (
    matchMedia('(hover: hover)').matches && document.querySelector(`${BUTTONS}:hover`) !== null
  );
}

/** True after 4 seconds without mouse, touch or key, as long as `mayRest` allows it. */
export function useStillness(mayRest: boolean): boolean {
  const [still, setStill] = useState(false);
  useEffect(() => {
    if (!mayRest) return;
    let timer = 0;
    let resting = false;
    /** The touch that brings the buttons back must not press one that nobody could see. */
    let wakingTouch = false;
    let mouse = '';

    const wait = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (inUse()) return wait();
        resting = true;
        setStill(true);
      }, STILL_MS);
    };
    const wake = () => {
      if (resting) setStill(false);
      resting = false;
      wait();
    };
    const onMove = (e: PointerEvent) => {
      // Browsers also report a mouse that has not moved.
      const place = `${e.screenX} ${e.screenY}`;
      if (place === mouse) return;
      mouse = place;
      wake();
    };
    const onDown = (e: PointerEvent) => {
      wakingTouch = resting && e.pointerType !== 'mouse';
      wake();
    };
    const onKey = () => {
      wakingTouch = false;
      wake();
    };
    const onClick = (e: MouseEvent) => {
      if (!wakingTouch) return;
      wakingTouch = false;
      e.preventDefault();
      e.stopPropagation();
    };

    wait();
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('focusin', wake, true);
    window.addEventListener('click', onClick, true);
    return () => {
      clearTimeout(timer);
      setStill(false);
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('focusin', wake, true);
      window.removeEventListener('click', onClick, true);
    };
  }, [mayRest]);
  return mayRest && still;
}
