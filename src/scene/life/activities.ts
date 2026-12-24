/**
 * What the three can do, as data: who, where, the steps one after the other, at which hours and in
 * which mode. A new activity only needs an entry here.
 */

import { groundRoom, PLACES, WALKS, type Facing, type PlaceName } from '../house/map';
import type { Mood, Outside } from '../mood';
import type { CatPose, Hold, PairPose, PersonPose } from './picture';

export type DayPart = 'morning' | 'midday' | 'afternoon' | 'evening' | 'night';

export function dayPart(hour: number): DayPart {
  if (hour < 5 || hour >= 22) return 'night';
  if (hour < 11) return 'morning';
  if (hour < 14) return 'midday';
  return hour < 18 ? 'afternoon' : 'evening';
}

export interface Step<Pose = PersonPose> {
  /** `sofa` is each one's own seat. */
  at: PlaceName | 'sofa';
  pose: Pose;
  /** Least and most seconds. The last step of a role lasts until something else is due. */
  seconds: readonly [number, number];
  hold?: Hold;
  /** In the hands on the way there. */
  carry?: Hold;
  facing?: Facing;
  /** Wait here for the partner. */
  meet?: boolean;
  /** Drawn as one picture of both, once both are there. */
  pair?: PairPose;
  /** What has happened when the step is over. */
  does?: 'fill' | 'hand' | 'feed' | 'kettle';
  /** Late at night they fall asleep here at once, not only after a while. */
  asleep?: boolean;
}

export interface Activity {
  name: string;
  modes: readonly Mood[];
  /** Any hour when left out. */
  parts?: readonly DayPart[];
  weight: number;
  /** One person, both of them, or the cat. */
  who: 'one' | 'both' | 'cat';
  /** `one` and `cat`: a single role. `both`: her role, then his. */
  roles: readonly (readonly Step<PersonPose>[])[];
  catSteps?: readonly Step<CatPose>[];
  /** `both`: the two may swap roles. */
  swap?: boolean;
  /** Only while music plays. */
  needsMusic?: boolean;
  /** Looks at the stars or the moon: only at dusk or at night, under a clear sky. */
  stars?: boolean;
  /** At a window: they like it more while it rains or snows. */
  window?: boolean;
  /** Never while the sounds for a late night play, because it is too lively, or only then. */
  lateNight?: 'never' | 'only';
  /** Activities of one theme count as the same when looking for something new. */
  theme?: string;
}

type More = Partial<Omit<Step, 'at' | 'pose' | 'seconds'>>;
const stepOf = <Pose>(
  at: PlaceName | 'sofa',
  pose: Pose,
  seconds: number | readonly [number, number],
  more: More = {},
): Step<Pose> => ({
  at,
  pose,
  seconds: typeof seconds === 'number' ? [seconds, seconds] : seconds,
  ...more,
});
const step = (
  at: PlaceName | 'sofa',
  pose: PersonPose,
  seconds: number | readonly [number, number],
  more: More = {},
): Step => stepOf(at, pose, seconds, more);

const read = (seconds: readonly [number, number] = [60, 120], more: More = {}) =>
  step('sofa', 'sofaRead', seconds, more);
const drink = (seconds: readonly [number, number] = [50, 110], more: More = {}) =>
  step('sofa', 'sofaDrink', seconds, more);
const pourTea = step('teaPlace', 'pour', [6, 9], { hold: 'teapot', does: 'fill' });

type Extra = Partial<
  Pick<
    Activity,
    | 'parts'
    | 'weight'
    | 'swap'
    | 'catSteps'
    | 'needsMusic'
    | 'theme'
    | 'stars'
    | 'window'
    | 'lateNight'
  >
>;
const one = (name: string, modes: readonly Mood[], steps: Step[], extra: Extra = {}): Activity => ({
  name,
  modes,
  who: 'one',
  roles: [steps],
  weight: 1,
  ...extra,
});
const both = (name: string, her: Step[], him: Step[], extra: Extra = {}): Activity => ({
  name,
  modes: ['rest', 'idle'],
  who: 'both',
  roles: [her, him],
  weight: 1,
  ...extra,
});

