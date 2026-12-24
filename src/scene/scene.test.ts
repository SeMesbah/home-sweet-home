import { describe, expect, it } from 'vitest';
import { seededRandom } from '../core/random';
import { CAT } from './figures/cat';
import { HER, HIM } from './figures/people';
import { AMBIENT } from './house/house';
import { Fade, GROUPS, levelsFor, lightFor, LightGroups, MOOD_LEVELS } from './house/lighting';
import { lamps, lampsFor } from './house/map';
import * as house from './house/painter';
import { createLife } from './life/life';
import { fireAt, sofaMoves, clockAt } from './life/rhythms';
import type { Mood, SceneState } from './mood';
import { LightMap } from './pixels/light';
import { Picture, type Frame } from './pixels/picture';
import { createDrawer, STEP_MS } from './scene';
import type { View } from './view';

const SIZE: Frame = { left: 0, top: 0, width: 480, height: 236 };
const state = (mood: Mood, more: Partial<SceneState> = {}): SceneState => ({
  mood,
  calm: false,
  endingSoon: false,
  outside: { time: 'night', weather: 'clear' },
  music: false,
  lateNight: false,
  ...more,
});

const buffer = (f: Frame) => new Uint8ClampedArray(f.width * f.height * 4);

function differences(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
  let count = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) count++;
  return count;
}

/** A canvas that only remembers what was put on it. */
function fakeCanvas() {
  const shown: ImageData[] = [];
  const g = {
    createImageData: (width: number, height: number) =>
      ({ width, height, data: new Uint8ClampedArray(width * height * 4) }) as ImageData,
    putImageData: (image: ImageData) => void shown.push(image),
  } as unknown as CanvasRenderingContext2D;
  return { g, shown };
}

describe('light groups', () => {
  it('equals the one light map when everything is fully on', () => {
    const frame = { left: -30, top: -20, width: 540, height: 310 };
    const groups = new LightGroups(frame, AMBIENT, lamps);
    groups.combine(MOOD_LEVELS.rest);
    const whole = new LightMap(frame, AMBIENT, lamps);
    for (const part of ['light', 'haze'] as const) {
      let worst = 0;
      whole[part].forEach((v, i) => {
        worst = Math.max(worst, Math.abs(v - (groups.map[part][i] ?? 0)));
      });
      expect(worst).toBeLessThan(1e-5);
    }
  });

  it('lights the cave of a tall window too', () => {
    const frame = { left: -52, top: -362, width: 585, height: 1266 };
    const groups = new LightGroups(frame, AMBIENT, lampsFor(frame));
    groups.combine(MOOD_LEVELS.rest);
    const whole = new LightMap(frame, AMBIENT, lampsFor(frame));
    let worst = 0;
    whole.light.forEach((v, i) => {
      worst = Math.max(worst, Math.abs(v - (groups.map.light[i] ?? 0)));
    });
    expect(worst).toBeLessThan(1e-5);
  });

  it('dims the other rooms in focus and leaves the hall as it is', () => {
    const groups = new LightGroups(SIZE, AMBIENT, lamps);
    const red = (x: number, y: number) => groups.map.light[(y * 480 + x) * 3] ?? 0;
    const places = [
      [115, 130], // kitchen
      [88, 180], // music
      [405, 180], // computer
      [260, 60], // attic
      [216, 182], // sofa
    ] as const;
    groups.combine(MOOD_LEVELS.rest);
    const rest = places.map(([x, y]) => red(x, y));
    groups.combine(MOOD_LEVELS.focus);
    const share = places.map(([x, y], i) => red(x, y) / (rest[i] ?? 1));
    for (const other of share.slice(0, 4)) expect(other).toBeLessThan(0.65);
    expect(share[4]).toBeGreaterThan(0.9);
  });

  it('lets breathing move the fire clearly', () => {
    const fire = { step: 1, low: false } as const;
    const empty = lightFor(MOOD_LEVELS.rest, fire, 0).lamps;
    const full = lightFor(MOOD_LEVELS.rest, fire, 1).lamps;
    expect(empty.fire).toBeCloseTo(0.55);
    expect(full.fire).toBeCloseTo(1.3);
    expect(empty.hall).toBeLessThan(full.hall);
    expect(full.hall).toBeLessThan(1);
    expect(lightFor(MOOD_LEVELS.rest, { step: 2, low: false }).lamps.fire).toBe(1.03);
    expect(lightFor(MOOD_LEVELS.idle, { step: 1, low: true }).lamps.fire).toBe(0.64);
  });

  it('moves to another mood in 6 steps, or at once when calm', () => {
    const fade = new Fade();
    expect(fade.at('focus', 0, false).levels).toBe(MOOD_LEVELS.focus);
    const seen = new Set<number>();
    for (let now = 1000; now <= 2400; now += 20) {
      seen.add(fade.at('rest', now, false).levels.lamps.kitchen);
    }
    expect(seen.size).toBe(6);
    expect(fade.at('rest', 2200, false)).toEqual({ levels: MOOD_LEVELS.rest, holdMs: Infinity });
    expect(fade.at('idle', 3000, true).levels).toBe(MOOD_LEVELS.idle);
    expect(GROUPS.every((g) => MOOD_LEVELS.idle.lamps[g] === 0.6)).toBe(true);
  });
});

