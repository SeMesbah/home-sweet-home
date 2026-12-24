/**
 * Building blocks for sound that never comes back. A sound is an endless row of pieces, and every
 * slow change is a function of time, so a piece can be made on its own and still fits its neighbours.
 *
 * Loudness is planned, not corrected afterwards: every part gets a share of the power that is heard
 * as -23 LUFS, whatever its pitch and however many single sounds it is made of.
 */
import { seededRandom } from '../../core/random';
import { highpass, lowpass, type Biquad } from '../filters';
import { headShelf, rumbleCut } from '../loudness';
import { TARGET_LUFS, type StereoLoops } from '../noise';

export type Random = () => number;
/** A slow change: seconds since the sound began, to -1 up to 1. */
export type Curve = (time: number) => number;

/** Seconds from one piece to the next, and how long each one lies over the one after it. */
export const PIECE = { hop: 35, overlap: 4 };

/** The power of both sides together that measures as the common loudness. */
export const FULL_POWER = 10 ** ((TARGET_LUFS + 0.691) / 10);

export const between = (random: Random, low: number, high: number) => low + (high - low) * random();
export const clamp = (v: number, low = 0, high = 1) => Math.min(high, Math.max(low, v));
export const blend = (a: number, b: number, share: number) => a + (b - a) * share;
export const decibels = (db: number) => 10 ** (db / 20);

/** One well mixed number for any row of numbers and names. */
export function hash(...parts: (number | string)[]): number {
  let h = 0x9e3779b9;
  const take = (n: number) => {
    h = Math.imul(h ^ n, 0x85ebca6b);
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
  };
  for (const part of parts) {
    if (typeof part === 'number') take(part | 0);
    else for (let i = 0; i < part.length; i++) take(part.charCodeAt(i) + 1);
  }
  return h >>> 0;
}

export const randomFor = (...parts: (number | string)[]) => seededRandom(hash(...parts));
export const chance = (...parts: (number | string)[]) => hash(...parts) / 4294967296;

/** Smooth movement through random points that lie `spacing` seconds apart. Has no end. */
export function curve(seed: number, name: string, spacing: number): Curve {
  const own = hash(seed, name);
  let knot = NaN;
  let from = 0;
  let to = 0;
  return (time) => {
    const at = time / spacing;
    const k = Math.floor(at);
    if (k !== knot) {
      knot = k;
      from = chance(own, k) * 2 - 1;
      to = chance(own, k + 1) * 2 - 1;
    }
    const u = at - k;
    return from + (to - from) * u * u * (3 - 2 * u);
  };
}

/** Changes over 3 to 20 minutes: one long movement and a shorter one on top. */
export function slowCurve(seed: number, name: string, spacing = 210): Curve {
  const long = curve(seed, name, spacing);
  const short = curve(seed, `${name}+`, Math.max(95, spacing * 0.43));
  return (time) => clamp(1.15 * long(time) + 0.45 * short(time), -1, 1);
}

/** Gentle level changes, in decibels. A sound begins at its middle level, so mixes start matched. */
export function swell(c: Curve, db: number): Curve {
  return (time) => 10 ** ((db * c(time) * Math.min(1, time / 150)) / 10);
}

export interface Piece extends StereoLoops {
  rate: number;
  number: number;
  /** Seconds since the sound began. */
  begin: number;
}

export function emptyPiece(rate: number, number: number): Piece {
  const length = Math.round((PIECE.hop + PIECE.overlap) * rate);
  return {
    rate,
    number,
    begin: number * PIECE.hop,
    left: new Float32Array(length),
    right: new Float32Array(length),
  };
}

/** What a filter lets through at one frequency, as a factor on power. */
function response(f: Biquad, w: number): number {
  const [c1, s1, c2, s2] = [Math.cos(w), Math.sin(w), Math.cos(2 * w), Math.sin(2 * w)];
  const up = (f.b0 + f.b1 * c1 + f.b2 * c2) ** 2 + (f.b1 * s1 + f.b2 * s2) ** 2;
  return up / ((1 + f.a1 * c1 + f.a2 * c2) ** 2 + (f.a1 * s1 + f.a2 * s2) ** 2);
}

const STEP_HZ = 20;
const weights = new Map<number, Float32Array>();

const passed = new Map<string, number>();

