/** What the life code hands to whoever draws: names from the artists' agreement, no drawing. */

import type { Facing, RoomName } from '../house/map';

export type { Facing, RoomName };
export type Who = 'her' | 'him';

export type Hold =
  'nothing' | 'mug' | 'teapot' | 'book' | 'record' | 'wateringCan' | 'log' | 'catFood' | 'tray';

/** `sofaRead` and `sofaDrink`: one of them alone on the sofa. */
export type PersonPose =
  | 'stand'
  | 'walk'
  | 'climb'
  | 'reach'
  | 'crouch'
  | 'pour'
  | 'drink'
  | 'wind'
  | 'type'
  | 'telescope'
  | 'water'
  | 'stretch'
  | 'sitFloor'
  | 'lean'
  | 'wave'
  | 'sofaRead'
  | 'sofaDrink';

export type PairPose = 'dance' | 'handOver' | 'hug' | 'stargaze';

/** `walkUp` and `walkDown`: along the edge of the roof. `climbOver`: the end of a ladder. */
export type CatPose =
  | 'walk'
  | 'walkUp'
  | 'walkDown'
  | 'climb'
  | 'climbOver'
  | 'jump'
  | 'sit'
  | 'sleep'
  | 'eat'
  | 'drink'
  | 'wash'
  | 'stretch'
  | 'play'
  | 'gaze';

export interface PersonPicture {
  x: number;
  feetY: number;
  pose: PersonPose;
  facing: Facing;
  step: number;
  hold: Hold;
  blink: boolean;
  /** Alone on the sofa: the page that turns. */
  turn?: 0 | 1 | 2;
  /** Alone on the sofa: the mug is at the mouth. */
  sip?: boolean;
  /** Alone on the sofa, over the book. */
  asleep?: boolean;
}

export interface PairPicture {
  x: number;
  feetY: number;
  pose: PairPose;
  step: number;
}

/** Both on the sofa: the drawing of `drawPose` with its small movements. */
export interface SofaPicture {
  pose: 'read' | 'rest' | 'idle';
  blinkHer: boolean;
  blinkHim: boolean;
  turnHer: 0 | 1 | 2;
  turnHim: 0 | 1 | 2;
  sipHer: boolean;
  sipHim: boolean;
  breath: boolean;
  /** Fallen asleep: their mug stands on the table, and no page turns. */
  asleepHer?: boolean;
  asleepHim?: boolean;
}

export interface CatPicture {
  x: number;
  feetY: number;
  pose: CatPose;
  facing: Facing;
  step: number;
}

export interface CupPicture {
  who: Who;
  /** Middle of the mug and its rim. */
  x: number;
  y: number;
  heat: 0 | 1 | 2;
  /** `table`: the mug is to be drawn there. Otherwise a figure or the sofa drawing has it. */
  where: 'hand' | 'sofa' | 'table';
}

export interface LifePicture {
  her: PersonPicture;
  him: PersonPicture;
  /** Given: draw this instead of the two. */
  pair?: PairPicture;
  /** Given: draw this instead of the two. */
  sofa?: SofaPicture;
  cat: CatPicture;
  cups: CupPicture[];
  catFood: 0 | 1 | 2;
  /** What stands on the coffee table while a scene lasts; `step` is the picture of the game. */
  table?: { what: 'biscuits' } | { what: 'game'; step: number };
  kettle: { boiling: boolean; lifted: boolean };
  dancing: boolean;
  /** The record turns and notes drift from the horn: never in focus. */
  music: boolean;
  playing: boolean;
  screen: 'cat' | 'game' | 'off';
  lit: Record<RoomName, boolean>;
  /** The room outside the hall where both are and stay. `long`: long enough to go and look. */
  together?: { room: RoomName; long: boolean };
  /** Picture number 0 to 3 for steam, record, notes, kettle and screen. */
  loop: number;
  /** A shooting star is falling: its picture, 0 to 4. */
  star?: number;
  /** For how many milliseconds nothing here changes. Infinity: until the inputs change. */
  holdMs: number;
}
