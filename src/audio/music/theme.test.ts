import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../core/random';
import { BEATS, chordAt, harmonyOf, PROGRESSIONS, SECTION_BEATS } from './progressions';
import { homeOf, IDEAS, ornament, writeTheme, type Sung } from './theme';

const of = (kind: string) => PROGRESSIONS.filter((p) => p.kind === kind);
const HALF = SECTION_BEATS / 2;

/** Tunes over every progression for themes and lifts, each from three seeds. */
const tunes = [...of('theme'), ...of('lift')].flatMap((progression, p) =>
  [1, 2, 3].map((seed) => {
    const harmony = harmonyOf(progression);
    const wish = {
      harmony,
      mode: progression.mode,
      ending: progression.kind === 'theme' ? ('home' as const) : ('open' as const),
      idea: (p * 3 + seed) % IDEAS.length,
      low: 60 + (p % 5),
      high: 76 + (p % 5),
    };
    const tune = writeTheme(seededRandom(seed * 100 + p), wish);
    return { ...wish, tune, where: `${progression.bars}, seed ${seed}` };
  }),
);
const going = (tune: Sung[]) => tune.slice(1).map((n, i) => n.midi - (tune[i] as Sung).midi);

describe('written progressions', () => {
  it('are at least 24, each of eight bars, for every place in a song and both modes', () => {
    expect(PROGRESSIONS.length).toBeGreaterThanOrEqual(24);
    expect(new Set(PROGRESSIONS.map((p) => p.bars)).size).toBe(PROGRESSIONS.length);
    for (const kind of ['theme', 'lift', 'intro', 'outro'])
      for (const mode of ['major', 'minor'])
        expect(of(kind).filter((p) => p.mode === mode).length).toBeGreaterThanOrEqual(3);
    for (const progression of PROGRESSIONS) {
      const harmony = harmonyOf(progression);
      expect(harmony[0]?.beat).toBe(0);
      harmony.forEach((chord, i) => {
        expect(chord.end).toBe(harmony[i + 1]?.beat ?? SECTION_BEATS);
        // Seven notes to walk on, and every note of the chord is one of them.
        expect(chord.scale).toHaveLength(7);
        for (const tone of chord.tones) expect(chord.scale, chord.name).toContain(tone);
      });
    }
  });

  it('come home after a theme and an outro, and lead on after a lift and an intro', () => {
    for (const { kind, mode, bars } of PROGRESSIONS) {
      const root = harmonyOf({ bars }).at(-1)?.root;
      const dominant = mode === 'major' ? 7 : 4;
      expect(root, bars).toBe(kind === 'theme' || kind === 'outro' ? homeOf(mode) : dominant);
    }
  });

  it('never stand still in the bass for more than four bars', () => {
    for (const { bars } of PROGRESSIONS) {
      const basses = harmonyOf({ bars }).map((h) => h.bass);
      expect(basses.some((b, i) => basses.slice(i, i + 5).length === 5 && basses.slice(i, i + 5).every((x) => x === b)), bars).toBe(false); // prettier-ignore
    }
  });
});

