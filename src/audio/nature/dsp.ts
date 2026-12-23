/**
 * Building blocks for loops without a seam: noise, filters, slow movement and single sounds are all
 * circular, so the last sample leads into the first as smoothly as any other pair.
 */
import { applyBiquad, type Biquad } from '../filters';
import { loudness } from '../loudness';
import { TARGET_LUFS, type StereoLoops } from '../noise';

export type Samples = Float32Array<ArrayBuffer>;
export type Random = () => number;

export const between = (random: Random, low: number, high: number) => low + (high - low) * random();

export function whiteNoise(length: number, random: Random): Samples {
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) out[i] = random() * 2 - 1;
  return out;
}

/** Filters a loop as if it had been playing for ever, so the filter does not restart at the seam. */
export function circularFilter(loop: Float32Array, ...filters: Biquad[]): Samples {
  const twice = new Float32Array(loop.length * 2);
  twice.set(loop);
  twice.set(loop, loop.length);
  const out = filters.reduce<Samples>((x, f) => applyBiquad(x, f), twice);
  return out.slice(loop.length);
}

/** Slow random movement between -1 and 1 that ends where it began. */
export function drift(length: number, step: number, random: Random): Samples {
  const points = Array.from({ length: Math.max(2, Math.round(length / step)) }, () =>
    between(random, -1, 1),
  );
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const at = (i / length) * points.length;
    const n = Math.floor(at);
    const blend = 0.5 - 0.5 * Math.cos(Math.PI * (at - n));
    out[i] = (points[n] ?? 0) * (1 - blend) + (points[(n + 1) % points.length] ?? 0) * blend;
  }
  return out;
}

export function stereoBuffer(length: number): StereoLoops {
  return { left: new Float32Array(length), right: new Float32Array(length) };
}

/** Adds a short sound at a place in the stereo field, wrapping round the end of the loop. */
export function place(into: StereoLoops, sound: Float32Array, start: number, pan: number): void {
  const angle = ((pan + 1) * Math.PI) / 4;
  const [l, r] = [Math.cos(angle), Math.sin(angle)];
  const length = into.left.length;
  for (let i = 0; i < sound.length; i++) {
    const at = (start + i) % length;
    const v = sound[i] ?? 0;
    into.left[at] = (into.left[at] ?? 0) + v * l;
    into.right[at] = (into.right[at] ?? 0) + v * r;
  }
}

/** Rises and falls smoothly, so that nothing starts with a click. */
export function envelope(i: number, length: number, attack: number, decay: number): number {
  const rise = i < attack ? 0.5 - 0.5 * Math.cos((Math.PI * i) / attack) : 1;
  const tail = length - i;
  const release = tail < attack * 2 ? tail / (attack * 2) : 1;
  return rise * release * Math.exp(-Math.max(0, i - attack) / decay);
}

/** Scales all parts of one layer together to the common loudness, measured as they will be heard. */
export function matchLoudness(parts: StereoLoops[], sampleRate: number): StereoLoops[] {
  const span = Math.max(...parts.map((p) => Math.max(p.left.length, p.right.length)));
  const together = [new Float32Array(span), new Float32Array(span)] as const;
  for (const part of parts) {
    for (const [side, loop] of [part.left, part.right].entries()) {
      const sum = together[side] as Float32Array;
      for (let i = 0; i < span; i++) sum[i] = (sum[i] ?? 0) + (loop[i % loop.length] ?? 0);
    }
  }
  const gain = 10 ** ((TARGET_LUFS - loudness([...together], sampleRate)) / 20);
  for (const part of parts) {
    for (const loop of [part.left, part.right]) {
      for (let i = 0; i < loop.length; i++) loop[i] = (loop[i] ?? 0) * gain;
    }
  }
  return parts;
}
