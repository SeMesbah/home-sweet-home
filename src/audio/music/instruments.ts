/** Instrument notes and a room to play them in. All of it is calculated, the recordings are in recorded.ts. */
import { seededRandom } from '../../core/random';
import { applyBiquad, highpass, lowpass } from '../filters';
import { loudness } from '../loudness';
import { TARGET_LUFS, type StereoLoops } from '../noise';
import { envelope, filtered, whiteNoise, type Samples } from './grain';
import { frequencyOf, type Calculated, type Note, type Recorded } from './note';
import { isRecorded, RECORDED_RANGE } from './recorded';

/** The music is kept dull, so two thirds of the usual rate hold all of it. */
export const INSTRUMENT_RATE = 24_000;

interface Voice {
  low: number;
  high: number;
  /** Strengths of touch, each with a brightness of its own. */
  touches: number;
  seconds: number;
  /** Held as a seamless loop for as long as it is needed, instead of dying away. */
  held?: true;
}

interface CalculatedVoice extends Voice {
  /** Half tones between two prepared pitches. Those between are played from the nearest one, a little faster or slower. */
  every: number;
}

export const INSTRUMENTS: Record<Calculated, CalculatedVoice> & Record<Recorded, Voice> = {
  piano: { low: 42, high: 82, every: 4, touches: 3, seconds: 4.6 },
  guitar: { low: 42, high: 82, every: 4, touches: 2, seconds: 3.6 },
  vibes: { low: 58, high: 86, every: 4, touches: 2, seconds: 3.4 },
  keys: { low: 43, high: 79, every: 4, touches: 2, seconds: 3.8 },
  bass: { low: 35, high: 55, every: 4, touches: 1, seconds: 2.6 },
  pad: { low: 46, high: 76, every: 6, touches: 1, seconds: 8, held: true },
  strings: { low: 38, high: 68, every: 6, touches: 1, seconds: 8, held: true },
  upright: { low: 28, high: 52, every: 4, touches: 3, seconds: 2.4 },
  // Recorded: the seconds are those of the longest note.
  grand: { ...RECORDED_RANGE.grand, touches: 3, seconds: 5 },
  harp: { ...RECORDED_RANGE.harp, touches: 1, seconds: 5 },
  contrabass: { ...RECORDED_RANGE.contrabass, touches: 1, seconds: 2.5 },
  cellos: { ...RECORDED_RANGE.cellos, touches: 1, seconds: 6.5 },
  flute: { ...RECORDED_RANGE.flute, touches: 1, seconds: 6.5 },
  felt: { ...RECORDED_RANGE.felt, touches: 3, seconds: 5 },
  vibraphone: { ...RECORDED_RANGE.vibraphone, touches: 1, seconds: 4.5 },
  chimes: { ...RECORDED_RANGE.chimes, touches: 1, seconds: 4.2 },
  violins: { ...RECORDED_RANGE.violins, touches: 1, seconds: 6.5 },
};

/** The sounds of one instrument, first by touch and then by pitch. */
export type Bank = Samples[][];

/**
 * Which prepared sound plays a note, and how much faster or slower than it was made. Recorded notes
 * lie where they were played, so their pitches must be given, first by touch.
 */
export function soundFor(
  { instrument, midi, touch }: Pick<Note, 'instrument' | 'midi' | 'touch'>,
  pitches?: readonly (readonly number[])[],
) {
  if (pitches) {
    const which = Math.min(pitches.length - 1, Math.floor(touch * pitches.length));
    const own = pitches[which] ?? [];
    let index = 0;
    own.forEach((pitch, i) => {
      if (Math.abs(pitch - midi) < Math.abs((own[index] as number) - midi)) index = i;
    });
    return { touch: which, index, rate: 2 ** ((midi - (own[index] ?? midi)) / 12) };
  }
  if (isRecorded(instrument))
    throw new Error(`The pitches of the instrument ${instrument} are in its file.`);
  const { low, high, every, touches } = INSTRUMENTS[instrument];
  const last = (high - low) / every;
  const index = Math.min(last, Math.max(0, Math.round((midi - low) / every)));
  return {
    touch: Math.min(touches - 1, Math.floor(touch * touches)),
    index,
    rate: 2 ** ((midi - low - index * every) / 12),
  };
}

/** Adds a sine that dies away, by recurrence: many times faster than sin and exp for each sample. */
export function ring(
  out: Samples,
  hertz: number,
  level: number,
  seconds: number,
  sampleRate: number,
) {
  const step = (2 * Math.PI * hertz) / sampleRate;
  const shrink = Math.exp(-1 / (seconds * sampleRate));
  const turn = 2 * shrink * Math.cos(step);
  const square = shrink * shrink;
  // What is a thousand times quieter than at the start is left out.
  const end = Math.min(out.length, Math.round(7 * seconds * sampleRate));
  let before = 0;
  let now = level * shrink * Math.sin(step);
  for (let i = 1; i < end; i++) {
    out[i] = (out[i] as number) + now;
    const next = turn * now - square * before;
    before = now;
    now = next;
  }
}

const TOP_HERTZ = 5500;

