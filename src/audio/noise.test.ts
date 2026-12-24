import { describe, expect, it } from 'vitest';
import { loudness } from './loudness';
import { NOISE_PIECE, noiseLoop, noisePiece, TARGET_LUFS, type NoiseKind } from './noise';

const SR = 48_000;

/** Power around one frequency, averaged over many short Hann-windowed blocks. */
function bandPower(x: Float32Array, centre: number): number {
  const size = 4096;
  let total = 0;
  let count = 0;
  for (const f of [centre * 0.92, centre, centre * 1.08]) {
    const step = (2 * Math.PI * f) / SR;
    for (let start = 0; start + size <= x.length; start += size) {
      let re = 0;
      let im = 0;
      for (let i = 0; i < size; i++) {
        const v = (x[start + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
        re += v * Math.cos(step * i);
        im += v * Math.sin(step * i);
      }
      total += re * re + im * im;
      count++;
    }
  }
  return total / count;
}

function slopePerOctave(x: Float32Array): number {
  const points = [125, 250, 500, 1000, 2000, 4000].map(
    (f) => [Math.log2(f), 10 * Math.log10(bandPower(x, f))] as const,
  );
  const mx = points.reduce((s, p) => s + p[0], 0) / points.length;
  const my = points.reduce((s, p) => s + p[1], 0) / points.length;
  return (
    points.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) /
    points.reduce((s, p) => s + (p[0] - mx) ** 2, 0)
  );
}

describe('loudness', () => {
  it('reads the reference tone correctly: 997 Hz at full scale in one channel is -3.01 LUFS', () => {
    const tone = Float32Array.from({ length: SR * 2 }, (_, i) =>
      Math.sin((2 * Math.PI * 997 * i) / SR),
    );
    expect(loudness([tone], SR)).toBeCloseTo(-3.01, 1);
  });
});

describe.each<[NoiseKind, number]>([
  ['white', 0],
  ['pink', -3.01],
  ['brown', -6.02],
])('%s noise', (kind, slope) => {
  it('falls at the right rate', () => {
    expect(Math.abs(slopePerOctave(noiseLoop(kind, 12, SR, 7)) - slope)).toBeLessThan(0.5);
  });

  it('is matched to -23 LUFS with safe peaks', () => {
    const { hop, overlap } = NOISE_PIECE;
    // Three pieces as they are heard: each lying over the end of the one before.
    const sides = [0, 1].map(() => new Float32Array((hop * 3 + overlap) * SR));
    for (let n = 0; n < 3; n++) {
      const piece = noisePiece(kind, SR, 1, n);
      for (const [out, part] of [
        [sides[0] as Float32Array, piece.left],
        [sides[1] as Float32Array, piece.right],
      ] as const)
        part.forEach((v, i) => (out[n * hop * SR + i] = (out[n * hop * SR + i] ?? 0) + v));
    }
    // The first piece starts behind its fade, and the last one is left before its own.
    const [left, right] = sides.map((s) => s.subarray(overlap * SR, hop * 3 * SR)) as [
      Float32Array,
      Float32Array,
    ];
    expect(loudness([left, right], SR)).toBeCloseTo(TARGET_LUFS, 1);
    const peak = Math.max(
      left.reduce((m, v) => Math.max(m, Math.abs(v)), 0),
      right.reduce((m, v) => Math.max(m, Math.abs(v)), 0),
    );
    expect(20 * Math.log10(peak)).toBeLessThan(-3);
  });

  it('loops without a jump and repeats exactly for the same seed', () => {
    const loop = noiseLoop(kind, 3, SR, 3);
    let largestStep = 0;
    for (let i = 1; i < loop.length; i++)
      largestStep = Math.max(largestStep, Math.abs((loop[i] ?? 0) - (loop[i - 1] ?? 0)));
    expect(Math.abs((loop[0] ?? 0) - (loop.at(-1) ?? 0))).toBeLessThanOrEqual(largestStep);
    const same = (other: Float32Array) => other.every((v, i) => v === loop[i]);
    expect(same(noiseLoop(kind, 3, SR, 3))).toBe(true);
    expect(same(noiseLoop(kind, 3, SR, 4))).toBe(false);
  });
});
