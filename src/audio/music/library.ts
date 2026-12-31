/**
 * "Magical library": a slow waltz of harp, chimes, strings and flute, without drums. Four chords go
 * round, one of them borrowed from minor or from a distant key, which gives the wonder. The harp
 * plays the same two bars of rhythm through a whole song, bass and strings move with it, and a short
 * tune with long pauses lies on top. A song has chapters: chimes, strings and piano each lead one,
 * the harp leads from one to the next, and at the end all of them play together.
 *
 * What makes music sound like wonder, and how sure that is, stands in docs/sound-research.md.
 */
import { seededRandom } from '../../core/random';
import { between, ladder, nearest, pick, type Random } from './harmony';
import type { Note, Recorded } from './note';
import type { Score } from './player';
import { BEATS as BAR, chordAt, harmonyOf, type Harmony, type Mode } from './progressions';
import { RECORDED_RANGE } from './recorded';
import { homeOf, placeOf, writeTheme, type Slot, type Sung } from './theme';

/* --------------------------------------------------------------------------------- the chords */

/** Bars of a loop, and of a section, which goes round it twice. */
export const LIBRARY_LOOP = 4;
const LOOP = LIBRARY_LOOP;
const BARS = 2 * LOOP;
const SECTION = BARS * BAR;

export interface LibraryLoop {
  mode: Mode;
  kind: 'theme' | 'bridge';
  /** One chord for each bar, on the white keys like in progressions.ts. */
  bars: string;
}
// prettier-ignore
const WRITTEN: readonly (readonly [Mode, LibraryLoop['kind'], string])[] = [
  // The fourth chord turns to minor on the way home.
  ['major', 'theme', 'Cadd9 | Em7 | Fmaj7 | Fm6'],
  ['major', 'theme', 'Cadd9 | Am7 | Fmaj9 | Fm6'],
  ['major', 'theme', 'Cadd9 | G/B | Fmaj9 | Fm6/Ab'],
  // A door into a distant key, a third away.
  ['major', 'theme', 'Cadd9 | Abmaj7 | Fmaj9 | Fm6'],
  ['major', 'theme', 'Cadd9 | Ebmaj7 | Fmaj9 | Cadd9/E'],
  // Floating over one deep note, with a raised fourth.
  ['major', 'theme', 'Cadd9 | D/C | Fm6/C | Cadd9'],
  ['major', 'theme', 'Cmaj7 | D/C | Fmaj7/C | Fm6/C'],
  // In minor the fourth chord turns to major.
  ['minor', 'theme', 'Amadd9 | D/F# | Fmaj7 | Cadd9/E'],
  ['minor', 'theme', 'Amadd9 | D/A | Fmaj9 | Em7'],
  ['minor', 'theme', 'Am7 | Fmaj9 | Cadd9 | D/F#'],
  // The contrasting parts begin away from home and lead back to it.
  ['major', 'bridge', 'Am9 | Em7 | Fmaj9 | G9sus'],
  ['major', 'bridge', 'Abmaj7 | Bb6 | Cadd9 | G9sus'],
  ['major', 'bridge', 'Fmaj9 | Em7 | Dm9 | G9sus'],
  ['major', 'bridge', 'Dm9 | Fm6 | Cadd9/E | G9sus'],
  ['minor', 'bridge', 'Fmaj9 | Cadd9/E | Dm9 | Em7'],
  ['minor', 'bridge', 'Cadd9 | G/B | Fmaj9 | Em7'],
  ['minor', 'bridge', 'Dm9 | G6 | Cmaj7 | Em7'],
];
export const LIBRARY_LOOPS: readonly LibraryLoop[] = WRITTEN.map(([mode, kind, bars]) => ({ mode, kind, bars })); // prettier-ignore

export const libraryHarmony = ({ bars }: Pick<LibraryLoop, 'bars'>): Harmony[] =>
  harmonyOf({ bars: `${bars} | ${bars}` }, BAR);
/** Once round the loop, a last look aside, and home for two bars. */
export const libraryEnding = ({ bars, mode }: Pick<LibraryLoop, 'bars' | 'mode'>): Harmony[] =>
  harmonyOf({ bars: `${bars} | ${mode === 'major' ? 'Fmaj9 | Fm6 | Cadd9' : 'Fmaj9 | Em7 | Amadd9'} | =` }, BAR); // prettier-ignore

/* ------------------------------------------------------------------------ the harp's two bars */

type Two<T> = readonly [T, T];
/**
 * Which string of its hand the harp plays on each eighth, from the lowest. Below zero it lets the
 * strings ring. The first is always the lowest one, together with the bass.
 */
