/** Red sofa and rug. The seat is 13 above the feet line, so feet rest on the back of the rug. */

import type { Picture } from '../pixels/picture';
import { box, brass, O, pick, ROOMS, rr, shadow, SOFA, wine, type Colours5 } from './base';

const { back } = ROOMS.hall;
const vel: Colours5 = [0x2c0b20, 0x4c122c, 0x6e1c34, 0x94283a, 0xbc4248];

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
