import { describe, expect, it } from 'vitest';
import { PRESETS, IDLE, pause, start } from '../core/timer/timer';
import { REST_PRESETS, type RestPreset } from '../audio/mix';
import { DEFAULT_SETTINGS, type Settings } from '../data/db';
import { lateNightHeard, mixFor, musicHeard, soundNow, weatherHeard } from './sound';

describe('which sound plays', () => {
  const focus = start(PRESETS.classic, 0).state;

  it('follows the timer, and the Listen button only when nothing runs', () => {
    expect(soundNow(IDLE, null)).toBeNull();
    expect(soundNow(IDLE, 'rest')).toBe('rest');
    expect(soundNow(focus, 'rest')).toBe('focus');
    expect(soundNow(pause(focus, 10).state, 'rest')).toBeNull();
    expect(mixFor(DEFAULT_SETTINGS, 'focus')).toBe(DEFAULT_SETTINGS.focusMix);
  });

  it('hears music only when the playing mix has some and no click is missing', () => {
    const resting = (preset: RestPreset): Settings => ({
      ...DEFAULT_SETTINGS,
      breakMix: { preset, ...REST_PRESETS[preset] },
    });
    expect(musicHeard(resting('firesideMusic'), 'rest', false)).toBe(true);
    expect(musicHeard(resting('firesideMusic'), 'rest', true)).toBe(false);
    expect(musicHeard(resting('firesideMusic'), null, false)).toBe(false);
    expect(musicHeard(resting('silence'), 'rest', false)).toBe(false);
    // a sound test decides what focus sounds like
    expect(musicHeard(DEFAULT_SETTINGS, 'focus', false, 'quietHum')).toBe(false);
    expect(musicHeard(DEFAULT_SETTINGS, 'focus', false, 'musicOnly')).toBe(true);
  });

  it('knows when Late night can be heard, and counts its beats as music', () => {
    const night: Settings = {
      ...DEFAULT_SETTINGS,
      breakMix: { preset: 'lateNight', ...REST_PRESETS.lateNight },
    };
    for (const heard of [lateNightHeard, musicHeard]) {
      expect(heard(night, 'rest', false)).toBe(true);
      expect(heard(night, 'rest', true)).toBe(false);
      expect(heard(night, null, false)).toBe(false);
    }
    expect(weatherHeard(night, 'rest', false)).toBe('rain');
    expect(weatherHeard(night, 'rest', true)).toBe(null);
    expect(weatherHeard(night, 'focus', false, 'quietSnow')).toBe('snow');
    expect(weatherHeard(night, 'focus', false, 'quietHum')).toBe(null);
    expect(lateNightHeard(night, 'focus', false)).toBe(false);
    expect(lateNightHeard(night, 'focus', false, 'lateNight')).toBe(true);
    // A mix of one's own is not the preset, however alike they are.
    const mine: Settings = { ...night, breakMix: { ...night.breakMix, preset: 'custom' } };
    expect(lateNightHeard(mine, 'rest', false)).toBe(false);
  });

  it('stays calm during guided breathing, paused or not', () => {
    expect(soundNow(pause(focus, 10).state, null, true)).toBe('rest');
    expect(soundNow(IDLE, null, true)).toBe('rest');
  });
});
