import { describe, expect, it, vi } from 'vitest';
import { seededRandom } from '../../core/random';
import {
  CAFE_IDEAS,
  cafeComposer,
  cafeFigures,
  cafeRhythm,
  cafeTaste,
  CHORD_FLOOR,
  fits,
  GROOVES,
  LATE,
  swung,
  type CafeMusic,
  type CafeSong,
} from './cafe';
import {
  CAFE_BAR as BAR,
  CAFE_BEATS,
  CAFE_PROGRESSIONS,
  cafeEnding,
  cafeHarmony,
} from './cafeProgressions';
import type { DrumBar } from './drums';
import type { Note } from './note';
import { isRecorded, RECORDED_RANGE } from './recorded';
import { faults, standsOn, writeTheme, type Sung } from './theme';

// Whole hours of music are looked through, which takes longer on a busy computer.
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

const HOUR = 3600;
const pieces = [1, 2, 3, 4, 5, 6].map((seed) => {
  const music = cafeComposer(seed);
  return { seed, music, hour: music.notes(0, HOUR), bars: music.bars(0, HOUR) };
});
type Piece = (typeof pieces)[number];
const first = pieces[0] as Piece;

function songsOf(music: CafeMusic, until = HOUR): CafeSong[] {
  const found: CafeSong[] = [];
  for (let time = 0; time < until;) {
    const song = music.songAt(time);
    found.push(song);
    time = song.end;
  }
  return found;
}
const wholeSongs = (piece: Piece) => songsOf(piece.music).filter((s) => s.end <= HOUR);
const kitOf = (bar: DrumBar) => bar.hits.filter((h) => h.drum !== 'tick');
const chordsOf = (notes: readonly Note[]) => {
  const chords = new Map<number, Note[]>();
  for (const n of notes)
    if (n.strike !== undefined) chords.set(n.strike, [...(chords.get(n.strike) ?? []), n]);
  return [...chords.values()];
};

/**
 * Where a theme is really heard, found in the notes alone. At the start of every bar of the song it
 * is laid over the music: each of its longer notes must be the loudest that begins there above the
 * bass.
 */
function heardAt(theme: readonly Sung[], up: number, song: CafeSong, hour: readonly Note[]) {
  const at = swung(song);
  const upper = hour.filter((n) => n.instrument !== 'contrabass' && n.time >= song.start - 0.1 && n.time < song.end); // prettier-ignore
  const long = theme.filter((n) => n.beats >= 1);
  const beats = song.parts.length * CAFE_BEATS;
  const found: number[] = [];
  for (let from = 0; from + CAFE_BEATS <= beats; from += BAR) {
    const fits = long.every((n) => {
      const when = song.start + at(from + n.beat);
      const near = upper.filter((m) => Math.abs(m.time - when) < 0.1);
      const loudest = near.reduce<Note | undefined>((a, b) => (a && a.velocity >= b.velocity ? a : b), undefined); // prettier-ignore
      return loudest?.midi === n.midi + up;
    });
    if (fits) found.push(from);
  }
  return found;
}

describe('the progressions of the café', () => {
  it('are at least 16 loops of four bars for the themes, for both modes and moods', () => {
    const themes = CAFE_PROGRESSIONS.filter((p) => p.kind === 'theme');
    expect(themes.length).toBeGreaterThanOrEqual(16);
    expect(new Set(CAFE_PROGRESSIONS.map((p) => p.bars)).size).toBe(CAFE_PROGRESSIONS.length);
    for (const p of CAFE_PROGRESSIONS) expect(p.bars.split(' | ')).toHaveLength(4);
    for (const kind of ['theme', 'bridge'])
      for (const mode of ['major', 'minor'])
        for (const mood of ['morning', 'evening'] as const)
          expect(CAFE_PROGRESSIONS.filter((p) => p.kind === kind && p.mode === mode && p.moods.includes(mood)).length, `${kind} ${mode} ${mood}`).toBeGreaterThanOrEqual(2); // prettier-ignore
  });

  it('fill eight bars with chords that have seven notes to walk on', () => {
    const all = CAFE_PROGRESSIONS.flatMap((p) => [cafeHarmony(p), cafeEnding(p)]);
    for (const harmony of all) {
      expect(harmony[0]?.beat).toBe(0);
      harmony.forEach((chord, i) => {
        expect(chord.end).toBe(harmony[i + 1]?.beat ?? CAFE_BEATS);
        expect(new Set(chord.scale).size, chord.name).toBe(7);
        for (const tone of chord.tones) expect(chord.scale, chord.name).toContain(tone);
      });
    }
  });

  it('let a tune be found over every one of them, in every rhythm that fits a groove', () => {
    for (const progression of CAFE_PROGRESSIONS) {
      const harmony = cafeHarmony(progression);
      CAFE_IDEAS.forEach((own, idea) => {
        const groove = GROOVES.find((g) => fits(own, g));
        if (!groove) throw new Error(`No groove for rhythm ${idea}`);
        const wish = { harmony, mode: progression.mode, ending: 'soft' as const, loops: true, bar: BAR, low: 64, high: 80 }; // prettier-ignore
        const tune = writeTheme(seededRandom(idea + 1), {
          ...wish,
          tries: 60,
          rhythm: (r) => cafeRhythm(r, idea, groove),
          taste: (t) => cafeTaste(t, harmony),
        });
        expect(faults(tune, wish), `${progression.bars}, rhythm ${idea}`).toEqual([]);
        // It is short, and it is silent for most of a bar in each half.
        expect(tune.length).toBeLessThanOrEqual(18);
        for (const half of [0, CAFE_BEATS / 2]) {
          const last = tune.findLast((n) => n.beat < half + CAFE_BEATS / 2) as Sung;
          expect(half + CAFE_BEATS / 2 - last.beat - last.beats).toBeGreaterThanOrEqual(3);
        }
      });
    }
  });
});