// prettier-ignore
export const HARP_PATTERNS: readonly Two<readonly number[]>[] = [
  [[0, 1, 2, 3, 4, 3], [0, 1, 2, 3, 2, -1]],
  [[0, 1, 2, 4, 3, 2], [0, 1, 2, 4, 3, -1]],
  [[0, -1, 2, 3, 4, 3], [0, -1, 2, 3, 2, -1]],
  [[0, 1, 3, 2, 4, 2], [0, 1, 3, 2, -1, -1]],
  [[0, 1, 2, 3, 4, -1], [0, 1, 2, 3, 4, -1]],
  [[0, -1, 2, 3, 4, -1], [0, 1, 2, 3, -1, -1]],
];

/* ------------------------------------------------------------------------- rhythm of the tunes */

type Cell = readonly number[];
/** One rhythmic idea of two bars, as lengths in beats. Below zero is a rest. */
// prettier-ignore
export const LIBRARY_IDEAS: readonly Two<Cell>[] = [
  [[2, 1], [3]],
  [[1.5, 0.5, 1], [3]],
  [[1, 1, 1], [3]],
  [[1, 2], [2, -1]],
  [[2, 0.5, 0.5], [3]],
  [[-1, 1, 1], [3]],
  [[2, 1], [2, 1]],
  [[1, 0.5, 0.5, 1], [3]],
  [[3], [1, 2]],
];
/** What follows it: a few words and then silence. */
const PAUSES: readonly Cell[] = [[3, -3], [1, 2, -3], [2, 1, 2, -1], [1, 1, 3, -1], [-1, 2, -3]]; // prettier-ignore

/** The idea, a few words, the idea again, and a few other words. */
export function libraryRhythm(random: Random, idea: number): Slot[] {
  const own = (LIBRARY_IDEAS[idea] as Two<Cell>).flat();
  let beat = 0;
  return [...own, ...pick(random, PAUSES), ...own, ...pick(random, PAUSES)].flatMap((length) => {
    const slot = { beat, beats: length };
    beat += Math.abs(length);
    return length > 0 ? [slot] : [];
  });
}

/** More beginnings of well-known tunes, as steps of the scale: slow waltzes, ballads, old songs. */
// prettier-ignore
const FAMOUS: readonly (readonly number[])[] = [
  [3, 2, -1, -1, 4], [3, 2, -1, -1], [-1, 1, -2], [2, 1, 1, 1, -1], [2, 1, 1, -1], [2, -3, -1], [2, 5],
  [3, 2, 2, -1], [3, 2, 2, 1], [2, 2, 1, -1], [7, -1], [4, 1, -1, -1], [1, 1, 2, -3], [1, 2, 1, -1, -2],
  [-2, 2, -2, 2], [4, -1, 1, -1], [-1, -2, 4, -1], [1, 4, -1, -1], [5, -1, -1, -1], [0, 1, 2, -1, -1],
  [-1, 1, -1, 1], [2, -2, 2, -2], [-2, -2, 1, 1], [4, -2, 2, -2], [1, -1, 4, -1],
];
const WHITE = [0, 2, 4, 5, 7, 9, 11];

/** What makes a tune worse here, beyond the rules that hold for every theme. */
export function libraryTaste(tune: readonly Sung[], harmony: readonly Harmony[]): number {
  let cost = 0;
  const places = tune.map((n) => placeOf(n.midi));
  const steps = places.slice(1).map((p, i) => p - (places[i] as number));
  const half = tune.findIndex((n) => n.beat >= SECTION / 2);
  for (const from of [0, half])
    if (FAMOUS.some((known) => known.every((step, i) => steps[from + i] === step))) return Infinity;
  // Winding through half tones is what well-known magic themes do. This one does not.
  const moves = tune.slice(1).map((n, i) => Math.abs(n.midi - (tune[i] as Sung).midi));
  if (moves.some((_, i) => i > 1 && moves.slice(i - 2, i + 1).every((m) => m === 1))) return Infinity; // prettier-ignore
  const top = Math.max(...tune.map((n) => n.midi));
  for (const end of [half - 1, tune.length - 1]) {
    const [before, rests] = [tune[end - 1] as Sung, tune[end] as Sung];
    if (Math.abs(rests.midi - before.midi) > 5) cost += 5;
    if (rests.midi === top) cost += 3;
    // It may rest on a third or a ninth, but not on the bare root or a seventh.
    const above = (rests.midi - chordAt(harmony, rests.beat).root + 120) % 12;
    cost += [3, 4, 2, 7].includes(above) ? -0.6 : above === 0 ? 0.6 : 3;
  }
  // The wonder is heard in the tune too: one long note that belongs to the borrowed chord.
  let borrowed = 0;
  tune.forEach((n, i) => {
    if (WHITE.includes(n.midi % 12)) return;
    borrowed += n.beats;
    const near = [tune[i - 1], tune[i + 1]].filter((m) => m && Math.abs(m.midi - n.midi) <= 2);
    cost += near.length ? 0 : 5;
  });
  cost += borrowed === 0 ? 1.5 : 1.2 * Math.max(0, borrowed - 5);
  for (let i = 0; i + 5 <= tune.length; i++)
    if (new Set(tune.slice(i, i + 5).map((n) => n.midi)).size <= 2) cost += 4;
  if (new Set(tune.map((n) => n.midi)).size < 5) cost += 5;
  return cost;
}

