import { useEffect, useRef } from 'react';
import type { Settings } from '../data/db';
import type { Mood, Outside } from '../scene/mood';
import { viewOfRoom } from '../scene/follow';
import { loadScene, type DrawScene, type Stage } from '../scene/scene';
import { viewFor, type Framing, type View } from '../scene/view';
import { text } from './strings';

/** The wait for the next screen refresh comes on top of the timer. */
const REFRESH_MS = 8;
const RETRY_MS = 1000;
/** Until the size of the window is known. */
const UNSIZED_MS = 100;

interface RoomProps {
  mood: Mood;
  host: Window;
  /** `close` follows the two from room to room. */
  framing: Framing;
  /** Told whenever the size of the view changes. */
  onView?: (view: View) => void;
  endingSoon?: boolean;
  /** The time of day and the weather around the house. */
  outside: Outside;
  /** Music can be heard right now. */
  music?: boolean;
  /** The sounds for a late night can be heard right now. */
  lateNight?: boolean;
  motion: Settings['motion'];
  /** Present during guided breathing. `calm` asks for steps instead of a smooth change. */
  breath?: ((calm: boolean) => number) | undefined;
}

export const LESS_MOTION = '(prefers-reduced-motion: reduce)';

/** The size of an element in screen pixels, which is what keeps the drawing sharp. */
function devicePixels(entry: ResizeObserverEntry, ratio: number): [number, number] {
  const width = entry.contentRect.width * ratio;
  const height = entry.contentRect.height * ratio;
  const exact = entry.devicePixelContentBoxSize?.[0];
  // Emulated screens report CSS pixels here, so the exact size is only used when it can be right.
  if (exact && Math.abs(exact.inlineSize - width) < 2 && Math.abs(exact.blockSize - height) < 2) {
    return [exact.inlineSize, exact.blockSize];
  }
  return [Math.round(width), Math.round(height)];
}

/** What phone.css keeps free for the timer under the couple, in screen pixels. */
function footOf(box: Element, ratio: number): number {
  return (parseFloat(getComputedStyle(box).getPropertyValue('--foot')) || 0) * ratio;
}

/** Draws with the clock of the window it is shown in, so the floating copy keeps moving when this tab is hidden. */
export function Room(props: RoomProps) {
  const { mood, host, framing, onView, motion, breath } = props;
  const { endingSoon = false, music = false, lateNight = false } = props;
  const { time, weather } = props.outside;
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const target = useRef<View | Stage>(null);
  const repaint = useRef<() => void>(null);

  useEffect(() => {
    const box = frame.current;
    const picture = canvas.current;
    if (!box || !picture) return;
    // The observer of the tab would sleep while the tab is hidden, so each window uses its own.
    const { ResizeObserver: Observer } = host as Window & typeof globalThis;
    let size: [number, number] = [0, 0];
    const refit = () => {
      const ratio = host.devicePixelRatio;
      const [width, height] = size;
      if (!width || !height) return;
      const fit: Stage['fit'] = (size) => {
        // Setting a size empties the canvas, so it is only done for a new one and drawn at once.
        if (picture.width !== size.width) picture.width = size.width;
        if (picture.height !== size.height) picture.height = size.height;
        picture.style.width = `${(size.width * size.scale) / ratio}px`;
        picture.style.height = `${(size.height * size.scale) / ratio}px`;
      };
      if (framing === 'close') {
        target.current = { fit, viewOf: (room) => viewOfRoom(width, height, room) };
        repaint.current?.();
        return;
      }
      const next = viewFor(width, height, framing, undefined, footOf(box, ratio));
      target.current = next;
      fit(next);
      repaint.current?.();
      onView?.(next);
    };
    const observer = new Observer(([entry]) => {
      if (!entry) return;
      size = devicePixels(entry, host.devicePixelRatio);
      refit();
    });
    try {
      observer.observe(box, { box: 'device-pixel-content-box' });
    } catch {
      observer.observe(box);
    }
    // A phone turned round can keep the size of the page and still get its notch on another side.
    host.addEventListener('resize', refit);
    return () => {
      observer.disconnect();
      host.removeEventListener('resize', refit);
    };
  }, [host, framing, onView]);

  useEffect(() => {
    const g = canvas.current?.getContext('2d');
    if (!g) return;
    const system = host.matchMedia(LESS_MOTION);
    let timer = 0;
    let request = 0;
    let stopped = false;
    void loadScene().then((scene: DrawScene) => {
      if (stopped) return;
      const paint = () => {
        if (!target.current) return UNSIZED_MS;
        const calm = motion === 'still' || (motion === 'system' && system.matches);
        const outside = { time, weather };
        const state = { mood, endingSoon, outside, calm, music, lateNight };
        return scene(g, { ...state, breath: breath?.(calm) }, target.current);
      };
      repaint.current = paint;
      // The page sleeps between pictures. A hidden page gets no screen refresh, so it draws nothing.
      const draw = () => {
        let wait = RETRY_MS;
        try {
          wait = paint();
        } finally {
          // One failed picture must not stop the ones after it.
          timer = host.setTimeout(
            () => (request = host.requestAnimationFrame(draw)),
            wait - REFRESH_MS,
          );
        }
      };
      request = host.requestAnimationFrame(draw);
    });
    return () => {
      stopped = true;
      repaint.current = null;
      host.clearTimeout(timer);
      host.cancelAnimationFrame(request);
    };
  }, [mood, host, endingSoon, time, weather, music, lateNight, motion, breath]);

  return (
    <div ref={frame} className="room-frame">
      <canvas ref={canvas} className="room" role="img" aria-label={text.room(time, weather)} />
    </div>
  );
}
