import { describe, expect, it } from 'vitest';
import { seededRandom } from '../core/random';
import type { SoundTestRecord } from '../data/db';
import { addRating, newSoundTest, nextOption, soundTestResult, stopSoundTest } from './soundTest';

const start = (seed: number) => newSoundTest(['rainyLibrary', 'silence'], 1000, seededRandom(seed));

/** Rates all 16 rounds, with `lift` added to the first sound. */
function rateAll(seed: number, lift: number): SoundTestRecord {
  const random = seededRandom(seed + 5000);
  let test = start(seed);
  for (let option = nextOption(test); option !== null; option = nextOption(test)) {
    const value = 3 + (option === 0 ? lift : 0) + (random() + random() + random() - 1.5) * 1.6;
    test = addRating(test, Math.min(5, Math.max(1, Math.round(value))), 2000);
  }
  return test;
}

describe('sound test', () => {
  it('gives each sound eight rounds in mixed order', () => {
    const orders = new Set<string>();
    for (let seed = 0; seed < 20; seed++) {
      const { order } = start(seed);
      expect(order.filter((o) => o === 0)).toHaveLength(8);
      expect(order).toHaveLength(16);
      orders.add(order.join(''));
    }
    expect(orders.size).toBeGreaterThan(18);
  });

  it('adds ratings without changing the old record, and finishes at 16', () => {
    const test = start(1);
    const next = addRating(test, 4, 5);
    expect(test.ratings).toEqual([]);
    expect(next.ratings).toEqual([{ at: 5, option: test.order[0], rating: 4 }]);
    expect(addRating(test, 6, 5)).toBe(test);
    const done = rateAll(2, 0);
    expect(done.finishedAt).toBe(2000);
    expect(nextOption(done)).toBeNull();
    expect(addRating(done, 3, 9)).toBe(done);
    expect(nextOption(stopSoundTest(next, 9))).toBeNull();
  });

  it('names no winner before all 16 ratings', () => {
    let test = start(3);
    for (let i = 0; i < 15; i++) test = addRating(test, nextOption(test) === 0 ? 5 : 1, i);
    expect(soundTestResult(test).verdict).toBe('tooEarly');
    test = addRating(test, nextOption(test) === 0 ? 5 : 1, 16);
    expect(soundTestResult(test)).toMatchObject({ verdict: 'first', gap: 4, counts: [8, 8] });
    expect(soundTestResult(test)).toEqual(soundTestResult(test));
  });

  it('usually finds a true difference and rarely invents one', () => {
    const runs = 300;
    const rate = (lift: number) => {
      let named = 0;
      for (let seed = 0; seed < runs; seed++) {
        const { verdict } = soundTestResult(rateAll(seed, lift));
        if (verdict === 'first' || verdict === 'second') named++;
      }
      return named / runs;
    };
    const [none, clear, small] = [rate(0), rate(1.2), rate(0.5)];
    console.log(`winner named: no difference ${none}, 1.2 points ${clear}, 0.5 points ${small}`);
    expect(none).toBeLessThanOrEqual(0.14);
    expect(clear).toBeGreaterThan(0.85);
  }, 120_000);
});