const FOCUS: readonly Mood[] = ['focus'];
const IDLE: readonly Mood[] = ['idle'];
const LATE: readonly DayPart[] = ['evening', 'night'];
const DAYLIGHT: readonly DayPart[] = ['morning', 'midday', 'afternoon'];

/** While someone works: small, one at a time, and back to the book. */
const QUIET: Activity[] = [
  one('fetch-book', FOCUS, [step('books', 'crouch', [4, 6]), read(undefined, { carry: 'book' })], {
    weight: 3,
  }),
  one('log-on-the-fire', FOCUS, [
    step('fire', 'crouch', [4, 6], { carry: 'log', hold: 'log' }),
    read(),
  ]),
  one('warm-the-hands', FOCUS, [step('fire', 'crouch', [8, 14]), read()]),
  one('wave-at-the-moon', FOCUS, [step('window', 'wave', [3, 4]), read()], {
    weight: 0.5,
    stars: true,
  }),
  one('look-outside', FOCUS, [step('window', 'stand', [8, 14]), read()], {
    weight: 1.5,
    window: true,
  }),
  one('stretch', FOCUS, [step('byWindow', 'stretch', [4, 6]), read()], { weight: 1.5 }),
  one('fetch-tea', FOCUS, [pourTea, read(undefined, { carry: 'mug' })], { weight: 0.6 }),
];

/** Each for themselves, while nothing runs. */
const ALONE: Activity[] = [
  one('read', IDLE, [read([60, 150])], { weight: 3 }),
  one('tea', IDLE, [pourTea, drink(undefined, { carry: 'mug' })], { weight: 2 }),
  one(
    'put-on-a-record',
    IDLE,
    [
      step('recordShelf', 'reach', 5, { hold: 'record' }),
      step('gramophone', 'wind', [6, 9], { carry: 'record' }),
      step('danceFloor', 'stand', [20, 40]),
    ],
    { weight: 1.5, lateNight: 'never' },
  ),
  one('old-computer', IDLE, [step('deskChair', 'type', [40, 90])], {
    weight: 2,
    lateNight: 'never',
  }),
  one('telescope', IDLE, [step('telescope', 'telescope', [30, 60])], { weight: 2 }),
  one(
    'water-the-flowers',
    IDLE,
    [
      step('flowers', 'water', [10, 16], { carry: 'wateringCan', hold: 'wateringCan' }),
      step('rail', 'lean', [20, 45]),
    ],
    { weight: 1.5 },
  ),
  one(
    'coffee-at-the-window',
    IDLE,
    [pourTea, step('window', 'drink', [20, 35], { carry: 'mug', hold: 'mug' }), read()],
    { parts: DAYLIGHT, weight: 1.5, window: true, lateNight: 'never' },
  ),
  one('feed-the-cat-alone', IDLE, [
    step('feeding', 'crouch', [5, 7], { carry: 'catFood', hold: 'catFood', does: 'feed' }),
    read(),
  ]),
  one('on-the-balcony', IDLE, [step('railRight', 'lean', [30, 60])]),
  one('cushion-in-the-attic', IDLE, [
    step('atticShelf', 'reach', 5, { hold: 'book' }),
    step('atticCushion', 'sitFloor', [40, 80], { carry: 'book', hold: 'book' }),
  ]),
  one(
    'morning-stretch',
    IDLE,
    [step('byWindow', 'stretch', 6), step('window', 'stand', [15, 30])],
    {
      parts: ['morning'],
      weight: 2,
      lateNight: 'never',
    },
  ),
  one('tend-the-fire', IDLE, [
    step('fire', 'crouch', [6, 10], { carry: 'log', hold: 'log' }),
    read(),
  ]),
  one('browse-books', IDLE, [
    step('atticBooks', 'reach', [8, 14], { hold: 'book' }),
    read(undefined, { carry: 'book' }),
  ]),
];

