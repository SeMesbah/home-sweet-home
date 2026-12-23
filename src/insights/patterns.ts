import { seededRandom } from '../core/random';
import type { CheckInRecord } from '../data/db';
import { holm, mean, permutationP, seedFrom, signFlipP } from './stats';

/** A pattern is only looked for with this many entries on each side. */
export const MIN_SIDE = 5;

export const DAY_PARTS = ['morning', 'afternoon', 'evening', 'night'] as const;
export type DayPart = (typeof DAY_PARTS)[number];
export const TOPICS = ['work', 'people', 'health', 'money', 'nothing'] as const;
export const FAMILIES = [
  'breaks',
  'breathing',
  'dayPart',
  'weekday',
  'topic',
  'sleep',
  'caffeine',
  'tension',
] as const;
export type Family = (typeof FAMILIES)[number];

export interface Pattern {
  family: Family;
  /** Which part of the day, weekday (0 is Sunday) or topic. Empty for the other families. */
  key: string;
  /** Average anxiety in the group, and in what it is compared with. */
  inside: number;
  outside: number;
  insideCount: number;
  outsideCount: number;
}

export interface FamilyResult {
  family: Family;
  status: 'found' | 'nothingClear' | 'needsMore';
  patterns: Pattern[];
  /** Entries the comparisons rest on, or pairs for breaks and breathing. */
  count: number;
  /** How many more are needed before the first comparison can be made. */
  missing: number;
}

export function dayPart(time: number): DayPart {
  const hour = new Date(time).getHours();
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  return hour >= 17 && hour < 22 ? 'evening' : 'night';
}

const dayKey = (time: number) => new Date(time).toDateString();

interface Entry {
  day: string;
  value: number;
}

interface Comparison {
  pattern: Pattern;
  missing: number;
  /** Null while there is too little to test. */
  test: ((alpha: number) => number) | null;
}

const distinctDays = (entries: Entry[]) => new Set(entries.map((e) => e.day)).size;

/**
 * Entries of one day are alike, so one average per day goes into the test. Without this a single
 * bad Tuesday with five entries would look like five bad Tuesdays.
 */
function dailyMeans(entries: Entry[]): number[] {
  const days = new Map<string, number[]>();
  for (const { day, value } of entries) days.set(day, [...(days.get(day) ?? []), value]);
  return [...days.values()].map(mean);
}

function compare(family: Family, key: string, inside: Entry[], outside: Entry[]): Comparison {
  const short = (side: Entry[]) =>
    Math.max(0, MIN_SIDE - side.length, MIN_SIDE - distinctDays(side));
  const missing = short(inside) + short(outside);
  const average = (side: Entry[]) => (side.length ? mean(side.map((e) => e.value)) : 0);
  const pattern = {
    family,
    key,
    inside: average(inside),
    outside: average(outside),
    insideCount: inside.length,
    outsideCount: outside.length,
  };
  const test = missing
    ? null
    : (alpha: number) =>
        permutationP(
          dailyMeans(inside),
          dailyMeans(outside),
          seededRandom(seedFrom(`${family}-${key}`)),
          alpha,
        );
  return { pattern, missing, test };
}

/** Before and after: the earlier side is `inside`, the follow-up is `outside`. */
function comparePairs(
  family: 'breaks' | 'breathing',
  checkIns: CheckInRecord[],
  moment: CheckInRecord['moment'],
): Comparison {
  const byId = new Map(checkIns.map((c) => [c.id, c]));
  const used = new Set<string>();
  const pairs = checkIns.flatMap((after) => {
    const before = after.pairId ? byId.get(after.pairId) : undefined;
    if (after.moment !== moment || !before || used.has(before.id)) return [];
    used.add(before.id);
    return [[before.anxiety, after.anxiety] as const];
  });
  const missing = Math.max(0, MIN_SIDE - pairs.length);
  return {
    pattern: {
      family,
      key: '',
      inside: pairs.length ? mean(pairs.map((p) => p[0])) : 0,
      outside: pairs.length ? mean(pairs.map((p) => p[1])) : 0,
      insideCount: pairs.length,
      outsideCount: pairs.length,
    },
    missing,
    test: missing
      ? null
      : (alpha) =>
          signFlipP(
            pairs.map(([before, after]) => after - before),
            seededRandom(seedFrom(family)),
            alpha,
          ),
  };
}