/** A life that starts in this mood, and its first picture. */
function startOf(mood: Mood, calm = false) {
  const life = createLife(1);
  life.update(0, { mood, calm, endingSoon: false, hour: 20 });
  return life.picture;
}

describe('painting by areas', () => {
  it.each([
    ['the hall', { left: 130, top: 90, width: 220, height: 130 }],
    ['a wide view', { left: -20, top: -10, width: 520, height: 240 }],
    ['a tall view with the cave', { left: 120, top: 40, width: 240, height: 560 }],
  ])(
    'gives the same pixels as drawing everything, in %s',
    (_, frame) => {
      const kept = new house.Painter(frame);
      const fresh = new house.Painter(frame);
      const out = buffer(frame);
      const fade = new Fade();
      const random = seededRandom(7);
      const moods = ['focus', 'rest', 'idle'] as const;
      const life = createLife(3);
      let current = state('rest');
      let now = 0;
      for (let n = 0; n < 200; n++) {
        const passed = random() < 0.7 ? 60 + random() * 500 : random() * 4000;
        now += passed;
        if (random() < 0.08) {
          current = state(moods[Math.floor(random() * 3)] ?? 'idle', {
            calm: random() < 0.2,
            breath: random() < 0.3 ? Math.round(random() * 20) / 20 : undefined,
          });
        }
        const { mood: name, calm, breath } = current;
        life.update(passed / 1000, { mood: name, calm, endingSoon: false, hour: 20 });
        const picture = life.picture;
        const fire = fireAt(current, now);
        const mood = fade.at(name, now, calm, picture.lit, picture.dancing);
        const levels = lightFor(mood.levels, fire, breath);
        kept.paint(picture, fire, levels, out);
        const all = buffer(frame);
        fresh.paint(picture, fire, levels, all);
        expect(differences(out, all), `state ${n}`).toBe(0);
      }
    },
    60_000,
  );
});

describe('the lamps of the rooms', () => {
  it('lights a small room in focus while someone is in it, in steps', () => {
    const lit = {
      hall: true,
      kitchen: false,
      music: false,
      computer: false,
      balcony: false,
      attic: false,
    };
    const fade = new Fade();
    expect(fade.at('focus', 0, false, lit).levels.lamps.kitchen).toBe(
      MOOD_LEVELS.focus.lamps.kitchen,
    );
    const seen = new Set<number>();
    for (let now = 1000; now <= 2400; now += 20) {
      seen.add(fade.at('focus', now, false, { ...lit, kitchen: true }).levels.ambient.kitchen);
    }
    expect(seen.size).toBe(6);
    const after = fade.at('focus', 5000, false, { ...lit, kitchen: true }).levels;
    expect([after.lamps.kitchen, after.ambient.kitchen, after.lamps.music]).toEqual([1, 1, 0.15]);
  });
});

