import { describe, expect, it } from 'vitest';
import type { Mood } from '../mood';
import { clockAt, fireAt, sofaMoves, starAt, STAR_STEP_MS, type Pose } from './rhythms';

const STEP = 10;
const HOUR = 3_600_000;
const EVENTS = ['blinkHer', 'blinkHim', 'turnHer', 'turnHim', 'sipHer', 'sipHim'] as const;

/** One hour, looked at every 10 ms: when each thing began and how long it lasted. */
function watch(pose: Pose) {
  const starts: Record<string, number[]> = {};
  const lasted: Record<string, number[]> = {};
  const together: string[] = [];
  let before: ReturnType<typeof sofaMoves> | undefined;
  for (let now = 0; now < HOUR; now += STEP) {
    const moves = sofaMoves(clockAt(now), pose);
    for (const name of EVENTS) {
      if (moves[name] && !before?.[name]) (starts[name] ??= []).push(now);
      if (!moves[name] && before?.[name]) {
        (lasted[name] ??= []).push(now - (starts[name]?.at(-1) ?? 0));
      }
    }
    for (const what of ['blink', 'turn', 'sip'] as const) {
      if (moves[`${what}Her`] && moves[`${what}Him`]) together.push(what);
    }
    before = moves;
  }
  return { starts, lasted, together };
}

const gaps = (times: number[] = []) => times.slice(1).map((t, i) => t - (times[i] ?? 0));

function expectWithin(values: number[] = [], low: number, high: number) {
  expect(values.length).toBeGreaterThan(10);
  expect(Math.min(...values)).toBeGreaterThanOrEqual(low - STEP);
  expect(Math.max(...values)).toBeLessThanOrEqual(high + STEP);
}

describe('the small movements on the sofa', () => {
  it('keeps blinks and page turns within their limits while reading', () => {
    const { starts, lasted, together } = watch('read');
    for (const name of ['blinkHer', 'blinkHim']) {
      expectWithin(gaps(starts[name]), 3000, 7000);
      expectWithin(lasted[name], 150, 150);
    }
    for (const name of ['turnHer', 'turnHim']) {
      expectWithin(gaps(starts[name]), 35_000, 70_000);
      expectWithin(lasted[name], 400, 400);
    }
    expect([starts.sipHer, starts.sipHim]).toEqual([undefined, undefined]);
    expect(together).toEqual([]);
  });

  it('sips in breaks', () => {
    const { starts, lasted, together } = watch('rest');
    for (const name of ['sipHer', 'sipHim']) {
      expectWithin(gaps(starts[name]), 20_000, 40_000);
      expectWithin(lasted[name], 1200, 1200);
    }
    expect(starts.turnHer ?? starts.turnHim).toBeUndefined();
    expect(together).toEqual([]);
  });

  it('gives her the mug and him the book', () => {
    const { starts } = watch('idle');
    expect([starts.turnHer, starts.sipHim]).toEqual([undefined, undefined]);
    expectWithin(starts.sipHer, 0, HOUR);
    expectWithin(starts.turnHim, 0, HOUR);
  });

  it('turns a page in two pictures and says how long nothing changes', () => {
    const seen: number[] = [];
    for (let now = 0; now < 120_000; now += 20) {
      const { turnHer } = sofaMoves(clockAt(now), 'read');
      if (turnHer !== seen.at(-1)) seen.push(turnHer);
    }
    expect(seen.slice(0, 4)).toEqual([0, 1, 2, 0]);
    for (const pose of ['read', 'rest', 'idle'] as const) {
      for (let now = 5; now < 200_000; now += 97) {
        const clock = clockAt(now);
        const moves = sofaMoves(clock, pose);
        expect(clock.holdMs).toBeGreaterThan(0);
        expect(sofaMoves(clockAt(now + clock.holdMs - 0.01), pose)).toEqual(moves);
      }
    }
  });
});

describe('the fire', () => {
  const state = (mood: Mood, calm = false, breath?: number) => ({ mood, calm, breath });

  it.each([
    ['focus', 900],
    ['rest', 400],
    ['idle', 900],
  ] as const)('goes up and down in %s, every %i ms', (mood, period) => {
    const changes: number[] = [];
    const order: number[] = [];
    for (let now = 0; now < 100_000; now += STEP) {
      const { step } = fireAt(state(mood), now);
      if (step !== order.at(-1)) {
        order.push(step);
        changes.push(now);
      }
    }
    expect(order.slice(0, 8)).toEqual([0, 1, 2, 1, 0, 1, 2, 1]);
    for (const gap of gaps(changes)) expect(Math.abs(gap - period)).toBeLessThanOrEqual(STEP);
    // never more than 3 changes within a second
    for (let i = 3; i < changes.length; i++) {
      expect((changes[i] ?? 0) - (changes[i - 3] ?? 0)).toBeGreaterThanOrEqual(1000);
    }
  });

  it('stands still when calm, and only guided breathing moves it then', () => {
    for (let now = 0; now < 10_000; now += 730) {
      expect(fireAt(state('rest', true), now)).toEqual({ step: 1, low: false, holdMs: Infinity });
    }
    expect([0, 0.5, 1].map((b) => fireAt(state('rest', true, b), 1234).step)).toEqual([0, 1, 2]);
  });

  it('is only embers when nothing runs and nobody breathes with it', () => {
    expect(fireAt(state('idle'), 0).low).toBe(true);
    expect(fireAt(state('idle', false, 0.5), 0).low).toBe(false);
    expect(fireAt(state('focus'), 0).low).toBe(false);
  });
});

describe('the shooting star', () => {
  it('falls every few minutes, in five pictures of at least 334 ms', () => {
    const starts: number[] = [];
    let before: number | undefined;
    for (let now = 0; now < 3_600_000; now += 20) {
      const step = starAt(clockAt(now));
      if (step !== undefined && before === undefined) starts.push(now);
      if (step !== before && step !== undefined) expect(step).toBe((before ?? -1) + 1);
      before = step;
    }
    expect(STAR_STEP_MS).toBeGreaterThan(333);
    expect(starts.length).toBeGreaterThan(10);
    for (const [i, at] of starts.slice(1).entries()) {
      expect(at - (starts[i] ?? 0)).toBeGreaterThan(60_000);
    }
  });
});
