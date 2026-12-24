import { describe, expect, it } from 'vitest';
import { clicks } from '../../spike/clicks';
import { loudness } from '../loudness';
import { TARGET_LUFS } from '../noise';
import { NATURE, NATURE_RATE, PIECE, type NatureKind } from './index';

/** The pieces in a row, each lying over the end of the one before, as the app plays them. */
function hear(kind: NatureKind, seed: number, pieces: number) {
  const hop = PIECE.hop * NATURE_RATE;
  const skip = PIECE.overlap * NATURE_RATE;
  const sides = [0, 1].map(() => new Float32Array(pieces * hop + skip)) as [
    Float32Array,
    Float32Array,
  ];
  for (let n = 0; n < pieces; n++) {
    const { left, right } = NATURE[kind](NATURE_RATE, seed, n);
    [left, right].forEach((part, side) => {
      const out = sides[side] as Float32Array;
      for (let i = 0; i < part.length; i++)
        out[n * hop + i] = (out[n * hop + i] as number) + (part[i] as number);
    });
  }
  // The first piece starts behind its fade, and the last one is cut before its own.
  return sides.map((s) => s.subarray(skip, pieces * hop)) as [Float32Array, Float32Array];
}

/** The longest stretch in which nothing louder than a whisper happens. */
function longestQuiet(channel: Float32Array) {
  let quiet = 0;
  let longest = 0;
  for (const v of channel) {
    quiet = Math.abs(v) < 0.002 ? quiet + 1 : 0;
    longest = Math.max(longest, quiet);
  }
  return longest / NATURE_RATE;
}

const KINDS = Object.keys(NATURE) as NatureKind[];

describe.each(KINDS)('%s', (kind) => {
  const [left, right] = hear(kind, 11, 4);

  it('is matched to the common loudness with safe peaks', () => {
    expect(Math.abs(loudness([left, right], NATURE_RATE) - TARGET_LUFS)).toBeLessThan(1);
    for (const channel of [left, right])
      expect(channel.reduce((m, v) => Math.max(m, Math.abs(v)), 0)).toBeLessThan(0.5);
  });

  it('has no clicks, neither inside a piece nor where two of them meet', () => {
    expect(clicks(left) + clicks(right)).toBe(0);
  });

  it('keeps its level where two pieces meet', () => {
    if (kind === 'birds') return; // Songs come and go; the leaves are far too soft to measure them.
    const { hop, overlap } = PIECE;
    const at = (from: number, seconds: number) =>
      loudness(
        [left, right].map((c) => c.subarray(from * NATURE_RATE, (from + seconds) * NATURE_RATE)),
        NATURE_RATE,
      );
    for (const joint of [hop - overlap, 2 * hop - overlap]) {
      const around = (at(joint - 8, 8) + at(joint + overlap, 8)) / 2;
      expect(Math.abs(at(joint, overlap) - around)).toBeLessThan(2);
    }
  });

  it('does not fall silent', () => {
    // Birds are meant to leave room between songs, and leaves move behind them.
    expect(longestQuiet(left)).toBeLessThan(kind === 'birds' ? 10 : 0.05);
  });

  it('is the same for the same seed and piece, and different for any other', () => {
    const same = (seed: number, piece: number) => {
      const one = NATURE[kind](NATURE_RATE, 11, 1);
      const other = NATURE[kind](NATURE_RATE, seed, piece);
      return one.left.every((v, i) => v === other.left[i]);
    };
    expect(same(11, 1)).toBe(true);
    expect(same(11, 2)).toBe(false);
    expect(same(12, 1)).toBe(false);
  }, 30_000);
});