describe('the light for dancing', () => {
  it('warms the music room in steps, and never in focus', () => {
    const fade = new Fade();
    const music = (mood: Mood, now: number, dancing: boolean) =>
      fade.at(mood, now, false, undefined, dancing).levels.lamps.music;
    const before = music('rest', 0, false);
    const steps = new Set<number>();
    for (let now = 1000; now <= 2400; now += 20) steps.add(music('rest', now, true));
    expect(steps.size).toBe(6);
    expect(Math.max(...steps)).toBeGreaterThan(before);
    // Focus begins at 9 s; once the light has settled, dancing makes no difference.
    music('focus', 9000, true);
    expect(music('focus', 20_000, true)).toBe(levelsFor('focus').lamps.music);
  });
});

describe('the light of a late night', () => {
  /** The mean colour around a point. */
  const colourAt = (out: Uint8ClampedArray, x: number, y: number) => {
    const sum = [0, 0, 0];
    for (let j = y - 6; j < y + 6; j++)
      for (let i = x - 6; i < x + 6; i++)
        sum.forEach((_, k) => (sum[k] = (sum[k] ?? 0) + (out[(j * 480 + i) * 4 + k] ?? 0) / 144));
    return sum as [number, number, number];
  };
  const picture = (mood: Mood, lateNight: boolean, time: 'day' | 'night') => {
    const out = buffer(SIZE);
    const painter = new house.Painter(SIZE, { time, weather: 'clear' });
    const life = startOf(mood, true);
    const flames = { step: 1, low: false } as const;
    painter.paint(life, flames, levelsFor(mood, life.lit, false, lateNight), out);
    return out;
  };

  it.each(['day', 'night'] as const)('is darker and warmer inside, not outside (%s)', (time) => {
    for (const mood of ['focus', 'rest'] as const) {
      const usual = picture(mood, false, time);
      const late = picture(mood, true, time);
      for (const [x, y] of [
        [240, 155], // the wall over the sofa
        [90, 120], // kitchen
        [80, 175], // music
      ] as const) {
        const [r, , b] = colourAt(usual, x, y);
        const [lateR, , lateB] = colourAt(late, x, y);
        expect(lateR).toBeLessThan(r * 0.93);
        expect(lateR / lateB).toBeGreaterThan(r / b);
      }
      // the sky and the trees
      for (const [x, y] of [
        [130, 30],
        [464, 150],
      ] as const)
        expect(colourAt(late, x, y)).toEqual(colourAt(usual, x, y));
    }
  });

  it('leaves skin pale and the fur white, wherever they are', () => {
    const flames = { step: 1, low: false } as const;
    const colours = { her: HER.palette.s, him: HIM.palette.s, cat: CAT.c };
    const painter = new house.Painter(SIZE);
    const spots = { sofa: undefined, kitchen: [80, 148], music: [61, 208], attic: [240, 92] };
    for (const mood of ['focus', 'rest'] as const) {
      for (const [spot, at] of Object.entries(spots)) {
        const base = startOf(mood, true);
        const [x = 0, feetY = 0] = at ?? [];
        const one = { feetY, pose: 'stand', facing: 'front', hold: 'nothing' } as const;
        const life = !at
          ? base
          : {
              ...base,
              ...{ sofa: undefined, cups: [], lit: { ...base.lit, [spot]: true } },
              her: { ...base.her, ...one, x: x - 9 },
              him: { ...base.him, ...one, x: x + 9 },
            };
        const drawn = new Picture(SIZE);
        house.drawMoving(drawn, life, flames);
        const [asUsual, atNight] = [false, true].map((lateNight) => {
          const out = buffer(SIZE);
          const levels = lightFor(levelsFor(mood, life.lit, false, lateNight), flames);
          painter.paint(life, flames, levels, out);
          return out;
        });
        /** The mean of all pixels drawn in this colour. */
        const mean = (colour: number | undefined, out = buffer(SIZE)) => {
          const sum = [0, 0, 0, 0] as [number, number, number, number];
          drawn.colour.forEach((c, i) => {
            if (c !== colour) return;
            for (let k = 0; k < 3; k++) sum[k] = (sum[k] ?? 0) + (out[i * 4 + k] ?? 0);
            sum[3]++;
          });
          expect(sum[3]).toBeGreaterThan(10);
          return sum.slice(0, 3).map((v) => v / sum[3]) as [number, number, number];
        };
        for (const [who, colour] of Object.entries(colours)) {
          const usual = mean(colour, asUsual);
          const late = mean(colour, atNight);
          const kept = late.map((v, k) => v / (usual[k] ?? 1)) as typeof late;
          const seen = `${mood} ${spot} ${who} ${usual.map(Math.round)} -> ${late.map(Math.round)}`;
          // clearly lighter than the room, a little darker than usual, and hardly any warmer
          expect(Math.min(...kept), seen).toBeGreaterThan(0.8);
          expect(Math.max(...kept), seen).toBeLessThan(1);
          expect(kept[0] / kept[2], seen).toBeLessThan(1.15);
        }
      }
    }
  });

  it('still tells focus from a break by the other rooms', () => {
    const [focus, rest] = (['focus', 'rest'] as const).map((mood) => picture(mood, true, 'night'));
    for (const [x, y] of [
      [90, 120],
      [80, 175],
      [270, 75],
    ] as const) {
      const light = (out = buffer(SIZE)) => colourAt(out, x, y).reduce((a, b) => a + b);
      expect(light(focus)).toBeLessThan(light(rest) * 0.72);
    }
  });

  it('comes and goes in 6 steps, and changes every pixel it should', () => {
    const fade = new Fade();
    const life = startOf('rest', true);
    const kept = new house.Painter(SIZE);
    const out = buffer(SIZE);
    const flames = { step: 1, low: false } as const;
    for (const lateNight of [false, true, false]) {
      const seen = new Set<number>();
      const from = lateNight ? 1000 : 9000;
      for (let now = from; now <= from + 1400; now += 100) {
        const { levels } = fade.at('rest', now, false, life.lit, false, lateNight);
        seen.add(levels.late);
        kept.paint(life, flames, levels, out);
        if (now % 700 !== 0) continue;
        const all = buffer(SIZE);
        new house.Painter(SIZE).paint(life, flames, levels, all);
        expect(differences(out, all)).toBe(0);
      }
      if (lateNight) expect(seen.size).toBe(6);
      expect(seen.has(lateNight ? 1 : 0)).toBe(true);
    }
  });
});

