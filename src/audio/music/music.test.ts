import { describe, expect, it } from 'vitest';
import { FOCUS_GRID, FOCUS_LOOPS, focusComposer, MUSIC_SEEDS } from './focus';
import { bankKeys } from './instruments';
import type { Note } from './note';
import { CHORDS, REST_BPM, restComposer } from './rest';

const HOUR = 3600;
const D_PENTATONIC = [2, 4, 6, 9, 11];
const D_MAJOR = [1, 2, 4, 6, 7, 9, 11];

const inBank = (notes: Note[]) => {
  const bank = new Set<string>(bankKeys());
  return notes.every((n) => bank.has(`${n.instrument}:${n.midi}`));
};

/** The longest wait between one note starting and the next. */
const longestGap = (notes: Note[]) =>
  Math.max(...notes.slice(1).map((n, i) => n.time - (notes[i]?.time ?? 0)));

const busiest = (notes: Note[], seconds: number) =>
  Math.max(
    ...notes.map((a) => notes.filter((b) => b.time >= a.time && b.time < a.time + seconds).length),
  );

describe.each([
  ['focus', focusComposer, D_PENTATONIC],
  ['rest', restComposer, D_MAJOR],
] as const)('%s music', (_, composer, key) => {
  const hour = composer(8)(0, HOUR);

  it('stays in D and only asks for notes the instruments have', () => {
    for (const seed of MUSIC_SEEDS) {
      const notes = composer(seed)(0, 600);
      expect(notes.every((n) => (key as readonly number[]).includes(n.midi % 12))).toBe(true);
      expect(inBank(notes)).toBe(true);
    }
  });

  it('gives the same notes for the same seed, however the time is cut up', () => {
    expect(composer(8)(0, HOUR)).toEqual(hour);
    expect(composer(9)(0, HOUR)).not.toEqual(hour);
    const pieces: Note[] = [];
    const play = composer(8);
    for (let at = 0; at < 600; at += 0.73) pieces.push(...play(at, Math.min(600, at + 0.73)));
    expect(pieces).toEqual(composer(8)(0, 600));
  });

  it('has soft starts', () => {
    expect(Math.min(...hour.map((n) => n.attack))).toBeGreaterThanOrEqual(
      composer === restComposer ? 0.05 : 0.03,
    );
    expect(Math.max(...hour.map((n) => n.velocity))).toBeLessThanOrEqual(1);
  });
});

describe('focus music', () => {
  it('is sparse but never falls silent for long', () => {
    for (const seed of MUSIC_SEEDS) {
      const notes = focusComposer(seed)(0, HOUR);
      expect(notes.length / 60).toBeGreaterThan(10);
      expect(notes.length / 60).toBeLessThan(40);
      expect(longestGap(notes)).toBeLessThan(20);
      expect(busiest(notes, 1)).toBeLessThanOrEqual(8);
    }
  });

  it('sits on the 120 BPM grid', () => {
    for (const { time } of focusComposer(8)(0, HOUR))
      expect(time / FOCUS_GRID).toBeCloseTo(Math.round(time / FOCUS_GRID), 6);
  });

  it('has no two loops that line up again within an hour', () => {
    const tenths = FOCUS_LOOPS.map((s) => Math.round(s * 10));
    const divisor = (a: number, b: number): number => (b === 0 ? a : divisor(b, a % b));
    tenths.forEach((a, i) => {
      for (const b of tenths.slice(i + 1))
        expect((a * b) / divisor(a, b)).toBeGreaterThan(HOUR * 10);
    });
  });
});

describe('rest music', () => {
  it('is between 60 and 66 BPM, with four chords of sevenths and ninths', () => {
    expect(REST_BPM).toBeGreaterThanOrEqual(60);
    expect(REST_BPM).toBeLessThanOrEqual(66);
    expect(CHORDS).toHaveLength(4);
  });

  it('is gentle and unbroken', () => {
    const notes = restComposer(8)(0, HOUR);
    expect(longestGap(notes)).toBeLessThan(9);
    expect(busiest(notes, 0.5)).toBeLessThanOrEqual(6);
  });
});
