/** A small stream: many bubbles, each a tone that rises as it surfaces, over a quiet flow. */
import { seededRandom } from '../../core/random';
import { highpass, lowpass } from '../filters';
import type { StereoLoops } from '../noise';
import {
  between,
  circularFilter,
  drift,
  envelope,
  matchLoudness,
  place,
  stereoBuffer,
  whiteNoise,
  type Random,
} from './dsp';

function flow(seconds: number, sampleRate: number, random: Random) {
  const length = seconds * sampleRate;
  const out = circularFilter(
    whiteNoise(length, random),
    highpass(250, sampleRate),
    lowpass(1400, sampleRate),
  );
  const slow = drift(length, 2.5 * sampleRate, random);
  const ripple = drift(length, 0.22 * sampleRate, random);
  for (let i = 0; i < length; i++)
    out[i] = (out[i] ?? 0) * 0.09 * (1 + 0.25 * (slow[i] ?? 0) + 0.3 * (ripple[i] ?? 0));
  return out;
}

function bubbles(seconds: number, sampleRate: number, random: Random): StereoLoops {
  const length = seconds * sampleRate;
  const out = stereoBuffer(length);
  // The water gets busier and calmer as it goes.
  const busy = drift(length, 1.3 * sampleRate, random);
  for (let n = 0; n < seconds * 90; n++) {
    const start = Math.floor(random() * length);
    const size = random();
    const pitch = 280 + 1500 * size ** 2;
    const samples = Math.round(between(random, 0.025, 0.09) * (1.2 - size * 0.5) * sampleRate);
    const level = (0.008 + 0.05 * random() ** 3) * (1 + 0.6 * (busy[start] ?? 0));
    const rise = between(random, 0.2, 0.8);
    const bubble = new Float32Array(samples);
    let phase = 0;
    for (let i = 0; i < samples; i++) {
      phase += (2 * Math.PI * pitch * (1 + (rise * i) / samples)) / sampleRate;
      bubble[i] = level * envelope(i, samples, sampleRate * 0.005, samples / 3) * Math.sin(phase);
    }
    place(out, bubble, start, between(random, -0.75, 0.75));
  }
  return out;
}

export function stream(sampleRate: number, seed: number): StereoLoops[] {
  const random = seededRandom(seed);
  const bed = { left: flow(31, sampleRate, random), right: flow(41, sampleRate, random) };
  return matchLoudness(
    [bed, bubbles(29, sampleRate, random), bubbles(37, sampleRate, random)],
    sampleRate,
  );
}
