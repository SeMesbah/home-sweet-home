/**
 * "Lo-fi café": slow, calm songs that go round. Four chords come back again and again, and the piano
 * behind felt, the double bass and the kick share one rhythm for the whole song. Over it lies a short
 * tune with long pauses. What changes is who plays: every eight bars someone joins or leaves.
 *
 * It was built this way after the user said that an earlier one sounded like random beats: there,
 * the rhythm of the piano came back in one bar of thirty only. docs/sound-research.md says more.
 */
import { seededRandom } from '../../core/random';
import {
  CAFE_BAR as BAR,
  CAFE_BARS as BARS,
  CAFE_BEATS as SECTION,
  CAFE_LOOP as LOOP,
  CAFE_PROGRESSIONS,
  cafeEnding,
  cafeHarmony,
  type CafeKind,
  type CafeMood,
  type CafeProgression,
} from './cafeProgressions';
import { TAKES, type Cafe, type DrumBar, type Hit } from './drums';
import { between, ladder, nearest, pick, type Random } from './harmony';
import type { Note, Recorded } from './note';
import type { Score } from './player';
import { chordAt, type Harmony, type Mode } from './progressions';
import { RECORDED_RANGE } from './recorded';
import { homeOf, placeOf, standsOn, writeTheme, type Slot, type Sung } from './theme';

/* --------------------------------------------------------------------------------- the grooves */

type Two<T> = readonly [T, T];
/**
 * Two bars that go round for a whole song, in beats. The hand with the chords never strikes alone:
 * the bass is always with it, and the bass is always with the kick.
 */
export interface Groove {
  hand: Two<readonly number[]>;
  bass: Two<readonly number[]>;
  kick: Two<readonly number[]>;
  /** On four a soft snare, or a stick on the rim. On two it is always the snare. */
  back: 'snap' | 'rim';
  /** The cymbal on every eighth, or only between the beats. */
  hats: 'eighths' | 'between';
}
// prettier-ignore
export const GROOVES: readonly Groove[] = [
  { hand: [[0], [0, 2.5]], bass: [[0, 2.5], [0, 2.5]], kick: [[0, 2.5], [0, 2.5]], back: 'snap', hats: 'eighths' },
  { hand: [[0, 1.5], [0, 1.5]], bass: [[0, 1.5], [0, 1.5]], kick: [[0, 1.5], [0, 1.5, 2.5]], back: 'snap', hats: 'between' },
  { hand: [[0, 2], [0, 2]], bass: [[0, 2], [0, 2]], kick: [[0, 2], [0, 2]], back: 'rim', hats: 'between' },
  { hand: [[0, 2.5], [0, 2.5]], bass: [[0, 2.5], [0, 2.5]], kick: [[0, 2.5], [0, 2.5]], back: 'rim', hats: 'eighths' },
  { hand: [[0], [0, 1.5]], bass: [[0, 2.5], [0, 1.5]], kick: [[0, 2.5], [0, 1.5]], back: 'snap', hats: 'eighths' },
  { hand: [[0], [0]], bass: [[0], [0, 2.5]], kick: [[0], [0, 2.5]], back: 'snap', hats: 'between' },
  { hand: [[0, 1.5], [0]], bass: [[0, 1.5], [0, 2.5]], kick: [[0, 1.5], [0, 2.5]], back: 'rim', hats: 'eighths' },
];

/* ------------------------------------------------------------------------- rhythm of the tunes */

type Cell = readonly number[];
/** One rhythmic idea of two bars, as lengths of notes in beats. Below zero is a rest. */
// prettier-ignore
export const CAFE_IDEAS: readonly Two<Cell>[] = [
  [[1.5, 0.5, 2], [3, -1]],
  [[2, 0.5, 1.5], [3, -1]],
  [[1, 1.5, 1.5], [2.5, -1.5]],
  [[1.5, 2.5], [3, -1]],
  [[1, 0.5, 2.5], [2, -2]],
  [[2, 1, 1], [3, -1]],
  [[-1, 1, 2], [3, -1]],
  [[-0.5, 0.5, 0.5, 2.5], [2.5, -1.5]],
  [[2.5, 1.5], [3, -1]],
  [[2, 2], [1, 2, -1]],
  [[1, 1, 2], [3, -1]],
  [[2.5, 0.5, 1], [3, -1]],
  [[3, 1], [1, 2, -1]],
  [[-1, 0.5, 0.5, 2], [3, -1]],
  [[2, 0.5, 0.5, 1], [3, -1]],
];
/** What follows it, two bars as well: a few words and then silence. */
const PAUSES: readonly Cell[] = [[1, 3, -4], [1.5, 0.5, 3, -3], [2, 3, -3], [-1, 1, 3, -3], [1, 1, 3, -3]]; // prettier-ignore

/** True if every longer note comes on a beat or together with the kick. */
export function fits(idea: Two<Cell>, { kick }: Pick<Groove, 'kick'>): boolean {
  return idea.every((cell, bar) => {
    let beat = 0;
    return cell.every((length) => {
      const on = beat;
      beat += Math.abs(length);
      return length < 1 || on % 1 === 0 || (kick[bar] as readonly number[]).includes(on);
    });
  });
}