/** Weighted power of white noise between -1 and 1 behind the two filters of a band. */
function noisePower(low: number, high: number, rate: number): number {
  const key = `${low} ${high} ${rate}`;
  let power = passed.get(key);
  if (power === undefined) {
    const filters = [highpass(low, rate), lowpass(high, rate), headShelf(rate), rumbleCut(rate)];
    let sum = 0;
    for (let k = 0; k < 2048; k++)
      sum += filters.reduce((p, f) => p * response(f, (Math.PI * (k + 0.5)) / 2048), 1);
    // White noise has a power of one third.
    power = sum / 2048 / 3;
    passed.set(key, power);
  }
  return power;
}

/** How strongly the ear's weighting counts a frequency, as a factor on power. */
export function heardAt(frequency: number, rate: number): number {
  let table = weights.get(rate);
  if (!table) {
    const [shelf, cut] = [headShelf(rate), rumbleCut(rate)];
    table = Float32Array.from({ length: rate / 2 / STEP_HZ }, (_, k) => {
      const w = (2 * Math.PI * (k + 0.5) * STEP_HZ) / rate;
      return response(shelf, w) * response(cut, w);
    });
    weights.set(rate, table);
  }
  return table[Math.min(table.length - 1, Math.floor(frequency / STEP_HZ))] as number;
}

export interface Band {
  low: number;
  high: number;
  /** Power at a time, as a share of the full power. `side` is -1 for left and 1 for right. */
  level: (time: number, side: -1 | 1) => number;
}

const BLOCK = 128;

/**
 * Steady noise in a few bands whose levels move by themselves. The edges fade so that two pieces
 * lying over each other always add up to the same power.
 */
export function addBed(piece: Piece, seed: number, bands: Band[]): void {
  const { rate } = piece;
  const fade = PIECE.overlap * rate;
  const length = piece.left.length;
  const white = new Float32Array(length);
  for (const side of [-1, 1] as const) {
    const out = side < 0 ? piece.left : piece.right;
    let state = hash(seed, 'bed', piece.number, side) | 1;
    for (let i = 0; i < length; i++) {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      white[i] = state / 2147483648;
    }
    for (const band of bands) {
      const h = highpass(band.low, rate);
      const l = lowpass(band.high, rate);
      // Each side carries half of the power.
      const unit = FULL_POWER / 2 / noisePower(band.low, band.high, rate);
      const gainAt = (i: number) => {
        const power = Math.max(0, band.level(piece.begin + i / rate, side));
        const into = Math.sin((Math.PI / 2) * Math.min(1, i / fade));
        const outOf = Math.sin((Math.PI / 2) * clamp((length - i) / fade));
        return Math.sqrt(unit * power) * into * outOf;
      };
      let x1 = 0,
        x2 = 0,
        y1 = 0,
        y2 = 0,
        z1 = 0,
        z2 = 0;
      let gain = gainAt(0);
      for (let start = 0; start < length; start += BLOCK) {
        const end = Math.min(length, start + BLOCK);
        const step = (gainAt(end) - gain) / (end - start);
        for (let i = start; i < end; i++) {
          const x = white[i] as number;
          const y = h.b0 * x + h.b1 * x1 + h.b2 * x2 - h.a1 * y1 - h.a2 * y2;
          const z = l.b0 * y + l.b1 * y1 + l.b2 * y2 - l.a1 * z1 - l.a2 * z2;
          x2 = x1;
          x1 = x;
          y2 = y1;
          y1 = y;
          z2 = z1;
          z1 = z;
          gain += step;
          out[i] = (out[i] as number) + z * gain;
        }
      }
    }
  }
}

/** Times of single sounds that belong to this piece, at a rate per second that may change. */
export function moments(
  piece: Piece,
  random: Random,
  rate: Curve,
  most: number,
  each: (time: number, rate: number) => void,
): void {
  const end = piece.begin + PIECE.hop;
  let time = piece.begin;
  for (;;) {
    time -= Math.log(1 - random()) / most;
    if (time >= end) return;
    const now = rate(time);
    if (random() * most < now) each(time, now);
  }
}

/** One short sound, drawn before it is placed. */
export class Sketch {
  readonly data: Float32Array<ArrayBuffer>;
  readonly rate: number;
  length = 0;

  constructor(seconds: number, rate: number) {
    this.rate = rate;
    this.data = new Float32Array(Math.ceil(seconds * rate));
  }

  /** An empty page. */
  clear(): this {
    this.data.fill(0, 0, this.length);
    this.length = 0;
    return this;
  }

  /** Makes room for a sound and returns how many samples of it fit. */
  private room(start: number, seconds: number): number {
    const count = Math.min(Math.floor(seconds * this.rate), this.data.length - start);
    this.length = Math.max(this.length, start + count);
    return count;
  }

