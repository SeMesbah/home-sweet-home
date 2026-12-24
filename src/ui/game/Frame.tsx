/**
 * The framed panel that drops down over the house, and the rule that only one is open at a time.
 * The page keeps living behind it: whatever may not be used meanwhile has to be made `inert` there.
 */
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { isVisible } from './visible';

const STOPS = 'button, input, select, textarea, summary, a[href], [tabindex]:not([data-turn])';

/** Everything the Tab key would stop at, in order. */
function tabStops(panel: HTMLElement): HTMLElement[] {
  return [...panel.querySelectorAll<HTMLElement>(STOPS)].filter((element) => {
    if (element.tabIndex < 0 || element.matches(':disabled') || !isVisible(element)) {
      return false;
    }
    // Of a group of round buttons, Tab only stops at the chosen one.
    if (!(element instanceof HTMLInputElement) || element.type !== 'radio' || element.checked) {
      return true;
    }
    return !panel.querySelector(`input[name="${CSS.escape(element.name)}"]:checked`);
  });
}

/** Which panel is open, and where the keyboard focus goes back to. */
export function usePanels<T extends string>() {
  const [open, setOpen] = useState<T | null>(null);
  const opener = useRef<HTMLElement>(null);

  const show = useCallback((panel: T, from: HTMLElement) => {
    opener.current = from;
    setOpen(panel);
  }, []);
  /** An opener that is hidden while the panel is open gets the focus once it shows again. */
  const later = useRef<HTMLElement>(null);
  const close = useCallback(() => {
    setOpen(null);
    const from = opener.current;
    if (from && isVisible(from)) from.focus({ preventScroll: true });
    else later.current = from;
  }, []);
  useLayoutEffect(() => {
    if (open !== null) return;
    later.current?.focus({ preventScroll: true });
    later.current = null;
  }, [open]);

  // Esc leaves the full screen without telling the page, so the panel follows here.
  useEffect(() => {
    const changed = () => {
      if (!document.fullscreenElement) setOpen(null);
    };
    document.addEventListener('fullscreenchange', changed);
    return () => document.removeEventListener('fullscreenchange', changed);
  }, []);

  return { open, show, close, drop: useCallback(() => setOpen(null), []) };
}

interface FrameProps {
  /** Its name for screen readers. */
  label: string;
  className: string;
  /** Without the short drop. */
  calm: boolean;
  onClose: () => void;
  children: ReactNode;
}

/** Focus starts at the element with `data-first`, or at the first one there is. */
export function Frame({ label, className, calm, onClose, children }: FrameProps) {
  const panel = useRef<HTMLDivElement>(null);

  const focus = (which: 'start' | 'first' | 'last') => {
    const box = panel.current;
    if (!box) return;
    const stops = tabStops(box);
    const start = which === 'start' ? box.querySelector<HTMLElement>('[data-first]') : null;
    const target = start ?? (which === 'last' ? stops.at(-1) : stops[0]) ?? box;
    target.focus({ preventScroll: which === 'start' });
  };

  useEffect(() => focus('start'), []);

  // A focused entry can disappear, for example when the session ends. Keys must still work then.
  useEffect(() => {
    const { activeElement } = document;
    if (!activeElement || activeElement === document.body) panel.current?.focus();
  });

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      ref={panel}
      role="dialog"
      aria-label={label}
      tabIndex={-1}
      className={calm ? `frame ${className}` : `frame drops ${className}`}
      // The key that opened the panel may still be held down.
      onKeyDown={(e: KeyboardEvent) => {
        if (e.key === 'Enter' && e.repeat) e.preventDefault();
      }}
    >
      {/* These two catch the Tab key at both ends and send it round. */}
      <span className="turn" tabIndex={0} aria-hidden data-turn onFocus={() => focus('last')} />
      {children}
      <span className="turn" tabIndex={0} aria-hidden data-turn onFocus={() => focus('first')} />
    </div>
  );
}
