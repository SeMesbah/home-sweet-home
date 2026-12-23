/** Puts the house together: without people, cat, flames, timer and buttons. */

import type { Ambient } from '../pixels/light';
import { Picture, type Frame } from '../pixels/picture';
import * as attic from './attic';
import * as balcony from './balcony';
import * as cellar from './cellar';
import * as computer from './computer';
import * as building from './frame';
import * as hall from './hall';
import * as kitchen from './kitchen';
import * as music from './music';
import * as outside from './outside';

/** The colour of the darkness before any lamp. */
export const AMBIENT: Ambient = [0.55, 0.45, 0.62];

/** Shows where nothing is drawn, outside the 480 x 270 of the picture. */
const NIGHT = 0x101436;

export interface HouseOptions {
  /** false shows the ship picture over the fireplace instead of books. */
  overFire?: boolean;
}

/**
 * `behind` is everything that people pass in front of, `front` what stands before them.
 * The fire has no flames yet: whoever composes the scene draws them with drawFire.
 */
export function drawHouse(
  frame: Frame,
  { overFire = true }: HouseOptions = {},
): { behind: Picture; front: Picture } {
  const behind = new Picture(frame, NIGHT);
  outside.drawBehind(behind);
  building.drawBehind(behind);
  cellar.drawBehind(behind);
  kitchen.drawBehind(behind);
  music.drawBehind(behind);
  hall.drawBehind(behind, { overFire });
  computer.drawBehind(behind);
  balcony.drawBehind(behind);
  attic.drawBehind(behind);
  building.frameOfTheHouse(behind);
  const front = new Picture(frame);
  balcony.drawFront(front);
  return { behind, front };
}
