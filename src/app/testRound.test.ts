import { describe, expect, it } from 'vitest';
import { FOCUS_PRESETS } from '../audio/mix';
import { seededRandom } from '../core/random';
import { DEFAULT_SETTINGS } from '../data/db';
import { addRating, newSoundTest } from '../insights/soundTest';
import { mixFor } from './sound';
import { testRound } from './testRound';

describe('sound test rounds', () => {
  const test = newSoundTest(['fireside', 'quietHum'], 1, seededRandom(3));

  it('plays the assigned preset in focus only and keeps the saved choice', () => {
    const round = testRound(test);
    const preset = test.options[test.order[0] ?? 0];
    expect(round).toEqual({ testId: test.id, preset, rated: false });
    expect(mixFor(DEFAULT_SETTINGS, 'focus', preset)).toBe(FOCUS_PRESETS[preset]);
    expect(mixFor(DEFAULT_SETTINGS, 'rest', preset)).toBe(DEFAULT_SETTINGS.breakMix);
    expect(mixFor(DEFAULT_SETTINGS, 'focus')).toBe(DEFAULT_SETTINGS.focusMix);
  });

  it('repeats the option of a skipped rating and moves on after a rating', () => {
    expect(testRound(test)).toEqual(testRound(test));
    let rated = test;
    for (let i = 0; i < 16; i++) {
      expect(testRound(rated)?.preset).toBe(test.options[test.order[i] ?? 0]);
      rated = addRating(rated, 4, i + 2);
    }
    expect(testRound(rated)).toBeNull();
    expect(testRound(undefined)).toBeNull();
  });
});
