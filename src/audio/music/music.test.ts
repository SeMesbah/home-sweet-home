import { describe, expect, it, vi } from 'vitest';
import { seededRandom } from '../../core/random';
import { TAKES } from './drums';
import { FOCUS_GRID, FOCUS_RANGE, focusComposer, MUSIC_SEEDS } from './focus';
import { calmScale, chordWalk, scaleOf, tonalPlan, voiceLead, type Chord } from './harmony';
import { INSTRUMENTS, soundFor } from './instruments';
import { beatComposer, beatFeel, BEATS_RANGE } from './lofi';
import type { Composer, Note } from './note';
import { REST_BPM, REST_RANGE, restComposer } from './rest';

// Whole hours of music are looked through, which takes longer on a busy computer.
vi.setConfig({ testTimeout: 30_000 });

const HOUR = 3600;
const isHeld = (n: Note) => INSTRUMENTS[n.instrument].held === true;

/** The longest wait between one note starting and the next. */
const longestGap = (notes: Note[]) =>
  Math.max(...notes.slice(1).map((n, i) => n.time - (notes[i]?.time ?? 0)));

const busiest = (notes: Note[], seconds: number) =>
  Math.max(
    ...notes.map((a) => notes.filter((b) => b.time >= a.time && b.time < a.time + seconds).length),
  );

/**
 * How often the most frequent figure returns: four notes in a row from one hand, with the same
 * pitches and, to a fifth of a second, the same rhythm.
 */
