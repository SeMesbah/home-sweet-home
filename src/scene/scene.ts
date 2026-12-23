/** The one place that draws: the house, the two, the cat and the light, for exactly the view. */

import type { Painter } from './house/painter';
import { createLife, type Life } from './life/life';
import { fireAt } from './life/rhythms';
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
/** The life moves on in steps of one pixel of walking (18 a second), so that all steps are alike. */
export const STEP_MS = 1000 / 18;
/** The next picture is due this long after its step, because timers and screens are not exact. */
const AFTER_STEP_MS = 9;

export interface DrawOptions {
  /** Milliseconds. */
  clock?: () => number;
  life?: Life;
  /** Local hour, 0 to 23. */
  hour?: () => number;
}

let shared: Promise<DrawScene> | undefined;

/** The tab and the floating window share one scene. It is loaded after the page has appeared. */
export function loadScene(): Promise<DrawScene> {
  shared ??= import('./house/painter').then((house) => createDrawer(house));
  return shared;
}

export function createDrawer(
  house: typeof import('./house/painter'),
  {
    clock = () => performance.now(),
    life = createLife(Date.now()),
    hour = () => new Date().getHours(),
  }: DrawOptions = {},
): DrawScene {
  const views = new Map<string, { painter: Painter; image: ImageData }>();
  const fade = new house.Fade();
  /** Up to when the life has been lived, and with which inputs. */
  let lived: { until: number; inputs: string } | undefined;

  /** One life for all views: the first drawing in a step moves it on, the others only draw. */
  function live({ mood, endingSoon, calm, music }: SceneState, now: number) {
    const inputs = [mood, endingSoon, calm, music].join();
    lived ??= { until: now, inputs: '' };
    const passed = Math.floor((now - lived.until) / STEP_MS) * STEP_MS;
    if (passed > 0 || inputs !== lived.inputs) {
      life.update(passed / 1000, { mood, endingSoon, calm, music, hour: hour() });
      lived = { until: lived.until + passed, inputs };
    }
    return { picture: life.picture, behind: now - lived.until };
  }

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
    const { picture, behind } = live(state, now);
    const fire = fireAt(state, now);
    const mood = fade.at(state.mood, now, state.calm, picture.lit, picture.dancing);
    const levels = house.lightFor(mood.levels, fire, state.breath);
    kept.painter.paint(picture, fire, levels, kept.image.data);
    // The whole picture: a change of size empties the canvas.
    g.putImageData(kept.image, 0, 0);

    const change = Math.min(picture.holdMs, fire.holdMs, mood.holdMs);
    if (state.breath !== undefined) return Math.max(SHORTEST_MS, Math.min(change, BREATH_MS));
    if (state.calm) return Math.max(CALM_MS.least, Math.min(change, CALM_MS.most));
    // Someone is on the way: once after every step.
    if (picture.holdMs < STEP_MS) return STEP_MS - behind + AFTER_STEP_MS;
    return Math.max(SHORTEST_MS, change);
  };
}