/** Hammer, finger or mallet: a short, dull noise at the start. */
function knock(out: Samples, sampleRate: number, seed: number, level: number, hertz: number) {
  const noise = applyBiquad(
    whiteNoise(Math.round(sampleRate * 0.06), seededRandom(seed)),
    lowpass(hertz, sampleRate),
  );
  noise.forEach((v, i) => {
    out[i] =
      (out[i] as number) +
      level * v * envelope(i, noise.length, sampleRate * 0.006, sampleRate * 0.012);
  });
}

type Strike = (
  out: Samples,
  hertz: number,
  touch: number,
  sampleRate: number,
  seed: number,
) => number;

/** Each fills in the sound of one note, and returns the seconds it takes to rise. */
const STRIKES: Record<Exclude<Calculated, 'pad' | 'strings'>, Strike> = {
  /** Felt between hammer and string. Two strings a hair apart: one sings on when the other is gone. */
  piano(out, hertz, touch, sampleRate, seed) {
    const random = seededRandom(seed);
    const tilt = 2.55 - 0.75 * touch;
    const strings = [1 - 0.0004 - 0.0003 * random(), 1 + 0.0003 + 0.0004 * random()];
    for (let n = 1; n <= 9 && hertz * n < TOP_HERTZ; n++) {
      const level = (0.8 + 0.4 * random()) / n ** tilt;
      const decay = (2 * (220 / hertz) ** 0.4) / n ** 0.85;
      const stretched = hertz * n * Math.sqrt(1 + 0.00025 * n * n);
      ring(out, stretched * (strings[0] as number), level * 0.65, decay * 0.45, sampleRate);
      ring(out, stretched * (strings[1] as number), level * 0.4, decay * 1.5, sampleRate);
    }
    knock(out, sampleRate, seed, 0.12 + 0.2 * touch, 380 + 500 * touch);
    return 0.012 - 0.006 * touch;
  },
  /** Nylon, plucked near the middle, with the warmth of a wooden body. */
  guitar(out, hertz, touch, sampleRate, seed) {
    const random = seededRandom(seed);
    for (let n = 1; n <= 9 && hertz * n < TOP_HERTZ; n++) {
      const plucked = Math.abs(Math.sin(Math.PI * n * (0.31 - 0.07 * touch))) + 0.05;
      const body = 1 + 0.5 * Math.exp(-(((hertz * n - 210) / 90) ** 2));
      const level = (plucked * body * (0.85 + 0.3 * random())) / n ** (1.9 - 0.45 * touch);
      const decay = (1.25 * (220 / hertz) ** 0.35) / n ** 0.75;
      ring(out, hertz * n * Math.sqrt(1 + 0.0001 * n * n), level, decay, sampleRate);
    }
    knock(out, sampleRate, seed, 0.1 + 0.08 * touch, 900);
    return 0.008;
  },
  vibes(out, hertz, touch, sampleRate, seed) {
    ring(out, hertz, 1, 1.9 * (330 / hertz) ** 0.3, sampleRate);
    ring(out, hertz * 1.0008, 0.25, 1.3, sampleRate);
    if (hertz * 4 < TOP_HERTZ) ring(out, hertz * 4, 0.05 + 0.1 * touch, 0.3, sampleRate);
    knock(out, sampleRate, seed, 0.06, 700);
    // The slow turning discs of a vibraphone.
    const start = seededRandom(seed)() * 2 * Math.PI;
    const step = (2 * Math.PI * 3.3) / sampleRate;
    for (let i = 0; i < out.length; i++) out[i] = (out[i] as number) * (1 + 0.1 * Math.sin(step * i + start)); // prettier-ignore
    return 0.016;
  },
  /** An electric piano: a sine that bends itself, more so at the start and under a firm touch. */
  keys(out, hertz, touch, sampleRate, seed) {
    const random = seededRandom(seed);
    const [wow, sway] = [random() * 2 * Math.PI, random() * 2 * Math.PI];
    const bend = Math.min(1, (260 / hertz) ** 0.6) * (0.65 + 0.5 * touch);
    const decay = 1.8 * (220 / hertz) ** 0.3;
    let phase = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / sampleRate;
      // The pitch leans by two hundredths of a half tone, like a tape that runs not quite evenly.
      phase += ((2 * Math.PI * hertz) / sampleRate) * (1 + 0.0013 * Math.sin(3.1 * t + wow));
      const sine = Math.sin(phase);
      out[i] =
        Math.exp(-t / decay) *
        (1 + 0.06 * Math.sin(17 * t + sway)) *
        (Math.sin(phase + bend * (0.25 + 0.65 * Math.exp(-t / 0.5)) * sine) +
          (t < 0.5 ? 0.05 * touch * Math.exp(-t / 0.09) * Math.sin(5 * phase) : 0));
    }
    return 0.011;
  },
  /** Round and short. The overtones let small speakers carry it. */
  bass(out, hertz, _touch, sampleRate) {
    ring(out, hertz, 1, 0.95, sampleRate);
    ring(out, hertz * 2, 0.34, 0.6, sampleRate);
    ring(out, hertz * 3, 0.09, 0.28, sampleRate);
    return 0.016;
  },
  /** A double bass, plucked with the side of the finger. */
  upright(out, hertz, touch, sampleRate, seed) {
    const random = seededRandom(seed);
    for (let n = 1; n <= 12 && hertz * n < 1500; n++) {
      const plucked = Math.abs(Math.sin(Math.PI * n * (0.23 - 0.05 * touch))) + 0.04;
      const wood = 1 + 0.9 * Math.exp(-(((hertz * n - 105) / 45) ** 2));
      const level = (plucked * wood * (0.85 + 0.3 * random())) / n ** (1.35 - 0.3 * touch);
      const decay = (0.7 * (60 / hertz) ** 0.25) / n ** 0.55;
      const stretched = hertz * n * Math.sqrt(1 + 0.00012 * n * n);
      ring(out, stretched, level, decay, sampleRate);
      // The overtones open up a moment after the pluck, which makes the tone speak.
      if (n > 2) ring(out, stretched, -0.5 * level, 0.03, sampleRate);
    }
    knock(out, sampleRate, seed, 0.1 + 0.12 * touch, 420);
    return 0.013 - 0.004 * touch;
  },
};

