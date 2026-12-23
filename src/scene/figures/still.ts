/**
 * What is to be seen at a moment: who blinks, turns a page or sips, how the cat lies and which step
 * the steam and the fire are at. Pure and seeded: the same time gives the same answer.
 */

import { seededRandom } from '../../core/random';
import type { Mood, SceneState } from '../mood';

export type Pose = 'read' | 'rest' | 'idle';
export type CatPose = 'sleep' | 'sit';
/** 0: the page lies flat. 1 and 2: two pictures of it turning. */
export type PageStep = 0 | 1 | 2;

/** The small movements of the two, as far as their pose has them. */
export interface PoseFrame {
  blinkHer: boolean;
  blinkHim: boolean;
  turnHer: PageStep;
  turnHim: PageStep;
  sipHer: boolean;
  sipHim: boolean;
  /** Their blanket is raised: breathed in. */
  breath: boolean;
}

export interface CatFrame {
  /** The sleeping cat's back is raised: breathed in. */
  breath: boolean;
  blink: boolean;
  /** 1: the tail of the sitting cat is flicked. */
  tail: 0 | 1;
}

export interface Still extends PoseFrame {
  pose: Pose;
  cat: CatFrame & { pose: CatPose };
  /** 0 to 2. */
  steam: number;
  /** `low`: only embers are left. */
  fire: { step: 0 | 1 | 2; low: boolean };
  /** For how many milliseconds nothing here changes. Infinity: until the state changes. */
  holdMs: number;
}

const POSES: Record<Mood, Pose> = { focus: 'read', rest: 'rest', idle: 'idle' };

/**
 * Something that happens once in every `every` ms, up to `jitter` ms late, and lasts `lasts` ms.
 * The time between two starts is therefore `every` give or take `jitter`. `shift` keeps the two
 * people apart, so they never do the same thing at the same moment.
 */
interface Rhythm {
  every: number;
  jitter: number;
  lasts: number;
  shift: number;
  seed: number;
}

const BLINK = { every: 5000, jitter: 1900, lasts: 150 };
const TURN = { every: 52_500, jitter: 17_000, lasts: 400 };
const SIP = { every: 30_000, jitter: 9500, lasts: 1200 };

const RHYTHMS = {
  blinkHer: { ...BLINK, shift: 0, seed: 1 },
  blinkHim: { ...BLINK, shift: 2500, seed: 2 },
  turnHer: { ...TURN, shift: 0, seed: 3 },
  turnHim: { ...TURN, shift: 26_000, seed: 4 },
  sipHer: { ...SIP, shift: 0, seed: 5 },
  sipHim: { ...SIP, shift: 15_000, seed: 6 },
  catBlink: { every: 6000, jitter: 2000, lasts: 200, shift: 0, seed: 7 },
  catTail: { every: 9000, jitter: 3000, lasts: 600, shift: 0, seed: 8 },
} satisfies Record<string, Rhythm>;

/** Half of the time a page takes is the first picture of it, half the second. */
const PAGE_PICTURE_MS = TURN.lasts / 2;
/** Outside focus the cat sits up once in this time, for 20 to 60 s. */
const CAT_AWAKE = { every: 120_000, after: 5000, jitter: 35_000, least: 20_000, more: 40_000 };
/** Half a breath of the sleeping cat: in or out, 3.5 s for both. */
const CAT_BREATH_MS = 1750;
/** The two under their blanket breathe a little slower than the cat. */
const BREATH_MS = 2200;
const STEAM_MS = 500;
/** How long one step of the fire stays at least. Never under 334 ms: at most 3 changes a second. */
export const FIRE_MS: Record<Mood, number> = { rest: 400, focus: 900, idle: 900 };
/** Up and down again: never straight from 2 to 0, where the tip of the flame would jump. */
const FIRE_ORDER = [0, 1, 2, 1] as const;

/** Guided breathing moves the flames too, in three steps. */
const breathStep = (breath: number) => (breath < 1 / 3 ? 0 : breath < 2 / 3 ? 1 : 2);

export function stillAt(state: SceneState, nowMs: number): Still {
  const { mood, calm, breath } = state;
  const pose = POSES[mood];
  let holdMs = Infinity;
  const until = (time: number) => {
    holdMs = Math.min(holdMs, time - nowMs);
  };

  /** The number of the current period; the picture holds no longer than to its end. */
  const count = (period: number) => {
    const n = Math.floor(nowMs / period);
    until((n + 1) * period);
    return n;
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
  const page = (rhythm: Rhythm): PageStep => {
    const time = since(rhythm);
    if (time < 0) return 0;
    if (time >= PAGE_PICTURE_MS) return 2;
    until(nowMs - time + PAGE_PICTURE_MS);
    return 1;
  };
  const catSits = () => {
    const { every, after, jitter, least, more } = CAT_AWAKE;
    const k = Math.floor(nowMs / every);
    const random = seededRandom(9_000_000 + k);
    const from = k * every + after + random() * jitter;
    const to = from + least + random() * more;
    const sits = nowMs >= from && nowMs < to;
    until(nowMs < from ? from : sits ? to : (k + 1) * every);
    return sits;
  };
  const blinks = (rhythm: Rhythm) => since(rhythm) >= 0;

  const frame: PoseFrame = {
    blinkHer: false,
    blinkHim: false,
    turnHer: 0,
    turnHim: 0,
    sipHer: false,
    sipHim: false,
    breath: false,
  };
  const cat: Still['cat'] = { pose: 'sleep', breath: false, blink: false, tail: 0 };
  let steam = 0;
  let step: 0 | 1 | 2 = 1;

  if (!calm) {
    frame.blinkHer = blinks(RHYTHMS.blinkHer);
    frame.blinkHim = blinks(RHYTHMS.blinkHim);
    // read: both turn pages. rest: both sip. idle: she holds a mug, he reads.
    if (pose === 'read') frame.turnHer = page(RHYTHMS.turnHer);
    if (pose !== 'rest') frame.turnHim = page(RHYTHMS.turnHim);
    if (pose !== 'read') frame.sipHer = blinks(RHYTHMS.sipHer);
    if (pose === 'rest') {
      frame.sipHim = blinks(RHYTHMS.sipHim);
      frame.breath = count(BREATH_MS) % 2 === 1;
    }
    if (mood !== 'focus' && catSits()) {
      cat.pose = 'sit';
      cat.blink = blinks(RHYTHMS.catBlink);
      cat.tail = blinks(RHYTHMS.catTail) ? 1 : 0;
    } else {
      cat.breath = count(CAT_BREATH_MS) % 2 === 1;
    }
    steam = count(STEAM_MS) % 3;
    if (breath === undefined) step = FIRE_ORDER[count(FIRE_MS[mood]) % FIRE_ORDER.length] ?? 1;
  }
  if (breath !== undefined) step = breathStep(breath);

  return {
    pose,
    ...frame,
    cat,
    steam,
    fire: { step, low: mood === 'idle' && breath === undefined },
    holdMs,
  };
}