function mostReturns(notes: Pick<Note, 'time' | 'midi' | 'instrument' | 'pan'>[]): number {
  const hands = new Map<string, typeof notes>();
  for (const note of notes) {
    const hand = `${note.instrument} ${note.pan.toFixed(1)}`;
    hands.set(hand, [...(hands.get(hand) ?? []), note]);
  }
  const counts = new Map<string, number>();
  for (const [hand, played] of hands)
    for (let i = 3; i < played.length; i++) {
      const four = played.slice(i - 3, i + 1);
      // One low note for each chord is no figure. Rows of chords are looked at below.
      if (four.every((n, j) => j === 0 || n.time - (four[j - 1]?.time ?? 0) > 2.9)) continue;
      const figure = four.map(
        (n, j) => `${n.midi}+${Math.round((n.time - (four[j - 1]?.time ?? n.time)) * 5)}`,
      );
      const key = `${hand} ${figure.join()}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  return Math.max(...counts.values());
}
const MOST_RETURNS = 10;

const COMPOSERS: [string, (seed: number) => Composer, { low: number; high: number }][] = [
  ['focus music', focusComposer, FOCUS_RANGE],
  ['break music', restComposer, REST_RANGE],
  ['beats', (seed) => beatComposer(seed).notes, BEATS_RANGE],
];

describe.each(COMPOSERS)('%s', (name, composer, range) => {
  const hour = composer(8)(0, HOUR);

  it('stays in the scale of its section and inside its range', () => {
    for (const seed of MUSIC_SEEDS) {
      const plan = tonalPlan(seed);
      // A phrase may finish in the old key after the plan has moved on.
      const near = (time: number) =>
        [0, 40, 80].flatMap((s) => scaleOf(plan(Math.max(0, time - s)).tonic).concat(scaleOf(plan(time + s / 4).tonic))); // prettier-ignore
      for (const { midi, time } of composer(seed)(0, 1200)) {
        expect(near(time)).toContain(midi % 12);
        expect(midi).toBeGreaterThanOrEqual(range.low);
        expect(midi).toBeLessThanOrEqual(range.high);
      }
    }
  });

  it('gives the same notes for the same seed, however the time is cut up', () => {
    expect(composer(8)(0, HOUR)).toEqual(hour);
    expect(composer(9)(0, HOUR)).not.toEqual(hour);
    const pieces: Note[] = [];
    const play = composer(8);
    for (let at = 0; at < 600; at += 0.73) pieces.push(...play(at, Math.min(600, at + 0.73)));
    const whole = composer(8)(0, 600);
    expect(pieces).toHaveLength(whole.length);
    expect(new Set(pieces.map((n) => JSON.stringify(n)))).toEqual(
      new Set(whole.map((n) => JSON.stringify(n))),
    );
    // Entering late, as after a long pause, changes nothing either.
    expect(composer(8)(HOUR - 60, HOUR)).toEqual(hour.filter((n) => n.time >= HOUR - 60));
  });

  it('never repeats itself within an hour', () => {
    for (const seed of MUSIC_SEEDS) {
      const struck = composer(seed)(0, HOUR).filter((n) => !isHeld(n));
      expect(mostReturns(struck)).toBeLessThanOrEqual(MOST_RETURNS);
    }
  });

  it('is gentle: nothing loud, crowded or missing', () => {
    expect(Math.max(...hour.map((n) => n.velocity))).toBeLessThanOrEqual(0.7);
    expect(longestGap(hour)).toBeLessThan(name === 'focus music' ? 16 : 9);
    // A held chord counts as one hand coming down.
    expect(busiest(hour.filter((n) => !isHeld(n)).slice(0, 2000), 0.5)).toBeLessThanOrEqual(
      name === 'beats' ? 12 : 6,
    );
  });

  it('changes over the minutes', () => {
    const perMinute = Array.from(
      { length: 60 },
      (_, m) => hour.filter((n) => n.time >= m * 60 && n.time < m * 60 + 60).length,
    );
    expect(Math.max(...perMinute)).toBeGreaterThan(1.25 * Math.min(...perMinute));
    expect(new Set(hour.map((n) => n.instrument)).size).toBeGreaterThanOrEqual(4);
  });
});

describe('the measure of repetition', () => {
  it('catches the music of before: loops of fixed phrases, and one bass line for ever', () => {
    const at = (time: number, midi: number, pan: number) => ({ time, midi, instrument: 'piano' as const, pan }); // prettier-ignore
    const loops: ReturnType<typeof at>[] = [];
    [17.3, 21.1, 25.7].forEach((length, voice) => {
      for (let turn = 0; turn * length < HOUR; turn++)
        [74, 76, 78].forEach((midi, n) =>
          loops.push(at(Math.round((turn * length) / 0.25) * 0.25 + n * 1.5, midi, voice / 10)),
        );
    });
    expect(mostReturns(loops)).toBeGreaterThan(10 * MOST_RETURNS);
    const bass = Array.from({ length: 1440 }, (_, i) => at(i * 2.5, [50, 47, 43, 45][i % 4] ?? 0, 0)); // prettier-ignore
    expect(mostReturns(bass)).toBeGreaterThan(10 * MOST_RETURNS);
  });
});

describe('harmony', () => {
  /** An hour and a half of chords, with the key area moving on as in the music. */
  const wander = (seed: number, count: number) => {
    const plan = tonalPlan(seed);
    const walk = chordWalk();
    const random = seededRandom(seed);
    return Array.from({ length: count }, (_, i) => walk(random, plan(i * 5)));
  };
  const rows = (chords: Chord[], length: number) =>
    chords.slice(length - 1).map((_, i) =>
      chords
        .slice(i, i + length)
        .map((c) => c.root)
        .join(),
    );

  it('never goes through the same row of eight chords twice', () => {
    for (const seed of MUSIC_SEEDS) {
      const all = rows(wander(seed, 1100), 8);
      expect(new Set(all).size).toBe(all.length);
    }
    // The four chords of before went round for ever.
    const old = Array.from({ length: 100 }, (_, i) => ({ root: [2, 11, 7, 9][i % 4] }) as Chord);
    expect(new Set(rows(old, 8)).size).toBe(4);
  });

  it('moves every finger in small steps', () => {
    for (const seed of MUSIC_SEEDS) {
      let hand: number[] | null = null;
      const moves: number[] = [];
      for (const { tones } of wander(seed, 1100)) {
        const next = voiceLead(tones, hand, 63);
        if (hand) next.forEach((m, i) => moves.push(Math.abs(m - (hand?.[i] as number))));
        hand = next;
      }
      expect(moves.reduce((a, b) => a + b, 0) / moves.length).toBeLessThan(2);
      expect(Math.max(...moves)).toBeLessThanOrEqual(5);
    }
  });

  it('stays three to six minutes in one place and moves on to a neighbour', () => {
    const plan = tonalPlan(8);
    let last = plan(0);
    const seen = new Set<string>();
    for (let time = 0; time < 3 * HOUR; time += 30) {
      const section = plan(time);
      seen.add(`${section.tonic} ${section.home}`);
      if (section === last) continue;
      expect(section.end - section.start).toBeGreaterThanOrEqual(180);
      expect(section.end - section.start).toBeLessThanOrEqual(360);
      const shared = scaleOf(section.tonic).filter((pc) => scaleOf(last.tonic).includes(pc));
      expect(shared.length).toBeGreaterThanOrEqual(6);
      last = section;
    }
    expect(seen.size).toBeGreaterThan(5);
    expect(calmScale(2)).toEqual([2, 4, 6, 9, 11]);
  });
});

describe('focus music', () => {
  it('is sparse, and sits where the focus pulse has its peaks', () => {
    for (const seed of MUSIC_SEEDS) {
      const struck = focusComposer(seed)(0, HOUR).filter((n) => !isHeld(n));
      expect(struck.length / 60).toBeGreaterThan(10);
      expect(struck.length / 60).toBeLessThan(40);
    }
    for (const { time } of focusComposer(8)(0, HOUR))
      expect(time / FOCUS_GRID).toBeCloseTo(Math.round(time / FOCUS_GRID), 6);
  });
});

describe('break music', () => {
  it('is between 60 and 66 beats a minute, with starts of 50 ms or slower', () => {
    expect(REST_BPM).toBeGreaterThanOrEqual(60);
    expect(REST_BPM).toBeLessThanOrEqual(66);
    expect(Math.min(...restComposer(8)(0, HOUR).map((n) => n.attack))).toBeGreaterThanOrEqual(0.05);
  });
});

describe('beats', () => {
  it('lean back at 70 to 85 beats a minute', () => {
    for (let seed = 0; seed < 200; seed++) {
      expect(beatFeel(seed).bpm).toBeGreaterThanOrEqual(70);
      expect(beatFeel(seed).bpm).toBeLessThanOrEqual(85);
    }
  });

  it('play every bar of drums anew, and leave them out now and then', () => {
    for (const seed of MUSIC_SEEDS.slice(0, 4)) {
      const bars = beatComposer(seed).bars(0, HOUR);
      const drums = bars.map(({ hits }) => hits.filter((h) => h.drum !== 'tick'));
      const played = drums.filter((hits) => hits.length > 0);
      const exact = played.map((hits) => JSON.stringify(hits));
      expect(new Set(exact).size).toBe(exact.length);
      // Not even the bare rhythm stays the same for three bars.
      const rhythm = drums.map((hits) => hits.map((h) => `${h.drum}${Math.round(h.offset * 8)}`).join()); // prettier-ignore
      for (let i = 2; i < rhythm.length; i++)
        if (drums[i]?.length && (drums[i]?.length ?? 0) > 4)
          expect([rhythm[i - 1], rhythm[i - 2]].every((r) => r === rhythm[i])).toBe(false);
      expect(played.length).toBeGreaterThan(0.6 * bars.length);
      expect(played.length).toBeLessThan(0.97 * bars.length);
      for (const { hits } of bars) for (const h of hits) expect(h.take).toBeLessThan(TAKES);
    }
  });
});

describe('instruments', () => {
  it('play any note from a sound close by', () => {
    for (const [, composer] of COMPOSERS)
      for (const note of composer(5)(0, 1200)) {
        const { rate, touch } = soundFor(note);
        expect(Math.abs(12 * Math.log2(rate))).toBeLessThanOrEqual(4);
        expect(touch).toBeLessThan(INSTRUMENTS[note.instrument].touches);
      }
  });
});
