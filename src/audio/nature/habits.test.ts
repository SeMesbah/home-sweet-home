import { describe, expect, it } from 'vitest';
import { fresh, songsBetween } from './birds';
import { crackleEnergy } from './fire';
import { longArc, RAIN_KINDS } from './rain';
import { SPECIES, songLength, type Species } from './songs';
import { PIECE, randomFor } from './dsp';

const HOUR = 3600;
const SEEDS = [1, 2, 3];

describe('the birds of an hour', () => {
  const gardens = SEEDS.map((seed) => songsBetween(seed, 0, HOUR));

  it('are of at least seven kinds', () => {
    for (const songs of gardens)
      expect(new Set(songs.map((s) => s.species)).size).toBeGreaterThanOrEqual(7);
  });

  it('are the same however the hour is cut into pieces', () => {
    const inPieces = Array.from({ length: Math.ceil(HOUR / PIECE.hop) }, (_, n) =>
      songsBetween(1, n * PIECE.hop, Math.min(HOUR, (n + 1) * PIECE.hop)),
    ).flat();
    expect(inPieces).toEqual(gardens[0]);
  });

  it('come and go, with two to six of them in any two minutes and no long silence', () => {
    for (const songs of gardens) {
      for (let from = 0; from < HOUR; from += 120) {
        const now = songs.filter((s) => s.time >= from && s.time < from + 120 && !s.answer);
        const birds = new Set(now.map((s) => s.bird)).size;
        expect(birds).toBeGreaterThanOrEqual(2);
        expect(birds).toBeLessThanOrEqual(6);
      }
      for (let i = 1; i < songs.length; i++)
        expect((songs[i]?.time ?? 0) - (songs[i - 1]?.time ?? 0)).toBeLessThan(22);
      const perMinute = Array.from(
        { length: 60 },
        (_, m) => songs.filter((s) => Math.floor(s.time / 60) === m).length,
      );
      expect(Math.max(...perMinute)).toBeGreaterThan(Math.min(...perMinute) * 1.5);
    }
  });

  it('answer each other from time to time', () => {
    for (const songs of gardens) {
      const answers = songs.filter((s) => s.answer).length;
      expect(answers).toBeGreaterThan(20);
      expect(answers).toBeLessThan(songs.length / 3);
    }
  });

  it('keep their habits: a blackbird knows over 40 motifs, a great tit repeats a few', () => {
    expect(SPECIES.blackbird.motifs).toBeGreaterThanOrEqual(40);
    const round = Array.from({ length: 48 }, (_, n) => fresh(n, 48, 7));
    expect(new Set(round).size).toBe(48);
    for (const songs of gardens)
      for (const bird of new Set(
        songs.filter((s) => s.species === 'blackbird').map((s) => s.bird),
      )) {
        const own = songs.filter((s) => s.bird === bird);
        const again = own.filter((s, i) => i > 0 && s.motif === own[i - 1]?.motif);
        expect(again.length).toBeLessThanOrEqual(2);
      }
  });

  it('sing notes below 5 kHz that end before the next piece is alone', () => {
    for (const kind of Object.values(SPECIES) as Species[])
      for (let n = 0; n < 60; n++) {
        const notes = kind.motif(randomFor(n), randomFor(n, 'voice'));
        // The middle of a bent note may overshoot its three pitches a little.
        for (const { pitch } of notes) expect(Math.max(...pitch)).toBeLessThanOrEqual(4700);
        expect(songLength(notes) * 1.06 + 0.4).toBeLessThan(PIECE.overlap);
      }
  });
});

it('rain starts in the middle, then slowly comes nearer and farther, thicker and thinner', () => {
  for (const { name } of Object.values(RAIN_KINDS))
    for (const seed of SEEDS) {
      const arc = longArc(seed, name);
      for (const move of [arc.near, arc.falling]) {
        expect(move(0)).toBeCloseTo(0);
        for (let t = 0; t <= 60; t++) expect(Math.abs(move(t))).toBeLessThanOrEqual(0.4);
        const minutes = Array.from({ length: 60 }, (_, m) => move(m * 60));
        expect(Math.max(...minutes) - Math.min(...minutes)).toBeGreaterThan(0.8);
        // Slowly: never more than a sixth of the way in ten seconds.
        for (let t = 150; t < HOUR; t += 10)
          expect(Math.abs(move(t + 10) - move(t))).toBeLessThan(0.33);
      }
    }
});

it('crackles are mostly tiny and seldom big, and their mean stays one', () => {
  const sizes = Array.from({ length: 100_000 }, (_, i) => crackleEnergy((i + 0.5) / 100_000));
  expect(sizes.reduce((s, v) => s + v, 0) / sizes.length).toBeCloseTo(1, 1);
  const above = (e: number) => sizes.filter((v) => v > e).length;
  // Ten times the energy is 10^0.4 = 2.5 times rarer.
  const smallest = crackleEnergy(0);
  expect(above(smallest * 2) / above(smallest * 20)).toBeGreaterThan(2.4);
  expect(above(smallest * 2) / above(smallest * 20)).toBeLessThan(3.6);
});