/** The idea, a few words, the idea again, and a few other words. */
export function cafeRhythm(random: Random, idea: number, { kick }: Pick<Groove, 'kick'>): Slot[] {
  const own = CAFE_IDEAS[idea] as Two<Cell>;
  const pause = () =>
    pick(random, PAUSES.filter((cell) => !cell.includes(1.5) || kick[0].includes(1.5))); // prettier-ignore
  const lengths = [...own.flat(), ...pause(), ...own.flat(), ...pause()];
  let beat = 0;
  return lengths.flatMap((length) => {
    const slot = { beat, beats: length };
    beat += Math.abs(length);
    return length > 0 ? [slot] : [];
  });
}

/** More beginnings of well-known tunes, as steps of the scale: standards and evergreens. */
// prettier-ignore
const FAMOUS: readonly (readonly number[])[] = [
  [-2, 0, -1, 3, -2], [2, -1, -1, -3, -1, 1], [-2, 2, -1, -1, 1], [-2, -3, 1, 1], [1, 1, 1, 0, 1],
  [2, 2, -1, -1, -1], [-1, -1, -2, 1, 1], [4, -1, 1, -1, -1], [1, 1, -2, 2, 1], [-1, 1, -1, 1, -3],
  [2, -2, 2, -2, 4], [-2, -1, 1, 2, -1], [0, -1, -1, 0, -1], [3, -1, -2, 2, -1], [5, -1, -1, -1, 1],
  [1, 2, -1, -2, 1, 2], [-1, -1, -1, 4, -1], [1, -1, 1, 2, -2],
];
const CALM = [0, 2, 4, 7, 9];
const WHITE = [0, 2, 4, 5, 7, 9, 11];

/** What makes a mellow tune worse, beyond the rules that hold for every theme. */
export function cafeTaste(tune: readonly Sung[], harmony: readonly Harmony[]): number {
  let cost = 0;
  const places = tune.map((n) => placeOf(n.midi));
  const steps = places.slice(1).map((p, i) => p - (places[i] as number));
  const half = tune.findIndex((n) => n.beat >= SECTION / 2);
  for (const from of [0, half])
    if (FAMOUS.some((known) => known.every((step, i) => steps[from + i] === step))) return Infinity;
  // The five calm notes carry it, the other two give the colour.
  const calm = tune.reduce((sum, n) => sum + (CALM.includes(n.midi % 12) ? n.beats : 0), 0);
  const all = tune.reduce((sum, n) => sum + n.beats, 0);
  cost += 14 * Math.max(0, 0.68 - calm / all);
  // The last note rests: on the root, the third, the fifth or the ninth, never on a seventh.
  const last = tune.at(-1) as Sung;
  const chord = harmony.at(-1) as Harmony;
  const above = (last.midi - chord.root + 120) % 12;
  if ([10, 11, 1, 6].includes(above)) cost += 40;
  cost += ({ 3: -1, 4: -1, 7: -0.6, 2: -0.4 } as Record<number, number>)[above] ?? 0;
  // Neither half ends with a jump, or on its highest note: that would call for attention.
  const top = Math.max(...tune.map((n) => n.midi));
  for (const end of [half - 1, tune.length - 1]) {
    const [before, rests] = [tune[end - 1] as Sung, tune[end] as Sung];
    if (Math.abs(rests.midi - before.midi) > 5) cost += 5;
    if (rests.midi === top) cost += 3;
  }
  // The ache: a long note on the seventh or ninth of its chord. One or two, not all of them.
  const aching = tune.filter((n) => {
    const under = chordAt(harmony, standsOn(n, BAR));
    return n.beats >= 1.5 && [2, 10, 11].includes((n.midi - under.root + 120) % 12);
  }).length;
  cost += aching === 0 ? 2.5 : 1.2 * Math.max(0, aching - 4);
  // Circling round two or three notes.
  for (let i = 0; i + 6 <= tune.length; i++)
    if (new Set(tune.slice(i, i + 6).map((n) => n.midi)).size <= 3) cost += 4;
  if (new Set(tune.map((n) => n.midi)).size < 5) cost += 5;
  // Borrowed notes are a spice: few of them, and a long one is reached and left by a step.
  let borrowed = 0;
  tune.forEach((n, i) => {
    if (WHITE.includes(n.midi % 12)) return;
    borrowed += n.beats;
    const near = [tune[i - 1], tune[i + 1]].filter((m) => m && Math.abs(m.midi - n.midi) <= 2);
    if (n.beats >= 1) cost += 0.8 + 4 * (2 - near.length);
  });
  cost += 1.5 * Math.max(0, borrowed - 2);
  return cost;
}

