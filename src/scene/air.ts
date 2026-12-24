/** What moves in the air: the fall of rain and snow, the drift of the clouds, and the fade between two skies. */

import type { Mood, Outside, Weather } from './mood';

/** A new time or weather comes in this many steps of this length. */
export const CHANGE_STEPS = 8;
export const CHANGE_STEP_MS = 250;
/** Rain and snow: this many milliseconds a picture, 10 a second, in focus 8. */
const FALL_MS: Record<Mood, number> = { focus: 125, rest: 100, idle: 100 };
/** Rows a picture. */
const SPEED: Record<Weather, Record<Mood, number>> = {
  clear: { focus: 0, rest: 0, idle: 0 },
  rain: { focus: 7, rest: 11, idle: 10 },
  snow: { focus: 0.8, rest: 1.3, idle: 1.2 },
};
/** How much of it there is. */
const SHARE: Record<Mood, number> = { focus: 0.42, rest: 1, idle: 0.85 };
/** The clouds move one pixel in this time. */
const DRIFT_MS = 1600;

export interface Air {
  fallen: number;
  count: number;
  share: number;
  drift: number;
  /** For how long this stays. */
  holdMs: number;
  /** Rain or snow is on its way down: then everything small waits for its next picture. */
  falls: boolean;
}

/** Rain and snow go from one strength to another little by little, so nothing jumps. */
export class AirClock {
  private fallen = 200;
  private count = 0;
  private speed: number | undefined;
  private share = 0;
  private next = 0;

  at({ weather, time }: Outside, mood: Mood, calm: boolean, now: number): Air {
    const drifts = weather !== 'clear' || time !== 'night';
    if (calm)
      return {
        fallen: 200,
        count: 0,
        share: SHARE[mood],
        drift: 0,
        holdMs: Infinity,
        falls: false,
      };
    const drift = Math.floor(now / DRIFT_MS);
    const cloudsMs = drifts ? DRIFT_MS - (now % DRIFT_MS) : Infinity;
    if (weather === 'clear') {
      this.speed = undefined;
      return {
        fallen: this.fallen,
        count: this.count,
        share: this.share,
        drift,
        holdMs: cloudsMs,
        falls: false,
      };
    }
    const speed = SPEED[weather][mood];
    if (this.speed === undefined) {
      this.speed = speed;
      this.share = SHARE[mood];
      this.next = now;
    }
    if (now >= this.next) {
      const every = FALL_MS[mood];
      this.speed += (speed - this.speed) * 0.12;
      this.share += (SHARE[mood] - this.share) * 0.12;
      this.fallen += this.speed;
      this.count++;
      // in step with the clock; after a pause it goes on from now
      this.next = now - this.next < every ? this.next + every : now + every;
    }
    const { fallen, count, share } = this;
    return { fallen, count, share, drift, holdMs: this.next - now, falls: true };
  }
}

/** Ordered dithering in a 4 x 4 pattern, as in the drawing. */
const THRESHOLDS = Float32Array.from(
  [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5],
  (v) => (v + 0.5) / 16,
);
const TONES = 4;

/**
 * Lays `after` over `before`, `share` of the way from 0 to 1, in dithered tones. A dot of the
 * pattern is `dot` pixels wide.
 */
export function blend(
  before: Uint8ClampedArray,
  after: Uint8ClampedArray,
  out: Uint8ClampedArray,
  width: number,
  share: number,
  dot = 1,
): void {
  for (let i = 0, n = 0; i < out.length; i += 4, n++) {
    const x = n % width;
    const row = Math.floor((n - x) / width / dot);
    const column = Math.floor(x / dot);
    const threshold = THRESHOLDS[((row & 3) << 2) | (column & 3)] as number;
    const t = Math.min(1, Math.floor(share * TONES + threshold) / TONES);
    for (let k = i; k < i + 3; k++) {
      const a = before[k] as number;
      out[k] = a + ((after[k] as number) - a) * t;
    }
    out[i + 3] = 255;
  }
}

/** Writes a picture `times` as large, from its top left corner as far as `out` goes. */
export function enlarge(
  { data, width }: Pick<ImageData, 'data' | 'width'>,
  times: number,
  out: Uint8ClampedArray,
  outWidth: number,
): void {
  const from = new Uint32Array(data.buffer, data.byteOffset, data.length / 4);
  const to = new Uint32Array(out.buffer, out.byteOffset, out.length / 4);
  for (let start = 0, y = 0; start < to.length; start += outWidth, y++) {
    if (y % times) {
      // the same row once more
      to.copyWithin(start, start - outWidth, start);
      continue;
    }
    const row = (y / times) * width;
    for (let x = 0; x < outWidth; x++) to[start + x] = from[row + Math.floor(x / times)] as number;
  }
}
