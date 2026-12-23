/** Decides which breaks get a check-in. Pure: the same seed always gives the same answer. */
import { seededRandom } from '../core/random';
import type { TimerState } from '../core/timer/timer';

export const CHECKINS_PER_DAY = 4;
/** A finished check-in is followed up this long before the break ends. */
export const FOLLOW_UP_SECONDS = 40;

export type Question = 'focus' | 'tension' | 'sleep' | 'caffeine' | 'topic';
const LATER: readonly Question[] = ['focus', 'tension', 'caffeine', 'topic'];

/** Returns the rotating question for this break, or null when there is no check-in. */
export function planCheckIn(
  phase: TimerState['phase'],
  shownToday: number,
  seed: number,
): Question | null {
  if (phase !== 'break' && phase !== 'longBreak') return null;
  if (shownToday >= CHECKINS_PER_DAY) return null;
  const random = seededRandom(seed);
  if (random() >= 0.5) return null;
  // Last night's sleep only makes sense to ask once a day.
  if (shownToday === 0) return 'sleep';
  return LATER[Math.floor(random() * LATER.length)] as Question;
}
