/**
 * The songs of the light jazz. A song is a key, a form and an outline of chords; it is played for a
 * few choruses, each time with a little different harmony, and then leads into the next one.
 */
import { pick, weighted, type Random } from './harmony';
import { freshMotif, type Motif } from './motif';

interface Colour {
  /** Voicings for the left hand, as half tones above the root, which it leaves to the bass. */
  hands: readonly (readonly number[])[];
  /** Where a melody may rest. */
  rest: readonly number[];
  scale: readonly number[];
  /** Firm ground for the bass. */
  bass: readonly number[];
}

const COLOURS = {
  major: { hands: [[4, 11, 2], [4, 9, 2], [4, 7, 9, 2], [4, 7, 11, 2]], rest: [2, 4, 7, 9, 11], scale: [0, 2, 4, 7, 9, 11], bass: [0, 4, 7, 9] }, // prettier-ignore
  minor: { hands: [[3, 7, 10], [3, 10, 2], [3, 7, 10, 2]], rest: [2, 3, 7, 10], scale: [0, 2, 3, 5, 7, 10], bass: [0, 3, 7, 10] }, // prettier-ignore
  /** On the third step of the key, where a ninth would sound foreign. */
  third: { hands: [[3, 7, 10], [3, 5, 10]], rest: [3, 7, 10], scale: [0, 3, 5, 7, 10], bass: [0, 3, 7, 10] }, // prettier-ignore
  minorSixth: { hands: [[3, 7, 9], [3, 7, 9, 2]], rest: [2, 3, 7, 9], scale: [0, 2, 3, 5, 7, 9], bass: [0, 3, 7, 9] }, // prettier-ignore
  seventh: { hands: [[4, 10, 2], [4, 9, 10, 2], [4, 7, 10, 2]], rest: [2, 4, 7, 9, 10], scale: [0, 2, 4, 7, 9, 10], bass: [0, 4, 7, 10] }, // prettier-ignore
  /** Sevenths that do not go down a fifth: the raised fourth makes them float. */
  bright: { hands: [[4, 10, 2], [4, 7, 10, 2], [4, 9, 10, 2]], rest: [2, 4, 7, 9, 10], scale: [0, 2, 4, 6, 7, 9, 10], bass: [0, 4, 7, 10] }, // prettier-ignore
  /** Sevenths that lead to a minor chord. */
  dark: { hands: [[4, 10, 1], [4, 7, 10, 1]], rest: [4, 7, 10], scale: [0, 1, 4, 7, 8, 10], bass: [0, 4, 7, 10] }, // prettier-ignore
  half: { hands: [[3, 6, 10], [3, 6, 10, 0]], rest: [3, 6, 10], scale: [0, 3, 5, 6, 8, 10], bass: [0, 3, 6, 10] }, // prettier-ignore
  passing: { hands: [[3, 6, 9], [0, 3, 6, 9]], rest: [0, 3, 6, 9], scale: [0, 3, 6, 9], bass: [0, 3, 6, 9] }, // prettier-ignore
} satisfies Record<string, Colour>;

/** Chords by the usual names, with their distance from the key note. */
const CHORDS = {
  I: [0, 'major'],
  I7: [0, 'seventh'],
  '#i': [1, 'passing'],
  bII: [1, 'bright'],
  ii: [2, 'minor'],
  II: [2, 'bright'],
  iii: [4, 'third'],
  III: [4, 'dark'],
  IV: [5, 'major'],
  iv: [5, 'minorSixth'],
  '#iv': [6, 'passing'],
  V: [7, 'seventh'],
  v: [7, 'minor'],
  vi: [9, 'minor'],
  vi6: [9, 'minorSixth'],
  VI: [9, 'dark'],
  bVII: [10, 'bright'],
  vii: [11, 'half'],
} as const satisfies Record<string, readonly [number, keyof typeof COLOURS]>;
type Name = keyof typeof CHORDS;
/** The chords of each bar. */
type Outline = Name[][];

const oneBar = (names: string) => names.split(' ') as Name[];
const outline = (bars: string): Outline => bars.split(' | ').map(oneBar);