/** What makes a theme known again: its first two bars, each half, and the line of its strong beats. */
export function cafeFigures(theme: readonly Sung[], mode: Mode): string[] {
  const degree = (n: Sung) => (n.midi - homeOf(mode) + 120) % 12;
  const from = (start: number, end: number) =>
    theme.filter((n) => n.beat >= start && n.beat < end).map((n) => `${degree(n)}/${n.beats}`).join(' '); // prettier-ignore
  const line = theme.filter((n) => standsOn(n, BAR) % 2 === 0).map(degree);
  return [from(0, 2 * BAR), from(0, SECTION / 2), from(SECTION / 2, SECTION), line.join('-')];
}

/* ---------------------------------------------------------------------------------- the songs */

/** Places in a bar are counted in sixteenth notes. */
const STEPS = 16;
/** How much of the kit plays: kick, back beat and hats, from 0 to 1. */
const KIT = {
  none: { kick: 0, back: 0, hats: 0 },
  light: { kick: 0.85, back: 0.75, hats: 0.7 },
  full: { kick: 1, back: 1, hats: 1 },
};
type Kit = keyof typeof KIT;

type Part = 'intro' | 'A' | 'B' | 'rest' | 'outro';
const LETTERS: Record<string, Part> = { A: 'A', B: 'B', r: 'rest' };
/** A is the theme, B the contrast, r a stretch without drums. */
const FORMS = [
  'AABArBA',
  'ABArABA',
  'AABrABA',
  'AABBrAA',
  'ABrAABA',
  'AABAArA',
  'AABrAA',
  'ABAArA',
];
const partsOf = (form: string): Part[] => ['intro', ...[...form].map((l) => LETTERS[l] as Part), 'outro']; // prettier-ignore

/** The felt piano plays the chords and sings, a vibraphone takes over in the contrast and answers. */
const PIANO = 'felt';
const VIBES = 'vibraphone';
type Singer = typeof PIANO | typeof VIBES;
/** Where the piano may sing. Each song has its own place, so that they do not all sound alike. */
const REACHES = [[66, 82], [63, 79], [65, 81]] as const; // prettier-ignore
const VIBES_REACH = [63, 79] as const;

export interface CafeSong {
  index: number;
  start: number;
  end: number;
  bpm: number;
  mood: CafeMood;
  mode: Mode;
  /** Half tones from the white keys to the key of the song. */
  up: number;
  /** Where the note between two beats falls, and the one between two eighths: 0.5 would be even. */
  swing: number;
  lilt: number;
  parts: readonly Part[];
  /** The lowest and the highest note of the theme. */
  reach: (typeof REACHES)[number];
  groove: Groove;
  idea: number;
  chords: Record<CafeKind, CafeProgression>;
  /** The theme on the white keys. */
  theme: readonly Sung[];
}

/** How many tunes are tried for each one that is kept. */
const TRIES = 400;
/** How long a theme stays away after its song. */
const DAY = 24 * 3600;
const barsOf = (song: Pick<CafeSong, 'parts'>) => song.parts.length * BARS;

/** Tells the songs one after the other. What a song shares with those before it is decided here. */
function songbook(seed: number) {
  const songs: CafeSong[] = [];
  const known = new Map<string, number>();
  const recent: CafeProgression[] = [];

  function next(): CafeSong {
    const index = songs.length;
    const random = seededRandom(seed * 86_243 + index * 6151 + 5);
    const last = songs.at(-1);
    const start = last?.end ?? 0;
    const fresh = <T>(all: readonly T[], used: (song: CafeSong) => T, away: number) => {
      const lately = songs.slice(-away).map(used);
      return pick(random, all.filter((v) => !lately.includes(v))); // prettier-ignore
    };
    const mood: CafeMood = random() < (last?.mood === 'morning' ? 0.3 : 0.65) ? 'morning' : 'evening'; // prettier-ignore
    const mode: Mode = random() < (mood === 'morning' ? 0.25 : last?.mode === 'minor' ? 0.35 : 0.65) ? 'minor' : 'major'; // prettier-ignore
    const speeds = (mood === 'morning' ? [66, 67, 68, 69, 70, 71, 72] : [60, 61, 62, 63, 64, 65, 66]).filter((b) => Math.abs(b - (last?.bpm ?? 0)) >= 3); // prettier-ignore
    const bpm = pick(random, speeds);
    const reach = fresh(REACHES, (s) => s.reach, 1);
    const up = fresh([-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6], (s) => s.up, 4);
    const choose = (kind: CafeKind) => {
      const all = CAFE_PROGRESSIONS.filter((p) => p.kind === kind && p.mode === mode && p.moods.includes(mood)); // prettier-ignore
      const rested = all.filter((p) => !recent.slice(-10).includes(p));
      const least = all.reduce((a, b) => (recent.lastIndexOf(b) < recent.lastIndexOf(a) ? b : a));
      const chosen = rested.length ? pick(random, rested) : least;
      recent.push(chosen);
      return chosen;
    };
    const chords = { theme: choose('theme'), bridge: choose('bridge') };
    const groove = fresh(GROOVES, (s) => s.groove, 3);
    const lately = songs.slice(-3).map((s) => s.idea);
    const idea = pick(random, CAFE_IDEAS.flatMap((i, n) => (fits(i, groove) && !lately.includes(n) ? [n] : []))); // prettier-ignore
    const harmony = cafeHarmony(chords.theme);
    const [low, high] = reach;
    const heard = (tune: readonly Sung[]) =>
      cafeFigures(tune, mode).some((f) => start - (known.get(f) ?? -Infinity) < 1.1 * DAY);
    // Each song wishes for another first note and another place for its highest one, or the best
    // tunes of all songs would grow alike.
    const opens = pick(random, (harmony[0] as Harmony).tones);
    const summit = pick(random, [2, 6, 6]);
    const theme = writeTheme(random, {
      harmony,
      mode,
      ending: 'soft',
      loops: true,
      bar: BAR,
      tries: TRIES,
      rhythm: (r) => cafeRhythm(r, idea, groove),
      taste: (tune) => {
        const top = tune.reduce((a, b) => (b.midi > a.midi ? b : a));
        const apart = Math.abs(Math.floor(top.beat / BAR) - summit);
        return cafeTaste(tune, harmony) + ((tune[0] as Sung).midi % 12 === opens ? 0 : 3) + apart;
      },
      low: low - up,
      high: high - up,
      known: heard,
    });
    for (const figure of cafeFigures(theme, mode)) known.set(figure, start);
    const form = fresh(FORMS, (s) => FORMS.find((f) => partsOf(f).join() === s.parts.join()) as string, 3); // prettier-ignore
    const parts = partsOf(form);
    return {
      index,
      start,
      end: start + (parts.length * SECTION * 60) / bpm,
      bpm,
      mood,
      mode,
      up,
      swing: between(random, 0.58, 0.62),
      lilt: between(random, 0.54, 0.6),
      parts,
      reach,
      groove,
      idea,
      chords,
      theme,
    };
  }
  return (time: number): CafeSong => {
    let last = songs.at(-1);
    while (!last || last.end <= time) songs.push((last = next()));
    return songs.findLast((s) => s.start <= time) as CafeSong;
  };
}

