/**
 * Listens to a long stretch of sound bit by bit and remembers little of it: loudness, peaks, and a
 * fingerprint of how twelve pitch bands rise and fall. With it one can tell whether anything came back.
 * Used by the tests and by scripts/nature.mjs.
 */
import type { Biquad } from '../filters';
import { headShelf, rumbleCut } from '../loudness';

const FRAME_SECONDS = 0.1;
const EDGES = [60, 200, 400, 700, 1000, 1400, 1800, 2200, 2700, 3200, 3700, 4300, 5500];
const BANDS = EDGES.length - 1;
const STRETCH = 5 / FRAME_SECONDS;
/** Samples of one look at the spectrum. */
const LOOK = 1024;
const lufs = (power: number) => -0.691 + 10 * Math.log10(power);
const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / Math.max(1, v.length);

/** Filters with a memory, so that a sound may arrive in parts. */
function chain(filters: Biquad[]) {
  const state = filters.map((f) => ({ f, x1: 0, x2: 0, y1: 0, y2: 0 }));
  return (input: number) => {
    let x = input;
    for (const s of state) {
      const { f } = s;
      const y = f.b0 * x + f.b1 * s.x1 + f.b2 * s.x2 - f.a1 * s.y1 - f.a2 * s.y2;
      s.x2 = s.x1;
      s.x1 = x;
      s.y2 = s.y1;
      s.y1 = y;
      x = y;
    }
    return x;
  };
}

const COS = Float64Array.from({ length: LOOK / 2 }, (_, k) => Math.cos((-2 * Math.PI * k) / LOOK));
const SIN = Float64Array.from({ length: LOOK / 2 }, (_, k) => Math.sin((-2 * Math.PI * k) / LOOK));

/** Turns a Hann-weighted look at the sound into its spectrum, in place. */
function spectrum(re: Float64Array, im: Float64Array) {
  for (let i = 1, j = 0; i < LOOK; i++) {
    let bit = LOOK >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i >= j) continue;
    const swap = re[i] as number;
    re[i] = re[j] as number;
    re[j] = swap;
  }
  for (let size = 2; size <= LOOK; size *= 2) {
    const half = size / 2;
    for (let k = 0; k < half; k++) {
      const c = COS[(k * LOOK) / size] as number;
      const s = SIN[(k * LOOK) / size] as number;
      for (let a = k; a < LOOK; a += size) {
        const b = a + half;
        const br = re[b] as number;
        const bi = im[b] as number;
        const tr = br * c - bi * s;
        const ti = br * s + bi * c;
        re[b] = (re[a] as number) - tr;
        im[b] = (im[a] as number) - ti;
        re[a] = (re[a] as number) + tr;
        im[a] = (im[a] as number) + ti;
      }
    }
  }
}

export function createListener(rate: number) {
  const size = Math.round(rate * FRAME_SECONDS);
  const ears = [0, 1].map(() => chain([headShelf(rate), rumbleCut(rate)]));
  const window = Float64Array.from(
    { length: LOOK },
    (_, i) => (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / LOOK)) / LOOK,
  );
  const recent = new Float32Array(size);
  const re = new Float64Array(LOOK);
  const im = new Float64Array(LOOK);
  /** Weighted power of each tenth of a second, both sides together. */
  const heard: number[] = [];
  const frames: number[] = [];
  let peak = 0;
  let filled = 0;
  let power = 0;

  function look() {
    const sums = new Float64Array(BANDS);
    for (const from of [0, size - LOOK]) {
      for (let i = 0; i < LOOK; i++) {
        re[i] = (recent[from + i] as number) * (window[i] as number);
        im[i] = 0;
      }
      spectrum(re, im);
      for (let b = 0; b < BANDS; b++) {
        const low = Math.floor(((EDGES[b] as number) / rate) * LOOK);
        const high = Math.floor(((EDGES[b + 1] as number) / rate) * LOOK);
        for (let k = low; k < high; k++)
          sums[b] = (sums[b] as number) + (re[k] as number) ** 2 + (im[k] as number) ** 2;
      }
    }
    for (const sum of sums) frames.push(10 * Math.log10(sum + 1e-8));
  }

  return {
    heard,
    frames,
    peak: () => 20 * Math.log10(peak),
    push(left: Float32Array, right: Float32Array): void {
      const [earL, earR] = ears as [(x: number) => number, (x: number) => number];
      for (let i = 0; i < left.length; i++) {
        const l = left[i] as number;
        const r = right[i] as number;
        peak = Math.max(peak, Math.abs(l), Math.abs(r));
        power += earL(l) ** 2 + earR(r) ** 2;
        recent[filled] = l + r;
        if (++filled < size) continue;
        heard.push(power / size);
        look();
        filled = 0;
        power = 0;
      }
    },
  };
}
export type Listener = ReturnType<typeof createListener>;

