import { describe, expect, it, vi } from 'vitest';
import { pitches, SECTION_BARS } from './changes';
import { BRUSHES, brushKit, TAKES } from './drums';
import { MUSIC_SEEDS } from './focus';
import { INSTRUMENT_RATE, instrumentBank, INSTRUMENTS, soundFor } from './instruments';
import { JAZZ_RANGE, jazzComposer, jazzFeel } from './jazz';
import { beatComposer } from './lofi';
import type { Note } from './note';
import type { Score } from './player';
import { MOST_RETURNS, mostReturns } from './returns';

// Whole hours of music are looked through, which takes longer on a busy computer.
vi.setConfig({ testTimeout: 30_000 });

const HOUR = 3600;
const evenings = MUSIC_SEEDS.map((seed) => {
  const music = jazzComposer(seed);
  return { seed, music, feel: jazzFeel(seed), hour: music.notes(0, HOUR) };
});
const first = evenings[0] as (typeof evenings)[number];
const isBass = (n: Note) => n.instrument === 'upright';
const isTune = (n: Note) => !isBass(n) && n.strike === undefined;

/** Sounds handed to the sound card at once. Notes that share a strike are played as one. */
function mostAtOnce(score: Score): number {
  const spans = new Map<unknown, [number, number]>();
  for (const note of score.notes(0, HOUR)) {
    const { seconds, held } = INSTRUMENTS[note.instrument];
    const end = note.time + (held ? note.duration : Math.min(note.duration, seconds));
    const [from, to] = spans.get(note.strike ?? note) ?? [note.time, end];
    spans.set(note.strike ?? note, [Math.min(from, note.time), Math.max(to, end)]);
  }
  const ahead = 3;
  const turns = [...spans.values()].flatMap(([from, to]) => [[from - ahead, 1], [to, -1]] as const); // prettier-ignore
  let now = 0;
  return Math.max(...turns.sort((a, b) => a[0] - b[0]).map(([, step]) => (now += step)));
}

