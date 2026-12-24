/**
 * The light of the house with a strength for every room. The share of each group of lamps is
 * computed once for a frame; combining them for other strengths is cheap. No browser code.
 */

import type { Flames } from '../life/rhythms';
import type { Mood } from '../mood';
import type { RoomName } from './map';
import { LightMap, type Ambient, type FigureLight, type Lamp } from '../pixels/light';
import type { Frame } from '../pixels/picture';
import { atticTop, ROOMS } from './base';
import { kindAt } from './open-air';

export const GROUPS = [
  'outside',
  'cellar',
  'kitchen',
  'music',
  'hall',
  'computer',
  'balcony',
  'attic',
  'fire',
] as const;
export type Group = (typeof GROUPS)[number];

/** Rooms whose darkness can be deepened. The balcony is outdoors and stays with the night. */
export const INDOORS = ['kitchen', 'music', 'computer', 'attic'] as const;
export type Indoors = (typeof INDOORS)[number];

export interface Levels {
  /** Strength of each group of lamps, 1 = as in the finished picture. */
  lamps: Record<Group, number>;
  /** What is left of the ambient light inside a room, 1 = all of it. */
  ambient: Record<Indoors, number>;
  /** How far it has become late: 1 is a dark house with warm lamps. What is outside stays. */
  late: number;
}

const MOST_LIGHT = 1.7;

const record = <K extends string>(keys: readonly K[], value: (key: K) => number) =>
  Object.fromEntries(keys.map((key) => [key, value(key)])) as Record<K, number>;

/** In focus the other rooms: their lamps at this strength, and this much of the ambient light. */
export const FOCUS_LAMPS = 0.15;
export const FOCUS_AMBIENT = 0.55;

export const MOOD_LEVELS: Record<Mood, Levels> = {
  focus: {
    lamps: record(GROUPS, (g) =>
      g === 'hall' || g === 'fire' || g === 'outside' ? 1 : FOCUS_LAMPS,
    ),
    ambient: record(INDOORS, () => FOCUS_AMBIENT),
    late: 0,
  },
  rest: { lamps: record(GROUPS, () => 1), ambient: record(INDOORS, () => 1), late: 0 },
  idle: { lamps: record(GROUPS, () => 0.6), ambient: record(INDOORS, () => 0.88), late: 0 },
};

/** The fire is a little darker or brighter with each step of its flames. */
const FIRE_STEPS = [0.97, 1, 1.03] as const;
/** The light of the embers, whatever the mood's fire would be. */
const EMBERS = 0.64;

/** The strengths of one picture: the mood's, moved by the fire or by guided breathing. */
export function lightFor(mood: Levels, fire: Flames, breath?: number): Levels {
  const lamps = { ...mood.lamps };
  if (breath !== undefined) {
    lamps.fire = 0.55 + 0.75 * breath;
    lamps.hall *= 0.7 + 0.2 * breath;
  } else if (fire.low) {
    lamps.fire = EMBERS;
  } else {
    lamps.fire *= FIRE_STEPS[fire.step];
  }
  return { ...mood, lamps };
}

export type Lit = Record<RoomName, boolean>;

/** Warmer light in the music room while the two dance: hands and faces are dark there. */
const DANCE_LIGHT = 0.35;

/** Late at night the lamps are turned down this far. */
const LATE_LAMPS = 0.66;
/** What is left of the red, green and blue of the darkness inside. */
const LATE_AMBIENT: Ambient = [0.72, 0.64, 0.58];
/** The couple and the cat keep this much of their usual light, so that skin and fur stay pale. */
const LATE_FIGURES: Ambient = [0.9, 0.87, 0.82];
/** What is left of the red, green and blue of a lamp: like candles. */
const LATE_COLOUR: Ambient = [1.04, 0.92, 0.74];

/** The mood's strengths; in focus a small room is as bright as in a break while someone is in it. */
export function levelsFor(mood: Mood, lit?: Lit, dancing = false, lateNight = false): Levels {
  const levels = byDay(mood, lit, dancing);
  if (!lateNight) return levels;
  const { lamps } = levels;
  return {
    ...levels,
    lamps: record(GROUPS, (g) => (g === 'outside' ? 1 : LATE_LAMPS) * lamps[g]),
    late: 1,
  };
}

function byDay(mood: Mood, lit?: Lit, dancing = false): Levels {
  const levels = MOOD_LEVELS[mood];
  if (dancing && mood !== 'focus') {
    const { lamps } = levels;
    return { ...levels, lamps: { ...lamps, music: lamps.music + DANCE_LIGHT } };
  }
  if (mood !== 'focus' || !lit) return levels;
  return {
    ...levels,
    lamps: record(GROUPS, (g) =>
      g !== 'outside' && g !== 'cellar' && g !== 'fire' && lit[g] ? 1 : levels.lamps[g],
    ),
    ambient: record(INDOORS, (room) => (lit[room] ? 1 : levels.ambient[room])),
  };
}

/** A mood change takes this many steps of this length. */
const FADE_STEPS = 6;
const FADE_STEP_MS = 200;