/**
 * Held tones. Every part of them turns in whole circles within the loop, so it has no seam; parts
 * that lie an eighth of a hertz or two apart drift through each other, and the tone is never still.
 */
function hold(instrument: 'pad' | 'strings', hertz: number, sampleRate: number, seed: number) {
  const { seconds } = INSTRUMENTS[instrument];
  const out = new Float32Array(seconds * sampleRate);
  const random = seededRandom(seed);
  const bowed = instrument === 'strings';
  const top = bowed ? 1700 : 2600;
  for (let n = 1; n <= (bowed ? 8 : 6) && hertz * n < top; n++) {
    const level = bowed ? 1 / n ** 1.7 : [1, 0.34, 0.16, 0.06, 0.04, 0.02][n - 1] as number; // prettier-ignore
    const cycles = Math.round(hertz * n * seconds);
    const spread = bowed ? [-2 * n, 0, 3 * n] : [-n, 0, n + 1];
    spread.forEach((apart, k) => {
      const step = (2 * Math.PI * (cycles + apart)) / out.length;
      const share = level * (k === 1 ? 0.62 : 0.24);
      const turn = 2 * Math.cos(step);
      const phase = random() * 2 * Math.PI;
      let before = share * Math.sin(phase - step);
      let now = share * Math.sin(phase);
      for (let i = 0; i < out.length; i++) {
        out[i] = (out[i] as number) + now;
        const next = turn * now - before;
        before = now;
        now = next;
      }
    });
  }
  return out;
}

/** Every note as loud as the next one, judged by its first second and a half. */
function level(samples: Samples, sampleRate: number): Samples {
  const start = samples.subarray(0, Math.round(1.5 * sampleRate));
  // Heard on both sides, like every note in the middle.
  const gain = 10 ** ((TARGET_LUFS + 3 - loudness([start], sampleRate)) / 20);
  for (let i = 0; i < samples.length; i++) samples[i] = (samples[i] as number) * gain;
  return samples;
}

export function instrumentBank(instrument: Calculated, sampleRate: number): Bank {
  const { low, high, every, touches, seconds } = INSTRUMENTS[instrument];
  const pitches = Array.from({ length: (high - low) / every + 1 }, (_, i) => low + i * every);
  return Array.from({ length: touches }, (_, t) =>
    pitches.map((midi) => {
      const hertz = frequencyOf(midi);
      const seed = midi * 13 + t * 997;
      if (instrument === 'pad' || instrument === 'strings')
        return level(hold(instrument, hertz, sampleRate, seed), sampleRate);
      const out = new Float32Array(Math.round(seconds * sampleRate));
      const touch = touches === 1 ? 0.5 : t / (touches - 1);
      const attack = STRIKES[instrument](out, hertz, touch, sampleRate, seed) * sampleRate;
      const fade = 0.5 * sampleRate;
      for (let i = 0; i < attack; i++)
        out[i] = (out[i] as number) * (0.5 - 0.5 * Math.cos((Math.PI * i) / attack));
      for (let i = out.length - fade; i < out.length; i++)
        out[i] = (out[i] as number) * ((out.length - 1 - i) / fade);
      return level(out, sampleRate);
    }),
  );
}

/** A soft, dark room: noise that dies away, a different one for each ear. */
export function reverbImpulse(sampleRate: number, seed: number): StereoLoops {
  const length = Math.round(2.6 * sampleRate);
  const ear = (side: number) => {
    const noise = filtered(
      whiteNoise(length, seededRandom(seed + side)),
      highpass(200, sampleRate),
      lowpass(2800, sampleRate),
    );
    const delay = sampleRate * 0.02;
    let energy = 0;
    for (let i = 0; i < length; i++) {
      const v = (noise[i] ?? 0) * envelope(i, length, delay, sampleRate * 0.45);
      noise[i] = v;
      energy += v * v;
    }
    return noise.map((v) => v / Math.sqrt(energy));
  };
  return { left: ear(0), right: ear(1) };
}
