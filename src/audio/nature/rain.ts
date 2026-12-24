/**
 * Three kinds of rain made of nothing but drops. Drops fall evenly over the ground around the
 * listener, so there are many faint ones far away and few clear ones close by. That unevenness is
 * what the ear knows as rain; steady noise lacks it. The only steady sound is a soft bed far below,
 * for the rain too far away to be made of drops.
 *
 * Over minutes each rain slowly comes nearer or draws away, and thickens or thins. Under the roof it
 * moves between window and roof instead. It begins in the middle.
 */
import type { StereoLoops } from '../noise';
import { scatter, type Layer, type Weather } from './drops';
import {
  addBed,
  between,
  clamp,
  curve,
  decibels,
  emptyPiece,
  finish,
  randomFor,
  slowCurve,
  type Band,
} from './dsp';

const bell = (random: () => number) =>
  Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());

/** Evenly spread on a scale of octaves. */
const octaves = (random: () => number, low: number, high: number) => low * (high / low) ** random();

/** Distance of a drop that fell somewhere between two circles, heard from `height` above ground. */
function distance(random: () => number, from: number, to: number, height: number): number {
  return Math.sqrt(from * from + (to * to - from * from) * random() + height * height);
}

/** How far the long arc moves near against far, and the number of drops, at most. In decibels. */
const NEAR_DB = 2.5;
const MORE_DB = 2;

/** The long arc of one rain: two slow changes from -1 to 1 that grow from nothing, like a swell. */
export function longArc(seed: number, name: string) {
  const near = slowCurve(seed, `${name} near`, 230);
  const falling = slowCurve(seed, `${name} falling`, 200);
  const grown = (t: number) => Math.min(1, t / 150);
  return {
    near: (t: number) => near(t) * grown(t),
    falling: (t: number) => falling(t) * grown(t),
  };
}

export interface Kind {
  name: string;
  wave: number;
  flutter: number;
  /** Decibels that bring it exactly to its place. Found by measuring. */
  trim: number;
  /** The rain too far away to be made of drops: bands and their share of the power. */
  bed: { low: number; high: number; share: number }[];
  layers: Layer[];
}

const make =
  (kind: Kind) =>
  (sampleRate: number, seed: number, number: number): StereoLoops => {
    const piece = emptyPiece(sampleRate, number);
    const w = weather(seed, kind);
    // The bed is the farthest rain of all. It grows with the number of drops as they do together.
    const bed = (t: number) => w.density(t) * w.power(-1, t) * w.thick(t);
    addBed(
      piece,
      hash2(seed, kind.name),
      kind.bed.map(({ low, high, share }): Band => ({
        low,
        high,
        level: (t, side) => share * bed(t) * (1 + 0.25 * w.gust(t) * side * w.side(t)),
      })),
    );
    // Two ears near each other share most of the deep sound around them.
    const { left, right } = piece;
    const [own, other] = [Math.cos(0.36), Math.sin(0.36)];
    for (let i = 0; i < left.length; i++) {
      const [l, r] = [left[i] as number, right[i] as number];
      left[i] = own * l + other * r;
      right[i] = own * r + other * l;
    }
    for (const layer of kind.layers) scatter(piece, seed, kind.name, w, layer);
    return finish(piece, kind.trim);
  };
const hash2 = (seed: number, name: string) => Math.floor(randomFor(seed, name)() * 2 ** 31);

