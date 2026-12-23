import { describe, expect, it } from 'vitest';
import { seededRandom } from '../core/random';
import type { CheckInRecord, SessionRecord } from '../data/db';
import { findPatterns, type FamilyResult } from './patterns';
import { holm, permutationP, signFlipP } from './stats';
import { weekFacts } from './weekly';

const TOPICS = ['work', 'people', 'health', 'money', 'nothing'] as const;
const KINDS = ['focus', 'tension', 'caffeine', 'topic', 'topic'] as const;
const clamp = (value: number) => Math.min(10, Math.max(0, Math.round(value)));

/** Sixty days of break check-ins. `planted` adds the patterns that the tests look for. */
function sixtyDays(seed: number, planted: boolean): CheckInRecord[] {
  const random = seededRandom(seed);
  const pick = <T>(from: readonly T[]) => from[Math.floor(random() * from.length)] as T;
  const records: CheckInRecord[] = [];
  let n = 0;
  const id = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
  for (let day = 0; day < 60; day++) {
    // Some days are simply worse than others, in random data too.
    const mood = (random() - 0.5) * 3;
    const badNight = random() < 0.35;
    for (const [i, hour] of [9, 13, 18, 22].entries()) {
      if (random() < 0.2) continue;
      const createdAt = new Date(2026, 0, 1 + day, hour, Math.floor(random() * 50)).getTime();
      const kind = i === 0 ? 'sleep' : pick(KINDS);
      const extra: CheckInRecord['extra'] =
        kind === 'topic'
          ? { kind, value: pick(TOPICS) }
          : {
              kind,
              value:
                kind === 'sleep' && planted ? (badNight ? 1 : 5) : 1 + Math.floor(random() * 5),
            };
      let anxiety = 4 + mood + (random() - 0.5) * 4;
      if (planted) {
        if (hour === 18) anxiety += 2.5;
        if (badNight) anxiety += 2;
        if (extra.kind === 'topic' && extra.value === 'work') anxiety += 3;
      }
      const start: CheckInRecord = {
        id: id(),
        createdAt,
        schemaVersion: 1,
        moment: 'breakStart',
        pairId: null,
        anxiety: clamp(anxiety),
        energy: 3,
        extra,
        note: '',
      };
      records.push(start);
      if (random() < 0.6) {
        const change = planted ? -1.5 : 0;
        records.push({
          ...start,
          id: id(),
          createdAt: createdAt + 300_000,
          moment: 'breakEnd',
          pairId: start.id,
          extra: null,
          anxiety: clamp(start.anxiety + change + (random() - 0.5) * 3),
        });
      }
    }
  }
  return records;
}

const found = (results: FamilyResult[]) =>
  results.flatMap((r) => r.patterns.map((p) => `${p.family}:${p.key}`));

describe('patterns', () => {
  it('finds what was planted in 60 days of entries', () => {
    const results = findPatterns(sixtyDays(1, true));
    expect(found(results)).toEqual(
      expect.arrayContaining(['breaks:', 'dayPart:evening', 'topic:work', 'sleep:']),
    );
    const evening = results.flatMap((r) => r.patterns).find((p) => p.key === 'evening');
    expect(evening && evening.inside - evening.outside).toBeGreaterThan(1.5);
  });

  it('finds the planted patterns in most sets of 60 days', () => {
    const planted = ['breaks:', 'dayPart:evening', 'topic:work', 'sleep:'];
    const hits = planted.map(() => 0);
    for (let seed = 1; seed <= 50; seed++) {
      const names = found(findPatterns(sixtyDays(seed, true)));
      planted.forEach((name, i) => (hits[i] = (hits[i] ?? 0) + (names.includes(name) ? 1 : 0)));
    }
    console.log(`planted patterns found in 50 sets: ${planted.map((n, i) => `${n}${hits[i]}`)}`);
    for (const count of hits) expect(count).toBeGreaterThan(25);
  }, 120_000);

  it('keeps false patterns at about 5% of random data sets', () => {
    const runs = 400;
    let withAny = 0;
    for (let seed = 100; seed < 100 + runs; seed++)
      if (found(findPatterns(sixtyDays(seed, false))).length) withAny++;
    console.log(`random data sets with any pattern: ${withAny} of ${runs}`);
    expect(withAny / runs).toBeLessThanOrEqual(0.065);
  }, 300_000);

  it('asks for more entries instead of guessing', () => {
    const results = findPatterns(sixtyDays(2, true).slice(0, 6));
    expect(found(results)).toEqual([]);
    for (const result of results) {
      expect(result.status).toBe('needsMore');
      expect(result.missing).toBeGreaterThan(0);
    }
    expect(findPatterns([]).find((r) => r.family === 'breaks')?.missing).toBe(5);
  });

  it('does not take many entries of one day for many days', () => {
    const base = sixtyDays(3, false).filter((r) => r.moment === 'breakStart');
    const oneBadDay = Array.from({ length: 30 }, (_, i) => ({
      ...(base[0] as CheckInRecord),
      id: `10000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
      createdAt: new Date(2026, 4, 5, 10, i).getTime(),
      anxiety: 10,
      extra: null,
    }));
    expect(found(findPatterns([...base, ...oneBadDay]))).toEqual([]);
  });
});

describe('statistics', () => {
  it('gives small p values only for real gaps', () => {
    expect(permutationP([8, 9, 8, 9, 8], [1, 2, 1, 2, 1], seededRandom(1))).toBeLessThan(0.02);
    expect(permutationP([1, 2, 3, 4, 5], [1, 2, 3, 4, 5], seededRandom(1))).toBe(1);
    expect(signFlipP([-2, -1, -2, -3, -2, -1, -2, -2], seededRandom(1))).toBeLessThan(0.02);
  });

  it('corrects for the number of comparisons', () => {
    expect(holm([0.04])).toEqual([true]);
    expect(holm([0.04, 0.6])).toEqual([false, false]);
    expect(holm([0.03, 0.001, 0.02])).toEqual([true, true, true]);
  });
});

describe('the week', () => {
  it('counts the past seven days only', () => {
    const now = new Date(2026, 2, 10, 12).getTime();
    const session = (day: number) =>
      ({
        createdAt: new Date(2026, 2, day, 9).getTime(),
        type: 'focus',
        outcome: 'completed',
        actualMs: 1_500_000,
      }) as SessionRecord;
    const facts = weekFacts([session(3), session(4), session(10)], [], now);
    expect(facts.focusMinutes).toBe(50);
    expect(facts.focusDays).toBe(2);
    expect(facts.anxiety).toBeNull();
    expect(facts.days).toHaveLength(7);
  });
});