/** One plays the old game, the other does something of their own meanwhile. Never two at the desk. */
export const OLD_GAME = 'old-game';
const plays = step('deskChair', 'type', [60, 110]);
const game = (name: string, meanwhile: Step[], extra: Extra = {}) =>
  both(`${OLD_GAME}-and-${name}`, [plays], meanwhile, {
    theme: OLD_GAME,
    weight: 0.5,
    swap: true,
    lateNight: 'never',
    ...extra,
  });
const besideTheReader = (at: PlaceName): Extra => ({
  swap: false,
  catSteps: [stepOf<CatPose>(at, 'sit', [6, 10]), stepOf<CatPose>(at, 'sleep', [50, 90])],
});
const GAMES: Activity[] = [
  game('his-book', [read([70, 120])], besideTheReader('catBesideHim')),
  {
    ...game('her-book', [read([70, 120])], besideTheReader('catBesideHer')),
    roles: [[read([70, 120])], [plays]],
  },
  game('flowers', [
    step('flowers', 'water', [12, 18], { carry: 'wateringCan', hold: 'wateringCan' }),
    step('rail', 'lean', [40, 70]),
  ]),
  game('soup', [step('counter', 'pour', [25, 40]), step('teaPlace', 'stand', [15, 25]), read()]),
  game('stars', [step('telescope', 'telescope', [30, 50]), step('roundWindow', 'stand', [30, 50])]),
  game('sky', [step('railRight', 'lean', [50, 90])]),
];

/**
 * One looks through the telescope, the other is busy elsewhere and never waits for a turn. Then
 * both look at the sky from the round window.
 */
export const TELESCOPE = 'telescope';
const together = step('roundWindow', 'stand', [30, 50], { pair: 'stargaze' });
const stars = (name: string, meanwhile: Step[]) =>
  both(
    `${TELESCOPE}-and-${name}`,
    [step('telescope', 'telescope', [30, 45]), together],
    [...meanwhile, together],
    { weight: 0.75, swap: true, theme: 'stars' },
  );
const STARS: Activity[] = [
  stars('a-book', [step('atticCushion', 'sitFloor', [30, 45], { carry: 'book', hold: 'book' })]),
  stars('flowers', [
    step('flowers', 'water', [12, 18], { carry: 'wateringCan', hold: 'wateringCan' }),
  ]),
  stars('soup', [step('counter', 'pour', [15, 25])]),
  stars('the-fire', [step('fire', 'crouch', [6, 10], { carry: 'log', hold: 'log' })]),
];

/** Late at night: straight under the blanket, both asleep. */
export const DOZE = 'doze-together';
const doze = step('sofa', 'sofaDrink', [110, 180], { asleep: true });

