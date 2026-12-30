/**
 * Written chord progressions, each of eight bars in three-four time. Every one has a direction, a
 * bass line of its own and a way home. The songs choose from this list instead of wandering.
 *
 * They are written on the white keys: major ones in C, minor ones in A. The songs move them.
 */
export const BEATS = 3;
export const BARS = 8;
export const SECTION_BEATS = BARS * BEATS;

export type Mode = 'major' | 'minor';
/** Where in a song it belongs: under the theme, where the song lifts, before it or after it. */
export type Kind = 'theme' | 'lift' | 'intro' | 'outro';
export type Mood = 'warm' | 'evening' | 'consoling';

export interface Progression {
  mode: Mode;
  kind: Kind;
  mood: Mood;
  /** One bar after the other. A second chord comes on the third beat, "=" holds the last one. */
  bars: string;
}

// prettier-ignore
const WRITTEN: readonly (readonly [Mode, Kind, Mood, string])[] = [
  // Themes: a question of four bars that stays open, an answer of four that comes home.
  ['major', 'theme', 'warm', 'Cadd9 | G7/B | Am9 | G9sus | C/E | Fmaj9 Fm6 | G7sus G7 | Cadd9'],
  ['major', 'theme', 'warm', 'Cadd9 | Em7 | Fmaj9 | G9sus | Am7 | Dm7 Fm6 | C/G G7 | Cadd9'],
  ['major', 'theme', 'evening', 'Cmaj7 | Am7 | Dm9 | G7sus G7 | Em7 | A7sus A7 | Dm7 G7 | C6'],
  ['major', 'theme', 'evening', 'Fmaj7 | Em7 | Dm7 | G9sus | Fmaj9 | Em7 A7/C# | Dm7 G7 | Cadd9'],
  ['major', 'theme', 'consoling', 'Cadd9 | G/B | Am7 | Em7/G | Fmaj7 | C/E | Dm7 G7 | Cadd9'],
  ['major', 'theme', 'warm', 'Am7 | Fmaj9 | C/E | G9sus | Am7 | Dm7 | G7sus G7 | Cadd9'],
  ['major', 'theme', 'consoling', 'Cadd9 | Fm6/C | Cadd9 | G7/B | Am7 | Fmaj9 | C/G G7 | Cadd9'],
  ['major', 'theme', 'evening', 'C6 | E7/G# | Am9 | C7/G | Fmaj9 | Fm6 | C/G G7 | Cadd9'],
  ['major', 'theme', 'consoling', 'Cadd9 | Dm7/C | G7/B | Am7 | Fmaj9 | D7/F# | C/G G7 | Cadd9'],
  ['major', 'theme', 'evening', 'Fmaj9 | G/F | Em7 | Am7 | Dm9 | Fm6 | C/G G7 | Cadd9'],
  ['major', 'theme', 'warm', 'Cadd9 | Am9 | Fmaj9 | G9sus | Em7 | Am7 | D7/F# G7 | C6'],
  ['major', 'theme', 'warm', 'Cadd9 | Gm7 C7 | Fmaj9 | G9sus | Em7 | Am7 | Dm7 G7 | Cadd9'],
  ['minor', 'theme', 'warm', 'Amadd9 | Fmaj9 | Cadd9 | G/B | Am7 | Dm9 | E7sus E7 | Amadd9'],
  ['minor', 'theme', 'evening', 'Am7 | Em7/G | Fmaj9 | E7sus | Am/C | Dm9 | E7sus E7 | Amadd9'],
  ['minor', 'theme', 'evening', 'Am9 | Dm9 | G9sus | Cmaj7 | Fmaj7 | Dm7 | E7sus E7 | Amadd9'],
  ['minor', 'theme', 'consoling', 'Amadd9 | C/G | D7/F# | Fmaj7 | C/E | Dm9 | E7sus E7 | Amadd9'],
  ['minor', 'theme', 'consoling', 'Fmaj9 | C/E | Dm9 | E7sus | Fmaj7 | G6 | E7sus E7/G# | Amadd9'],
  ['minor', 'theme', 'warm', 'Am9 | Em7 | Fmaj9 | C/E | Dm9 | Am/C | E7sus E7 | Amadd9'],
  // Lifts: they leave home, reach further and end on the chord that leads back.
  ['major', 'lift', 'warm', 'Fmaj9 | Em7 | Dm7 | E7sus E7 | Am7 | Abmaj7 | C/G | G9sus'],
  ['major', 'lift', 'evening', 'Fmaj9 | G/F | Em7 | Am9 | Dm9 | Fm6 | C/G | G9sus'],
  ['major', 'lift', 'consoling', 'Am9 | Em7/G | Fmaj9 | C/E | Dm9 | D7/F# | G9sus | G7'],
  ['major', 'lift', 'evening', 'Fmaj7 | Fm6 | Em7 | A7sus A7 | Dm9 | Fm6/Ab | G9sus | G7'],
  ['major', 'lift', 'consoling', 'Fmaj9 | C/E | Dm9 | Am7 | Abmaj7 | C/G | D7/F# | G9sus'],
  ['major', 'lift', 'warm', 'Em7 | Am9 | Dm9 | G7sus G7 | Em7 | A7/C# | Dm7 | G9sus'],
  ['major', 'lift', 'warm', 'Fmaj9 | Dm7 | Em7 | Am7 | Fmaj9 | E7/G# | Am7 D7/F# | G9sus'],
  ['minor', 'lift', 'warm', 'Fmaj9 | G/F | Em7 | Am7 | Dm9 | G7/B | Cmaj7 | E7sus E7'],
  ['minor', 'lift', 'consoling', 'Cadd9 | G/B | Am7 | Em7/G | Fmaj9 | C/E | Dm7 | E7sus E7'],
  ['minor', 'lift', 'evening', 'Dm9 | G9sus | Cmaj7 | Fmaj9 | Dm7 | Dm6/F | E7sus | E7'],
  ['minor', 'lift', 'warm', 'Fmaj9 | C/E | Dm9 | Cadd9 | Fmaj9 | G6 | Am7 D7/F# | E7sus E7'],
  // Intros, which also carry the breath in the middle of a song: they turn on the spot and open.
  ['major', 'intro', 'warm', 'Cadd9 | Am7 | Fmaj9 | G9sus | Cadd9 | Am7 | Dm9 | G9sus'],
  ['major', 'intro', 'consoling', 'Cadd9 | Fmaj7/C | Cadd9 | Fmaj7/C | Am7 | Fmaj9 | Dm7 | G9sus'],
  ['major', 'intro', 'evening', 'Fmaj9 | Cadd9/E | Fmaj9 | Cadd9/E | Dm9 | Em7 | Fmaj9 | G9sus'],
  ['major', 'intro', 'consoling', 'Fmaj9 | Fm6 | C/E | G9sus | Cadd9 | G/B | Fm6/Ab | G9sus'],
  ['minor', 'intro', 'warm', 'Amadd9 | Fmaj7 | Amadd9 | Fmaj7 | Dm9 | C/E | Fmaj9 | E7sus'],
  ['minor', 'intro', 'evening', 'Amadd9 | Am7/G | Fmaj9 | E7sus | Amadd9 | C/G | Dm9/F | E7sus'],
  ['minor', 'intro', 'consoling', 'Dm9 | Am7 | Dm9 | Am7 | Fmaj9 | C/E | Dm7 | E7sus'],
  // Outros: down to rest. The last chord rings through the eighth bar.
  ['major', 'outro', 'evening', 'Fmaj9 | Fm6 | C/E | A7sus A7 | Dm7 | G9sus G7 | Cadd9 | ='],
  ['major', 'outro', 'warm', 'Am7 | Fmaj9 | C/E | Dm9 | C/G | G7sus G7 | Cadd9 | ='],
  ['major', 'outro', 'consoling', 'Cadd9 | Fmaj7/C | Fm6/C | Cadd9 | Dm9 | Fm6 | Cadd9 | ='],
  ['major', 'outro', 'warm', 'Fmaj9 | Em7 | Dm9 | C/E | Fmaj9 | G9sus G7 | Cadd9 | ='],
  ['minor', 'outro', 'warm', 'Fmaj9 | C/E | Dm9 | Am/C | Fmaj7 | E7sus E7 | Amadd9 | ='],
  // Its last chord turns to major, like a light in the window.
  ['minor', 'outro', 'consoling', 'Amadd9 | Dm9/A | Fmaj9 | C/E | Dm9 | E7sus E7 | Aadd9 | ='],
  ['minor', 'outro', 'evening', 'Dm9 | Am7/C | Fmaj9 | C/E | Dm7 | E7sus E7 | Amadd9 | ='],
];
export const PROGRESSIONS: readonly Progression[] = WRITTEN.map(([mode, kind, mood, bars]) => ({
  mode,
  kind,
  mood,
  bars,
}));

