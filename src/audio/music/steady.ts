/**
 * "Steady calm": slow songs in three-four time for recorded piano, harp, bass, low strings and
 * flute. Four bars are a phrase of ten seconds that swells a little and eases. Each song has a
 * theme that comes back, and after two songs the music is silent for two minutes.
 *
 * The recipe and how sure it is stand in docs/plan.md, Phase 7d.
 */
import { seededRandom } from '../../core/random';
import { between, ladder, nearest, pick, type Random } from './harmony';
import type { Note, Recorded } from './note';
import type { Score } from './player';
import {
  BEATS,
  chordAt,
  harmonyOf,
  PROGRESSIONS,
  SECTION_BEATS,
  type Harmony,
  type Kind,
  type Mode,
  type Progression,
} from './progressions';
import { RECORDED_RANGE } from './recorded';
import { homeOf, IDEAS, ornament, placeOf, writeTheme, type Sung } from './theme';

/* ---------------------------------------------------------------------------- phrases in time */

const PHRASE_BEATS = 4 * BEATS;
/** Seconds of a phrase at 72 beats a minute. */
export const PHRASE = 10;
const FIRST_BPM = 78;
const LAST_BPM = 72;
const EASING = 300;
/** Phrases without a note, in which only the water of the preset is heard. */
export const PAUSE = 12;
/** So much music must have been heard before a pause. Two songs always reach it. */
const MUSIC = 45;
/** How long a theme stays away after its song. */
const DAY = (24 * 3600) / PHRASE;

/** The starts of the phrases during the first minutes, while the music slows down. */
const EARLY = [0];
while ((EARLY.at(-1) as number) < EASING) {
  const at = EARLY.at(-1) as number;
  EARLY.push(at + (60 / (FIRST_BPM + ((LAST_BPM - FIRST_BPM) * at) / EASING)) * PHRASE_BEATS);
}
const EVEN = EARLY.length - 1;
const startOf = (phrase: number) =>
  EARLY[phrase] ?? (EARLY[EVEN] as number) + (phrase - EVEN) * PHRASE;
function phraseOf(time: number): number {
  const even = EARLY[EVEN] as number;
  if (time >= even) return EVEN + Math.floor((time - even) / PHRASE + 1e-9);
  return Math.max(
    0,
    EARLY.findLastIndex((start) => start <= time),
  );
}

export interface Phrase {
  index: number;
  start: number;
  length: number;
  /** How many decibels it rises and falls. */
  swell: number;
  /** Part of a pause: nothing is played. */
  quiet: boolean;
}

/** From 0 to 1: how far the phrase has swollen, a little before its middle at the fullest. */
export const swellShape = (along: number) =>
  Math.sin(Math.PI * Math.min(1, along * 0.92 + 0.06)) ** 1.2;

/* -------------------------------------------------------------------------------- the songs */

type Part = 'intro' | 'A' | 'B' | 'C' | 'rest' | 'link' | 'outro';
/** Phrases of a part. */
const LENGTHS: Record<Part, number> = { intro: 2, A: 2, B: 2, C: 2, rest: 2, link: 1, outro: 2 };
const LETTERS: Record<string, Part> = { A: 'A', B: 'B', C: 'C', r: 'rest', l: 'link' };
/** A is the theme, B lifts, C is heard in the related key, r and l are breaths. */
const FORMS = ['AABBArCCBAA', 'AABArCCABBA', 'AABBrACCrBAA', 'AABArBCClABA', 'ABArCCBBrAA', 'AABBrCClBArA']; // prettier-ignore

type Voice = 'grand' | 'harp' | 'flute';
interface Setting {
  /** What the left hand of the piano does. */
  left?: 'calm' | 'flow' | 'two' | 'late';
  /** The harp fills the long notes, runs in waves, or carries everything alone. */
  harp?: 'fills' | 'waves' | 'alone';
  bass?: 'all' | 'few';
  cellos?: boolean;
  /** The tune an octave lower as well. */
  under?: boolean;
}
const SETTINGS = {
  plain: { left: 'calm', bass: 'all' },
  bare: { left: 'calm' },
  fills: { left: 'calm', harp: 'fills', bass: 'all' },
  flow: { left: 'flow', harp: 'fills', bass: 'all' },
  waves: { left: 'two', harp: 'waves', bass: 'all' },
  octaves: { left: 'two', harp: 'waves', bass: 'all', under: true },
  strings: { left: 'late', cellos: true, bass: 'few' },
  choir: { cellos: true, harp: 'waves', bass: 'few' },
  alone: { harp: 'alone' },
} satisfies Record<string, Setting>;

/** Who sings, over what, and with how many ornaments. */
type Scene = readonly [Voice, keyof typeof SETTINGS, number];
type Scoring = Record<'A' | 'B' | 'C' | 'rest', readonly Scene[]> &
  Record<'intro' | 'outro', Scene>;
