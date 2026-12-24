import { describe, expect, it } from 'vitest';
import { CHANGE_STEP_MS, CHANGE_STEPS } from './air';
import { Follow, LINGER_MS, viewOfRoom } from './follow';
import { ROOM_FRAMES } from './house/map';
import * as house from './house/painter';
import { createLife } from './life/life';
import type { LifePicture, RoomName } from './life/picture';
import { TIMES, WEATHERS, type Mood, type SceneState } from './mood';
import { createDrawer, type Stage } from './scene';
import type { View } from './view';

const BREAK = { mood: 'rest', calm: false, breath: undefined } as const;
const FADE_MS = CHANGE_STEPS * CHANGE_STEP_MS;
const both = (room: RoomName, long = true) => ({ room, long });
const state = (mood: Mood, more: Partial<SceneState> = {}): SceneState => ({
  ...{ mood, calm: false, endingSoon: false, music: false, lateNight: false },
  outside: { time: 'night', weather: 'clear' },
  ...more,
});

describe('the room in the floating window', () => {
  it('goes where both stay, and back to the hall when they part', () => {
    const follow = new Follow();
    expect(follow.at(BREAK, undefined, 0).room).toBe('hall');
    expect(follow.at(BREAK, both('kitchen'), 1000).room).toBe('kitchen');
    // the end of their stay does not matter once it is there
    expect(follow.at(BREAK, both('kitchen', false), 60_000).room).toBe('kitchen');
    expect(follow.at(BREAK, undefined, 61_000).room).toBe('hall');
    expect(follow.at(BREAK, both('attic', false), 100_000).room).toBe('hall');
    expect(follow.at({ ...BREAK, mood: 'idle' }, both('balcony'), 101_000).room).toBe('balcony');
  });

  it('changes at most once in 20 seconds', () => {
    const follow = new Follow();
    const rooms = ['kitchen', 'music', 'attic', undefined] as const;
    const changes: number[] = [];
    let was: RoomName = 'hall';
    for (let now = 0; now < 300_000; now += 500) {
      const room = rooms[Math.floor(now / 3000) % rooms.length];
      const shot = follow.at(BREAK, room && both(room), now);
      if (shot.room !== was) changes.push(now);
      was = shot.room;
    }
    expect(changes.length).toBeGreaterThan(8);
    changes.slice(1).forEach((at, i) => {
      expect(at - (changes[i] ?? 0)).toBeGreaterThanOrEqual(LINGER_MS);
    });
  });

  it('is always the hall in focus and while breathing', () => {
    for (const home of [
      { ...BREAK, mood: 'focus' },
      { ...BREAK, breath: 0.5 },
    ] as const) {
      const follow = new Follow();
      follow.at(BREAK, both('kitchen'), 0);
      expect(follow.at(home, both('kitchen'), 1000).room).toBe('hall');
      expect(follow.at(home, both('attic'), 90_000).room).toBe('hall');
    }
  });

  it('fades in steps, or cuts with less movement', () => {
    const follow = new Follow();
    const shares = new Set<number>();
    for (let now = 0; now < FADE_MS + 500; now += 50) {
      const { before, share, holdMs } = follow.at(BREAK, both('music'), now);
      if (before) expect([before, holdMs <= CHANGE_STEP_MS]).toEqual(['hall', true]);
      shares.add(share);
    }
    expect(shares.size).toBe(CHANGE_STEPS);
    const cut = new Follow().at({ ...BREAK, calm: true }, both('music'), 0);
    expect(cut).toEqual({ room: 'music', before: undefined, share: 1, holdMs: Infinity });
  });

  it.each([
    [320, 160],
    [400, 200],
    [900, 420],
  ])('shows every small room whole at %i x %i, and larger than the hall', (width, height) => {
    const hall = viewOfRoom(width, height, 'hall');
    for (const room of ['kitchen', 'music', 'computer', 'balcony', 'attic'] as const) {
      const view = viewOfRoom(width, height, room);
      const frame = ROOM_FRAMES[room];
      expect(view.scale).toBeGreaterThan(hall.scale);
      expect(view.left).toBeLessThanOrEqual(frame.left);
      expect(view.top).toBeLessThanOrEqual(frame.top);
      expect(view.left + view.width).toBeGreaterThanOrEqual(frame.left + frame.width);
      expect(view.top + view.height).toBeGreaterThanOrEqual(frame.top + frame.height);
    }
  });
});

/** The box of someone in the picture. */
const inside = (view: View, { x, feetY }: { x: number; feetY: number }) =>
  x > view.left && x < view.left + view.width && feetY > view.top && feetY < view.top + view.height;