describe('themes', () => {
  it('move mostly by step, within a tenth, with one highest note', () => {
    for (const { tune, where } of tunes) {
      const moves = going(tune);
      const steps = moves.filter((m) => Math.abs(m) <= 2).length / moves.length;
      expect(steps, where).toBeGreaterThanOrEqual(0.6);
      const pitches = tune.map((n) => n.midi);
      const top = Math.max(...pitches);
      expect(top - Math.min(...pitches), where).toBeLessThanOrEqual(16);
      expect(top - Math.min(...pitches), where).toBeGreaterThanOrEqual(7);
      expect(pitches.filter((p) => p === top), where).toHaveLength(1); // prettier-ignore
    }
  });

  it('hold no awkward leap, no creeping and no hammering', () => {
    for (const { tune, where } of tunes) {
      const moves = going(tune);
      for (const [i, move] of moves.entries()) {
        const size = Math.abs(move);
        expect(size, where).not.toBe(6);
        expect(size, where).toBeLessThanOrEqual(9);
        const next = moves[i + 1];
        // A leap of a fifth or more turns round.
        if (size >= 7 && next !== undefined) expect(next * move, where).toBeLessThanOrEqual(0);
        const [two, three] = [moves[i + 1], moves[i + 2]];
        expect(size === 1 && two === move && three === move, where).toBe(false);
        expect(move === 0 && two === 0, where).toBe(false);
      }
    }
  });

  it('stand on the chord on strong beats, or lean on it and melt', () => {
    for (const { tune, harmony, where } of tunes)
      tune.forEach((note, i) => {
        if (note.beat % BEATS !== 0) return;
        if (chordAt(harmony, note.beat).tones.includes(note.midi % 12)) return;
        const next = tune[i + 1] as Sung;
        expect(Math.floor(next.beat / BEATS), where).toBe(note.beat / BEATS);
        expect([1, 2], where).toContain(Math.abs(next.midi - note.midi));
        expect(chordAt(harmony, next.beat).tones, where).toContain(next.midi % 12);
      });
  });

  it('ask and answer, with one rhythm that returns and long notes to breathe', () => {
    for (const { tune, mode, ending, where } of tunes) {
      const home = homeOf(mode);
      const waits = tune.filter((n) => n.beat >= HALF - BEATS && n.beat < HALF);
      const longest = waits.reduce((a, b) => (b.beats > a.beats ? b : a));
      expect(longest.beats, where).toBeGreaterThanOrEqual(2);
      expect(longest.midi % 12, where).not.toBe(home);
      const last = tune.at(-1) as Sung;
      expect(last.beats, where).toBeGreaterThanOrEqual(2);
      expect(last.midi % 12 === home, where).toBe(ending === 'home');
      const rhythm = (from: number) =>
        tune.filter((n) => n.beat >= from && n.beat < from + 2 * BEATS).map((n) => [n.beat - from, n.beats]); // prettier-ignore
      expect(rhythm(HALF), where).toEqual(rhythm(0));
      expect(new Set(tune.map((n) => n.beats)).size, where).toBeGreaterThanOrEqual(3);
    }
  });

  it('are the same for the same seed and differ for others', () => {
    const wish = tunes[0] as (typeof tunes)[number];
    const write = (seed: number) => writeTheme(seededRandom(seed), wish);
    expect(write(5)).toEqual(write(5));
    const many = Array.from({ length: 30 }, (_, seed) => JSON.stringify(write(seed)));
    expect(new Set(many).size).toBe(30);
  });

  it('take a tune that is known off the table', () => {
    const wish = tunes[0] as (typeof tunes)[number];
    const first = JSON.stringify(writeTheme(seededRandom(5), wish));
    const known = (tune: readonly Sung[]) => JSON.stringify(tune) === first;
    expect(JSON.stringify(writeTheme(seededRandom(5), { ...wish, known }))).not.toBe(first);
  });

  it('keep every remembered note when they are dressed up', () => {
    let dressed = 0;
    for (const [i, { tune, harmony, where }] of tunes.entries()) {
      const again = ornament(seededRandom(i), tune, harmony, 2);
      const top = Math.max(...tune.map((n) => n.midi));
      expect(again.filter((n) => n.midi === top).length, where).toBeGreaterThanOrEqual(1);
      expect(Math.max(...again.map((n) => n.midi)), where).toBe(top);
      for (const note of tune)
        expect(
          again.some((n) => n.beat === note.beat && n.midi === note.midi),
          where,
        ).toBe(true);
      const length = (notes: Sung[]) => notes.reduce((sum, n) => sum + n.beats, 0);
      expect(length(again), where).toBeCloseTo(length(tune));
      if (again.length > tune.length) dressed++;
    }
    expect(dressed).toBeGreaterThan(0.9 * tunes.length);
  });
});