// prettier-ignore
const SCORINGS: readonly Scoring[] = [
  {
    intro: ['grand', 'alone', 0],
    A: [['grand', 'plain', 0], ['grand', 'flow', 2], ['harp', 'plain', 1], ['grand', 'strings', 2], ['grand', 'octaves', 1]],
    B: [['grand', 'waves', 0], ['flute', 'choir', 0], ['grand', 'waves', 2]],
    C: [['harp', 'strings', 0], ['grand', 'flow', 2]],
    rest: [['harp', 'alone', 0], ['grand', 'strings', 0]],
    outro: ['grand', 'fills', 0],
  },
  {
    intro: ['harp', 'alone', 0],
    A: [['grand', 'bare', 0], ['grand', 'fills', 2], ['flute', 'choir', 0], ['grand', 'flow', 2], ['grand', 'strings', 0]],
    B: [['flute', 'waves', 0], ['grand', 'waves', 1], ['flute', 'strings', 1]],
    C: [['grand', 'strings', 0], ['harp', 'plain', 1]],
    rest: [['grand', 'bare', 0], ['harp', 'alone', 0]],
    outro: ['grand', 'strings', 0],
  },
  {
    intro: ['grand', 'bare', 0],
    A: [['harp', 'plain', 0], ['harp', 'flow', 2], ['grand', 'fills', 1], ['flute', 'strings', 1], ['harp', 'bare', 0]],
    B: [['grand', 'waves', 0], ['grand', 'octaves', 1], ['flute', 'waves', 1]],
    C: [['grand', 'flow', 0], ['grand', 'strings', 2]],
    rest: [['harp', 'alone', 0], ['harp', 'strings', 0]],
    outro: ['harp', 'plain', 0],
  },
  {
    intro: ['grand', 'strings', 0],
    A: [['grand', 'bare', 0], ['grand', 'strings', 2], ['grand', 'flow', 1], ['grand', 'octaves', 0], ['grand', 'bare', 1]],
    B: [['grand', 'strings', 0], ['grand', 'waves', 1], ['harp', 'strings', 0]],
    C: [['harp', 'flow', 0], ['grand', 'plain', 2]],
    rest: [['harp', 'alone', 0], ['grand', 'bare', 0]],
    outro: ['grand', 'bare', 0],
  },
  {
    intro: ['harp', 'alone', 0],
    A: [['flute', 'waves', 0], ['grand', 'flow', 2], ['flute', 'strings', 1], ['harp', 'plain', 2], ['flute', 'choir', 1]],
    B: [['grand', 'fills', 0], ['flute', 'waves', 1], ['grand', 'octaves', 1]],
    C: [['harp', 'strings', 0], ['grand', 'flow', 1]],
    rest: [['grand', 'strings', 0], ['harp', 'alone', 0]],
    outro: ['flute', 'strings', 0],
  },
  {
    intro: ['grand', 'alone', 0],
    A: [['grand', 'plain', 0], ['harp', 'flow', 1], ['grand', 'waves', 2], ['flute', 'choir', 0], ['grand', 'plain', 1]],
    B: [['harp', 'strings', 0], ['grand', 'octaves', 1], ['flute', 'waves', 1]],
    C: [['grand', 'bare', 0], ['flute', 'plain', 1]],
    rest: [['harp', 'alone', 0], ['harp', 'strings', 0]],
    outro: ['grand', 'fills', 0],
  },
];
/** How loud the parts are beside each other, in decibels, each time they come. */
const LEVELS: Record<Part, readonly number[]> = {
  intro: [-1],
  A: [-0.6, 0.1, 0, 0.5, 0.2],
  B: [0.3, 0.7, 0.5],
  C: [-0.4, 0.1],
  rest: [-1, -0.8],
  link: [-1],
  outro: [-0.8],
};

export interface Song {
  index: number;
  /** Its first phrase, how many it has, and how many quiet ones follow. */
  first: number;
  phrases: number;
  pause: number;
  mode: Mode;
  /** Half tones from the white keys to the key of the song. */
  up: number;
  parts: readonly Part[];
  scoring: Scoring;
  chords: Record<Kind | 'aside', Progression>;
  idea: number;
  /** The theme on the white keys. */
  theme: readonly Sung[];
}

/** What makes a theme known again: its first two bars, each half, and the line of its first beats. */
export function figuresOf(theme: readonly Sung[], mode: Mode): string[] {
  const home = placeOf(60 + homeOf(mode));
  const half = SECTION_BEATS / 2;
  const word = (n: Sung) => `${(placeOf(n.midi) - home + 70) % 7}/${n.beats}`;
  const from = (start: number, end: number) =>
    theme.filter((n) => n.beat >= start && n.beat < end).map(word).join(' '); // prettier-ignore
  const line = theme.filter((n) => n.beat % BEATS === 0).map((n) => (placeOf(n.midi) - home + 70) % 7); // prettier-ignore
  return [from(0, 2 * BEATS), from(0, half), from(half, SECTION_BEATS), line.join('-')];
}

/** Signatures that lie well for the harp, as half tones above C. */
const KEYS = [0, 2, 3, 5, 7, 8, 9, 10];
const upOf = (key: number) => ((key + 6) % 12) - 6;

