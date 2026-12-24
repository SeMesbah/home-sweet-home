/**
 * Three fires: a small hearth, a big crackling fire and glowing embers. Flames flare and calm over
 * minutes. Crackle sizes follow a power law, as measured in cracking wood, with a soft upper limit.
 */
import type { StereoLoops } from '../noise';
import {
  addBed,
  addSketch,
  between,
  blend,
  curve,
  emptyPiece,
  finish,
  moments,
  randomFor,
  Sketch,
  slowCurve,
  swell,
  type Curve,
  type Piece,
  type Random,
} from './dsp';

interface Hearth {
  /** Shares of the power. Together with the crackles they make one. */
  rumble: number;
  flame: number;
  crackle: number;
  /** Highest pitch of the flames, calm and flaring. */
  bright: [number, number];
  /** Bunches of crackles per second, calm and flaring. */
  bunches: [number, number];
  /** Most crackles in one bunch. */
  crowd: number;
  /** How deep the flames flutter. */
  flutter: number;
  /** The loudest a single crackle may become. */
  limit: number;
  /** How likely each timbre is: dry twig, resin pop, ember tick. */
  timbres: [number, number, number];
  /** Per minute: damp wood hissing, and a log that settles. */
  hisses: number;
  settles: number;
  /** Decibels that bring it to the common loudness. */
  trim: number;
}

const HEARTHS = {
  fire: {
    rumble: 0.6,
    flame: 0.21,
    crackle: 0.19,
    bright: [1300, 2100],
    bunches: [0.9, 2.6],
    crowd: 7,
    flutter: 0.45,
    limit: 0.17,
    timbres: [0.72, 0.14, 0.14],
    hisses: 1.1,
    settles: 0.3,
    trim: 1.3,
  },
  fireBig: {
    rumble: 0.46,
    flame: 0.27,
    crackle: 0.27,
    bright: [1700, 2900],
    bunches: [2.2, 5.5],
    crowd: 12,
    flutter: 0.7,
    limit: 0.24,
    timbres: [0.7, 0.22, 0.08],
    hisses: 1.6,
    settles: 0.55,
    trim: 1.2,
  },
  embers: {
    rumble: 0.64,
    flame: 0.26,
    crackle: 0.1,
    bright: [800, 1200],
    bunches: [0.35, 1.1],
    crowd: 4,
    flutter: 0.2,
    limit: 0.1,
    timbres: [0.22, 0.06, 0.72],
    hisses: 0.8,
    settles: 0.22,
    trim: 1.25,
  },
} satisfies Record<string, Hearth>;

export type FireKind = keyof typeof HEARTHS;

const EXPONENT = 1.4;
/** The biggest crackle carries this many times the energy of the smallest. */
const RANGE = 700;

/** Energy of one crackle: very many small ones, few big ones. The mean is one. */
export function crackleEnergy(u: number): number {
  const e = 1 - EXPONENT;
  const raw = (1 - u * (1 - RANGE ** e)) ** (1 / e);
  const mean = ((e / (e + 1)) * (RANGE ** (e + 1) - 1)) / (RANGE ** e - 1);
  return raw / mean;
}

/** Draws one crackle and returns the pitch it is heard at. Bigger ones last longer and are duller. */
const CRACK = [
  function twig(s: Sketch, at: number, big: number, level: number, random: Random) {
    const high = between(random, 1800, 3600) * (1.1 - 0.4 * big);
    const low = between(random, 500, 1500);
    s.puff(
      at,
      between(random, 0.012, 0.024) + 0.024 * big,
      low,
      high,
      level,
      random,
      0.0024 + 0.003 * big,
      4,
    );
    // Wood that splits lets go twice.
    if (random() < 0.35)
      s.puff(at + between(random, 0.004, 0.012), 0.014, low, high, level * 0.5, random, 0.0024);
    return high * 0.65;
  },
  function resin(s: Sketch, at: number, big: number, level: number, random: Random) {
    const pitch = between(random, 230, 640) * (1.2 - 0.4 * big);
    s.puff(at, 0.014, 400, 1800, level * 0.4, random, 0.003)
      .ring(at, 0.03 + 0.045 * big, pitch, level * 0.6, 0.0035, -0.15)
      .ring(at, 0.02, pitch * between(random, 1.7, 2.4), level * 0.2, 0.002);
    return pitch * 1.4;
  },
  function ember(s: Sketch, at: number, _big: number, level: number, random: Random) {
    const pitch = between(random, 1600, 3300);
    s.puff(at, 0.009, 1200, 3400, level * 0.35, random, 0.002).ring(
      at,
      between(random, 0.012, 0.022),
      pitch,
      level * 0.5,
      0.002,
    );
    return pitch;
  },
];

