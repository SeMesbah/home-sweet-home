import { useEffect, useRef } from 'react';
import type { Settings } from '../data/db';
import { SCENE, type Mood } from '../scene/mood';
import { loadScene, type DrawScene } from '../scene/scene';
import { text } from './strings';

/** The wait for the next screen refresh comes on top of the timer. */
const REFRESH_MS = 8;
const RETRY_MS = 1000;

interface RoomProps {
  mood: Mood;
  host: Window;
  endingSoon?: boolean;
  raining?: boolean;
  motion: Settings['motion'];
  /** Present during guided breathing. `calm` asks for steps instead of a smooth change. */
  breath?: ((calm: boolean) => number) | undefined;
}

export const LESS_MOTION = '(prefers-reduced-motion: reduce)';

/** Draws with the clock of the window it is shown in, so the floating copy keeps moving when this tab is hidden. */
export function Room(props: RoomProps) {
  const { mood, host, motion, breath, endingSoon = false, raining = false } = props;
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const g = canvas.current?.getContext('2d');
    if (!g) return;
    const system = host.matchMedia(LESS_MOTION);
    let timer = 0;
    let request = 0;
    let stopped = false;
    void loadScene().then((scene: DrawScene) => {
      // The page sleeps between pictures. A hidden page gets no screen refresh, so it draws nothing.
      const draw = () => {
        let wait = RETRY_MS;
        try {
          const calm = motion === 'still' || (motion === 'system' && system.matches);
          const state = { mood, endingSoon, raining, calm, music: false, breath: breath?.(calm) };
          wait = scene(g, state, { scale: 1, ...SCENE, left: 0, top: 0 });
        } finally {
          // One failed picture must not stop the ones after it.
          timer = host.setTimeout(
            () => (request = host.requestAnimationFrame(draw)),
            wait - REFRESH_MS,
          );
        }
      };
      if (!stopped) request = host.requestAnimationFrame(draw);
    });
    return () => {
      stopped = true;
      host.clearTimeout(timer);
      host.cancelAnimationFrame(request);
    };
  }, [mood, host, endingSoon, raining, motion, breath]);

  return (
    <canvas
      ref={canvas}
      className="room"
      width={SCENE.width}
      height={SCENE.height}
      role="img"
      aria-label={text.room}
    />
  );
}
