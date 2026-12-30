import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { soundFor } from './instruments';
import type { Note } from './note';
import { BEATS } from './progressions';
import { RECORDED_RANGE, isRecorded, readRecorded } from './recorded';
import { figuresOf, steadyComposer, type SteadyMusic } from './steady';

// Whole hours of music are looked through, which takes longer on a busy computer.
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

const HOUR = 3600;
const pieces = [1, 2, 3, 4, 5, 6].map((seed) => {
  const music = steadyComposer(seed);
  return { seed, music, hour: music.notes(0, HOUR) };
});
const first = pieces[0] as (typeof pieces)[number];

function phrasesOf(music: SteadyMusic, until = HOUR) {
  const found = [];
  for (let time = 0; time < until;) {
    const phrase = music.phraseAt(time + 0.001);
    found.push(phrase);
    time = phrase.start + phrase.length;
  }
  return found;
}
function songsOf(music: SteadyMusic, until = HOUR) {
  const found = [];
  for (let time = 0; time < until;) {
    const song = music.songAt(time + 0.001);
    found.push(song);
    time = music.phraseAt(song.end - 0.001).start + 0.001;
    // To the first phrase of the next song.
    do {
      const { start, length } = music.phraseAt(time);
      time = start + length + 0.001;
    } while (music.phraseAt(time).quiet);
    time = music.phraseAt(time).start;
  }
  return found;
}
type Song = ReturnType<typeof songsOf>[number];

const STEP = 0.02;
/** For every recorded sound its energy from the start up to each step of time. */
const banks = Object.fromEntries(
  (['grand', 'harp', 'contrabass', 'cellos', 'flute'] as const).map((name) => {
    const file = Uint8Array.from(readFileSync(new URL(`../sounds/${name}.bin`, import.meta.url)));
    const { rate, sounds, pitches } = readRecorded(file.buffer);
    const sums = sounds.map((row) =>
      row.map((samples) => {
        const size = Math.round(rate * STEP);
        const sofar = [0];
        for (let i = 0; i < samples.length; i += size) {
          const power = samples.subarray(i, i + size).reduce((sum, v) => sum + v * v, 0) / rate;
          sofar.push((sofar.at(-1) as number) + power);
        }
        return sofar;
      }),
    );
    return [name, { sums, pitches }];
  }),
);
/** The energy a note has given up to a number of seconds after its start. */
function energyOf(note: Note): (seconds: number) => number {
  const bank = banks[note.instrument];
  if (!bank) throw new Error(note.instrument);
  const { touch, index, rate } = soundFor(note, bank.pitches);
  const sofar = bank.sums[touch]?.[index] ?? [0];
  return (seconds) => {
    const heard = Math.max(0, Math.min(seconds, note.duration - note.release / 2));
    const at = Math.min(sofar.length - 1, Math.round((heard * rate) / STEP));
    return ((sofar[at] as number) * note.velocity ** 2) / rate;
  };
}

/**
 * Where in the hour a theme is really heard, found in the notes alone. At the start of every phrase
 * it is laid over the music: each of its notes on a first beat must be the loudest one that begins
 * there, in any octave.
 */
function heardAt(theme: Song, up: number, { music, hour }: (typeof pieces)[number]): number[] {
  const upper = hour.filter((n) => n.instrument !== 'contrabass');
  const strong = theme.theme.filter((n) => n.beat % BEATS === 0);
  const phrases = phrasesOf(music);
  return phrases.slice(0, -1).flatMap((phrase, p) => {
    const second = phrases[p + 1] as typeof phrase;
    const fits = strong.every((n) => {
      const { start, length } = n.beat < 12 ? phrase : second;
      const at = start + ((n.beat % 12) / 12) * length;
      const near = upper.filter((m) => Math.abs(m.time - at) < 0.1);
      const loudest = near.reduce<Note | undefined>((a, b) => (a && a.velocity >= b.velocity ? a : b), undefined); // prettier-ignore
      return loudest && (loudest.midi - n.midi - up) % 12 === 0;
    });
    return fits ? [phrase.start] : [];
  });
}

