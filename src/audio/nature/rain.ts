/** Rain on a roof and window: a soft wash, thousands of tiny hits, and a few drops you can follow. */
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

function wash(seconds: number, sampleRate: number, random: Random) {
  const length = seconds * sampleRate;
  const noise = whiteNoise(length, random);
  const air = circularFilter(noise, highpass(400, sampleRate), lowpass(4200, sampleRate));
  const roof = circularFilter(noise, highpass(120, sampleRate), lowpass(900, sampleRate));
  const swell = drift(length, 4 * sampleRate, random);
  for (let i = 0; i < length; i++)
    air[i] = ((air[i] ?? 0) * 0.14 + (roof[i] ?? 0) * 0.22) * (1 + 0.22 * (swell[i] ?? 0));
  return air;
}

/** Tiny hits are short bursts of ringing; many of them make the grain that hiss alone lacks. */
function patter(seconds: number, sampleRate: number, random: Random): StereoLoops {
  const out = stereoBuffer(seconds * sampleRate);
  for (let n = 0; n < seconds * 220; n++) {
    const length = Math.round(between(random, 0.002, 0.007) * sampleRate);
    const step = (2 * Math.PI * between(random, 1400, 6000)) / sampleRate;
    const level = 0.012 + 0.11 * random() ** 4;
    const tick = new Float32Array(length);
    for (let i = 0; i < length; i++)
      tick[i] =
        level *
        envelope(i, length, sampleRate * 0.0006, length / 4) *
        (Math.sin(step * i) * 0.7 + (random() - 0.5) * 0.6);
    place(out, tick, Math.floor(random() * out.left.length), between(random, -0.9, 0.9));
  }
  return out;
}

/** A drop landing in water: a short tone that bends upwards as it dies. */
function drops(seconds: number, sampleRate: number, random: Random): StereoLoops {
  const out = stereoBuffer(seconds * sampleRate);
  for (let n = 0; n < seconds * 3; n++) {
    const length = Math.round(between(random, 0.025, 0.07) * sampleRate);
    const pitch = between(random, 500, 1800);
    const level = 0.08 + 0.2 * random() ** 2;
    const drop = new Float32Array(length);
    let phase = 0;
    for (let i = 0; i < length; i++) {
      phase += (2 * Math.PI * pitch * (1 + (0.35 * i) / length)) / sampleRate;
      drop[i] = level * envelope(i, length, sampleRate * 0.003, length / 3.5) * Math.sin(phase);
    }
    place(out, drop, Math.floor(random() * out.left.length), between(random, -0.8, 0.8));
  }
  return out;
}

export function rain(sampleRate: number, seed: number): StereoLoops[] {
  const random = seededRandom(seed);
  const bed = { left: wash(29, sampleRate, random), right: wash(37, sampleRate, random) };
  return matchLoudness(
    [bed, patter(23, sampleRate, random), drops(43, sampleRate, random)],
    sampleRate,
  );
}
