/** What it is like around the house: made up from the settings and this computer's clock alone. */
import { seededRandom } from '../core/random';
import type { Settings } from '../data/db';
import type { Outside, TimeOfDay, Weather } from '../scene/mood';

/**
 * Roughly when the sun rises and sets in middle Europe, by the local clock with summer time, in
 * hours, January first.
 */
const SUN: readonly (readonly [rise: number, set: number])[] = [
  [8.25, 16.75],
  [7.5, 17.5],
  [6.5, 18.5],
  [6.5, 20.25],
  [5.5, 21],
  [5, 21.5],
  [5.5, 21.5],
  [6.25, 20.75],
  [7, 19.5],
  [7.75, 18.5],
  [7.5, 16.75],
  [8.25, 16.25],
];
/** Dawn and sunset last an hour, with the sun's rising or setting in the middle. */
const HALF_TWILIGHT = 0.5;

/** The hours at which the weather may change. Each stretch lasts 2 or 3 hours. */
const CHANGES = [0, 3, 5, 8, 10, 13, 15, 18, 20, 22];
/** How often it rains and snows, out of 1. The rest of the time the sky is clear. */
const ODDS = { rain: 0.2, snow: 0 };
const WINTER_ODDS = { rain: 0.1, snow: 0.45 };
const WINTER_MONTHS = [11, 0, 1];

function timeByClock(now: Date): TimeOfDay {
  const [rise, set] = SUN[now.getMonth()] ?? [6, 18];
  const hour = now.getHours() + now.getMinutes() / 60;
  if (hour < rise - HALF_TWILIGHT || hour >= set + HALF_TWILIGHT) return 'night';
  if (hour < rise + HALF_TWILIGHT) return 'dawn';
  return hour < set - HALF_TWILIGHT ? 'day' : 'sunset';
}

/** The same date and stretch of hours always give the same weather, also after a reload. */
function changingWeather(now: Date): Weather {
  const stretch = CHANGES.findLastIndex((from) => from <= now.getHours());
  const day = (now.getFullYear() * 12 + now.getMonth()) * 31 + now.getDate();
  const drawn = seededRandom(day * CHANGES.length + stretch)();
  const odds = WINTER_MONTHS.includes(now.getMonth()) ? WINTER_ODDS : ODDS;
  if (drawn < odds.snow) return 'snow';
  return drawn < odds.snow + odds.rain ? 'rain' : 'clear';
}

/** A chosen time or weather always wins. Changing weather follows the sound of rain or snow while it plays. */
export function outsideAt(
  { timeOfDay, weather }: Pick<Settings, 'timeOfDay' | 'weather'>,
  now: Date,
  heard: 'rain' | 'snow' | null,
): Outside {
  return {
    time: timeOfDay === 'clock' ? timeByClock(now) : timeOfDay,
    weather: weather !== 'changing' ? weather : (heard ?? changingWeather(now)),
  };
}
