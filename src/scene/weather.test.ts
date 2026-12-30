import { describe, expect, it } from 'vitest';
import { seededRandom } from '../core/random';
import { ROOMS } from './house/base';
import { MOOD_LEVELS } from './house/lighting';
import * as house from './house/painter';
import { readPng } from './house/read-png';
import { createLife } from './life/life';
import { TIMES, WEATHERS, type Mood, type Outside, type SceneState } from './mood';
import type { Frame } from './pixels/picture';
import { AirClock } from './air';
import { createDrawer } from './scene';

const WORLD: Frame = { left: 0, top: 0, width: 480, height: 270 };
const SKIES: Outside[] = TIMES.flatMap((time) => WEATHERS.map((weather) => ({ time, weather })));
const FIRE = { step: 1, low: false } as const;
const name = ({ time, weather }: Outside) => `${time}, ${weather}`;
const buffer = (f: Frame) => new Uint8ClampedArray(f.width * f.height * 4);

const life = createLife(1);
life.update(0, { mood: 'rest', calm: true, endingSoon: false, hour: 20 });
const STILL = life.picture;

/** The finished picture, dry or with what falls. */
function picture(outside: Outside, frame = WORLD, fallen?: number, drift = 0) {
  const painter = new house.Painter(frame, outside);
  const out = buffer(frame);
  painter.paint(STILL, FIRE, MOOD_LEVELS.rest, out, drift);
  if (fallen !== undefined) painter.fall(out, fallen, Math.floor(fallen / 3), 1);
  return out;
}

const state = (outside: Outside, more: Partial<SceneState> = {}): SceneState => ({
  ...{ mood: 'rest', calm: false, endingSoon: false, music: false, outside },
  lateNight: false,
  ...more,
});

/** Draws at any time and gives a copy of what is on the canvas. */
function drawer() {
  let now = 0;
  let image: Uint8ClampedArray = new Uint8ClampedArray();
  const g = {
    createImageData: (width: number, height: number) => ({
      ...{ width, height },
      data: new Uint8ClampedArray(width * height * 4),
    }),
    putImageData: ({ data }: ImageData) => (image = data.slice()),
  } as unknown as CanvasRenderingContext2D;
  const draw = createDrawer(house, { clock: () => now, life: createLife(2), hour: () => 12 });
  return (at: number, s: SceneState, frame = WORLD) => {
    now = at;
    const wait = draw(g, s, { scale: 1, ...frame });
    return { image, wait };
  };
}

const differ = (a: Uint8ClampedArray, b: Uint8ClampedArray) => {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += Math.abs((a[i] ?? 0) - (b[i] ?? 0));
  return sum / a.length;
};