/** What makes a theme known again: its first two bars, each half, and the line of its first beats. */
export function libraryFigures(theme: readonly Sung[], mode: Mode): string[] {
  const degree = (n: Sung) => (n.midi - homeOf(mode) + 120) % 12;
  const from = (start: number, end: number) =>
    theme.filter((n) => n.beat >= start && n.beat < end).map((n) => `${degree(n)}/${n.beats}`).join(' '); // prettier-ignore
  const line = theme.filter((n) => n.beat % BAR === 0).map(degree);
  return [from(0, 2 * BAR), from(0, SECTION / 2), from(SECTION / 2, SECTION), line.join('-')];
}

/* ---------------------------------------------------------------------------------- the songs */

type Tune = 'A' | 'B' | 'C';
type Part = 'intro' | Tune | 'rest' | 'link' | 'outro';
/** Bars of each part. */
const LENGTHS: Record<Part, number> = { intro: LOOP, A: BARS, B: BARS, C: BARS, rest: BARS, link: LOOP, outro: BARS }; // prettier-ignore

/** The three chapters of a song and the end, where everybody plays. A is the theme, r a rest. */
export const LIBRARY_FORMS = [
  'AABA ArCA ABA CA',
  'ABA ACrA AABA CA',
  'ABA AACA ArBA CA',
  'ABrA ACA AABA CA',
  'AABA ACrA ABA CA',
  'ABA ACA ArBA CA',
] as const;

type Singer = 'chimes' | 'flute' | 'violins' | 'felt';
/** Who leads a chapter: chimes over the harp, strings and flute, a quiet piano, or all of them. */
export type LibraryColour = 'chimes' | 'strings' | 'piano' | 'together';
interface Scoring {
  /** The singer each time a tune comes in the chapter. B and C share a list. */
  A: readonly Singer[];
  B: readonly Singer[];
  rest: Singer;
  /** Who answers in the pauses. */
  reply: 'chimes' | 'harp';
  /** How loud the strings lie under it, in decibels beside their usual place. */
  strings: number;
  harp: number;
}
export const LIBRARY_COLOURS: Record<LibraryColour, Scoring> = {
  chimes: { A: ['chimes', 'chimes', 'flute'], B: ['flute', 'chimes'], rest: 'chimes', reply: 'harp', strings: -1, harp: -1 }, // prettier-ignore
  strings: { A: ['flute', 'violins', 'flute'], B: ['violins', 'flute'], rest: 'flute', reply: 'chimes', strings: 2.5, harp: -2.5 }, // prettier-ignore
  piano: { A: ['felt', 'felt', 'chimes'], B: ['chimes', 'felt'], rest: 'felt', reply: 'chimes', strings: -1, harp: -3 }, // prettier-ignore
  together: { A: ['felt'], B: ['violins'], rest: 'felt', reply: 'chimes', strings: 1.5, harp: -2 },
};
/** In which order the chapters come. */
// prettier-ignore
const ORDERS: readonly (readonly LibraryColour[])[] = [
  ['strings', 'piano', 'chimes'], ['piano', 'strings', 'chimes'], ['chimes', 'strings', 'piano'],
  ['chimes', 'piano', 'strings'], ['piano', 'chimes', 'strings'], ['strings', 'chimes', 'piano'],
];

/** One part of a song, and the chapter it stands in. */
export interface LibraryStep {
  part: Part;
  colour: LibraryColour;
  /** How often this part came before in the same chapter. */
  nth: number;
  /** True for the first part of a chapter. */
  opens: boolean;
}

export function libraryPlan(form: string, order: readonly LibraryColour[]): LibraryStep[] {
  const colours = [...order, 'together'] as const;
  const steps: LibraryStep[] = [
    { part: 'intro', colour: colours[0] as LibraryColour, nth: 0, opens: false },
  ];
  form.split(' ').forEach((letters, c) => {
    const colour = colours[c] as LibraryColour;
    // The link already belongs to the chapter that it leads to.
    if (c > 0) steps.push({ part: 'link', colour, nth: 0, opens: false });
    [...letters].forEach((letter, i) => {
      const nth = letters.slice(0, i).split(letter).length - 1;
      steps.push({ part: letter === 'r' ? 'rest' : (letter as Tune), colour, nth, opens: i === 0 }); // prettier-ignore
    });
  });
  return [...steps, { part: 'outro', colour: 'together', nth: 0, opens: false }];
}

const REACHES = [[62, 78], [61, 77], [63, 79]] as const; // prettier-ignore

export interface LibrarySong {
  index: number;
  start: number;
  end: number;
  bpm: number;
  mode: Mode;
  /** Half tones from the white keys to the key of the song. */
  up: number;
  form: (typeof LIBRARY_FORMS)[number];
  order: readonly LibraryColour[];
  parts: readonly LibraryStep[];
  reach: (typeof REACHES)[number];
  pattern: (typeof HARP_PATTERNS)[number];
  idea: number;
  /** The loop under each of the three tunes. */
  chords: Record<Tune, LibraryLoop>;
  /** The theme on the white keys. */
  theme: readonly Sung[];
}