/** Tells the songs one after the other. What a song shares with those before it is decided here. */
function songbook(seed: number) {
  const songs: Song[] = [];
  const known = new Map<string, number>();
  const recent: Progression[] = [];
  let key = pick(seededRandom(seed * 31 + 7), [2, 5, 7, 10]);

  function next(): Song {
    const index = songs.length;
    const random = seededRandom(seed * 104_729 + index * 7919);
    const last = songs.at(-1);
    const first = last ? last.first + last.phrases + last.pause : 0;
    // About one song in three is in minor, never two in a row.
    const mode: Mode = last && last.mode === 'major' && random() < 0.5 ? 'minor' : 'major';
    if (last) {
      // The relative key, a fifth away, or now and then a third.
      const near = [key + 5, key + 7, ...(random() < 0.3 ? [key + 3, key + 9] : []), ...(mode === last.mode ? [] : [key, key])]; // prettier-ignore
      key = pick(
        random,
        near.map((k) => k % 12).filter((k) => KEYS.includes(k)),
      );
    }
    const choose = (kind: Kind, of: Mode) => {
      const all = PROGRESSIONS.filter((p) => p.kind === kind && p.mode === of);
      const rested = all.filter((p) => !recent.slice(-3 * all.length).includes(p));
      const least = all.reduce((a, b) => (recent.lastIndexOf(b) < recent.lastIndexOf(a) ? b : a));
      const chosen = rested.length ? pick(random, rested) : least;
      recent.push(chosen);
      return chosen;
    };
    const chords = {
      theme: choose('theme', mode),
      lift: choose('lift', mode),
      aside: choose('theme', mode === 'major' ? 'minor' : 'major'),
      intro: choose('intro', mode),
      outro: choose('outro', mode),
    };
    const fresh = <T>(all: readonly T[], used: (song: Song) => T, away: number) => {
      const lately = songs.slice(-away).map(used);
      return pick(random, all.filter((v) => !lately.includes(v))); // prettier-ignore
    };
    const idea = fresh(IDEAS.map((_, i) => i), (s) => s.idea, 8); // prettier-ignore
    const up = upOf(key);
    const theme = writeTheme(random, {
      harmony: harmonyOf(chords.theme),
      mode,
      ending: 'home',
      idea,
      low: 63 - up,
      high: 79 - up,
      known: (tune) =>
        figuresOf(tune, mode).some((f) => first - (known.get(f) ?? -Infinity) < 1.1 * DAY),
    });
    for (const figure of figuresOf(theme, mode)) known.set(figure, first);
    const form = fresh(FORMS, (s) => FORMS.find((f) => partsOf(f).join() === s.parts.join()) as string, 2); // prettier-ignore
    const parts = partsOf(form);
    const phrases = parts.reduce((sum, part) => sum + LENGTHS[part], 0);
    const heard = last && !last.pause ? last.phrases : 0;
    return {
      index,
      first,
      phrases,
      pause: heard + phrases >= MUSIC ? PAUSE : 0,
      mode,
      up,
      parts,
      scoring: fresh(SCORINGS, (s) => s.scoring, 2),
      chords,
      idea,
      theme,
    };
  }
  return (phrase: number): Song => {
    let last = songs.at(-1);
    while (!last || last.first + last.phrases + last.pause <= phrase) songs.push((last = next()));
    return songs.findLast((s) => s.first <= phrase) as Song;
  };
}
const partsOf = (form: string): Part[] => [
  'intro',
  ...[...form].map((letter) => LETTERS[letter] as Part),
  'outro',
];

/* ------------------------------------------------------------------------- writing the parts */

type Role = 'tune' | 'under' | 'left' | 'harp' | 'bass' | 'cellos';
/** The recorded instruments of this music. The others belong to the lo-fi café. */
type Player = Exclude<Recorded, 'felt' | 'vibraphone'>;

/** A written note. Beats are counted from the start of the song, pitches are where they sound. */
interface Written {
  role: Role;
  instrument: Player;
  beat: number;
  beats: number;
  midi: number;
  level: number;
  end: number;
  leans?: boolean;
  /** Its place in a rolled chord. */
  nth?: number;
  strike?: number;
}

/** True if two notes grind: a half tone apart, or an octave or two more with the higher one above. */
const rubs = (a: number, b: number) => a !== b && Math.abs(a - b) % 12 === 1;
const inRange = (instrument: Player, midi: number) =>
  midi >= RECORDED_RANGE[instrument].low && midi <= RECORDED_RANGE[instrument].high;

/** The deepest string of the bass that was recorded. */
const DEEP = RECORDED_RANGE.contrabass.low;