export function findPatterns(records: CheckInRecord[]): FamilyResult[] {
  const checkIns = [...records].sort((a, b) => a.createdAt - b.createdAt);
  // Only the random break check-ins, and only the first of a pair. "I'm anxious now" is picked at a
  // bad moment on purpose, and a follow-up repeats its partner; both would bend the comparisons.
  const plain = checkIns.filter(
    (c) => (c.moment === 'breakStart' || c.moment === 'breakEnd') && c.pairId === null,
  );
  const entry = (c: CheckInRecord): Entry => ({ day: dayKey(c.createdAt), value: c.anxiety });
  const split = (
    family: Family,
    key: string,
    pool: CheckInRecord[],
    is: (c: CheckInRecord) => boolean,
  ) => compare(family, key, pool.filter(is).map(entry), pool.filter((c) => !is(c)).map(entry));

  const withExtra = (kind: string) => plain.filter((c) => c.extra?.kind === kind);
  const topics = withExtra('topic');
  const scale = (family: 'caffeine' | 'tension' | 'sleep', high: boolean) => {
    // Sleep is one night, so one answer speaks for every entry of that day.
    const answers = new Map(
      withExtra(family).map((c) => [
        family === 'sleep' ? dayKey(c.createdAt) : c.id,
        Number(c.extra?.value),
      ]),
    );
    const answer = (c: CheckInRecord) =>
      answers.get(family === 'sleep' ? dayKey(c.createdAt) : c.id);
    const pool = plain.filter((c) => (answer(c) ?? 3) !== 3);
    return split(family, '', pool, (c) => (answer(c) as number) > 3 === high);
  };

  const comparisons: Comparison[] = [
    comparePairs('breaks', checkIns, 'breakEnd'),
    comparePairs('breathing', checkIns, 'afterBreathing'),
    ...DAY_PARTS.map((part) => split('dayPart', part, plain, (c) => dayPart(c.createdAt) === part)),
    ...[1, 2, 3, 4, 5, 6, 0].map((day) =>
      split('weekday', String(day), plain, (c) => new Date(c.createdAt).getDay() === day),
    ),
    ...TOPICS.map((topic) => split('topic', topic, topics, (c) => c.extra?.value === topic)),
    // Poor sleep (low answers), much caffeine and much tension (high answers) against the other end.
    scale('sleep', false),
    scale('caffeine', true),
    scale('tension', true),
  ];

  const tested = comparisons.filter((c) => c.test);
  // Holm never asks for less than the last step's alpha, so a test may stop once it is above 5%.
  const survives = holm(tested.map((c) => c.test?.(0.05) ?? 1));
  const found = new Set(tested.filter((_, i) => survives[i]).map((c) => c.pattern));

  return FAMILIES.map((family) => {
    const own = comparisons.filter((c) => c.pattern.family === family);
    // Largest gap first.
    const patterns = own
      .map((c) => c.pattern)
      .filter((p) => found.has(p))
      .sort((a, b) => Math.abs(b.inside - b.outside) - Math.abs(a.inside - a.outside));
    const ready = own.filter((c) => c.test);
    return {
      family,
      status: patterns.length ? 'found' : ready.length ? 'nothingClear' : 'needsMore',
      patterns,
      count:
        Math.max(...own.map((c) => c.pattern.insideCount + c.pattern.outsideCount)) /
        (family === 'breaks' || family === 'breathing' ? 2 : 1),
      missing: ready.length ? 0 : Math.min(...own.map((c) => c.missing)),
    };
  });
}