const TRIES = 400;
/** How long a theme stays away after its song. */
const DAY = 24 * 3600;
const barsOf = (steps: readonly LibraryStep[]) =>
  steps.reduce((sum, { part }) => sum + LENGTHS[part], 0);

/** Tells the songs one after the other. What a song shares with those before it is decided here. */
function songbook(seed: number) {
  const songs: LibrarySong[] = [];
  const known = new Map<string, number>();
  const recent: LibraryLoop[] = [];

  function next(): LibrarySong {
    const index = songs.length;
    const random = seededRandom(seed * 92_821 + index * 6353 + 11);
    const last = songs.at(-1);
    const start = last?.end ?? 0;
    const fresh = <T>(all: readonly T[], used: (song: LibrarySong) => T, away: number) => {
      const lately = songs.slice(-away).map(used);
      return pick(random, all.filter((v) => !lately.includes(v))); // prettier-ignore
    };
    const mode: Mode = last?.mode === 'major' && random() < 0.4 ? 'minor' : 'major';
    const choose = (kind: LibraryLoop['kind']) => {
      const all = LIBRARY_LOOPS.filter((p) => p.kind === kind && p.mode === mode);
      const rested = all.filter((p) => !recent.slice(-8).includes(p));
      const least = all.reduce((a, b) => (recent.lastIndexOf(b) < recent.lastIndexOf(a) ? b : a));
      const chosen = rested.length ? pick(random, rested) : least;
      recent.push(chosen);
      return chosen;
    };
    const [themeLoop, bridgeLoop] = [choose('theme'), choose('bridge')];
    const bpm = fresh([60, 62, 64, 66, 68, 70, 72], (s) => s.bpm, 2);
    const reach = fresh(REACHES, (s) => s.reach, 1);
    const up = fresh([-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6], (s) => s.up, 4);
    const pattern = fresh(HARP_PATTERNS, (s) => s.pattern, 3);
    const idea = fresh(LIBRARY_IDEAS.map((_, i) => i), (s) => s.idea, 4); // prettier-ignore
    const order = fresh(ORDERS, (s) => s.order, 2);
    const harmony = libraryHarmony(themeLoop);
    const opens = pick(random, (harmony[0] as Harmony).tones);
    const summit = pick(random, [2, 6, 6]);
    const theme = writeTheme(random, {
      harmony,
      mode,
      ending: 'soft',
      loops: true,
      tries: TRIES,
      rhythm: (r) => libraryRhythm(r, idea),
      taste: (tune) => {
        const top = tune.reduce((a, b) => (b.midi > a.midi ? b : a));
        const apart = Math.abs(Math.floor(top.beat / BAR) - summit);
        return libraryTaste(tune, harmony) + ((tune[0] as Sung).midi % 12 === opens ? 0 : 3) + apart; // prettier-ignore
      },
      low: reach[0] - up,
      high: reach[1] - up,
      known: (tune) =>
        libraryFigures(tune, mode).some((f) => start - (known.get(f) ?? -Infinity) < 1.1 * DAY),
    });
    for (const figure of libraryFigures(theme, mode)) known.set(figure, start);
    const chords = { A: themeLoop, B: bridgeLoop, C: choose('bridge') };
    const form = fresh(LIBRARY_FORMS, (s) => s.form, 2);
    const parts = libraryPlan(form, order);
    return {
      index,
      start,
      end: start + (barsOf(parts) * BAR * 60) / bpm,
      bpm,
      mode,
      up,
      form,
      order,
      parts,
      reach,
      pattern,
      idea,
      chords,
      theme,
    };
  }
  return (time: number): LibrarySong => {
    let last = songs.at(-1);
    while (!last || last.end <= time) songs.push((last = next()));
    return songs.findLast((s) => s.start <= time) as LibrarySong;
  };
}

/* -------------------------------------------------------------------------- writing the parts */

type Role = 'tune' | 'double' | 'reply' | 'harp' | 'bass' | 'low' | 'high' | 'run';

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
  /** Its place in a rolled chord. */
  nth?: number;
}

/** True if two notes grind: a half tone apart, or an octave or two more with the higher one above. */
const rubs = (a: number, b: number) => a !== b && Math.abs(a - b) % 12 === 1;
const inRange = (instrument: Recorded, midi: number) =>
  midi >= RECORDED_RANGE[instrument].low && midi <= RECORDED_RANGE[instrument].high;

/** What accompanies one bar of the loop, the same each time round. */
interface Round {
  /** Five strings, lowest first. */
  harp: readonly number[];
  bass: number;
  cello: number;
  violins: readonly number[];
}

