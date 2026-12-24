/** Snow that lies: on trees, roofs, the bridge, the balcony and the sills. */

import type { Colour, Picture } from '../pixels/picture';
import { BRIDGE, bridgeTop, CAT_LADDER, FIRE_X, gableTop, wingTop } from './base';
import { annexTop, catLadderAt } from './frame';

/** Its bright top, its body and its blue lower edge. */
export type Snow = readonly [Colour, Colour, Colour];

/** Even waves, so that the lower edge of the snow is soft and the same in every view. */
const wave = (x: number) =>
  Math.sin(x / 5.3) + Math.sin(x / 2.3 + 1) * 0.6 + Math.sin(x / 13) * 0.7;

/** One column that lies on `y`, `deep` pixels of it over the edge below. */
function column(p: Picture, x: number, y: number, deep: number, [top, body, low]: Snow): void {
  p.rect(x, y, 1, deep, body);
  p.px(x, y, top);
  if (deep > 2) p.px(x, y + deep - 1, low);
}

/** Snow along an edge from x0 up to x1. `thick`: how far it hangs down over the edge. */
export function snowAlong(
  p: Picture,
  snow: Snow,
  x0: number,
  x1: number,
  edge: (x: number) => number,
  thick: number,
  over = 1,
): void {
  for (let x = x0; x < x1; x++) {
    const ends = x < x0 + 2 || x >= x1 - 2 ? 1 : 0;
    const down = Math.max(1, Math.round(thick + wave(x) * Math.min(1, thick / 3)) - ends);
    column(p, x, edge(x) - over + ends, down + over, snow);
  }
}

/** On one row of a tier of a pine: thick near its top and along both sides. */
export function snowOnTier(
  p: Picture,
  [top, body, low]: Snow,
  cx: number,
  y: number,
  half: number,
  row: number,
  rows: number,
): void {
  const share = row / rows;
  if (share > 0.82) return;
  const rag = (Math.round(y) + cx) % 3 === 0 ? 1 : 0;
  const left = Math.max(1, Math.round(half * (1.15 - share)) + rag);
  const right = Math.max(1, Math.round(half * (0.75 - share * 0.8)) - rag);
  p.rect(cx - half, y, Math.min(left, half + 1), 1, body);
  p.rect(cx + half - right + 1, y, right, 1, low);
  p.px(cx - half, y, top);
}

/** A cap on a round crown, thickest in the middle. */
export function snowOnCrown(p: Picture, snow: Snow, cx: number, cy: number, r: number): void {
  for (let x = Math.ceil(cx - r * 0.92); x <= cx + r * 0.92; x++) {
    const u = (x - cx) / r;
    const round = Math.sqrt(Math.max(0, 1 - u * u));
    const y = Math.round(cy - r * 0.85 * round);
    const deep = Math.max(1, Math.round(r * 0.42 * round + wave(x) * 0.8));
    column(p, x, y - 1, deep + 1, snow);
    // some has fallen onto the lower twigs
    if ((x * 7 + Math.round(cy)) % 11 < 3 && r > 7) {
      p.rect(x, y + deep + 3 + ((x * 5) % 4), 2, 1, snow[1]);
    }
  }
}

/** Under the roofs' edges, a few icicles: [x, y, length]. */
const ICICLES = [
  [39, 94, 3],
  [47, 94, 2],
  [357, 96, 2],
  [403, 97, 3],
  [408, 96, 2],
] as const;