type Mode = 'major' | 'minor';
/** Four bars to begin with, and four that lead on or come home. */
const OPENINGS: Record<Mode, readonly string[]> = {
  major: [
    'I | vi | ii | V',
    'I | VI | ii | V',
    'I vi | ii V | iii VI | ii V',
    'ii | V | I | vi',
    'I | IV | iii | VI',
    'I | v I7 | IV | bVII',
    'I | vii III | vi | v I7',
    'I | II | ii | V',
    'I | #i | ii | V',
  ],
  minor: [
    'vi6 | vii III | vi6 | vi6',
    'vi6 | ii | vii III | vi6',
    'ii | V | I | IV',
    'vi6 | ii V | I | IV',
  ],
};
const LEADING: Record<Mode, readonly string[]> = {
  major: ['iii | VI | ii | V', 'ii | V | I vi | ii V', 'IV | iv | iii VI | ii V', 'ii V | iii VI | ii | V'], // prettier-ignore
  minor: ['vii | III | vi6 | vii III', 'ii V | I | vii | III', 'ii | vii III | vi6 | III'],
};
const HOMING: Record<Mode, readonly string[]> = {
  major: ['ii | V | I | I', 'IV bVII | I VI | ii V | I', 'IV | iv | I VI | ii V', 'ii | V | I IV | I'], // prettier-ignore
  minor: ['vii | III | vi6 | vi6', 'ii V | I | vii III | vi6', 'ii | vii III | vi6 | vi6'],
};
const BRIDGES: readonly string[] = [
  'v | I7 | IV | IV | vi | II | ii | V',
  'III | III | vi | vi | II | II | ii | V',
  'IV | iv bVII | I | vi | II | II | ii | V',
  'vii | III | vi | vi | v I7 | IV | ii | V',
  'IV | #iv | I | VI | ii | II | ii | V',
];

/** What may stand for a chord when the one after it is as named. The first is the chord itself. */
const SWAPS: Partial<Record<Name, Partial<Record<Name, readonly (readonly [string, number])[]>>>> =
  {
    V: { I: [['V', 7], ['bII', 1], ['iv bVII', 1]] }, // prettier-ignore
    I: { I: [['I', 2], ['I vi', 2], ['I IV', 2]], ii: [['I', 2], ['I VI', 1], ['I #i', 1]], vi: [['I', 3], ['I III', 1]] }, // prettier-ignore
    vi: { ii: [['vi', 3], ['VI', 2]], vi: [['vi', 1], ['vi6', 1]] }, // prettier-ignore
    vi6: { vi6: [['vi6', 2], ['vi6 ii', 1], ['vi6 iv', 1]] }, // prettier-ignore
    II: { ii: [['II', 2], ['vi II', 1]] }, // prettier-ignore
    IV: { IV: [['IV', 2], ['IV iv', 1]] }, // prettier-ignore
  };

/** The bar before a chord that is to be reached, in the key of that chord. */
const LEADS: Partial<Record<Name, string>> = { I: 'ii V', vi6: 'vii III', ii: 'VI', IV: 'v I7' };

type Part = 'A' | 'B' | 'C';
type Ending = 'leading' | 'homing';
type FormPart = readonly [Part, Ending];
const FORMS: readonly (readonly FormPart[])[] = [
  [['A', 'leading'], ['A', 'homing'], ['B', 'leading'], ['A', 'homing']], // prettier-ignore
  [['A', 'leading'], ['A', 'homing'], ['B', 'leading'], ['A', 'homing']], // prettier-ignore
  [['A', 'leading'], ['C', 'leading'], ['A', 'leading'], ['C', 'homing']], // prettier-ignore
  [['A', 'leading'], ['A', 'homing']], // prettier-ignore
];

export interface Song {
  tonic: number;
  mode: Mode;
  form: readonly FormPart[];
  parts: Record<Part, Outline>;
  /** The idea that belongs to each part, taken up every time it comes round. */
  motifs: Record<Part, Motif>;
  choruses: number;
}

export interface Chord {
  root: number;
  colour: Colour;
}

