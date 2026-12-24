/** What is open to the sky, what is house and what is earth. Light and weather both go by it. */

import { atticTop, BRIDGE, bridgeTop, gableTop, wingTop } from './base';
import { annexTop } from './frame';
import { groundTop } from './wide/forest';

export type Kind = 'open' | 'house' | 'earth';

/** The rooms with their walls; roofs, balcony and bridge lie outside. */
export function kindAt(x: number, y: number): Kind {
  // the footing under the house stays dry
  if (y >= 217 && x >= 34 && x < 450) return 'earth';
  if (y >= 204 && y - groundTop(x) + Math.sin(x / 19) * 3 >= 3) return 'earth';
  if (x < 37 || x >= 447 || y >= 217) return 'open';
  if (x >= 356 && y < 155) return 'open';
  if (y < 93) return x >= 138 && x < 342 && y >= atticTop(x) ? 'house' : 'open';
  return 'house';
}

/** The upper edge of the roofs at x; undefined beside them. */
export function roofTop(x: number): number | undefined {
  if (x >= 112 && x < 368) return gableTop(x);
  if (x >= 28 && x < 112) return wingTop(x);
  return x >= 368 && x < 412 ? annexTop(x) : undefined;
}

export const RAIL_TOP = 134;

/** Where a drop lands at x, from the top down. */
export function landings(x: number): number[] {
  const found: number[] = [];
  const roof = roofTop(x);
  if (roof !== undefined) found.push(roof);
  if (x >= 356 && x < 449) found.push(RAIL_TOP);
  if (x >= BRIDGE.x0 && x < 37) found.push(x < BRIDGE.x1 ? bridgeTop(x) : 148);
  if (x < 34 || x >= 450) found.push(groundTop(x));
  return found;
}
