import { describe, expect, it } from 'vitest';
import { PRESETS, IDLE, pause, start } from '../core/timer/timer';
import { DEFAULT_SETTINGS } from '../data/db';
import { mixFor, soundNow } from './sound';

describe('which sound plays', () => {
  const focus = start(PRESETS.classic, 0).state;

  it('follows the timer, and the Listen button only when nothing runs', () => {
    expect(soundNow(IDLE, null)).toBeNull();
    expect(soundNow(IDLE, 'rest')).toBe('rest');
    expect(soundNow(focus, 'rest')).toBe('focus');
    expect(soundNow(pause(focus, 10).state, 'rest')).toBeNull();
    expect(mixFor(DEFAULT_SETTINGS, 'focus')).toBe(DEFAULT_SETTINGS.focusMix);
  });

  it('stays calm during guided breathing, paused or not', () => {
    expect(soundNow(pause(focus, 10).state, null, true)).toBe('rest');
    expect(soundNow(IDLE, null, true)).toBe('rest');
  });
});
