/** Red sofa, rug and the small tea table. The seat is 11 above the feet line. */

import type { Picture } from '../pixels/picture';
import {
  box,
  brass,
  mix,
  O,
  pick,
  ROOMS,
  rr,
  shadow,
  SOFA,
  wine,
  wood,
  type Colours5,
} from './base';

const { back } = ROOMS.hall;
const vel: Colours5 = [0x2c0b20, 0x4c122c, 0x6e1c34, 0x94283a, 0xbc4248];

export const TABLE = { x: 253, w: 17, top: 196 };

export function drawSofa(p: Picture): void {
  const { x: cx, w, seat } = SOFA;
  const x = cx - w / 2;
  // rug
  rr(p, x - 3, 203, w + 5, 7, O, 3);
  rr(p, x - 2, 203, w + 3, 6, brass[1], 3);
  rr(p, x, 204, w - 1, 5, 0x252a54, 2);
  for (let i = x + 1; i < x + w; i += 8) {
    p.px(i, 206, brass[3]);
    p.px(i - 1, 206, wine[4]);
    p.px(i + 1, 206, wine[4]);
  }
  shadow(p, cx, back + 1, w / 2 + 2, 2.5, 0.55);
  // back with buttons
  box(p, x + 5, 171, w - 10, 26, vel[2], 8);
  rr(p, x + 9, 172, w - 18, 3, vel[3], 1);
  for (let i = x + 13; i < x + w - 10; i += 9) {
    for (const y of [179, 187]) {
      const a = i + (y === 187 ? 4 : 0);
      if (a > x + w - 12) continue;
      p.px(a, y, vel[0]);
      p.px(a, y - 1, vel[3]);
      p.px(a - 2, y - 2, vel[1]);
      p.px(a + 2, y - 2, vel[1]);
    }
  }
  // seat
  box(p, x + 4, seat - 3, w - 8, 10, vel[1], 2);
  rr(p, x + 5, seat - 3, w - 10, 5, vel[3], 2);
  p.rect(x + 9, seat - 3, w - 18, 1, vel[4]);
  p.rect(cx, seat - 2, 1, 4, vel[1]);
  for (let i = x + 7; i < x + w - 5; i += 4) p.px(i, back - 2, brass[3]);
  // arms
  for (const a of [x, x + w - 12]) {
    box(p, a, 185, 12, 19, vel[2], 5);
    rr(p, a + 1, 186, 10, 6, vel[3], 3);
    p.rect(a + 3, 187, 5, 1, vel[4]);
    p.ellipse(a + 5.5, 196.5, 2.6, 2.6, vel[1]);
    p.rect(a + 5, 196, 2, 2, brass[3]);
  }
  for (const a of [x + 2, x + w - 6]) box(p, a, back, 4, 1, brass[2], 0);
  // knitted blanket over the left end of the back
  const knit = [0xcf9a3c, 0xcf9a3c, 0xe8d8b0, 0x3f7a70];
  for (let y = 170; y < 184; y++) {
    for (let i = x + 6; i < x + 15; i++) {
      if (y < 182 || i % 2) p.px(i, y, pick(knit, Math.floor((y + (i % 2)) / 3) % 4));
    }
  }
}

/** Beside the right arm, so that the legs of the readers stay free. */
export function drawTeaTable(p: Picture): void {
  shadow(p, TABLE.x + TABLE.w / 2, back + 1, 11, 2, 0.5);
  const { x, w, top } = TABLE;
  for (const a of [x + 2, x + w - 4]) {
    p.rect(a - 1, top + 2, 4, back - top - 1, O);
    p.rect(a, top + 2, 2, back - top - 2, wood[2]);
    p.rect(a, top + 2, 1, back - top - 2, wood[4]);
  }
  box(p, x, top, w, 2, wood[4], 0);
  p.rect(x + 3, top + 5, w - 6, 1, wood[2]);
  drawPlate(p);
}

/** The plate between the mugs. */
function drawPlate(p: Picture): void {
  const { x, top } = TABLE;
  p.rect(x + 6, top - 1, 5, 1, 0xe8dcc4);
  p.rect(x + 7, top - 2, 3, 1, 0xd89a50);
}

/** s: the side of the handle. */
function mug(p: Picture, a: number, c: number, s: number): void {
  const { top } = TABLE;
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
  his: { x: TABLE.x + 4, y: TABLE.top - 5 },
  hers: { x: TABLE.x + TABLE.w - 4, y: TABLE.top - 5 },
};

/** The mugs that stand on the table: his is the cream one, hers the teal one. */
export function drawTableMugs(p: Picture, { hers, his }: { hers: boolean; his: boolean }): void {
  const { x, w } = TABLE;
  if (his) mug(p, x + 2, 0xe8dcc4, -1);
  if (hers) mug(p, x + w - 6, 0x3f8a80, 1);
  // the plate lies in front of their edges
  drawPlate(p);
}

/** The steam of the two mugs as the finished picture has it. The house itself now has none. */
export function drawFirstSteam(p: Picture): void {
  const { x, w, top } = TABLE;
  p.glowing(() => {
    for (const a of [x + 3, x + w - 4]) {
      for (let j = 0; j < 3; j++) {
        p.px(a + (j === 1 ? 1 : 0), top - 7 - j, j < 2 ? 0xdccce0 : 0xa090b0);
      }
    }
  });
}
