/**
 * Where things are in the house, in pixels of the drawing. It takes its numbers from the house
 * data, and is loaded with the house, after the page has appeared.
 */
import { COFFEE_TABLE, FIRE_X, ROOMS, SOFA } from '../../scene/house/base';
import { places as computer } from '../../scene/house/computer';
import { places as music } from '../../scene/house/music';

export interface Area {
  left: number;
  top: number;
  width: number;
  height: number;
}

export type Thing = 'gramophone' | 'computer' | 'fire';

/** The things that can be clicked. */
export const THINGS: Record<Thing, Area> = {
  // the horn reaches from a little left of the middle of the record box far above it
  gramophone: { left: music.gramophone.x - 14, top: ROOMS.music.back - 44, width: 30, height: 45 },
  // the monitor on the desk
  computer: {
    left: computer.computer.x - 15,
    top: computer.computer.y - 30,
    width: 30,
    height: 30,
  },
  fire: { left: FIRE_X - 19, top: ROOMS.hall.back - 45, width: 39, height: 46 },
};

/** The floor of the hall, and the right end of sofa and coffee table, where the couple and the cat are. */
export const HALL = {
  floor: ROOMS.hall.feet + 4,
  /** The right end of the couple, where the arm of the sofa begins. */
  sofa: SOFA.x + 20,
  right: Math.max(SOFA.x + SOFA.w / 2, COFFEE_TABLE.x + COFFEE_TABLE.w) + 5,
};
