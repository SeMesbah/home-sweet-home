import { seededRandom } from '../../core/random';
import type { Mood } from '../mood';
import {
  ACTORS,
  CATALOGUE,
  PUT_KETTLE_ON,
  dayPart,
  named,
  type Activity,
  type ActorId,
  type DayPart,
  type Pose,
  type Prop,
  type Role,
  type Step,
} from './activities';
import { SPOTS, type Point, type Spot, type SpotName } from './places';
import { findRoute, type Avoid } from './routes';

export const WALK_SPEED = 0.7;
/** After a long pause only this much time passes, so that nobody jumps. */
export const MAX_STEP = 0.25;
export const BODY: Record<ActorId, number> = { personA: 0.22, personB: 0.22, cat: 0.14 };
/** How close two may come. */
export const nearest = (a: ActorId, b: ActorId): number =>
  a === 'cat' || b === 'cat' ? 0.32 : 0.45;
/** Nobody waits longer than this for a partner. */
export const PATIENCE = 30;
/** This many activities pass before one of a kind comes round again, if there is a choice. */
const MEMORY = 6;

export interface Actor {
  id: ActorId;
  x: number;
  y: number;
  z: number;
  face: number;
  pose: Pose;
  prop: Prop;
  cover: boolean;
  /** Steam rises from what they are doing. */
  brewing: boolean;
  activity: Activity;
  /** True while on the way or busy with something that ends by itself. */
  busy: boolean;
}

/** One walk to a place and what is done there. */
type Task =
  | { kind: 'walk'; to: Point; carry: Prop; path?: Point[] }
  | { kind: 'enter'; spot: Spot; carry: Prop }
  | { kind: 'leave'; to: Point }
  | { kind: 'do'; step: Step; left: number; meeting?: number };

interface Body extends Actor {
  tasks: Task[];
  /** Where to step out to, while inside furniture. */
  exit: Point | null;
  waited: number;
  retryAt: number;
  /** Those sharing the activity. */
  partners: Body[];
  /** How many meeting points have been reached. */
  met: number;
}

export interface LifeInputs {
  mood: Mood;
  endingSoon: boolean;
  calm: boolean;
  /** Local hour, 0 to 23. */
  hour: number;
}

export interface Life {
  actors: Readonly<Record<ActorId, Actor>>;
  /** The kettle stands on its hob and steams. */
  kettle: boolean;
  update(dt: number, inputs: LifeInputs): void;
}