/** Three notes for the left hand, near those before, clear of the tune and of each other. */
function voicing(
  chord: Harmony,
  up: number,
  tune: readonly Written[],
  before: readonly number[] | undefined,
  bass: number,
): number[] {
  const classes = (pcs: readonly number[]) => pcs.map((pc) => (pc + up + 12) % 12);
  const [tones, face] = [classes(chord.tones), classes(chord.face)];
  const long = tune.filter((n) => n.beats >= 1).map((n) => n.midi);
  const lowest = Math.min(...tune.map((n) => n.midi), 72);
  const keys = ladder(tones, 47, Math.max(60, Math.min(67, lowest - 3)));
  let best: number[] = [];
  let least = Infinity;
  for (const low of keys)
    for (const mid of keys) {
      if (mid - low < (low < 52 ? 5 : low < 55 ? 4 : 3)) continue;
      for (const high of keys) {
        if (high - mid < 2 || high - low > 15) continue;
        const hand = [low, mid, high];
        const held = hand.map((m) => m % 12);
        let cost = 0.05 * (mid - 57) ** 2 + (high - mid === 2 ? 1.5 : 0);
        cost += 7 * face.filter((pc) => !held.includes(pc)).length;
        cost += 2.5 * (3 - new Set(held).size);
        // Close together in the deep it turns to mud.
        if (low - bass < 7 && bass > 40) cost += 5;
        if (high > lowest - 3) cost += 6;
        for (const m of long) for (const h of hand) if (rubs(m, h)) cost += (m - h) % 12 === 1 ? 25 : 4; // prettier-ignore
        if (rubs(high, low) || rubs(high, mid)) cost += 30;
        cost += 0.5 * hand.reduce((sum, m, i) => sum + Math.abs(m - (before?.[i] ?? m)), 0);
        if (cost < least) [best, least] = [hand, cost];
      }
    }
  return best;
}

/** One quiet note for most bars, close to the one before: for the breaths between the tunes. */
function thread(
  random: Random,
  harmony: readonly Harmony[],
  bars: readonly number[],
  up: number,
): Sung[] {
  // prettier-ignore
  let last = between(random, 70, 75) - up;
  const notes: Sung[] = [];
  bars.forEach((bar, i) => {
    const beat = bar * BEATS;
    const [chord, later] = [chordAt(harmony, beat), chordAt(harmony, beat + 2)];
    const firm = ladder(chord.tones, 66 - up, 80 - up).filter((m) => m !== last && chord.root !== m % 12); // prettier-ignore
    const aim = last + (i % 2 ? -1 : 1) * between(random, 0, 3);
    const long = firm.filter((m) => later === chord || later.tones.includes(m % 12));
    const midi = nearest(long.length ? long : firm, aim);
    const two = random() < 0.45 && i < bars.length - 1;
    notes.push({ beat, beats: two ? 2 : 3, midi });
    last = midi;
    if (!two) return;
    last = nearest(ladder(later.tones, 66 - up, 80 - up).filter((m) => m !== midi), midi + pick(random, [-2, 2, 3])); // prettier-ignore
    notes.push({ beat: beat + 2, beats: 1, midi: last });
  });
  return notes;
}

/** Leads from the end of a tune into what follows, under its last long note. */
function leadOn(harmony: readonly Harmony[], mode: Mode, next: Harmony | undefined): Harmony[] {
  const last = harmony.at(-1) as Harmony;
  if (!next || last.end - last.beat < BEATS || last.root !== homeOf(mode)) return [...harmony];
  const ways: Record<string, string> = mode === 'major' ? { 0: 'G9sus', 5: 'C7/E' } : { 9: 'E7sus', 2: 'A7/C#', 5: 'Am7/G' }; // prettier-ignore
  const way = ways[next.root];
  if (!way) return [...harmony];
  const [chord] = harmonyOf({ bars: way }) as [Harmony];
  return [...harmony.slice(0, -1), { ...last, end: last.end - 1 }, { ...chord, beat: last.end - 1, end: last.end }]; // prettier-ignore
}

