/** The world beyond today's picture. Draw it first: the house then paints 0..480 x 0..270 over it. */

import type { Lamp } from '../../pixels/light';
import type { Frame, Picture } from '../../pixels/picture';
import type { Look } from '../look';
import { deepLampsIn, drawDeep } from './deep';
import { drawEarth } from './earth';
import { drawFinds } from './finds';
import { drawForest } from './forest';
import { drawOpenSky } from './open-sky';
import { drawSky, drawSmoke } from './sky';

/** `p` shows the given frame. */
export function drawOutsideWide(p: Picture, frame: Frame, look: Look): void {
  if (!look.night) drawOpenSky(p, frame, look);
  p.glowing(() => {
    if (look.night) drawSky(p, frame);
    else if (frame.top < 0) drawSmoke(p, look);
    drawForest(p, frame, look);
  });
  drawEarth(p, frame, look);
  drawFinds(p, frame);
  drawDeep(p, frame);
}

/** Lamps out there that this frame can see, on top of the house's own. */
export function wideLamps(frame: Frame): Lamp[] {
  return deepLampsIn(frame);
}
