import { describe, expect, it } from 'vitest';
import type { Mood, SceneState } from '../mood';
import { stillAt, type Still } from './still';

const state = (mood: Mood, more: Partial<SceneState> = {}): SceneState => ({
  mood,
  calm: false,
  endingSoon: false,
  raining: false,
  music: false,
  ...more,
});

const STEP = 10;
const HOUR = 3_600_000;
const EVENTS = ['blinkHer', 'blinkHim', 'turnHer', 'turnHim', 'sipHer', 'sipHim'] as const;

/** One hour, looked at every 10 ms: when each thing began and how long it lasted. */
function watch(mood: Mood) {
  const starts: Record<string, number[]> = {};
  const lasted: Record<string, number[]> = {};
  const together: string[] = [];
  const fire: number[] = [];
  const jumps: number[] = [];
  const steam: number[] = [];
  let before: Still | undefined;
  const begin = (name: string, now: number) => (starts[name] ??= []).push(now);
  const end = (name: string, now: number) =>
    (lasted[name] ??= []).push(now - (starts[name]?.at(-1) ?? 0));
  for (let now = 0; now < HOUR; now += STEP) {
    const still = stillAt(state(mood), now);
    const sits = still.cat.pose === 'sit';
    const sat = before?.cat.pose === 'sit';
    if (sits && !sat) begin('sit', now);
    if (!sits && sat) end('sit', now);
    for (const name of EVENTS) {
      if (still[name] && !before?.[name]) begin(name, now);
      if (!still[name] && before?.[name]) end(name, now);
    }
    for (const what of ['blink', 'turn', 'sip'] as const) {
      if (still[`${what}Her`] && still[`${what}Him`]) together.push(what);
    }
    if (before && still.fire.step !== before.fire.step) fire.push(now);
    if (before && Math.abs(still.fire.step - before.fire.step) > 1) jumps.push(now);
    if (before && still.steam !== before.steam) steam.push(now);
    before = still;
  }
  return { starts, lasted, together, fire, jumps, steam };
}

const gaps = (times: number[] = []) => times.slice(1).map((t, i) => t - (times[i] ?? 0));

function expectWithin(values: number[] = [], low: number, high: number) {
  expect(values.length).toBeGreaterThan(10);
  expect(Math.min(...values)).toBeGreaterThanOrEqual(low - STEP);
  expect(Math.max(...values)).toBeLessThanOrEqual(high + STEP);
}

describe('stillAt', () => {
  it('keeps blinks and page turns within their limits while reading', () => {
    const { starts, lasted, together, fire, jumps, steam } = watch('focus');
    for (const name of ['blinkHer', 'blinkHim']) {
      expectWithin(gaps(starts[name]), 3000, 7000);
      expectWithin(lasted[name], 150, 150);
    }
    for (const name of ['turnHer', 'turnHim']) {
      expectWithin(gaps(starts[name]), 35_000, 70_000);
      expectWithin(lasted[name], 400, 400);
    }
    expect([starts.sipHer, starts.sipHim, starts.sit]).toEqual([undefined, undefined, undefined]);
    expect(together).toEqual([]);
    expectWithin(gaps(fire), 900, 900);
    expect(jumps).toEqual([]);
    expectWithin(gaps(steam), 500, 500);
  });

  it('sips in breaks, with a quicker but never hasty fire and a cat that sits up', () => {
    const { starts, lasted, together, fire } = watch('rest');
    for (const name of ['sipHer', 'sipHim']) {
      expectWithin(gaps(starts[name]), 20_000, 40_000);
      expectWithin(lasted[name], 1200, 1200);
    }
    expectWithin(lasted.sit, 20_000, 60_000);
    expect(starts.turnHer ?? starts.turnHim).toBeUndefined();
    expect(together).toEqual([]);
    expectWithin(gaps(fire), 400, 400);
    // never more than 3 changes within a second
    for (let i = 3; i < fire.length; i++) {
      expect((fire[i] ?? 0) - (fire[i - 3] ?? 0)).toBeGreaterThanOrEqual(1000);
    }
  });

  it('gives her the mug and him the book when nothing runs', () => {
    const { starts, lasted } = watch('idle');
    expect([starts.turnHer, starts.sipHim]).toEqual([undefined, undefined]);
    expectWithin(starts.sipHer, 0, HOUR);
    expectWithin(starts.turnHim, 0, HOUR);
    expectWithin(lasted.sit, 20_000, 60_000);
  });

  it('turns a page in two pictures', () => {
    const seen: number[] = [];
    for (let now = 0; now < 120_000; now += 20) {
      const { turnHer } = stillAt(state('focus'), now);
      if (turnHer !== seen.at(-1)) seen.push(turnHer);
    }
    expect(seen.slice(0, 4)).toEqual([0, 1, 2, 0]);
  });

  it('says how long nothing changes', () => {
    const what = ({ holdMs, ...rest }: Still) => (void holdMs, JSON.stringify(rest));
    for (const mood of ['focus', 'rest', 'idle'] as const) {
      for (let now = 5; now < 200_000; now += 997) {
        const still = stillAt(state(mood), now);
        expect(still.holdMs).toBeGreaterThan(0);
        expect(what(stillAt(state(mood), now + still.holdMs - 0.01))).toBe(what(still));
      }
    }
  });

  it('takes the pose from the mood and lets the sleeping cat breathe in 3.5 s', () => {
    const moods = ['focus', 'rest', 'idle'] as const;
    expect(moods.map((m) => stillAt(state(m), 0).pose)).toEqual(['read', 'rest', 'idle']);
    const breaths = [0, 1750, 3500].map((now) => stillAt(state('focus'), now).cat.breath);
    expect(breaths).toEqual([false, true, false]);
  });

  it('holds one picture per mood with less movement, with the cat asleep', () => {
    for (const mood of ['focus', 'rest', 'idle'] as const) {
      const first = stillAt(state(mood, { calm: true }), 0);
      expect(first.holdMs).toBe(Infinity);
      expect(first.cat.pose).toBe('sleep');
      expect(EVENTS.some((name) => first[name])).toBe(false);
      for (let now = 0; now < 250_000; now += 730) {
        expect(stillAt(state(mood, { calm: true }), now)).toEqual(first);
      }
    }
  });

  it('lets only guided breathing move the fire when calm', () => {
    const at = (breath: number) => stillAt(state('rest', { calm: true, breath }), 1234);
    expect([at(0).fire.step, at(0.5).fire.step, at(1).fire.step]).toEqual([0, 1, 2]);
    expect({ ...at(1), fire: at(0).fire }).toEqual(at(0));
  });

  it('has embers only when nothing runs and nobody breathes with the fire', () => {
    expect(stillAt(state('idle'), 0).fire.low).toBe(true);
    expect(stillAt(state('idle', { breath: 0.5 }), 0).fire.low).toBe(false);
    expect(stillAt(state('focus'), 0).fire.low).toBe(false);
    expect(stillAt(state('rest', { calm: true }), 5000).fire.step).toBe(1);
  });

  it('gives the same answer for the same time', () => {
    expect(stillAt(state('rest'), 987_654)).toEqual(stillAt(state('rest'), 987_654));
  });
});
