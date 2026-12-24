import { expect, test } from 'vitest';
import type { NookState } from './nook';
import { isQuiet } from './offline';

const quiet = {
  status: 'ready',
  view: { timer: { phase: 'idle' } },
  breather: null,
  checkIn: null,
  askFocus: false,
  listening: null,
  floating: null,
} as unknown as NookState;

test('a new version may take over while nothing runs, and in a tab that runs nothing', () => {
  expect(isQuiet(quiet)).toBe(true);
  expect(isQuiet({ ...quiet, status: 'otherTab' })).toBe(true);
});

test.each<[string, object]>([
  ['before the app is ready', { status: 'loading' }],
  ['during a session', { view: { timer: { phase: 'focus' } } }],
  ['while breathing', { breather: { step: 'breathing' } }],
  ['with an open check-in', { checkIn: {} }],
  ['with the question after a test round', { askFocus: true }],
  ['while a sound is tried', { listening: 'focus' }],
  ['while the floating window is open', { floating: {} }],
])('it waits %s', (_, change) => {
  expect(isQuiet({ ...quiet, ...change } as NookState)).toBe(false);
});
