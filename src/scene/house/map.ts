/** The house as data: rooms, floors, doors, ladders, the stair, places to be and lamps. */

import type { Lamp } from '../pixels/light';
import type { Frame } from '../pixels/picture';
import * as attic from './attic';
import * as balcony from './balcony';
import { caseHeight, CAT_BOOKS, ROOMS, SOFA } from './base';
import * as cellar from './cellar';
import * as computer from './computer';
import * as frame from './frame';
import * as hall from './hall';
import * as kitchen from './kitchen';
import * as music from './music';
import * as outside from './outside';
import { wideLamps } from './wide/outside-wide';

export { CAT_BOOKS, DOORS, FLOORS, LADDERS, ROOMS, SOFA, STAIR } from './base';

export type RoomName = keyof typeof ROOMS;
export type Facing = 'left' | 'right' | 'front' | 'back';

/* ---------- where one can walk ---------- */

/** All rooms on the ground are joined by the doorways, so they are one floor. */
export type FloorId = 'ground' | 'kitchen' | 'attic' | 'balcony' | 'roof';

export interface Walk {
  /** The range for the middle of a standing person. */
  x0: number;
  x1: number;
  feetY: number;
}

export const WALKS: Record<FloorId, Walk> = {
  ground: { x0: 52, x1: 432, feetY: 208 },
  kitchen: { x0: 52, x1: 116, feetY: 148 },
  attic: { x0: 188, x1: 292, feetY: 92 },
  balcony: { x0: 364, x1: 436, feetY: 147 },
  // the kitchen roof under the moon, for the cat alone
  roof: { x0: 55, x1: 80, feetY: 70 },
};

/** Only the cat goes out: through the kitchen's open side onto the bridge, this far to the left. */
export const CAT_LEFT = 14;

/** A ladder, the stair with its hatch, or the cat's way from the bridge over the roof edge. */
export type LinkId = 'kitchenLadder' | 'balconyLadder' | 'stair' | 'catRoof';

export interface Link {
  /** The floor at the foot, on the side of the ground, and the floor at the top. */
  lower: FloorId;
  upper: FloorId;
  /** x at the foot and at the top. */
  footX: number;
  topX: number;
}

export const LINKS: Record<LinkId, Link> = {
  kitchenLadder: { lower: 'ground', upper: 'kitchen', footX: 112, topX: 112 },
  balconyLadder: { lower: 'ground', upper: 'balcony', footX: 430, topX: 430 },
  stair: { lower: 'ground', upper: 'attic', footX: 333, topX: 289 },
  catRoof: { lower: 'kitchen', upper: 'roof', footX: CAT_LEFT, topX: 55 },
};

export const linkLength = ({ lower, upper, footX, topX }: Link): number =>
  Math.hypot(topX - footX, WALKS[lower].feetY - WALKS[upper].feetY);

/** The room of a point on the ground floor. */
export const groundRoom = (x: number): RoomName =>
  x < 131 ? 'music' : x < 349 ? 'hall' : 'computer';

/** What the floating window shows of each room, 16 : 9. */
export const ROOM_FRAMES: Record<RoomName, Frame> = {
  kitchen: { left: 20, top: 88, width: 128, height: 72 },
  music: { left: 20, top: 146, width: 128, height: 72 },
  hall: { left: 144, top: 106, width: 192, height: 108 },
  computer: { left: 332, top: 146, width: 128, height: 72 },
  balcony: { left: 332, top: 85, width: 128, height: 72 },
  attic: { left: 176, top: 32, width: 128, height: 72 },
};

/* ---------- places to be ---------- */

export interface Place {
  floor: FloorId;
  x: number;
  facing: Facing;
  /** The line of the feet, or of the seat, when it is not the floor. */
  seat?: number;
}

const at = (floor: FloorId, x: number, facing: Facing, seat?: number): Place =>
  seat === undefined ? { floor, x, facing } : { floor, x, facing, seat };

const bookTop = CAT_BOOKS.top;
/** Top of the small record case in the music room. */
const RECORD_CASE = ROOMS.music.back - caseHeight(3, 11);

export const PLACES = {
  // hall
  sofaHer: at('ground', SOFA.x - 10, 'front', SOFA.seat),
  sofaHim: at('ground', SOFA.x + 10, 'front', SOFA.seat),
  fire: at('ground', 178, 'left'),
  bookshelf: at('ground', 186, 'back'),
  besideSofa: at('ground', 182, 'right'),
  window: at('ground', 266, 'back'),
  byWindow: at('ground', 254, 'front'),
  cushionLeft: at('ground', 244, 'right'),
  cushionRight: at('ground', 282, 'left'),
  rugLeft: at('ground', 154, 'right'),
  // music corner
  recordShelf: at('ground', 58, 'back'),
  gramophone: at('ground', 103, 'left'),
  danceFloor: at('ground', 64, 'front'),
  // computer corner
  deskChair: at('ground', computer.places.deskChair.x, 'right'),
  desk: at('ground', 372, 'right'),
  deskShelf: at('ground', 398, 'back'),
  // kitchen
  counter: at('kitchen', kitchen.places.counter.x, 'back'),
  mugs: at('kitchen', 80, 'back'),
  stove: at('kitchen', kitchen.places.stove.x, 'back'),
  feeding: at('kitchen', 88, 'right'),
  // balcony
  rail: at('balcony', 384, 'back'),
  railRight: at('balcony', 410, 'back'),
  railMiddle: at('balcony', 397, 'back'),
  flowers: at('balcony', 418, 'right'),
  // attic
  atticShelf: at('attic', attic.places.shelf.x, 'back'),
  telescope: at('attic', 190, 'right'),
  besideTelescope: at('attic', 222, 'left'),
  roundWindow: at('attic', attic.places.roundWindow.x, 'back'),
  atticCushion: at('attic', attic.places.readingCushion.x, 'front'),
  // for the cat alone
  catOnBooks: at('ground', CAT_BOOKS.x + CAT_BOOKS.w / 2, 'front', bookTop),
  catByFire: at('ground', 186, 'left'),
  catOnSofa: at('ground', SOFA.x, 'front', SOFA.seat),
  catRug: at('ground', 240, 'right'),
  catWindow: at('ground', 266, 'back'),
  catKeyboard: at('ground', 386, 'right', computer.places.computer.y),
  catRecords: at('ground', 58, 'front', RECORD_CASE),
  catMusic: at('ground', 70, 'right'),
  catStudy: at('ground', 412, 'left'),
  catBowls: at('kitchen', 100, 'left'),
  catKitchen: at('kitchen', 68, 'right'),
  catBridge: at('kitchen', CAT_LEFT, 'back'),
  catRoof: at('roof', 63, 'back'),
  catRail: at('balcony', 400, 'back', balcony.places.stool.y),
  catAttic: at('attic', 228, 'back'),
  catCushion: at('attic', attic.places.readingCushion.x, 'front'),
} satisfies Record<string, Place>;

export type PlaceName = keyof typeof PLACES;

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
