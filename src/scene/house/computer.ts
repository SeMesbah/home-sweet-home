/** Study under the balcony: an old computer on a wooden desk, chair, printer, wall shelf, ladder to the balcony. */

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
  rr,
  shadow,
  wood,
  type Random,
} from './base';

const { x0, x1, ceil, feet, back } = ROOMS.computer;

export const DESK = { x: 376, w: 45, top: 190 };

/** The beige of the old machines. */
const C = { light: 0xefe6cc, body: 0xddd0a6, mid: 0xbcab80, dark: 0x857660, slot: 0x4a4038 };

export const places = {
  computer: { x: 393, y: DESK.top },
  deskChair: { x: 366, y: feet - 10 },
  shelf: { x: 372, y: feet },
};

function desk(p: Picture): void {
  const { x, w, top } = DESK;
  shadow(p, x + w / 2, back + 1, w / 2 + 3, 2.5, 0.55);
  p.rect(x + 1, top + 2, w - 2, back - top - 2, 0x151833);
  // drawers
  box(p, x + w - 17, top + 3, 15, back - top - 3, wood[2], 0);
  for (const y of [top + 4, top + 9]) {
    p.rect(x + w - 16, y, 13, 4, wood[1]);
    p.rect(x + w - 16, y, 13, 1, wood[3]);
    p.rect(x + w - 11, y + 2, 3, 1, brass[3]);
  }
  p.rect(x + 1, top + 2, 4, back - top - 1, O);
  p.rect(x + 2, top + 2, 2, back - top - 2, wood[3]);
  p.rect(x + 2, top + 2, 1, back - top - 2, wood[4]);
  p.rect(x - 2, top - 1, w + 4, 5, O);
  p.rect(x - 1, top, w + 2, 3, wood[3]);
  p.rect(x - 1, top, w + 2, 1, wood[4]);
}

/** Flat case with a floppy slot and a deep tube monitor on it. */
function computer(p: Picture): void {
  const x = 379;
  const top = DESK.top - 1;
  const w = 28;
  box(p, x, top - 6, w, 6, C.body, 1);
  p.rect(x + 1, top - 6, w - 2, 1, C.light);
  p.rect(x + 1, top - 1, w - 2, 1, C.dark);
  p.rect(x + 14, top - 4, 11, 1, C.slot);
  p.rect(x + 21, top - 3, 3, 1, C.mid);
  for (let i = 0; i < 4; i++) p.rect(x + 3 + i * 2, top - 4, 1, 2, C.mid);
  p.glowing(() => p.px(x + 12, top - 3, 0x7af0a0));
  p.rect(x + 8, top - 8, 12, 2, O);
  p.rect(x + 9, top - 8, 10, 1, C.dark);
  const mx = x + 1;
  const my = top - 28;
  const mw = 26;
  const mh = 20;
  box(p, mx, my, mw, mh, C.body, 2);
  p.rect(mx + 2, my, mw - 4, 1, C.light);
  p.rect(mx, my + 2, 1, mh - 4, C.light);
  p.rect(mx + mw - 2, my + 2, 2, mh - 4, C.mid);
  p.rect(mx + 2, my + mh - 1, mw - 4, 1, C.dark);
  rr(p, mx + 2, my + 2, 22, 14, C.dark, 2);
  rr(p, mx + 3, my + 3, 20, 12, 0x0a1a18, 2);
  p.rect(mx + 17, my + 17, 2, 1, C.mid);
  p.rect(mx + 20, my + 17, 2, 1, C.mid);
  p.glowing(() => p.px(mx + 4, my + 17, 0xffb648));
  // the screen: lines of text and a small creature
  p.glowing(() => {
    rr(p, mx + 4, my + 4, 18, 10, 0x0f3a34, 1);
    const g = 0x7af0a0;
    const d = 0x3aa878;
    const lines = [
      [5, 5, 5],
      [7, 5, 3],
      [9, 5, 4],
      [11, 5, 2],
    ] as const;
    for (const [y, a, b] of lines) p.rect(mx + a, my + y, b, 1, d);
    p.rect(mx + 8, my + 11, 1, 1, 0xd8fff0);
    p.sprite(
      ['g...g.', 'ggggg.', 'gkgkg.', 'ggggg.', '.ggggg', '.ggggg', '.g.g.g'],
      { g, k: 0x0f3a34 },
      mx + 14,
      my + 5,
    );
  });
}