/* -------------------------------------------------------------------------- writing the parts */

type Role = 'tune' | 'double' | 'reply' | 'chords' | 'bass';

/** A written note. Beats are counted from the start of the song, pitches are where they sound. */
interface Written {
  role: Role;
  instrument: Recorded;
  beat: number;
  end: number;
  midi: number;
  level: number;
  beats: number;
  leans?: boolean;
  /** Its place in a chord, and seconds from one finger to the next. */
  nth?: number;
  roll?: number;
  strike?: number;
}

/** True if two notes grind: a half tone apart, or an octave or two more with the higher one above. */
const rubs = (a: number, b: number) => a !== b && Math.abs(a - b) % 12 === 1;
const inRange = (instrument: Recorded, midi: number) =>
  midi >= RECORDED_RANGE[instrument].low && midi <= RECORDED_RANGE[instrument].high;

/** The lowest finger of the chords: below this, notes close together turn to mud. */
export const CHORD_FLOOR = 50;
const CHORD_TOP = 69;

/** Every way to lay a chord into the middle without its root, with what each costs by itself. */
function voicings(chord: Harmony, up: number): readonly (readonly [readonly number[], number])[] {
  const classes = (pcs: readonly number[]) => pcs.map((pc) => (pc + up + 12) % 12);
  const [tones, face] = [classes(chord.tones), classes(chord.face)];
  const root = (chord.root + up + 12) % 12;
  const keys = ladder(tones, CHORD_FLOOR, CHORD_TOP);
  const found: (readonly [number[], number])[] = [];
  const grow = (hand: number[], from: number) => {
    if (hand.length >= 3) {
      const held = hand.map((m) => m % 12);
      let cost = 9 * face.filter((pc) => !held.includes(pc)).length;
      cost += held.includes(root) ? 1.6 : 0;
      cost += hand.length === 3 ? 2.2 : 0;
      const middle = hand.reduce((sum, m) => sum + m, 0) / hand.length;
      cost += 0.09 * (middle - 59.5) ** 2;
      hand.forEach((m, i) => {
        const gap = m - (hand[i - 1] ?? m - 4);
        if (gap === 1) cost += 1.5;
        if (gap > 7) cost += 2;
      });
      found.push([hand, cost]);
    }
    if (hand.length === 4) return;
    for (let k = from; k < keys.length; k++) {
      const key = keys[k] as number;
      const below = hand.at(-1);
      if (below !== undefined) {
        const gap = key - below;
        if (gap < (below < 53 ? 5 : below < 57 ? 3 : 1)) continue;
        if (key - (hand[0] as number) > 17 || hand.some((m) => (m - key) % 12 === 0)) continue;
        // A half tone over the octave bites, wherever it lies.
        if (hand.some((m) => key - m === 13)) continue;
      }
      grow([...hand, key], k + 1);
    }
  };
  grow([], 0);
  return found.sort((a, b) => a[1] - b[1]).slice(0, 60);
}

