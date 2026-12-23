/**
 * Poses that are not drawn yet, and what is shown instead. When a drawing arrives, delete its entry
 * here and draw it.
 */

import type { CatPose as DrawnCat } from './cat';
import type { CatPose, Facing, PairPose, PersonPose } from '../life/picture';

/** `sofa`: one of them alone on the sofa. Otherwise standing, facing where the life says. */
export const PERSON_STAND_INS: Partial<Record<PersonPose, 'stand' | 'sofa'>> = {
  reach: 'stand',
  crouch: 'stand',
  pour: 'stand',
  drink: 'stand',
  wind: 'stand',
  type: 'stand',
  telescope: 'stand',
  water: 'stand',
  stretch: 'stand',
  sitFloor: 'stand',
  lean: 'stand',
  wave: 'stand',
  sofaRead: 'sofa',
  sofaDrink: 'sofa',
};

/** Two standing people: how far each is from the middle, and where she and he look. */
export const PAIR_STAND_INS: Partial<
  Record<PairPose, { apart: number; facing: [Facing, Facing] }>
> = {
  dance: { apart: 7, facing: ['right', 'left'] },
  handOver: { apart: 8, facing: ['right', 'left'] },
  hug: { apart: 5, facing: ['right', 'left'] },
  stargaze: { apart: 9, facing: ['back', 'back'] },
  playGame: { apart: 8, facing: ['right', 'right'] },
};

/** The cat only sits and sleeps so far. */
export const CAT_STAND_INS: Record<CatPose, DrawnCat> = {
  walk: 'sit',
  climb: 'sit',
  jump: 'sit',
  sit: 'sit',
  sleep: 'sleep',
  eat: 'sit',
  drink: 'sit',
  wash: 'sit',
  stretch: 'sleep',
  play: 'sit',
  gaze: 'sit',
};
