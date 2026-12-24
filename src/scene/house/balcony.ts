/** Balcony on top of the study: a real house wall with door and window, awning, lantern string, railing in front. */

import type { Lamp } from '../pixels/light';
import { mix, type Picture } from '../pixels/picture';
import { box, brass, O, pick, random, ROOMS, rr, wine, wood, type Random } from './base';
import { NIGHT_LOOK, skyAt, type Look } from './look';

const { x0, feet, back } = ROOMS.balcony;
const WALL = { x: x0, right: 405, top: 95 };
const DOOR = { x: 361, w: 16, top: 106 };
const POST = 445;
/** Warm light behind the glass. */
const PANE = 0xe89a4c;
const PANE_LIT = 0xf8bc6c;

export const places = { stool: { x: 390, y: 134 }, door: { x: DOOR.x + DOOR.w / 2, y: feet } };

/** Plastered wall of the upper floor: timber frame, stone foot, closed at the top by its own roof. */
function wall(p: Picture, R: Random): void {
  p.rect(WALL.x, WALL.top, WALL.right - WALL.x, feet - WALL.top, 0x5a3e54);
  for (let i = 0; i < 70; i++) {
    p.rect(
      WALL.x + Math.floor(R() * 46),
      WALL.top + 3 + Math.floor(R() * 44),
      2,
      1,
      i % 2 ? 0x64475c : 0x4e364a,
    );
  }
  p.rect(WALL.x, WALL.top, WALL.right - WALL.x, 3, wood[2]);
  p.rect(WALL.x, WALL.top + 3, WALL.right - WALL.x, 1, O);
  p.rect(WALL.right - 5, WALL.top, 5, feet - WALL.top, O);
  p.rect(WALL.right - 4, WALL.top, 3, feet - WALL.top, wood[2]);
  p.rect(WALL.right - 4, WALL.top, 1, feet - WALL.top, wood[4]);
}

/** Glass that looks out: by day it mirrors the sky, with one bright stripe across. */
function mirror(p: Picture, look: Look, x: number, y: number, w: number, h: number): void {
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      if (p.get(x + i, y + j) !== PANE && p.get(x + i, y + j) !== PANE_LIT) continue;
      const stripe = (i + j) % 11 < 3 ? 0.55 : 0;
      p.px(x + i, y + j, mix(skyAt(look, 40 + j * 7), 0xffffff, stripe));
    }
  }
}

function door(p: Picture, look: Look): void {
  const { x, w, top } = DOOR;
  const h = feet - top - 1;
  // arched above, straight below: each layer is a rounded and a plain rectangle
  rr(p, x - 2, top - 2, w + 4, h + 3, O, 8);
  p.rect(x - 2, top + 10, w + 4, h - 9, O);
  rr(p, x - 1, top - 1, w + 2, h + 2, wood[4], 7);
  p.rect(x - 1, top + 10, w + 2, h - 9, wood[4]);
  rr(p, x, top, w, h + 1, wood[2], 6);
  p.rect(x, top + 10, w, h - 9, wood[2]);
  p.glowing(() => {
    rr(p, x + 2, top + 2, w - 4, 20, PANE, 5);
    p.rect(x + 2, top + 12, w - 4, 10, PANE);
    p.rect(x + 3, top + 8, w - 6, 6, PANE_LIT);
    if (!look.lanterns) mirror(p, look, x + 2, top + 2, w - 4, 20);
  });
  p.rect(x + w / 2 - 1, top + 2, 2, 20, wood[2]);
  p.rect(x + 2, top + 12, w - 4, 1, wood[2]);
  p.rect(x + 2, top + 26, w - 4, 11, wood[1]);
  p.rect(x + 2, top + 26, w - 4, 1, wood[3]);
  p.rect(x + w - 4, top + 23, 2, 2, brass[4]);
}

function window(p: Picture, look: Look): void {
  box(p, 383, 112, 14, 15, wood[3], 1);
  p.glowing(() => {
    p.rect(385, 114, 10, 11, PANE);
    p.rect(386, 116, 8, 5, PANE_LIT);
    if (!look.lanterns) mirror(p, look, 385, 114, 10, 11);
  });
  p.rect(389, 114, 2, 11, wood[2]);
  p.rect(385, 119, 10, 1, wood[2]);
  box(p, 382, 127, 16, 2, wood[4], 0);
}

/** Striped cloth on a bar that is screwed to the wall right under the eaves. */
function awning(p: Picture): void {
  const a = 357;
  const b = 402;
  const y = 99;
  p.rect(a - 1, y - 1, b - a + 2, 1, O);
  p.rect(a, y, b - a, 1, brass[3]);
  for (let x = a; x < b; x++) {
    const k = x - a;
    const stripe = Math.floor(k / 5) % 2;
    // the scalloped hem
    const d = 5 + Math.round(Math.sin((((k % 5) + 0.5) / 5) * Math.PI) * 2);
    p.rect(x, y + 1, 1, d, stripe ? 0xd8b87c : wine[3]);
    p.px(x, y + 1, stripe ? 0xf4dca0 : wine[4]);
    p.px(x, y + 4, stripe ? 0xb89460 : wine[2]);
    p.px(x, y + 1 + d, O);
  }
}

