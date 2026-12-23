/** A fireplace: a low breathing rumble, and soft crackles that come in little bunches. */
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

function rumble(seconds: number, sampleRate: number, random: Random) {
  const length = seconds * sampleRate;
  const noise = whiteNoise(length, random);
  const low = circularFilter(noise, highpass(50, sampleRate), lowpass(220, sampleRate));
  const flame = circularFilter(noise, highpass(300, sampleRate), lowpass(1800, sampleRate));
  const breath = drift(length, 1.7 * sampleRate, random);
  const flicker = drift(length, 0.14 * sampleRate, random);
  for (let i = 0; i < length; i++)
    low[i] =
      (low[i] ?? 0) * 0.55 * (1 + 0.3 * (breath[i] ?? 0)) +
      (flame[i] ?? 0) * 0.07 * (1 + 0.5 * (flicker[i] ?? 0));
  return low;
}

/** Wood splitting: a very short puff of noise, rounded off so it never stings. */
function snap(sampleRate: number, level: number, random: Random) {
  const length = Math.round(between(random, 0.012, 0.035) * sampleRate);
  const raw = whiteNoise(length, random);
  const shaped = circularFilter(
    raw,
    highpass(between(random, 500, 1500), sampleRate),
    lowpass(between(random, 1500, 2800), sampleRate),
  );
  for (let i = 0; i < length; i++)
    shaped[i] = (shaped[i] ?? 0) * level * envelope(i, length, sampleRate * 0.004, length / 4);
  return shaped;
}

/** Now and then a duller, rounder pop from deeper in the log. */
function pop(sampleRate: number, random: Random) {
  const length = Math.round(0.07 * sampleRate);
  const step = (2 * Math.PI * between(random, 180, 420)) / sampleRate;
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++)
    out[i] =
      0.18 *
      envelope(i, length, sampleRate * 0.004, length / 6) *
      (Math.sin(step * i) + 0.3 * (random() - 0.5));
  return out;
}

function crackles(seconds: number, sampleRate: number, random: Random): StereoLoops {
  const out = stereoBuffer(seconds * sampleRate);
  let time = 0;
  while (time < seconds) {
    const pan = between(random, -0.35, 0.35);
    const strength = 0.12 + 0.3 * random() ** 3;
    const bunch = 1 + Math.floor(6 * random() ** 2);
    let at = time;
    for (let n = 0; n < bunch; n++) {
      const sound = snap(sampleRate, strength * between(random, 0.35, 1), random);
      place(out, sound, Math.floor(at * sampleRate), pan);
      at += between(random, 0.012, 0.11);
    }
    if (random() < 0.08) place(out, pop(sampleRate, random), Math.floor(at * sampleRate), pan);
    // Irregular waits: mostly short, sometimes a long quiet moment.
    time += 0.06 - Math.log(1 - random()) * 0.5;
  }
  return out;
}

export function fire(sampleRate: number, seed: number): StereoLoops[] {
  const random = seededRandom(seed);
  const bed = { left: rumble(31, sampleRate, random), right: rumble(37, sampleRate, random) };
  return matchLoudness(
    [bed, crackles(41, sampleRate, random), crackles(53, sampleRate, random)],
    sampleRate,
  );
}