/** Writes a whole song. */
function write(song: Song, random: Random): Written[] {
  const { mode, up, parts, scoring, chords } = song;
  const written: Written[] = [];
  let strikes = song.index * 2048;
  const other: Mode = mode === 'major' ? 'minor' : 'major';
  const peak = Math.max(...song.theme.map((n) => n.midi));
  const opening = (idea: number) => IDEAS[idea]?.[0][0];
  const contrast = IDEAS.map((_, i) => i).filter((i) => opening(i) !== opening(song.idea));
  const harmonies = {
    A: harmonyOf(chords.theme),
    B: harmonyOf(chords.lift),
    C: harmonyOf(chords.aside),
    intro: harmonyOf(chords.intro),
    outro: harmonyOf(chords.outro),
  };
  const tunes = {
    A: song.theme,
    // It reaches higher than the theme and stays open.
    B: writeTheme(random, { harmony: harmonies.B, mode, ending: 'open', idea: pick(random, contrast), low: 66 - up, high: 83 - up, above: Math.min(peak, 80 - up) }), // prettier-ignore
    // The rhythm of the theme in the related key.
    C: writeTheme(random, { harmony: harmonies.C, mode: other, ending: 'home', idea: song.idea, low: 63 - up, high: 79 - up }), // prettier-ignore
    outro: writeTheme(random, { harmony: harmonies.outro, mode, ending: 'home', idea: song.idea, low: 61 - up, high: 78 - up, fades: true, recalls: song.theme }), // prettier-ignore
  };
  /** The chords of a part. A link is the second half of an intro. */
  const under = (part: Part): Harmony[] => {
    if (part === 'rest') return harmonies.intro;
    if (part !== 'link') return harmonies[part];
    const half = SECTION_BEATS / 2;
    return harmonies.intro.filter((h) => h.beat >= half).map((h) => ({ ...h, beat: h.beat - half, end: h.end - half })); // prettier-ignore
  };

  let start = 0;
  let hand: number[] | undefined;
  let lowest = 40;
  let wave = 64;
  const times: Record<string, number> = {};
  parts.forEach((part, p) => {
    const nth = (times[part] = (times[part] ?? 0) + 1) - 1;
    const after = parts[p + 1];
    const [voice, name, dress] = part === 'link' ? (['harp', 'alone', 0] as const) : part === 'intro' || part === 'outro' ? scoring[part] : (scoring[part][nth % scoring[part].length] as Scene); // prettier-ignore
    const setting: Setting = SETTINGS[name];
    const level = LEVELS[part][nth % LEVELS[part].length] as number;
    const own = part === 'C' ? other : mode;
    const harmony = part === 'A' || part === 'C' ? leadOn(under(part), own, after && under(after)[0]) : under(part); // prettier-ignore
    const bars = LENGTHS[part] * 4;

    const sung = part === 'intro' ? thread(random, harmony, pick(random, [[1, 3, 5, 7], [1, 3, 4, 5, 7], [2, 3, 5, 6]]), up) // prettier-ignore
      : part === 'rest' ? thread(random, harmony, [0, 1, 2, 3, 4, 5, 6], up)
      : part === 'link' ? thread(random, harmony, [0, 1, 2], up)
      : ornament(random, tunes[part], harmony, dress); // prettier-ignore
    const breath = part === 'intro' || part === 'rest' || part === 'link';
    const tune: Written[] = [];
    const sounding = (from: number, to: number) => tune.filter((n) => n.beat < to && n.end > from);
    const add = (
      role: Role,
      instrument: Player,
      beat: number,
      midi: number,
      more: Partial<Written> = {},
    ) => {
      // prettier-ignore
      if (!inRange(instrument, midi)) return;
      const end = start + chordAt(harmony, beat).end;
      // No finger lies a half tone, or an octave and a half tone, under a long note of the tune.
      const below = role === 'left' || role === 'harp' || role === 'cellos';
      if (below && tune.some((n) => n.beats >= 1 && start + n.beat < end && n.end > beat + 0.5 && n.midi > midi && (n.midi - midi) % 12 === 1)) return; // prettier-ignore
      // Where little else is heard, what accompanies comes forward, and the thread steps back.
      const here = !breath ? 0 : role === 'tune' ? -1.5 : sounding(beat, beat + 1).length ? 2 : 4.5;
      written.push({ role, instrument, beat: start + beat, beats: 1, midi, level: level + here, end, ...more }); // prettier-ignore
    };
    sung.forEach((n, i) => {
      const until = n.beat + n.beats;
      const next = sung[i + 1]?.beat ?? bars * BEATS;
      // The pedal holds a piano or harp note until the harmony changes. A flute takes a breath.
      const rings = voice === 'flute' ? until : Math.min(next, Math.max(until, chordAt(harmony, until - 0.01).end)); // prettier-ignore
      add('tune', voice, n.beat, n.midi + up, { beats: n.beats, end: start + rings, ...(n.leans ? { leans: true } : {}) }); // prettier-ignore
      const made = written.at(-1);
      if (made?.role === 'tune') tune.push({ ...made, beat: n.beat, end: rings });
      if (setting.under && n.beats >= 1 && n.midi + up >= 62) add('under', 'grand', n.beat, n.midi + up - 12, { beats: n.beats, end: start + until }); // prettier-ignore
    });
    const strike = (beat: number, midis: readonly number[]) => {
      const number = ++strikes;
      midis.forEach((midi, i) => add('left', 'grand', beat, midi, { nth: i, strike: number }));
    };
    const leftOut = part === 'outro' ? 1 : 0;
    const plucks = setting.harp && (voice !== 'harp' || setting.harp === 'alone');
    const wavePattern = pick(random, [[0, 1, 2, 1], [0, 1, 2, 3], [1, 2, 3, 0], [0, 2, 1, 2]]); // prettier-ignore

    harmony.forEach((chord) => {
      const { beat, end } = chord;
      const bar = Math.floor(beat / BEATS);
      if (bar >= bars - leftOut || (part === 'outro' && bar === bars - 2)) return;
      const whole = beat % BEATS === 0;
      const above = sounding(beat, end);
      const busy = above.length > 2;
      const bass = nearest(
        ladder([(chord.bass + up + 12) % 12], DEEP, DEEP + 12),
        0.5 * lowest + 20.5,
      );
      const fingers = voicing(chord, up, above, hand, bass);
      hand = fingers;
      const [low, mid, high] = fingers as [number, number, number];
      const others = [...(setting.left ? fingers : []), bass];

      // Someone always plays the bass note: the double bass, the low strings or the left hand.
      const plays = setting.bass === 'all' || (setting.bass === 'few' && bar % 2 === 0 && whole);
      if (plays && (whole || random() < 0.8)) add('bass', 'contrabass', beat, bass, { end: start + end }); // prettier-ignore
      if (plays) lowest = bass;
      if (setting.cellos) {
        const root = nearest(ladder([(chord.bass + up + 12) % 12], 37, 51), 44);
        const face = ladder([...chord.face, chord.tones[2] as number].map((pc) => (pc + up + 12) % 12), root + 7, 62); // prettier-ignore
        const clear = face.filter((m) => !above.some((n) => n.beats >= 1 && rubs(n.midi, m)) && !rubs(m, root)); // prettier-ignore
        const apart = clear.filter((m) => !setting.left || !fingers.includes(m));
        for (const midi of [
          root,
          ...(clear.length ? [nearest(apart.length ? apart : clear, 55)] : []),
        ]) {
          // A bow stays on the string while the note belongs to the next chord as well.
          const bow = written.findLast((n) => n.role === 'cellos');
          const held = written.findLast((n) => n.role === 'cellos' && n.midi === midi && n.end === start + beat); // prettier-ignore
          if (bow && held && end + start - held.beat <= 2 * BEATS) held.end = start + end;
          else add('cellos', 'cellos', beat, midi);
        }
      }

      // The left hand gets out of the way of a busy tune, and is never quite the same.
      const { left } = setting;
      const deep = setting.bass || setting.cellos ? low : nearest(ladder([(chord.bass + up + 12) % 12], 40, 52), 46); // prettier-ignore
      if (left && !whole) strike(beat, [mid, high]);
      else if (left === 'late') strike(beat + (random() < 0.8 ? 1 : 0), [mid, high]);
      else if (left === 'two' || (left === 'calm' && setting.bass && random() < 0.15))
        strike(beat, [deep, high]); // prettier-ignore
      else if (left === 'flow' && !busy) {
        add('left', 'grand', beat, deep);
        add('left', 'grand', beat + 0.5, mid);
        add('left', 'grand', beat + 1, high);
        if (end - beat > 2 && random() < 0.6) add('left', 'grand', beat + 2, mid);
      } else if (left) {
        add('left', 'grand', beat, deep);
        strike(beat + 1, [mid, high]);
        // Where the tune waits, the hand moves on.
        const waits = !above.some((n) => n.beat >= beat + 2);
        if (waits && end - beat > 2 && low !== deep && random() < 0.45) add('left', 'grand', beat + 2, low); // prettier-ignore
      }

      if (!plucks) return;
      const free = (from: number, bottom: number, top: number) => {
        const near = sounding(from, end).map((n) => n.midi);
        return ladder(chord.tones.map((pc) => (pc + up + 12) % 12), bottom, top).filter((m) => !near.some((t) => Math.abs(t - m) <= 2 || rubs(t, m)) && !others.some((o) => o === m || rubs(o, m))).filter((m, _, all) => !all.some((o) => o < m && (m - o) % 12 === 1)); // prettier-ignore
      };
      if (setting.harp === 'alone') {
        const ground = nearest(ladder([(chord.bass + up + 12) % 12], 41, 53), 46);
        const strings = free(beat, ground + 7, 71);
        if (whole) add('harp', 'harp', beat, ground);
        const run = whole ? (end - beat > 2 ? [0, 1, 2, 3, 4] : [0, 1, 2]) : [1, 2];
        // Now and then a string is left out.
        run.forEach((s, i) => {
          const midi = strings[Math.min(s, 2 * strings.length - 2 - s)];
          if (midi !== undefined && !(i === 3 && random() < 0.55)) add('harp', 'harp', beat + (whole ? 0.5 : 0) + 0.5 * i, midi); // prettier-ignore
        });
      } else if (setting.harp === 'waves') {
        const strings = free(beat, 57, 81);
        if (strings.length < 3) return;
        const from = Math.min(strings.length - 3, strings.indexOf(nearest(strings, wave)));
        wave = 0.5 * wave + 0.5 * between(random, 60, 69);
        const beats = !whole ? [0.5] : end - beat > 2 ? (busy ? [0.5, 1, 2] : [0.5, 1, 1.5, 2.5]) : [0.5, 1, 1.5]; // prettier-ignore
        beats.forEach((at, i) => {
          const midi = strings[Math.min(strings.length - 1, from + (wavePattern[i] as number))];
          if (midi !== undefined) add('harp', 'harp', beat + at, midi);
        });
      } else {
        // While the tune holds a long note, the harp answers it.
        const long = above.find((n) => n.beat >= beat && n.beats >= 2);
        if (!long || random() < 0.25) return;
        const strings = free(long.beat, Math.max(58, long.midi - 9), Math.min(82, long.midi + 12));
        const from = Math.floor(random() * Math.max(1, strings.length - 2));
        [1, 1.5, ...(long.beats > 2 ? [2] : [])].forEach((at, i) => {
          const midi = strings[from + i];
          if (midi !== undefined && long.beat + at < end) add('harp', 'harp', long.beat + at, midi);
        });
      }
    });

    if (part === 'outro') {
      // The last chord, rolled slowly from below, and then only its ringing.
      const beat = (bars - 2) * BEATS;
      const chord = chordAt(harmony, beat);
      const until = start + bars * BEATS;
      const root = (chord.bass + up + 12) % 12;
      const last = voicing(chord, up, sounding(beat + 1, until), hand, 45);
      const ground = nearest(ladder([root], 40, 52), 45);
      const number = ++strikes;
      add('bass', 'contrabass', beat, nearest(ladder([root], DEEP, DEEP + 12), lowest), { end: start + beat + 2 }); // prettier-ignore
      [ground, ...last.filter((m) => m > ground + 6)].forEach((midi, nthOf) => add('left', 'grand', beat + 2, midi, { nth: nthOf, strike: number, end: until })); // prettier-ignore
      for (const n of written) if (n.role === 'tune' && n.beat >= start + beat && n.end >= start + beat + BEATS) n.end = until; // prettier-ignore
    }
    start += bars * BEATS;
  });
  return written;
}

