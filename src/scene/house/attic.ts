/** Attic under the main roof. Tall enough to walk in the middle; the hatch of the stair opens there. */

import type { Lamp } from '../pixels/light';
import type { Picture } from '../pixels/picture';
import {
  atticTop,
  bookcase,
  box,
  brass,
  brick,
  caseHeight,
  COLLAR_Y,
  FIRE_X,
  floorBoards,
  lantern,
  O,
  random,
  ROOMS,
  rr,
  shadow,
  standingCase,
  wine,
  wood,
  type Random,
} from './base';
import { NIGHT_LOOK, skyAt, type Look } from './look';
import { dropsOnPane } from './pane';
import { snowInWindow } from './snow';
import { bird } from './wide/birds';

const { x0, x1, feet, back } = ROOMS.attic;
const WINDOW = { x: 240, y: 56, r: 13 };
const COLLAR = COLLAR_Y;

export const places = {
  telescope: { x: 206, y: feet },
  roundWindow: { x: WINDOW.x, y: feet },
  shelf: { x: 188, y: feet },
  readingCushion: { x: 262, y: feet },
};

/** Boarded back wall, rafters along the slope, collar beam with a king post. The window has the wall below them to itself. */
function shell(p: Picture): void {
  for (let x = x0; x < x1; x++) {
    for (let y = atticTop(x); y < feet + 1; y++) {
      const d = y - atticTop(x);
      const boards = (x - x0) % 11 === 0 ? 0x2a1832 : (x - x0) % 11 === 1 ? 0x40294a : 0x36213e;
      p.px(x, y, d === 0 ? O : d === 1 ? wood[4] : d < 4 ? wood[2] : d === 4 ? O : boards);
    }
  }
  /** Half of the free width under the roof at height y. */
  const half = (y: number) => {
    let h = 0;
    while (atticTop(240 + h) + 3 < y) h++;
    return h;
  };
  const h = half(COLLAR);
  p.rect(239 - h, COLLAR - 1, h * 2 + 3, 5, O);
  p.rect(240 - h, COLLAR, h * 2 + 1, 3, wood[2]);
  p.rect(240 - h, COLLAR, h * 2 + 1, 1, wood[4]);
  p.rect(238, 23, 5, COLLAR - 24, O);
  p.rect(239, 23, 3, COLLAR - 23, wood[2]);
  p.rect(239, 23, 1, COLLAR - 23, wood[4]);
}

function chimneyStack(p: Picture): void {
  const a = FIRE_X - 10;
  const w = 20;
  for (let x = a; x < a + w; x++) {
    for (let y = atticTop(x) + 4; y < feet - 1; y++) {
      const edge = x === a || x === a + w - 1;
      const row = Math.floor((y - 60) / 4);
      const j = y - 60 - row * 4;
      const mortar = j === 3 || (x - a + (row % 2) * 4) % 8 === 0;
      p.px(x, y, edge ? O : mortar ? brick[0] : x < a + 3 ? brick[2] : brick[1]);
    }
  }
}

/** Stars and a planet with its ring, in a clear night. */
function nightView(p: Picture): void {
  const { x, y, r } = WINDOW;
  p.glowing(() => {
    p.ellipse(x, y, r - 0.4, r - 0.4, 0x27407e);
    p.ellipse(x - 1, y - 3, r - 4, r - 5, 0x335296);
    const stars = [
      [-7, -5],
      [-3, -9],
      [8, -7],
      [6, 6],
      [-5, 8],
      [10, 1],
      [3, 9],
    ] as const;
    for (const [a, b] of stars) p.px(x + a, y + b, 0xdfe6ff);
    p.rect(x + 3, y - 4, 3, 1, 0xa9bcf4);
    p.rect(x + 4, y - 5, 1, 3, 0xa9bcf4);
    p.px(x + 4, y - 4, 0xffffff);
    p.ellipse(x - 6, y + 4, 2.4, 2.4, 0xe8a878);
    p.px(x - 7, y + 3, 0xf8d0a0);
    p.line(x - 10, y + 6, x - 2, y + 2, 0xf4dcb0);
  }, 'pane');
}

const DROPS = [
  [-8, -3, 3],
  [-4, 4, 2],
  [3, -9, 2],
  [5, 2, 4],
  [9, -2, 2],
  [-6, 8, 1],
] as const;

/** Any other sky: clouds, by day a few birds, the first star at dusk; drops or snow on the glass. */
function view(p: Picture, look: Look): void {
  const { x, y, r } = WINDOW;
  const { clouds, snow } = look;
  const { time, weather } = look.outside;
  const inside = (i: number, j: number) => Math.hypot(i - x, j - y) <= r - 0.4;
  const put = (i: number, j: number, w: number, c: number) => {
    for (let k = i; k < i + w; k++) if (inside(k, j)) p.px(k, j, c);
  };
  for (let j = y - r; j <= y + r; j++)
    put(x - r, j, r * 2 + 1, skyAt(look, 20 + Math.round((j - y + r) / 4) * 13));
  if (clouds) {
    const [light, body, shade] = clouds.colours;
    for (const [a, b, w] of [
      [-11, 5, 12],
      [1, -5, 11],
    ] as const) {
      put(x + a + 4, y + b - 3, w - 8, light);
      put(x + a + 2, y + b - 2, w - 5, light);
      put(x + a, y + b - 1, w, body);
      put(x + a, y + b, w, body);
      put(x + a + 2, y + b + 1, w - 4, shade);
    }
  }
  if (weather === 'clear' && time === 'day') {
    bird(p, x - 5, y - 4, 0x34648c);
    bird(p, x + 6, y + 6, 0x34648c);
  } else if (weather === 'clear') {
    p.rect(x - 7, y - 5, 3, 1, 0xffe8d8);
    p.rect(x - 6, y - 6, 1, 3, 0xffe8d8);
  }
  if (weather === 'rain') dropsOnPane(p, x, y, DROPS, inside);
  if (snow) {
    const floor = (i: number) => y + Math.floor(Math.sqrt((r - 0.4) ** 2 - (i - x) ** 2)) + 1;
    snowInWindow(p, snow.onLand, x - 9, x + 10, floor);
  }
}