  /** A struck, dying tone. `bend` is how much higher it has become at its end. */
  ring(at: number, seconds: number, pitch: number, level: number, attack = 0.0015, bend = 0): this {
    const { data, rate } = this;
    const start = Math.floor(at * rate);
    const count = this.room(start, seconds);
    const rise = Math.max(2, attack * rate);
    const fall = Math.exp(-5 / count);
    const turn = (2 * Math.PI * pitch) / rate;
    // A pointer that turns by a small step each sample, and the step itself turns when the tone
    // bends. That is much cheaper than asking for a sine every time.
    const [bendCos, bendSin] = [Math.cos((turn * bend) / count), Math.sin((turn * bend) / count)];
    let stepCos = Math.cos(turn);
    let stepSin = Math.sin(turn);
    let cos = 1;
    let sin = 0;
    let size = level;
    for (let i = 0; i < count; i++) {
      const c = cos * stepCos - sin * stepSin;
      sin = cos * stepSin + sin * stepCos;
      cos = c;
      if (bend) {
        const sc = stepCos * bendCos - stepSin * bendSin;
        stepSin = stepCos * bendSin + stepSin * bendCos;
        stepCos = sc;
      }
      let shape = size;
      if (i < rise) shape *= 0.5 - 0.5 * Math.cos((Math.PI * i) / rise);
      const left = count - i;
      if (left < rise * 2) shape *= left / (rise * 2);
      data[start + i] = (data[start + i] as number) + shape * sin;
      size *= fall;
    }
    return this;
  }

  /** A puff of noise around a pitch. */
  puff(
    at: number,
    seconds: number,
    low: number,
    high: number,
    level: number,
    random: Random,
    attack = 0.0015,
    dying = 5,
  ): this {
    const { data, rate } = this;
    const start = Math.floor(at * rate);
    const count = this.room(start, seconds);
    const rise = Math.max(2, attack * rate);
    const fall = Math.exp(-dying / count);
    const keepLow = 1 - Math.exp((-2 * Math.PI * high) / rate);
    const keepCut = 1 - Math.exp((-2 * Math.PI * low) / rate);
    let a = 0,
      b = 0,
      c = 0;
    let size = level * 1.6;
    for (let i = 0; i < count; i++) {
      a += (random() * 2 - 1 - a) * keepLow;
      b += (a - b) * keepLow;
      c += (b - c) * keepCut;
      const into = i < rise ? 0.5 - 0.5 * Math.cos((Math.PI * i) / rise) : 1;
      const left = count - i;
      const outOf = left < rise * 2 ? left / (rise * 2) : 1;
      data[start + i] = (data[start + i] as number) + size * into * outOf * (b - c);
      size *= fall;
    }
    return this;
  }
}

/**
 * Adds a sketch to a piece. `energy` is its share of the full power times seconds, counted as heard
 * at `pitch`. It never rises above `limit`, and gets there softly.
 */
export function addSketch(
  piece: Piece,
  sketch: Sketch,
  time: number,
  pan: number,
  energy: number,
  pitch: number,
  limit: number,
): void {
  const { data, length, rate } = sketch;
  let sum = 0;
  let peak = 0;
  for (let i = 0; i < length; i++) {
    const v = data[i] as number;
    sum += v * v;
    peak = Math.max(peak, Math.abs(v));
  }
  if (sum === 0) return;
  const loud = Math.sqrt((energy * FULL_POWER * rate) / (sum * heardAt(pitch, rate)));
  addScaled(piece, data, length, time, pan, (limit * Math.tanh((loud * peak) / limit)) / peak);
}

/** Brings a finished piece to its place among the other sounds. The step is found by measuring. */
export function finish({ left, right }: Piece, db: number): StereoLoops {
  const gain = decibels(db);
  for (const side of [left, right])
    for (let i = 0; i < side.length; i++) side[i] = (side[i] as number) * gain;
  return { left, right };
}

export function addScaled(
  piece: Piece,
  data: Float32Array,
  length: number,
  time: number,
  pan: number,
  gain: number,
): void {
  const { left, right, rate, begin } = piece;
  const start = Math.max(0, Math.round((time - begin) * rate));
  const angle = ((clamp(pan, -1, 1) + 1) * Math.PI) / 4;
  const [l, r] = [gain * Math.cos(angle), gain * Math.sin(angle)];
  const count = Math.min(length, left.length - start);
  for (let i = 0; i < count; i++) {
    const v = data[i] as number;
    left[start + i] = (left[start + i] as number) + v * l;
    right[start + i] = (right[start + i] as number) + v * r;
  }
}
