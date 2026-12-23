/** Both in one picture. SPREAD says where each stands, so nobody jumps. */

import type { PairPose, Who } from '../life/picture';
import type { Picture } from '../pixels/picture';
import { layer, put, type Layer } from './layers';
import { HEADS, part } from './parts';
import { ARMS, BODIES } from './parts-body';
import { LEGS, WALK_LEGS } from './parts-legs';
import { MUG } from './parts-things';
import { AROUND, DANCE, GIVE, HUG, LEAN_ON } from './parts-together';
import { face, SIDE, slide, upper } from './side';
import { drawPerson } from './walk';

/** Where each of the two stands, seen from the middle between them. */
export const SPREAD: Record<PairPose, Record<Who, number>> = {
  dance: { her: -8, him: 8 },
  handOver: { her: -11, him: 11 },
  hug: { her: -6, him: 6 },
  stargaze: { her: -8, him: 7 },
  playGame: { her: -10, him: 10 },
};

interface Spot {
  p: Picture;
  x: number;
  feetY: number;
  step: number;
}

/** The layers of one of the two, at their place. `left`: they are turned to the left. */
const one = (
  { p, x, feetY }: Spot,
  pose: PairPose,
  who: Who,
  layers: readonly Layer[],
  left = false,
) => {
  for (const each of layers) put(p, who, x + SPREAD[pose][who], feetY, each, left);
};

const flat = (piece: Layer['part'], dy = 0) => layer(piece, 'flat', 0, dy);
/** Closed eyes, over the head. */
const lids = (who: Who, dx: number, dy: number) => face(who, dx, dy, true).slice(1);

/** Four pictures of a slow sway: together, to his side, together, to her side. */
function dance(spot: Spot): void {
  const s = spot.step % 4;
  const sway = [0, 1, 0, -1][s] ?? 0;
  const up = s % 2 ? -1 : 0;
  const shut = s !== 0;
  const legs = (who: Who, n: number) =>
    flat(s % 2 ? (WALK_LEGS[who][n] ?? LEGS[who].right) : LEGS[who].right);
  const hair = slide(HEADS.her.right, (j) => (j < 12 ? 0 : -sway * (j < 17 ? 1 : 2)) * (s % 2));
  one(
    spot,
    'dance',
    'him',
    [
      legs('him', s === 1 ? 1 : 3),
      upper('him', -sway, up, 10),
      layer(HEADS.him.right, 'head', -sway, up),
      ...(shut ? lids('him', -sway, up) : []),
    ],
    true,
  );
  one(spot, 'dance', 'her', [
    legs('her', s === 1 ? 3 : 1),
    layer(
      slide(BODIES.her.right, (j) => (j > 7 ? -sway : 0)),
      'body',
      sway,
      up,
    ),
    layer(hair, 'head', sway, up),
    ...(shut ? lids('her', sway, up) : []),
    layer(DANCE.her.far, 'body', sway, up),
  ]);
  one(
    spot,
    'dance',
    'him',
    [layer(DANCE.him.far, 'flat', -sway, up), layer(DANCE.him.near, 'body', -sway, up)],
    true,
  );
  one(spot, 'dance', 'her', [layer(DANCE.her.near, 'body', sway, up)]);
}

/** 0: he holds it out, she reaches for it. 1: both hold it, she closes her eyes and smells the tea. */
function handOver(spot: Spot): void {
  const near = spot.step % 2;
  const side = (who: Who, shut: boolean, dx: number) => [
    flat(LEGS[who].right),
    upper(who, 0, 0, 10),
    ...face(who, 0, 0, shut),
    layer(GIVE[who], 'body', dx),
  ];
  one(spot, 'handOver', 'him', side('him', false, 0), true);
  one(spot, 'handOver', 'her', [
    layer(part([18, 19], MUG.her), 'thing'),
    ...side('her', near === 1, near ? 0 : -2),
  ]);
}

/** She is seen from behind, he looks over her shoulder, his arms are on her back. 1: breathed in. */
function hug(spot: Spot): void {
  const up = -(spot.step % 2);
  one(spot, 'hug', 'him', [
    flat(LEGS.him.front),
    flat(BODIES.him.front),
    flat(BODIES.him.front, up),
    flat(part([15, 19], ['kkko', 'kkko', 'kkxo']), up),
    flat(HEADS.him.front, up),
    flat(part([5, 11], ['.ss....ss.', 'ess....sse', '.ee....ee.']), up),
  ]);
  one(spot, 'hug', 'her', [
    flat(LEGS.her.back),
    flat(BODIES.her.back),
    flat(BODIES.her.back, up),
    flat(part([2, 18], ['.oo', 'oYy', 'oYy', 'oYy', 'oYy', 'oo.']), up),
    flat(
      slide(HEADS.her.back, (j) => (j < 8 ? 1 : 0)),
      up,
    ),
  ]);
  one(spot, 'hug', 'him', [flat(HUG.under, up), flat(HUG.over, up)]);
}

/** Seen from behind: her head on his shoulder, his arm around her. */
function stargaze(spot: Spot): void {
  const { p, x, feetY } = spot;
  drawPerson(p, 'him', x + SPREAD.stargaze.him, feetY, { facing: 'back' });
  one(spot, 'stargaze', 'her', [
    flat(LEGS.her.back),
    flat(BODIES.her.back),
    flat(ARMS.her.backLeft),
    flat(ARMS.her.backRight),
    flat(
      slide(HEADS.her.back, (j) => Math.max(0, 3 - Math.floor(j / 5))),
      2,
    ),
  ]);
  one(spot, 'stargaze', 'him', [flat(AROUND)]);
}

/** He sits at the keyboard, she bends towards the screen with a hand on his shoulder. */
function playGame(spot: Spot): void {
  const { step } = spot;
  one(
    spot,
    'playGame',
    'him',
    SIDE.type({ who: 'him', pose: 'type', facing: 'right', step, hold: 'nothing', blink: false }),
  );
  one(spot, 'playGame', 'her', [
    flat(LEGS.her.right),
    layer(
      slide(BODIES.her.right, (j) => Math.max(0, 3 - Math.floor(j / 3))),
      'body',
      0,
      2,
    ),
    ...face('her', 4, 3 + (step % 2), false),
    layer(LEAN_ON.her, 'body', 0, 2),
  ]);
}

const PAIRS: Record<PairPose, (spot: Spot) => void> = {
  dance,
  handOver,
  hug,
  stargaze,
  playGame,
};

export interface PairLook {
  pose: PairPose;
  step?: number;
  /** Nobody blinks here: eyes close only where the picture says so. */
  blink?: boolean;
}

/** x: the middle between the two. feetY: the line under their feet. */
export function drawPair(p: Picture, x: number, feetY: number, { pose, step = 0 }: PairLook): void {
  PAIRS[pose]({ p, x, feetY, step });
}