/* ----------------------------------------------------------------------------------- playing */

/** Decibels of each part beside the tune on the piano, measured with the recorded notes. */
const PLACE: Record<Role, number> = { tune: 0, under: -8.6, left: -10, harp: -9.5, bass: -5.2, cellos: -11 }; // prettier-ignore
const SINGS: Record<Voice, number> = { grand: 0, harp: 0.4, flute: 1.5 };
const TUNE_VELOCITY = 0.36;
/** Seconds in which a string is damped, and between the notes of a rolled chord. */
const RELEASE: Record<Role, number> = { tune: 0.28, under: 0.3, left: 0.35, harp: 0.6, bass: 0.18, cellos: 0.6 }; // prettier-ignore
const TOUCH: Record<Role, number> = { tune: 0.52, under: 0.25, left: 0.2, harp: 0.4, bass: 0.45, cellos: 0.3 }; // prettier-ignore
const PANS: Record<Player, number> = { grand: -0.1, harp: 0.35, contrabass: 0.05, cellos: -0.3, flute: 0.15 }; // prettier-ignore

/**
 * Seconds until a struck or plucked string has lost 8.7 decibels, as measured in the recordings:
 * high strings fade much sooner than low ones. Bows and breath go on.
 */
function fadeOf({ instrument, midi }: Note): number {
  if (instrument === 'cellos' || instrument === 'flute') return Infinity;
  if (instrument === 'contrabass') return 0.8;
  if (instrument === 'grand') return midi < 68 ? 0.55 : 0.37;
  return Math.max(0.25, Math.min(1.9, 1.9 * 2 ** ((48 - midi) / 13)));
}
/** How much of the unevenness between the bars of a phrase is taken away, and at most how much. */
const EVENED = 0.8;
const MOST_EVENED = 3;

