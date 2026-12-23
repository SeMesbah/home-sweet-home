/** One of the two alone on the sofa, with a book or a mug. */

import type { Who } from '../life/picture';
import type { Picture } from '../pixels/picture';
import { figure, HER, HIM, HIM_SITS } from './people';
import type { PoseFrame } from '../life/rhythms';
import { COSY, HIS_MUG, HIS_MUG_UP, HIS_REST, layersOf, type PoseLayer } from './poses';

export interface SofaLook {
  pose?: 'sofaRead' | 'sofaDrink';
  blink?: boolean;
  /** Turning a page: 0 none, 1 and 2 the pictures in between. */
  turn?: PoseFrame['turnHer'];
  sip?: boolean;
}

/** Where the pair's picture stands for the one who is alone, seen from the given x. */
const ASIDE: Record<Who, number> = { her: 10, him: -10 };
const CORNER = { x: -20, y: -21 };

/** His knees together, without the blanket of the break. */
const HIS_LAP = [
  ...HIM_SITS.slice(0, 22),
  ...HIS_REST.slice(22, 24),
  '...oJokkkkkkkkkkoJo...',
  '...oJJjccccccccjjjo...',
  ...HIM_SITS.slice(26),
];
const EYES_SHUT = ['.ss....ss.', 'ess....sse', '.ee....ee.'];

/** He holds his mug as in the break, not the book. */
function heDrinks(blink: boolean, sip: boolean): PoseLayer[] {
  return [
    { rows: HIS_LAP, colours: HIM, at: [18, 0] },
    ...(blink || sip ? [{ rows: EYES_SHUT, colours: HIM, at: [24, 11] as const }] : []),
    { rows: sip ? HIS_MUG_UP : HIS_MUG, colours: COSY, at: sip ? [23, 14] : [23, 19] },
  ];
}

/** Her part of the pair's picture, or his. */
function ofThePair(
  who: Who,
  drinks: boolean,
  blink: boolean,
  turn: PoseFrame['turnHer'],
  sip: boolean,
) {
  const frame: Partial<PoseFrame> =
    who === 'her'
      ? { blinkHer: blink, turnHer: turn, sipHer: sip }
      : { blinkHim: blink, turnHim: turn };
  return layersOf(drinks ? 'idle' : 'read', frame).filter(
    ({ colours, at }) => (colours !== HIM && (colours === HER || at[0] < 18)) === (who === 'her'),
  );
}

/** x and seatY as in drawPose. */
export function drawOnSofa(
  p: Picture,
  who: Who,
  x: number,
  seatY: number,
  { pose = 'sofaRead', blink = false, turn = 0, sip = false }: SofaLook = {},
): void {
  const drinks = pose === 'sofaDrink';
  const layers =
    who === 'him' && drinks ? heDrinks(blink, sip) : ofThePair(who, drinks, blink, turn, sip);
  for (const { rows, colours, at } of layers) {
    figure(p, rows, colours, x + ASIDE[who] + CORNER.x + at[0], seatY + CORNER.y + at[1]);
  }
}
