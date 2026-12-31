import { describe, expect, it, vi } from 'vitest';
import { seededRandom } from '../../core/random';
import {
  breathing,
  LIBRARY_COLOURS,
  LIBRARY_FORMS,
  LIBRARY_IDEAS,
  LIBRARY_LOOP,
  LIBRARY_LOOPS,
  libraryComposer,
  libraryEnding,
  libraryFigures,
  libraryHarmony,
  libraryPlan,
  libraryRhythm,
  libraryTaste,
  type LibraryMusic,
  type LibrarySong,
  type LibraryStep,
} from './library';
import type { Note } from './note';
import { BEATS as BAR } from './progressions';
import { isRecorded, RECORDED_RANGE } from './recorded';
import { faults, writeTheme, type Sung } from './theme';

// Whole hours of music are looked through, which takes longer on a busy computer.
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

const HOUR = 3600;
const LOOP = LIBRARY_LOOP;
const SECTION = 2 * LOOP * BAR;
const pieces = [1, 2, 3, 35].map((seed) => {
  const music = libraryComposer(seed);
  return { seed, music, hour: music.notes(0, HOUR) };
});
type Piece = (typeof pieces)[number];
const first = pieces[0] as Piece;

function songsOf(music: LibraryMusic, until = HOUR): LibrarySong[] {
  const found: LibrarySong[] = [];
  for (let time = 0; time < until;) {
    const song = music.songAt(time);
    found.push(song);
    time = song.end;
  }
  return found;
}
const wholeSongs = (piece: Piece) => songsOf(piece.music).filter((s) => s.end <= HOUR);
/** Bows begin a little before the first beat. */
const notesOf = (piece: Piece, song: LibrarySong) =>
  piece.hour.filter((n) => n.time >= song.start && n.time < song.end);

/** The parts of a song with the beat at which each begins. */
function placed(song: LibrarySong): (LibraryStep & { from: number; to: number })[] {
  let beat = 0;
  return song.parts.map((step) => {
    const from = beat;
    beat += (step.part === 'intro' || step.part === 'link' ? LOOP : 2 * LOOP) * BAR;
    return { ...step, from, to: beat };
  });
}

/**
 * Where a theme is really heard, found in the notes alone. At the start of every bar it is laid over
 * the music: each of its notes must begin there, all of them on the same instrument.
 */
function heardAt(theme: readonly Sung[], up: number, song: LibrarySong, notes: readonly Note[]) {
  const at = breathing(song);
  const beats = placed(song).at(-1)?.to as number;
  const found: { beat: number; by: string[] }[] = [];
  for (let beat = 0; beat + SECTION <= beats; beat += BAR) {
    const by = ['chimes', 'flute', 'violins', 'felt'].filter((name) =>
      theme.every((n) => {
        const when = song.start + at(beat + n.beat);
        const midi = n.midi + up + (name === 'chimes' ? 12 : 0);
        return notes.some((m) => m.instrument === name && m.midi === midi && Math.abs(m.time - when) < 0.12); // prettier-ignore
      }),
    );
    if (by.length) found.push({ beat, by });
  }
  return found;
}

describe('the chords of the library', () => {
  it('are loops of four bars, enough of them for each mode', () => {
    expect(new Set(LIBRARY_LOOPS.map((p) => p.bars)).size).toBe(LIBRARY_LOOPS.length);
    for (const p of LIBRARY_LOOPS) {
      expect(p.bars.split(' | ')).toHaveLength(LOOP);
      for (const harmony of [libraryHarmony(p), libraryEnding(p)]) {
        expect(harmony[0]?.beat).toBe(0);
        harmony.forEach((chord, i) => expect(chord.end).toBe(harmony[i + 1]?.beat ?? SECTION));
      }
    }
    for (const mode of ['major', 'minor'])
      for (const kind of ['theme', 'bridge'])
        expect(LIBRARY_LOOPS.filter((p) => p.mode === mode && p.kind === kind).length).toBeGreaterThanOrEqual(3); // prettier-ignore
  });

  it('let a short tune with long pauses be found over every one of them, in every rhythm', () => {
    for (const loop of LIBRARY_LOOPS) {
      const harmony = libraryHarmony(loop);
      LIBRARY_IDEAS.forEach((_, idea) => {
        const wish = { harmony, mode: loop.mode, ending: 'soft' as const, loops: true, low: 62, high: 78 }; // prettier-ignore
        const tune = writeTheme(seededRandom(idea + 1), {
          ...wish,
          tries: 60,
          rhythm: (r) => libraryRhythm(r, idea),
          taste: (t) => libraryTaste(t, harmony),
        });
        expect(faults(tune, wish), `${loop.bars}, rhythm ${idea}`).toEqual([]);
        expect(tune.length).toBeLessThanOrEqual(18);
      });
    }
  });
});