function roundWindow(p: Picture, look: Look): void {
  const { x, y, r } = WINDOW;
  p.ellipse(x, y, r + 4, r + 4, O);
  p.ellipse(x, y, r + 3, r + 3, wood[4]);
  p.ellipse(x, y, r + 2, r + 2, wood[2]);
  p.ellipse(x, y, r + 0.6, r + 0.6, O);
  if (look.night) nightView(p);
  else p.glowing(() => view(p, look), 'pane');
  p.rect(x, y - r, 1, r * 2, wood[2]);
  p.rect(x - r, y, r * 2, 1, wood[2]);
  for (let a = 0.39; a < 6.28; a += 0.785) {
    p.px(x + Math.cos(a) * (r + 2.4), y + Math.sin(a) * (r + 2.4), brass[3]);
  }
}

/** Stands on three legs and looks out of the round window. */
function telescope(p: Picture): void {
  const cx = 209;
  const cy = 75;
  shadow(p, cx, back + 1, 11, 2, 0.5);
  for (const d of [-8, 0, 8]) {
    p.line(cx, cy, cx + d, back, O);
    p.line(cx + 1, cy, cx + d + 1, back, wood[4]);
  }
  // the tube: dots that grow thicker, first as outline, then in brass
  const passes = [
    [1, O],
    [0, brass[2]],
  ] as const;
  for (const [g, c] of passes) {
    for (let t = 0; t <= 1; t += 0.03) {
      p.ellipse(201 + t * 22, 79 - t * 13, 1.6 + t * 1.6 + g, 1.6 + t * 1.6 + g, c);
    }
  }
  p.line(201, 77, 221, 65, brass[4]);
  p.line(212, 69, 215, 75, brass[0]);
  p.ellipse(224, 65.5, 2, 3.2, 0x9fd0e8);
  p.px(223, 64, 0xffffff);
  p.ellipse(199, 80, 1.5, 1.5, brass[1]);
  p.ellipse(cx, cy, 2, 2, brass[1]);
}

/** A cushion with an open book on it. */
function cushion(p: Picture): void {
  shadow(p, 262, back + 1, 11, 2, 0.5);
  box(p, 253, back - 6, 18, 6, wine[2], 2);
  p.rect(255, back - 5, 14, 1, wine[4]);
  p.sprite(
    ['wwwwowwww', 'wkkwowkkw', 'rrrrrrrrr'],
    { o: O, w: 0xf6ecd4, k: 0xa89078, r: 0x3a4c88 },
    258,
    back - 9,
  );
}

/** Globe on the low bookcase, and a chest where the roof is lowest. */
function rightCorner(p: Picture, R: Random): void {
  const top = back - caseHeight(1, 14);
  shadow(p, 315, back + 1, 13, 2, 0.5);
  bookcase(p, R, 304, top, 22, 1, 14, 0.15);
  rr(p, 304, top - 9, 9, 9, O, 3);
  rr(p, 305, top - 8, 7, 7, 0x3a6a9c, 2);
  p.rect(306, top - 7, 3, 2, 0x6aa064);
  p.rect(309, top - 4, 2, 2, 0x6aa064);
  p.px(309, top - 7, 0xa8d0f0);
  p.rect(306, top - 1, 5, 1, brass[3]);
  p.rect(312, top - 6, 1, 4, brass[2]);
  box(p, 329, back - 7, 10, 7, wood[3], 1);
  p.rect(329, back - 5, 10, 1, brass[1]);
  p.rect(333, back - 5, 2, 2, brass[3]);
}

export function drawBehind(p: Picture, look: Look = NIGHT_LOOK): void {
  const R = random(81);
  shell(p);
  floorBoards(p, x0, x1, feet, [0x4e2a34, 0x583034, 0x462432], 5);
  chimneyStack(p);
  roundWindow(p, look);
  shadow(p, 184, back + 1, 13, 2, 0.5);
  standingCase(p, R, 173, back, 21, 2, 14, 0.15);
  telescope(p);
  cushion(p);
  rightCorner(p, R);
  lantern(p, 272, atticTop(272) + 4, 44);
}

export const lamps: readonly Lamp[] = [
  {
    room: 'attic',
    name: 'lantern',
    x: 272,
    y: 48,
    rx: 84,
    ry: 56,
    color: 0xffc070,
    power: 0.68,
    bloom: [16, 0.3],
    glow: 0xffb850,
  },
  {
    room: 'attic',
    name: 'round window',
    x: WINDOW.x,
    y: WINDOW.y,
    rx: 56,
    ry: 44,
    color: 0x7890e8,
    power: 0.42,
  },
  {
    room: 'attic',
    name: 'warm corner',
    x: 186,
    y: 74,
    rx: 52,
    ry: 36,
    color: 0xe09060,
    power: 0.36,
  },
];
