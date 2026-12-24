import { SOUND_VERSION, type FocusPreset } from '../audio/mix';
import { newId } from '../core/id';
import { seededRandom } from '../core/random';
import type { SoundTestRecord } from '../data/db';
import { mean, seedFrom } from './stats';

export const ROUNDS_EACH = 8;
export const TOTAL_ROUNDS = ROUNDS_EACH * 2;
const RESAMPLES = 10_000;

export type Verdict = 'tooEarly' | 'noClearDifference' | 'first' | 'second';

export interface SoundTestResult {
  counts: [number, number];
  means: [number | null, number | null];
  /** First average minus second. */
  gap: number | null;
  /** 90% bootstrap interval of the gap. */
  interval: [number, number] | null;
  verdict: Verdict;
}

export function newSoundTest(
  options: [FocusPreset, FocusPreset],
  now: number,
  random: () => number,
): SoundTestRecord {
  const order = Array.from({ length: TOTAL_ROUNDS }, (_, i): 0 | 1 => (i < ROUNDS_EACH ? 0 : 1));
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j] as 0 | 1, order[i] as 0 | 1];
  }
  return {
    id: newId(),
    createdAt: now,
    schemaVersion: 1,
    options,
    order,
    ratings: [],
    finishedAt: null,
    soundVersion: SOUND_VERSION,
  };
}

/** Null once all ratings are in, or after the test was stopped early. */
export function nextOption(test: SoundTestRecord): 0 | 1 | null {
  if (test.finishedAt !== null) return null;
  return test.order[test.ratings.length] ?? null;
}

export function addRating(test: SoundTestRecord, rating: number, now: number): SoundTestRecord {
  const option = nextOption(test);
  if (option === null || !Number.isInteger(rating) || rating < 1 || rating > 5) return test;
  const ratings = [...test.ratings, { at: now, option, rating }];
  return { ...test, ratings, finishedAt: ratings.length >= TOTAL_ROUNDS ? now : null };
}

export function stopSoundTest(test: SoundTestRecord, now: number): SoundTestRecord {
  return test.finishedAt === null ? { ...test, finishedAt: now } : test;
}

/**
 * Each side is resampled with one value fewer than it has. With only eight ratings a side, plain
 * resampling gives too narrow an interval and names winners that are not there.
 */
function bootstrap(a: number[], b: number[], random: () => number): [number, number] {
  const draw = (values: number[]) => {
    let sum = 0;
    for (let i = 1; i < values.length; i++)
      sum += values[Math.floor(random() * values.length)] as number;
    return sum / (values.length - 1);
  };
  const gaps = new Float64Array(RESAMPLES);
  for (let i = 0; i < RESAMPLES; i++) gaps[i] = draw(a) - draw(b);
  gaps.sort();
  return [
    gaps[Math.floor(RESAMPLES * 0.05)] as number,
    gaps[Math.ceil(RESAMPLES * 0.95) - 1] as number,
  ];
}

export function soundTestResult(test: SoundTestRecord): SoundTestResult {
  const side = (option: 0 | 1) =>
    test.ratings.filter((r) => r.option === option).map((r) => r.rating);
  const [a, b] = [side(0), side(1)];
  const means: SoundTestResult['means'] = [a.length ? mean(a) : null, b.length ? mean(b) : null];
  const gap = means[0] !== null && means[1] !== null ? means[0] - means[1] : null;
  const interval =
    a.length > 1 && b.length > 1 ? bootstrap(a, b, seededRandom(seedFrom(test.id))) : null;
  let verdict: Verdict = 'tooEarly';
  if (test.ratings.length >= TOTAL_ROUNDS && interval) {
    verdict = interval[0] > 0 ? 'first' : interval[1] < 0 ? 'second' : 'noClearDifference';
  }
  return { counts: [a.length, b.length], means, gap, interval, verdict };
}