/** The voicing that moves least from the one before and stays clear of the tune. */
function voiced(
  ways: ReturnType<typeof voicings>,
  tune: readonly Pick<Written, 'midi' | 'beats'>[],
  before: readonly number[] | undefined,
): readonly number[] {
  const long = tune.filter((n) => n.beats >= 1).map((n) => n.midi);
  const lowest = Math.min(...tune.map((n) => n.midi), 80);
  let best: readonly number[] = [];
  let least = Infinity;
  for (const [hand, own] of ways) {
    let cost = own;
    if ((hand.at(-1) as number) > lowest - 2) cost += 4 + (hand.at(-1) as number) - lowest;
    for (const m of long) for (const h of hand) if (rubs(m, h)) cost += (m - h) % 12 === 1 ? 25 : 5;
    if (before)
      cost += 0.55 * hand.reduce((sum, m) => sum + Math.min(...before.map((b) => Math.abs(b - m))), 0); // prettier-ignore
    if (cost < least) [best, least] = [hand, cost];
  }
  return best;
}

/** How loud the parts are beside each other, in decibels, each time they come. */
const LEVELS: Record<Part, readonly number[]> = {
  intro: [0.8],
  A: [-0.4, 0, 0, 0.3, 0.3],
  B: [0, 0.2],
  rest: [0.4],
  outro: [0.2],
};
/** The kit for each time a part comes. */
const KITS: Record<Part, readonly Kit[]> = {
  intro: ['none'],
  A: ['light', 'full', 'full', 'full', 'full'],
  B: ['full', 'light'],
  rest: ['none'],
  outro: ['light'],
};

/** What piano and bass play in each of the four bars, the same each time round. */
interface Round {
  hand: readonly number[];
  bass: readonly number[];
}

interface Scored {
  written: Written[];
  /** For each bar what the drummer does. */
  drums: { kicks: readonly number[]; kit: Kit; last: boolean }[];
}