/** A floating window without a browser: what it shows, how large, and how many houses were built. */
function windowOf(life = createLife(1), paints = true) {
  const [width, height] = [400, 200];
  let now = 0;
  let built = 0;
  let size = { scale: 0, width: 0, height: 0 };
  let asked: RoomName[] = [];
  const shown: { image: ImageData; rooms: RoomName[] }[] = [];
  const g = {
    createImageData: (w: number, h: number) => ({
      ...{ width: w, height: h },
      data: new Uint8ClampedArray(w * h * 4),
    }),
    putImageData: (image: ImageData) => {
      expect([image.width, image.height]).toEqual([size.width, size.height]);
      expect(size.width * size.scale).toBeGreaterThanOrEqual(width);
      expect(size.height * size.scale).toBeGreaterThanOrEqual(height);
      shown.push({ image, rooms: asked });
    },
  } as unknown as CanvasRenderingContext2D;
  class Painter extends house.Painter {
    constructor(...args: ConstructorParameters<typeof house.Painter>) {
      super(...args);
      built++;
    }
    override paint(...args: Parameters<house.Painter['paint']>) {
      if (paints) super.paint(...args);
    }
  }
  const draw = createDrawer({ ...house, Painter }, { clock: () => now, life, hour: () => 20 });
  const stage: Stage = {
    viewOf: (room) => {
      asked.push(room);
      return viewOfRoom(width, height, room);
    },
    fit: (next) => (size = next),
  };
  return {
    at(time: number, s: SceneState) {
      now = time;
      asked = [];
      const wait = draw(g, s, stage);
      const { image, rooms } = shown.at(-1) as (typeof shown)[number];
      return { wait, rooms, built, data: image.data };
    },
  };
}

describe('the floating window', () => {
  it('has both in the picture wherever it goes, and passes through no room', () => {
    const seen = new Set<RoomName>();
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const life = createLife(seed);
      const floating = windowOf(life, false);
      let since = 0;
      let was: RoomName = 'hall';
      for (let now = 0; now < 1_200_000; now += 500) {
        const { rooms } = floating.at(now, state('rest'));
        const room = rooms.at(-1) as RoomName;
        if (room !== was) {
          since = now;
          was = room;
          seen.add(room);
        }
        // they stay at least until the window may go back
        if (room === 'hall' || now - since > LINGER_MS - 1000) continue;
        const { her, him } = life.picture;
        const view = viewOfRoom(400, 200, room);
        const where = { seed, now, room };
        expect({ ...where, in: inside(view, her) && inside(view, him) }).toEqual({
          ...where,
          in: true,
        });
      }
    }
    expect([...seen].sort()).toEqual(['attic', 'balcony', 'hall', 'kitchen', 'music']);
  }, 120_000);

  it('builds one house for each room of a fade, not one for each step', () => {
    let together: LifePicture['together'];
    const real = createLife(1);
    const life = {
      update: real.update.bind(real),
      doing: real.doing,
      get picture() {
        return { ...real.picture, together };
      },
    };
    const floating = windowOf(life);
    expect(floating.at(0, state('rest')).built).toBe(1);
    together = both('kitchen');
    const pictures = new Set<string>();
    for (let now = 100; now < 100 + FADE_MS; now += 50) {
      const { built, data, wait } = floating.at(now, state('rest'));
      expect(built).toBe(2);
      expect(wait).toBeLessThanOrEqual(CHANGE_STEP_MS);
      pictures.add(String(data.slice(0, 4000)));
    }
    expect(pictures.size).toBeGreaterThanOrEqual(CHANGE_STEPS - 1);
    // both rooms are still in memory for the way back
    together = undefined;
    for (let now = 30_000; now < 30_000 + FADE_MS; now += 250) {
      expect(floating.at(now, state('rest')).built).toBe(2);
    }
  });
});

describe('less movement', () => {
  it('shows one still picture for each mode under all 12 skies', () => {
    const skies = TIMES.flatMap((time) => WEATHERS.map((weather) => ({ time, weather })));
    const poses = { focus: 'read', rest: 'rest', idle: 'idle' } as const;
    for (const outside of skies) {
      for (const mood of ['focus', 'rest', 'idle'] as const) {
        for (const lateNight of [false, true]) {
          const life = createLife(3);
          const floating = windowOf(life);
          // music, rain and a kettle that could all move
          const s = state(mood, { calm: true, outside, lateNight, music: true });
          const first = floating.at(1000, s);
          const before = first.data.slice();
          const { sofa } = life.picture;
          expect(sofa?.pose).toBe(lateNight && mood !== 'focus' ? 'rest' : poses[mood]);
          expect(first.rooms).toEqual(['hall']);
          expect(first.wait).toBeGreaterThanOrEqual(1000);
          for (const now of [1400, 2300, 3700, 8000, 61_000, 400_000, 2_000_000]) {
            const { data, rooms } = floating.at(now, s);
            expect(rooms).toEqual(['hall']);
            const moved = data.findIndex((v, i) => v !== before[i]);
            expect({ mood, outside, now, moved }).toEqual({ mood, outside, now, moved: -1 });
          }
        }
      }
    }
  }, 60_000);
});
