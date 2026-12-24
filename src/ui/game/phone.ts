/**
 * Phones. Held upright, the whole page is turned by a quarter (phone.css), so that the wide house
 * fills the screen. Only what CSS cannot do is here: noticing a phone, sliders on the turned page,
 * and standing the page upright while someone types, because the keyboard always opens the way the
 * phone is held.
 */
import { useEffect, useRef, useSyncExternalStore, type RefObject } from 'react';
import { onPhone, PHONE } from '../../app/phone';

function watchPhone(changed: () => void) {
  const query = matchMedia(PHONE);
  query.addEventListener('change', changed);
  return () => query.removeEventListener('change', changed);
}

export const usePhone = (): boolean => useSyncExternalStore(watchPhone, onPhone);

/** Fields that open the keyboard. */
const WRITES = 'textarea, input[type="number"], input[type="text"]';
/** The tap that enters or leaves a field has to land before the page moves under the finger. */
const TAP_MS = 250;
/** Less of the page than this hidden is a browser bar and not a keyboard. */
const KEYBOARD_PX = 120;

/** While a field is written in: `data-typing` on the page, and the height the keyboard leaves. */
export function useTyping() {
  const check = useRef<() => void>(null);

  useEffect(() => {
    const page = document.documentElement;
    const seen = window.visualViewport;
    let later = 0;
    let keyboard = false;

    const field = () => {
      const { activeElement } = document;
      return activeElement instanceof HTMLElement && activeElement.matches(WRITES)
        ? activeElement
        : null;
    };
    const covered = () => seen !== null && innerHeight - seen.height * seen.scale > KEYBOARD_PX;
    const measure = () => {
      // Zoomed in with two fingers, the visible part says nothing about the keyboard.
      if (!seen || Math.abs(seen.scale - 1) > 0.01) return;
      page.style.setProperty('--seen-top', `${seen.offsetTop}px`);
      page.style.setProperty('--seen-height', `${seen.height}px`);
    };
    const settle = () => {
      const writing = onPhone() ? field() : null;
      if ((writing !== null) === 'typing' in page.dataset) return;
      if (writing) {
        measure();
        page.dataset['typing'] = '';
        // It may have opened while the tap was still landing.
        keyboard = covered();
        writing.scrollIntoView({ block: 'nearest' });
      } else {
        delete page.dataset['typing'];
        keyboard = false;
      }
    };
    const soon = () => {
      clearTimeout(later);
      later = window.setTimeout(settle, TAP_MS);
    };
    const onSeen = () => {
      if (!('typing' in page.dataset) || !seen) return;
      measure();
      const open = covered();
      // Put away without leaving the field: the page may turn back.
      if (keyboard && !open) field()?.blur();
      else field()?.scrollIntoView({ block: 'nearest' });
      keyboard = open;
    };

    // A field that disappears with its question tells nobody, so every new picture asks too.
    check.current = () => {
      if ((field() !== null) !== 'typing' in page.dataset) soon();
    };
    document.addEventListener('focusin', soon);
    document.addEventListener('focusout', soon);
    seen?.addEventListener('resize', onSeen);
    seen?.addEventListener('scroll', measure);
    return () => {
      clearTimeout(later);
      delete page.dataset['typing'];
      document.removeEventListener('focusin', soon);
      document.removeEventListener('focusout', soon);
      seen?.removeEventListener('resize', onSeen);
      seen?.removeEventListener('scroll', measure);
    };
  }, []);

  useEffect(() => check.current?.());
}

/** Half of the slider's knob: its middle never reaches the ends. */
const KNOB = 6;
/** So far a finger moves before it is clear where it wants to go. */
const DECIDED_PX = 4;

/**
 * Browsers take a finger that moves down the phone for scrolling, even where the slider lies
 * turned and the finger follows it. So on the turned page the slider is moved here, and a finger
 * that goes across it still scrolls. `move` gets the place on the slider, from 0 to 1.
 */
export function useTurnedSlider(
  slider: RefObject<HTMLInputElement | null>,
  move: (share: number) => void,
) {
  const latest = useRef(move);
  useEffect(() => {
    latest.current = move;
  });

  useEffect(() => {
    const input = slider.current;
    if (!input) return;
    let start: Touch | null = null;
    let slides: boolean | null = null;

    const onStart = (e: TouchEvent) => {
      const { width, height } = input.getBoundingClientRect();
      start = height > width && e.touches.length === 1 ? (e.touches[0] ?? null) : null;
      slides = null;
    };
    const onMove = (e: TouchEvent) => {
      const finger = e.touches[0];
      if (!start || !finger) return;
      if (slides === null) {
        const along = Math.abs(finger.clientY - start.clientY);
        const across = Math.abs(finger.clientX - start.clientX);
        if (Math.max(along, across) < DECIDED_PX) return;
        slides = along > across;
      }
      if (!slides) return;
      e.preventDefault();
      const { top, height } = input.getBoundingClientRect();
      const share = (finger.clientY - top - KNOB) / (height - 2 * KNOB);
      latest.current(Math.min(1, Math.max(0, share)));
    };

    input.addEventListener('touchstart', onStart, { passive: true });
    // React listens without the right to stop the scrolling.
    input.addEventListener('touchmove', onMove, { passive: false });
    return () => {
      input.removeEventListener('touchstart', onStart);
      input.removeEventListener('touchmove', onMove);
    };
  }, [slider]);
}
