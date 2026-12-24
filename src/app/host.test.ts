import { afterEach, expect, test, vi } from 'vitest';
import { IDLE, type TimerState } from '../core/timer/timer';
import { followSession, inApp } from './host';

const focus: TimerState = {
  phase: 'focus',
  round: 1,
  phaseEndsAt: 5000,
  pausedRemainingMs: null,
  extensionsUsed: 0,
};

afterEach(() => vi.unstubAllGlobals());

test('a browser is not an app, and nothing is followed there', () => {
  vi.stubGlobal('window', {});
  expect(inApp()).toBe(false);
  const subscribe = vi.fn();
  followSession(subscribe, () => IDLE);
  expect(subscribe).not.toHaveBeenCalled();
});

test('the app hears of each change of the session once', () => {
  const post = vi.fn<(message: string) => void>();
  vi.stubGlobal('window', { sweetHome: { post } });
  let timer: TimerState = IDLE;
  let changed = () => {};
  followSession(
    (listener) => (changed = listener),
    () => timer,
  );
  const steps: TimerState[] = [IDLE, focus, focus, { ...focus, pausedRemainingMs: 9 }, IDLE];
  for (const step of steps) {
    timer = step;
    changed();
  }
  expect(post.mock.calls.map(([message]) => JSON.parse(message).session)).toEqual([
    { title: 'Focus', endsAt: 5000 },
    { title: 'Paused', endsAt: null },
    null,
  ]);
});