describe('steady calm', () => {
  it('gives the same music for the same seed, however the time is cut up', () => {
    const { seed, hour, music } = first;
    expect(steadyComposer(seed).notes(0, HOUR)).toEqual(hour);
    expect(steadyComposer(seed + 1).notes(0, HOUR)).not.toEqual(hour);
    const play = steadyComposer(seed);
    const notes: Note[] = [];
    for (let at = 0; at < 1500; at += 0.73) notes.push(...play.notes(at, Math.min(1500, at + 0.73))); // prettier-ignore
    expect(notes).toEqual(hour.filter((n) => n.time < 1500));
    // Going on after an hour, and going back.
    expect(steadyComposer(seed).notes(HOUR - 60, HOUR)).toEqual(hour.filter((n) => n.time >= HOUR - 60)); // prettier-ignore
    expect(music.notes(20, 40)).toEqual(hour.filter((n) => n.time >= 20 && n.time < 40));
  });

  it('slows from 78 to 72 beats in five minutes, then every phrase lasts ten seconds', () => {
    for (const { music } of pieces) {
      const phrases = phrasesOf(music);
      expect(phrases[0]?.length).toBeCloseTo((12 * 60) / 78, 3);
      phrases.forEach(({ start, length }, i) => {
        if (i) expect(length).toBeGreaterThanOrEqual((phrases[i - 1]?.length ?? 0) - 1e-6);
        if (start >= 300) expect(Math.abs(length - 10)).toBeLessThan(0.1);
      });
    }
  });

  it('lets every phrase swell by two to three decibels', () => {
    for (const { music } of pieces) {
      for (const { quiet, swell } of phrasesOf(music)) {
        if (quiet) expect(swell).toBe(0);
        else {
          expect(swell).toBeGreaterThanOrEqual(2);
          expect(swell).toBeLessThanOrEqual(3);
        }
      }
    }
  });

  it('sounds like that too, measured with the recorded notes', () => {
    for (const { music, hour } of pieces) {
      const swells: number[][] = [];
      for (const { quiet, start, length } of phrasesOf(music).slice(0, 120)) {
        if (quiet) continue;
        const bars = [0, 0, 0, 0];
        for (const note of hour) {
          if (note.time > start + length || note.time + note.duration < start) continue;
          const energy = energyOf(note);
          bars.forEach((_, i) => {
            const from = start + (i * length) / 4 - note.time;
            bars[i] = (bars[i] as number) + energy(from + length / 4) - energy(from);
          });
        }
        swells.push(bars.map((power) => 10 * Math.log10(power + 1e-12)));
      }
      const mean = (i: number) => swells.reduce((sum, s) => sum + (s[i] as number), 0) / swells.length; // prettier-ignore
      expect(mean(2) - mean(0)).toBeGreaterThan(1);
      expect(mean(2) - mean(0)).toBeLessThan(3);
      expect(mean(2)).toBeGreaterThan(mean(3));
      const apart = swells.map((s) => Math.max(...s) - Math.min(...s)).sort((x, y) => x - y);
      expect(apart[apart.length >> 1]).toBeLessThan(3.5);
    }
  });

  it('tells songs of four to six minutes, no two built alike in a row', () => {
    for (const { music } of pieces) {
      const songs = songsOf(music);
      songs.forEach((song, i) => {
        expect(song.end - song.start).toBeGreaterThanOrEqual(240);
        expect(song.end - song.start).toBeLessThanOrEqual(360);
        const next = songs[i + 1];
        if (!next) return;
        expect(next.scoring).not.toBe(song.scoring);
        expect(next.parts).not.toEqual(song.parts);
        expect([next.mode, next.up]).not.toEqual([song.mode, song.up]);
        expect(next.idea).not.toBe(song.idea);
      });
      expect(new Set(songs.map((s) => s.mode)).size).toBe(2);
    }
  });

  it('brings every theme back at least three times in its own song and in no other', () => {
    for (const piece of pieces) {
      const songs = songsOf(piece.music).filter((s) => s.end < HOUR);
      for (const [i, song] of songs.entries()) {
        const times = heardAt(song, song.up, piece);
        const own = times.filter((t) => t >= song.start - 0.01 && t < song.end);
        const planned = song.parts.filter((part) => part === 'A').length;
        expect(own.length, `song ${i} of seed ${piece.seed}`).toBe(planned);
        expect(planned).toBeGreaterThanOrEqual(3);
        expect(planned).toBeLessThanOrEqual(5);
        expect(times.length - own.length).toBe(0);
        // The method finds nothing where the theme is not: the next one, moved to this key.
        const other = songs[(i + 1) % songs.length] as Song;
        expect(heardAt(other, song.up, piece).filter((t) => t >= song.start && t < song.end)).toHaveLength(0); // prettier-ignore
      }
    }
  });

  it('lets no theme return in another song of the same day', () => {
    const music = steadyComposer(3);
    const heard = new Set<string>();
    let songs = 0;
    for (const song of songsOf(music, 24 * HOUR)) {
      songs++;
      for (const figure of new Set(figuresOf(song.theme, song.mode))) {
        expect(heard.has(figure), `${songs}: ${figure}`).toBe(false);
        heard.add(figure);
      }
    }
    expect(songs).toBeGreaterThan(200);
  });

  it('is silent for two minutes after about nine minutes, five or six times an hour', () => {
    for (const { music, hour } of pieces) {
      const phrases = phrasesOf(music);
      const starts = phrases.filter((p, i) => p.quiet && !phrases[i - 1]?.quiet).map((p) => p.start); // prettier-ignore
      expect(starts.length).toBeGreaterThanOrEqual(5);
      expect(starts.length).toBeLessThanOrEqual(6);
      starts.forEach((start, i) => {
        const since = start - (i ? (starts[i - 1] as number) + 120 : 0);
        expect(since).toBeGreaterThan(8 * 60);
        expect(since).toBeLessThan(10 * 60);
        // Nothing begins, and nothing rings on.
        const sounding = hour.filter((n) => n.time < start + 119.9 && n.time + n.duration > start + 0.1); // prettier-ignore
        expect(sounding).toHaveLength(0);
      });
    }
  });

  it('keeps to what the recorded instruments can play, without a sudden sound', () => {
    for (const { hour } of pieces)
      for (const note of hour) {
        if (!isRecorded(note.instrument)) throw new Error(note.instrument);
        const { low, high } = RECORDED_RANGE[note.instrument];
        expect(note.midi).toBeGreaterThanOrEqual(low);
        expect(note.midi).toBeLessThanOrEqual(high);
        expect(note.velocity).toBeGreaterThan(0);
        expect(note.velocity).toBeLessThan(0.85);
        expect(note.touch).toBeGreaterThan(0);
        expect(note.touch).toBeLessThan(1);
        expect(note.release).toBeLessThan(note.duration);
        // The recordings last five seconds and a little.
        expect(note.duration).toBeLessThan(7);
      }
  });

  it('lets nothing grind under a long note of the tune', () => {
    for (const { hour } of pieces) {
      let long = 0;
      hour.forEach((a, i) => {
        for (let j = i + 1; j < hour.length; j++) {
          const b = hour[j] as Note;
          if (b.time > a.time + 6) break;
          const [low, high] = a.midi < b.midi ? [a, b] : [b, a];
          const ends = (n: Note) => n.time + n.duration - n.release;
          // The tune is much louder than what lies below it.
          if ((high.midi - low.midi) % 12 !== 1 || high.velocity < 2 * low.velocity) continue;
          if (Math.min(ends(a), ends(b)) - b.time > 1) long++;
        }
      });
      expect(long).toBeLessThanOrEqual(2);
    }
  });

  it('needs few sounds at once', () => {
    for (const { hour } of pieces) {
      const spans = new Map<unknown, [number, number]>();
      for (const n of hour) {
        const [from, to] = spans.get(n.strike ?? n) ?? [n.time, 0];
        spans.set(n.strike ?? n, [Math.min(from, n.time), Math.max(to, n.time + n.duration)]);
      }
      const most = (ahead: number) => {
        let now = 0;
        const turns = [...spans.values()].flatMap(([from, to]) => [[from - ahead, 1], [to, -1]] as const); // prettier-ignore
        return Math.max(...turns.sort((a, b) => a[0] - b[0]).map(([, step]) => (now += step)));
      };
      expect(most(0)).toBeLessThanOrEqual(14);
      // The player hands them over three seconds early. Each costs two audio nodes.
      expect(most(3)).toBeLessThanOrEqual(32);
    }
  });
});
