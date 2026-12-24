/** Turns where everyone is and what they are at into the description of the picture. */

import {
  groundRoom,
  LINKS,
  PLACES,
  SOFA,
  type Place,
  type PlaceName,
  type RoomName,
} from '../house/map';
import { TABLE_MUGS } from '../house/coffee-table';
import type { Mood, Outside } from '../mood';
import { PATIENCE, placeOf, secondsOf, startOf, stepNow, type Cat, type Person } from './agents';
import type {
  CatPicture,
  CupPicture,
  Hold,
  LifePicture,
  PairPicture,
  PairPose,
  PersonPicture,
  PersonPose,
  SofaPicture,
  Who,
} from './picture';
import {
  BLINK_HER,
  BLINK_HIM,
  clockAt,
  NOD_HER,
  NOD_HIM,
  sofaMoves,
  starAt,
  stillSofa,
  type Clock,
} from './rhythms';
import { arrived, onLink, pointOf, stepOf, type Walker } from './ways';

/** Everything the picture depends on. */
export interface Scene {
  now: number;
  mood: Mood;
  calm: boolean;
  music: boolean;
  lateNight: boolean;
  outside: Outside;
  endingSoon: boolean;
  her: Person;
  him: Person;
  cat: Cat;
  /** When each one's cup was filled. */
  cups: Partial<Record<Who, number | undefined>>;
  catFood: 0 | 1 | 2;
  kettleOn: boolean;
  /** When the next change is due, if a time is set. */
  nextChange: number;
}

export const HOT_SECONDS = 120;
export const WARM_SECONDS = 300;
/** Loop pictures for steam, record and screen: under 3 changes a second. */
const LOOP_MS = 400;
/** One pixel of walking takes this long. */
const MOVING_MS = 55;
const BREATH_MS = 1750;

/** Milliseconds per step picture and how many there are. */
const PERSON_STEPS: Partial<Record<PersonPose, readonly [number, number]>> = {
  pour: [600, 2],
  drink: [900, 2],
  wind: [400, 2],
  type: [340, 2],
  telescope: [1500, 2],
  water: [600, 2],
  wave: [400, 2],
  stretch: [900, 2],
  sitFloor: [2500, 2],
};
const PAIR_STEPS: Partial<Record<PairPose, readonly [number, number]>> = {
  dance: [700, 4],
  handOver: [900, 2],
  hug: [1750, 2],
};
/** A move in the board game. */
const BOARD_MS = 2500;
const CAT_STEPS: Partial<Record<CatPicture['pose'], readonly [number, number]>> = {
  eat: [400, 2],
  drink: [400, 2],
  wash: [500, 2],
  play: [400, 2],
  gaze: [1200, 2],
};

const seatedNow = (person: Person) => person.plan.at !== undefined && stepNow(person).at === 'sofa';

/** Late at night they fall asleep on the sofa after so many seconds, she first. */
const ASLEEP_AFTER: Record<Who, number> = { her: 14, him: 26 };

/** Focus: one nods off over the book now and then. Else both sleep as soon as they have settled. */
function sleeps(scene: Scene, clock: Clock, person: Person): boolean {
  if (!scene.lateNight || !seatedNow(person)) return false;
  const step = stepNow(person);
  if (scene.mood === 'focus') {
    if (scene.calm || step.pose !== 'sofaRead') return false;
    return clock.on(person.id === 'her' ? NOD_HER : NOD_HIM);
  }
  // Alone, only over a book: nobody sleeps with a full mug in the hands.
  if (!seatedNow(person.partner()) && step.pose !== 'sofaRead') return false;
  if (scene.calm || step.asleep) return true;
  const since = person.plan.at ?? scene.now;
  const at = since + ASLEEP_AFTER[person.id];
  if (scene.now >= at) return true;
  clock.until(at * 1000);
  return false;
}

function holdOf(person: Person): Hold {
  const step = stepNow(person);
  if (step.at === 'sofa')
    return person.plan.at === undefined ? (step.carry ?? 'nothing') : 'nothing';
  if (person.plan.at === undefined) return step.carry ?? 'nothing';
  return step.hold ?? (step.meet || step.pair ? step.carry : undefined) ?? 'nothing';
}

/** So far above their feet the two hold on while they climb. */
const HAND_REACH = 28;

