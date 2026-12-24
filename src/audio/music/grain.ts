/** Noise and envelopes for the start of a note and for the drums. */
import { applyBiquad, type Biquad } from '../filters';

export type Samples = Float32Array<ArrayBuffer>;

export function whiteNoise(length: number, random: () => number): Samples {
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) out[i] = random() * 2 - 1;
  return out;
}

/** Filters noise as if it had been running for ever, so the filter does not start with a jolt. */
export function filtered(noise: Samples, ...filters: Biquad[]): Samples {
  const twice = new Float32Array(noise.length * 2);
  twice.set(noise);
  twice.set(noise, noise.length);
  return filters.reduce<Samples>((x, f) => applyBiquad(x, f), twice).slice(noise.length);
}

/** Rises and falls smoothly, so that nothing starts with a click. */
export function envelope(i: number, length: number, attack: number, decay: number): number {
  const rise = i < attack ? 0.5 - 0.5 * Math.cos((Math.PI * i) / attack) : 1;
  const tail = length - i;
  const release = tail < attack * 2 ? tail / (attack * 2) : 1;
  return rise * release * Math.exp(-Math.max(0, i - attack) / decay);
}
