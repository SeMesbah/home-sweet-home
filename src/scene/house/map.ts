/** The house as data: rooms, floors, doors, ladders, the stair, places to be and lamps. */

import type { Lamp } from '../pixels/light';
import type { Frame } from '../pixels/picture';
import * as attic from './attic';
import * as balcony from './balcony';
import {
  bridgeTop,
  BRIDGE,
  CAT_LADDER,
  caseHeight,
  COFFEE_TABLE,
  LADDERS,
  RAIL_OVER,
  ROOMS,
  SOFA,
  STAIR,
} from './base';
import * as cellar from './cellar';
import * as computer from './computer';
import { NIGHT_LOOK, type Look } from './look';
import * as frame from './frame';
import * as hall from './hall';
import * as kitchen from './kitchen';
import * as music from './music';
import * as outside from './outside';
import { wideLamps } from './wide/outside-wide';

export { COFFEE_TABLE, DOORS, FLOORS, LADDERS, ROOMS, SOFA, STAIR } from './base';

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
export const CAT_LEFT = CAT_LADDER.footX + 1;

/** The line of the feet at x. Only the bridge is not level. */
export const feetAt = (floor: FloorId, x: number): number =>
  floor === 'kitchen' && x < BRIDGE.x1 ? bridgeTop(x) : WALKS[floor].feetY;

/** A ladder, the stair with its hatch, or the cat's way from the bridge over the roof edge. */
export type LinkId = 'kitchenLadder' | 'balconyLadder' | 'stair' | 'catRoof';

export interface Link {
  /** The floor at the foot, on the side of the ground, and the floor at the top. */
  lower: FloorId;
  upper: FloorId;
  /** x at the foot and at the top. */
  footX: number;
  topX: number;
  /** The line where its rails end: no hand or paw finds anything above it. */
  railTop: number;
  /** A way with bends: the points between foot and top, and how one gets to each. */
  via?: readonly Bend[];
  /** How one gets from the last bend to the top. */
  last?: Bend['by'];
}

export interface Bend {
  x: number;
  y: number;
  /** How the cat moves on the stretch that ends here. `slope`: walking along the edge of the roof. */
  by: 'walk' | 'climb' | 'slope';
}

export const LINKS: Record<LinkId, Link> = {
  kitchenLadder: {
    lower: 'ground',
    upper: 'kitchen',
    footX: 112,
    topX: 112,
    railTop: LADDERS.kitchen.y1 - RAIL_OVER,
  },
  balconyLadder: {
    lower: 'ground',
    upper: 'balcony',
    footX: 430,
    topX: 430,
    railTop: LADDERS.balcony.y1 - RAIL_OVER,
  },
  // along the steps, bending early enough to come up straight through the opening in the attic floor
  stair: {
    lower: 'ground',
    upper: 'attic',
    footX: 333,
    topX: 289,
    railTop: STAIR.y1 - 1,
    via: [
      { x: 311, y: 163, by: 'climb' },
      { x: 296, y: 135, by: 'climb' },
      { x: 291, y: 112, by: 'climb' },
    ],
  },
  // from the bridge up its own ladder, over the eave onto the tiles, then along the roof
  catRoof: {
    lower: 'kitchen',
    upper: 'roof',
    footX: CAT_LEFT,
    topX: 63,
    railTop: CAT_LADDER.topY,
    via: [
      { x: 30, y: 92, by: 'climb' },
      { x: 38, y: 88, by: 'slope' },
      { x: 53, y: 78, by: 'slope' },
    ],
    last: 'walk',
  },
};

