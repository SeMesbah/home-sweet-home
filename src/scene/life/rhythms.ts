/** Blinks, pages, sips, breaths and the flames as pure functions of the time. */

import { seededRandom } from '../../core/random';
import type { Mood } from '../mood';
import type { SofaPicture } from './picture';

/** The pose on the sofa, and the small movements that go with it. */
export type Pose = SofaPicture['pose'];
export type PoseFrame = Omit<SofaPicture, 'pose'>;
/** 0: the page lies flat. 1 and 2: two pictures of it turning. */
export type PageStep = SofaPicture['turnHer'];

/** Once in every `every` ms, up to `jitter` ms late, for `lasts` ms. `shift` keeps the two apart. */
export interface Rhythm {
  every: number;
  jitter: number;
  lasts: number;
  shift: number;
  seed: number;
}

const BLINK = { every: 5000, jitter: 1900, lasts: 150 };
const TURN = { every: 52_500, jitter: 17_000, lasts: 400 };
const SIP = { every: 30_000, jitter: 9500, lasts: 1200 };
const BREATH_MS = 2200;
/** A shooting star: five pictures, under 3 a second. */
export const STAR_STEP_MS = 340;

export const BLINK_HER: Rhythm = { ...BLINK, shift: 0, seed: 1 };
export const BLINK_HIM: Rhythm = { ...BLINK, shift: 2500, seed: 2 };
const TURN_HER: Rhythm = { ...TURN, shift: 0, seed: 3 };
const TURN_HIM: Rhythm = { ...TURN, shift: 26_000, seed: 4 };
const SIP_HER: Rhythm = { ...SIP, shift: 0, seed: 5 };
const SIP_HIM: Rhythm = { ...SIP, shift: 15_000, seed: 6 };

/** Late at night they nod off over the book, one after the other and never both at once. */
const NOD = { every: 110_000, jitter: 20_000, lasts: 34_000 };
export const NOD_HER: Rhythm = { ...NOD, shift: 0, seed: 8 };
export const NOD_HIM: Rhythm = { ...NOD, shift: 55_000, seed: 9 };

/** One every few minutes: the first within a few minutes of the start. */
export const STAR: Rhythm = {
  every: 240_000,
  jitter: 150_000,
  lasts: 5 * STAR_STEP_MS,
  shift: 30_000,
  seed: 7,
};

/** A clock that remembers when the next change is due. */
export function clockAt(nowMs: number) {
  let hold = Infinity;
  const until = (time: number) => {
    if (time > nowMs) hold = Math.min(hold, time - nowMs);
  };
  /** For how long it has been going on; -1 if it is not. */
  const since = ({ every, jitter, lasts, shift, seed }: Rhythm) => {
    const k = Math.floor((nowMs - shift) / every);
    const start = (n: number) => shift + n * every + seededRandom(seed * 1_000_003 + n)() * jitter;
    const from = start(k);
    const on = nowMs >= from && nowMs < from + lasts;
    until(nowMs < from ? from : on ? from + lasts : start(k + 1));
    return on ? nowMs - from : -1;
  };
  return {
    now: nowMs,
    since,
    until,
    on: (rhythm: Rhythm) => since(rhythm) >= 0,
    /** Counts periods of this length. */
    count(period: number) {
      const n = Math.floor(nowMs / period);
      until((n + 1) * period);
      return n;
    },
    get holdMs() {
      return hold;
    },
  };
}

export type Clock = ReturnType<typeof clockAt>;

/** The small movements of the two on the sofa, as far as the pose has them. */
export function sofaMoves(clock: Clock, pose: SofaPicture['pose']): SofaPicture {
  const page = (rhythm: Rhythm): PageStep => {
    const time = clock.since(rhythm);
    if (time < 0) return 0;
    const half = rhythm.lasts / 2;
    if (time >= half) return 2;
    clock.until(clock.now - time + half);
    return 1;
  };
  return {
    pose,
    blinkHer: clock.on(BLINK_HER),
    blinkHim: clock.on(BLINK_HIM),
    turnHer: pose === 'read' ? page(TURN_HER) : 0,
    turnHim: pose === 'rest' ? 0 : page(TURN_HIM),
    sipHer: pose !== 'read' && clock.on(SIP_HER),
    sipHim: pose === 'rest' && clock.on(SIP_HIM),
    breath: pose === 'rest' && clock.count(BREATH_MS) % 2 === 1,
  };
}

export const stillSofa = (pose: SofaPicture['pose']): SofaPicture => ({
  pose,
  blinkHer: false,
  blinkHim: false,
  turnHer: 0,
  turnHim: 0,
  sipHer: false,
  sipHim: false,
  breath: false,
});

/** Which picture of the falling star it is now, if one is falling. */
export function starAt(clock: Clock): number | undefined {
  const time = clock.since(STAR);
  if (time < 0) return undefined;
  const step = Math.floor(time / STAR_STEP_MS);
  clock.until(clock.now - time + (step + 1) * STAR_STEP_MS);
  return step;
}

/** How long one step of the fire stays. Never under 334 ms: at most 3 changes a second. */
export const FIRE_MS: Record<Mood, number> = { rest: 400, focus: 900, idle: 900 };
/** Up and down again: never straight from 2 to 0, where the tip of the flame would jump. */
const FIRE_ORDER = [0, 1, 2, 1] as const;

export interface Flames {
  step: 0 | 1 | 2;
  /** Only embers are left. */
  low: boolean;
}

/** `breath`: how full the lungs are in guided breathing; the flames follow it in three steps. */
export function fireAt(
  { mood, calm, breath }: { mood: Mood; calm: boolean; breath?: number | undefined },
  nowMs: number,
): Flames & { holdMs: number } {
  const low = mood === 'idle' && breath === undefined;
  if (breath !== undefined) {
    const step = breath < 1 / 3 ? 0 : breath < 2 / 3 ? 1 : 2;
    return { step, low, holdMs: Infinity };
  }
  if (calm) return { step: 1, low, holdMs: Infinity };
  const clock = clockAt(nowMs);
  const step = FIRE_ORDER[clock.count(FIRE_MS[mood]) % FIRE_ORDER.length] ?? 1;
  return { step, low, holdMs: clock.holdMs };
}
