/** Blinks, pages, sips and breaths as pure functions of the time, as still.ts makes them. */

import { seededRandom } from '../../core/random';
import type { SofaPicture } from './picture';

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

export const BLINK_HER: Rhythm = { ...BLINK, shift: 0, seed: 1 };
export const BLINK_HIM: Rhythm = { ...BLINK, shift: 2500, seed: 2 };
const TURN_HER: Rhythm = { ...TURN, shift: 0, seed: 3 };
const TURN_HIM: Rhythm = { ...TURN, shift: 26_000, seed: 4 };
const SIP_HER: Rhythm = { ...SIP, shift: 0, seed: 5 };
const SIP_HIM: Rhythm = { ...SIP, shift: 15_000, seed: 6 };

/** A clock that remembers when the next change is due. */
export function clockAt(nowMs: number) {
  let hold = Infinity;
  const until = (time: number) => {
    hold = Math.min(hold, Math.max(1, time - nowMs));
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
  const page = (rhythm: Rhythm) => {
    const time = clock.since(rhythm);
    if (time < 0) return 0;
    if (time >= rhythm.lasts / 2) return 2;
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
