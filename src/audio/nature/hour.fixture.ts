/**
 * An hour of a nature sound for the tests, heard without playing it. Used by one test file per kind,
 * so that they run side by side. `node scripts/nature.mjs` listens to every second of the hour.
 */
import { describe, expect, it } from 'vitest';
import { TARGET_LUFS } from '../noise';
import { NATURE, PIECE, type NatureKind } from './index';
import { brightness, createListener, loudnessOf, minutes, mostAlike } from './repeats';

/** Half the usual rate: everything that could come back is still there, in half the time. */
const RATE = 12_000;
/** Every third piece is heard. That is twenty minutes, spread over the whole hour. */
const STRIDE = 3;
const PIECES = Math.floor(3600 / PIECE.hop / STRIDE);
const PROBES = 40;

/** Hears an hour. With `loops`, the first pieces come round again, as the old loops did. */
export function hearHour(kind: NatureKind, loops = PIECES) {
  const listener = createListener(RATE);
  const hop = PIECE.hop * RATE;
  const made: [Float32Array, Float32Array][] = [];
  let tail: Float32Array[] = [];
  for (let n = 0; n < Math.min(PIECES, loops * 3); n++) {
    let parts = made[n % loops];
    if (!parts) {
      const { left, right } = NATURE[kind](RATE, 21, n * STRIDE);
      parts = [left, right];
      if (loops < PIECES) made.push(parts);
    }
    const [left, right] = parts.map((part, side) => {
      const out = part.slice(0, hop);
      const before = tail[side] ?? new Float32Array(0);
      for (let i = 0; i < before.length; i++) out[i] = (out[i] as number) + (before[i] as number);
      return out;
    }) as [Float32Array, Float32Array];
    tail = parts.map((part) => part.subarray(hop));
    listener.push(left, right);
  }
  return listener;
}

export function describeHour(kind: NatureKind, moves: { bright: number }) {
  describe(`an hour of ${kind}`, () => {
    const { frames, heard, peak } = hearHour(kind);
    const all = loudnessOf(heard);

    it('never comes back, which a row of 3 loops would', () => {
      expect(mostAlike(frames, PROBES).alike).toBeLessThan(0.9);
      expect(mostAlike(hearHour(kind, 3).frames, 5).alike).toBeGreaterThan(0.97);
    });

    it('stays at the common loudness in every minute, with safe peaks', () => {
      expect(Math.abs(all - TARGET_LUFS)).toBeLessThan(1);
      for (const minute of minutes(heard)) expect(Math.abs(minute - all)).toBeLessThan(2.5);
      expect(peak()).toBeLessThan(-3);
    });

    it('changes its colour over the hour', () => {
      const bright = brightness(frames);
      expect(Math.max(...bright) / Math.min(...bright)).toBeGreaterThan(moves.bright);
    });
  });
}
