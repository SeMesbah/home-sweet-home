/**
 * The life in the house, without drawing. It decides what the couple and the cat do; `ways` takes
 * them there and `compose` says what is to be seen. The same seed gives the same life.
 */

import { seededRandom } from '../../core/random';
import type { Mood, Outside } from '../mood';
import {
  ACTIVITIES,
  allows,
  dayPart,
  DOZE,
  isTrip,
  named,
  OLD_GAME,
  TELESCOPE,
  type Activity,
  type DayPart,
  type Step,
} from './activities';
import {
  live,
  liveCat,
  plan,
  putAt,
  putCat,
  stepNow,
  isLast,
  type Cat,
  type Occasion,
  type Person,
} from './agents';
import { CLEAR_NIGHT } from '../house/look';
import { Chooser, crowds, fitting, uses } from './choose';
import { compose, type Scene } from './compose';
import type { CatPose, LifePicture, PersonPose, Who } from './picture';
import type { Locks } from './ways';

export interface LifeInputs {
  mood: Mood;
  /** The last minute of focus. */
  endingSoon: boolean;
  calm: boolean;
  /** Local hour, 0 to 23. */
  hour: number;
  /** Music is playing. */
  music?: boolean;
  /** The sounds for a late night are playing: they are sleepy. */
  lateNight?: boolean;
  /** A clear night when left out. */
  outside?: Outside;
}

export interface Life {
  readonly picture: Readonly<LifePicture>;
  update(dt: number, inputs: LifeInputs): void;
  /** The activities under way, by name. For tests and timelines. */
  readonly doing: Readonly<Record<Who | 'cat', string>>;
}

/** After more than this without an update everyone is simply where they belong. */
export const PAUSE_SECONDS = 5;
const TICK = 0.25;
/** At most one trip out of the hall in this time of focus; the cat has its own count. */
export const TRIP_EVERY = 480;
/** The walk to the door of the hall varies by some seconds, so the next trip is chosen later. */
const TRIP_CHOICE = TRIP_EVERY + 30;
/** Without the timer the two do something together after this many seconds. */
const TOGETHER_EVERY = [150, 270] as const;
/** A shared scene lasts at least this long once both are there. */
const SCENE_SECONDS = 45;
/** Within the last minute, the kettle waits this long for someone to be free. */
const KETTLE_PATIENCE = 15;
/** A kettle that is on keeps steaming this long into the break. */
const KETTLE_AFTER = 40;
const CUP_GONE = 900;
/** A break begins with the next of these, so that all are seen; without the timer they come too. */
export const FEATURED = ['tea-for-you', 'slow-dance', OLD_GAME, TELESCOPE];
/** Late at night a break begins on the sofa, every other time after a cup of something warm. */
const FEATURED_LATE = [DOZE, 'tea-for-you', DOZE, 'cocoa-under-the-blanket'];
/** The cat then likes sleeping this much more, and often goes on when it could get up. */
const CAT_SLEEPY = 6;
const CAT_SLEEPS_ON = 0.6;
/** Where a person would stand over the cat's bowls. */
const BY_THE_BOWLS = ['counter', 'mugs', 'feeding'];

/** Where they are when nothing has been decided: on the sofa, as the mode wants them. */
const home = (mood: Mood, who: Who): Step<PersonPose> => ({
  at: 'sofa',
  pose: mood === 'rest' || (mood === 'idle' && who === 'her') ? 'sofaDrink' : 'sofaRead',
  seconds: mood === 'focus' ? [Infinity, Infinity] : [SCENE_SECONDS, SCENE_SECONDS],
});
const occasionOf = (name: string, mood: Mood, share = 0): Occasion => ({
  activity: { name, modes: [mood], who: 'one', roles: [], weight: 1 },
  share,
});
const activityOf = ({ activity }: Occasion) => activity.name;
const KETTLE: Step<PersonPose>[] = [
  { at: 'stove', pose: 'stand', seconds: [2, 2], does: 'kettle' },
  { at: 'stove', pose: 'stand', seconds: [Infinity, Infinity] },
];