/** At an open window: soft pats on leaves, a fine patter in the grass, air. */
const GARDEN: Kind = {
  name: 'garden',
  wave: 1.5,
  flutter: 0.5,
  trim: 0.55,
  bed: [
    { low: 90, high: 450, share: 0.09 },
    { low: 400, high: 3500, share: 0.07 },
  ],
  layers: [
    {
      // Leaves within reach: the pats one can tell apart.
      name: 'leaves',
      lean: 1,
      rate: 24,
      share: 0.2,
      kinds: 260,
      gusty: 0.9,
      limit: 0.21,
      varied: true,
      draw(random) {
        const size = Math.exp(0.45 * bell(random));
        const far = distance(random, 0.8, 4, 0.9);
        return {
          level: size / far,
          low: octaves(random, 160, 480) / size ** 0.4,
          high: octaves(random, 1500, 5200) / size ** 0.5,
          attack: octaves(random, 0.0003, 0.0011),
          decay: octaves(random, 0.0018, 0.0065) * size ** 0.4,
          push: between(random, 0.2, 0.9),
          splashes: Math.floor(random() * 4),
          aside: random() ** 0.8,
          same: 0.95,
          tail: { power: 0.09, seconds: 0.075, high: 2600 },
        };
      },
    },
    {
      // The bushes around: hundreds of small pats of every colour.
      name: 'bushes',
      lean: 0,
      rate: 260,
      share: 0.33,
      kinds: 520,
      gusty: 0.5,
      limit: 0.2,
      draw(random) {
        const size = Math.exp(0.65 * bell(random));
        const far = distance(random, 3, 14, 1);
        return {
          level: size / far,
          low: octaves(random, 220, 800),
          high: octaves(random, 2000, 7500) / (1 + far * 0.03),
          attack: octaves(random, 0.0003, 0.001),
          decay: octaves(random, 0.0012, 0.005),
          push: between(random, 0, 0.6),
          splashes: random() < 0.35 ? 1 : 0,
          aside: random() ** 0.8,
          same: 0.85,
        };
      },
    },
    {
      // Grass and wet ground: fine and bright.
      name: 'grass',
      lean: 1,
      rate: 3200,
      share: 0.11,
      kinds: 520,
      gusty: 0.25,
      limit: 0.08,
      draw(random) {
        const far = distance(random, 1.5, 9, 1.2);
        return {
          level: Math.exp(0.4 * bell(random)) / far,
          low: octaves(random, 900, 2600),
          high: octaves(random, 4500, 9500),
          attack: 0.0001,
          decay: octaves(random, 0.0004, 0.0016),
          push: between(random, 0, 0.5),
          splashes: 0,
          aside: random() ** 0.8,
          same: 0.85,
        };
      },
    },
    {
      // The garden behind it, blurred by everything in between.
      name: 'garden',
      lean: -1,
      rate: 2200,
      share: 0.2,
      kinds: 640,
      gusty: 0.2,
      limit: 0.1,
      draw(random) {
        const far = distance(random, 12, 45, 1);
        return {
          level: Math.exp(0.6 * bell(random)) / far,
          low: octaves(random, 200, 900),
          high: octaves(random, 2200, 6000) / (0.7 + far * 0.02),
          attack: octaves(random, 0.0008, 0.002),
          decay: octaves(random, 0.002, 0.006),
          push: 0,
          splashes: 0,
          aside: random() ** 0.8,
          same: 0.75,
        };
      },
    },
  ],
};

/** Inside the library: the roof above, the pane beside, and a small room full of wood and books. */
const ROOF: Kind = {
  name: 'roof',
  wave: 1.2,
  flutter: 0.45,
  trim: 0.54,
  bed: [
    { low: 70, high: 420, share: 0.09 },
    { low: 300, high: 1500, share: 0.09 },
  ],
  layers: [
    {
      // Single taps on the tiles overhead, softened by wood.
      name: 'taps',
      lean: -1,
      rate: 17,
      share: 0.17,
      kinds: 150,
      gusty: 0.7,
      limit: 0.18,
      varied: true,
      draw(random) {
        const size = Math.exp(0.45 * bell(random));
        const far = distance(random, 0, 2.6, 1.5);
        return {
          level: size / far,
          low: octaves(random, 90, 260) / size ** 0.3,
          high: octaves(random, 520, 1900) / size ** 0.5,
          attack: octaves(random, 0.0006, 0.0018),
          decay: octaves(random, 0.004, 0.011) * size ** 0.3,
          push: between(random, 0.1, 0.7),
          splashes: Math.floor(random() * 3),
          aside: 0.75 * random(),
          same: 0.93,
          tail: { power: 0.3, seconds: 0.24, high: 1100 },
        };
      },
    },
    {
      // The rest of the roof.
      name: 'roof',
      lean: -1,
      rate: 240,
      share: 0.42,
      kinds: 420,
      gusty: 0.4,
      limit: 0.18,
      draw(random) {
        const far = distance(random, 1.5, 8, 1.5);
        return {
          level: Math.exp(0.65 * bell(random)) / far,
          low: octaves(random, 90, 380),
          high: octaves(random, 600, 2600) / (0.8 + far * 0.06),
          attack: octaves(random, 0.0006, 0.002),
          decay: octaves(random, 0.003, 0.009),
          push: between(random, 0, 0.5),
          splashes: random() < 0.3 ? 1 : 0,
          aside: 0.9 * random(),
          same: 0.75,
          tail: random() < 0.15 ? { power: 0.5, seconds: 0.12, high: 1100 } : undefined,
        };
      },
    },
    {
      // The window on the right: light, short, never sharp.
      name: 'pane',
      lean: 2,
      rate: 30,
      share: 0.04,
      kinds: 160,
      gusty: 1.1,
      limit: 0.1,
      varied: true,
      right: 0.86,
      draw(random) {
        const size = Math.exp(0.5 * bell(random));
        return {
          level: size / distance(random, 0, 1.5, 1.3),
          low: octaves(random, 450, 1200),
          high: octaves(random, 1700, 3800) / size ** 0.3,
          attack: octaves(random, 0.0002, 0.0006),
          decay: octaves(random, 0.0009, 0.003),
          push: between(random, 0.2, 0.8),
          splashes: random() < 0.4 ? 1 : 0,
          aside: between(random, 0.35, 0.8),
          same: 0.94,
          tail: { power: 0.25, seconds: 0.17, high: 1900 },
        };
      },
    },
    {
      // The rain outside, through glass and walls.
      name: 'outside',
      lean: 1,
      rate: 1800,
      share: 0.18,
      kinds: 520,
      gusty: 0.25,
      limit: 0.1,
      draw(random) {
        const far = distance(random, 4, 18, 2);
        return {
          level: Math.exp(0.6 * bell(random)) / far,
          low: octaves(random, 160, 800),
          high: octaves(random, 800, 2500),
          attack: octaves(random, 0.0006, 0.002),
          decay: octaves(random, 0.0016, 0.006),
          push: 0,
          splashes: 0,
          aside: 0.9 * random(),
          same: 0.75,
        };
      },
    },
  ],
};