/** Everything of the house that is not in front of the people. */
export function snowOnHouse(p: Picture, snow: Snow): void {
  const [top, body, low] = snow;
  const flat = (y: number) => () => y;
  // chimney and its two pots
  snowAlong(p, snow, FIRE_X - 14, FIRE_X + 13, flat(14), 2, 2);
  snowAlong(p, snow, FIRE_X - 9, FIRE_X - 1, flat(8), 1, 1);
  snowAlong(p, snow, FIRE_X, FIRE_X + 8, flat(9), 1, 1);
  // roofs; the big one lies over the other two
  const under = (top: (x: number) => number) => (x: number) =>
    Math.abs(x - 84) < 13 || top(x) > gableTop(x) - 1 ? -999 : top(x);
  snowAlong(p, snow, 28, 148, under(wingTop), 5, 2);
  snowAlong(p, snow, 340, 412, under(annexTop), 4, 2);
  snowAlong(p, snow, 111, 369, gableTop, 5, 2);
  snowAlong(p, snow, 69, 100, (x) => 59 + Math.round(Math.abs(x - 84) * 0.95), 3, 2);
  // what has slid down onto the tiles, and the edge over the kitchen
  for (let y = 66; y < 92; y++) {
    for (let x = 32; x < 142; x++) {
      if (Math.abs(x - 84) < 16 || y < (x < 112 ? wingTop(x) : gableTop(x)) + 7) continue;
      const row = Math.floor(y / 6);
      const patch = Math.sin(x / 6 + row * 2.4) + Math.sin(x / 3.1 - row) * 0.5;
      if (y % 6 === 2 && patch > 0.7) p.px(x, y, body);
      if (y % 6 === 3 && patch > 1.05) p.px(x, y, low);
    }
  }
  // sill and frame of the dormer, awning, sill and book on the balcony
  p.rect(75, 86, 19, 1, body);
  p.rect(75, 87, 19, 1, low);
  snowAlong(p, snow, 356, 403, flat(99), 2, 1);
  p.rect(382, 126, 16, 1, top);
  p.rect(383, 127, 14, 1, body);
  snowAlong(p, snow, 383, 397, flat(134), 1, 1);
  p.rect(444, 94, 4, 1, top);
  p.rect(444, 95, 4, 1, body);
  for (const x of [413, 424, 435])
    p.rect(x - 1, x === 413 ? 100 : x === 424 ? 102 : 101, 3, 1, body);
  for (let x = 405; x < 447; x++) if (wave(x) > -0.9) p.px(x, 143, wave(x) > 0.6 ? top : body);
  // bridge, its rope, the lamp and the landing
  snowAlong(p, snow, BRIDGE.x0, BRIDGE.x1, bridgeTop, 1, 1);
  for (let x = BRIDGE.x0; x < BRIDGE.x1; x++) {
    const s = Math.sin(((x - BRIDGE.x0) / (BRIDGE.x1 - BRIDGE.x0)) * Math.PI);
    if (x % 6) p.px(x, 135 + Math.round(s * 5), body);
  }
  p.rect(25, 133, 4, 1, top);
  p.rect(25, 134, 4, 1, body);
  snowAlong(p, snow, 0, 12, flat(108), 1, 2);
  snowAlong(p, snow, 26, 37, flat(148), 1, 1);
  p.rect(34, 101, 11, 1, top);
  p.rect(34, 102, 11, 1, body);
  // every rung of the cat's ladder
  for (let y = CAT_LADDER.topY + 4; y < CAT_LADDER.footY - 2; y += 6) {
    const x = catLadderAt(y);
    p.rect(x - 6, y - 1, 13, 1, top);
    p.rect(x - 5, y, 11, 1, body);
  }
  for (const [x, y, long] of ICICLES) {
    p.rect(x, y, 1, long, body);
    p.px(x, y + long, low);
  }
}

/** On the railing in front, its posts and the flowers. */
export function snowOnRail(p: Picture, snow: Snow): void {
  snowAlong(p, snow, 356, 402, () => 134, 1, 2);
  snowAlong(p, snow, 406, 446, () => 134, 1, 2);
  for (const x of [401, 445]) {
    p.rect(x, 129, 5, 1, snow[0]);
    p.rect(x, 130, 5, 1, snow[1]);
  }
  snowAlong(p, snow, 407, 421, () => 131, 2, 1);
}

/** In a window's lower corners and on its bars: `floor` is the first row under the glass. */
export function snowInWindow(
  p: Picture,
  snow: Snow,
  x0: number,
  x1: number,
  floor: (x: number) => number,
): void {
  for (let x = x0; x < x1; x++) {
    const side = Math.max(0, 5 - Math.min(x - x0, x1 - 1 - x));
    const deep = 2 + Math.round(side * 0.6 + wave(x) * 0.4);
    const y = floor(x) - deep;
    p.rect(x, y, 1, deep, snow[1]);
    p.px(x, y, snow[0]);
  }
}