/** Writes a whole song. */
function write(song: CafeSong, random: Random): Scored {
  const { up, parts, chords, mode, reach, groove, theme } = song;
  const written: Written[] = [];
  const drums: Scored['drums'] = [];
  const harmonies = { A: cafeHarmony(chords.theme), B: cafeHarmony(chords.bridge) };
  const ending = cafeEnding(chords.theme);
  const peak = Math.max(...theme.map((n) => n.midi));
  const ideas = CAFE_IDEAS.flatMap((idea, i) => (fits(idea, groove) && i !== song.idea ? [i] : []));
  const other = pick(random, ideas);
  const bridge = writeTheme(random, {
    harmony: harmonies.B,
    mode,
    ending: 'soft',
    loops: true,
    bar: BAR,
    tries: TRIES / 2,
    rhythm: (r) => cafeRhythm(r, other, groove),
    taste: (tune) => cafeTaste(tune, harmonies.B) + (Math.max(...tune.map((n) => n.midi)) > peak ? 0 : 2), // prettier-ignore
    low: VIBES_REACH[0] - up,
    high: Math.min(VIBES_REACH[1], reach[1]) - up,
  });

  const { low } = RECORDED_RANGE.contrabass;
  const rootOf = (chord: Harmony, near: number) =>
    nearest(ladder([(chord.bass + up + 12) % 12], low, 48), near);
  /** Settles the four bars once for the whole song: every hand, every string. */
  const settle = (harmony: readonly Harmony[], tune: readonly Sung[]): Round[] => {
    const bars = Array.from({ length: LOOP }, (_, bar) => chordAt(harmony, bar * BAR));
    const over = (bar: number) =>
      tune
        .filter((n) => {
          const from = n.beat % (LOOP * BAR);
          return from < (bar + 1) * BAR && from + n.beats > bar * BAR;
        })
        .map((n) => ({ midi: n.midi + up, beats: n.beats }));
    let hand: readonly number[] | undefined;
    // The second time round, the first hand has grown out of the last one.
    for (let bar = 0; bar < LOOP; bar++) hand = voiced(voicings(bars[bar] as Harmony, up), over(bar), hand); // prettier-ignore
    let deep = 41;
    return bars.map((chord, bar) => {
      hand = voiced(voicings(chord, up), over(bar), hand);
      const root = (deep = rootOf(chord, 0.5 * deep + 20.5));
      const fifth = nearest(ladder([(root + 7) % 12], low, 50), root + 1);
      const free = chord.tones.includes((fifth - up + 12) % 12);
      // The second note of the bass is the root again, in every other bar the fifth.
      return { hand, bass: [root, free && bar % 2 ? fifth : root] };
    });
  };
  const rounds = { A: settle(harmonies.A, theme), B: settle(harmonies.B, bridge) };

  // The three notes with which the vibraphone answers. They are the same every time.
  const answer = (() => {
    const chord = chordAt(harmonies.A, (LOOP - 1) * BAR);
    const keys = ladder(
      chord.tones.map((pc) => (pc + up + 12) % 12),
      67,
      81,
    );
    const top = Math.min(keys.length - 1, 2 + Math.floor(random() * Math.max(1, keys.length - 2)));
    return (random() < 0.6 ? [top, top - 1, top - 2] : [top - 2, top - 1, top]).map((i) => keys[i] as number); // prettier-ignore
  })();

  let strikes = song.index * 2048;
  const times: Partial<Record<Part, number>> = {};
  parts.forEach((part, p) => {
    const start = p * SECTION;
    const nth = (times[part] = (times[part] ?? 0) + 1) - 1;
    const level = LEVELS[part][nth % LEVELS[part].length] as number;
    const kit = KITS[part][nth % KITS[part].length] as Kit;
    const round = rounds[part === 'B' ? 'B' : 'A'];
    const final = part === 'outro' ? SECTION - 2 * BAR : Infinity;

    const add = (
      role: Role,
      instrument: Recorded,
      beat: number,
      end: number,
      midi: number,
      more: Partial<Written> = {},
    ) => {
      if (!inRange(instrument, midi)) return;
      written.push({ role, instrument, beat: start + beat, end: start + end, beats: end - beat, midi, level, ...more }); // prettier-ignore
    };

    /* The tune. In the rest the vibraphone remembers its long notes, the outro only how it began. */
    const voice: Singer = part === 'rest' || (part === 'B' && nth % 2 === 0) ? VIBES : PIANO;
    const sung = { intro: [], A: theme, B: bridge, rest: theme.filter((n) => n.beats >= 1), outro: theme.filter((n) => n.beat < LOOP * BAR) }[part]; // prettier-ignore
    sung.forEach((n, i) => {
      const next = sung[i + 1]?.beat ?? SECTION;
      const end = Math.min(next, n.beat + n.beats + 0.5);
      add('tune', voice, n.beat, end, n.midi + up, { beats: n.beats, ...(n.leans ? { leans: true } : {}) }); // prettier-ignore
      // Later in the song the vibraphone lies softly over the long notes of the piano.
      if (part === 'A' && nth > 1 && n.beats >= 1.5)
        add('double', VIBES, n.beat, end, n.midi + up, { beats: n.beats });
    });
    // From the second time on, someone answers where the tune is silent.
    if (part === 'A' && nth > 0) {
      const from = (LOOP - 1) * BAR + 1.5;
      answer.forEach((midi, i) => add('reply', VIBES, from + i / 2, from + i / 2 + (i === 2 ? 1.5 : 0.7), midi)); // prettier-ignore
    }

    /* Piano, bass and kick, bar by bar: always the same two bars of rhythm. */
    for (let bar = 0; bar < BARS; bar++) {
      const from = bar * BAR;
      const ended = from >= final;
      const kicks = groove.kick[(bar % 2) as 0 | 1];
      drums.push({ kicks, kit: ended ? 'none' : kit, last: bar === BARS - 1 });
      if (ended) {
        if (from === final) close(ending.at(-1) as Harmony, from);
        continue;
      }
      const { hand, bass } = round[bar % LOOP] as Round;
      const strokes = groove.hand[(bar % 2) as 0 | 1];
      strokes.forEach((on, i) => {
        const strike = ++strikes;
        const end = from + (strokes[i + 1] ?? 3.9) - 0.1;
        // The second stroke is softer and leaves out the lowest finger.
        const voices = i ? hand.slice(1) : hand;
        voices.forEach((midi, f) => add('chords', PIANO, from + on, end, midi, { nth: f, roll: ROLL, strike, level: level - 2 * i })); // prettier-ignore
      });
      // The intro begins with the piano alone. After four bars the bass joins.
      if (part === 'intro' && bar < LOOP) continue;
      const strings = kit === 'none' ? [0] : groove.bass[(bar % 2) as 0 | 1];
      strings.forEach(
        (on, i) =>
        add('bass', 'contrabass', from + on, from + Math.min((strings[i + 1] ?? 3.8) - 0.1, on + 2.6), bass[i] as number, { level: level - 1.5 * i }), // prettier-ignore
      );
    }

    /** The last chord, rolled slowly from below. In its ringing the vibraphone says good night. */
    function close(chord: Harmony, from: number) {
      add('bass', 'contrabass', from, SECTION, rootOf(chord, 41));
      const voices = voiced(voicings(chord, up), [], rounds.A[1]?.hand);
      const third = (chord.tones[1] as number) + up;
      const top = nearest(ladder([(third + 12) % 12], 67, 79), 72);
      const strike = ++strikes;
      [...voices, top].forEach((midi, i) => add('chords', PIANO, from, SECTION, midi, { nth: i, roll: 0.07, strike, level: level + 1.5 })); // prettier-ignore
      const bells = ladder(chord.tones.slice(1).map((pc) => (pc + up + 12) % 12), 69, 84).filter((m) => m > top && !voices.some((v) => rubs(v, m))); // prettier-ignore
      const first = Math.floor(random() * Math.max(1, bells.length - 1));
      bells.slice(first, first + 2).reverse().forEach((midi, i) => add('reply', VIBES, from + 2.5 + 2 * i, SECTION, midi, { level: level + 1 })); // prettier-ignore
    }
  });
  return { written, drums };
}

/* ------------------------------------------------------------------------------------ playing */

/**
 * Decibels of each part beside the tune on the piano. The user chose this balance from three.
 * The chords lie close under the tune, because the warmth comes from them.
 */
