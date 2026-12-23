/** What the two do, seen from the side. All look right here; `put` turns them. */

import type { Hold, Who } from '../life/picture';
import { layer, type Layer, type Look } from './layers';
import { BLINKS, HEADS, part, type Part } from './parts';
import { ARMS, BODIES, type Swing } from './parts-body';
import { ARM, FLOOR_LEGS, KNEEL, LOOK, POUR, SEATED, TYPE } from './parts-doing';
import { HELD } from './parts-held';
import { LEGS } from './parts-legs';
import {
  BOWL,
  CAN,
  CARRIED,
  CRANK,
  CUSHION,
  DROPS,
  GIVEN,
  KETTLE,
  MUG,
  RING,
  TEA,
  type Carried,
} from './parts-things';
import { GIVE } from './parts-together';
import { HALF, WALK8 } from './parts-walk8';

/** A picture of two that change with the step. */
const either = <T>(two: readonly [T, T], step: number): T => two[step % 2 ? 1 : 0];

const cut = ({ at, rows }: Part, from: number, to: number): Part =>
  part([at[0], at[1] + from], rows.slice(from, to));

/** Moves the rows of a part sideways, each as `by` says. */
export const slide = ({ at, rows }: Part, by: (row: number) => number): Part => {
  const moves = rows.map((_, j) => by(j));
  const least = Math.min(...moves);
  const most = Math.max(...moves);
  return part(
    [at[0] + least, at[1]],
    rows.map((row, j) => {
      const move = moves[j] ?? 0;
      return '.'.repeat(move - least) + row + '.'.repeat(most - move);
    }),
  );
};

/** Head and upper body, moved together. `rows`: so much of the upper body is seen. */
export const upper = (who: Who, dx: number, dy: number, rows = 10): Layer =>
  layer(cut(BODIES[who].right, 0, rows), 'body', dx, dy);

export const face = (who: Who, dx: number, dy: number, shut: boolean): Layer[] => [
  layer(HEADS[who].right, 'head', dx, dy),
  ...(shut ? [layer(BLINKS.right, 'flat', dx, dy)] : []),
];

const legs = (who: Who) => layer(LEGS[who].right, 'flat');
const standing = ({ who, blink }: Look, shut = blink): Layer[] => [
  legs(who),
  upper(who, 0, 0),
  ...face(who, 0, 0, shut),
];
const thing = (piece: Part, dx = 0, dy = 0) => layer(piece, 'thing', dx, dy);

export type SidePose =
  'pour' | 'type' | 'telescope' | 'drink' | 'wind' | 'water' | 'wave' | 'crouch' | 'sitFloor';

export const SIDE: Record<SidePose, (look: Look) => Layer[]> = {
  pour: (look) => {
    const { who, step, hold } = look;
    const n = step % 2;
    // without the teapot they stir
    if (hold !== 'teapot') {
      return [...standing(look), thing(either(BOWL, step)), layer(ARM[who].up, 'body', n - 1, 1)];
    }
    const mug = thing(part([29, 17], MUG[who]));
    return [...standing(look), mug, thing(either(TEA, step)), thing(KETTLE), layer(POUR[who])];
  },
  type: ({ who, step, blink }) => [
    layer(TYPE[who].far, 'body', 3 - (step % 2), step % 2),
    upper(who, 1, 3, 7),
    layer(SEATED[who], 'flat'),
    ...face(who, 1, 3, blink),
    layer(TYPE[who].near, 'body', 1 + (step % 2), -(step % 2)),
  ],
  telescope: ({ who, step }) => [
    upper(who, 0, 12, 7),
    layer(FLOOR_LEGS[who], 'flat'),
    ...face(who, 0, 12, false),
    layer(part([12, 23], ['ss', 'ee', 'ss']), 'flat'),
    thing(RING),
    layer(LOOK[who], 'body', step % 2, 0),
  ],
  drink: (look) => {
    const { who, step, blink } = look;
    return step % 2
      ? [...standing(look, true), layer(ARM[who].sip, 'mug')]
      : [...standing(look, blink), layer(HELD[who].mugSide, 'mug')];
  },
  wind: (look) => [
    ...standing(look),
    thing(either(CRANK, look.step)),
    look.step % 2 ? layer(GIVE[look.who], 'body', 1, -2) : layer(ARM[look.who].up, 'body', 0, 1),
  ],
  water: (look) => [
    ...standing(look),
    thing(CAN, 0, look.step % 2),
    thing(either(DROPS, look.step)),
    layer(ARM[look.who].up, 'body', 0, look.step % 2),
  ],
  wave: (look) => [
    ...standing(look),
    layer(
      slide(POUR[look.who], (j) => (look.step % 2 && j < 4 ? 1 : 0)),
      'body',
      1,
      2,
    ),
  ],
  crouch: ({ who, step, hold, blink }) => {
    const given = GIVEN[hold];
    return [
      upper(who, 0, 8, 8),
      layer(KNEEL[who], 'flat'),
      ...face(who, 0, 8, blink),
      ...(given ? [thing(given[step % given.length] as Part)] : []),
      layer(GIVE[who], 'body', 0, 7),
    ];
  },
  sitFloor: ({ who, step, hold, blink }) => [
    thing(CUSHION),
    upper(who, 0, 8, 8),
    layer(FLOOR_LEGS[who], 'flat', 0, -4),
    ...face(who, 0, 8, blink),
    hold === 'book'
      ? layer(cut(HELD[who].bookSide, 0, 8), 'body', 0, 7)
      : layer(step % 2 ? ARM[who].table : ARM[who].lap),
  ],
};

export const isCarried = (hold: Hold): hold is Carried => hold in CARRIED;

/** In halves: how far the near arm is forward (2 = fully), and how many rows the body is raised. */
const SWING = [-2, -1, 0, 1, 2, 1, 0, -1];
const RISE = [0, 0, -1, -1, 0, 0, -1, -1];

/** The near arm with what it holds, raised with the body. */
function handSide(who: Who, hold: Hold, up: number, swing: number): Layer[] {
  if (hold === 'mug') return [layer(HELD[who].mugSide, 'mug', 0, up)];
  if (hold === 'book') return [layer(HELD[who].bookSide, 'body', 0, up)];
  if (isCarried(hold)) {
    return [thing(CARRIED[hold].side, 0, up), layer(ARM[who].carry, 'body', 0, up)];
  }
  const arm = swing % 2 ? HALF[who][swing as 1 | -1] : ARMS[who].near[(swing / 2) as Swing];
  return [layer(arm, 'body', 0, up)];
}

/** Standing and walking (8 steps) from the side, with everything they can carry. */
export function sideways({ who, pose, step, hold, blink }: Look): Layer[] {
  const walks = pose === 'walk';
  const n = walks ? step % 8 : 2;
  const up = walks ? (RISE[n] ?? 0) : 0;
  const swing = walks ? (SWING[n] ?? 0) : 0;
  const far =
    hold === 'nothing' && swing
      ? [
          layer(
            ARMS[who].far[-Math.sign(swing) as Swing],
            'flat',
            swing % 2 ? Math.sign(swing) : 0,
            up,
          ),
        ]
      : [];
  return [
    ...far,
    walks ? layer(WALK8[who][n] as Part, 'flat') : legs(who),
    upper(who, 0, up),
    ...handSide(who, hold, up, swing),
    ...face(who, 0, up, blink),
  ];
}