/** Every way to choose some notes out of a ladder, with a gap between neighbours. */
function choices(keys: readonly number[], count: number, least: number, most: number): number[][] {
  const found: number[][] = [];
  const grow = (hand: number[], from: number) => {
    if (hand.length === count) return void found.push(hand);
    for (let k = from; k < keys.length; k++) {
      const gap = (keys[k] as number) - (hand.at(-1) ?? -99);
      if (hand.length && (gap < least || gap > most)) continue;
      grow([...hand, keys[k] as number], k + 1);
    }
  };
  grow([], 0);
  return found;
}

/** Settles the four bars once for the whole song: every string of the harp, every bow. */
function settle(harmony: readonly Harmony[], tune: readonly Sung[], up: number): Round[] {
  const bars = Array.from({ length: LOOP }, (_, bar) => chordAt(harmony, bar * BAR));
  const sharp = (pc: number) => (pc + up + 12) % 12;
  const over = (bar: number) =>
    tune
      .filter(
        (n) =>
          n.beats >= 1 &&
          n.beat % (LOOP * BAR) < (bar + 1) * BAR &&
          (n.beat % (LOOP * BAR)) + n.beats > bar * BAR,
      ) // prettier-ignore
      .map((n) => n.midi + up);
  const cheapest = <T>(all: readonly T[], cost: (one: T) => number): T =>
    all.reduce((a, b) => (cost(b) < cost(a) ? b : a));
  const travel = (hand: readonly number[], before: readonly number[] | undefined) =>
    before ? hand.reduce((sum, m, i) => sum + Math.abs(m - (before[i] as number)), 0) : 0;
  let before: Round | undefined;
  const lay = (chord: Harmony, bar: number): Round => {
    const tones = chord.tones.map(sharp);
    const face = chord.face.map(sharp);
    const long = over(bar);
    const grinds = (hand: readonly number[]) =>
      hand.reduce((sum, h) => sum + long.filter((m) => rubs(m, h)).length, 0);
    const bass = nearest(ladder([sharp(chord.bass)], 35, 48), 0.5 * (before?.bass ?? 41) + 20.5);
    // The left hand: the bass note again, and a wide step above it, or the low strings turn to mud.
    const root = nearest(ladder([sharp(chord.bass)], 42, 53), before?.harp[0] ?? 48);
    const fifths = ladder(tones, root + 5, root + 12);
    const second = cheapest(fifths, (m) => (m - root === 7 ? 0 : m - root === 12 ? 1 : 2) + 14 * grinds([m])); // prettier-ignore
    const right = cheapest(
      choices(ladder(tones, Math.max(57, second + 2), 79), 3, 2, 9),
      (hand) => {
        const held = [root, second, ...hand].map((m) => m % 12);
        return (
          6 * face.filter((pc) => !held.includes(pc)).length +
          14 * grinds(hand) +
          0.35 * travel(hand, before?.harp.slice(2)) +
          0.3 * Math.abs((hand[1] as number) - 66) +
          (hand.some((m, i) => i > 0 && m - (hand[i - 1] as number) < 3) ? 1 : 0)
        );
      },
    );
    const violins = cheapest(choices(ladder(tones, 57, 74), 2, 3, 9), (hand) => {
      const missing = face.filter((pc) => !hand.some((m) => m % 12 === pc)).length;
      return 4 * missing + 14 * grinds(hand) + 0.6 * travel(hand, before?.violins) + 0.15 * Math.abs((hand[0] as number) - 62); // prettier-ignore
    });
    const cello = nearest(ladder([tones[2] as number, tones[0] as number], 43, 57), before?.cello ?? 50); // prettier-ignore
    return { harp: [root, second, ...right], bass, cello, violins };
  };
  // The second time round, the first hand has grown out of the last one.
  bars.forEach((chord, bar) => (before = lay(chord, bar)));
  return bars.map((chord, bar) => (before = lay(chord, bar)));
}

/** How loud the parts are beside each other, in decibels, each time they come. */
const LEVELS: Record<Part, readonly number[]> = {
  intro: [0.5],
  A: [-0.4, 0, 0.3, 0.2],
  B: [0.2, 0.4],
  C: [0.3],
  rest: [-0.2],
  link: [-0.5],
  outro: [-0.3],
};

