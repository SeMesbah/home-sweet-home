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

/** Whether music can be heard: the gramophone plays along only then. */
export function musicHeard(
  settings: Settings,
  playing: Mood | null,
  waitingForClick: boolean,
  testPreset?: FocusPreset,
): boolean {
  return (
    playing !== null && !waitingForClick && mixFor(settings, playing, testPreset).levels.music > 0
  );
}
