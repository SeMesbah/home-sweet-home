/**
 * Written chord progressions for the lo-fi café, in four-four time: loops of four bars with one
 * chord each, all sevenths and ninths. A song goes round in one of them and visits a second one.
 * That the same chords keep coming back is what makes it a song and not a row of beats.
 *
 * They are written on the white keys: major ones in C, minor ones in A. The songs move them.
 */
import { harmonyOf, type Harmony, type Mode } from './progressions';

export const CAFE_BAR = 4;
/** Bars of a section. */
export const CAFE_BARS = 8;
export const CAFE_BEATS = CAFE_BAR * CAFE_BARS;

/** A warm morning coffee, or the last lamp in the office. Some go with both. */
export type CafeMood = 'morning' | 'evening';
export type CafeKind = 'theme' | 'bridge';

export interface CafeProgression {
  mode: Mode;
  kind: CafeKind;
  moods: readonly CafeMood[];
  /** One bar after the other. "=" holds the last chord. */
  bars: string;
}

const MORNING = ['morning'] as const;
const EVENING = ['evening'] as const;
const BOTH = ['morning', 'evening'] as const;

// prettier-ignore
const WRITTEN: readonly (readonly [Mode, CafeKind, readonly CafeMood[], string])[] = [
  ['major', 'theme', MORNING, 'Fmaj9 | Em7 | Dm9 | Cmaj9'],
  ['major', 'theme', BOTH, 'Dm9 | G13sus | Cmaj9 | Am9'],
  ['major', 'theme', MORNING, 'Cmaj9 | Am9 | Dm9 | G13sus'],
  ['major', 'theme', BOTH, 'Fmaj9 | G13sus | Em7 | Am9'],
  ['major', 'theme', MORNING, 'Cmaj9 | Dm9 | Em7 | Fmaj9'],
  ['major', 'theme', EVENING, 'Cmaj9 | Em7 | Fmaj9 | Fm6'],
  ['major', 'theme', EVENING, 'Dm9 | Em7 | Fmaj9 | Fm6'],
  ['major', 'theme', BOTH, 'Cmaj9 | Am9 | Abmaj7 | G13sus'],
  ['major', 'theme', EVENING, 'Fmaj9 | Fm6 | Em7 | A7b9'],
  ['major', 'theme', EVENING, 'Dm9 | Fm6 | Cmaj9 | Am9'],
  ['minor', 'theme', EVENING, 'Am9 | Fmaj9 | Dm9 | E7b9'],
  ['minor', 'theme', BOTH, 'Fmaj9 | Em7 | Dm9 | Am9'],
  ['minor', 'theme', BOTH, 'Am9 | Dm9 | Fmaj9 | Em7'],
  ['minor', 'theme', MORNING, 'Am9 | Em7 | Fmaj9 | Cmaj9'],
  ['minor', 'theme', BOTH, 'Dm9 | Em7 | Am9 | ='],
  ['minor', 'theme', MORNING, 'Am9 | Cmaj9 | Dm9 | Fmaj9'],
  ['minor', 'theme', MORNING, 'Fmaj9 | G13sus | Am9 | ='],
  ['minor', 'theme', EVENING, 'Am9 | Am7/G | Fmaj9 | Em7'],
  // The contrasting parts begin away from home and end on a chord that leads back.
  ['major', 'bridge', BOTH, 'Am9 | Em7 | Fmaj9 | G13sus'],
  ['major', 'bridge', MORNING, 'Fmaj9 | Cmaj9 | Dm9 | G13sus'],
  ['major', 'bridge', EVENING, 'Abmaj7 | Bb9 | Cmaj9 | Am9'],
  ['major', 'bridge', BOTH, 'Am9 | Dm9 | Fmaj9 | G13sus'],
  ['minor', 'bridge', EVENING, 'Dm9 | Am9 | Fmaj9 | E7b9'],
  ['minor', 'bridge', BOTH, 'Cmaj9 | Em7 | Fmaj9 | Em7'],
  ['minor', 'bridge', BOTH, 'Fmaj9 | Cmaj9 | Dm9 | Em7'],
];

export const CAFE_PROGRESSIONS: readonly CafeProgression[] = WRITTEN.map(
  ([mode, kind, moods, bars]) => ({ mode, kind, moods, bars }),
);

/** Bars of a loop. A section goes round it twice. */
export const CAFE_LOOP = 4;

/** The chords of a whole section. */
export const cafeHarmony = ({ bars }: Pick<CafeProgression, 'bars'>): Harmony[] =>
  harmonyOf({ bars: `${bars} | ${bars}` }, CAFE_BAR);

/** The chords of the last section: once and a half round the loop, and home. */
export function cafeEnding({ bars, mode }: Pick<CafeProgression, 'bars' | 'mode'>): Harmony[] {
  const loop = bars.split(' | ');
  const home = mode === 'major' ? 'C69' : 'Am9';
  return harmonyOf({ bars: [...loop, ...loop.slice(0, 2), home, '='].join(' | ') }, CAFE_BAR);
}