/** What a chord is made of, in half tones above its root, and which of these give it its face. */
const QUALITIES: Record<string, { tones: readonly number[]; face: readonly number[] }> = {
  '': { tones: [0, 4, 7], face: [4] },
  add9: { tones: [0, 4, 7, 2], face: [4] },
  '6': { tones: [0, 4, 7, 9], face: [4] },
  maj7: { tones: [0, 4, 7, 11], face: [4, 11] },
  maj9: { tones: [0, 4, 7, 11, 2], face: [4, 11] },
  '7': { tones: [0, 4, 7, 10], face: [4, 10] },
  '7sus': { tones: [0, 5, 7, 10], face: [5, 10] },
  '9sus': { tones: [0, 5, 7, 10, 2], face: [5, 10] },
  m: { tones: [0, 3, 7], face: [3] },
  madd9: { tones: [0, 3, 7, 2], face: [3] },
  m6: { tones: [0, 3, 7, 9], face: [3, 9] },
  m7: { tones: [0, 3, 7, 10], face: [3, 10] },
  m9: { tones: [0, 3, 7, 10, 2], face: [3, 10] },
  // The colours of jazz, for the lo-fi café.
  '69': { tones: [0, 4, 7, 9, 2], face: [4, 9] },
  '9': { tones: [0, 4, 7, 10, 2], face: [4, 10] },
  '13': { tones: [0, 4, 7, 10, 2, 9], face: [4, 10] },
  '13sus': { tones: [0, 5, 7, 10, 2, 9], face: [5, 10] },
  '7b9': { tones: [0, 4, 7, 10, 1], face: [4, 10] },
  '9#11': { tones: [0, 4, 7, 10, 2, 6], face: [4, 10] },
  m69: { tones: [0, 3, 7, 9, 2], face: [3, 9] },
  m11: { tones: [0, 3, 7, 10, 2, 5], face: [3, 10] },
  m7b5: { tones: [0, 3, 6, 10], face: [3, 6, 10] },
  dim7: { tones: [0, 3, 6, 9], face: [3, 6, 9] },
};

