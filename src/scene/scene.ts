import { SCENE, type SceneState } from './mood';
import { paintLight, paintRoom } from './room';
import type { View } from './view';

/** Draws the picture and says how many milliseconds it stays good for. */
export type DrawScene = (g: CanvasRenderingContext2D, state: SceneState, view: View) => number;

/** Only until the new room is drawn: the old picture, enlarged to fill the view. */
function fill(g: CanvasRenderingContext2D, picture: HTMLCanvasElement, view: View) {
  const size = Math.max(view.width / SCENE.width, view.height / SCENE.height);
  const [width, height] = [SCENE.width * size, SCENE.height * size];
  g.imageSmoothingEnabled = false;
  g.drawImage(picture, (view.width - width) / 2, (view.height - height) / 2, width, height);
}

/**
 * Every picture costs processor time, so there are only as many as the movement needs:
 * more while someone walks or dances, few while everyone is settled, and with reduced motion
 * only enough to keep up with the clock.
 */
const FRAME_MS = { lively: 1000 / 8, settled: 1000 / 5, calm: 1000 };
let shared: Promise<DrawScene> | undefined;

/** The tab and the floating window share one 3D scene and copy the finished picture from it. */
export function loadScene(): Promise<DrawScene> {
  shared ??= import('./library/library')
    .then(({ createLibrary }) => libraryDrawer(createLibrary()))
    .catch(() => flatDrawer());
  return shared;
}

function libraryDrawer(library: {
  canvas: HTMLCanvasElement;
  draw(state: SceneState, now: number, hour: number): boolean;
}): DrawScene {
  let drawnAt = -Infinity;
  let drawn = '';
  let wait = FRAME_MS.settled;
  return (g, state, view) => {
    const now = performance.now();
    const asked = Object.values(state).join();
    // The other window may have drawn this picture a moment ago.
    if (asked !== drawn || now - drawnAt > wait * 0.7) {
      const lively = library.draw(state, now, new Date().getHours());
      // Breathing is followed by eye, so it needs the pictures even when all else stands still.
      const quick = lively || state.breath !== undefined;
      wait = state.calm && !quick ? FRAME_MS.calm : quick ? FRAME_MS.lively : FRAME_MS.settled;
      drawnAt = now;
      drawn = asked;
    }
    fill(g, library.canvas, view);
    return wait;
  };
}

function flatDrawer(): DrawScene {
  const still = document.createElement('canvas');
  still.width = SCENE.width;
  still.height = SCENE.height;
  const background = still.getContext('2d');
  let paintedHour = -1;
  return (g, { mood, calm }, view) => {
    const hour = new Date().getHours();
    if (background && hour !== paintedHour) {
      paintRoom(background, hour);
      paintedHour = hour;
    }
    fill(g, still, view);
    paintLight(g, mood, calm ? 0 : Math.floor(performance.now() / FRAME_MS.lively));
    return calm ? FRAME_MS.calm : FRAME_MS.settled;
  };
}