describe('the lo-fi café', () => {
  it('gives the same music for the same seed, however the time is cut up', () => {
    const { seed, hour, bars, music } = first;
    const again = cafeComposer(seed);
    expect(again.notes(0, HOUR)).toEqual(hour);
    expect(again.bars(0, HOUR)).toEqual(bars);
    expect(cafeComposer(seed + 1).notes(0, HOUR)).not.toEqual(hour);
    const play = cafeComposer(seed);
    const notes: Note[] = [];
    const drums: DrumBar[] = [];
    for (let at = 0; at < 1500; at += 0.73) {
      drums.push(...play.bars(at, Math.min(1500, at + 0.73)));
      notes.push(...play.notes(at, Math.min(1500, at + 0.73)));
    }
    expect(notes).toEqual(hour.filter((n) => n.time < 1500));
    expect(drums).toEqual(bars.filter((b) => b.time < 1500));
    // Going on after an hour, and going back.
    expect(cafeComposer(seed).notes(HOUR - 60, HOUR)).toEqual(hour.filter((n) => n.time >= HOUR - 60)); // prettier-ignore
    expect(music.notes(20, 40)).toEqual(hour.filter((n) => n.time >= 20 && n.time < 40));
    expect(music.notes(40, 40)).toEqual([]);
  });

  it('plays songs of three to five minutes at 60 to 72 beats, each unlike the one before', () => {
    for (const { music } of pieces) {
      const songs = songsOf(music, 3 * HOUR);
      songs.forEach((song, i) => {
        expect(song.bpm).toBeGreaterThanOrEqual(60);
        expect(song.bpm).toBeLessThanOrEqual(72);
        expect(song.end - song.start).toBeGreaterThanOrEqual(180);
        expect(song.end - song.start).toBeLessThanOrEqual(300);
        expect(song.parts[0]).toBe('intro');
        expect(song.parts.at(-1)).toBe('outro');
        expect(song.parts).toContain('B');
        expect(song.parts).toContain('rest');
        const next = songs[i + 1];
        if (!next) return;
        expect(next.start).toBe(song.end);
        expect(Math.abs(next.bpm - song.bpm)).toBeGreaterThanOrEqual(3);
        expect(next.up).not.toBe(song.up);
        expect(next.reach).not.toBe(song.reach);
        expect(next.groove).not.toBe(song.groove);
        expect(next.idea).not.toBe(song.idea);
        expect(next.parts).not.toEqual(song.parts);
        expect(next.chords.theme).not.toBe(song.chords.theme);
      });
      expect(new Set(songs.map((s) => s.mood)).size).toBe(2);
      expect(new Set(songs.map((s) => s.mode)).size).toBe(2);
      expect(new Set(songs.map((s) => s.reach)).size).toBe(3);
    }
  });

  it('brings every theme back at least three times in its own song and in no other', () => {
    for (const piece of pieces) {
      const songs = wholeSongs(piece);
      songs.forEach((song, i) => {
        const where = `song ${i} of seed ${piece.seed}`;
        // In the rest the vibraphone plays its long notes.
        const planned = song.parts.flatMap((part, p) => (part === 'A' || part === 'rest' ? [p * CAFE_BEATS] : [])); // prettier-ignore
        expect(planned.length).toBeGreaterThanOrEqual(3);
        expect(heardAt(song.theme, song.up, song, piece.hour), where).toEqual(planned);
        // It is not heard in the other songs, even when it is moved to their keys.
        songs.forEach((other, o) => {
          if (o !== i) expect(heardAt(song.theme, other.up, other, piece.hour), where).toEqual([]);
        });
      });
    }
  });

  it('would notice a theme that does not return', () => {
    const [song] = wholeSongs(first) as [CafeSong];
    const planned = song.parts.filter((part) => part === 'A' || part === 'rest').length;
    // One long note of the last time is played a step too high.
    const at = swung(song);
    const last = song.parts.lastIndexOf('A') * CAFE_BEATS;
    const long = song.theme.find((n) => n.beats >= 1) as Sung;
    const when = song.start + at(last + long.beat);
    const wrong = first.hour.map((n) => n.midi === long.midi + song.up && Math.abs(n.time - when) < 0.1 ? { ...n, midi: n.midi + 2 } : n); // prettier-ignore
    expect(heardAt(song.theme, song.up, song, wrong)).toHaveLength(planned - 1);
  });

  it('lets no theme return in another song of the same day', () => {
    const heard = new Set<string>();
    const songs = songsOf(cafeComposer(3), 24 * HOUR);
    songs.forEach((song, i) => {
      for (const figure of new Set(cafeFigures(song.theme, song.mode))) {
        expect(heard.has(figure), `${i}: ${figure}`).toBe(false);
        heard.add(figure);
      }
    });
    expect(songs.length).toBeGreaterThan(300);
  });

  it('swings late and lies a little behind the beat', () => {
    for (const { music, bars } of pieces) {
      for (const song of songsOf(music)) {
        expect(song.swing).toBeGreaterThanOrEqual(0.57);
        expect(song.swing).toBeLessThanOrEqual(0.62);
        const at = swung(song);
        const beat = 60 / song.bpm;
        expect(at(3)).toBeCloseTo(3 * beat, 9);
        expect(at(2.5) - at(2)).toBeCloseTo(song.swing * beat, 9);
        const places = Array.from({ length: 16 }, (_, step) => at(step / 4));
        for (const bar of bars) {
          if (bar.time < song.start || bar.time >= song.end) continue;
          for (const { drum, offset } of kitOf(bar)) {
            const late = offset - Math.max(...places.filter((p) => p <= offset + 1e-9));
            const [least, most] = LATE[drum as keyof typeof LATE];
            expect(late).toBeGreaterThanOrEqual(least - 1e-6);
            expect(late).toBeLessThanOrEqual(most + 1e-6);
            expect(late).toBeLessThan(0.02);
          }
        }
      }
    }
  });

  /** Beats of a bar at which something begins, for the piano's chords, the bass and the kick. */
  const rhythmOf = (piece: Piece, song: CafeSong) => {
    const at = swung(song);
    const places = Array.from({ length: 8 }, (_, step) => at(step / 2));
    const length = at(BAR);
    const placeIn = (time: number, start: number) => {
      const near = places.findIndex((p) => Math.abs(time - start - p) < 0.025);
      expect(near, `${time - start} s into a bar`).toBeGreaterThanOrEqual(0);
      return near / 2;
    };
    const mine = piece.hour.filter((n) => n.time >= song.start - 0.001 && n.time < song.end);
    return Array.from({ length: song.parts.length * 8 }, (_, bar) => {
      const start = song.start + bar * length;
      const here = <T extends { time: number }>(all: T[]) => all.filter((n) => n.time >= start - 0.001 && n.time < start + length - 0.001); // prettier-ignore
      const once = (times: number[]) => [...new Set(times.map((time) => placeIn(time, start)))].sort((a, b) => a - b); // prettier-ignore
      const chords = here(mine.filter((n) => n.strike !== undefined));
      const last = bar >= song.parts.length * 8 - 2;
      return {
        bar,
        last,
        part: song.parts[Math.floor(bar / 8)],
        hand: last ? [] : once(chords.map((n) => n.time)),
        keys: chords.map((n) => n.midi).sort((a, b) => a - b),
        bass: once(here(mine.filter((n) => n.instrument === 'contrabass')).map((n) => n.time)),
        kick: once(here(piece.bars).flatMap((b) => b.hits.filter((h) => h.drum === 'thump').map((h) => b.time + h.offset))), // prettier-ignore
      };
    });
  };

  it('goes round: rhythm, chords and bass of a song come back until it ends', () => {
    for (const piece of pieces)
      for (const song of wholeSongs(piece)) {
        const bars = rhythmOf(piece, song);
        for (const now of bars) {
          if (now.last) continue;
          // One rhythm of two bars for the hand, from the first bar to the last.
          expect(now.hand).toEqual(bars[now.bar % 2]?.hand);
          // The same keys whenever the loop comes round, in the theme and in the contrast. Only a
          // key that the tune holds at that moment is left out, because it is the same piano.
          const rounds = bars.filter((b) => (b.part === 'B') === (now.part === 'B') && b.bar % 4 === now.bar % 4 && !b.last); // prettier-ignore
          const all = new Set(rounds.flatMap((b) => b.keys));
          expect(all.size).toBeLessThanOrEqual(4);
          const sung = (now.part === 'B' ? [] : song.theme).map((n) => n.midi + song.up);
          for (const key of all)
            if (now.part !== 'B' && !now.keys.includes(key)) expect(sung).toContain(key);
          if (now.kick.length) {
            const full = bars.find((b) => b.kick.length && b.bar % 2 === now.bar % 2);
            expect(now.kick).toEqual(full?.kick);
            expect(now.bass).toEqual(full?.bass);
          }
        }
      }
  });

  it('plays together: the hand never strikes without the bass, nor the bass without the kick', () => {
    for (const { hand, bass, kick } of GROOVES)
      for (const bar of [0, 1] as const) {
        for (const on of hand[bar]) expect(bass[bar]).toContain(on);
        for (const on of bass[bar]) expect(kick[bar]).toContain(on);
      }
    for (const piece of pieces) {
      const drums = piece.bars.flatMap((b) => b.hits.filter((h) => h.drum === 'thump').map((h) => b.time + h.offset)); // prettier-ignore
      const strings = piece.hour.filter((n) => n.instrument === 'contrabass').map((n) => n.time);
      const hands = chordsOf(piece.hour).map((chord) => Math.min(...chord.map((n) => n.time)));
      const near = (times: number[], time: number) =>
        times.reduce((least, t) => Math.min(least, Math.abs(t - time)), Infinity);
      // Where they meet, nobody hears two of them: people notice from about 20 ms on.
      for (const kick of drums) {
        const [bass, hand] = [near(strings, kick), near(hands, kick)];
        if (bass < 0.1) expect(bass).toBeLessThan(0.012);
        if (hand < 0.1) expect(hand).toBeLessThan(0.012);
      }
    }
  });

  it('lets the long notes of the tune fall on a beat or on the kick', () => {
    for (const { music } of pieces)
      for (const song of songsOf(music))
        for (const n of song.theme) {
          if (n.beats < 1 || n.beat % 1 === 0) continue;
          const bar = (Math.floor(n.beat / BAR) % 2) as 0 | 1;
          expect(song.groove.kick[bar]).toContain(n.beat % BAR);
        }
  });

  it('keeps the strokes of the kit, but never plays two bars quite alike', () => {
    for (const { bars, music } of pieces) {
      let played = 0;
      bars.forEach((bar, i) => {
        const now = kitOf(bar);
        if (!now.length) return;
        played++;
        expect(now).not.toEqual(kitOf(bars[i - 1] ?? { time: 0, hits: [] }));
        const beat = 60 / music.songAt(bar.time).bpm;
        const backs = now.filter((h) => h.drum === 'snap' || h.drum === 'rim');
        expect(backs.map((h) => Math.round(h.offset / beat))).toEqual([1, 3]);
      });
      // Now and then a stretch without drums.
      expect(played).toBeLessThan(0.85 * bars.length);
      expect(played).toBeGreaterThan(0.6 * bars.length);
    }
  });

  it('never lets the drums jump out', () => {
    for (const { bars } of pieces)
      for (const drum of ['thump', 'snap', 'rim', 'closed', 'open', 'tick']) {
        const loud = bars.flatMap((b) => b.hits.filter((h) => h.drum === drum).map((h) => h.velocity)); // prettier-ignore
        const middle = loud.sort((a, b) => a - b)[Math.floor(loud.length / 2)] as number;
        // Nothing is more than 9 dB above what this stroke usually is.
        expect((loud.at(-1) as number) / middle, drum).toBeLessThan(drum === 'tick' ? 7 : 2.8);
      }
  });

  it('lets the players join one after the other', () => {
    for (const piece of pieces)
      for (const song of wholeSongs(piece)) {
        const [early, late, first] = [[0, 0.5], [0.5, 1], [1, 2]].map(([from, to]) => {
          const part = (song.end - song.start) / song.parts.length;
          const within = ({ time }: { time: number }) => time > song.start + (from as number) * part - 0.01 && time < song.start + (to as number) * part - 0.01; // prettier-ignore
          const kit = piece.bars.filter(within).flatMap(kitOf).length > 0;
          return [...new Set(piece.hour.filter(within).map((n) => n.instrument)), ...(kit ? ['kit'] : [])].sort(); // prettier-ignore
        });
        expect(early).toEqual(['felt']);
        expect(late).toEqual(['contrabass', 'felt']);
        expect(first).toEqual(['contrabass', 'felt', 'kit']);
      }
  }); // prettier-ignore

  it('lets bass and kick meet on the one', () => {
    for (const { hour, bars } of pieces) {
      const bass = hour.filter((n) => n.instrument === 'contrabass').map((n) => n.time);
      for (const bar of bars) {
        const kick = kitOf(bar).find((h) => h.drum === 'thump');
        // Only the hinted bars of an intro may go without.
        if (!kick) continue;
        const near = bass.some((t) => Math.abs(t - bar.time - kick.offset) < 0.03);
        expect(near, `bar at ${bar.time}`).toBe(true);
      }
    }
  });

  it('lets no chord rub against the tune on a strong beat', () => {
    for (const piece of pieces) {
      let strong = 0;
      let rubbed = 0;
      for (const song of wholeSongs(piece)) {
        const at = swung(song);
        const mine = piece.hour.filter((n) => n.time >= song.start && n.time < song.end);
        const chords = mine.filter((n) => n.strike !== undefined);
        song.parts.forEach((part, p) => {
          if (part !== 'A') return;
          for (const n of song.theme) {
            if (n.beats < 1 || standsOn(n, BAR) % 2 !== 0) continue;
            const from = song.start + at(p * CAFE_BEATS + standsOn(n, BAR)) + 0.05;
            const midi = n.midi + song.up;
            const under = chords.filter((c) => c.time < from + 0.05 && c.time + c.duration - c.release > from); // prettier-ignore
            strong++;
            if (under.some((c) => midi > c.midi && (midi - c.midi) % 12 === 1)) rubbed++;
          }
        });
      }
      expect(strong).toBeGreaterThan(200);
      expect(rubbed / strong).toBeLessThan(0.01);
    }
  });

  it('lays the chords into the middle, never close together in the deep', () => {
    for (const { hour } of pieces) {
      const bass = hour.filter((n) => n.instrument === 'contrabass');
      for (const chord of chordsOf(hour)) {
        const keys = chord.map((n) => n.midi).sort((a, b) => a - b);
        expect(keys[0]).toBeGreaterThanOrEqual(CHORD_FLOOR);
        keys.forEach((key, i) => {
          const next = keys[i + 1];
          if (next === undefined) return;
          expect(next - key).toBeGreaterThanOrEqual(key < 53 ? 5 : key < 57 ? 3 : 1);
        });
      }
      for (const n of bass) expect(n.midi).toBeLessThanOrEqual(50);
    }
  });

  it('moves the chords by small steps, also where the loop begins again', () => {
    for (const piece of pieces) {
      const moves: number[] = [];
      for (const song of wholeSongs(piece)) {
        const keys = rhythmOf(piece, song).slice(0, 9).map((b) => [...new Set(b.keys)]); // prettier-ignore
        keys.slice(1).forEach((chord, i) => {
          const before = keys[i] as number[];
          for (const key of chord) moves.push(Math.min(...before.map((b) => Math.abs(b - key))));
        });
      }
      const mean = moves.reduce((sum, m) => sum + m, 0) / moves.length;
      expect(mean).toBeLessThan(1.8);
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
        expect(note.velocity).toBeLessThan(0.75);
        expect(note.touch).toBeGreaterThan(0);
        // Firmer strokes of the piano are too bright for this music.
        expect(note.touch).toBeLessThanOrEqual(0.6);
        expect(['felt', 'vibraphone', 'contrabass']).toContain(note.instrument);
        expect(note.release).toBeLessThan(note.duration);
        expect(note.duration).toBeLessThan(9);
      }
  });

  it('needs few sounds at once', () => {
    for (const { hour, bars } of pieces) {
      const spans = new Map<unknown, [number, number]>();
      for (const n of hour) {
        const [from, to] = spans.get(n.strike ?? n) ?? [n.time, 0];
        spans.set(n.strike ?? n, [Math.min(from, n.time), Math.max(to, n.time + n.duration)]);
      }
      // A bar of drums is one sound that rings a second into the next.
      for (const bar of bars) spans.set(bar, [bar.time, bar.time + 4.5]);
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
