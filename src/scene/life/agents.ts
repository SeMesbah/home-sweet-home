/** The couple and the cat as they carry out an activity, one step after the other. */

import { SPREAD } from '../figures/together';
import { CAT_LEFT, PLACES, WALKS, type Place, type PlaceName } from '../house/map';
import type { Activity, Step } from './activities';
import type { CatPose, PersonPose, Who } from './picture';
import { advance, arrived, release, type Locks, type Walker } from './ways';

/** Nobody waits longer than this for the other. */
export const PATIENCE = 45;
const JUMP_SPEED = 70;
/** It crouches this long before it takes off. */
const CROUCH = 0.25;

/** One go of an activity. Both of a shared one have the same. */
export interface Occasion {
  activity: Activity;
  /** Picks the length of every step, the same for both. */
  share: number;
  /** When both had come to their last step. */
  settledAt?: number;
}

export interface Plan<Pose> {
  occasion: Occasion;
  steps: readonly Step<Pose>[];
  index: number;
  /** When the place of this step was reached. */
  at?: number | undefined;
  /** When each meeting point of this plan was reached. */
  meets: number[];
  /** The last step is over, or the partner did not come. */
  done: boolean;
}

export interface Agent<Pose> extends Walker {
  plan: Plan<Pose>;
}

export interface Person extends Agent<PersonPose> {
  id: Who;
  partner: () => Person;
}

export interface Cat extends Agent<CatPose> {
  /** Height above the floor, on furniture. */
  lift: number;
  /** What it is on, or jumps onto or down from. */
  perch?: Place | undefined;
  /** It takes off when this moment has come. */
  leaps?: number | undefined;
}

export const plan = <Pose>(occasion: Occasion, steps: readonly Step<Pose>[]): Plan<Pose> => ({
  occasion,
  steps,
  index: 0,
  meets: [],
  done: false,
});

export const stepNow = <Pose>({ plan }: Agent<Pose>): Step<Pose> =>
  plan.steps[plan.index] as Step<Pose>;

export const isLast = <Pose>({ plan }: Agent<Pose>): boolean =>
  plan.index === plan.steps.length - 1;

export const secondsOf = <Pose>({ seconds }: Step<Pose>, share: number): number =>
  seconds[0] === Infinity ? Infinity : seconds[0] + (seconds[1] - seconds[0]) * share;

export const placeName = <Pose>(step: Step<Pose>, id: string): PlaceName =>
  step.at === 'sofa' ? (id === 'him' ? 'sofaHim' : 'sofaHer') : step.at;

export function placeOf<Pose>(step: Step<Pose>, id: string): Place {
  const place: Place = PLACES[placeName(step, id)];
  if (!step.pair) return place;
  // each stands where the picture of both puts them, so nobody jumps
  return { ...place, x: place.x + SPREAD[step.pair][id === 'him' ? 'him' : 'her'] };
}

/** When this meeting began: when the later one came. Undefined while one is still on the way. */
export function metAt(person: Person): number | undefined {
  const { plan } = person;
  const ordinal = plan.meets.length - 1;
  const theirs = person.partner().plan;
  if (theirs.occasion !== plan.occasion) return undefined;
  const mine = plan.meets[ordinal];
  const other = theirs.meets[ordinal];
  return mine === undefined || other === undefined ? undefined : Math.max(mine, other);
}

/** Since when the current step runs, if it does. */
export function startOf(person: Person): number | undefined {
  const { at } = person.plan;
  const step = stepNow(person);
  if (at === undefined) return undefined;
  return step.meet || step.pair ? metAt(person) : at;
}

function next<Pose>({ plan }: Agent<Pose>): void {
  if (plan.index === plan.steps.length - 1) {
    plan.done = true;
    return;
  }
  plan.index++;
  plan.at = undefined;
}

/** Moves and acts for `dt` seconds. `finished` is told about every step that is over. */
export function live(
  person: Person,
  now: number,
  dt: number,
  locks: Locks,
  finished: (step: Step<PersonPose>) => void,
): void {
  const { plan } = person;
  const step = stepNow(person);
  if (plan.at === undefined) {
    const to = placeOf(step, person.id);
    if (advance(person, to, dt, locks) < 0) return;
    person.facing = step.facing ?? to.facing;
    plan.at = now;
    if (step.meet || step.pair) plan.meets.push(now);
    return;
  }
  person.motion = 'still';
  if (plan.done) return;
  const start = startOf(person);
  if (start === undefined) {
    if (now - plan.at >= PATIENCE) next(person);
    return;
  }
  if (now - start < secondsOf(step, plan.occasion.share)) return;
  finished(step);
  next(person);
}

const takeOff = ({ x, from = 0 }: Place) => x + from;

/** One moment of a jump, up onto the perch or down to where it takes off. */
function leap(cat: Cat, perch: Place, up: boolean, now: number, dt: number): void {
  const { from = 0 } = perch;
  cat.motion = 'still';
  if (from) cat.facing = from > 0 === up ? 'left' : 'right';
  cat.leaps ??= now + CROUCH;
  if (now < cat.leaps) return;
  const height = heightOf(perch);
  const move = JUMP_SPEED * dt;
  cat.lift = up ? Math.min(height, cat.lift + move) : Math.max(0, cat.lift - move);
  cat.pos = { floor: perch.floor, x: perch.x + from * (1 - cat.lift / height) };
  if (cat.lift === (up ? height : 0)) cat.leaps = undefined;
  if (cat.lift === 0) cat.perch = undefined;
}

/** The cat also jumps up and down, and needs no lock. */
export function liveCat(
  cat: Cat,
  now: number,
  dt: number,
  finished: (step: Step<CatPose>) => void,
): void {
  const { plan } = cat;
  const step = stepNow(cat);
  const to = placeOf(step, cat.id);
  if (cat.perch && cat.perch !== to) {
    leap(cat, cat.perch, false, now, dt);
    return;
  }
  if (cat.lift !== (cat.perch ? heightOf(cat.perch) : 0)) {
    leap(cat, to, true, now, dt);
    return;
  }
  if (plan.at === undefined) {
    if (!cat.perch) {
      const start = { floor: to.floor, x: takeOff(to) };
      if (!arrived(cat, start)) {
        advance(cat, start, dt, {});
        return;
      }
      if (heightOf(to)) {
        cat.perch = to;
        return;
      }
    }
    cat.motion = 'still';
    cat.facing = step.facing ?? to.facing;
    plan.at = now;
    return;
  }
  if (plan.done || now - plan.at < secondsOf(step, plan.occasion.share)) return;
  finished(step);
  next(cat);
}

export const heightOf = ({ floor, seat }: Place): number =>
  seat === undefined ? 0 : WALKS[floor].feetY - seat;

/** The cat straight at its last step, on the furniture if that is where it is. */
export function putCat(cat: Cat, now: number): void {
  putAt(cat, {}, now);
  const place = placeOf(stepNow(cat), cat.id);
  cat.lift = heightOf(place);
  cat.perch = cat.lift ? place : undefined;
  cat.leaps = undefined;
}

/** Puts someone straight at the last step, as if long there. */
export function putAt<Pose>(agent: Agent<Pose>, locks: Locks, now: number): void {
  release(locks, agent.id);
  agent.plan.index = agent.plan.steps.length - 1;
  const step = stepNow(agent);
  const to = placeOf(step, agent.id);
  agent.pos = { floor: to.floor, x: Math.max(CAT_LEFT, to.x) };
  agent.facing = step.facing ?? to.facing;
  agent.motion = 'still';
  agent.plan.at = now;
  agent.plan.meets = step.meet || step.pair ? [now] : [];
}