/** The points of a link from its foot to its top. */
export function linkPoints(link: Link): readonly Bend[] {
  const { lower, upper, footX, topX, via = [], last = 'climb' } = link;
  return [
    { x: footX, y: feetAt(lower, footX), by: 'walk' },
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
  /** The cat takes off this far beside the place, so that it jumps up onto it and not through it. */
  from?: number;
}

const at = (floor: FloorId, x: number, facing: Facing, seat?: number): Place =>
  seat === undefined ? { floor, x, facing } : { floor, x, facing, seat };
/** Up on something, where only the cat goes. */
const up = (floor: FloorId, x: number, facing: Facing, seat: number, from: number): Place => ({
  ...at(floor, x, facing, seat),
  from,
});

/** Beside the right end of the coffee table. */
const TABLE_END = COFFEE_TABLE.x + COFFEE_TABLE.w + 8;
/** Top of the small record case in the music room. */
const RECORD_CASE = ROOMS.music.back - caseHeight(3, 11);

export const PLACES = {
  // hall
  sofaHer: at('ground', SOFA.x - 10, 'front', SOFA.seat),
  sofaHim: at('ground', SOFA.x + 10, 'front', SOFA.seat),
  fire: at('ground', 176, 'left'),
  // kneeling at the end of the coffee table, to take a book from under it
  books: at('ground', TABLE_END, 'left'),
  besideSofa: at('ground', 182, 'right'),
  window: at('ground', 266, 'back'),
  byWindow: at('ground', 254, 'front'),
  // on the floor at both ends of the coffee table, their feet in front of its legs
  cushionLeft: at('ground', COFFEE_TABLE.x - 7, 'right'),
  cushionRight: at('ground', COFFEE_TABLE.x + COFFEE_TABLE.w + 7, 'left'),
  rugLeft: at('ground', 154, 'right'),
  // music corner
  recordShelf: at('ground', 60, 'back'),
  gramophone: at('ground', 108, 'left'),
  danceFloor: at('ground', 61, 'front'),
  // computer corner
  // the one chair at the computer
  deskChair: at('ground', computer.places.deskChair.x, 'right'),
  deskShelf: at('ground', 398, 'back'),
  // kitchen
  // for stirring
  counter: at('kitchen', kitchen.places.counter.x, 'right'),
  mugs: at('kitchen', 64, 'back'),
  // where the tea is poured
  teaPlace: at('kitchen', 95, 'left'),
  // beside the stove, so that stove and kettle stay in sight; right of it is the ladder
  stove: at('kitchen', 74, 'right'),
  oven: at('kitchen', 96, 'left'),
  feeding: at('kitchen', 60, 'left'),
  // balcony
  rail: at('balcony', 384, 'front'),
  railRight: at('balcony', 414, 'back'),
  railMiddle: at('balcony', 430, 'back'),
  flowers: at('balcony', 398, 'right'),
  // attic
  atticShelf: at('attic', attic.places.shelf.x, 'back'),
  atticBooks: at('attic', 188, 'back'),
  telescope: at('attic', 190, 'right'),
  roundWindow: at('attic', attic.places.roundWindow.x, 'back'),
  atticCushion: at('attic', attic.places.readingCushion.x, 'front'),
  // for the cat alone
  catOnTable: up('ground', COFFEE_TABLE.cushion.x, 'front', COFFEE_TABLE.cushion.top, 24),
  catByFire: at('ground', 186, 'left'),
  catOnSofa: at('ground', SOFA.x, 'front', SOFA.seat),
  // beside the one who reads alone
  catBesideHer: at('ground', SOFA.x + 13, 'left', SOFA.seat),
  catBesideHim: at('ground', SOFA.x - 13, 'right', SOFA.seat),
  catRug: at('ground', 240, 'right'),
  // between the two on their cushions, in front of the table
  catBetween: at('ground', 275, 'right'),
  catWindow: at('ground', 266, 'back'),
  catKeyboard: up('ground', 386, 'right', computer.places.computer.y, -14),
  catRecords: up('ground', 58, 'front', RECORD_CASE, 16),
  catMusic: at('ground', 70, 'right'),
  catStudy: at('ground', 412, 'left'),
  catBowls: at('kitchen', 56, 'left'),
  catWater: at('kitchen', 67, 'left'),
  catKitchen: at('kitchen', 92, 'right'),
  catBridge: at('kitchen', CAT_LEFT, 'right'),
  catRoof: at('roof', 63, 'left'),
  catRail: up('balcony', 431, 'left', 133, -13),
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
export function lampsFor(frame: Frame, look: Look = NIGHT_LOOK): readonly Lamp[] {
  return [...(look.night ? lamps : lampsUnder(look)), ...wideLamps(frame)];
}

const dimmed = (lamp: Lamp, share: number): Lamp => {
  const { bloom } = lamp;
  const power = lamp.power * share;
  if (!bloom) return { ...lamp, power };
  const [radius, thick, high] = bloom;
  return { ...lamp, power, bloom: [radius, thick * share, high ?? radius] };
};

/** The house's lamps at another time or in other weather, and the daylight that comes in. */
function lampsUnder({ light, sun }: Look): Lamp[] {
  const { colour: color, power } = light.window;
  const own = lamps.flatMap((lamp): Lamp[] => {
    const { name, room } = lamp;
    if (name === 'window') return [{ ...lamp, color, power, rx: 78, ry: 74 }];
    if (name === 'round window') return [{ ...lamp, color, power, rx: 74, ry: 50 }];
    const outdoors = room === 'outside' || room === 'balcony';
    const share = name.startsWith('moon')
      ? light.moon
      : name === 'fire' || name === 'floor glow'
        ? light.fire
        : outdoors
          ? light.outdoorLamps
          : light.indoorLamps;
    return share ? [dimmed(lamp, share)] : [];
  });
  // through the kitchen's open side
  const door = { room: 'kitchen', name: 'daylight', x: 40, y: 128, rx: 74, ry: 46, color, power };
  if (light.moon === 0 && power) own.push(door);
  if (light.beam) {
    const beam = { color, power: light.beam };
    own.push(
      {
        ...{ room: 'hall', name: 'beam', x: 282, y: 188, rx: 40, ry: 22, ...beam },
        beam: { left: 250, width: 33, shift: 34 },
      },
      {
        ...{ room: 'attic', name: 'beam', x: 246, y: 80, rx: 26, ry: 14, ...beam },
        beam: { left: 229, width: 23, shift: 16 },
      },
    );
  }
  if (sun) {
    const { x, y, body } = sun;
    const haze = { color: body, power: 0, bloom: [64, 0.4] as const };
    own.push({ room: 'outside', name: 'sun', x, y, rx: 1, ry: 1, ...haze });
  }
  return own;
}
