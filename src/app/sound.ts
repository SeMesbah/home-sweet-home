/** Which sound should be playing now, given the timer, the Listen button and guided breathing. */
import { FOCUS_PRESETS, type Channel, type FocusPreset, type Mix, type Mood } from '../audio/mix';
import type { TimerState } from '../core/timer/timer';
import type { Settings } from '../data/db';

export function soundNow(
  timer: TimerState,
  listening: Mood | null,
  breathing = false,
): Mood | null {
  // Breathing pauses the timer, but a sudden silence would be the opposite of calming.
  if (breathing) return 'rest';
  if (timer.phase === 'idle') return listening;
  if (timer.pausedRemainingMs !== null) return null;
  return timer.phase === 'focus' ? 'focus' : 'rest';
}

/** A running sound test decides what focus sounds like. */
export function mixFor(settings: Settings, mood: Mood, testPreset?: FocusPreset): Mix {
  if (mood === 'rest') return settings.breakMix;
  return testPreset ? FOCUS_PRESETS[testPreset] : settings.focusMix;
}

function heard(...channels: Channel[]) {
  return (
    settings: Settings,
    playing: Mood | null,
    waitingForClick: boolean,
    testPreset?: FocusPreset,
  ): boolean =>
    playing !== null &&
    !waitingForClick &&
    channels.some((channel) => mixFor(settings, playing, testPreset).levels[channel] > 0);
}

/** Whether music can be heard: the gramophone plays along only then. */
export const musicHeard = heard('music', 'beats', 'jazz', 'songs');
const rainHeard = heard('rain');
const snowHeard = heard('snow');

/** The weather that can be heard: with changing weather it is like that around the house too. */
export const weatherHeard = (...now: Parameters<typeof rainHeard>): 'rain' | 'snow' | null =>
  rainHeard(...now) ? 'rain' : snowHeard(...now) ? 'snow' : null;

/** Whether the preset "Late night" can be heard: the house is then darker and the couple sleepier. */
export function lateNightHeard(
  settings: Settings,
  playing: Mood | null,
  waitingForClick: boolean,
  testPreset?: FocusPreset,
): boolean {
  if (playing === null || waitingForClick) return false;
  const preset =
    playing === 'rest' ? settings.breakMix.preset : (testPreset ?? settings.focusMix.preset);
  return preset === 'lateNight';
}