/**
 * Many or few notes also make a bar loud or soft. This brings the bars of each phrase closer to
 * the swell that is meant, for all parts alike, so that the tune keeps its place above the rest.
 */
function even(notes: Note[], song: Song, swellOf: (phrase: number) => number) {
  // The last phrase rings out by itself.
  for (let phrase = 0; phrase < song.phrases - 1; phrase++) {
    const from = startOf(song.first + phrase);
    const bar = (startOf(song.first + phrase + 1) - from) / 4;
    const apart = [0, 1, 2, 3].map((b) => {
      const [open, close] = [from + b * bar, from + (b + 1) * bar];
      let power = 1e-9;
      for (const n of notes) {
        const [on, off] = [Math.max(open, n.time), Math.min(close, n.time + n.duration)];
        if (off <= on) continue;
        const fades = fadeOf(n);
        const heard =
          fades === Infinity
            ? off - on
            : (fades / 2) * (Math.exp((-2 * (on - n.time)) / fades) - Math.exp((-2 * (off - n.time)) / fades)); // prettier-ignore
        power += n.velocity ** 2 * heard;
      }
      return 10 * Math.log10(power) - swellOf(song.first + phrase) * swellShape((b + 0.5) / 4);
    });
    const middle = apart.reduce((sum, v) => sum + v, 0) / 4;
    const change = apart.map((v) => Math.max(-MOST_EVENED, Math.min(MOST_EVENED, (middle - v) * EVENED))); // prettier-ignore
    for (const n of notes) {
      const which = Math.floor((n.time - from) / bar + 0.02);
      if (which >= 0 && which < 4)
        n.velocity = Math.min(1, n.velocity * 10 ** ((change[which] as number) / 20));
    }
  }
}

