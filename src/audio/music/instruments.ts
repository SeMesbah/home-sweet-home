/** Instrument notes and a room to play them in, all calculated: no recordings. */
import { seededRandom } from '../../core/random';
import { applyBiquad, highpass, lowpass } from '../filters';
import { circularFilter, envelope, whiteNoise, type Samples } from '../nature/dsp';
import type { StereoLoops } from '../noise';
import { FOCUS_PAD, FOCUS_PIANO } from './focus';
import { frequencyOf, type Instrument } from './note';
import { CHORDS, melodyTones } from './rest';

export const INSTRUMENT_RATE = 32_000;
/** A pad note is one seamless loop of this length, held as long as it is needed. */
export const PAD_LOOP_SECONDS = 4;

export type BankKey = `${Instrument}:${number}`;
export type Bank = Partial<Record<BankKey, Samples>>;

/** Additive strings: each overtone dies away on its own, the high ones first. */
function struck(
  midi: number,
  sampleRate: number,
  o: { seconds: number; decay: number; tilt: number; thump: number; pick?: number },
): Samples {
  const length = Math.round(o.seconds * sampleRate);
  const out = new Float32Array(length);
  const base = frequencyOf(midi);
  const attack = sampleRate * 0.008;
  for (let n = 1; n <= 7 && base * n < sampleRate / 2.5; n++) {
    const colour = o.pick ? Math.abs(Math.sin(Math.PI * n * o.pick)) : 1;
    const level = colour / n ** o.tilt;
    const decay = ((o.decay * (220 / base) ** 0.35) / n ** 0.8) * sampleRate;
    // Two strings a hair apart, and stiffness that stretches the upper overtones a little.
    for (const detune of [0.9994, 1.0006]) {
      const step = (2 * Math.PI * base * n * detune * Math.sqrt(1 + 0.0002 * n * n)) / sampleRate;
      // A decaying sine by recurrence, many times faster than calling sin and exp for each sample.
      const shrink = Math.exp(-1 / decay);
      const turn = 2 * shrink * Math.cos(step);
      let before = 0;
      let now = level * 0.5 * shrink * Math.sin(step);
      for (let i = 1; i < length; i++) {
        out[i] = (out[i] ?? 0) + now;
        [before, now] = [now, turn * now - shrink * shrink * before];
      }
    }
  }
  const felt = applyBiquad(
    whiteNoise(Math.round(sampleRate * 0.05), seededRandom(midi)),
    lowpass(500, sampleRate),
  );
  for (let i = 0; i < felt.length; i++)
    out[i] = (out[i] ?? 0) + o.thump * (felt[i] ?? 0) * envelope(i, felt.length, attack, attack);
  const fade = sampleRate * 0.4;
  for (let i = 0; i < length; i++)
    out[i] = (out[i] ?? 0) * Math.min(1, i / attack, (length - 1 - i) / fade);
  return out;
}

function pad(midi: number, sampleRate: number): Samples {
  const length = PAD_LOOP_SECONDS * sampleRate;
  const out = new Float32Array(length);
  const base = frequencyOf(midi);
  const random = seededRandom(midi * 13);
  for (const [harmonic, level] of [
    [1, 1],
    [2, 0.28],
    [3, 0.09],
    [4, 0.04],
  ] as const) {
    // Whole cycles per loop, so the loop has no seam; the neighbours beat slowly against each other.
    const cycles = Math.round(base * harmonic * PAD_LOOP_SECONDS);
    // The quieter neighbours let the note shimmer without ever dropping out.
    for (const [offset, share] of [
      [-1, 0.2],
      [0, 0.6],
      [2, 0.2],
    ] as const) {
      const step = (2 * Math.PI * (cycles + offset)) / length;
      const phase = random() * 2 * Math.PI;
      for (let i = 0; i < length; i++)
        out[i] = (out[i] ?? 0) + level * share * Math.sin(step * i + phase);
    }
  }
  return out;
}

const PLAY: Record<Instrument, (midi: number, sampleRate: number) => Samples> = {
  piano: (midi, sr) => struck(midi, sr, { seconds: 4.5, decay: 1.5, tilt: 1.9, thump: 0.25 }),
  pluck: (midi, sr) =>
    struck(midi, sr, { seconds: 4, decay: 1.1, tilt: 1.3, thump: 0.08, pick: 0.23 }),
  pad,
};

/** Every note either composer can ask for. */
export function bankKeys(): BankKey[] {
  const keys = new Set<BankKey>();
  for (const midi of FOCUS_PIANO) keys.add(`piano:${midi}`);
  for (const midi of FOCUS_PAD) keys.add(`pad:${midi}`);
  for (const chord of CHORDS) {
    for (const midi of chord.pad) keys.add(`pad:${midi}`);
    keys.add(`pluck:${chord.bass}`);
    for (const midi of melodyTones(chord)) {
      keys.add(`piano:${midi}`);
      keys.add(`pluck:${midi}`);
    }
  }
  return [...keys];
}

export function instrumentBank(sampleRate: number): Bank {
  const bank: Bank = {};
  for (const key of bankKeys()) {
    const [instrument, midi] = key.split(':') as [Instrument, string];
    bank[key] = PLAY[instrument](Number(midi), sampleRate);
  }
  return bank;
}

/** A soft, dark room: noise that dies away, a different one for each ear. */
export function reverbImpulse(sampleRate: number, seed: number): StereoLoops {
  const length = Math.round(2.6 * sampleRate);
  const ear = (side: number) => {
    const noise = circularFilter(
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