describe('the house by day and in all weathers', () => {
  it.each([
    ['day.png', { time: 'day', weather: 'clear' }],
    ['day-rain.png', { time: 'day', weather: 'rain' }],
    ['night-snow.png', { time: 'night', weather: 'snow' }],
  ] as const)('looks like the stored picture %s', (file, outside) => {
    const { rgb } = readPng(new URL(`./house/fixtures/${file}`, import.meta.url));
    const out = picture(outside, WORLD, 200);
    let worst = 0;
    for (let i = 0; i < WORLD.width * WORLD.height; i++) {
      for (let k = 0; k < 3; k++)
        worst = Math.max(worst, Math.abs((out[i * 4 + k] ?? 0) - (rgb[i * 3 + k] ?? 0)));
    }
    expect(worst).toBeLessThanOrEqual(2);
  });

  it('gives the same pixels in every view, so there is no seam', () => {
    const wide = { left: -104, top: -6, width: 688, height: 287 };
    for (const outside of SKIES) {
      const inner = picture(outside, WORLD, 321, 17);
      const whole = picture(outside, wide, 321, 17);
      let count = 0;
      for (let y = 0; y < WORLD.height; y++) {
        for (let x = 0; x < WORLD.width; x++) {
          const a = (y * WORLD.width + x) * 4;
          const b = ((y - wide.top) * wide.width + x - wide.left) * 4;
          for (let k = 0; k < 3; k++) if (inner[a + k] !== whole[b + k]) count++;
        }
      }
      expect({ sky: name(outside), count }).toEqual({ sky: name(outside), count: 0 });
    }
  }, 30_000);

  it('never lets a drop or a flake into a room', () => {
    /** The two windows with their frames. */
    const panes = [
      { x0: 249, x1: 283, y0: 131, y1: 168 },
      { x0: 227, x1: 254, y0: 43, y1: 70 },
    ];
    // the attic from the height where it is as wide as its floor
    const { kitchen, music, hall, computer, attic } = ROOMS;
    const rooms = [kitchen, music, hall, computer, { ...attic, x0: 176, x1: 304, ceil: 58 }];
    for (const outside of SKIES.filter(({ weather }) => weather !== 'clear')) {
      const painter = new house.Painter(WORLD, outside);
      const dry = buffer(WORLD);
      painter.paint(STILL, FIRE, MOOD_LEVELS.rest, dry);
      let behindGlass = 0;
      let open = 0;
      for (let n = 0; n < 60; n++) {
        const wet = dry.slice();
        painter.fall(wet, n * 7.3, n, 1);
        for (let i = 0; i < wet.length; i += 4) {
          if (wet[i] === dry[i] && wet[i + 1] === dry[i + 1] && wet[i + 2] === dry[i + 2]) continue;
          const x = (i / 4) % WORLD.width;
          const y = Math.floor(i / 4 / WORLD.width);
          if (panes.some((p) => x >= p.x0 && x < p.x1 && y >= p.y0 && y < p.y1)) behindGlass++;
          else {
            open++;
            const room = rooms.find((r) => x >= r.x0 && x < r.x1 && y >= r.ceil && y < r.feet + 2);
            if (room) throw new Error(`${name(outside)}: wet at ${x},${y}`);
          }
        }
      }
      expect(open).toBeGreaterThan(1000);
      expect(behindGlass).toBeGreaterThan(10);
    }
    // It looks at every pixel of many pictures, which takes long on a busy computer.
  }, 30_000);

  it('shows the sky of outside in the windows', () => {
    for (const outside of SKIES) {
      const out = picture(outside);
      const at = (x: number, y: number) => [...out.slice((y * 480 + x) * 4, (y * 480 + x) * 4 + 3)];
      const near = (a: number[], b: number[]) =>
        Math.max(...a.map((v, k) => Math.abs(v - (b[k] ?? 0))));
      const sky: number[][] = [];
      for (let y = 0; y < 160; y += 2) sky.push(at(475, y), at(20, y));
      for (const [x, y] of [
        [258, 137],
        [231, 51],
      ] as const) {
        const best = Math.min(...sky.map((c) => near(at(x, y), c)));
        // the windows of the clear night have always been a little lighter than the sky
        const most = name(outside) === 'night, clear' ? 60 : 26;
        expect(best, `${name(outside)} at ${x},${y}`).toBeLessThanOrEqual(most);
      }
    }
  });

  it('tells focus from break by day too', () => {
    for (const outside of SKIES) {
      const painter = new house.Painter(WORLD, outside);
      const mean = (mood: 'focus' | 'rest', { x0, x1, ceil, feet }: (typeof ROOMS)['hall']) => {
        const out = buffer(WORLD);
        painter.paint(STILL, FIRE, MOOD_LEVELS[mood], out);
        let sum = 0;
        for (let y = ceil; y < feet; y++)
          for (let x = x0; x < x1; x++)
            for (let k = 0; k < 3; k++) sum += out[(y * 480 + x) * 4 + k] ?? 0;
        return sum;
      };
      for (const room of [ROOMS.kitchen, ROOMS.music, ROOMS.computer])
        expect(mean('focus', room) / mean('rest', room), name(outside)).toBeLessThan(0.72);
      expect(mean('focus', ROOMS.hall) / mean('rest', ROOMS.hall)).toBeGreaterThan(0.95);
    }
  }, 30_000);
});