/** Time within a section is counted in eighth notes. */
export interface Slot {
  chord: Chord;
  start: number;
  length: number;
}
export const EIGHTHS = 8;
export const SECTION_BARS = 8;

export interface Section {
  song: Song;
  part: Part;
  chorus: number;
  /** Which section of its chorus it is. */
  place: number;
  slots: Slot[];
}

/** The pitch classes of these half tones above the root. */
export const pitches = ({ root }: Chord, steps: readonly number[]) =>
  steps.map((step) => (root + step) % 12);

/** What is played at this eighth note. */
export const slotAt = (slots: readonly Slot[], step: number) =>
  slots.findLast((s) => s.start <= step) as Slot;

function newSong(random: Random, keys: readonly number[]): Song {
  const last = keys.at(-1);
  // Up a fourth most of the time, and not back to where it has just been.
  const moves = ([[5, 3], [3, 1.5], [9, 1.5], [2, 1], [10, 1]] as const).map(([up, w]) => [((last ?? 0) + up) % 12, w] as const); // prettier-ignore
  const mode = random() < 0.72 ? 'major' : 'minor';
  const [first, second] = [...OPENINGS[mode]].sort(() => random() - 0.5) as [string, string];
  const form = pick(random, FORMS);
  const idea = () =>
    freshMotif(random, pick(random, [3, 4, 4, 5]), pick(random, [[1, 2, 3, 3], [1, 1, 2, 4], [2, 2, 3, 1]])); // prettier-ignore
  return {
    tonic: last === undefined ? pick(random, [5, 10, 3, 7]) : weighted(random, moves.filter(([k]) => !keys.slice(-4).includes(k))), // prettier-ignore
    mode,
    form,
    parts: { A: outline(first), B: outline(pick(random, BRIDGES)), C: outline(second) },
    motifs: { A: idea(), B: idea(), C: idea() },
    choruses: form.length === 4 ? pick(random, [3, 3, 4]) : pick(random, [4, 5]),
  };
}

/** Tells one section after the other, song by song, for ever. */
export function songbook() {
  const keys: number[] = [];
  let song: Song | undefined;
  let chorus = 0;
  let place = 0;

  function create(random: Random) {
    const made = newSong(random, keys);
    keys.push(made.tonic);
    return made;
  }

  return (random: Random): Section => {
    const now = (song ??= create(random));
    const [part, ending] = now.form[place] as FormPart;
    const section: Section = { song: now, part, chorus, place, slots: [] };

    place = (place + 1) % now.form.length;
    if (place === 0) chorus++;
    if (chorus === now.choruses) {
      song = create(random);
      chorus = 0;
    }
    const [following] = song.form[place] as FormPart;
    const goal = song.parts[following][0]?.[0] as Name;
    const lead = LEADS[goal];
    const leads = song !== now || (ending === 'homing' ? random() < 0.75 : goal !== 'I');

    const own = now.parts[part];
    // A seventh on the key note wants to go to the fourth step.
    const seventh = own.at(-1)?.at(-1) === 'I7';
    const endings = (ending === 'homing' ? HOMING : LEADING)[now.mode];
    const fitting = endings.filter((e) => !seventh || e.startsWith('IV'));
    const bars = part === 'B' ? own : [...own, ...outline(pick(random, fitting))];
    bars.forEach((written, bar) => {
      const last = bar === SECTION_BARS - 1;
      const after = last ? goal : (bars[bar + 1]?.[0] as Name);
      const swaps = written.length === 1 && SWAPS[written[0] as Name]?.[after];
      let names: readonly Name[] = swaps ? oneBar(weighted(random, swaps)) : written;
      let { tonic } = now;
      if (last && lead && leads) [names, tonic] = [oneBar(lead), (song as Song).tonic];
      const length = EIGHTHS / names.length;
      names.forEach((name, n) => {
        const [above, colour] = CHORDS[name];
        const chord = { root: (tonic + above) % 12, colour: COLOURS[colour] };
        section.slots.push({ chord, start: bar * EIGHTHS + n * length, length });
      });
    });
    return section;
  };
}
