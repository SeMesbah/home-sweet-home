/** Which sound should be playing now, given the timer, the Listen button and guided breathing. */
import { FOCUS_PRESETS, type FocusPreset, type Mix, type Mood } from '../audio/mix';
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

function heard(channel: 'music' | 'rain') {
  return (
    settings: Settings,
    playing: Mood | null,
    waitingForClick: boolean,
    testPreset?: FocusPreset,
  ): boolean =>
    playing !== null &&
    !waitingForClick &&
    mixFor(settings, playing, testPreset).levels[channel] > 0;
}

/** Whether music can be heard: the gramophone plays along only then. */
export const musicHeard = heard('music');
/** Whether the rain can be heard: with changing weather it then rains around the house too. */
export const rainHeard = heard('rain');
