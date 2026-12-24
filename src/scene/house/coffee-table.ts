/**
 * The coffee table beside the sofa: books on its lower shelf, mugs, biscuits or the board game on
 * top, and the cat's cushion at its right end. Cushion, mugs and games come and go, so they are
 * drawn with the moving things.
 */

import { THINGS } from '../figures/parts-things';
import type { Picture } from '../pixels/picture';
import { books, box, COFFEE_TABLE, mix, O, random, ROOMS, shade, shadow, wood } from './base';

const { x, w, top, cushion } = COFFEE_TABLE;
const { back } = ROOMS.hall;
/** The board that carries the books. */
const SHELF = back - 2;
const LEG = 3;

export function drawCoffeeTable(p: Picture): void {
  const R = random(43);
  shadow(p, x + w / 2, back + 1, w / 2 + 4, 2.5, 0.55);
  // it is dark under the table top
  for (let y = top + 3; y < SHELF; y++) {
    for (let i = x + LEG; i < x + w - LEG; i++) shade(p, i, y, y < top + 6 ? 0.65 : 0.5);
  }
  p.rect(x, SHELF - 1, w, 4, O);
  p.rect(x, SHELF, w, 2, wood[2]);
  p.rect(x, SHELF, w, 1, wood[3]);
  // some stand at the left, three lie at the right, and there is room for one that is being read
  books(p, R, x + 5, x + 22, SHELF - 1, 8, 0.1, true);
  const lying = [
    [0, 13, 0x3a4c88],
    [1, 11, 0x8c2e38],
    [0, 10, 0x2f6458],
  ] as const;
  lying.forEach(([dx, length, c], k) => {
    const at = x + w - LEG - 15 + dx;
    const y = SHELF - 3 - k * 2;
    p.rect(at, y, length, 2, c);
    p.rect(at, y, length, 1, mix(c, 0xffe0a0, 0.3));
    p.px(at + length - 1, y + 1, 0xd8c8a0);
  });
  for (const a of [x + 1, x + w - LEG]) {
    p.rect(a - 1, top + 3, 4, back - top - 1, O);
    p.rect(a, top + 3, 2, back - top - 2, wood[2]);
    p.rect(a, top + 3, 1, back - top - 2, wood[4]);
  }
  box(p, x - 1, top, w + 2, 3, wood[3], 0);
  p.rect(x - 1, top, w + 2, 1, wood[4]);
  drawPlate(p);
}

/** The plate between the mugs. */
function drawPlate(p: Picture): void {
  p.rect(x + 6, top - 1, 5, 1, 0xe8dcc4);
  p.rect(x + 7, top - 2, 3, 1, 0xd89a50);
}

/** Where the cat sleeps. It lies on the table unless somebody plays there. */
export function drawCatCushion(p: Picture): void {
  const left = cushion.x - 12;
  const y = cushion.top - 2;
  box(p, left, y, 25, 4, 0xc9974a, 2);
  p.rect(left + 1, y + 2, 23, 1, 0xa8742e);
  for (let i = left + 3; i < left + 24; i += 6) p.px(i, y + 1, 0xf0c766);
  for (const corner of [left - 1, left + 25]) p.px(corner, y + 3, 0xf0c766);
}

/** s: the side of the handle. */
function mug(p: Picture, a: number, c: number, s: number): void {
  box(p, a, top - 5, 4, 4, c, 0);
  p.rect(a + 2, top - 4, 2, 3, mix(c, 0x140a30, 0.25));
  const handle = s > 0 ? a + 5 : a - 2;
  p.px(handle, top - 4, c);
  p.px(handle, top - 2, c);
  p.px(handle + s, top - 3, c);
  p.rect(a, top - 5, 4, 1, 0x4a1e18);
}

/** The middle of each mug and the row of its rim: where its steam rises. */
export const TABLE_MUGS = {
  his: { x: x + 4, y: top - 5 },
  hers: { x: x + 13, y: top - 5 },
};

/** The mugs that stand on the table: his is the cream one, hers the teal one. */
export function drawTableMugs(p: Picture, { hers, his }: { hers: boolean; his: boolean }): void {
  if (his) mug(p, x + 2, 0xe8dcc4, -1);
  if (hers) mug(p, x + 11, 0x3f8a80, 1);
  // the plate lies in front of their edges
  drawPlate(p);
}

/** Two pictures: a piece has moved. */
const BOARD: readonly [string[], string[]] = [
  [
    '....oRo...oDo........',
    '..oooRooRooDoooDoooo.',
    '.oiwiRiwRwiDiwiDiwiwo',
    'oiwiwiwiwiwiwiwiwiwo.',
    'oooooooooooooooooooo.',
  ],
  [
    '......oRo.oDo........',
    '..oooooRRooDoooDoooo.',
    '.oiwiwiRRwiDiwiDiwiwo',
    'oiwiwiwiwiwiwiwiwiwo.',
    'oooooooooooooooooooo.',
  ],
];
const BISCUITS = [
  '....oEEo....',
  '..oEeeeEoo..',
  '.oEeeEoeeEo.',
  'oooooooooooo',
  'oWWWWWWWWWWo',
  '.oooooooooo.',
];

/** In the middle, so that both reach it from their cushions. */
export function drawBoardGame(p: Picture, step = 0): void {
  p.sprite(BOARD[step % 2 ? 1 : 0], THINGS.palette, x + 11, top - 4);
}

export function drawBiscuitTray(p: Picture): void {
  p.sprite(BISCUITS, THINGS.palette, x + 3, top - 5);
}