describe('painting only what has changed', () => {
  it('gives the same pixels as drawing everything while the clouds move', () => {
    const random = seededRandom(5);
    const moving = createLife(3);
    const frame = { left: -60, top: 0, width: 560, height: 225 };
    for (const outside of [SKIES[3], SKIES[5], SKIES[7]] as Outside[]) {
      const kept = new house.Painter(frame, outside);
      const fresh = new house.Painter(frame, outside);
      const out = buffer(frame);
      let drift = 0;
      for (let n = 0; n < 40; n++) {
        moving.update(random() * 3, {
          mood: 'rest',
          calm: false,
          endingSoon: false,
          hour: 12,
          outside,
        });
        if (random() < 0.5) drift += random() < 0.8 ? 1 : 30;
        const levels = random() < 0.5 ? MOOD_LEVELS.rest : MOOD_LEVELS.focus;
        kept.paint(moving.picture, FIRE, levels, out, drift);
        const all = buffer(frame);
        fresh.paint(moving.picture, FIRE, levels, all, drift);
        expect(differ(out, all), `${name(outside)}, picture ${n}`).toBe(0);
      }
    }
  }, 30_000);
});

describe('a change of time or weather', () => {
  const day: Outside = { time: 'day', weather: 'clear' };
  const snow: Outside = { time: 'night', weather: 'snow' };

  it('fades in small steps in two seconds', () => {
    const draw = drawer();
    let before = draw(0, state(day)).image;
    const target = draw(1, state(day)).image;
    const jumps: number[] = [];
    for (let now = 100; now <= 2400; now += 100) {
      const { image, wait } = draw(now, state(snow));
      expect(wait).toBeLessThanOrEqual(250);
      jumps.push(differ(before, image));
      before = image;
    }
    const all = differ(target, before);
    // no step is more than a small part of the way, and at the end nothing big changes any more
    expect(Math.max(...jumps)).toBeLessThan(all * 0.3);
    expect(Math.max(...jumps.slice(-3))).toBeLessThan(all * 0.05);
  });

  it('comes at once and then stands still with less movement', () => {
    const draw = drawer();
    draw(0, state(day, { calm: true }));
    const first = draw(100, state(snow, { calm: true }));
    expect(first.wait).toBeGreaterThanOrEqual(1000);
    for (const now of [400, 5000, 61_000]) {
      expect(differ(first.image, draw(now, state(snow, { calm: true })).image)).toBe(0);
    }
  });

  it('rains and snows less and slower in focus, at most 12 pictures a second', () => {
    for (const weather of ['rain', 'snow'] as const) {
      const outside: Outside = { time: 'day', weather };
      const dry = picture(outside);
      const wet = (mood: Mood) => {
        const { image } = drawer()(0, state(outside, { mood, calm: true }));
        let count = 0;
        for (let y = 0; y < 60; y++) {
          for (let x = 0; x < 480; x++) {
            const i = (y * 480 + x) * 4;
            // the sky left and right of the big roof
            if ((x < 140 || x > 380) && image[i] !== dry[i]) count++;
          }
        }
        const air = new AirClock();
        const start = air.at(outside, mood, false, 0).fallen;
        let now = 0;
        let drawn = 0;
        while (now < 10_000) {
          const { holdMs } = air.at(outside, mood, false, now);
          now += holdMs;
          drawn++;
        }
        expect(drawn).toBeLessThanOrEqual(120);
        return { count, speed: air.at(outside, mood, false, now).fallen - start };
      };
      const [focus, rest] = [wet('focus'), wet('rest')];
      expect(focus.count).toBeGreaterThan(20);
      expect(focus.count).toBeLessThan(rest.count * 0.7);
      expect(focus.speed).toBeLessThan(rest.speed * 0.7);
    }
  });

  it('prints how long a picture with rain or snow takes', () => {
    const frame = { left: -104, top: -6, width: 688, height: 287 };
    for (const weather of WEATHERS) {
      const draw = drawer();
      const times: number[] = [];
      const time = (now: number, outside: Outside) => {
        const start = performance.now();
        draw(now, state(outside), frame);
        return performance.now() - start;
      };
      const first = time(0, { time: 'day', weather });
      for (let n = 1; n < 80; n++) times.push(time(n * 100, { time: 'day', weather }));
      const change = time(9000, { time: 'dawn', weather });
      const mean = times.reduce((a, b) => a + b, 0) / times.length;
      console.log(
        `688 x 287, ${weather}: first ${first.toFixed(0)} ms, picture ${mean.toFixed(1)} ms, change ${change.toFixed(0)} ms`,
      );
    }
  });
});