/** Writes a whole song. */
function write(song: LibrarySong, random: Random): Written[] {
  const { up, parts, chords, mode, reach, pattern, theme } = song;
  const written: Written[] = [];
  const harmonies = { A: libraryHarmony(chords.A), B: libraryHarmony(chords.B), C: libraryHarmony(chords.C) }; // prettier-ignore
  const ending = libraryEnding(chords.A);
  const peak = Math.max(...theme.map((n) => n.midi));
  const ideas = [song.idea];
  /** A contrasting tune, on a rhythm of its own and with a higher summit than the theme. */
  const contrast = (harmony: readonly Harmony[]) => {
    const others = LIBRARY_IDEAS.flatMap((_, i) => (ideas.includes(i) ? [] : [i]));
    const idea = pick(random, others);
    ideas.push(idea);
    return writeTheme(random, {
      harmony,
      mode,
      ending: 'soft',
      loops: true,
      tries: TRIES / 2,
      rhythm: (r) => libraryRhythm(r, idea),
      taste: (tune) => libraryTaste(tune, harmony) + (Math.max(...tune.map((n) => n.midi)) > peak ? 0 : 1.5), // prettier-ignore
      low: reach[0] - up,
      high: reach[1] + 1 - up,
    });
  };
  const tunes: Record<Tune, readonly Sung[]> = { A: theme, B: contrast(harmonies.B), C: contrast(harmonies.C) }; // prettier-ignore
  const rounds = { A: settle(harmonies.A, tunes.A, up), B: settle(harmonies.B, tunes.B, up), C: settle(harmonies.C, tunes.C, up) }; // prettier-ignore
  const farewell = settle(ending.slice(LOOP).map((h, i) => ({ ...h, beat: i * BAR, end: (i + 1) * BAR })), [], up); // prettier-ignore

  // Three notes that fall softly in the pauses. They are the same every time.
  const answerOf = (harmony: readonly Harmony[], low: number, high: number) => {
    const keys = ladder(chordAt(harmony, (LOOP - 1) * BAR).tones.map((pc) => (pc + up + 12) % 12), low, high); // prettier-ignore
    const top = Math.min(keys.length - 1, 3);
    return [top, top - 1, top - 2].map((i) => keys[i] as number);
  };
  const answers = { A: answerOf(harmonies.A, 74, 90), B: answerOf(harmonies.B, 74, 90), C: answerOf(harmonies.C, 74, 90) }; // prettier-ignore

  let start = 0;
  parts.forEach(({ part, colour, nth, opens }, p) => {
    const scoring = LIBRARY_COLOURS[colour];
    const together = colour === 'together';
    const level = LEVELS[part][nth % LEVELS[part].length] as number;
    const which = part === 'B' || part === 'C' ? part : 'A';
    const from = start;
    const bars = LENGTHS[part];
    start += bars * BAR;
    const add = (
      role: Role,
      instrument: Recorded,
      beat: number,
      end: number,
      midi: number,
      more: Partial<Written> = {},
    ) => {
      // prettier-ignore
      if (!inRange(instrument, midi)) return;
      written.push({ role, instrument, beat: from + beat, end: from + end, beats: end - beat, midi, level, ...more }); // prettier-ignore
    };

    /* The tune. The chimes sing it an octave higher, where a music box would. */
    const order = which === 'A' ? scoring.A : scoring.B;
    const singer = part === 'rest' ? scoring.rest : part === 'outro' ? (scoring.A[0] as Singer) : (order[nth % order.length] as Singer); // prettier-ignore
    const lift = singer === 'chimes' ? 12 : 0;
    const sung = { ...tunes, intro: [], link: [], rest: theme.filter((n) => n.beats >= 2), outro: theme.filter((n) => n.beat < LOOP * BAR) }[part]; // prettier-ignore
    sung.forEach((n, i) => {
      const next = sung[i + 1]?.beat ?? SECTION;
      // What was struck may ring on a little into the silence.
      const rings = singer === 'chimes' || singer === 'felt' ? 1 : 0;
      add('tune', singer, n.beat, Math.min(next, n.beat + n.beats + rings), n.midi + up + lift, { beats: n.beats, ...(n.leans ? { leans: true } : {}) }); // prettier-ignore
      // Late in a chapter a second player lies softly over the long notes, and at the end two do.
      const seconds: Singer[] = together ? ['chimes', singer === 'violins' ? 'felt' : 'violins'] : [singer === 'chimes' ? 'violins' : 'chimes']; // prettier-ignore
      for (const second of (together ? part !== 'outro' : part === 'A' && nth > 1) && n.beats >= 2 ? seconds : [])
        add('double', second, n.beat, Math.min(next, n.beat + n.beats), n.midi + up + (second === 'chimes' ? 12 : 0), { beats: n.beats }); // prettier-ignore
    });
    // Before a new chapter its singer is heard for the first time, with three notes.
    if (part === 'link') {
      const lower = singer === 'chimes' ? 0 : 12;
      answers.A.forEach((midi, i) => add('reply', singer, bars * BAR - 2 + i / 2, bars * BAR, midi - lower, { level: level + 1 })); // prettier-ignore
    }
    // From the second time on, someone answers where the tune is silent.
    if ((part === 'A' && (nth > 0 || together)) || which !== 'A') {
      for (const bar of [LOOP - 1, BARS - 1]) {
        const busy = sung.some((n) => n.beat + n.beats > bar * BAR + 1 && n.beat < (bar + 1) * BAR);
        if (!busy)
          answers[which].forEach((midi, i) => add('reply', scoring.reply, bar * BAR + 1 + i / 2, bar * BAR + 3, midi)); // prettier-ignore
      }
    }

    /* Harp, bass and strings, bar by bar: always the same two bars of rhythm. */
    for (let bar = 0; bar < bars; bar++) {
      const at = bar * BAR;
      const leaving = part === 'outro' && bar >= LOOP;
      if (leaving && bar > BARS - 2) continue;
      const round = (leaving ? farewell[bar - LOOP] : rounds[which][bar % LOOP]) as Round;
      const final = leaving && bar === BARS - 2;
      if (final) {
        // The last chord, rolled slowly from below.
        const top = nearest(ladder([((ending.at(-1) as Harmony).tones[1] as number) + up + 12], 74, 88).concat(79), 79); // prettier-ignore
        [...round.harp].forEach((midi, i) => add('harp', 'harp', at, at + 2 * BAR, midi, { nth: i, level: level + 1 })); // prettier-ignore
        add('reply', 'chimes', at + 2, at + 2 * BAR, top, { level: level + 1 });
        add('bass', 'contrabass', at, at + BAR, round.bass);
      } else {
        const strings = pattern[(bar % 2) as 0 | 1];
        strings.forEach((string, i) => {
          if (string < 0) return;
          // Each string rings until it is plucked again or the chord changes.
          const again = strings.indexOf(string, i + 1);
          add('harp', 'harp', at + i / 2, at + (again < 0 ? BAR + 0.15 : again / 2), round.harp[string] as number, { level: level + (i ? 0 : 1) + (part === 'intro' ? 0 : scoring.harp) }); // prettier-ignore
        });
        // The harp opens alone. After two bars the bass joins it.
        if (part !== 'intro' || bar >= 2) add('bass', 'contrabass', at, at + BAR - 0.1, round.bass);
      }
      // The bows leave the first words of chimes and piano alone, and stay out of the rest.
      const alone = opens && (colour === 'chimes' || colour === 'piano');
      const away = part === 'intro' || part === 'rest';
      if (alone || away) continue;
      const bowed = { level: level + scoring.strings };
      const until = at + (final ? 1.6 * BAR : BAR);
      add('low', 'cellos', at, until, round.cello, bowed);
      const free = singer === 'violins' ? round.violins.slice(0, 1) : round.violins;
      free.forEach((midi) => add('high', 'violins', at, until, midi, bowed));
    }

    /* A soft run of the harp opens the door to the contrasting part. */
    const next = parts[p + 1]?.part;
    if (next === 'B' || next === 'C') {
      const chord = harmonies[next][0] as Harmony;
      const under = rounds[which][LOOP - 1] as Round;
      const keys = ladder(
        chord.tones.map((pc) => (pc + up + 12) % 12),
        62,
        86,
      )
        .filter((m) => ![...under.harp, ...under.violins, under.cello].some((u) => rubs(u, m)))
        .slice(0, 6);
      keys.forEach((midi, i) => add('run', 'harp', bars * BAR - 1.5 + i / 4, bars * BAR, midi, { level: level + 0.4 * i })); // prettier-ignore
    }
  });
  return cleared(written);
}

