import { describe, expect, it } from 'vitest';
import { outsideAt } from './outside';

const auto = { timeOfDay: 'clock', weather: 'changing' } as const;
const at = (month: number, hour: number, minute = 0, day = 15) =>
  new Date(2026, month - 1, day, hour, minute);

/** The weather of every hour of a month over several years. */
function hoursOf(month: number) {
  const seen: string[] = [];
  for (let year = 2026; year < 2030; year++)
    for (let day = 1; day <= 28; day++)
      for (let hour = 0; hour < 24; hour++)
        seen.push(outsideAt(auto, new Date(year, month - 1, day, hour), null).weather);
  return seen;
}
const share = (seen: string[], weather: string) =>
  seen.filter((w) => w === weather).length / seen.length;

describe('the time of day', () => {
  it.each([
    [at(1, 7, 30), 'night'],
    [at(1, 8, 15), 'dawn'],
    [at(1, 9), 'day'],
    [at(1, 16, 30), 'sunset'],
    [at(1, 17, 30), 'night'],
    [at(6, 5), 'dawn'],
    [at(6, 17, 30), 'day'],
    [at(6, 21, 30), 'sunset'],
    [at(6, 23), 'night'],
  ])('follows the clock: %s is %s', (now, time) => {
    expect(outsideAt(auto, now, null).time).toBe(time);
  });

  it('has shorter days in winter', () => {
    const daylight = (month: number) =>
      Array.from({ length: 24 * 4 }, (_, quarter) => at(month, 0, quarter * 15)).filter(
        (now) => outsideAt(auto, now, null).time === 'day',
      ).length;
    expect(daylight(12)).toBeLessThan(daylight(3));
    expect(daylight(3)).toBeLessThan(daylight(6));
  });

  it('is what was chosen, at any hour', () => {
    for (const timeOfDay of ['day', 'sunset', 'night'] as const)
      expect(outsideAt({ ...auto, timeOfDay }, at(1, 3), null).time).toBe(timeOfDay);
  });
});

describe('the weather', () => {
  it('is the same for the same moment', () => {
    expect(outsideAt(auto, at(5, 11, 20), null)).toEqual(outsideAt(auto, at(5, 11, 20), null));
  });

  it('stays for at least the 2 to 3 hours of its stretch', () => {
    for (let day = 1; day <= 28; day++) {
      const hours = Array.from({ length: 24 }, (_, h) => at(1, h, 30, day));
      const weather = hours.map((now) => outsideAt(auto, now, null).weather);
      for (const [from, to] of [
        [0, 3],
        [3, 5],
        [5, 8],
        [8, 10],
        [22, 24],
      ])
        expect(new Set(weather.slice(from, to)).size).toBe(1);
    }
  });

  it('is mostly clear with some rain, and snows only from December to February, often', () => {
    for (let month = 1; month <= 12; month++) {
      const seen = hoursOf(month);
      const winter = month === 12 || month <= 2;
      expect(share(seen, 'clear')).toBeGreaterThan(winter ? 0.35 : 0.7);
      expect(share(seen, 'rain')).toBeGreaterThan(0.03);
      expect(share(seen, 'rain')).toBeLessThan(0.3);
      if (winter) expect(share(seen, 'snow')).toBeGreaterThan(0.3);
      else expect(share(seen, 'snow')).toBe(0);
    }
  });

  it('rains or snows along with the sound that is heard, in any month', () => {
    for (let day = 1; day <= 28; day++) {
      expect(outsideAt(auto, at(1, 12, 0, day), 'rain').weather).toBe('rain');
      expect(outsideAt(auto, at(7, 12, 0, day), 'snow').weather).toBe('snow');
    }
  });

  it('is what was chosen, whatever can be heard', () => {
    for (const weather of ['clear', 'rain', 'snow'] as const)
      expect(outsideAt({ ...auto, weather }, at(7, 12), 'rain').weather).toBe(weather);
  });
});
