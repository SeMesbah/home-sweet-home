import { describe, expect, it } from 'vitest';
import { clicks } from '../../spike/clicks';
import { loudness } from '../loudness';
import { TARGET_LUFS, type StereoLoops } from '../noise';
import { NATURE, NATURE_RATE, type NatureKind } from './index';

/** The loops played together, as the app plays them. */
function hear(parts: StereoLoops[], seconds: number) {
  return (['left', 'right'] as const).map((side) => {
    const out = new Float32Array(seconds * NATURE_RATE);
    for (const part of parts)
      for (let i = 0; i < out.length; i++)
        out[i] = (out[i] ?? 0) + (part[side][i % part[side].length] ?? 0);
    return out;
  }) as [Float32Array, Float32Array];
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
  const parts = NATURE[kind](NATURE_RATE, 11);
  const [left, right] = hear(parts, 100);

  it('is matched to the common loudness with safe peaks', () => {
    expect(Math.abs(loudness([left, right], NATURE_RATE) - TARGET_LUFS)).toBeLessThan(1);
    for (const channel of [left, right])
      expect(channel.reduce((m, v) => Math.max(m, Math.abs(v)), 0)).toBeLessThan(0.5);
  });

  it('has no clicks, neither inside a loop nor where it comes round', () => {
    for (const loop of parts.flatMap((p) => [p.left, p.right])) {
      const twice = new Float32Array(loop.length * 2);
      twice.set(loop);
      twice.set(loop, loop.length);
      // Listened to together with the steady bed, as a quiet part is never heard alone.
      const bed = parts[0]?.left ?? loop;
      for (let i = 0; i < twice.length; i++)
        if (loop !== parts[0]?.left && loop !== parts[0]?.right)
          twice[i] = (twice[i] ?? 0) + (bed[i % bed.length] ?? 0);
      expect(clicks(twice)).toBe(0);
      const steps = loop.map((v, i) => Math.abs(v - (loop[i - 1] ?? v)));
      expect(Math.abs((loop[0] ?? 0) - (loop.at(-1) ?? 0))).toBeLessThanOrEqual(
        steps.reduce((m, v) => Math.max(m, v), 0),
      );
    }
  });

  it('does not fall silent', () => {
    // Birds are meant to leave room between songs.
    expect(longestQuiet(left)).toBeLessThan(kind === 'birds' ? 10 : 0.05);
  });

  it('is the same for the same seed and different for another', () => {
    const same = (seed: number) =>
      NATURE[kind](NATURE_RATE, seed).every((part, n) =>
        part.left.every((v, i) => v === parts[n]?.left[i]),
      );
    expect(same(11)).toBe(true);
    expect(same(12)).toBe(false);
  }, 30_000);
});
