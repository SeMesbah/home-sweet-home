/** Kitchen above the music room. Free floor on the left (side door) and on the right (ladder). */

import type { Lamp } from '../pixels/light';
import type { Picture } from '../pixels/picture';
import {
  board,
  books,
  box,
  brass,
  floorBoards,
  lantern,
  O,
  random,
  ROOMS,
  roomShell,
  wood,
  type Random,
} from './base';

const { x0, x1, ceil, feet, back } = ROOMS.kitchen;
const COUNTER = { x: 54, w: 46, top: 131 };

export const places = { stove: { x: 90, y: feet }, counter: { x: 64, y: feet } };

function shelves(p: Picture, R: Random): void {
  board(p, 56, 113, 40);
  books(p, R, 57, 72, 113, 8, 0.2);
  const jars = [
    [75, 0x7d2a34],
    [84, 0x3f8a80],
  ] as const;
  for (const [x, c] of jars) {
    box(p, x, 106, 6, 6, c, 2);
    p.rect(x + 1, 105, 4, 1, 0xe8dcc4);
  }
}

function mugRail(p: Picture): void {
  p.rect(56, 118, 22, 1, brass[2]);
  for (const x of [56, 77]) p.px(x, 117, brass[3]);
  const mugs = [
    [57, 0xe8dcc4],
    [64, 0xb4483e],
    [71, 0xcf9a3c],
  ] as const;
  for (const [x, c] of mugs) {
    p.rect(x + 1, 119, 1, 1, brass[3]);
    box(p, x, 120, 4, 5, c, 1);
    p.rect(x + 4, 121, 2, 1, c);
    p.px(x + 5, 122, c);
    p.rect(x + 4, 123, 2, 1, c);
  }
}

function counter(p: Picture): void {
  const { x, w, top } = COUNTER;
  box(p, x, top + 3, w, back - top - 3, wood[2], 1);
  p.rect(x - 2, top - 1, w + 4, 4, O);
  p.rect(x - 1, top, w + 2, 2, wood[4]);
  p.rect(x - 1, top + 2, w + 2, 1, wood[1]);
  for (const door of [x + 2, x + 13]) {
    p.rect(door, top + 5, 9, 7, wood[1]);
    p.rect(door, top + 5, 9, 1, wood[3]);
    p.rect(door + 3, top + 8, 3, 1, brass[3]);
  }
  // iron stove built into the right half of the counter
  p.rect(x + 25, top, 19, back - top, 0x2a2636);
  p.rect(x + 25, top, 19, 2, 0x5a5670);
  p.rect(x + 25, top + 3, 19, 1, O);
  p.rect(x + 28, top + 5, 13, 1, brass[2]);
  p.rect(x + 28, top + 7, 13, 6, O);
  p.glowing(() => {
    p.rect(x + 29, top + 8, 11, 4, 0xc4481e);
    p.rect(x + 31, top + 9, 7, 3, 0xff8a3c);
    p.rect(x + 33, top + 10, 3, 2, 0xffd070);
  });
}

/** Kettle, loaf and jar stand on the counter. */
function things(p: Picture): void {
  const top = COUNTER.top;
  box(p, 85, top - 8, 11, 7, 0xc07038, 3);
  p.rect(87, top - 7, 3, 1, 0xffd090);
  p.line(84, top - 4, 82, top - 6, 0xd88048);
  p.line(84, top - 3, 82, top - 5, 0x8a4428);
  p.rect(87, top - 11, 7, 1, O);
  p.rect(86, top - 10, 1, 1, O);
  p.rect(94, top - 10, 1, 1, O);
  p.rect(89, top - 9, 3, 1, brass[3]);
  // steam
  p.glowing(() => {
    for (let j = 0; j < 5; j++) {
      p.px(81 + Math.round(Math.sin(j * 0.9)), top - 8 - j, j < 3 ? 0xd8cce0 : 0x948aa8);
    }
  });
  box(p, 56, top - 4, 11, 3, 0xc08048, 1);
  p.px(59, top - 3, 0xf0c080);
  p.px(63, top - 3, 0xf0c080);
}

/** Herbs dry on a bar that hangs from the ceiling. */
function herbs(p: Picture): void {
  p.rect(100, ceil, 1, 8, 0x8a6a50);
  p.rect(105, ceil, 1, 8, 0x8a6a50);
  p.rect(99, 106, 8, 1, brass[2]);
  const bunches = [
    [101, 0x4c7a46],
    [105, 0x5c7a3c],
  ] as const;
  for (const [x, c] of bunches) {
    p.rect(x, 107, 1, 3, 0xc0a070);
    p.ellipse(x, 112, 1.5, 3.5, c);
    p.px(x - 1, 111, 0x8ab86a);
  }
}

export function drawBehind(p: Picture): void {
  const R = random(21);
  roomShell(p, ROOMS.kitchen, 0x3c2a42, 0x4a3450, 13);
  floorBoards(p, x0, x1, feet);
  shelves(p, R);
  mugRail(p);
  counter(p);
  things(p);
  herbs(p);
  lantern(p, 115, ceil, ceil + 3);
}

export const lamps: readonly Lamp[] = [
  {
    room: 'kitchen',
    name: 'lamp',
    x: 115,
    y: 108,
    rx: 74,
    ry: 54,
    color: 0xffb868,
    power: 0.72,
    bloom: [15, 0.3],
    glow: 0xffb850,
  },
  { room: 'kitchen', name: 'stove', x: 88, y: 140, rx: 40, ry: 26, color: 0xff8a44, power: 0.5 },
];