function personPicture(scene: Scene, clock: Clock, person: Person): PersonPicture {
  const step = stepNow(person);
  const pose: PersonPose = onLink(person.pos)
    ? 'climb'
    : person.motion === 'walk'
      ? 'walk'
      : person.plan.at === undefined
        ? 'stand'
        : step.pose;
  const timing = PERSON_STEPS[pose];
  // on the last rungs both hands are at the rails
  const over = pose === 'climb' && overRails(person, HAND_REACH) > 0 ? 2 : 0;
  const moves = pose === 'sofaRead' || pose === 'sofaDrink' ? alone(scene, clock, person) : {};
  return {
    ...moves,
    ...pointOf(person.pos),
    pose,
    facing: person.facing,
    step:
      timing && !scene.calm
        ? clock.count(timing[0]) % timing[1]
        : over + stepOf(person, person.motion),
    hold: holdOf(person),
    blink: !scene.calm && clock.on(person.id === 'her' ? BLINK_HER : BLINK_HIM),
  };
}

/** The page and the sip of one who sits alone. */
function alone(scene: Scene, clock: Clock, person: Person) {
  if (seatedNow(scene.her) !== seatedNow(scene.him) && sleeps(scene, clock, person))
    return { asleep: true };
  if (scene.calm || seatedNow(scene.her) === seatedNow(scene.him)) return {};
  const her = person.id === 'her';
  if (stepNow(person).pose === 'sofaRead') {
    const { turnHer, turnHim } = sofaMoves(clock, 'read');
    return { turn: her ? turnHer : turnHim };
  }
  const { sipHer, sipHim } = sofaMoves(clock, 'rest');
  return { sip: her ? sipHer : sipHim };
}

/** The tray that was carried to the sofa, or the game between the two cushions. */
function onTable(scene: Scene, clock: Clock): LifePicture['table'] {
  const { her, him } = scene;
  if (her.plan.occasion !== him.plan.occasion) return undefined;
  const { name } = her.plan.occasion.activity;
  const two = [her, him];
  const there = (p: Person) => p.plan.at !== undefined;
  if (name === 'board-game' && two.some(there))
    return { what: 'game', step: scene.calm ? 0 : clock.count(BOARD_MS) % 2 };
  const set = (p: Person) =>
    there(p) && p.plan.index === p.plan.steps.length - 1 && stepNow(p).carry === 'tray';
  return name === 'bake-biscuits' && two.some(set) ? { what: 'biscuits' } : undefined;
}

function pairPicture(scene: Scene, clock: Clock): PairPicture | undefined {
  const { her, him } = scene;
  const pose = stepNow(her).pair;
  if (!pose || stepNow(him).pair !== pose || scene.calm) return undefined;
  if (her.plan.at === undefined || him.plan.at === undefined) return undefined;
  if (her.plan.occasion !== him.plan.occasion || startOf(her) === undefined) return undefined;
  const a = pointOf(her.pos);
  const b = pointOf(him.pos);
  const timing = PAIR_STEPS[pose];
  return {
    x: Math.round((a.x + b.x) / 2),
    feetY: a.feetY,
    pose,
    step: timing ? clock.count(timing[0]) % timing[1] : 0,
  };
}

function sofaPicture(scene: Scene, clock: Clock): SofaPicture | undefined {
  const { her, him } = scene;
  if (!seatedNow(her) || !seatedNow(him)) return undefined;
  const hers = stepNow(her).pose;
  const his = stepNow(him).pose;
  // late at night, whoever does not work shares the blanket
  const cosy = scene.lateNight && scene.mood !== 'focus';
  const pose = cosy
    ? 'rest'
    : hers === 'sofaRead' && his === 'sofaRead'
      ? 'read'
      : hers === 'sofaDrink' && his === 'sofaRead'
        ? 'idle'
        : 'rest';
  const moves = scene.calm ? stillSofa(pose) : sofaMoves(clock, pose);
  if (sleeps(scene, clock, her))
    Object.assign(moves, { asleepHer: true, blinkHer: true, turnHer: 0, sipHer: false });
  if (sleeps(scene, clock, him))
    Object.assign(moves, { asleepHim: true, blinkHim: true, turnHim: 0, sipHim: false });
  return moves;
}

/** So far above its feet the cat's higher paw holds on while it climbs. */
const CAT_REACH = 26;

/** How far a climber's hands would be over the end of the rails, if they are `reach` above the feet. */
function overRails({ pos }: Walker, reach: number): number {
  return onLink(pos) ? LINKS[pos.link].railTop - (pointOf(pos).feetY - reach) : 0;
}