export function createLife(seed: number): Life {
  const random = seededRandom(seed);
  const between = (from: number, to: number) => from + random() * (to - from);
  const people = new Chooser(random);
  const cats = new Chooser(random);
  const locks: Locks = {};

  const person = (id: Who): Person => ({
    id,
    small: false,
    pos: { floor: 'ground', x: 206 },
    facing: 'front',
    walked: 0,
    motion: 'still',
    plan: plan(occasionOf('home', 'idle'), [home('idle', id)]),
    partner: () => (id === 'her' ? scene.him : scene.her),
  });
  const cat: Cat = {
    id: 'cat',
    small: true,
    pos: { floor: 'ground', x: 240 },
    facing: 'right',
    walked: 0,
    motion: 'still',
    lift: 0,
    plan: plan(occasionOf('cat-on-the-table', 'idle'), named('cat-on-the-table').catSteps ?? []),
  };
  const scene: Scene = {
    now: 0,
    mood: 'idle',
    calm: false,
    music: false,
    lateNight: false,
    outside: CLEAR_NIGHT,
    endingSoon: false,
    her: person('her'),
    him: person('him'),
    cat,
    cups: {},
    catFood: 1,
    kettleOn: false,
    nextChange: 0,
  };
  const couple = [scene.her, scene.him] as const;

  let started = false;
  let part: DayPart = 'morning';
  let lastTrip = 0;
  let lastCatTrip = 0;
  let soonSince: number | undefined;
  let cook: Person | undefined;
  let kettleUntil = 0;
  let featured = Math.floor(random() * FEATURED.length);
  /** The version of a featured scene that came last. */
  const lastOf = new Map<string, Activity>();

  const catBusyAt = (...places: string[]) => uses(scene.cat.plan.steps, ...places);

  function give(who: Person, occasion: Occasion, steps: readonly Step<PersonPose>[]) {
    who.plan = plan(occasion, steps);
    // The warm spot and the keyboard belong to the people again.
    const sofa = uses(steps, 'sofa') && catBusyAt('catOnSofa', 'catBesideHer', 'catBesideHim');
    const desk = uses(steps, 'deskChair') && catBusyAt('catKeyboard');
    const bowls = uses(steps, ...BY_THE_BOWLS) && catBusyAt('catBowls', 'catWater');
    if (sofa || desk || bowls) giveCat(named('cat-on-the-table'));
    // The board game takes the whole table.
    if (activityOf(occasion) === 'board-game' && catBusyAt('catOnTable'))
      giveCat(named('cat-by-the-fire'));
  }

  function giveCat(activity: Activity) {
    cat.plan = plan({ activity, share: random() }, activity.catSteps ?? []);
  }

  /** Starts an activity of one or both. */
  function start(activity: Activity, who: Person = scene.her) {
    const occasion: Occasion = { activity, share: random() };
    if (activity.who === 'one') {
      give(who, occasion, activity.roles[0] ?? []);
      return;
    }
    const swapped = activity.swap === true && random() < 0.5;
    const [hers, his] = swapped ? [...activity.roles].reverse() : activity.roles;
    give(scene.her, occasion, hers ?? []);
    give(scene.him, occasion, his ?? []);
    if (activity.catSteps) giveCat(activity);
  }

  const allowed = (activity: Activity) => allows(scene.outside, activity, scene.lateNight);
  const list = (who: Activity['who']) =>
    fitting(scene.mood, part, who, scene.outside, scene.lateNight);

  /** While it rains or snows the windows are worth more. */
  const atWindow = (activity: Activity) =>
    activity.window && scene.outside.weather !== 'clear' ? 3 : 1;

  const wanted = (activity: Activity) => {
    let weight = activity.weight * atWindow(activity);
    const does = activity.roles.flat().map((s) => s.does);
    if (does.includes('feed') && scene.catFood === 0) weight *= 5;
    if (scene.music && activity.roles.flat().some((s) => s.pair === 'dance')) weight *= 3;
    if (scene.kettleOn && uses(activity.roles.flat(), 'counter', 'mugs', 'stove')) weight *= 4;
    return weight;
  };

  /** Another one than last time, so that the other is not always at the same thing. */
  function nextOf(name: string): Activity {
    const others = ACTIVITIES.filter(
      (a) => a.name.startsWith(`${name}-and-`) && a !== lastOf.get(name) && allowed(a),
    );
    const next = others[Math.floor(random() * others.length)] as Activity;
    lastOf.set(name, next);
    return next;
  }

  function featuredScene() {
    const names = scene.lateNight ? FEATURED_LATE : FEATURED;
    const name = names[featured++ % names.length] as string;
    const activity = name === OLD_GAME || name === TELESCOPE ? nextOf(name) : named(name);
    people.note(activity);
    start(activity);
  }

  /** Without the timer, every other shared scene is one of the featured. */
  let turn = false;
  let nextShared = 0;

  function sharedScene() {
    if (scene.mood === 'idle' && (turn = !turn)) {
      featuredScene();
      return;
    }
    const found = people.pick(list('both'), wanted);
    if (found) start(found);
  }

  function alone(who: Person): boolean {
    const other = who.partner();
    const apart = list('one').filter((a) => !crowds(a, other));
    const found = people.pick(apart, wanted);
    if (found) start(found, who);
    return !!found;
  }

  function catNext(): boolean {
    if (scene.lateNight && catDone() && stepNow(cat).pose === 'sleep') {
      if (random() < CAT_SLEEPS_ON) {
        Object.assign(cat.plan, { at: scene.now, done: false });
        return true;
      }
    }
    const focus = scene.mood === 'focus';
    const able = list('cat').filter((a) => {
      const steps = a.catSteps ?? [];
      if (a.name === cat.plan.occasion.activity.name) return false;
      if (a.needsMusic && !scene.music && !dancing()) return false;
      if (
        uses(steps, 'catOnTable') &&
        couple.some((p) => activityOf(p.plan.occasion) === 'board-game')
      )
        return false;
      if (uses(steps, 'catOnSofa') && couple.some((p) => uses(p.plan.steps, 'sofa'))) return false;
      if (uses(steps, 'catKeyboard') && couple.some((p) => uses(p.plan.steps, 'deskChair')))
        return false;
      // Nobody stands over it while it eats: it eats later.
      if (uses(steps, 'catBowls') && couple.some((p) => uses(p.plan.steps, ...BY_THE_BOWLS)))
        return false;
      return !focus || !isTrip(a) || (!scene.endingSoon && scene.now - lastCatTrip >= TRIP_CHOICE);
    });
    const found = cats.pick(able, (a) => a.weight * atWindow(a) * sleepy(a));
    if (!found) return false;
    giveCat(found);
    if (focus && isTrip(found)) lastCatTrip = scene.now;
    return true;
  }

  const sleepy = ({ catSteps = [] }: Activity) =>
    scene.lateNight && catSteps.some((s) => s.pose === 'sleep') ? CAT_SLEEPY : 1;
  const dancing = () => couple.every((p) => stepNow(p).pair === 'dance');
  const free = (who: Person) => isLast(who) && who.plan.at !== undefined;
  const catDone = () => cat.plan.done;

  /** While someone works, one thing changes at a time, and not often. */
  function quietChange() {
    if (scene.now < scene.nextChange) return;
    if (!couple.every((p) => free(p) || p === cook)) return;
    let changed = false;
    if (catDone() && random() < 0.45) changed = catNext();
    if (!changed && !scene.endingSoon) {
      const who = random() < 0.5 ? scene.her : scene.him;
      const quiet = list('one').filter((a) => !isTrip(a) || scene.now - lastTrip >= TRIP_CHOICE);
      const found = people.pick(quiet, wanted);
      if (found) {
        start(found, who);
        if (isTrip(found)) lastTrip = scene.now;
        changed = true;
      }
    }
    // late at night there is less going on
    if (changed) scene.nextChange = scene.now + between(50, 95) * (scene.lateNight ? 1.6 : 1);
  }

  /** The kettle goes on in the last minute, by whoever is free and nearest. */
  function putKettleOn() {
    soonSince ??= scene.now;
    if (cook) return;
    const hurry = scene.now - soonSince >= KETTLE_PATIENCE;
    const able = couple.filter((p) => hurry || free(p));
    const inKitchen = (p: Person) => 'floor' in p.pos && p.pos.floor === 'kitchen';
    cook = able.find(inKitchen) ?? able[Math.floor(random() * able.length)];
    if (cook) give(cook, occasionOf('kettle', 'focus'), KETTLE);
  }

  function breakChange() {
    const [a, b] = couple;
    const occasion = a.plan.occasion;
    if (occasion !== b.plan.occasion) {
      // Two different things: each comes to an end, then they do something together.
      if (couple.every((p) => p.plan.done)) sharedScene();
      return;
    }
    if (couple.every(free)) occasion.settledAt ??= scene.now;
    if (occasion.settledAt === undefined || scene.now - occasion.settledAt < SCENE_SECONDS) return;
    if (couple.every((p) => p.plan.done)) sharedScene();
  }

  function idleChange() {
    // Now and then the two drop what they are at, once both have settled, and do something together.
    if (scene.now >= nextShared && couple.every(free)) {
      nextShared = scene.now + between(TOGETHER_EVERY[0], TOGETHER_EVERY[1]);
      sharedScene();
      return;
    }
    for (const who of couple) {
      if (!who.plan.done) continue;
      const other = who.partner();
      if (who.plan.occasion.activity.who === 'both') {
        const same = who.plan.occasion === other.plan.occasion;
        if (same && !other.plan.done) continue;
      }
      if (!alone(who)) who.plan.done = false;
    }
  }

  const finished = (who: Person) => (step: Step<PersonPose>) => {
    if (step.does === 'fill') {
      scene.cups[who.id] = scene.now;
      scene.kettleOn = false;
    }
    if (step.does === 'hand') {
      const other = who.partner();
      const cup = scene.cups[who.id];
      if (cup !== undefined) scene.cups[other.id] = cup;
      scene.cups[who.id] = undefined;
    }
    if (step.does === 'feed') scene.catFood = 2;
    if (step.does === 'kettle') {
      scene.kettleOn = true;
      kettleUntil = Infinity;
    }
  };
  const catFinished = (step: Step<CatPose>) => {
    if (step.pose === 'eat' && scene.catFood > 0) scene.catFood = scene.catFood === 2 ? 1 : 0;
  };

  /** A mug on the way or in a standing hand goes with the old mode; one on the sofa stays. */
  function dropCarried() {
    for (const who of couple) {
      const step = stepNow(who);
      const carried = who.plan.at === undefined ? step.carry : (step.hold ?? step.carry);
      const seated = step.at === 'sofa' && who.plan.at !== undefined;
      if (carried === 'mug' && !seated) scene.cups[who.id] = undefined;
    }
  }

  /**
   * It begins to rain or snow, the stars go, or it gets late: whoever is at something that no
   * longer fits does something else, and comes in on the usual way.
   */
  function newRules() {
    const fits = ({ plan }: Person | Cat) => allowed(plan.occasion.activity);
    const out = couple.filter((who) => !fits(who));
    if (out.length) {
      if (scene.mood === 'focus') {
        for (const who of out) give(who, occasionOf('home', 'focus'), [home('focus', who.id)]);
      } else if (scene.mood === 'rest') sharedScene();
      else {
        // both of a shared scene stop; each finds something of their own
        for (const who of couple)
          if (!fits(who)) who.plan = plan(occasionOf('home', 'idle'), [home('idle', who.id)]);
        for (const who of out) alone(who);
      }
    }
    if (!fits(cat) && !catNext()) giveCat(named('cat-by-the-fire'));
  }

  function newMode() {
    cook = undefined;
    soonSince = undefined;
    if (scene.mood === 'rest') {
      kettleUntil = Math.min(kettleUntil, scene.now + KETTLE_AFTER);
      featuredScene();
      return;
    }
    scene.kettleOn = false;
    if (scene.mood === 'idle') {
      nextShared = scene.now + between(TOGETHER_EVERY[0], TOGETHER_EVERY[1]);
      // One after the other, so that the second sees where the first goes.
      for (const who of couple) who.plan = plan(occasionOf('home', 'idle'), [home('idle', who.id)]);
      for (const who of couple) alone(who);
      return;
    }
    for (const who of couple) give(who, occasionOf('home', 'focus'), [home('focus', who.id)]);
    lastTrip = lastCatTrip = scene.now;
    scene.nextChange = scene.now + between(45, 90);
    const { activity } = cat.plan.occasion;
    if (isTrip(activity) || !activity.modes.includes('focus')) giveCat(named('cat-on-the-table'));
  }

  /** Everyone at once where the mode wants them: at the start, after a pause and without motion. */
  function placeAll() {
    const { mood, now } = scene;
    cook = undefined;
    soonSince = undefined;
    scene.kettleOn = false;
    const occasion = occasionOf('home', mood);
    occasion.settledAt = now;
    for (const who of couple) {
      who.plan = plan(occasion, [home(mood, who.id)]);
      putAt(who, locks, now);
      if (home(mood, who.id).pose === 'sofaDrink') scene.cups[who.id] ??= now;
    }
    giveCat(named(mood === 'idle' ? 'cat-by-the-fire' : 'cat-on-the-table'));
    putCat(cat, now);
    if (mood === 'focus' && scene.endingSoon) {
      cook = scene.him;
      give(cook, occasionOf('kettle', 'focus'), KETTLE);
      putAt(cook, locks, now);
      scene.kettleOn = true;
      kettleUntil = Infinity;
    }
    lastTrip = lastCatTrip = now;
    scene.nextChange = mood === 'focus' ? now + between(45, 90) : 0;
  }

  function tick(dt: number) {
    scene.now += dt;
    for (const who of couple) live(who, scene.now, dt, locks, finished(who));
    liveCat(cat, scene.now, dt, catFinished);
    if (scene.mood === 'focus') {
      if (scene.endingSoon) putKettleOn();
      quietChange();
    } else {
      if (scene.mood === 'rest') breakChange();
      else idleChange();
      if (catDone()) catNext();
    }
    if (scene.now >= kettleUntil) scene.kettleOn = false;
    for (const id of ['her', 'him'] as const) {
      const filled = scene.cups[id];
      if (filled !== undefined && scene.now - filled > CUP_GONE) scene.cups[id] = undefined;
    }
  }

  let picture: LifePicture | undefined;

  return {
    get picture() {
      return (picture ??= compose(scene));
    },
    get doing() {
      return {
        her: scene.her.plan.occasion.activity.name,
        him: scene.him.plan.occasion.activity.name,
        cat: cat.plan.occasion.activity.name,
      };
    },
    update(dt, { mood, endingSoon, calm, hour, music = false, ...more }) {
      const { outside = CLEAR_NIGHT, lateNight = false } = more;
      const modeChanged = mood !== scene.mood;
      const changed = modeChanged || endingSoon !== scene.endingSoon || calm !== scene.calm;
      const rulesChanged =
        outside.time !== scene.outside.time ||
        outside.weather !== scene.outside.weather ||
        lateNight !== scene.lateNight;
      if (modeChanged) dropCarried();
      Object.assign(scene, { mood, endingSoon, calm, music, outside, lateNight });
      part = dayPart(hour);

      if (!started || calm || dt > PAUSE_SECONDS) {
        scene.now += Math.max(0, dt);
        if (!started || changed || dt > PAUSE_SECONDS) placeAll();
        started = true;
      } else {
        if (modeChanged) newMode();
        if (rulesChanged) newRules();
        for (let left = dt; left > 1e-9; left -= TICK) tick(Math.min(TICK, left));
      }
      picture = undefined;
    },
  };
}
