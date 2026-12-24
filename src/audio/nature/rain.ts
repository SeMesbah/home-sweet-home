/**
 * Rain around the house that drizzles, fills out and eases off over minutes. Every drop is a small
 * impact, sometimes followed by a ringing bubble, on one of four surfaces.
 */
import type { StereoLoops } from '../noise';
import {
  addBed,
  addSketch,
  between,
  blend,
  chance,
  clamp,
  curve,
  emptyPiece,
  finish,
  moments,
  PIECE,
  randomFor,
  Sketch,
  slowCurve,
  swell,
  type Curve,
  type Piece,
  type Random,
} from './dsp';

const SURFACES = ['roof', 'glass', 'leaves', 'puddle'] as const;
type Surface = (typeof SURFACES)[number];

/** Many tiny drops and a few very big ones, as in real rain. From 0 up to 1. */
const dropSize = (random: Random) => Math.min(1, -Math.log(1 - random()) / 4.5);

/** Draws one drop and returns the pitch it is heard at. */
const LAND: Record<Surface, (s: Sketch, size: number, random: Random) => number> = {
  /** Tiles and wood: a short, round knock. */
  roof(s, size, random) {
    const pitch = between(random, 420, 980) * (1.25 - 0.5 * size);
    s.clear()
      .puff(0, 0.008 + 0.01 * size, 300, 2200, 0.7, random, 0.0012)
      .ring(0, 0.02 + 0.022 * size, pitch, 0.6)
      .ring(0, 0.014 + 0.01 * size, pitch * between(random, 1.5, 1.9), 0.25);
    return pitch * 1.3;
  },
  /** A window pane: a light tick with two tones that do not fit together. */
  glass(s, size, random) {
    const pitch = between(random, 1500, 3300) * (1.15 - 0.35 * size);
    s.clear()
      .puff(0, 0.004, 900, 3600, 0.5, random, 0.0009)
      .ring(0, 0.011 + 0.014 * size, pitch, 0.5, 0.0009)
      .ring(0, 0.008 + 0.008 * size, pitch * between(random, 1.22, 1.5), 0.22, 0.0009);
    return pitch;
  },
  /** Leaves: a soft pat without any tone. */
  leaves(s, size, random) {
    const high = between(random, 1800, 4200);
    s.clear().puff(0, 0.008 + 0.018 * size, 500, high, 1, random, 0.0018, 4);
    return high * 0.6;
  },
  /** Water: the impact, then the bubble it leaves, which rises as it closes. */
  puddle(s, size, random) {
    const pitch = 420 + 2100 * (1 - size) ** 2 * between(random, 0.6, 1);
    const wait = between(random, 0.003, 0.014);
    s.clear()
      .puff(0, 0.005, 700, 3200, 0.28, random, 0.0012)
      .ring(
        wait,
        between(random, 0.022, 0.05) + 0.03 * size,
        pitch,
        0.8,
        0.0025,
        between(random, 0.1, 0.45),
      );
    return pitch;
  },
};

interface Weather {
  /** From drizzle at 0 to full rain at 1. */
  strength: Curve;
  /** How strongly a gust is brushing over, from 0 to 1. */
  gust: Curve;
  /** Where the gust is, from -1 to 1. */
  side: Curve;
  bright: Curve;
  loud: Curve;
  shares: (time: number) => Record<Surface, number>;
}

export function weather(seed: number): Weather {
  const turn = slowCurve(seed, 'strength', 200);
  const level = swell(turn, 1.1);
  const windy = slowCurve(seed, 'windy', 260);
  const breeze = curve(seed, 'breeze', 9);
  const loves = SURFACES.map((name) => slowCurve(seed, name, 230));
  const shares = { roof: 0, glass: 0, leaves: 0, puddle: 0 };
  let sharesAt = NaN;
  return {
    strength: (t) => 0.5 + 0.5 * turn(t),
    gust: (t) => Math.max(0, breeze(t)) ** 1.6 * (0.55 + 0.45 * windy(t)),
    side: curve(seed, 'side', 7),
    bright: slowCurve(seed, 'bright', 190),
    // Single drops are softened when they get big, which costs drizzle a little. This gives it back.
    loud: (t) => level(t) * 10 ** (-0.045 * turn(t)),
    shares(t) {
      if (t === sharesAt) return shares;
      sharesAt = t;
      let sum = 0;
      SURFACES.forEach((name, i) => {
        shares[name] = Math.exp(1.5 * (loves[i] as Curve)(t));
        sum += shares[name];
      });
      for (const name of SURFACES) shares[name] /= sum;
      return shares;
    },
  };
}

