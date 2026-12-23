/** The house as data: rooms, floors, doors, ladders, the stair, places to be and lamps. */

import type { Lamp } from '../pixels/light';
import type { Frame } from '../pixels/picture';
import * as attic from './attic';
import * as balcony from './balcony';
import * as cellar from './cellar';
import * as computer from './computer';
import * as frame from './frame';
import * as hall from './hall';
import * as kitchen from './kitchen';
import * as music from './music';
import * as outside from './outside';
import { wideLamps } from './wide/outside-wide';

export { CAT_BOOKS, DOORS, FLOORS, LADDERS, ROOMS, SOFA, STAIR } from './base';

export const places = {
  kitchen: kitchen.places,
  music: music.places,
  hall: hall.places,
  computer: computer.places,
  balcony: balcony.places,
  attic: attic.places,
};

export const lamps: readonly Lamp[] = [
  outside,
  frame,
  cellar,
  kitchen,
  music,
  hall,
  computer,
  balcony,
  attic,
].flatMap((part) => part.lamps);

/** Every lamp that can light this frame: the house's own and those far out in the wide world. */
export function lampsFor(frame: Frame): readonly Lamp[] {
  return [...lamps, ...wideLamps(frame)];
}