/** Dense, even rain some way off. Hardly a drop stands out, yet all of it is drops. */
const STEADY: Kind = {
  name: 'steady',
  wave: 0.7,
  flutter: 0.4,
  trim: 0.29,
  bed: [
    { low: 80, high: 380, share: 0.14 },
    { low: 450, high: 3000, share: 0.09 },
  ],
  layers: [
    {
      name: 'closer',
      lean: 1,
      rate: 260,
      share: 0.3,
      kinds: 520,
      gusty: 0.3,
      limit: 0.12,
      draw(random) {
        const far = distance(random, 5, 14, 2);
        return {
          level: Math.exp(0.6 * bell(random)) / far,
          low: octaves(random, 200, 800),
          high: octaves(random, 1500, 5000),
          attack: octaves(random, 0.0005, 0.0014),
          decay: octaves(random, 0.0015, 0.005),
          push: between(random, 0, 0.4),
          splashes: random() < 0.3 ? 1 : 0,
          aside: random() ** 0.8,
          same: 0.75,
        };
      },
    },
    {
      name: 'fine',
      lean: 1,
      rate: 3600,
      share: 0.1,
      kinds: 520,
      gusty: 0.2,
      limit: 0.06,
      draw(random) {
        return {
          level: Math.exp(0.4 * bell(random)) / distance(random, 4, 12, 3),
          low: octaves(random, 800, 2200),
          high: octaves(random, 3800, 8000),
          attack: 0.0002,
          decay: octaves(random, 0.0005, 0.0018),
          push: 0,
          splashes: 0,
          aside: random() ** 0.8,
          same: 0.7,
        };
      },
    },
    {
      name: 'far',
      lean: -1,
      rate: 2200,
      share: 0.37,
      kinds: 640,
      gusty: 0.15,
      limit: 0.1,
      draw(random) {
        const far = distance(random, 12, 50, 2);
        return {
          level: Math.exp(0.6 * bell(random)) / far,
          low: octaves(random, 150, 700),
          high: octaves(random, 1400, 4600) / (0.7 + far * 0.02),
          attack: octaves(random, 0.0008, 0.0025),
          decay: octaves(random, 0.002, 0.008),
          push: 0,
          splashes: 0,
          aside: random() ** 0.8,
          same: 0.75,
        };
      },
    },
  ],
};

/** Rain comes in sheets: slow waves over half a minute, gusts, and a restless little flutter. */
function weather(seed: number, kind: Kind): Weather {
  const { name, wave, flutter } = kind;
  const own = (part: string, spacing: number) => curve(seed, `${name} ${part}`, spacing);
  const [long, middle, breeze] = [own('long', 41), own('middle', 13), own('breeze', 8)];
  const [quick, quicker, side, sway] = [
    own('quick', 1.7),
    own('quicker', 0.55),
    own('side', 6),
    own('sway', 0.9),
  ];
  const gust = (t: number) => Math.max(0, breeze(t)) ** 1.5;
  const { near, falling } = longArc(seed, name);
  const shares = [
    ...kind.layers.map(({ lean, share }) => ({ lean, share })),
    ...kind.bed.map(({ share }) => ({ lean: -1, share })),
  ];
  const whole = shares.reduce((sum, { share }) => sum + share, 0);
  const tilt = (lean: number, t: number) => 10 ** ((NEAR_DB * lean * near(t)) / 10);
  return {
    gust,
    thick: (t) => 10 ** ((MORE_DB * falling(t)) / 10),
    // What near and far gain and lose evens out. More drops are each a little fainter, so that the
    // whole grows only half as much as their number.
    power(lean, t) {
      const all = shares.reduce((sum, part) => sum + part.share * tilt(part.lean, t), 0);
      return ((tilt(lean, t) / all) * whole) / 10 ** ((MORE_DB * falling(t)) / 20);
    },
    density: (t) =>
      decibels(
        2 *
          (wave * (0.7 * long(t) + 0.45 * middle(t)) +
            flutter * (0.6 * quick(t) + 0.5 * quicker(t))),
      ),
    side: (t) => clamp(0.7 * side(t) + 0.45 * sway(t), -1, 1),
  };
}

/** The recipes, also for the test that listens to single drops. */
export const RAIN_KINDS = { rainRoof: ROOF, rainGarden: GARDEN, rainSteady: STEADY };

/** At an open window: soft pats on leaves, a fine patter in the grass, air. */
export const rainGarden = make(GARDEN);
/** Inside the library: the roof above, the pane beside, and a small room full of wood and books. */
export const rainRoof = make(ROOF);
/** Dense, even rain some way off. Hardly a drop stands out, yet all of it is drops. */
export const rainSteady = make(STEADY);