describe('the magical library', () => {
  it('gives the same music for the same seed, however the time is cut up', () => {
    const { seed, hour, music } = first;
    expect(libraryComposer(seed + 1).notes(0, HOUR)).not.toEqual(hour);
    const play = libraryComposer(seed);
    const notes: Note[] = [];
    for (let at = 0; at < 1500; at += 0.73) notes.push(...play.notes(at, Math.min(1500, at + 0.73)));
    expect(notes).toEqual(hour.filter((n) => n.time < 1500));
    // Going on after an hour, and going back.
    expect(libraryComposer(seed).notes(HOUR - 60, HOUR)).toEqual(hour.filter((n) => n.time >= HOUR - 60)); // prettier-ignore
    expect(music.notes(20, 40)).toEqual(hour.filter((n) => n.time >= 20 && n.time < 40));
    expect(music.notes(40, 40)).toEqual([]);
  }); // prettier-ignore

  it('leads every song through chimes, strings and piano, until all of them play', () => {
    for (const form of LIBRARY_FORMS) {
      const steps = libraryPlan(form, ['piano', 'chimes', 'strings']);
      const chapters = steps.filter((s) => s.opens);
      expect(chapters.map((s) => s.colour)).toEqual(['piano', 'chimes', 'strings', 'together']);
      // Each of the first three begins with the theme, and a link leads to the next.
      expect(chapters.slice(0, 3).every((s) => s.part === 'A')).toBe(true);
      expect(steps.filter((s) => s.part === 'link')).toHaveLength(3);
      expect(steps.map((s) => s.part)).toEqual(expect.arrayContaining(['B', 'C', 'rest']));
      expect([steps[0]?.part, steps.at(-1)?.part]).toEqual(['intro', 'outro']);
    }
    for (const { music } of pieces)
      for (const song of songsOf(music))
        expect([...song.order].sort()).toEqual(['chimes', 'piano', 'strings']);
  });

  it('plays songs of five to six and a half minutes, each unlike the one before', () => {
    for (const { music } of pieces) {
      const songs = songsOf(music, 6 * HOUR);
      songs.forEach((song, i) => {
        expect(song.bpm).toBeGreaterThanOrEqual(60);
        expect(song.bpm).toBeLessThanOrEqual(72);
        expect(song.end - song.start).toBeGreaterThanOrEqual(299);
        expect(song.end - song.start).toBeLessThanOrEqual(390);
        expect(song.chords.C).not.toBe(song.chords.B);
        const next = songs[i + 1];
        if (!next) return;
        expect(next.start).toBe(song.end);
        for (const what of ['bpm', 'up', 'reach', 'pattern', 'idea', 'form', 'order'] as const)
          expect(next[what], what).not.toBe(song[what]);
        expect(next.chords.A).not.toBe(song.chords.A);
      });
      expect(new Set(songs.map((s) => s.mode)).size).toBe(2);
    }
  });

  it('lets each chapter sing the theme with its own instruments', () => {
    for (const piece of pieces)
      for (const song of wholeSongs(piece)) {
        const heard = heardAt(song.theme, song.up, song, notesOf(piece, song));
        const planned = placed(song).filter((s) => s.part === 'A');
        expect(heard.map((h) => h.beat)).toEqual(planned.map((s) => s.from));
        planned.forEach((step, i) => {
          const singers = LIBRARY_COLOURS[step.colour].A;
          expect(heard[i]?.by).toContain(singers[step.nth % singers.length]);
        });
        const led = planned.filter((s) => s.nth === 0).map((s) => LIBRARY_COLOURS[s.colour].A[0]);
        expect(new Set(led)).toEqual(new Set(['chimes', 'flute', 'felt']));
      }
  });

  it('would notice a theme that does not return', () => {
    const [song] = wholeSongs(first) as [LibrarySong];
    const notes = notesOf(first, song);
    const planned = heardAt(song.theme, song.up, song, notes);
    const last = planned.at(-1)?.beat as number;
    const when = song.start + breathing(song)(last + (song.theme[0] as Sung).beat);
    const wrong = notes.map((n) => (Math.abs(n.time - when) < 0.12 ? { ...n, midi: n.midi + 2 } : n)); // prettier-ignore
    expect(heardAt(song.theme, song.up, song, wrong)).toHaveLength(planned.length - 1);
  });

  it('lets no theme return in another song of the same day, and winds through no half tones', () => {
    const heard = new Set<string>();
    const songs = songsOf(libraryComposer(3), 24 * HOUR);
    for (const song of songs) {
      for (const figure of new Set(libraryFigures(song.theme, song.mode))) {
        expect(heard.has(figure), `${song.index}: ${figure}`).toBe(false);
        heard.add(figure);
      }
      const moves = song.theme.slice(1).map((n, i) => Math.abs(n.midi - (song.theme[i] as Sung).midi)); // prettier-ignore
      expect(moves.join('')).not.toContain('111');
    }
    expect(songs.length).toBeGreaterThan(200);
  });

  it('keeps the harp on the same two bars of rhythm through a whole song', () => {
    for (const piece of pieces)
      for (const song of wholeSongs(piece)) {
        const at = breathing(song);
        const notes = notesOf(piece, song).filter((n) => n.instrument === 'harp');
        const bars = (placed(song).at(-1)?.to as number) / BAR;
        // The last two bars are the final chord.
        for (let bar = 0; bar < bars - 2; bar++)
          (song.pattern[(bar % 2) as 0 | 1] ?? []).forEach((string, i) => {
            if (string < 0) return;
            const when = song.start + at(bar * BAR + i / 2);
            // Only where the tune holds a grinding note may a string stay silent, never on the one.
            const plays = notes.some((n) => Math.abs(n.time - when) < 0.02);
            if (i === 0) expect(plays, `bar ${bar} of song ${song.index}`).toBe(true);
          });
      }
  });

  it('plays together: bass, harp and struck tunes meet within 12 thousandths of a second', () => {
    for (const { hour } of pieces) {
      const struck = hour.filter((n) => ['harp', 'chimes', 'felt'].includes(n.instrument));
      const basses = hour.filter((n) => n.instrument === 'contrabass');
      let met = 0;
      let from = 0;
      for (const bass of basses) {
        while ((struck[from]?.time ?? Infinity) < bass.time - 0.05) from++;
        for (let i = from; (struck[i]?.time ?? Infinity) < bass.time + 0.05; i++) {
          met++;
          expect(Math.abs((struck[i] as Note).time - bass.time)).toBeLessThan(0.012);
        }
      }
      expect(met).toBeGreaterThan(1000);
    }
  });

  /** Pairs a half tone apart, or an octave more, that sound together for longer than a moment. */
  const grinding = (notes: readonly Note[]) => {
    const ends = (n: Note) => n.time + n.duration - n.release;
    const found: string[] = [];
    notes.forEach((a, i) => {
      for (let j = i + 1; j < notes.length && (notes[j] as Note).time < ends(a) - 0.4; j++) {
        const b = notes[j] as Note;
        if (![1, 13].includes(Math.abs(a.midi - b.midi))) continue;
        if (Math.min(ends(a), ends(b)) - b.time > 0.4) found.push(`${a.instrument} and ${b.instrument} at ${b.time.toFixed(1)}`); // prettier-ignore
      }
    });
    return found;
  };
  it('lets no two notes grind for longer than a moment', () => {
    for (const { hour } of pieces) expect(grinding(hour)).toEqual([]);
    // It would be noticed: the same bows half a tone beside the harp.
    const beside = first.hour.map((n) => (n.instrument === 'cellos' ? { ...n, midi: n.midi + 1 } : n)); // prettier-ignore
    expect(grinding(beside).length).toBeGreaterThan(100);
  });

  it('stays in the range of its instruments, and lets nobody jump out', () => {
    for (const { hour } of pieces) {
      for (const n of hour) {
        if (!isRecorded(n.instrument)) throw new Error(`${n.instrument} is not a recorded one`);
        const { low, high } = RECORDED_RANGE[n.instrument];
        expect(n.midi).toBeGreaterThanOrEqual(low);
        expect(n.midi).toBeLessThanOrEqual(high);
        expect(n.velocity).toBeGreaterThan(0.02);
        expect(n.velocity).toBeLessThan(0.65);
        expect(n.duration).toBeGreaterThan(n.release);
      }
      // Only the last chord of a song rings alone for a few seconds.
      hour.slice(1).forEach((n, i) => expect(n.time - (hour[i] as Note).time).toBeLessThan(7));
    }
  });

  it('ends every song before the next one begins', () => {
    for (const piece of pieces)
      for (const song of wholeSongs(piece))
        for (const n of notesOf(piece, song))
          expect(n.time + n.duration).toBeLessThanOrEqual(song.end + 0.4);
  });
});