export interface Harmony {
  name: string;
  /** Beats from the start of the section. */
  beat: number;
  end: number;
  /** All of these are pitch classes on the white keys. */
  root: number;
  bass: number;
  tones: readonly number[];
  /** The tones that must be heard, or it is another chord. */
  face: readonly number[];
  /** Seven notes to walk on while it sounds: the white keys, bent where the chord bends them. */
  scale: readonly number[];
}

const LETTERS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const WHITE = [0, 2, 4, 5, 7, 9, 11];
const pitchClass = (letter: string, sign = '') =>
  ((LETTERS[letter] as number) + (sign === '#' ? 1 : sign === 'b' ? 11 : 0)) % 12;

function readChord(name: string): Omit<Harmony, 'beat' | 'end'> {
  const [, letter, sign, quality, low, lowSign] =
    /^([A-G])([b#]?)([^/]*)(?:\/([A-G])([b#]?))?$/.exec(name) ?? [];
  const made = QUALITIES[quality ?? '?'];
  if (!letter || !made) throw new Error(`Not a chord: ${name}`);
  const root = pitchClass(letter, sign);
  const above = (steps: readonly number[]) => steps.map((step) => (root + step) % 12);
  const tones = above(made.tones);
  const bent = tones.filter((pc) => !WHITE.includes(pc));
  // C sharp, F sharp and G sharp lead up in chords with a major third, and so does every root that
  // is written with a sharp. In the others the black keys are flats that lead down.
  const down = (pc: number) => pc === 10 || (pc === 3 && root !== 11) || (pc === 8 && root !== 4) || (pc === 1 && root !== 9); // prettier-ignore
  const replaced = bent.map(
    (pc) => (pc + (down(pc) && !(sign === '#' && pc === root) ? 1 : 11)) % 12,
  );
  return {
    name,
    root,
    bass: low ? pitchClass(low, lowSign) : root,
    tones,
    face: above(made.face),
    scale: [...WHITE.filter((pc) => !replaced.includes(pc)), ...bent].sort((a, b) => a - b),
  };
}

/** The chords of a progression with their beats. A second chord always comes on the third beat. */
export function harmonyOf({ bars }: Pick<Progression, 'bars'>, beats = BEATS): Harmony[] {
  const found: Harmony[] = [];
  bars.split(' | ').forEach((bar, b) => {
    const beat = b * beats;
    const [first, second] = bar.split(' ') as [string, string?];
    const last = found.at(-1);
    if (first === '=' && last) last.end = beat + beats;
    else found.push({ ...readChord(first), beat, end: beat + (second ? 2 : beats) });
    if (second) found.push({ ...readChord(second), beat: beat + 2, end: beat + beats });
  });
  return found;
}

export const chordAt = (harmony: readonly Harmony[], beat: number): Harmony =>
  harmony.findLast((h) => h.beat <= beat + 1e-6) as Harmony;