function crackles(piece: Piece, seed: number, h: Hearth, flare: Curve, loud: Curve) {
  const random = randomFor(seed, 'crackles', piece.number);
  const damp = slowCurve(seed, 'damp', 250);
  const dry = slowCurve(seed, 'dry', 200);
  // Moments with many crackles and moments with hardly any.
  const mood = curve(seed, 'mood', 6);
  const sketch = new Sketch(1.6, piece.rate);
  const rate: Curve = (t) =>
    blend(h.bunches[0], h.bunches[1], 0.5 + 0.5 * flare(t)) * (1 + 0.75 * mood(t));
  moments(piece, random, rate, h.bunches[1] * 1.75, (time, now) => {
    const pan = between(random, -0.45, 0.45);
    const count = 1 + Math.floor(h.crowd * random() ** 2.2);
    const [twig, resin, tick] = h.timbres;
    const shares = [twig * (1 + 0.5 * dry(time)), resin * (1 + 0.8 * damp(time)), tick] as const;
    let at = 0;
    let gap = between(random, 0.012, 0.13);
    let energy = 0;
    let pitch = 0;
    sketch.clear();
    for (let n = 0; n < count && at < 1.4; n++) {
      const own = crackleEnergy(random());
      const big = Math.min(1, own / 12);
      let pick = random() * (shares[0] + shares[1] + shares[2]);
      const kind = shares.findIndex((share) => (pick -= share) < 0);
      const draw = CRACK[Math.max(0, kind)] as (typeof CRACK)[number];
      const at1 = draw(sketch, at, big, Math.sqrt(own), random);
      pitch += at1 * own;
      energy += own;
      // A bunch hurries or tires, it never ticks evenly.
      gap = Math.min(0.4, Math.max(0.008, gap * between(random, 0.55, 1.7)));
      at += gap;
    }
    // The mean number of crackles in a bunch: one, and the crowd times the mean of u^2.2, rounded down.
    const mean = 0.62 + h.crowd / 3.2;
    const share = (loud(time) * h.crackle * energy) / mean / now;
    addSketch(piece, sketch, time, pan, share, pitch / energy, h.limit);
  });
}

/** Damp wood hisses for a moment. */
function hisses(piece: Piece, seed: number, h: Hearth) {
  const random = randomFor(seed, 'hisses', piece.number);
  const damp = slowCurve(seed, 'damp', 250);
  const sketch = new Sketch(3, piece.rate);
  const rate: Curve = (t) => (h.hisses / 60) * (1 + 0.9 * damp(t));
  moments(piece, random, rate, h.hisses / 30, (time) => {
    const seconds = between(random, 0.7, 2.8);
    const high = between(random, 2200, 3800);
    sketch.clear().puff(0, seconds, 1200, high, 1, random, seconds * 0.35, 1.6);
    const energy = 0.045 * seconds * between(random, 0.4, 1);
    addSketch(piece, sketch, time, between(random, -0.35, 0.35), energy, high * 0.7, 0.06);
  });
}

/** A log settles: two or three soft, low thuds, and a little ash that follows. */
function settles(piece: Piece, seed: number, h: Hearth) {
  const random = randomFor(seed, 'settles', piece.number);
  const sketch = new Sketch(1.8, piece.rate);
  moments(
    piece,
    random,
    () => h.settles / 60,
    h.settles / 60,
    (time) => {
      sketch.clear();
      let at = 0;
      for (let n = 0; n < 2 + Math.floor(random() * 2); n++) {
        const pitch = between(random, 85, 150);
        const level = between(random, 0.45, 1);
        sketch
          .ring(at, between(random, 0.14, 0.24), pitch, level, 0.014, -0.2)
          .puff(at, 0.09, 150, 700, level * 0.35, random, 0.012);
        at += between(random, 0.12, 0.4);
      }
      for (let n = 0; n < 5 + random() * 12; n++)
        sketch.puff(
          between(random, 0.15, 1.6),
          between(random, 0.004, 0.012),
          700,
          between(random, 1800, 3400),
          between(random, 0.04, 0.16),
          random,
        );
      addSketch(piece, sketch, time, between(random, -0.25, 0.25), 0.32, 130, 0.13);
    },
  );
}

export function hearth(kind: FireKind) {
  const h: Hearth = HEARTHS[kind];
  return (sampleRate: number, sessionSeed: number, number: number): StereoLoops => {
    const seed = sessionSeed + 1000 * Object.keys(HEARTHS).indexOf(kind);
    const piece = emptyPiece(sampleRate, number);
    const flare = slowCurve(seed, 'flare', 185);
    const loud = swell(flare, 0.7);
    const breath = curve(seed, 'breath', 1.7);
    const long = curve(seed, 'long breath', 13);
    const flutters = [-1, 1].map((side) => curve(seed, `flutter${side}`, 0.075));
    const flutter = (t: number, side: number) =>
      1 + h.flutter * (0.7 + 0.3 * flare(t)) * (flutters[side < 0 ? 0 : 1] as Curve)(t);
    // Flames that flare take their power from the rumble, so the fire changes more than its loudness.
    const more: Curve = (t) => 0.35 * h.flame * flare(t);
    const rumble: Curve = (t) =>
      loud(t) * (h.rumble - more(t)) * (1 + 0.3 * breath(t) + 0.15 * long(t));
    const flames: Curve = (t) =>
      loud(t) * (h.flame + more(t)) * (1 + 0.25 * breath(t) + 0.3 * long(t));
    // How much of the flames is bright changes, the pitch of the bands does not.
    const shine: Curve = (t) => 0.42 + 0.3 * flare(t);
    addBed(piece, seed, [
      { low: 50, high: 210, level: (t) => rumble(t) },
      {
        low: 250,
        high: h.bright[0],
        level: (t, side) => flames(t) * (1 - shine(t)) * flutter(t, side),
      },
      {
        low: 500,
        high: h.bright[1],
        level: (t, side) => flames(t) * shine(t) * flutter(t, side) ** 2,
      },
    ]);
    crackles(piece, seed, h, flare, loud);
    hisses(piece, seed, h);
    settles(piece, seed, h);
    return finish(piece, h.trim);
  };
}
