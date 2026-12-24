/** What the two do, seen from the front or from behind. */

import type { Hold, Who } from '../life/picture';
import { layer, mirror, type Layer, type Look } from './layers';
import { BLINKS, HEADS, part, type Part, type Side } from './parts';
import { ARMS, BODIES } from './parts-body';
import { CROSSED, FINGERS } from './parts-doing';
import { FRONT } from './parts-front';
import { HELD } from './parts-held';
import { LEGS } from './parts-legs';
import { CARRIED, FROM_SHELF, MUG, REST_CUSHION, type Carried } from './parts-things';
import { HER_SITS, HIM_SITS } from './people';
import { slide } from './side';

type View = Exclude<Side, 'right'>;

const body = (who: Who, view: View, dy = 0) => layer(BODIES[who][view], 'flat', 0, dy);
const head = (who: Who, view: View, dy = 0, shut = false): Layer[] => [
  layer(HEADS[who][view], 'flat', 0, dy),
  ...(shut && view === 'front' ? [layer(BLINKS.front, 'flat', 0, dy)] : []),
];
const under = (who: Who, view: View) => layer(LEGS[who][view], 'flat');
const flat = (piece: Part, dy = 0) => layer(piece, 'flat', 0, dy);
const sleeve = (who: Who, view: View, side: 'Left' | 'Right') =>
  layer(ARMS[who][`${view === 'back' ? 'back' : 'front'}${side}`], 'flat');
const thing = (piece: Part) => layer(piece, 'thing');
const viewOf = ({ facing }: Look): View => (facing === 'back' ? 'back' : 'front');

/** The arm on our right: turned round, with its shade on the right again. */
const SHADE: Record<string, string> = { Y: 'v', r: 'k', s: 'S', S: 's' };
const otherSide = (arm: Part): Part => {
  const { at, rows } = mirror(arm);
  return part(
    at,
    rows.map((row) => row.replace(/[YrsS]/g, (c) => SHADE[c] ?? c)),
  );
};

/** What the raised hand takes from the shelf; nothing for every other hold. */
function inHand(who: Who, hold: Hold): Layer[] {
  const { at, rows } = FROM_SHELF[who];
  const [left, top] = at;
  if (hold === 'book') return [thing(part(at, rows))];
  if (hold === 'record') return [thing(part([left - 4, top - 3], CARRIED.record.front.rows))];
  return hold === 'mug' ? [thing(part([left, top + 1], MUG[who]))] : [];
}

export type FrontPose = 'reach' | 'stretch' | 'wave' | 'lean' | 'drink' | 'sitFloor';

export const FACING: Record<FrontPose, (look: Look) => Layer[]> = {
  // one hand at the shelf, left of the head
  reach: ({ who, hold }) => [
    under(who, 'back'),
    body(who, 'back'),
    ...inHand(who, hold),
    flat(FRONT[who].reach),
    flat(ARMS[who].frontRight),
    ...head(who, 'back'),
  ],
  stretch: ({ who, step }) => [
    under(who, 'front'),
    body(who, 'front'),
    body(who, 'front', -(step % 2)),
    flat(FRONT[who].stretch, -(step % 2)),
    flat(mirror(FRONT[who].stretch), -(step % 2)),
    ...head(who, 'front', 0, true),
  ],
  wave: (look) => {
    const { who, step, blink } = look;
    const view = viewOf(look);
    const sway = (j: number) => (step % 2 ? Math.max(0, 2 - (j >> 2)) : 0);
    return [
      under(who, view),
      body(who, view),
      flat(ARMS[who].frontLeft),
      ...head(who, view, 0, blink),
      flat(slide(otherSide(FRONT[who].reach), sway)),
    ];
  },
  // front: the forearms on the rail, looking out. back: looking at the sky behind the house
  lean: (look) => {
    const { who, blink } = look;
    if (viewOf(look) === 'back') {
      return [
        under(who, 'back'),
        body(who, 'back'),
        sleeve(who, 'back', 'Left'),
        sleeve(who, 'back', 'Right'),
        ...head(who, 'back', 1),
      ];
    }
    return [
      under(who, 'front'),
      body(who, 'front', 1),
      ...head(who, 'front', 1, blink),
      flat(FRONT[who].rail),
    ];
  },
  drink: ({ who, step, blink }) =>
    step % 2
      ? [
          under(who, 'front'),
          body(who, 'front'),
          ...head(who, 'front', 0, true),
          layer(FRONT[who].sip, 'mug'),
        ]
      : [
          under(who, 'front'),
          body(who, 'front'),
          layer(HELD[who].mugFront, 'mug'),
          ...head(who, 'front', 0, blink),
        ],
  // on a cushion like the one in the attic, which it covers
  sitFloor: ({ who, hold, blink }) => {
    const down = who === 'her' ? 8 : 7;
    if (hold === 'book') {
      // the upper body of the two on the sofa, with the open book
      const rows = who === 'her' ? HER_SITS : HIM_SITS;
      const tall = who === 'her' ? 21 : 25;
      const reading = part([who === 'her' ? 0 : -1, 32 - tall], rows.slice(0, tall));
      return [
        thing(REST_CUSHION),
        flat(CROSSED[who]),
        flat(reading),
        ...(blink ? [flat(BLINKS.front, down)] : []),
      ];
    }
    const chest = BODIES[who].front;
    return [
      thing(REST_CUSHION),
      flat(part(chest.at, chest.rows.slice(0, 7)), down),
      flat(CROSSED[who]),
      flat(FRONT[who].knees, down),
      ...head(who, 'front', down, blink),
    ];
  },
};

/** Walking or standing towards us with something in both hands. */
export function carryFront({ who, blink }: Look, hold: Carried): Layer[] {
  const arms = flat(FRONT[who].both);
  const piece = thing(CARRIED[hold].front);
  // the wide things lie on the arms, the others are held from the front
  const wide = hold === 'log' || hold === 'tray';
  return [
    under(who, 'front'),
    body(who, 'front'),
    ...(wide ? [arms, piece, flat(FINGERS[who])] : [piece, arms]),
    ...head(who, 'front', 0, blink),
  ];
}
