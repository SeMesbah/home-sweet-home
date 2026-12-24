/** One of the two: everything they do in the house, on their own feet. */

import type { Who } from '../life/picture';
import type { Picture } from '../pixels/picture';
import { carryFront, FACING } from './front';
import { layer, mirror, put, type Layer, type Look, type PersonLook } from './layers';
import { BLINKS, HEADS } from './parts';
import { ARMS, BODIES } from './parts-body';
import { HELD } from './parts-held';
import { CLIMB, LEGS } from './parts-legs';
import { isCarried, SIDE, sideways } from './side';

export type { PersonLook };

/** Standing from the front or from behind with empty hands, a mug or a book, and climbing. */
function plain({ who, pose, facing, step, hold, blink }: Look): Layer[] {
  if (pose === 'climb') {
    const { high, low, legs } = CLIMB[who];
    const turn = step % 2 ? mirror : (part: typeof legs) => part;
    // from step 2 on no rung is left over the head: both hands are at the rails, before the body
    const hands = step < 2 ? [turn(high), turn(low)] : [low, mirror(low)];
    return [turn(legs), BODIES[who].back, ...hands, HEADS[who].back].map((part) =>
      layer(part, 'flat'),
    );
  }
  const view = facing === 'back' ? 'back' : 'front';
  const held = hold === 'mug' || hold === 'book' ? hold : isCarried(hold) ? 'book' : undefined;
  const { frontLeft, frontRight, backLeft, backRight } = ARMS[who];
  let arms: Layer[] = [layer(frontLeft, 'flat'), layer(frontRight, 'flat')];
  if (held && view === 'back') arms = [layer(backLeft, 'flat'), layer(backRight, 'flat')];
  else if (held) arms = [layer(HELD[who][`${held}Front`], held === 'mug' ? 'mug' : 'flat')];
  return [
    layer(LEGS[who][view], 'flat'),
    layer(BODIES[who][view], 'flat'),
    ...arms,
    layer(HEADS[who][view], 'flat'),
    ...(blink && view === 'front' ? [layer(BLINKS.front, 'flat')] : []),
  ];
}

/** Things they face sideways for, whatever way the place looks. */
const NEVER_FRONTAL: readonly string[] = ['pour', 'type', 'telescope', 'wind', 'water', 'crouch'];

const has = <K extends string>(poses: Record<K, unknown>, pose: string): pose is K => pose in poses;

/** The layers from back to front, and whether they are turned to the left. */
function layersOf(look: Look): { layers: Layer[]; left: boolean } {
  const { pose, facing, hold } = look;
  const side = facing === 'left' || facing === 'right';
  const left = facing === 'left';
  if (pose === 'reach') {
    // the raised hand changes sides, the light stays
    const layers = FACING.reach(look);
    const turned = layers.map((one) => ({ ...one, part: mirror(one.part) }));
    return { layers: facing === 'right' ? turned : layers, left: false };
  }
  // the one who waves turns to us, or away from us
  if (pose === 'wave') return { layers: FACING.wave(look), left: false };
  if (pose === 'stretch' || pose === 'lean') return { layers: FACING[pose](look), left };
  const sideOnly = side || NEVER_FRONTAL.includes(pose) || (pose === 'drink' && facing === 'back');
  if (has(SIDE, pose) && sideOnly) return { layers: SIDE[pose](look), left };
  if (has(FACING, pose)) return { layers: FACING[pose](look), left };
  if (side && pose !== 'climb') return { layers: sideways(look), left };
  if (isCarried(hold) && facing === 'front' && pose !== 'climb') {
    return { layers: carryFront(look, hold), left };
  }
  return { layers: plain(look), left: false };
}

/** x: middle of the body. feetY: the line under the feet. Walking has 8 steps. */
export function drawPerson(
  p: Picture,
  who: Who,
  x: number,
  feetY: number,
  { pose = 'stand', facing = 'front', step = 0, hold = 'nothing', blink = false }: PersonLook = {},
): void {
  const { layers, left } = layersOf({ who, pose, facing, step, hold, blink });
  for (const one of layers) put(p, who, x, feetY, one, left);
}