/** Integrated loudness from weighted tenths of a second, with the gates of ITU-R BS.1770. */
export function loudnessOf(heard: number[]): number {
  const blocks: number[] = [];
  for (let i = 0; i + 4 <= heard.length; i++) blocks.push(mean(heard.slice(i, i + 4)));
  const audible = blocks.filter((p) => lufs(p) > -70);
  const gate = lufs(mean(audible)) - 10;
  return lufs(mean(audible.filter((p) => lufs(p) > gate)));
}

/** Loudness of every whole minute. */
export function minutes(heard: number[]): number[] {
  const size = 60 / FRAME_SECONDS;
  return Array.from({ length: Math.floor(heard.length / size) }, (_, m) =>
    loudnessOf(heard.slice(m * size, (m + 1) * size)),
  );
}

/** Centre of the spectrum in Hz for every whole minute. */
export function brightness(frames: number[]): number[] {
  const size = (60 / FRAME_SECONDS) * BANDS;
  return Array.from({ length: Math.floor(frames.length / size) }, (_, m) => {
    let sum = 0;
    let weight = 0;
    for (let i = m * size; i < (m + 1) * size; i++) {
      const p = 10 ** ((frames[i] as number) / 10);
      const b = i % BANDS;
      sum += p * Math.sqrt((EDGES[b] as number) * (EDGES[b + 1] as number));
      weight += p;
    }
    return sum / weight;
  });
}

/**
 * Compares stretches of five seconds with every other moment and returns how alike the most alike
 * two are: 1 is the same again. Slow changes are taken out first, only the details count.
 */
export function mostAlike(frames: number[], probes: number) {
  const count = frames.length / BANDS;
  const details = new Float32Array(frames.length);
  const around = 15;
  for (let b = 0; b < BANDS; b++) {
    let sum = 0;
    let n = 0;
    let spread = 0;
    for (let f = -around; f < count; f++) {
      if (f + around < count) {
        sum += frames[(f + around) * BANDS + b] as number;
        n++;
      }
      if (f - around - 1 >= 0) {
        sum -= frames[(f - around - 1) * BANDS + b] as number;
        n--;
      }
      if (f < 0) continue;
      const v = (frames[f * BANDS + b] as number) - sum / n;
      details[f * BANDS + b] = v;
      spread += v * v;
    }
    const scale = 1 / Math.sqrt(spread / count);
    for (let f = 0; f < count; f++)
      details[f * BANDS + b] = (details[f * BANDS + b] as number) * scale;
  }
  const upTo = new Float64Array(count + 1);
  for (let f = 0; f < count; f++) {
    let sum = 0;
    for (let b = 0; b < BANDS; b++) sum += (details[f * BANDS + b] as number) ** 2;
    upTo[f + 1] = (upTo[f] as number) + sum;
  }
  const size = (at: number) => Math.sqrt((upTo[at + STRETCH] as number) - (upTo[at] as number));
  const last = count - STRETCH;
  const wide = STRETCH * BANDS;
  let best = { alike: -1, at: 0, again: 0 };
  const each: number[] = [];
  for (let p = 0; p < probes; p++) {
    const at = Math.floor((p / probes) * last);
    const own = details.subarray(at * BANDS, at * BANDS + wide);
    let most = -1;
    for (let again = 0; again < last; again++) {
      if (Math.abs(again - at) < STRETCH) continue;
      let dot = 0;
      const start = again * BANDS;
      for (let i = 0; i < wide; i += 4)
        dot +=
          (own[i] as number) * (details[start + i] as number) +
          (own[i + 1] as number) * (details[start + i + 1] as number) +
          (own[i + 2] as number) * (details[start + i + 2] as number) +
          (own[i + 3] as number) * (details[start + i + 3] as number);
      const alike = dot / (size(at) * size(again));
      if (alike > most) most = alike;
      if (alike > best.alike)
        best = { alike, at: at * FRAME_SECONDS, again: again * FRAME_SECONDS };
    }
    each.push(most);
  }
  return { ...best, typical: mean(each) };
}