/** Together. The last step of each is where they stay for a while. */
const TOGETHER: Activity[] = [
  both(DOZE, [doze], [doze], { weight: 4, lateNight: 'only' }),
  // she pours: coming from the kitchen she reaches her side of the two without walking past him
  both(
    'tea-for-you',
    [
      pourTea,
      step('besideSofa', 'stand', 3, { carry: 'mug', pair: 'handOver', does: 'hand' }),
      read(),
    ],
    [
      read([12, 12]),
      step('besideSofa', 'stand', 3, { pair: 'handOver' }),
      drink(undefined, { carry: 'mug' }),
    ],
    { weight: 3 },
  ),
  both(
    'coffee-together',
    [
      step('teaPlace', 'pour', [7, 9], { hold: 'teapot', does: 'fill', meet: true }),
      drink(undefined, { carry: 'mug' }),
    ],
    [
      step('mugs', 'reach', [7, 9], { hold: 'mug', does: 'fill', meet: true }),
      drink(undefined, { carry: 'mug' }),
    ],
    { parts: DAYLIGHT, weight: 3, lateNight: 'never' },
  ),
  both(
    'cocoa-under-the-blanket',
    [
      step('teaPlace', 'pour', [7, 9], { hold: 'teapot', does: 'fill', meet: true }),
      drink([70, 130], { carry: 'mug' }),
    ],
    [
      step('mugs', 'reach', [7, 9], { hold: 'mug', does: 'fill', meet: true }),
      drink([70, 130], { carry: 'mug' }),
    ],
    { parts: LATE, weight: 3, swap: true },
  ),
  both(
    'bake-biscuits',
    [step('oven', 'crouch', [14, 20], { meet: true }), drink(undefined)],
    [step('counter', 'pour', [14, 20], { meet: true }), drink(undefined, { carry: 'tray' })],
    { weight: 2, swap: true, lateNight: 'never' },
  ),
  both(
    'feed-the-cat',
    [
      step('feeding', 'crouch', [6, 8], { carry: 'catFood', hold: 'catFood', does: 'feed' }),
      step('feeding', 'stand', 20, { facing: 'right' }),
    ],
    [step('teaPlace', 'pour', [8, 10], { hold: 'teapot' }), step('teaPlace', 'stand', 20)],
    { weight: 1, swap: true },
  ),
  both(
    'slow-dance',
    [step('danceFloor', 'stand', [45, 80], { pair: 'dance' })],
    [
      step('gramophone', 'wind', [5, 7], { carry: 'record' }),
      step('danceFloor', 'stand', [45, 80], { pair: 'dance' }),
    ],
    { weight: 3, lateNight: 'never' },
  ),
  ...GAMES,
  ...STARS,
  both(
    'stars-from-the-balcony',
    [step('railMiddle', 'lean', [45, 80], { pair: 'stargaze' })],
    [step('railMiddle', 'lean', [45, 80], { pair: 'stargaze' })],
    { weight: 2, theme: 'stars', stars: true },
  ),
  both(
    'flowers-and-air',
    [
      step('flowers', 'water', [14, 20], { carry: 'wateringCan', hold: 'wateringCan' }),
      step('rail', 'lean', [30, 60], { meet: true }),
    ],
    [
      step('railMiddle', 'lean', [30, 60], { meet: true }),
      step('railMiddle', 'wave', 4),
      step('railMiddle', 'lean', [20, 30]),
    ],
    { weight: 2, swap: true, lateNight: 'never' },
  ),
  both(
    'board-game',
    [step('cushionLeft', 'sitFloor', [60, 110], { meet: true })],
    [step('cushionRight', 'sitFloor', [60, 110], { meet: true })],
    { weight: 2, swap: true, lateNight: 'never' },
  ),
  both(
    'read-aloud',
    [read([80, 130], { meet: true })],
    [step('books', 'crouch', 5), read([80, 130], { carry: 'book', meet: true })],
    { parts: LATE, weight: 2, lateNight: 'never' },
  ),
  both(
    'a-hug',
    [step('byWindow', 'stand', [7, 10], { pair: 'hug' }), read()],
    [step('byWindow', 'stand', [7, 10], { pair: 'hug' }), read()],
    { weight: 1.5 },
  ),
  both(
    'play-with-the-cat',
    [step('cushionLeft', 'sitFloor', [45, 70], { meet: true })],
    [step('cushionRight', 'crouch', [45, 70], { meet: true })],
    {
      weight: 1.5,
      swap: true,
      lateNight: 'never',
      catSteps: [stepOf<CatPose>('catBetween', 'play', [40, 60])],
    },
  ),
];

const cat = (name: string, steps: Step<CatPose>[], weight = 1, extra: Extra = {}): Activity => ({
  name,
  modes: ['focus', 'rest', 'idle'],
  who: 'cat',
  roles: [],
  catSteps: steps,
  weight,
  ...extra,
});
const doing = (at: PlaceName, pose: CatPose, seconds: readonly [number, number]) =>
  stepOf(at, pose, seconds);