const PLACE: Record<Role, number> = { tune: 0, double: -6, reply: -7, chords: -7.8, bass: -3.3 }; // prettier-ignore
/** The vibraphone does not fade as fast, so it needs less. */
const VIBES_SOFTER = -2;
const TUNE_VELOCITY = 0.36;
const RELEASE: Record<Role, number> = { tune: 0.5, double: 0.5, reply: 0.4, chords: 0.2, bass: 0.1 }; // prettier-ignore
const TOUCH: Record<Role, number> = { tune: 0.5, double: 0.3, reply: 0.3, chords: 0.25, bass: 0.45 }; // prettier-ignore
/** The singer stands a little to the right, the chords to the left. */
const PANS: Record<Role, number> = { tune: 0.12, double: 0.25, reply: 0.4, chords: -0.22, bass: 0 }; // prettier-ignore

const DRUM_LEVEL: Record<Cafe | 'tick', number> = {
  thump: 0.15,
  snap: 0.1,
  rim: 0.088,
  closed: 0.07,
  open: 0.048,
  tick: 0.118,
};
/**
 * Seconds that each player comes after the place in the bar. What belongs together sounds together:
 * people notice about two hundredths of a second between kick, bass and piano. Only the back beat
 * drags on purpose, and always by the same amount.
 */
export const LATE: Record<Cafe, Two<number>> = {
  thump: [0, 0.004],
  snap: [0.012, 0.018],
  rim: [0.012, 0.018],
  closed: [0.002, 0.008],
  open: [0.002, 0.008],
};
const LATE_ROLES: Record<Role, Two<number>> = {
  bass: [0, 0.005],
  chords: [0.001, 0.006],
  tune: [0.002, 0.012],
  double: [0.004, 0.014],
  reply: [0.002, 0.014],
};
/** Seconds from one finger of a chord to the next. */
const ROLL = 0.002;

/** Seconds from the start of a song to one of its beats, with the swing. */
export function swung({ bpm, swing, lilt }: Pick<CafeSong, 'bpm' | 'swing' | 'lilt'>) {
  const bend = (x: number, middle: number) => (x < 0.5 ? 2 * x * middle : middle + (2 * x - 1) * (1 - middle)); // prettier-ignore
  return (beat: number) => {
    const whole = Math.floor(beat + 1e-9);
    const eighths = 2 * Math.max(0, beat - whole);
    const eighth = Math.floor(eighths + 1e-9);
    const within = bend(Math.max(0, eighths - eighth), lilt);
    return ((whole + bend((eighth + within) / 2, swing)) * 60) / bpm;
  };
}

/** One bar of drums. The strokes stay the same, only the hand is never quite the same. */
function drumsOf(
  song: CafeSong,
  { kicks, kit, last }: Scored['drums'][number],
  bar: number,
  random: Random,
): DrumBar {
  const at = swung(song);
  const { kick, back, hats } = KIT[kit];
  const { groove } = song;
  const hits: Hit[] = [];
  const hit = (drum: Cafe, beat: number, velocity: number, pan: number) =>
    hits.push({
      drum,
      take: Math.floor(random() * TAKES),
      offset: at(beat) + between(random, ...LATE[drum]),
      velocity: DRUM_LEVEL[drum] * velocity,
      pan,
    });
  if (kick) for (const on of kicks) hit('thump', on, kick * (on ? between(random, 0.6, 0.7) : between(random, 0.92, 1)), 0); // prettier-ignore
  if (back) {
    hit('snap', 1, back * between(random, 0.9, 1), 0.06);
    hit(groove.back, 3, back * between(random, 0.9, 1), 0.06);
  }
  if (hats)
    for (let step = 0; step < STEPS; step += 2) {
      const and = step % 4 === 2;
      if (!and && groove.hats === 'between') continue;
      // The end of a section opens the cymbal once.
      if (last && step === STEPS - 2)
        hit('open', step / 4, hats * between(random, 0.7, 0.85), -0.2); // prettier-ignore
      else hit('closed', step / 4, hats * (and ? 0.95 : 0.65) * between(random, 0.85, 1.05), -0.2);
    }
  // Dust on the record. It keeps turning through the quiet stretches too.
  const wait = () => -Math.log(1 - random()) * 0.4;
  const length = (BAR * 60) / song.bpm;
  for (let time = wait(); time < length; time += wait())
    hits.push({
      drum: 'tick',
      take: Math.floor(random() * TAKES),
      offset: time,
      velocity: DRUM_LEVEL.tick * (0.15 + 0.85 * random() ** 3),
      pan: 1.2 * (random() - 0.5),
    });
  hits.sort((a, b) => a.offset - b.offset);
  return { time: song.start + (bar * BAR * 60) / song.bpm, hits };
}