const between = (a: Levels, b: Levels, t: number): Levels => ({
  lamps: record(GROUPS, (g) => a.lamps[g] + (b.lamps[g] - a.lamps[g]) * t),
  ambient: record(INDOORS, (r) => a.ambient[r] + (b.ambient[r] - a.ambient[r]) * t),
  late: a.late + (b.late - a.late) * t,
});

/** Moves the strengths from one mood to the next. */
export class Fade {
  private key: string | undefined;
  private to = MOOD_LEVELS.idle;
  private from = MOOD_LEVELS.idle;
  private since = -Infinity;

  /** `holdMs`: for how long these strengths stay. */
  at(
    mood: Mood,
    now: number,
    calm: boolean,
    lit?: Lit,
    dancing = false,
    lateNight = false,
  ): { levels: Levels; holdMs: number } {
    const to = levelsFor(mood, lit, dancing, lateNight);
    const key = [mood, lateNight, ...Object.values(to.lamps)].join();
    if (this.key === undefined || calm) {
      this.key = key;
      this.to = to;
      this.since = -Infinity;
      return { levels: to, holdMs: Infinity };
    }
    if (key !== this.key) {
      this.from = this.levels(now);
      this.key = key;
      this.to = to;
      this.since = now;
    }
    const done = this.step(now) === FADE_STEPS;
    const holdMs = done ? Infinity : FADE_STEP_MS - ((now - this.since) % FADE_STEP_MS);
    return { levels: this.levels(now), holdMs };
  }

  private step(now: number): number {
    return Math.min(FADE_STEPS, Math.floor((now - this.since) / FADE_STEP_MS) + 1);
  }

  private levels(now: number): Levels {
    const step = this.step(now);
    return step === FADE_STEPS ? this.to : between(this.from, this.to, step / FADE_STEPS);
  }
}

/** The part two frames share; empty if they do not touch. */
function overlap(a: Frame, b: Frame): Frame {
  const left = Math.max(a.left, b.left);
  const top = Math.max(a.top, b.top);
  return {
    left,
    top,
    width: Math.max(0, Math.min(a.left + a.width, b.left + b.width) - left),
    height: Math.max(0, Math.min(a.top + a.height, b.top + b.height) - top),
  };
}

/** The box around everything that a list of lamps and their haze reach. */
function reach(lamps: readonly Lamp[]): Frame {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { x, y, rx, ry, power, bloom } of lamps) {
    const pools: [number, number][] = [];
    if (power !== 0) pools.push([rx, ry]);
    if (bloom) pools.push([bloom[0], bloom[2] ?? bloom[0]]);
    for (const [w, h] of pools) {
      x0 = Math.min(x0, Math.floor(x - w));
      y0 = Math.min(y0, Math.floor(y - h));
      x1 = Math.max(x1, Math.ceil(x + w) + 1);
      y1 = Math.max(y1, Math.ceil(y + h) + 1);
    }
  }
  return { left: x0, top: y0, width: x1 - x0, height: y1 - y0 };
}

const roomBox = (room: Indoors): Frame => {
  const { x0, x1, ceil, feet } = ROOMS[room];
  return { left: x0, top: ceil, width: x1 - x0, height: feet + 2 - ceil };
};

const groupOf = (lamp: Lamp): Group =>
  lamp.name === 'fire' ? 'fire' : (lamp.room as Exclude<Group, 'fire'>);

/** In `room`: open to the sky, and under the grass. */
const OUTDOORS = INDOORS.length + 1;
const EARTH = INDOORS.length + 2;

export interface Around {
  outdoors: Ambient;
  earth: Ambient;
}

export class LightGroups {
  /** The combined light, ready for `develop`. */
  readonly map: {
    frame: Frame;
    light: Float32Array;
    haze: Float32Array;
    /** The light on people and the cat, while it is not the same. */
    figures?: FigureLight | undefined;
  };
  private readonly ambient: Ambient;
  private readonly shares: { group: Group; share: LightMap }[];
  /** Per pixel: 0, or 1 + the index in INDOORS, or one of the two below. */
  private readonly room: Uint8Array;
  private readonly around: Around;

  /** `around`: what lies outside the house can have a light of its own. */
  constructor(frame: Frame, ambient: Ambient, lamps: readonly Lamp[], around?: Around) {
    this.ambient = ambient;
    this.around = around ?? { outdoors: ambient, earth: ambient };
    const size = frame.width * frame.height;
    this.map = {
      frame: { ...frame },
      light: new Float32Array(size * 3),
      haze: new Float32Array(size * 3),
    };
    this.shares = GROUPS.map((group) => {
      const own = lamps.filter((lamp) => groupOf(lamp) === group);
      return { group, share: new LightMap(overlap(frame, reach(own)), [0, 0, 0], own) };
    });
    this.room = new Uint8Array(size);
    if (around) {
      for (let i = 0, y = frame.top; y < frame.top + frame.height; y++) {
        for (let x = frame.left; x < frame.left + frame.width; x++, i++) {
          const kind = kindAt(x, y);
          if (kind !== 'house') this.room[i] = kind === 'open' ? OUTDOORS : EARTH;
        }
      }
    }
    INDOORS.forEach((name, n) => {
      const box = overlap(frame, roomBox(name));
      for (let y = box.top; y < box.top + box.height; y++) {
        for (let x = box.left; x < box.left + box.width; x++) {
          // the attic ends at the slope of the roof
          if (name === 'attic' && y < atticTop(x)) continue;
          this.room[(y - frame.top) * frame.width + (x - frame.left)] = n + 1;
        }
      }
    });
  }