/** Who gives way when two notes grind. The tune never does. */
const GIVES_WAY: readonly Role[] = [
  'run',
  'double',
  'high',
  'low',
  'reply',
  'harp',
  'bass',
  'tune',
];
/** So many beats of two grinding notes pass by unnoticed. */
const PASSING = 0.3;

/**
 * Takes out what would grind for longer than a moment: a harpist lays a hand on a string that still
 * rings, and nobody begins a note half a tone beside one that is being sung.
 */
function cleared(written: Written[]): Written[] {
  const kept: Written[] = [];
  const order = [...written].sort(
    (a, b) => a.beat - b.beat || GIVES_WAY.indexOf(b.role) - GIVES_WAY.indexOf(a.role),
  );
  for (const note of order) {
    const against = kept.filter(
      (other) =>
        rubs(note.midi, other.midi) &&
        Math.abs(note.midi - other.midi) <= 13 &&
        Math.min(note.end, other.end) - note.beat > PASSING,
    );
    // Beside a sung note, or one that begins together with it, it stays silent.
    if (against.some((other) => other.beat === note.beat || (other.role === 'tune' && note.role !== 'tune'))) continue; // prettier-ignore
    for (const other of against) other.end = note.beat;
    kept.push(note);
  }
  return kept;
}

/* ------------------------------------------------------------------------------------ playing */