/** Gives every written note its moment, loudness and touch, as a person would. */
function perform(song: CafeSong, written: Written[], random: Random): Note[] {
  const about = (most: number) => (random() + random() - 1) * most;
  const at = swung(song);
  const whole = barsOf(song) * BAR;
  // Tune and chords share the piano, so the hand leaves the key of the tune alone.
  const own = written.filter((n) => n.role === 'tune' && n.instrument === PIANO);
  const free = (n: Written) =>
    n.role !== 'chords' || !own.some((t) => t.midi === n.midi && t.beat < n.beat + 0.3 && t.end > n.beat); // prettier-ignore
  const played = written.filter(free);
  // The same string cannot sound twice, and only one bass string sounds at a time.
  const strings = new Map<string, Written>();
  played.sort((a, b) => a.beat - b.beat || a.midi - b.midi);
  for (const note of played) {
    const string = note.role === 'bass' ? 'bass' : `${note.instrument} ${note.midi}`;
    const before = strings.get(string);
    if (before) before.end = Math.min(before.end, note.beat);
    strings.set(string, note);
  }
  // All fingers of a chord come down together, as far as a hand can.
  const strikes = new Map<number, number>();
  const lateOf = (n: Written) => {
    if (n.strike === undefined) return between(random, ...LATE_ROLES[n.role]);
    const late = strikes.get(n.strike) ?? between(random, ...LATE_ROLES[n.role]);
    strikes.set(n.strike, late);
    return late + (n.nth ?? 0) * (n.roll ?? 0);
  };
  let sung: Written | undefined;
  return played
    .filter((n) => n.end - n.beat > 0.05)
    .map((n) => {
      // Four bars rise and ease.
      const along = (n.beat % (4 * BAR)) / (4 * BAR);
      let decibels = PLACE[n.role] + n.level + about(0.6) + 1.6 * (Math.sin(Math.PI * Math.min(1, along * 0.92 + 0.06)) - 0.65); // prettier-ignore
      if (n.role === 'tune') {
        const resolves = sung?.leans && n.beat - sung.beat <= 2;
        sung = n;
        decibels += 0.06 * (n.midi - 71) + (n.beat % 1 === 0 ? 0.2 : -0.1);
        // A long note on a string is played fuller, because it has to last.
        decibels += 1.3 * Math.log2(Math.max(0.5, n.beats));
        if (n.leans) decibels += 0.8;
        if (resolves) decibels -= 1.4;
      } else if (n.role === 'chords') decibels += 0.5 * ((n.nth ?? 1) - 1);
      const time = Math.max(song.start, song.start + at(n.beat) + lateOf(n));
      const last = n.end >= whole;
      const release = last ? 1.6 : RELEASE[n.role];
      const until = last ? song.end - release : song.start + at(n.end) + (n.role === 'tune' ? 0.3 : 0); // prettier-ignore
      const loud = decibels - PLACE[n.role];
      const least = n.role === 'tune' && n.midi >= 76 ? 0.4 : 0.05;
      return {
        time,
        midi: n.midi,
        instrument: n.instrument,
        velocity: Math.min(1, TUNE_VELOCITY * 10 ** ((decibels + (n.instrument === VIBES ? VIBES_SOFTER : 0)) / 20)), // prettier-ignore
        touch: Math.min(n.role === 'chords' ? 0.42 : 0.6, Math.max(least, TOUCH[n.role] + 0.05 * loud)), // prettier-ignore
        attack: 0.004,
        duration: Math.max(0.08, until - time) + release,
        release,
        pan: PANS[n.role],
        ...(n.strike === undefined ? {} : { strike: n.strike }),
      };
    })
    .sort((a, b) => a.time - b.time);
}

/* --------------------------------------------------------------------------------- all of it */

export interface CafeMusic extends Score {
  /** Drum bars that begin within the span. */
  bars: (from: number, to: number) => DrumBar[];
  songAt: (time: number) => CafeSong;
}

export function cafeComposer(seed: number): CafeMusic {
  const songOf = songbook(seed);
  /** Songs that were written lately. Any song can be written again, note for note. */
  const kept = new Map<number, { notes: Note[]; bars: DrumBar[] }>();
  const playedOf = (song: CafeSong) => {
    let played = kept.get(song.index);
    if (!played) {
      const random = seededRandom(seed * 51_787 + song.index * 7907 + 3);
      const { written, drums } = write(song, random);
      const notes = perform(song, written, random);
      played = { notes, bars: drums.map((bar, b) => drumsOf(song, bar, b, random)) };
      kept.set(song.index, played);
      if (kept.size > 4) kept.delete(kept.keys().next().value as number);
    }
    return played;
  };
  function within<T extends { time: number }>(
    from: number,
    to: number,
    of: (song: CafeSong) => T[],
  ) {
    const found: T[] = [];
    if (to <= from) return found;
    for (let time = Math.max(0, from); time < to;) {
      const song = songOf(time);
      for (const thing of of(song)) if (thing.time >= from && thing.time < to) found.push(thing);
      time = song.end;
    }
    return found;
  }
  return {
    notes: (from, to) => within(from, to, (song) => playedOf(song).notes),
    bars: (from, to) => within(from, to, (song) => playedOf(song).bars),
    songAt: (time) => songOf(Math.max(0, time)),
  };
}
