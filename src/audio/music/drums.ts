/** Soft drums for the beats, and the dust on the record: all calculated. */
import { seededRandom } from '../../core/random';
import { highpass, lowpass } from '../filters';
import type { StereoLoops } from '../noise';
import { envelope, filtered, whiteNoise, type Samples } from './grain';
import { between, type Random } from './harmony';

export const DRUMS = ['kick', 'brush', 'swish', 'hat', 'tick'] as const;
export type Drum = (typeof DRUMS)[number];
/** So many slightly different strokes are prepared of each drum. */
export const TAKES = 8;
export type DrumKit = Record<Drum, Samples[]>;

export interface Hit {
  drum: Drum;
  take: number;
  /** Seconds after the start of the bar. */
  offset: number;
  velocity: number;
  pan: number;
}

export interface DrumBar {
  time: number;
  hits: Hit[];
}

/** Noise between two pitches that rises and falls, with its highest point at 1. */
function puff(
  sampleRate: number,
  random: Random,
  o: { seconds: number; low: number; high: number; attack: number; fall: number },
): Samples {
  const length = Math.round(o.seconds * sampleRate);
  const out = filtered(
    whiteNoise(length, random),
    highpass(o.low, sampleRate),
    lowpass(o.high, sampleRate),
    lowpass(o.high, sampleRate),
  );
  let most = 0;
  for (let i = 0; i < length; i++) {
    const v = (out[i] ?? 0) * envelope(i, length, o.attack * sampleRate, o.fall * sampleRate);
    out[i] = v;
    most = Math.max(most, Math.abs(v));
  }
  return out.map((v) => v / most);
}

const STROKES: Record<Drum, (sampleRate: number, random: Random) => Samples> = {
  kick(sampleRate, random) {
    const out = new Float32Array(Math.round(0.4 * sampleRate));
    const low = between(random, 47, 52);
    const drop = between(random, 45, 65);
    const fall = between(random, 0.09, 0.12) * sampleRate;
    let phase = 0;
    for (let i = 0; i < out.length; i++) {
      phase += (2 * Math.PI * (low + drop * Math.exp(-i / sampleRate / 0.035))) / sampleRate;
      out[i] =
        envelope(i, out.length, 0.007 * sampleRate, fall) *
        (Math.sin(phase) + 0.14 * Math.sin(2 * phase));
    }
    return out;
  },
  /** Brushes on a snare, with a little of the drum itself under them. */
  brush(sampleRate, random) {
    const out = puff(sampleRate, random, {
      seconds: 0.3,
      low: between(random, 500, 750),
      high: between(random, 2400, 3200),
      attack: 0.011,
      fall: between(random, 0.05, 0.075),
    });
    const step = (2 * Math.PI * between(random, 172, 190)) / sampleRate;
    return out.map(
      (v, i) =>
        v + 0.12 * Math.sin(step * i) * envelope(i, out.length, 0.008 * sampleRate, 0.045 * sampleRate), // prettier-ignore
    );
  },
  /** A stroke across the skin rather than onto it. */
  swish: (sampleRate, random) =>
    puff(sampleRate, random, {
      seconds: between(random, 0.35, 0.5),
      low: 900,
      high: between(random, 2200, 2900),
      attack: 0.14,
      fall: 0.09,
    }),
  hat: (sampleRate, random) =>
    puff(sampleRate, random, {
      seconds: 0.16,
      low: between(random, 2400, 2900),
      high: between(random, 4200, 5000),
      attack: 0.005,
      fall: between(random, 0.018, 0.034),
    }),
  tick: (sampleRate, random) =>
    puff(sampleRate, random, {
      seconds: between(random, 0.014, 0.024),
      low: between(random, 500, 1200),
      high: between(random, 1800, 3500),
      attack: 0.004,
      fall: 0.003,
    }),
};

export function drumKit(sampleRate: number): DrumKit {
  return Object.fromEntries(
    DRUMS.map((drum, d) => [
      drum,
      Array.from({ length: TAKES }, (_, take) =>
        STROKES[drum](sampleRate, seededRandom(d * 100 + take + 1)),
      ),
    ]),
  ) as DrumKit;
}

/** One bar of drums as a single sound, so that a whole bar costs no more than one note. */
export function drumBar(kit: DrumKit, { hits }: DrumBar, sampleRate: number): StereoLoops {
  const strokes = hits.map((hit) => ({
    ...hit,
    sound: kit[hit.drum][hit.take] as Samples,
    start: Math.round(hit.offset * sampleRate),
  }));
  const length = 1 + strokes.reduce((most, s) => Math.max(most, s.start + s.sound.length), 0);
  const left = new Float32Array(length);
  const right = new Float32Array(length);
  for (const { sound, start, velocity, pan } of strokes) {
    const angle = ((pan + 1) * Math.PI) / 4;
    const [l, r] = [Math.cos(angle) * velocity, Math.sin(angle) * velocity];
    for (let i = 0; i < sound.length; i++) {
      const v = sound[i] as number;
      left[start + i] = (left[start + i] as number) + v * l;
      right[start + i] = (right[start + i] as number) + v * r;
    }
  }
  return { left, right };
}