describe('the steam of a held mug', () => {
  it('goes behind the face of the one standing beside', () => {
    const face = new Set([0xe0a680, 0xd0b8ae, 0x331826, 0x241722]);
    const life = startOf('rest', true);
    for (let apart = -16; apart <= 16; apart++) {
      const two = {
        ...life,
        pair: undefined,
        sofa: undefined,
        her: { ...life.her, x: 200, feetY: 208, pose: 'stand', facing: 'front', hold: 'nothing' },
        him: {
          ...life.him,
          x: 200 + apart,
          feetY: 208,
          pose: 'stand',
          facing: 'left',
          hold: 'mug',
        },
      } as const;
      const [cold, hot] = ([0, 2] as const).map((heat) => {
        const p = new Picture(SIZE);
        const cups = [{ who: 'him', x: 0, y: 0, heat, where: 'hand' } as const];
        house.drawMoving(p, { ...two, cups }, { step: 1, low: false });
        return p.colour;
      });
      const covered = cold?.filter((c, i) => face.has(c) && hot?.[i] !== c);
      expect({ apart, covered: covered?.length }).toEqual({ apart, covered: 0 });
      expect(hot).not.toEqual(cold);
    }
  });
});

describe('the drawer', () => {
  const view = (left: number): View => ({ scale: 4, width: 200, height: 120, left, top: 100 });

  it('turns the record for music in a break, never in focus', () => {
    /** Whether the record changes in the first seconds by more than the light does. */
    const turns = (mood: Mood, music: boolean) => {
      let now = 0;
      const draw = createDrawer(house, { clock: () => now, life: createLife(2), hour: () => 20 });
      const { g, shown } = fakeCanvas();
      const view = { scale: 4, width: 20, height: 5, left: 74, top: 179 };
      let first: Uint8ClampedArray | undefined;
      let most = 0;
      for (now = 0; now <= 5000; now += 100) {
        draw(g, state(mood, { music }), view);
        const data = shown.at(-1)?.data ?? buffer(view);
        first ??= data.slice();
        data.forEach((v, i) => (most = Math.max(most, Math.abs(v - (first?.[i] ?? 0)))));
      }
      // the flickering light moves a colour by a step or two
      return most > 20;
    };
    expect(turns('rest', true)).toBe(true);
    expect(turns('rest', false)).toBe(false);
    expect(turns('focus', true)).toBe(false);
  });

  it('keeps one picture for each of three views and puts all of it', () => {
    const draw = createDrawer(house, { clock: () => 0 });
    const { g, shown } = fakeCanvas();
    for (const left of [100, 110, 100, 120, 130, 100, 110]) draw(g, state('focus'), view(left));
    expect([shown[0]?.width, shown[0]?.height]).toEqual([200, 120]);
    expect(shown[2]).toBe(shown[0]);
    expect(shown[5]).toBe(shown[0]);
    // 110 was the one unused longest when 130 came
    expect(shown[6]).not.toBe(shown[1]);
  });

  it('lives one life for all views, in steps of one pixel', () => {
    let now = 0;
    const life = createLife(2);
    const passed: number[] = [];
    const update = life.update.bind(life);
    life.update = (dt, inputs) => {
      passed.push(dt);
      update(dt, inputs);
    };
    const draw = createDrawer(house, { clock: () => now, life });
    const { g } = fakeCanvas();
    for (now = 0; now <= 1000; now += 25) {
      draw(g, state('rest'), view(100));
      draw(g, state('rest'), view(110));
    }
    for (const dt of passed) expect(Math.round((dt * 1000) / STEP_MS)).toBe(dt ? 1 : 0);
    expect(passed.reduce((a, b) => a + b, 0)).toBeGreaterThan(0.94);
  });

  it('draws once for every step of a walker, and a quiet house rarely', () => {
    let now = 10_000;
    const life = createLife(4);
    const draw = createDrawer(house, { clock: () => now, life });
    const { g } = fakeCanvas();
    let walking = 0;
    let x = 0;
    for (let n = 0; n < 600; n++) {
      const wait = draw(g, state(n ? 'rest' : 'focus'), view(100));
      const { her, holdMs } = life.picture;
      if (her.pose === 'walk' && holdMs < STEP_MS) {
        // one pixel at a time, or none where the step was shorter
        if (x) expect(Math.abs(her.x - x)).toBeLessThanOrEqual(1.001);
        walking++;
        expect(wait).toBeLessThanOrEqual(STEP_MS + 9);
        x = her.x;
      } else x = 0;
      expect(wait).toBeGreaterThanOrEqual(9);
      expect(wait).toBeLessThanOrEqual(900);
      // the timer of the page is early or late by some milliseconds
      now += wait + (n % 3) * 4;
    }
    expect(walking).toBeGreaterThan(20);
    expect(draw(g, state('rest', { calm: true }), view(100))).toBeGreaterThanOrEqual(1000);
    expect(draw(g, state('rest', { calm: true, breath: 0.5 }), view(100))).toBeLessThanOrEqual(100);
  });

  it('prints how long pictures take', () => {
    const time = (work: () => void) => {
      const start = performance.now();
      work();
      return (performance.now() - start).toFixed(1);
    };
    for (const [width, height] of [
      [480, 236],
      [688, 287],
    ] as const) {
      const size = { scale: 1, width, height, left: Math.round(240 - width / 2), top: 0 };
      let now = 0;
      const { g } = fakeCanvas();
      const draw = createDrawer(house, { clock: () => now });
      const first = time(() => draw(g, state('focus'), size));
      const painter = new house.Painter(size);
      const out = buffer(size);
      const picture = startOf('focus', true);
      const at = (step: 0 | 1 | 2) => lightFor(MOOD_LEVELS.focus, { step, low: false });
      const flames = { step: 1, low: false } as const;
      painter.paint(picture, flames, at(1), out);
      const moves = { ...sofaMoves(clockAt(0), 'read'), blinkHer: true };
      const blink = time(() => painter.paint({ ...picture, sofa: moves }, flames, at(1), out));
      const fireStep = time(() => painter.paint(picture, { step: 2, low: false }, at(2), out));
      now = 5000;
      const moodStep = time(() => draw(g, state('rest'), size));
      console.log(
        `${width} x ${height}: first ${first} ms, blink ${blink} ms, fire step ${fireStep} ms, mood step ${moodStep} ms`,
      );
    }
  });
});