function bed(piece: Piece, seed: number, w: Weather) {
  const wash = (t: number, side: number) => {
    const gust = w.gust(t);
    return (
      w.loud(t) *
      blend(0.5, 0.74, w.strength(t)) *
      (1 + 0.32 * gust) *
      (1 + 0.45 * gust * side * w.side(t))
    );
  };
  // The colour of the wash follows the surfaces. What one band gains, the middle one gives.
  const low = (t: number) => 0.22 + 0.3 * w.shares(t).roof + 0.05 * w.strength(t);
  const high = (t: number) => 0.13 + 0.07 * w.bright(t) + 0.16 * w.shares(t).leaves;
  addBed(piece, seed, [
    { low: 120, high: 800, level: (t, side) => wash(t, side) * low(t) },
    { low: 500, high: 2600, level: (t, side) => wash(t, side) * (1 - low(t) - high(t)) },
    {
      low: 1700,
      high: 4600,
      level: (t, side) => wash(t, side) * high(t) * (1 + 0.5 * w.gust(t)),
    },
  ]);
}

/** Drops of one kind: how many, how much of the power they carry, and where they land. */
function drops(
  piece: Piece,
  seed: number,
  w: Weather,
  kind: { name: string; most: number; rate: Curve; share: Curve; limit: number; big: number },
) {
  const random = randomFor(seed, 'drops', kind.name, piece.number);
  const sketch = new Sketch(0.12, piece.rate);
  moments(piece, random, kind.rate, kind.most, (time, rate) => {
    const shares = w.shares(time);
    let pick = random();
    const surface = SURFACES.find((name) => (pick -= shares[name]) < 0) ?? 'puddle';
    const size = clamp(kind.big + (1 - kind.big) * dropSize(random));
    const pitch = LAND[surface](sketch, size, random);
    // The mean of size to the power of 1.5 is close to a seventh for tiny drops, a third for big ones.
    const weight = size ** 1.5 / (kind.big > 0 ? 0.33 : 0.135);
    const energy = (w.loud(time) * kind.share(time) * weight) / rate;
    addSketch(piece, sketch, time, between(random, -0.9, 0.9), energy, pitch, kind.limit);
  });
}

/** Seconds a gutter goes on dripping, if it does at all, in each stretch of the evening. */
const GUTTER = 160;

/** Now and then a gutter drips beside the window for a minute or two, never quite evenly. */
function gutter(piece: Piece, seed: number, w: Weather) {
  const end = piece.begin + PIECE.hop;
  const sketch = new Sketch(0.32, piece.rate);
  for (let turn = Math.floor(piece.begin / GUTTER); turn * GUTTER < end; turn++) {
    if (chance(seed, 'gutter', turn) > 0.45) continue;
    const own = randomFor(seed, 'gutter place', turn);
    const beat = between(own, 1.1, 2.1);
    const pitch = between(own, 520, 860);
    const pan = between(own, 0.25, 0.75) * (own() < 0.5 ? -1 : 1);
    const lasts = between(own, 60, GUTTER - 15);
    for (let n = Math.max(0, Math.floor((piece.begin - turn * GUTTER) / beat) - 1); ; n++) {
      const random = randomFor(seed, 'drip', turn, n);
      const at = (n + 0.5 * random()) * beat;
      const time = turn * GUTTER + at;
      if (at > lasts || time >= end) break;
      if (time < piece.begin || random() < 0.12) continue;
      const near = Math.sin((Math.PI * at) / lasts) ** 0.7;
      const tone = pitch * between(random, 0.93, 1.1);
      sketch
        .clear()
        .puff(0, 0.006, 600, 2400, 0.2, random)
        .ring(0.006, 0.075, tone, 0.8, 0.003, 0.22)
        // The pipe answers.
        .ring(0.05, 0.09, tone * 0.62, 0.18, 0.008)
        .ring(0.12, 0.1, tone * 0.98, 0.07, 0.01);
      if (random() < 0.3) sketch.ring(0.16, 0.05, tone * 1.32, 0.35, 0.003, 0.2);
      const energy = 0.075 * near * between(random, 0.6, 1.3) * w.loud(time);
      addSketch(piece, sketch, time, pan, energy, tone, 0.14);
    }
  }
}

export function rain(sampleRate: number, seed: number, number: number): StereoLoops {
  const piece = emptyPiece(sampleRate, number);
  const w = weather(seed);
  bed(piece, seed, w);
  drops(piece, seed, w, {
    name: 'fine',
    most: 480,
    rate: (t) => blend(70, 340, w.strength(t)) * (1 + 0.4 * w.gust(t)),
    share: (t) => blend(0.29, 0.2, w.strength(t)),
    limit: 0.16,
    big: 0,
  });
  drops(piece, seed, w, {
    name: 'near',
    most: 10,
    rate: (t) => blend(4.5, 2.2, w.strength(t)) * (1 + 0.5 * w.gust(t)),
    share: (t) => blend(0.17, 0.05, w.strength(t)),
    limit: 0.2,
    big: 0.35,
  });
  gutter(piece, seed, w);
  return finish(piece, 1.1);
}
