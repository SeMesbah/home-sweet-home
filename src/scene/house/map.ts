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
  balcony: { x0: 364, x1: 441, feetY: 147 },
  // the roof under the moon, for the cat alone
  roof: { x0: 63, x1: 63, feetY: 71 },
};

/** Only the cat goes out: through the kitchen's open side onto the bridge, this far to the left. */
export const CAT_LEFT = 18;

/** A ladder, the stair with its hatch, or the cat's way from the bridge over the roof edge. */
export type LinkId = 'kitchenLadder' | 'balconyLadder' | 'stair' | 'catRoof';

export interface Link {
  /** The floor at the foot, on the side of the ground, and the floor at the top. */
  lower: FloorId;
  upper: FloorId;
  /** x at the foot and at the top. */
  footX: number;
  topX: number;
  /** A way with bends: the points between foot and top, and how one gets to each. */
  via?: readonly Bend[];
  /** How one gets from the last bend to the top. */
  last?: Bend['by'];
}

export interface Bend {
  x: number;
  y: number;
  /** How the cat moves on the stretch that ends here. */
  by: 'walk' | 'climb' | 'jump';
}

export const LINKS: Record<LinkId, Link> = {
  kitchenLadder: { lower: 'ground', upper: 'kitchen', footX: 112, topX: 112 },
  balconyLadder: { lower: 'ground', upper: 'balcony', footX: 430, topX: 430 },
  // along the steps, bending early enough to come up straight through the opening in the attic floor
  stair: {
    lower: 'ground',
    upper: 'attic',
    footX: 333,
    topX: 289,
    via: [
      { x: 313, y: 163, by: 'climb' },
      { x: 296, y: 135, by: 'climb' },
      { x: 291, y: 112, by: 'climb' },
    ],
  },
  // from the bridge up the lantern post, a jump to the eave, then along the roof
  catRoof: {
    lower: 'kitchen',
    upper: 'roof',
    footX: CAT_LEFT,
    topX: 63,
    via: [
      { x: 7, y: 150, by: 'walk' },
      { x: 7, y: 108, by: 'climb' },
      { x: 33, y: 87, by: 'jump' },
      { x: 52, y: 72, by: 'walk' },
    ],
    last: 'walk',
  },
};

/** The points of a link from its foot to its top. */
export function linkPoints(link: Link): readonly Bend[] {
  const { lower, upper, footX, topX, via = [], last = 'climb' } = link;
  return [
    { x: footX, y: WALKS[lower].feetY, by: 'walk' },
    ...via,
    { x: topX, y: WALKS[upper].feetY, by: last },
  ];
}

export const linkLength = (link: Link): number =>
  linkPoints(link).reduce((sum, to, i, points) => {
    const from = points[i - 1];
    return from ? sum + Math.hypot(to.x - from.x, to.y - from.y) : 0;
  }, 0);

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
  // kneeling at the pile of books beside the tea table
  books: at('ground', 268, 'right'),
  besideSofa: at('ground', 182, 'right'),
  window: at('ground', 266, 'back'),
  byWindow: at('ground', 254, 'front'),
  cushionLeft: at('ground', 242, 'right'),
  cushionRight: at('ground', 281, 'left'),
  rugLeft: at('ground', 154, 'right'),
  // music corner
  recordShelf: at('ground', 60, 'back'),
  gramophone: at('ground', 111, 'left'),
  danceFloor: at('ground', 61, 'front'),
  // computer corner
  deskChair: at('ground', computer.places.deskChair.x, 'right'),
  // the middle of the two who play together: she stands, he sits on the chair
  desk: at('ground', 356, 'right'),
  deskShelf: at('ground', 398, 'back'),
  // kitchen
  // for stirring
  counter: at('kitchen', kitchen.places.counter.x, 'right'),
  mugs: at('kitchen', 64, 'back'),
  // where the tea is poured
  teaPlace: at('kitchen', 98, 'left'),
  // beside the stove, so that stove and kettle stay in sight; right of it is the ladder
  stove: at('kitchen', 74, 'right'),
  oven: at('kitchen', 98, 'left'),
  feeding: at('kitchen', 62, 'left'),
  // balcony
  rail: at('balcony', 384, 'front'),
  railRight: at('balcony', 414, 'back'),
  railMiddle: at('balcony', 430, 'back'),
  flowers: at('balcony', 396, 'right'),
  // attic
  atticShelf: at('attic', attic.places.shelf.x, 'back'),
  atticBooks: at('attic', 188, 'back'),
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
  catBowls: at('kitchen', 56, 'left'),
  catWater: at('kitchen', 67, 'left'),
  catKitchen: at('kitchen', 92, 'right'),
  catBridge: at('kitchen', CAT_LEFT, 'right', 152),
  catRoof: at('roof', 63, 'left'),
  catRail: at('balcony', 431, 'left', 133),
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
