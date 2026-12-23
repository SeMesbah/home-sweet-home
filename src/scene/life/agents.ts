/** The couple and the cat as they carry out an activity, one step after the other. */

import { SPREAD } from '../figures/together';
import { CAT_LEFT, PLACES, WALKS, type Place, type PlaceName } from '../house/map';
import type { Activity, Step } from './activities';
import type { CatPose, PersonPose, Who } from './picture';
import { advance, arrived, release, type Locks, type Walker } from './ways';

/** Nobody waits longer than this for the other. */
export const PATIENCE = 45;
const JUMP_SPEED = 60;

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
  const there = arrived(cat, to);
  const aim = there ? heightOf(to) : 0;
  if (cat.lift !== aim) {
    cat.motion = 'still';
    const move = JUMP_SPEED * dt;
    cat.lift = Math.abs(aim - cat.lift) <= move ? aim : cat.lift + Math.sign(aim - cat.lift) * move;
    return;
  }
  if (plan.at === undefined) {
    if (!there) {
      advance(cat, to, dt, {});
      return;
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