describe('light jazz', () => {
  it('gives the same evening for the same seed, however the time is cut up', () => {
    const { seed, hour, music } = first;
    expect(jazzComposer(seed).notes(0, HOUR)).toEqual(hour);
    expect(jazzComposer(seed + 1).notes(0, HOUR)).not.toEqual(hour);
    const play = jazzComposer(seed);
    const notes: Note[] = [];
    const bars: unknown[] = [];
    for (let at = 0; at < 600; at += 0.73) {
      notes.push(...play.notes(at, Math.min(600, at + 0.73)));
      bars.push(...play.bars(at, Math.min(600, at + 0.73)));
    }
    expect(notes).toEqual(hour.filter((n) => n.time < 600));
    expect(bars).toEqual(music.bars(0, 600));
    expect(jazzComposer(seed).notes(HOUR - 60, HOUR)).toEqual(hour.filter((n) => n.time >= HOUR - 60)); // prettier-ignore
  });

  it('never repeats itself within an hour', () => {
    for (const { hour } of evenings) expect(mostReturns(hour)).toBeLessThanOrEqual(MOST_RETURNS);
  });

  it('swings at one unhurried speed', () => {
    for (let seed = 0; seed < 200; seed++) {
      expect(jazzFeel(seed).bpm).toBeGreaterThanOrEqual(88);
      expect(jazzFeel(seed).bpm).toBeLessThanOrEqual(104);
    }
    for (const { hour, feel } of evenings) {
      const beat = feel.bar / 4;
      const places = hour.filter(isTune).map((n) => (n.time / beat + 1e-6) % 1);
      const between = places.filter((p) => p > 0.1);
      expect(between.length).toBeGreaterThan(0.3 * places.length);
      expect(Math.min(...between)).toBeGreaterThan(0.62);
      expect(Math.max(...between)).toBeLessThan(0.72);
    }
  });

  it('plays only notes that belong to the harmony', () => {
    for (const { hour, music, feel } of evenings) {
      const foreign = hour.filter((note) => {
        if (isBass(note) || note.time > HOUR - 30) return false;
        // What comes just before a chord may already belong to it.
        const chords = [note.time, note.time + 0.12 * feel.bar].map(music.chordAt);
        return !chords.some(
          (c) =>
          pitches(c, isTune(note) ? c.colour.scale : c.colour.hands.flat()).includes(note.midi % 12), // prettier-ignore
        );
      });
      expect(foreign).toEqual([]);
    }
  });

  it('lets the bass walk, from chord to chord', () => {
    for (const { hour, music, feel } of evenings) {
      const beat = feel.bar / 4;
      const bass = hour.filter((n) => isBass(n) && (n.time / beat + 1e-6) % 1 < 0.1);
      const bars: Note[][] = [];
      for (const n of bass) (bars[Math.floor(n.time / feel.bar + 1e-6)] ??= []).push(n);
      bars.pop();
      const walking = bars.filter((bar) => bar.length === 4);
      // Mostly walking, but resting in half notes for whole sections.
      expect(walking.length).toBeGreaterThan(0.5 * bars.length);
      expect(walking.length).toBeLessThan(0.85 * bars.length);
      expect(Math.min(...bars.map((bar) => bar.length))).toBeGreaterThanOrEqual(2);

      const moves = bass.slice(1).map((n, i) => Math.abs(n.midi - (bass[i] as Note).midi));
      const share = (which: (move: number) => boolean) => moves.filter(which).length / moves.length;
      expect(share((m) => m === 0)).toBeLessThan(0.03);
      expect(share((m) => m > 7)).toBeLessThan(0.05);
      expect(share((m) => m <= 4)).toBeGreaterThan(0.65);

      let led = 0;
      walking.forEach((bar) => {
        const { chordAt } = music;
        const [one, , , four] = bar as [Note, Note, Note, Note];
        const chord = chordAt(one.time);
        expect(pitches(chord, chord.colour.bass)).toContain(one.midi % 12);
        const next = bass[bass.indexOf(four) + 1] as Note;
        if (Math.abs(next.midi - four.midi) <= 2) led++;
      });
      expect(led / walking.length).toBeGreaterThan(0.6);
    }
  });

  it('stays in range, close to a prepared sound, and is never loud', () => {
    for (const { hour } of evenings) {
      const pitchesPlayed = hour.map((n) => n.midi);
      expect(Math.min(...pitchesPlayed)).toBeGreaterThanOrEqual(JAZZ_RANGE.low);
      expect(Math.max(...pitchesPlayed)).toBeLessThanOrEqual(JAZZ_RANGE.high);
      expect(Math.max(...hour.map((n) => n.velocity))).toBeLessThan(0.5);
      expect(Math.max(...hour.map((n) => Math.abs(12 * Math.log2(soundFor(n).rate))))).toBeLessThanOrEqual(4); // prettier-ignore
    }
  });

  it('never needs more sounds at once than the beats', () => {
    for (const { seed, music, hour } of evenings) {
      expect(mostAtOnce(music)).toBeLessThanOrEqual(mostAtOnce(beatComposer(seed)));
      let begin = 0;
      const crowds = hour.map(({ time }, i) => {
        while ((hour[begin] as Note).time <= time - 0.5) begin++;
        return i - begin + 1;
      });
      expect(Math.max(...crowds)).toBeLessThanOrEqual(12);
    }
  });

  it('leaves room in the melody, and changes over the minutes', () => {
    for (const { hour, music, feel } of evenings) {
      const tune = hour.filter(isTune);
      const rests = tune.slice(1).map((n, i) => n.time - (tune[i] as Note).time);
      // Neither a stream of notes nor a trio without a melody.
      expect(rests.filter((r) => r > 1.5).length).toBeGreaterThan(400);
      expect(Math.max(...rests)).toBeLessThan(SECTION_BARS * 2 * feel.bar);
      const perMinute = Array.from({ length: 60 }, (_, m) => tune.filter((n) => Math.floor(n.time / 60) === m).length); // prettier-ignore
      expect(Math.max(...perMinute)).toBeGreaterThan(1.5 * Math.min(...perMinute));
      expect(new Set(hour.map((n) => n.instrument))).toEqual(new Set(['piano', 'vibes', 'guitar', 'upright'])); // prettier-ignore
      const roots = new Set<number>();
      for (let t = 0; t < HOUR - 30; t += feel.bar) roots.add(music.chordAt(t).root);
      expect(roots.size).toBe(12);
    }
  });
});

describe('brushes', () => {
  it('play every bar anew, softly, and lay out now and then', () => {
    for (const { music } of evenings) {
      const bars = music.bars(0, HOUR);
      const played = bars.filter(({ hits }) => hits.length > 0);
      expect(new Set(played.map(({ hits }) => JSON.stringify(hits))).size).toBe(played.length);
      expect(played.length).toBeGreaterThan(0.75 * bars.length);
      expect(played.length).toBeLessThan(bars.length);
      const strokes = played.flatMap(({ hits }) => hits);
      expect(new Set(strokes.map((h) => h.drum))).toEqual(new Set(BRUSHES));
      expect(Math.max(...strokes.map((h) => h.take))).toBeLessThan(TAKES);
      expect(Math.max(...strokes.map((h) => h.velocity))).toBeLessThan(0.2);
    }
  });

  it('and the double bass begin and end without a click', () => {
    const sounds = [
      ...Object.values(brushKit(INSTRUMENT_RATE)),
      ...instrumentBank('upright', INSTRUMENT_RATE),
    ].flat();
    for (const sound of sounds) {
      expect(Math.abs(sound[1] as number)).toBeLessThan(0.01);
      expect(Math.abs(sound.at(-1) as number)).toBeLessThan(0.001);
    }
  });
});
