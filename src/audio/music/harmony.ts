/**
 * The rules of harmony that all music here shares: where the piece is at home, which chord may
 * follow which, and how the fingers move from one to the next.
 */
import { seededRandom } from '../../core/random';

export type Random = () => number;
export const between = (random: Random, low: number, high: number) => low + (high - low) * random();
export const pick = <T>(random: Random, from: readonly T[]): T =>
  from[Math.floor(random() * from.length)] as T;

export function weighted<T extends string | number>(
  random: Random,
  choices: readonly (readonly [T, number])[],
): T {
  let left = random() * choices.reduce((sum, [, w]) => sum + w, 0);
  for (const [value, w] of choices) if ((left -= w) < 0) return value;
  return (choices.at(-1) as readonly [T, number])[0];
}

/** Steps of the scale, counted from 0. The seventh carries no chord: it would sound uneasy. */
export type Degree = 0 | 1 | 2 | 3 | 4 | 5;

export interface Area {
  /** Pitch class of the major scale in use: G, D or A, so neighbours share six of seven notes. */
  tonic: 7 | 2 | 9;
  /** The chord it keeps coming back to, which makes the same scale bright, warm or thoughtful. */
  home: Degree;
}

export interface Section extends Area {
  index: number;
  start: number;
  end: number;
}

const MINUTE = 60;
const MAJOR = [0, 2, 4, 5, 7, 9, 11] as const;
export const scaleOf = (tonic: number) => MAJOR.map((s) => (tonic + s) % 12);
/** The five notes of a scale that go with nearly every chord in it. */
export const calmScale = (tonic: number) => [0, 2, 4, 7, 9].map((s) => (tonic + s) % 12);

/**
 * Three to six minutes in one place, then on to a neighbour. Focus and break music follow the same
 * plan, so that one can melt into the other at any time.
 */
export function tonalPlan(seed: number): (time: number) => Section {
  const random = seededRandom(seed * 3571 + 11);
  const sections: Section[] = [
    { index: 0, start: 0, end: between(random, 3.5, 5) * MINUTE, tonic: 2, home: 0 },
  ];
  return (time) => {
    let last = sections.at(-1) as Section;
    while (last.end <= time) {
      const moves = last.tonic === 2 ? random() < 0.65 : random() < 0.8;
      const tonic = !moves ? last.tonic : last.tonic !== 2 ? 2 : random() < 0.5 ? 7 : 9;
      const homes = ([0, 0, 5, 5, 3, 1] as const).filter((h) => moves || h !== last.home);
      last = {
        index: last.index + 1,
        start: last.end,
        end: last.end + between(random, 3, 6) * MINUTE,
        tonic,
        home: pick(random, homes),
      };
      sections.push(last);
    }
    return sections.findLast((s) => s.start <= time) as Section;
  };
}

/** Where each chord likes to go next. */
const MOVES: Record<Degree, readonly (readonly [Degree, number])[]> = {
  0: [[5, 3], [3, 3], [1, 2], [2, 1.2]], // prettier-ignore
  1: [[4, 3.5], [2, 1], [3, 1], [5, 1.5]], // prettier-ignore
  2: [[5, 4], [3, 3], [1, 1]], // prettier-ignore
  3: [[2, 2.5], [0, 3], [1, 2], [4, 1.5]], // prettier-ignore
  4: [[0, 3], [5, 3], [2, 1], [3, 1]], // prettier-ignore
  5: [[1, 3], [3, 3], [0, 1.2], [2, 1.2], [4, 1]], // prettier-ignore
};

/**
 * Two colourings for each chord, as steps of the scale above its root: sevenths and ninths, and
 * softer ones with a sixth or fourth. The fifth chord always floats, so nothing has to be resolved.
 */
const COLOURS: Record<Degree, readonly [number[], number[]]> = {
  0: [[2, 4, 6, 8], [2, 4, 5, 8]], // prettier-ignore
  1: [[2, 4, 6, 8], [2, 3, 6, 8]], // prettier-ignore
  2: [[0, 2, 4, 6], [0, 2, 3, 6]], // prettier-ignore
  3: [[2, 4, 6, 8], [2, 4, 5, 8]], // prettier-ignore
  4: [[3, 4, 6, 8], [4, 5, 6, 8]], // prettier-ignore
  5: [[2, 4, 6, 8], [2, 3, 4, 6]], // prettier-ignore
};