function onTheDesk(p: Picture): void {
  const top = DESK.top;
  // keyboard and mouse lie on the front edge of the desk
  p.rect(380, top - 1, 21, 4, O);
  p.rect(381, top - 1, 19, 3, C.body);
  p.rect(381, top - 1, 19, 1, C.light);
  for (let i = 382; i < 399; i += 2) p.px(i, top, C.dark);
  p.rect(385, top + 1, 9, 1, C.mid);
  p.rect(402, top - 1, 6, 4, O);
  p.rect(403, top, 4, 2, C.light);
  p.px(404, top, C.dark);
  p.line(402, top, 401, top - 2, C.dark);
  // printer with striped paper that folds down into a tray at its back
  box(p, 409, top - 9, 12, 8, C.body, 1);
  p.rect(410, top - 9, 10, 1, C.light);
  p.rect(410, top - 6, 10, 1, C.slot);
  p.rect(410, top - 2, 10, 1, C.dark);
  p.glowing(() => p.px(419, top - 4, 0x7af0a0));
  p.rect(410, top - 18, 10, 9, O);
  for (let y = 0; y < 8; y++) p.rect(411, top - 17 + y, 8, 1, y % 4 < 2 ? 0xf4eedc : 0xa8d0b0);
  for (let y = 0; y < 8; y += 2) {
    p.px(411, top - 17 + y, C.dark);
    p.px(418, top - 17 + y, C.dark);
  }
}

const CHAIR_BAR = 0x761f33;

function chair(p: Picture): void {
  const s = feet - 10;
  shadow(p, 366, back + 1, 9, 2, 0.5);
  p.rect(359, s - 14, 4, 24, O);
  p.rect(360, s - 14, 2, 23, wood[3]);
  p.rect(360, s - 14, 1, 23, wood[4]);
  p.rect(362, s - 12, 2, 7, O);
  p.rect(362, s - 12, 1, 7, CHAIR_BAR);
  box(p, 361, s, 11, 2, wood[4], 0);
  p.rect(361, s - 2, 11, 2, 0x9c2f3c);
  p.rect(362, s - 2, 9, 1, 0xc04a48);
  p.rect(369, s + 2, 4, 8, O);
  p.rect(370, s + 2, 2, 7, wood[3]);
  p.rect(362, s + 5, 8, 1, wood[2]);
}

function wallShelf(p: Picture, R: Random): void {
  board(p, 360, 178, 14);
  books(p, R, 361, 368, 178, 8, 0.15);
  // three floppy disks lean against the books
  const disks = [
    [368, 0x3a4c88],
    [370, 0x2a2636],
  ] as const;
  for (const [x, c] of disks) {
    p.rect(x, 173, 5, 5, O);
    p.rect(x, 173, 4, 5, c);
    p.rect(x + 1, 173, 2, 2, 0xc8c0b8);
    p.rect(x + 1, 176, 2, 2, 0xe8dcc4);
  }
}

export function drawBehind(p: Picture): void {
  const R = random(51);
  roomShell(p, ROOMS.computer, 0x1f2448, 0x2d3460, 15);
  floorBoards(p, x0, x1, feet, [0x4c2c38, 0x563238, 0x442638]);
  wallShelf(p, R);
  desk(p);
  computer(p);
  onTheDesk(p);
  chair(p);
  lantern(p, 415, ceil, ceil + 2);
}

export const lamps: readonly Lamp[] = [
  {
    room: 'computer',
    name: 'screen',
    x: 393,
    y: 172,
    rx: 46,
    ry: 40,
    color: 0x8ad8c0,
    power: 0.36,
    bloom: [20, 0.16],
    glow: 0x50d0a8,
  },
  {
    room: 'computer',
    name: 'lamp',
    x: 415,
    y: 165,
    rx: 70,
    ry: 54,
    color: 0xffc084,
    power: 0.72,
    bloom: [13, 0.28],
    glow: 0xffb850,
  },
];
