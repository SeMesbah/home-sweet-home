import { applyBiquad, type Biquad } from './filters';

const ABSOLUTE_GATE = -70;
const RELATIVE_GATE = -10;

const lufsOf = (power: number) => -0.691 + 10 * Math.log10(power);
const mean = (values: number[]) => values.reduce((s, v) => s + v, 0) / values.length;

/**
 * Integrated loudness in LUFS (ITU-R BS.1770): K-weighting, 400 ms blocks overlapping by 75%,
 * and the two gates that keep quiet gaps from pulling the figure down.
 */
export function loudness(channels: Float32Array[], sampleRate: number): number {
  const hop = Math.round(sampleRate / 10);
  const hops: number[] = [];
  let total = 0;
  for (const channel of channels) {
    const weighted = applyBiquad(
      applyBiquad(channel, headShelf(sampleRate)),
      rumbleCut(sampleRate),
    );
    let sum = 0;
    for (let i = 0; i < weighted.length; i++) {
      const square = (weighted[i] ?? 0) ** 2;
      sum += square;
      const h = Math.floor(i / hop);
      if ((h + 1) * hop <= weighted.length) hops[h] = (hops[h] ?? 0) + square;
    }
    total += sum / weighted.length;
  }
  const blocks: number[] = [];
  for (let h = 0; h + 4 <= hops.length; h++) {
    const four = (hops[h] ?? 0) + (hops[h + 1] ?? 0) + (hops[h + 2] ?? 0) + (hops[h + 3] ?? 0);
    blocks.push(four / (4 * hop));
  }
  const audible = blocks.filter((power) => lufsOf(power) > ABSOLUTE_GATE);
  if (audible.length === 0) return lufsOf(total);
  const gate = lufsOf(mean(audible)) + RELATIVE_GATE;
  return lufsOf(mean(audible.filter((power) => lufsOf(power) > gate)));
}

export function headShelf(sampleRate: number): Biquad {
  const k = Math.tan((Math.PI * 1681.974450955533) / sampleRate);
  const q = 0.7071752369554196;
  const vh = 10 ** (3.999843853973347 / 20);
  const vb = vh ** 0.4996667741545416;
  const a0 = 1 + k / q + k * k;
  return {
    b0: (vh + (vb * k) / q + k * k) / a0,
    b1: (2 * (k * k - vh)) / a0,
    b2: (vh - (vb * k) / q + k * k) / a0,
    a1: (2 * (k * k - 1)) / a0,
    a2: (1 - k / q + k * k) / a0,
  };
}

export function rumbleCut(sampleRate: number): Biquad {
  const k = Math.tan((Math.PI * 38.13547087602444) / sampleRate);
  const q = 0.5003270373238773;
  const a0 = 1 + k / q + k * k;
  return { b0: 1, b1: -2, b2: 1, a1: (2 * (k * k - 1)) / a0, a2: (1 - k / q + k * k) / a0 };
}