export interface Chord {
  degree: Degree;
  tonic: number;
  /** Pitch classes. */
  root: number;
  tones: number[];
}

/** No row of so many chords ever comes back, and shorter rows rest for a while. */
const ROW = 8;
const SHORT_ROW = 4;
const SHORT_ROWS_APART = 28;

/** Walks from chord to chord and remembers where it has been. */
export function chordWalk() {
  const roots: number[] = [];
  const rows = new Set<string>();
  const recent: string[] = [];
  let last: Chord | undefined;

  return (random: Random, { tonic, home }: Area, homeward = 1): Chord => {
    const scale = scaleOf(tonic);
    const make = (degree: Degree): Chord => {
      const colour = COLOURS[degree][random() < 0.68 ? 0 : 1];
      const tones = colour.map((step) => scale[(degree + step) % 7] as number);
      return { degree, tonic, root: scale[degree] as number, tones };
    };
    const row = (degree: Degree, length: number) =>
      [...roots.slice(1 - length), scale[degree] as number].join();

    let options: (readonly [Degree, number])[] = [[home, 1]];
    if (last) {
      const before = last;
      const here = scale.indexOf(before.root);
      options = [...(MOVES[here as Degree] ?? MOVES[home])];
      if (here !== home) options.push([home, homeward]);
      if (before.tonic !== tonic) {
        // Into a new scale over a chord that belongs to both.
        const old = scaleOf(before.tonic);
        const shared = options.filter(([d]) =>
          [0, 2, 4].every((step) => old.includes(scale[(d + step) % 7] as number)),
        );
        if (shared.length > 0) options = shared;
      }
      const unheard = options.filter(([d]) => !rows.has(row(d, ROW)));
      if (unheard.length > 0) options = unheard;
      options = options.map(([d, w]) => [d, recent.includes(row(d, SHORT_ROW)) ? w * 0.04 : w]);
    }
    last = make(weighted(random, options));
    roots.push(last.root);
    if (roots.length >= ROW) rows.add(roots.slice(-ROW).join());
    if (roots.length >= SHORT_ROW) recent.push(roots.slice(-SHORT_ROW).join());
    if (recent.length > SHORT_ROWS_APART) recent.shift();
    if (roots.length > ROW) roots.shift();
    return last;
  };
}

/** The notes of these pitch classes from `low` to `high`. */
export function ladder(classes: readonly number[], low: number, high: number): number[] {
  const found: number[] = [];
  for (let midi = low; midi <= high; midi++) if (classes.includes(midi % 12)) found.push(midi);
  return found;
}

export const nearest = (from: readonly number[], aim: number): number =>
  from.reduce((best, m) => (Math.abs(m - aim) < Math.abs(best - aim) ? m : best));

/**
 * The close position of a chord whose notes lie nearest to those before, so that every finger moves
 * as little as it can. `centre` keeps the hand from creeping up or down.
 */
export function voiceLead(
  tones: readonly number[],
  before: readonly number[] | null,
  centre: number,
): number[] {
  let best: number[] = [];
  let least = Infinity;
  for (let low = centre - 13; low <= centre + 7; low++) {
    if (!tones.includes(low % 12)) continue;
    const voicing = tones
      .map((pc) => low + ((((pc - low) % 12) + 12) % 12)) // prettier-ignore
      .sort((a, b) => a - b);
    const middle = voicing.reduce((sum, m) => sum + m, 0) / voicing.length;
    const cost =
      voicing.reduce((sum, m, i) => sum + Math.abs(m - (before?.[i] ?? m)), 0) +
      0.12 * (middle - centre) ** 2 +
      // A half tone at the bottom sounds muddy.
      ((voicing[1] as number) - low === 1 ? 3 : 0);
    if (cost < least) [best, least] = [voicing, cost];
  }
  return best;
}
