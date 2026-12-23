/** The stair from the hall to the attic: one straight, steep flight with treads, a side board and a handrail. */

import type { Picture } from '../pixels/picture';
import { brass, mix, O, STAIR, wood } from './base';

const { footX, topX, y0, y1 } = STAIR;

/** Middle of the stair at height y. */
export const stairX = (y: number) => topX + ((y - y1) * (footX - topX)) / (y0 - y1);

const RISE = 7.25;
const HALF = 5;
const RAIL = 15;

export function drawStair(p: Picture): void {
  for (let y = y1 - 1; y < y0 + 1; y++) {
    const c = Math.round(stairX(y));
    p.rect(c - HALF - 1, y, HALF * 2 + 3, 1, O);
    p.rect(c - HALF, y, HALF * 2 + 1, 1, wood[0]);
    p.rect(c - HALF, y, 2, 1, wood[3]);
    p.px(c - HALF, y, wood[4]);
    p.rect(c + HALF - 1, y, 2, 1, wood[2]);
  }
  for (let y = y1; y < y0 - 2; y += RISE) {
    const c = Math.round(stairX(y));
    const tread = Math.round(y);
    p.rect(c - HALF, tread, HALF * 2 + 1, 2, wood[4]);
    p.rect(c - HALF, tread, HALF * 2 + 1, 1, mix(wood[4], 0xffd890, 0.35));
    p.rect(c - HALF + 2, tread + 2, HALF * 2 - 3, 1, O);
  }
  // handrail: thin rods on the right end of every second step, a rail over them, a post at both ends
  const rail = (y: number) => [stairX(y) + HALF, y - RAIL] as const;
  for (let y = y1 + RISE; y < y0 - 4; y += RISE * 2) {
    const [a, b] = rail(y);
    p.rect(Math.round(a), b, 1, RAIL, brass[1]);
  }
  const [ax, ay] = rail(y1);
  const [bx, by] = rail(y0);
  const posts = [
    [ax, y1 - RAIL - 3],
    [bx, y0 - RAIL - 3],
  ] as const;
  for (const [x, y] of posts) {
    p.rect(Math.round(x) - 1, y, 4, RAIL + 4, O);
    p.rect(Math.round(x), y + 1, 2, RAIL + 2, wood[3]);
    p.rect(Math.round(x), y + 1, 1, RAIL + 2, wood[4]);
    p.rect(Math.round(x), y, 2, 2, brass[3]);
  }
  p.line(ax, ay + 1, bx, by + 1, O);
  p.line(ax, ay, bx, by, brass[3]);
  p.line(ax, ay - 1, bx, by - 1, brass[2]);
}
