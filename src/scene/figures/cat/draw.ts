/** The cat that walks through the house and lives in it, in every pose. */

import type { CatPose, Facing } from '../../life/picture';
import type { Picture } from '../../pixels/picture';
import { CAT_COLOURS, HIGH, WIDE } from './build';
import { EDGE, gaze, moonlit } from './gaze';
import { climb, climbOver, drink, eat, jump, walk, walkDown, walkUp } from './moves';
import { play, sit, sleep, stretch, wash } from './rests';

/** The pictures of each pose, in the order of the steps. */
export const CAT_POSES: Readonly<Record<CatPose, readonly (readonly string[])[]>> = {
  walk,
  walkUp,
  walkDown,
  climb,
  climbOver,
  jump,
  sit,
  sleep,
  eat,
  drink,
  wash,
  stretch,
  play,
  gaze,
};

export interface CatLook {
  pose?: CatPose;
  /** The drawings look left; only 'right' mirrors them. */
  facing?: Facing;
  step?: number;
}

/** x: middle of the body. feetY: the line it stands on. The "z" of the sleeper are not drawn. */
export function drawCat(
  p: Picture,
  x: number,
  feetY: number,
  { pose = 'sit', facing = 'left', step = 0 }: CatLook = {},
): void {
  const list = CAT_POSES[pose];
  const left = Math.round(x) - (WIDE >> 1);
  const top = Math.round(feetY) - HIGH;
  const how = { flip: facing === 'right' };
  p.sprite(list[step % list.length] ?? [], CAT_COLOURS, left, top, how);
  if (pose === 'gaze') {
    p.glowing(() => p.sprite(moonlit[step % moonlit.length] ?? [], EDGE, left, top, how));
  }
}
