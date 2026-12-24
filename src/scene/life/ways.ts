/**
 * How one gets somewhere: along a floor, and up or down a ladder or the stair. The floors and links
 * form a tree with the ground at its root, so there is only one shortest way between two floors.
 */

import {
  CAT_LEFT,
  feetAt,
  LINKS,
  linkLength,
  linkPoints,
  type Bend,
  WALKS,
  type Facing,
  type FloorId,
  type LinkId,
} from '../house/map';

export const WALK_SPEED = 18;
export const CLIMB_SPEED = 12;
/** Whoever waits for a ladder stands this far to the side. */
export const WAIT_ASIDE = 12;
/** One step picture for this many pixels, so that feet do not slide: the two have 8, the cat 4. */
const STRIDE = 2.25;
const CAT_STRIDE = 4.5;
const RUNG = 5;

export type Spot = { floor: FloorId; x: number };
/** `up` counts the pixels climbed from the foot. */
export type Position = Spot | { link: LinkId; up: number };

export interface Walker {
  id: string;
  /** The cat takes a ladder in small jumps and lets nobody wait. */
  small: boolean;
  pos: Position;
  facing: Facing;
  /** Pixels covered so far; the step pictures follow it. */
  walked: number;
  motion: 'still' | 'walk' | 'climb';
}

/** Who holds each link. */
export type Locks = Partial<Record<LinkId, string | undefined>>;

export const onLink = (pos: Position): pos is { link: LinkId; up: number } => 'link' in pos;

export function release(locks: Locks, id: string): void {
  for (const link of Object.keys(LINKS) as LinkId[])
    if (locks[link] === id) locks[link] = undefined;
}

/** Where someone is in the picture, and on a link how it is taken there. */
export function pointOf(pos: Position): { x: number; feetY: number; by?: Bend['by']; dx?: number } {
  if (!onLink(pos)) return { x: pos.x, feetY: feetAt(pos.floor, pos.x) };
  const points = linkPoints(LINKS[pos.link]);
  let left = pos.up;
  for (let i = 1; ; i++) {
    const from = points[i - 1] as Bend;
    const to = points[i] as Bend;
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    if (left <= length || i === points.length - 1) {
      const share = left / length;
      return {
        x: from.x + (to.x - from.x) * share,
        feetY: from.y + (to.y - from.y) * share,
        by: to.by,
        dx: to.x - from.x,
      };
    }
    left -= length;
  }
}

/** The step picture. `motion`: walking along the roof is still a way for climbers. */
export const stepOf = ({ walked, small }: Walker, motion: Walker['motion']): number =>
  motion === 'walk'
    ? small
      ? Math.floor(walked / CAT_STRIDE) % 4
      : Math.floor(walked / STRIDE) % 8
    : motion === 'climb'
      ? Math.floor(walked / RUNG) % 2
      : 0;

export const arrived = (walker: Walker, to: Spot): boolean =>
  !onLink(walker.pos) && walker.pos.floor === to.floor && Math.abs(walker.pos.x - to.x) < 1e-6;

const linkIds = Object.keys(LINKS) as LinkId[];
/** The link from a floor towards the ground. */
const downFrom = (floor: FloorId) => linkIds.find((id) => LINKS[id].upper === floor);

/** Whether the way to `floor` goes up over `over`. */
function above(floor: FloorId, over: FloorId): boolean {
  if (floor === over) return true;
  const down = downFrom(floor);
  return down !== undefined && above(LINKS[down].lower, over);
}

/** The first link on the way from one floor to another. */
const linkTowards = (from: FloorId, to: FloorId): LinkId =>
  (linkIds.find((id) => LINKS[id].lower === from && above(to, LINKS[id].upper)) ??
    downFrom(from)) as LinkId;

/** 12 pixels beside the end of a link, on the side that is still floor. */
function aside(floor: FloorId, end: number, from: number): number {
  const { x0, x1 } = WALKS[floor];
  const left = end - WAIT_ASIDE;
  const right = end + WAIT_ASIDE;
  if (from <= end) return left >= x0 ? left : right;
  return right <= x1 ? right : left;
}

/**
 * Takes `walker` towards `to` for `dt` seconds. A new goal halfway up turns them round on the spot.
 * Returns the seconds left over once there, or -1.
 */
export function advance(walker: Walker, to: Spot, dt: number, locks: Locks): number {
  let left = dt;
  walker.motion = 'still';
  while (left > 1e-9) {
    const { pos } = walker;
    if (onLink(pos)) {
      const link = LINKS[pos.link];
      const length = linkLength(link);
      const climbing = above(to.floor, link.upper);
      const rest = climbing ? length - pos.up : pos.up;
      const reach = CLIMB_SPEED * left;
      const moved = Math.min(rest, reach);
      walker.motion = 'climb';
      walker.facing = 'back';
      walker.walked += moved;
      if (reach < rest) {
        pos.up += climbing ? moved : -moved;
        return -1;
      }
      left -= rest / CLIMB_SPEED;
      walker.pos = climbing
        ? { floor: link.upper, x: link.topX }
        : { floor: link.lower, x: link.footX };
      if (locks[pos.link] === walker.id) locks[pos.link] = undefined;
      continue;
    }

    let goal = to.x;
    let take: LinkId | undefined;
    let waiting = false;
    if (pos.floor !== to.floor) {
      take = linkTowards(pos.floor, to.floor);
      const link = LINKS[take];
      const end = pos.floor === link.lower ? link.footX : link.topX;
      waiting = !walker.small && locks[take] !== undefined && locks[take] !== walker.id;
      goal = waiting ? aside(pos.floor, end, pos.x) : end;
    }
    // Only the cat can be left of the floor; anyone else would be a mistake in the places.
    const low = walker.small ? CAT_LEFT : WALKS[pos.floor].x0;
    goal = Math.max(low, goal);
    const away = goal - pos.x;
    const reach = WALK_SPEED * left;
    if (Math.abs(away) > 1e-9) {
      walker.motion = 'walk';
      walker.facing = away < 0 ? 'left' : 'right';
      walker.walked += Math.min(Math.abs(away), reach);
      if (reach < Math.abs(away)) {
        pos.x += Math.sign(away) * reach;
        return -1;
      }
      pos.x = goal;
      left -= Math.abs(away) / WALK_SPEED;
    } else pos.x = goal;
    if (take === undefined) return left;
    if (waiting) {
      walker.motion = 'still';
      return -1;
    }
    if (!walker.small) locks[take] = walker.id;
    const up = pos.floor === LINKS[take].lower ? 0 : linkLength(LINKS[take]);
    walker.pos = { link: take, up };
    walker.motion = 'climb';
    walker.facing = 'back';
  }
  return arrived(walker, to) ? 0 : -1;
}