/** Gives every written note its moment, loudness and touch, as a person would. */
function perform(
  song: Song,
  written: Written[],
  random: Random,
  swellOf: (phrase: number) => number,
): Note[] {
  // prettier-ignore
  const about = (most: number) => (random() + random() - 1) * most;
  const beats = song.phrases * PHRASE_BEATS;
  const at = (beat: number) => {
    const phrase = Math.min(song.phrases - 1, Math.floor(beat / PHRASE_BEATS));
    const from = startOf(song.first + phrase);
    const length = startOf(song.first + phrase + 1) - from;
    // The last two bars linger.
    const late = Math.min(2, Math.max(0, beat - (beats - 2 * BEATS)));
    return from + ((beat - phrase * PHRASE_BEATS + 0.04 * late * late) * length) / PHRASE_BEATS;
  };
  const opens = startOf(song.first);
  const closes = startOf(song.first + song.phrases);

  // The same string cannot sound twice, and only one bass string sounds at a time.
  const strings = new Map<string, Written>();
  written.sort((a, b) => a.beat - b.beat || a.midi - b.midi);
  for (const note of written) {
    const string = note.role === 'bass' ? 'bass' : `${note.instrument} ${note.midi}`;
    const before = strings.get(string);
    if (before) before.end = Math.min(before.end, note.beat);
    strings.set(string, note);
  }
  let sung: Written | undefined;
  return written
    .filter((n) => n.end - n.beat > 0.05)
    .map((n) => {
      const phrase = Math.floor(n.beat / PHRASE_BEATS);
      const along = (n.beat % PHRASE_BEATS) / PHRASE_BEATS;
      let decibels = PLACE[n.role] + n.level + about(0.45);
      decibels += swellOf(song.first + phrase) * (swellShape(along) - 0.6);
      // It hurries towards the middle of the phrase and lingers after it, by a hair.
      let time = at(n.beat) - 0.018 * Math.sin(2 * Math.PI * along) + about(0.007);
      if (n.role === 'tune') {
        const flute = n.instrument === 'flute';
        const resolves = sung?.leans && n.beat - sung.beat <= BEATS;
        sung = n;
        decibels += SINGS[n.instrument as Voice];
        decibels += 0.06 * (n.midi - 71) + (n.beat % BEATS === 0 ? 0.3 : -0.3);
        // A long note on a string is played fuller, because it has to last. Breath lasts by itself.
        decibels += (flute ? 0.4 : 1.5) * Math.log2(Math.max(0.4, n.beats));
        if (n.leans) decibels += 0.9;
        if (resolves) decibels -= 1.6;
        time += n.leans ? 0.03 : n.beats < 1 ? -0.006 : 0.014;
      } else {
        time += (n.nth ?? 0) * 0.026;
        if (n.beat % BEATS !== 0) decibels -= n.role === 'bass' ? 2.5 : 0.8;
        if (n.role === 'harp') time += 0.006;
      }
      // Bows need a moment to speak.
      if (n.role === 'cellos') time -= 0.06;
      if (n.beat >= beats - BEATS - 1 && n.role === 'left') {
        decibels += 1;
        time += (n.nth ?? 0) * 0.045;
      }
      time = Math.max(opens, time);
      const release = n.end >= beats ? 1.4 : RELEASE[n.role];
      const bowed = n.role === 'cellos';
      const breath = n.instrument === 'flute';
      const until = n.end >= beats ? closes - release : at(n.end) + (n.role === 'tune' && !breath ? 0.05 : 0); // prettier-ignore
      const loud = decibels - PLACE[n.role];
      // The softest recordings of the high piano die away too soon to sing.
      const least = n.role === 'tune' && n.midi >= 76 ? 0.4 : 0.05;
      return {
        time,
        midi: n.midi,
        instrument: n.instrument,
        velocity: Math.min(1, TUNE_VELOCITY * 10 ** (decibels / 20)),
        touch: Math.min(0.9, Math.max(least, TOUCH[n.role] + 0.055 * loud)),
        attack: bowed ? 0.15 : breath ? 0.05 : n.role === 'tune' ? 0.003 : 0.006,
        duration: Math.max(0.12, until - time) + release,
        release,
        pan: PANS[n.instrument],
        ...(n.strike === undefined ? {} : { strike: n.strike }),
      };
    })
    .sort((a, b) => a.time - b.time);
}

/* --------------------------------------------------------------------------------- all of it */

export interface SteadyMusic extends Score {
  /** The phrase that sounds at a time. */
  phraseAt: (time: number) => Phrase;
  /** The song at a time, or the one before a pause. */
  songAt: (time: number) => Song & { start: number; end: number };
}

export function steadyComposer(seed: number): SteadyMusic {
  const songOf = songbook(seed);
  const swellOf = (phrase: number) => between(seededRandom(seed * 7001 + phrase * 13), 2.2, 2.9);
  /** Songs that were written lately. Any song can be written again, note for note. */
  const kept = new Map<number, Note[]>();
  const notesOf = (song: Song) => {
    let notes = kept.get(song.index);
    if (!notes) {
      const random = seededRandom(seed * 95_279 + song.index * 7907 + 1);
      notes = perform(song, write(song, random), random, swellOf);
      even(notes, song, swellOf);
      kept.set(song.index, notes);
      if (kept.size > 4) kept.delete(kept.keys().next().value as number);
    }
    return notes;
  };
  return {
    notes(from, to) {
      const found: Note[] = [];
      if (to <= from) return found;
      for (let phrase = phraseOf(Math.max(0, from)); startOf(phrase) < to;) {
        const song = songOf(phrase);
        for (const note of notesOf(song)) if (note.time >= from && note.time < to) found.push(note);
        phrase = song.first + song.phrases + song.pause;
      }
      return found;
    },
    phraseAt(time) {
      const index = phraseOf(time);
      const song = songOf(index);
      const quiet = index >= song.first + song.phrases;
      const start = startOf(index);
      return { index, start, length: startOf(index + 1) - start, swell: quiet ? 0 : swellOf(index), quiet }; // prettier-ignore
    },
    songAt(time) {
      const song = songOf(phraseOf(time));
      return { ...song, start: startOf(song.first), end: startOf(song.first + song.phrases) };
    },
  };
}
