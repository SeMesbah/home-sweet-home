/** The one place that draws: the house, the two, the cat and the light, for exactly the view. */

import { AirClock, blend, CHANGE_STEP_MS, CHANGE_STEPS } from './air';
import type { Painter } from './house/painter';
import { createLife, type Life } from './life/life';
import { fireAt } from './life/rhythms';
import type { Outside, SceneState } from './mood';
import type { Frame } from './pixels/picture';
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

/** One view under one sky, without rain or snow: only what has changed is drawn again. */
interface Sheet {
  painter: Painter;
  dry: Uint8ClampedArray;
}

interface Kept {
  image: ImageData;
  /** By time and weather: the present one, and while it fades the one before. */
  sheets: Map<string, Sheet>;
}

const nameOf = ({ time, weather }: Outside) => `${time} ${weather}`;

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
  const views = new Map<string, Kept>();
  const air = new AirClock();
  /** The sky now, the one before, and when it began to change. */
  let sky: { now: Outside; before?: Outside | undefined; since: number } | undefined;
  const fade = new house.Fade();
  /** Up to when the life has been lived, and with which inputs. */
  let lived: { until: number; inputs: string } | undefined;

  /** One life for all views: the first drawing in a step moves it on, the others only draw. */
  function live({ mood, endingSoon, calm, music, outside }: SceneState, now: number) {
    const inputs = [mood, endingSoon, calm, music, nameOf(outside)].join();
    lived ??= { until: now, inputs: '' };
    const passed = Math.floor((now - lived.until) / STEP_MS) * STEP_MS;
    if (passed > 0 || inputs !== lived.inputs) {
      life.update(passed / 1000, { mood, endingSoon, calm, music, outside, hour: hour() });
      lived = { until: lived.until + passed, inputs };
    }
    return { picture: life.picture, behind: now - lived.until };
  }

  /** How far the new sky has come, from 0 to 1. A change during a change starts from the newer one. */
  function skyAt(outside: Outside, calm: boolean, now: number) {
    if (!sky || calm) sky = { now: outside, since: -Infinity };
    else if (nameOf(sky.now) !== nameOf(outside)) {
      sky = { now: outside, before: sky.now, since: now };
    }
    const step = Math.floor((now - sky.since) / CHANGE_STEP_MS) + 1;
    if (step >= CHANGE_STEPS) sky.before = undefined;
    if (!sky.before) return { share: 1, holdMs: Infinity };
    return {
      before: sky.before,
      share: step / CHANGE_STEPS,
      holdMs: CHANGE_STEP_MS - ((now - sky.since) % CHANGE_STEP_MS),
    };
  }

  function sheetOf({ sheets }: Kept, frame: Frame, outside: Outside): Sheet {
    const name = nameOf(outside);
    const sheet = sheets.get(name) ?? {
      painter: new house.Painter(frame, outside),
      dry: new Uint8ClampedArray(frame.width * frame.height * 4),
    };
    sheets.set(name, sheet);
    return sheet;
  }

  return (g, state, view) => {
    const { left, top, width, height } = view;
    const key = [left, top, width, height].join();
    const kept: Kept = views.get(key) ?? {
      image: g.createImageData(width, height),
      sheets: new Map<string, Sheet>(),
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
    const { outside } = state;
    const change = skyAt(outside, state.calm, now);
    const wind = air.at(outside, state.mood, state.calm, now);
    const frame = { left, top, width, height };
    const shownAs = (which: Outside) => {
      const sheet = sheetOf(kept, frame, which);
      sheet.painter.paint(picture, fire, levels, sheet.dry, wind.drift);
      return sheet;
    };
    const { data } = kept.image;
    const after = shownAs(outside);
    if (change.before) {
      const before = shownAs(change.before);
      blend(before.dry, after.dry, data, width, change.share);
      before.painter.fall(data, wind.fallen, wind.count, wind.share * (1 - change.share));
    } else data.set(after.dry);
    after.painter.fall(data, wind.fallen, wind.count, wind.share * change.share);
    for (const name of kept.sheets.keys()) {
      if (name !== nameOf(outside) && name !== (change.before && nameOf(change.before)))
        kept.sheets.delete(name);
    }
    // The whole picture: a change of size empties the canvas.
    g.putImageData(kept.image, 0, 0);

    const due = Math.min(picture.holdMs, fire.holdMs, mood.holdMs, change.holdMs, wind.holdMs);
    if (state.breath !== undefined) return Math.max(SHORTEST_MS, Math.min(due, BREATH_MS));
    if (state.calm) return Math.max(CALM_MS.least, Math.min(due, CALM_MS.most));
    // Someone is on the way: once after every step.
    if (picture.holdMs < STEP_MS) return STEP_MS - behind + AFTER_STEP_MS;
    // one picture for each step of the rain; a blink can wait for it
    return Math.max(SHORTEST_MS, wind.falls ? wind.holdMs : due);
  };
}