function catPicture(scene: Scene, clock: Clock): CatPicture {
  const { cat } = scene;
  const step = stepNow(cat);
  const at = pointOf(cat.pos);
  const feetY = Math.round(at.feetY - cat.lift);
  // Not there yet and not on the way: it jumps up or down, or is about to set off.
  const place: Place = PLACES[step.at as PlaceName];
  const between = cat.perch !== undefined || arrived(cat, place);
  const underway = between ? 'jump' : 'sit';
  // Along the roof it looks where it goes, on the way down the other way round.
  const down = cat.plan.steps[cat.plan.index]?.at !== 'catRoof';
  let pose: CatPicture['pose'] = onLink(cat.pos)
    ? at.by === 'slope'
      ? down
        ? 'walkDown'
        : 'walkUp'
      : (at.by ?? 'climb')
    : cat.motion === 'walk'
      ? 'walk'
      : cat.plan.at === undefined
        ? underway
        : step.pose;
  if (pose === 'eat' && scene.catFood === 0) pose = 'sit';
  let picture = pose === 'climb' ? stepOf(cat, 'climb') : 0;
  const above = overRails(cat, CAT_REACH);
  if (pose === 'climb' && above > 0) {
    pose = 'climbOver';
    picture = Math.min(3, Math.ceil(above / 4)) - 1;
  }
  if (pose.startsWith('walk')) picture = stepOf(cat, 'walk');
  const timing = CAT_STEPS[pose];
  if (!scene.calm) {
    if (timing) picture = clock.count(timing[0]) % timing[1];
    if (pose === 'sleep') picture = clock.count(BREATH_MS) % 2;
    if (pose === 'jump') picture = cat.lift > 4 ? 1 : 0;
  }
  const bent = at.by && at.by !== 'climb' && at.dx;
  const facing = bent ? ((at.dx ?? 0) < 0 !== down ? 'left' : 'right') : cat.facing;
  return { x: at.x, feetY, pose, facing, step: picture };
}

function cups(
  scene: Scene,
  clock: Clock,
  sofa: SofaPicture | undefined,
  pair: PairPicture | undefined,
  drawn: Record<Who, PersonPicture>,
) {
  const list: CupPicture[] = [];
  for (const who of ['her', 'him'] as const) {
    const filled = scene.cups[who];
    if (filled === undefined) continue;
    const person = scene[who];
    const age = scene.calm ? 0 : scene.now - filled;
    let heat: CupPicture['heat'] = age < HOT_SECONDS ? 2 : age < WARM_SECONDS ? 1 : 0;
    if (heat) clock.until((filled + (heat === 2 ? HOT_SECONDS : WARM_SECONDS)) * 1000);

    const drinks = seatedNow(person) && stepNow(person).pose === 'sofaDrink';
    const asleep = who === 'her' ? sofa?.asleepHer : sofa?.asleepHim;
    const holds = sofa && (who === 'her' ? sofa.pose !== 'read' : sofa.pose === 'rest');
    const inSofa = sofa ? holds && !asleep : drinks;
    let where: CupPicture['where'] = 'table';
    let { x, y } = who === 'her' ? TABLE_MUGS.hers : TABLE_MUGS.his;
    if (inSofa) {
      where = 'sofa';
      x = SOFA.x + (who === 'her' ? (sofa?.pose === 'idle' ? -12 : -9) : 6);
      y = SOFA.seat - (who === 'her' ? 1 : 2);
      if (sofa ? (who === 'her' ? sofa.sipHer : sofa.sipHim) : drawn[who].sip) heat = 0;
    } else if (holdOf(person) === 'mug') {
      where = 'hand';
      const at = pointOf(person.pos);
      const facing = person.facing === 'left' ? -1 : person.facing === 'right' ? 1 : 0;
      x = pair?.pose === 'handOver' ? pair.x : Math.round(at.x) + facing * 5;
      y = Math.round(at.feetY) - (facing ? 16 : 17);
      // No steam across a face, and none for a mug that the body hides.
      const drinking = stepNow(person).pose === 'drink' && person.plan.at !== undefined;
      if (drinking || (person.facing === 'back' && !pair)) heat = 0;
    }
    list.push({ who, x, y, heat, where });
  }
  return list;
}

export function roomOf(person: Person): RoomName {
  const { pos } = person;
  if (onLink(pos)) {
    const { x, feetY } = pointOf(pos);
    if (pos.link === 'kitchenLadder') return feetY < 178 ? 'kitchen' : 'music';
    if (pos.link === 'balconyLadder') return feetY < 178 ? 'balcony' : 'computer';
    return feetY < 150 ? 'attic' : groundRoom(x);
  }
  // Only the cat gets onto the roof.
  return pos.floor === 'ground' || pos.floor === 'roof' ? groundRoom(pos.x) : pos.floor;
}

