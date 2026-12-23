/** The one place that draws: the house, the two, the cat and the light, for exactly the view. */

import { stillAt } from './figures/still';
import type { Painter } from './house/painter';
import type { SceneState } from './mood';
import type { View } from './view';

/** Draws the picture and says how many milliseconds it stays good for. */
export type DrawScene = (g: CanvasRenderingContext2D, state: SceneState, view: View) => number;

/** The tab and the floating window each have their own view; one more for a change of size. */
const KEPT_VIEWS = 3;
const SHORTEST_MS = 60;
/** Guided breathing is asked for this often. */
const BREATH_MS = 100;
/** With less movement nothing needs to be drawn often. */
const CALM_MS = { least: 1000, most: 5000 };

let shared: Promise<DrawScene> | undefined;

/** The tab and the floating window share one scene. It is loaded after the page has appeared. */
export function loadScene(): Promise<DrawScene> {
  shared ??= import('./house/painter').then((house) => createDrawer(house));
  return shared;
}

export function createDrawer(
  house: typeof import('./house/painter'),
  clock: () => number = () => performance.now(),
): DrawScene {
  const views = new Map<string, { painter: Painter; image: ImageData }>();
  const fade = new house.Fade();

  return (g, state, view) => {
    const { left, top, width, height } = view;
    const key = [left, top, width, height].join();
    const kept = views.get(key) ?? {
      painter: new house.Painter({ left, top, width, height }),
      image: g.createImageData(width, height),
    };
    // The view used last goes to the end, so the first one is the one to drop.
    views.delete(key);
    views.set(key, kept);
    const oldest = views.keys().next().value;
    if (views.size > KEPT_VIEWS && oldest !== undefined) views.delete(oldest);

    const now = clock();
    const still = stillAt(state, now);
    const mood = fade.at(state.mood, now, state.calm);
    const levels = house.lightFor(mood.levels, still.fire, state.breath);
    kept.painter.paint(still, levels, kept.image.data);
    // The whole picture: a change of size empties the canvas.
    g.putImageData(kept.image, 0, 0);

    const change = Math.min(still.holdMs, mood.holdMs);
    if (state.breath !== undefined) return Math.max(SHORTEST_MS, Math.min(change, BREATH_MS));
    if (state.calm) return Math.max(CALM_MS.least, Math.min(change, CALM_MS.most));
    return Math.max(SHORTEST_MS, change);
  };
}