  /** Where the picture changes when the lamps of a group change. */
  lampArea(group: Group): Frame {
    return this.shares[GROUPS.indexOf(group)]?.share.frame ?? this.map.frame;
  }

  /** Where the picture changes when the darkness of a room changes. */
  roomArea(room: Indoors): Frame {
    return overlap(this.map.frame, roomBox(room));
  }

  /** Writes the light for these strengths into `map`, inside `area` (world coordinates). */
  combine(levels: Levels, area: Frame = this.map.frame): void {
    const { map } = this;
    const { late } = levels;
    const box = overlap(map.frame, area);
    this.haze(levels, box);
    const inside = (left: Ambient): Ambient =>
      this.ambient.map((v, k) => v * (1 + ((left[k] as number) - 1) * late)) as unknown as Ambient;
    this.shine(map.light, box, inside(LATE_AMBIENT), levels, (group) =>
      LATE_COLOUR.map((v) => 1 + (v - 1) * (group === 'outside' ? 0 : late)),
    );
    if (!late) {
      map.figures = undefined;
      return;
    }
    map.figures = {
      light: map.figures?.light ?? new Float32Array(map.light.length),
      kept: LATE_FIGURES.map((v) => 1 + (v - 1) * late) as unknown as Ambient,
    };
    // the lamps as they were before they were turned down
    const up = 1 / (1 + (LATE_LAMPS - 1) * late);
    this.shine(map.figures.light, box, this.ambient, levels, (group) =>
      group === 'outside' ? [1, 1, 1] : [up, up, up],
    );
  }

  /** Every number of the light in a box: where it is, and which colour it belongs to. */
  private each(box: Frame, act: (index: number, colour: number) => void): void {
    const { frame } = this.map;
    for (let y = box.top; y < box.top + box.height; y++) {
      const row = ((y - frame.top) * frame.width + (box.left - frame.left)) * 3;
      for (let k = 0; k < box.width * 3; k++) act(row + k, k % 3);
    }
  }

  /** All lamps together, in the colour that `tint` gives each group. */
  private shine(
    light: Float32Array,
    box: Frame,
    inside: Ambient,
    { lamps, ambient }: Levels,
    tint: (group: Group) => readonly number[],
  ): void {
    const { frame } = this.map;
    const [r, g, b] = inside;
    const own = (k: number): Ambient => [r * k, g * k, b * k];
    const { outdoors, earth } = this.around;
    const base = [own(1), ...INDOORS.map((name) => own(ambient[name])), outdoors, earth];
    for (let y = box.top; y < box.top + box.height; y++) {
      const row = (y - frame.top) * frame.width + (box.left - frame.left);
      for (let n = row; n < row + box.width; n++) {
        const at = base[this.room[n] as number] as Ambient;
        light[n * 3] = at[0];
        light[n * 3 + 1] = at[1];
        light[n * 3 + 2] = at[2];
      }
    }
    for (const { group, share } of this.shares) {
      const colour = tint(group).map((v) => v * lamps[group]);
      const part = overlap(box, share.frame);
      for (let y = part.top; y < part.top + part.height; y++) {
        let to = ((y - frame.top) * frame.width + (part.left - frame.left)) * 3;
        let at = ((y - share.frame.top) * share.frame.width + (part.left - share.frame.left)) * 3;
        for (let k = 0; k < part.width * 3; k++, at++, to++) {
          const more = (colour[k % 3] as number) * (share.light[at] as number);
          light[to] = (light[to] as number) + more;
        }
      }
    }
    this.each(box, (i) => {
      if ((light[i] as number) > MOST_LIGHT) light[i] = MOST_LIGHT;
    });
  }

  private haze({ lamps }: Levels, box: Frame): void {
    const { frame, haze } = this.map;
    for (let y = box.top; y < box.top + box.height; y++) {
      const row = (y - frame.top) * frame.width + (box.left - frame.left);
      haze.fill(1, row * 3, (row + box.width) * 3);
    }
    for (const { group, share } of this.shares) {
      const strength = lamps[group];
      const part = overlap(box, share.frame);
      for (let y = part.top; y < part.top + part.height; y++) {
        let to = ((y - frame.top) * frame.width + (part.left - frame.left)) * 3;
        let at = ((y - share.frame.top) * share.frame.width + (part.left - share.frame.left)) * 3;
        for (const end = at + part.width * 3; at < end; at++, to++) {
          const thick = 1 - (share.haze[at] as number);
          if (thick !== 0) haze[to] = (haze[to] as number) * Math.max(0, 1 - strength * thick);
        }
      }
    }
  }
}
