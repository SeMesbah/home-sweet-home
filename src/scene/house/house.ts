/** Puts the house together: without people, cat, flames, timer and buttons. */

import type { Outside } from '../mood';
import type { Ambient } from '../pixels/light';
import { Picture, type Frame } from '../pixels/picture';
import * as attic from './attic';
import * as balcony from './balcony';
import * as cellar from './cellar';
import * as computer from './computer';
import * as building from './frame';
import * as hall from './hall';
import * as kitchen from './kitchen';
import { CLEAR_NIGHT, lookFor } from './look';
import * as music from './music';
import * as outside from './outside';
import { snowOnHouse, snowOnRail } from './snow';
import { drawOutsideWide } from './wide/outside-wide';
import { GROUND } from './wide/tools';

/** The colour of the darkness before any lamp. */
export const AMBIENT: Ambient = [0.55, 0.45, 0.62];

/** Lies under everything; the wide world and the house cover all of it. */
const NIGHT = 0x101436;

export interface HouseOptions {
  /** false shows the ship picture over the fireplace instead of books. */
  overFire?: boolean;
  /** A clear night when left out. */
  outside?: Outside;
}

/**
 * `behind` is everything that people pass in front of, `front` what stands before them.
 * The fire has no flames yet: whoever composes the scene draws them with drawFire.
 */
export function drawHouse(
  frame: Frame,
  { overFire = true, outside: air = CLEAR_NIGHT }: HouseOptions = {},
): { behind: Picture; front: Picture } {
  const look = lookFor(air);
  const behind = new Picture(frame, NIGHT);
  drawOutsideWide(behind, frame, look);
  // the near trees reach a little over the edge; below the grass the earth hides them
  behind.clipped({ bottom: GROUND }, () => outside.drawBehind(behind, look));
  building.drawBehind(behind, look);
  cellar.drawBehind(behind, look);
  kitchen.drawBehind(behind);
  music.drawBehind(behind);
  hall.drawBehind(behind, { overFire, look });
  computer.drawBehind(behind);
  balcony.drawBehind(behind, look);
  attic.drawBehind(behind, look);
  building.frameOfTheHouse(behind);
  if (look.snow) snowOnHouse(behind, look.snow.onHouse);
  const front = new Picture(frame);
  balcony.drawFront(front);
  if (look.snow) snowOnRail(front, look.snow.onHouse);
  return { behind, front };
}