/** Decibels of each part beside the tune. */
const PLACE: Record<Role, number> = { tune: 0, double: -9, reply: -7, harp: -7, bass: -4.5, low: -13, high: -14, run: -11 }; // prettier-ignore
/** The singers are not equally loud to the ear: what is held needs less than what fades. */
const SINGERS: Partial<Record<Recorded, number>> = {
  chimes: -2.5,
  flute: -2.5,
  violins: -3,
  felt: 0,
};
const TUNE_VELOCITY = 0.36;
const RELEASE: Record<Role, number> = { tune: 0.5, double: 0.6, reply: 1.2, harp: 0.35, bass: 0.15, low: 0.7, high: 0.7, run: 0.6 }; // prettier-ignore
const PANS: Record<Role, number> = { tune: 0.08, double: 0.2, reply: 0.4, harp: -0.25, bass: 0, low: 0.2, high: -0.1, run: -0.2 }; // prettier-ignore
/** Seconds that each player comes after the place in the bar. Joint notes sound together. */
export const LATE: Partial<Record<Role, Two<number>>> = {
  bass: [0, 0.004],
  harp: [0.001, 0.006],
  tune: [0.002, 0.01],
};
/** Bows need a moment to speak, so they begin before the beat. */
const BOW_EARLY = 0.09;
/** How much slower the edges of four bars are than their middle. All players breathe together. */
const BREATH = 0.035;

/** Seconds from the start of a song to one of its beats. */
export const breathing =
  ({ bpm }: Pick<LibrarySong, 'bpm'>) =>
  (beat: number) => {
    const phrase = LOOP * BAR;
    const round = 2 * Math.PI * (beat / phrase);
    return ((beat + (phrase * BREATH * Math.sin(round)) / (2 * Math.PI)) * 60) / bpm;
  };

/** Gives every written note its moment, loudness and touch, as a person would. */
function perform(song: LibrarySong, written: Written[], random: Random): Note[] {
  const about = (most: number) => (random() + random() - 1) * most;
  const at = breathing(song);
  const whole = barsOf(song.parts) * BAR;
  const played = [...written].sort((a, b) => a.beat - b.beat || a.midi - b.midi);
  // The same string cannot sound twice at a time. Bows change without a gap.
  const strings = new Map<string, Written>();
  for (const note of played) {
    if (note.role === 'low' || note.role === 'high') continue;
    const string = note.role === 'bass' ? 'bass' : `${note.instrument} ${note.midi}`;
    const before = strings.get(string);
    if (before) before.end = Math.min(before.end, note.beat);
    strings.set(string, note);
  }
  let sung: Written | undefined;
  return played
    .filter((n) => n.end - n.beat > 0.05)
    .map((n) => {
      const bow = n.instrument === 'violins' || n.instrument === 'cellos';
      const along = (n.beat % (LOOP * BAR)) / (LOOP * BAR);
      let decibels = PLACE[n.role] + n.level + about(0.6) + 1.8 * (Math.sin(Math.PI * Math.min(1, along * 0.92 + 0.06)) - 0.65); // prettier-ignore
      if (n.role === 'tune') {
        const resolves = sung?.leans && n.beat - sung.beat <= 2;
        sung = n;
        decibels += SINGERS[n.instrument] ?? 0;
        if (n.instrument === 'felt') decibels += 1.2 * Math.log2(Math.max(0.5, n.beats));
        if (n.leans) decibels += 0.7;
        if (resolves) decibels -= 1.3;
      }
      const late = between(random, ...(LATE[n.role] ?? [0.002, 0.01])) + (n.nth ?? 0) * 0.085;
      const time = Math.max(song.start, song.start + at(n.beat) + late - (bow ? BOW_EARLY : 0));
      const last = n.end >= whole;
      const release = last ? 1.6 : RELEASE[n.role];
      const until = last ? song.end - release : song.start + at(n.end);
      return {
        time,
        midi: n.midi,
        instrument: n.instrument,
        velocity: Math.min(1, TUNE_VELOCITY * 10 ** (decibels / 20)),
        touch: n.instrument === 'felt' ? 0.45 : 0.4,
        attack: bow ? (n.role === 'tune' ? 0.2 : 0.45) : n.instrument === 'flute' ? 0.06 : 0.004,
        duration: Math.max(0.1, until - time) + release,
        release,
        pan: PANS[n.role],
      };
    })
    .sort((a, b) => a.time - b.time);
}

/* --------------------------------------------------------------------------------- all of it */

export interface LibraryMusic extends Score {
  songAt: (time: number) => LibrarySong;
}

export function libraryComposer(seed: number): LibraryMusic {
  const songOf = songbook(seed);
  /** Songs that were written lately. Any song can be written again, note for note. */
  const kept = new Map<number, Note[]>();
  const notesOf = (song: LibrarySong) => {
    let notes = kept.get(song.index);
    if (!notes) {
      const random = seededRandom(seed * 57_793 + song.index * 7907 + 9);
      notes = perform(song, write(song, random), random);
      kept.set(song.index, notes);
      if (kept.size > 4) kept.delete(kept.keys().next().value as number);
    }
    return notes;
  };
  return {
    notes(from, to) {
      const found: Note[] = [];
      for (let time = Math.max(0, from); time < to;) {
        const song = songOf(time);
        for (const note of notesOf(song)) if (note.time >= from && note.time < to) found.push(note);
        time = song.end;
      }
      return found;
    },
    songAt: (time) => songOf(Math.max(0, time)),
  };
}