/** Where someone is and for how many seconds more. Undefined on the way to another room. */
function stayOf(scene: Scene, person: Person): { room: RoomName; seconds: number } | undefined {
  const { steps, index, occasion, done } = person.plan;
  const room = roomOf(person);
  const inRoom = (step: (typeof steps)[number]) => {
    const { floor, x } = placeOf(step, person.id);
    return (floor === 'ground' ? groundRoom(x) : floor) === room;
  };
  if (onLink(person.pos) || !inRoom(stepNow(person))) return undefined;
  if (done) return { room, seconds: 0 };
  const start = startOf(person);
  let seconds = start === undefined ? 0 : start - scene.now;
  for (const step of steps.slice(index)) {
    if (!inRoom(step)) break;
    seconds += secondsOf(step, occasion.share);
  }
  return { room, seconds };
}

/** From this many seconds on, it is worth going to see them there. */
const LONG_STAY = 20;

function togetherIn(scene: Scene): LifePicture['together'] {
  const hers = stayOf(scene, scene.her);
  const his = stayOf(scene, scene.him);
  if (!hers || hers.room !== his?.room || hers.room === 'hall') return undefined;
  return { room: hers.room, long: Math.min(hers.seconds, his.seconds) >= LONG_STAY };
}

/** Focus: the hall, and a small room while someone is in it. A break: everywhere. Else half. */
function lamps(scene: Scene): Record<RoomName, boolean> {
  const rest = scene.mood === 'rest';
  const half = scene.mood === 'idle';
  const lit = {
    hall: true,
    kitchen: rest || (scene.mood === 'focus' && scene.endingSoon),
    music: rest || half,
    computer: rest || half,
    balcony: rest,
    attic: rest,
  };
  lit[roomOf(scene.her)] = true;
  lit[roomOf(scene.him)] = true;
  return lit;
}

export function compose(scene: Scene): LifePicture {
  const clock = clockAt(Math.round(scene.now * 1000));
  const her = personPicture(scene, clock, scene.her);
  const him = personPicture(scene, clock, scene.him);
  // Two who pass each other: the one behind is drawn a little higher.
  if (her.pose === 'walk' && him.pose === 'walk' && her.feetY === him.feetY) {
    if (her.facing !== him.facing && Math.abs(her.x - him.x) < 14) him.feetY -= 3;
  }
  const pair = pairPicture(scene, clock);
  const sofa = sofaPicture(scene, clock);
  const cat = catPicture(scene, clock);
  const table = onTable(scene, clock);
  const together = togetherIn(scene);
  // the table has no room for mugs beside the game or the tray
  const mugs = cups(scene, clock, sofa, pair, { her, him }).filter(
    (cup) => !table || cup.where !== 'table',
  );

  const lifted = her.hold === 'teapot' || him.hold === 'teapot';
  const boiling = scene.kettleOn && !lifted;
  const dancing = pair?.pose === 'dance';
  const playing = her.pose === 'type' || him.pose === 'type';
  const music = scene.mood !== 'focus' && (scene.music || dancing);
  const loops = boiling || lifted || playing || music || mugs.some((cup) => cup.heat > 0);
  const { time, weather } = scene.outside;
  const starry = time === 'night' && weather === 'clear' && scene.mood !== 'focus';
  const star = starry && !scene.calm ? starAt(clock) : undefined;

  let holdMs = Infinity;
  let loop = 0;
  if (!scene.calm) {
    if (loops) loop = clock.count(LOOP_MS) % 4;
    for (const person of [scene.her, scene.him]) {
      const start = startOf(person);
      const step = stepNow(person);
      if (person.plan.done || person.plan.at === undefined) continue;
      const end =
        start === undefined
          ? person.plan.at + PATIENCE
          : start + secondsOf(step, person.plan.occasion.share);
      clock.until(end * 1000);
    }
    const { plan } = scene.cat;
    if (!plan.done && plan.at !== undefined) {
      clock.until((plan.at + secondsOf(stepNow(scene.cat), plan.occasion.share)) * 1000);
    }
    if (scene.nextChange > scene.now) clock.until(scene.nextChange * 1000);
    const moving =
      [scene.her, scene.him, scene.cat].some((a) => a.motion !== 'still') || cat.pose === 'jump';
    holdMs = moving ? MOVING_MS : clock.holdMs;
  }

  return {
    her,
    him,
    ...(pair ? { pair } : {}),
    ...(sofa ? { sofa } : {}),
    cat,
    cups: mugs,
    catFood: scene.catFood,
    ...(table ? { table } : {}),
    kettle: { boiling, lifted },
    dancing,
    music,
    playing,
    screen: playing ? 'game' : scene.mood === 'focus' ? 'cat' : 'off',
    lit: lamps(scene),
    ...(together ? { together } : {}),
    loop,
    ...(star === undefined ? {} : { star }),
    holdMs,
  };
}