function stool(p: Picture): void {
  const y = back - 11;
  for (const x of [385, 393]) {
    p.rect(x - 1, y + 2, 4, 10, O);
    p.rect(x, y + 2, 2, 9, wood[3]);
    p.rect(x, y + 2, 1, 9, wood[4]);
  }
  box(p, 383, y, 14, 2, wood[4], 0);
  // an open book
  p.sprite(
    ['wwwwowwww', 'wkkwowkkw', 'rrrrrrrrr'],
    { o: O, w: 0xf6ecd4, k: 0xa89078, r: 0x8a2c3a },
    385,
    y - 3,
  );
}

const LANTERNS = [
  [413, 101, 0xffb858],
  [424, 103, 0xf07a58],
  [435, 102, 0xffd878],
] as const;

function lanternString(p: Picture, lit: boolean): void {
  p.rect(POST - 1, 97, 4, feet - 96, O);
  p.rect(POST, 97, 2, feet - 97, wood[2]);
  p.rect(POST, 97, 1, feet - 97, wood[4]);
  p.rect(POST - 1, 95, 4, 2, brass[3]);
  p.rect(404, 98, 3, 1, brass[3]);
  let prev: readonly [number, number] = [406, 98];
  for (let i = 1; i <= 20; i++) {
    const x = 406 + i * 1.95;
    const y = 98 + Math.sin((i / 20) * Math.PI) * 4;
    p.line(pick(prev, 0), pick(prev, 1), x, y, O);
    prev = [x, y];
  }
  for (const [x, y, c] of LANTERNS) {
    p.rect(x - 1, y - 1, 3, 1, brass[1]);
    const paper = () => {
      rr(p, x - 2, y, 5, 6, lit ? c : mix(c, 0x9c8478, 0.45), 2);
      p.rect(x, y + 1, 1, 4, lit ? 0xfff0c0 : mix(c, 0xd8c8b0, 0.6));
    };
    if (lit) p.glowing(paper);
    else paper();
    p.rect(x - 1, y + 6, 3, 1, brass[1]);
  }
}

export function drawBehind(p: Picture, look: Look = NIGHT_LOOK): void {
  const R = random(61);
  wall(p, R);
  door(p, look);
  window(p, look);
  awning(p);
  lanternString(p, look.lanterns);
  for (let x = x0; x < 448; x++) {
    p.rect(x, feet - 4, 1, 5, x % 9 ? wood[2] : wood[1]);
    p.px(x, feet - 4, x < WALL.right ? wood[0] : wood[3]);
  }
  stool(p);
}

/** Railing on the front edge, with a flower box hooked over it. */
export function drawFront(p: Picture): void {
  const R = random(62);
  const top = feet - 13;
  const end = 449;
  for (let x = x0 + 4; x < end - 2; x += 6) {
    p.rect(x - 1, top + 3, 3, 11, O);
    p.rect(x, top + 3, 1, 11, brass[2]);
  }
  p.rect(x0, top - 1, end - x0, 5, O);
  p.rect(x0, top, end - x0, 3, wood[4]);
  p.rect(x0, top, end - x0, 1, 0xd89a58);
  p.rect(x0, top + 2, end - x0, 1, wood[3]);
  p.rect(x0, feet - 1, end - x0, 2, wood[3]);
  for (const x of [402, end - 3]) {
    p.rect(x - 1, top - 3, 5, 18, O);
    p.rect(x, top - 2, 3, 16, wood[3]);
    p.rect(x, top - 2, 1, 16, wood[4]);
    p.rect(x, top - 3, 3, 1, brass[3]);
  }
  const greens = [0x2c6448, 0x3f8054, 0x6cac64];
  for (let i = 0; i < 26; i++) {
    const x = 407 + Math.floor(R() * 13);
    const y = top - 4 + Math.floor(R() * 6);
    p.rect(x, y, 2, 2, pick(greens, i % 3));
  }
  box(p, 407, top + 1, 14, 6, 0xa8583c, 1);
  const flowers = [
    [409, -3],
    [414, -5],
    [418, -2],
  ] as const;
  for (const [x, y] of flowers) {
    p.rect(x - 1, top + y, 3, 1, 0xf0a0b0);
    p.rect(x, top + y - 1, 1, 3, 0xf0a0b0);
    p.px(x, top + y, 0xffe890);
  }
}

export const lamps: readonly Lamp[] = [
  {
    room: 'balcony',
    name: 'door light',
    x: 369,
    y: 122,
    rx: 46,
    ry: 42,
    color: 0xffb060,
    power: 0.62,
    bloom: [15, 0.18],
    glow: 0xffa850,
  },
  {
    room: 'balcony',
    name: 'window light',
    x: 390,
    y: 120,
    rx: 30,
    ry: 28,
    color: 0xffb060,
    power: 0.3,
  },
  ...LANTERNS.map(([x, y]): Lamp => ({
    room: 'balcony',
    name: 'lantern',
    x,
    y: y + 3,
    rx: 34,
    ry: 40,
    color: 0xffb870,
    power: 0.34,
    bloom: [11, 0.28],
    glow: 0xffa850,
  })),
];
