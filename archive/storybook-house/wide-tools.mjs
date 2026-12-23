// Helpers for the world beyond the house: chance that depends on the place, and tests for the frame.
import { random } from './kit.mjs';
/** Today's picture. Whatever is drawn in here is painted over by the house afterwards. */
export const HOUSE = { left: 0, top: 0, right: 480, bottom: 270 };
export const GROUND = 217;
/** Random numbers of one tile. layer keeps stars, clouds, trees and stones apart. */
export const tileRandom = (ix, iy, layer) => random((Math.imul(ix, 73856093) ^ Math.imul(iy, 19349663) ^ Math.imul(layer, 83492791)) >>> 0);
/** Calls draw(R, x, y, ix, iy) for every tile that can reach the frame. reach = how far things stick out of their tile. */
export function tiles(frame, w, h, layer, reach, draw) {
  for (let iy = Math.floor((frame.top - reach) / h); iy * h < frame.top + frame.height + reach; iy++) for (let ix = Math.floor((frame.left - reach) / w); ix * w < frame.left + frame.width + reach; ix++) draw(tileRandom(ix, iy, layer), ix * w, iy * h, ix, iy);
}
/** Does this box stay clear of today's picture? Things that would be cut at its edge are left out. */
export const clearOfHouse = (x0, y0, x1, y1) => x1 <= HOUSE.left || x0 >= HOUSE.right || y1 <= HOUSE.top || y0 >= HOUSE.bottom;
/** Can this box be seen in the frame at all? */
export const inFrame = (f, x0, y0, x1, y1) => x1 > f.left && x0 < f.left + f.width && y1 > f.top && y0 < f.top + f.height;
/** How far x lies beyond the sides of the house, 0 in front of it. */
export const beside = (x) => (x < HOUSE.left ? -x : x >= HOUSE.right ? x - HOUSE.right + 1 : 0);
/** The stream and the cave far below: nothing else is put there. */
export const nearWater = (x, y) => (x < 194 && y > 528 && y < 622) || (x > 92 && x < 388 && y > 612 && y < 744) || (x >= 388 && y > 690 && y < 736 + (x - 340) / 24);