function weighted<T>(random: () => number, list: readonly T[], weight: (item: T) => number): T {
  let left = random() * list.reduce((sum, item) => sum + weight(item), 0);
  return list.find((item) => (left -= weight(item)) <= 0) ?? (list[list.length - 1] as T);
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const inside = (spot: Spot) => spot.y > 0 || distance(spot, spot.from) > 0.01;
const fits = (activity: Activity, part: DayPart) => activity.parts?.includes(part) ?? true;
const lastStep = (role: Role) => role.steps[role.steps.length - 1] as Step;

/** The couple and their cat. The same seed gives the same life. */
export function createLife(seed: number): Life {
  const random = seededRandom(seed);
  const between = (from: number, to: number) => from + random() * (to - from);
  const body = (id: ActorId): Body => ({
    id,
    x: 0,
    y: 0,
    z: 0,
    face: 0,
    pose: 'stand',
    prop: 'none',
    cover: false,
    brewing: false,
    activity: named(id === 'cat' ? 'cat-sleeps-rug' : 'read-green'),
    busy: false,
    tasks: [],
    exit: null,
    waited: 0,
    retryAt: 0,
    partners: [],
    met: 0,
  });
  const actors = { personA: body('personA'), personB: body('personB'), cat: body('cat') };
  const everyone = ACTORS.map((id) => actors[id]);

  let mood: Mood | undefined;
  let soon = false;
  let part: DayPart = 'morning';
  let now = 0;
  let changedAt = 0;
  let gap = 0;
  let lastChanged: ActorId = 'cat';
  let kettleAsked = false;
  let kettleUntil = 0;
  const recent: string[] = [];

  const changed = (activity: Activity) => {
    changedAt = now;
    const next = mood === 'focus' ? between(40, 90) : between(20, 45);
    gap = Math.max(next, activity.lasts ?? 0);
    recent.push(activity.kind);
    if (recent.length > MEMORY) recent.shift();
  };
  const busy = () => everyone.some((a) => a.busy);
  /** Where each one is, or is heading. */
  const spots = new Map<Body, SpotName>();
  const lastSpotOf = (actor: Body): SpotName => spots.get(actor) ?? 'rugRight';

  function start(actor: Body, activity: Activity, role: Role, partners: Body[]) {
    const tasks: Task[] = [];
    if (actor.exit) tasks.push({ kind: 'leave', to: actor.exit });
    let at: SpotName | undefined;
    for (const step of role.steps) {
      const spot = SPOTS[step.at];
      const carry = step.carry ?? 'none';
      if (step.at !== at && !(role.seated && !at)) {
        if (at && inside(SPOTS[at])) tasks.push({ kind: 'leave', to: SPOTS[at].from });
        tasks.push({ kind: 'walk', to: spot.from, carry }, { kind: 'enter', spot, carry });
      }
      at = step.at;
      tasks.push({ kind: 'do', step, left: step.seconds ?? Infinity });
    }
    // Someone already in place stays there.
    if (role.seated && actor.exit) tasks.shift();
    Object.assign(actor, { activity, tasks, partners, busy: true, waited: 0, met: 0 });
    actor.brewing = false;
    actor.cover = false;
    actor.prop = 'none';
  }

  /** Puts someone straight into the finished pose, for the first picture and for reduced motion. */
  function place(actor: Body, activity: Activity, role: Role) {
    const step = lastStep(role);
    const spot = SPOTS[step.at];
    Object.assign(actor, {
      activity,
      x: spot.x,
      y: spot.y,
      z: spot.z,
      face: spot.face,
      pose: step.pose,
      prop: step.prop ?? 'none',
      cover: step.cover ?? false,
      brewing: false,
      busy: false,
      tasks: [],
      partners: [],
      exit: inside(spot) ? spot.from : null,
    });
  }

  /** Whether these spots are clear of everyone who is not taking part. */
  function free(id: ActorId, role: Role, members: readonly Body[]) {
    return role.steps.every(({ at }) => {
      const spot = SPOTS[at];
      return everyone.every((other) => {
        if (other.id === id || members.includes(other)) return true;
        const theirs = SPOTS[lastSpotOf(other)];
        const room = nearest(id, other.id) + 0.12;
        return [spot, spot.from].every(
          (p) => distance(p, theirs) >= room && distance(p, theirs.from) >= room,
        );
      });
    });
  }

  /** Nobody gets up while the cat is on their lap; the cat moves first. */
  function pinned(actor: Body) {
    if (mood === 'rest' || actor.id === 'cat') return false;
    const theirs = SPOTS[lastSpotOf(actor)];
    const cats = SPOTS[lastSpotOf(actors.cat)];
    return cats.y > 0.6 && distance(cats, theirs) < 0.5;
  }

  /** Finds someone for every role, or nothing when it cannot be done now. */
  function cast(activity: Activity, order: readonly Body[]): [Body, Role][] | undefined {
    const cast: [Body, Role][] = [];
    for (const role of activity.roles) {
      const who = order.find((a) => {
        if (cast.some(([taken]) => taken === a)) return false;
        if ((a.id === 'cat') !== (role.who === 'cat')) return false;
        const first = role.steps[0] as Step;
        if (!role.seated) return !pinned(a);
        return !a.busy && lastSpotOf(a) === first.at;
      });
      if (!who) return undefined;
      cast.push([who, role]);
    }
    const members = cast.map(([a]) => a);
    const clear = cast.every(([a, role]) => free(a.id, role, members));
    return clear ? cast : undefined;
  }

  function perform(
    activity: Activity,
    roles: [Body, Role][],
    set: (actor: Body, activity: Activity, role: Role, partners: Body[]) => void,
  ) {
    const members = roles.map(([a]) => a);
    for (const [actor, role] of roles) {
      spots.set(actor, lastStep(role).at);
      set(actor, activity, role, members);
    }
  }

  /** During a break each keeps to their own side, so that they never have to pass each other. */
  const shuffled = () =>
    everyone
      .map((a) => ({
        a,
        key: mood === 'rest' ? a.x : random() + (a.id === lastChanged ? 1 : 0),
      }))
      .sort((x, y) => x.key - y.key)
      .map(({ a }) => a);

  /** Picks something new that fits the hour, preferring what has not been seen for a while. */
  function pick(candidates: readonly Activity[]): [Activity, [Body, Role][]] | undefined {
    const order = shuffled();
    const possible = candidates
      .filter((a) => fits(a, part))
      .map((a) => [a, cast(a, order)] as const)
      .filter((pair): pair is readonly [Activity, [Body, Role][]] => {
        const roles = pair[1];
        // Something has to change for someone.
        return !!roles && roles.some(([actor]) => actor.activity !== pair[0]);
      });
    if (!possible.length) return undefined;
    const fresh = possible.filter(([a]) => !recent.includes(a.kind));
    const [activity, roles] = weighted(random, fresh.length ? fresh : possible, ([a]) => a.weight);
    return [activity, roles];
  }

  /** The break scene, with the cat doing its own thing when the scene has no part for it. */
  function scene(activity: Activity, roles: [Body, Role][], set: Parameters<typeof perform>[2]) {
    perform(activity, roles, set);
    if (roles.some(([a]) => a.id === 'cat')) return;
    const alone = CATALOGUE.filter((a) => a.rest && a.roles.length === 1 && fits(a, part));
    for (const other of [...alone].sort(() => random() - 0.5)) {
      const role = cast(other, [actors.cat]);
      if (!role) continue;
      perform(other, role, set);
      return;
    }
  }

  function walkLength(actor: Body, to: SpotName) {
    let from: Point = actor.exit ?? actor;
    let length = 0;
    for (const point of findRoute(from, SPOTS[to].from, BODY[actor.id]) ?? []) {
      length += distance(from, point);
      from = point;
    }
    return length;
  }

  /** Everyone takes up something that fits the new mood. */
  function regroup(set: Parameters<typeof perform>[2]) {
    const byName = (name: string, order: Body[]) => {
      const activity = named(name);
      perform(
        activity,
        activity.roles.map((role, i) => [order[i] as Body, role]),
        set,
      );
    };
    // Each takes the side that keeps the longer of the two walks short.
    const [a, b] = [actors.personA, actors.personB];
    const [first, second] =
      mood === 'rest' ? ['sofaLeft', 'sofaRight'] : ['greenChair', 'blueChair'];
    const longest = (left: Body, right: Body) =>
      Math.max(walkLength(left, first as SpotName), walkLength(right, second as SpotName));
    const [left, right] = longest(a, b) <= longest(b, a) ? [a, b] : [b, a];
    if (mood === 'rest') {
      const drink =
        part === 'night'
          ? 'cocoa-blanket'
          : part === 'evening'
            ? 'tea-by-the-fire'
            : 'coffee-together';
      byName(drink, [left, right, actors.cat]);
      changed(named(drink));
    } else {
      byName('read-green', [left]);
      byName('read-blue', [right]);
      byName('cat-sleeps-rug', [actors.cat]);
      changed(named('read-green'));
    }
  }

  /** While someone works, one thing changes at a time. */
  function quietChange() {
    if (busy() || now - changedAt < gap) return;
    // A trip out of the picture is short: the next change brings the cat back.
    const away = actors.cat.activity.kind === 'cat-out';
    const found = pick(
      CATALOGUE.filter(
        (a) => !a.rest && (!away || (a.kind !== 'cat-out' && a.roles.some((r) => r.who === 'cat'))),
      ),
    );
    if (!found) return;
    const [activity, roles] = found;
    perform(activity, roles, start);
    lastChanged = (roles[0] as [Body, Role])[0].id;
    changed(activity);
  }

  function togetherChange() {
    if (busy() || now - changedAt < gap) return;
    const found = pick(CATALOGUE.filter((a) => a.rest && a.roles.length > 1));
    if (!found) return;
    scene(found[0], found[1], start);
    changed(found[0]);
  }

  /** The kettle waits its turn like every other change, but goes before them. */
  function putKettleOn() {
    if (busy() || now - changedAt < Math.min(gap, 40)) return;
    const roles = cast(PUT_KETTLE_ON, shuffled());
    if (!roles) return;
    perform(PUT_KETTLE_ON, roles, start);
    kettleAsked = true;
    changed(PUT_KETTLE_ON);
  }

  const others = (actor: Body): Avoid[] =>
    everyone
      .filter((o) => o !== actor)
      .map((o) => ({ x: o.x, z: o.z, r: nearest(actor.id, o.id) + 0.04 }));

  const inTheWay = (actor: Body, to: Point) =>
    everyone.some((o) => {
      if (o === actor) return false;
      const d = distance(to, o);
      return d < nearest(actor.id, o.id) && d < distance(actor, o);
    });

  /** Moves straight towards a point on or off a seat. Returns the time left over, or -1. */
  function glide(actor: Body, to: Point, y: number, dt: number): number {
    const d = Math.hypot(to.x - actor.x, to.z - actor.z, y - actor.y);
    const reach = WALK_SPEED * dt;
    const share = d <= reach ? 1 : reach / d;
    actor.x += (to.x - actor.x) * share;
    actor.y += (y - actor.y) * share;
    actor.z += (to.z - actor.z) * share;
    return d <= reach ? dt - d / WALK_SPEED : -1;
  }

  function walk(actor: Body, task: Task & { kind: 'walk' }, dt: number): number {
    if (!task.path && now >= actor.retryAt) {
      task.path = findRoute(actor, task.to, BODY[actor.id], others(actor));
      // Searching the whole floor is not free, so a closed way is tried again a little later.
      if (!task.path) actor.retryAt = now + 0.6;
    }
    if (!task.path) {
      actor.waited += dt;
      actor.pose = 'stand';
      return -1;
    }
    const next = task.path[0];
    if (!next) return dt;
    const d = distance(actor, next);
    const reach = WALK_SPEED * dt;
    const share = d <= reach ? 1 : reach / d;
    const to = { x: actor.x + (next.x - actor.x) * share, z: actor.z + (next.z - actor.z) * share };
    if (inTheWay(actor, to)) {
      actor.waited += dt;
      actor.pose = 'stand';
      // Look for a way around.
      if (actor.waited > 0.4) delete task.path;
      return -1;
    }
    actor.pose = 'walk';
    if (d > 0.01) actor.face = Math.atan2(next.x - actor.x, next.z - actor.z);
    actor.waited = 0;
    actor.x = to.x;
    actor.z = to.z;
    if (share < 1) return -1;
    task.path.shift();
    return task.path.length ? -1 : dt - d / WALK_SPEED;
  }

  /** Does what the step says. Returns the time left over once it is done, or -1. */
  function act(actor: Body, task: Task & { kind: 'do' }, dt: number): number {
    const { step } = task;
    actor.pose = step.pose;
    actor.face = SPOTS[step.at].face;
    actor.cover = step.cover ?? false;
    if (step.meet) {
      task.meeting ??= ++actor.met;
      const meeting = task.meeting;
      const waiting = actor.partners.some(
        (p) => p !== actor && p.activity === actor.activity && p.id !== 'cat' && p.met < meeting,
      );
      if (waiting && actor.waited < PATIENCE) {
        actor.waited += dt;
        // What is in the hands stays there while waiting.
        actor.prop = step.carry ?? 'none';
        return -1;
      }
    }
    actor.prop = step.prop ?? 'none';
    actor.brewing = step.brew ?? false;
    if (task.left === Infinity) {
      actor.busy = false;
      return -1;
    }
    task.left -= dt;
    if (task.left > 0) return -1;
    actor.brewing = false;
    actor.waited = 0;
    if (step.boil) kettleUntil = Infinity;
    return -task.left;
  }

  function move(actor: Body, dt: number) {
    let left = dt;
    while (left >= 0) {
      const task = actor.tasks[0];
      if (!task) return;
      if (task.kind === 'walk') {
        actor.prop = task.carry;
        actor.cover = false;
        left = walk(actor, task, left);
      } else if (task.kind === 'leave') {
        actor.pose = 'stand';
        actor.cover = false;
        left = glide(actor, task.to, 0, left);
        if (left >= 0) actor.exit = null;
      } else if (task.kind === 'enter') {
        if (inside(task.spot)) actor.exit = task.spot.from;
        actor.pose = 'stand';
        actor.prop = task.carry;
        actor.face = task.spot.face;
        left = glide(actor, task.spot, task.spot.y, left);
      } else {
        left = act(actor, task, left);
      }
      if (left >= 0) actor.tasks.shift();
    }
  }

  return {
    actors,
    get kettle() {
      return now < kettleUntil;
    },
    update(dt, { mood: next, endingSoon, calm, hour }) {
      const step = Math.min(Math.max(dt, 0), MAX_STEP);
      now += step;
      const first = mood === undefined;
      const moodChanged = next !== mood;
      const soonChanged = endingSoon !== soon;
      if (moodChanged) {
        // A kettle that is on keeps steaming for the start of the break.
        kettleUntil = next === 'rest' ? Math.min(kettleUntil, now + 40) : 0;
        kettleAsked = false;
      }
      mood = next;
      soon = endingSoon;
      part = dayPart(hour);

      // Without motion, everyone simply appears where they belong.
      if (first || calm) {
        if (moodChanged || soonChanged || busy()) {
          regroup(place);
          if (next === 'focus') {
            if (endingSoon) {
              place(actors.personB, PUT_KETTLE_ON, PUT_KETTLE_ON.roles[0] as Role);
              spots.set(actors.personB, 'kettle');
            }
            kettleUntil = endingSoon ? Infinity : 0;
            kettleAsked = endingSoon;
          }
        }
        return;
      }
      if (moodChanged) regroup(start);
      else if (next === 'rest') togetherChange();
      else if (next === 'focus' && endingSoon && !kettleAsked) putKettleOn();
      else quietChange();
      for (const actor of everyone) move(actor, step);
    },
  };
}
