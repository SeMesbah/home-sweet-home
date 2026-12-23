/** The world beyond today's picture. Draw it first: the house then paints 0..480 x 0..270 over it. */

import type { Lamp } from '../../pixels/light';
import type { Frame, Picture } from '../../pixels/picture';
import { deepLampsIn, drawDeep } from './deep';
import { drawEarth } from './earth';
import { drawFinds } from './finds';
import { drawForest } from './forest';
import { drawSky } from './sky';

/** `p` shows the given frame. */
export function drawOutsideWide(p: Picture, frame: Frame): void {
  p.glowing(() => {
    drawSky(p, frame);
    drawForest(p, frame);
  });
  drawEarth(p, frame);
  drawFinds(p, frame);
  drawDeep(p, frame);
}

/** Lamps out there that this frame can see, on top of the house's own. */
export function wideLamps(frame: Frame): Lamp[] {
  return deepLampsIn(frame);
}