const CAT: Activity[] = [
  cat('cat-on-the-table', [doing('catOnTable', 'sleep', [90, 200])], 3),
  cat(
    'cat-by-the-fire',
    [doing('catByFire', 'stretch', [4, 6]), doing('catByFire', 'sleep', [80, 180])],
    2,
  ),
  cat(
    'cat-on-the-sofa',
    [doing('catOnSofa', 'wash', [8, 14]), doing('catOnSofa', 'sleep', [60, 150])],
    2,
  ),
  cat('cat-washes', [doing('catRug', 'wash', [12, 24]), doing('catRug', 'sit', [20, 50])], 1.5),
  cat('cat-plays', [doing('rugLeft', 'play', [10, 20]), doing('rugLeft', 'sit', [20, 40])], 1, {
    lateNight: 'never',
  }),
  cat('cat-at-the-window', [doing('catWindow', 'gaze', [30, 70])], 1, { window: true }),
  cat('cat-on-the-keyboard', [
    doing('catKeyboard', 'sit', [8, 15]),
    doing('catKeyboard', 'sleep', [40, 90]),
  ]),
  cat('cat-on-the-records', [doing('catRecords', 'sit', [30, 70])], 3, { needsMusic: true }),
  cat(
    'cat-in-the-music-room',
    [doing('catMusic', 'stretch', [4, 6]), doing('catMusic', 'sit', [20, 45])],
    0.7,
  ),
  cat(
    'cat-in-the-study',
    [doing('catStudy', 'wash', [10, 20]), doing('catStudy', 'sit', [20, 45])],
    0.7,
  ),
  cat(
    'cat-eats',
    [
      doing('catBowls', 'eat', [12, 18]),
      doing('catWater', 'drink', [5, 8]),
      doing('catKitchen', 'wash', [10, 20]),
    ],
    2,
  ),
  cat(
    'cat-goes-outside',
    [doing('catBridge', 'sit', [4, 6]), doing('catBridge', 'gaze', [35, 75])],
    1.5,
  ),
  cat(
    'cat-on-the-roof',
    [doing('catRoof', 'sit', [5, 8]), doing('catRoof', 'gaze', [35, 75])],
    1.5,
  ),
  cat(
    'cat-on-the-balcony',
    [doing('catRail', 'sit', [5, 8]), doing('catRail', 'gaze', [35, 75])],
    1.5,
  ),
  cat(
    'cat-in-the-attic',
    [doing('catAttic', 'gaze', [20, 40]), doing('catCushion', 'sleep', [40, 90])],
    1,
  ),
];

export const ACTIVITIES: readonly Activity[] = [...QUIET, ...ALONE, ...TOGETHER, ...CAT];

export const named = (name: string): Activity => {
  const found = ACTIVITIES.find((a) => a.name === name);
  if (!found) throw new Error(`no activity ${name}`);
  return found;
};

const outsideHall = (at: PlaceName | 'sofa') => {
  if (at === 'sofa') return false;
  const { floor, x } = PLACES[at];
  return floor !== 'ground' || groundRoom(x) !== 'hall';
};

/** Out on the balcony, the bridge or the roof. */
export const inTheOpen = (at: PlaceName | 'sofa'): boolean => {
  if (at === 'sofa') return false;
  const { floor, x } = PLACES[at];
  return floor === 'balcony' || floor === 'roof' || (floor === 'kitchen' && x < WALKS.kitchen.x0);
};

const goesOut = ({ roles, catSteps = [] }: Activity): boolean =>
  [...roles.flat(), ...catSteps].some((s) => inTheOpen(s.at));

/** Whether the time of day, the weather and the sounds for a late night allow it. */
export const allows = (
  { time, weather }: Outside,
  activity: Activity,
  lateNight = false,
): boolean => {
  if (activity.lateNight === (lateNight ? 'never' : 'only')) return false;
  if (weather !== 'clear' && goesOut(activity)) return false;
  return !activity.stars || (weather === 'clear' && (time === 'sunset' || time === 'night'));
};

/** A trip leaves the hall. It follows from the places, so it cannot be forgotten. */
export const isTrip = ({ roles, catSteps = [] }: Activity): boolean =>
  [...roles.flat(), ...catSteps].some((s) => outsideHall(s.at));
