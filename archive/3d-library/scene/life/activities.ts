/**
 * What the three can do, as data. A new activity only needs an entry here: who takes part,
 * where, at which parts of the day, whether it belongs to work or to a break, and what they hold.
 */
import type { SpotName } from './places';

export type ActorId = 'personA' | 'personB' | 'cat';
export const ACTORS: readonly ActorId[] = ['personA', 'personB', 'cat'];

export type DayPart = 'morning' | 'midday' | 'afternoon' | 'evening' | 'night';

export function dayPart(hour: number): DayPart {
  if (hour < 5 || hour >= 22) return 'night';
  if (hour < 11) return 'morning';
  if (hour < 14) return 'midday';
  return hour < 18 ? 'afternoon' : 'evening';
}

export type Pose =
  | 'stand'
  | 'walk'
  | 'sit'
  | 'kneel'
  | 'reach'
  | 'stretch'
  | 'crouch'
  | 'loaf'
  | 'sleep'
  | 'groom'
  | 'pounce';

/** What the hands are holding or doing. */
export type Prop =
  | 'none'
  | 'closedBook'
  | 'book'
  | 'aloud'
  | 'show'
  | 'paper'
  | 'cup'
  | 'give'
  | 'take'
  | 'pot'
  | 'kettle'
  | 'pen'
  | 'snack'
  | 'duster'
  | 'turn'
  | 'talk'
  | 'listen'
  | 'lean'
  | 'hug'
  | 'dance'
  | 'board'
  | 'doze'
  | 'stroke'
  | 'toy';

export interface Step {
  at: SpotName;
  pose: Pose;
  prop?: Prop;
  /** How long it takes. The last step has none: it lasts until something else starts. */
  seconds?: number;
  /** Wait here until the partner has reached the same point. */
  meet?: boolean;
  /** Held in the hands on the way there. */
  carry?: Prop;
  /** A blanket over the knees. */
  cover?: boolean;
  /** Steam rises from the counter. */
  brew?: boolean;
  /** Leaves the kettle on. */
  boil?: boolean;
}

export interface Role {
  who: 'person' | 'cat';
  steps: readonly Step[];
  /** Only for someone who is already there: the partner who does not get up. */
  seated?: boolean;
}

export interface Activity {
  name: string;
  /** Activities of one kind are not repeated soon after each other. */
  kind: string;
  rest: boolean;
  /** Parts of the day; any when left out. */
  parts?: readonly DayPart[];
  weight: number;
  /** At least this long before something else starts. */
  lasts?: number;
  roles: readonly Role[];
}

const step = (at: SpotName, pose: Pose, prop: Prop = 'none', more: Partial<Step> = {}): Step => ({
  at,
  pose,
  prop,
  ...more,
});
const person = (...steps: Step[]): Role => ({ who: 'person', steps });
const cat = (...steps: Step[]): Role => ({ who: 'cat', steps });

type More = Partial<Pick<Activity, 'parts' | 'weight' | 'lasts' | 'kind'>>;
const make = (rest: boolean, name: string, roles: Role[], more: More = {}): Activity => ({
  name,
  kind: name,
  rest,
  weight: 1,
  roles,
  ...more,
});
const quiet = (name: string, roles: Role[], more?: More) => make(false, name, roles, more);
const together = (name: string, roles: Role[], more?: More) => make(true, name, roles, more);

const CHAIRS = [
  { colour: 'green', seat: 'greenChair', lap: 'greenLap', beside: 'besideGreen' },
  { colour: 'blue', seat: 'blueChair', lap: 'blueLap', beside: 'besideBlue' },
] as const;
type Chair = (typeof CHAIRS)[number];
const eachChair = (build: (chair: Chair) => Activity) => CHAIRS.map(build);

const MORNING: DayPart[] = ['morning'];
const DAYLIGHT: DayPart[] = ['morning', 'midday', 'afternoon'];
const LATE: DayPart[] = ['evening', 'night'];

const brewing = step('brew', 'stand', 'pot', { seconds: 5, brew: true });

/** Calm things done apart, while the person at the screen works. Shared ones are brief and rare. */
const QUIET: Activity[] = [
  ...eachChair((c) =>
    quiet(`read-${c.colour}`, [person(step(c.seat, 'sit', 'book'))], { kind: 'read', weight: 3 }),
  ),
  ...eachChair((c) =>
    quiet(
      `fetch-book-${c.colour}`,
      [
        person(
          step(c.colour === 'green' ? 'ladder' : 'shelfRight', 'reach', 'closedBook', {
            seconds: 4,
          }),
          step(c.seat, 'sit', 'book', { carry: 'closedBook' }),
        ),
      ],
      { kind: 'fetch-book' },
    ),
  ),
  ...eachChair((c) =>
    quiet(`coffee-${c.colour}`, [person(brewing, step(c.seat, 'sit', 'cup', { carry: 'cup' }))], {
      kind: 'coffee',
      parts: DAYLIGHT,
      weight: c.colour === 'green' ? 1.5 : 1,
    }),
  ),
  ...eachChair((c) =>
    quiet(
      `bring-coffee-${c.colour}`,
      [
        person(
          brewing,
          step(c.beside, 'stand', 'give', { carry: 'cup', seconds: 4, meet: true }),
          step(c.colour === 'green' ? 'blueChair' : 'greenChair', 'sit', 'book'),
        ),
        {
          who: 'person',
          seated: true,
          steps: [
            step(c.seat, 'sit', 'take', { seconds: 4, meet: true }),
            step(c.seat, 'sit', 'cup'),
          ],
        },
      ],
      { kind: 'bring-coffee', parts: DAYLIGHT, weight: 0.8 },
    ),
  ),
  ...eachChair((c) =>
    quiet(
      `show-page-${c.colour}`,
      [
        person(
          step(c.beside, 'stand', 'show', { carry: 'closedBook', seconds: 6, meet: true }),
          step(c.colour === 'green' ? 'blueChair' : 'greenChair', 'sit', 'book'),
        ),
        {
          who: 'person',
          seated: true,
          steps: [
            step(c.seat, 'sit', 'listen', { seconds: 6, meet: true }),
            step(c.seat, 'sit', 'book'),
          ],
        },
      ],
      { kind: 'show-page', weight: 0.6 },
    ),
  ),
  ...eachChair((c) =>
    quiet(`newspaper-${c.colour}`, [person(step(c.seat, 'sit', 'paper'))], {
      kind: 'newspaper',
      parts: MORNING,
    }),
  ),
  ...eachChair((c) =>
    quiet(`doze-${c.colour}`, [person(step(c.seat, 'sit', 'doze', { cover: true }))], {
      kind: 'doze',
      parts: ['night'],
    }),
  ),
  ...eachChair((c) =>
    quiet(
      `cocoa-${c.colour}`,
      [person(brewing, step(c.seat, 'sit', 'cup', { carry: 'cup', cover: true }))],
      {
        kind: 'cocoa',
        parts: ['night'],
      },
    ),
  ),
  ...eachChair((c) =>
    quiet(
      `lap-cat-${c.colour}`,
      [
        { who: 'person', seated: true, steps: [step(c.seat, 'sit', 'book')] },
        cat(step(c.lap, 'sleep')),
      ],
      { kind: 'lap-cat', weight: 2 },
    ),
  ),
  quiet('write', [person(step('cushion', 'kneel', 'pen'))], { parts: DAYLIGHT, weight: 1.5 }),
  quiet('letter', [person(step('cushion', 'kneel', 'paper'))], { parts: MORNING }),
  quiet('snack', [person(step('cushion', 'kneel', 'snack'))], { parts: ['midday'], weight: 2 }),
  quiet('shelve-books', [person(step('shelfLeft', 'reach', 'closedBook'))], {
    parts: ['midday', 'afternoon'],
  }),
  quiet('dust', [person(step('shelfRight', 'stand', 'duster'))], { parts: ['afternoon'] }),
  quiet('ladder', [person(step('ladder', 'reach', 'closedBook'))], {
    parts: ['morning', 'afternoon'],
  }),
  quiet('browse', [person(step('shelfRight', 'stand', 'book'))]),
  quiet('globe', [person(step('globe', 'stand', 'turn'))], { parts: ['afternoon', 'evening'] }),
  quiet('morning-stretch', [person(step('windowLeft', 'stretch'))], {
    parts: MORNING,
    weight: 1.5,
  }),
  quiet('star-gaze', [person(step('windowRight', 'stand', 'cup', { carry: 'cup' }))], {
    parts: LATE,
  }),
  quiet('cat-sleeps-rug', [cat(step('rugRight', 'sleep'))], { weight: 2 }),
  quiet('cat-sleeps-sofa', [cat(step('sofaMiddle', 'sleep'))], { weight: 2 }),
  quiet('cat-sleeps-hearth', [cat(step('hearth', 'sleep'))], { weight: 2, parts: LATE }),
  quiet('cat-on-book', [cat(step('onBook', 'loaf'))], { parts: DAYLIGHT }),
  quiet('cat-asks', [cat(step('besideGreen', 'loaf'))]),
  quiet('cat-follows', [cat(step('shelfCat', 'loaf'))]),
  quiet('cat-grooms', [cat(step('rugLeft', 'groom'))], { weight: 2 }),
  quiet('cat-washes-by-lamp', [cat(step('byLamp', 'groom'))]),
  quiet('cat-sits-left-of-fire', [cat(step('leftOfFire', 'loaf'))]),
  quiet('cat-sits-right-of-fire', [cat(step('rightOfFire', 'loaf'))]),
  quiet('cat-goes-out-left', [cat(step('outLeft', 'stand'))], { kind: 'cat-out', weight: 0.15 }),
  quiet('cat-goes-out-right', [cat(step('outRight', 'stand'))], { kind: 'cat-out', weight: 0.15 }),
];

const sofa = (side: 'Left' | 'Right', prop: Prop, more: Partial<Step> = {}) =>
  person(step(`sofa${side}`, 'sit', prop, { meet: true, ...more }));
const between = (pose: Pose = 'loaf') => cat(step('sofaMiddle', pose));
const standing = (side: 'Left' | 'Right', pose: Pose, prop: Prop = 'none') =>
  person(step(`meet${side}`, pose, prop, { meet: true }));

/** Break time: the two do things with each other. */
const TOGETHER: Activity[] = [
  together('coffee-together', [sofa('Left', 'cup'), sofa('Right', 'cup'), between()], {
    parts: DAYLIGHT,
    weight: 3,
  }),
  together('tea-by-the-fire', [sofa('Left', 'cup'), sofa('Right', 'cup'), between()], {
    parts: ['afternoon', 'evening'],
    weight: 3,
  }),
  together(
    'cocoa-blanket',
    [sofa('Left', 'cup', { cover: true }), sofa('Right', 'cup', { cover: true }), between('sleep')],
    { parts: ['night'], weight: 3 },
  ),
  together(
    'coffee-handover',
    [
      person(
        brewing,
        step('meetLeft', 'stand', 'give', { carry: 'cup', seconds: 5, meet: true }),
        step('sofaLeft', 'sit', 'cup', { carry: 'cup' }),
      ),
      person(
        step('meetRight', 'stand', 'take', { seconds: 5, meet: true }),
        step('sofaRight', 'sit', 'cup', { carry: 'cup' }),
      ),
    ],
    { parts: DAYLIGHT, weight: 4, lasts: 30 },
  ),
  together('talk', [sofa('Left', 'talk'), sofa('Right', 'listen'), between()], { weight: 3 }),
  together('read-aloud', [sofa('Left', 'aloud'), sofa('Right', 'lean'), between('sleep')], {
    parts: LATE,
    weight: 3,
  }),
  together('share-a-page', [sofa('Left', 'show'), sofa('Right', 'listen'), between()], {
    weight: 2,
  }),
  together('lean-together', [sofa('Left', 'lean'), sofa('Right', 'lean'), between('sleep')], {
    weight: 2,
  }),
  together(
    'doze-and-read',
    [
      sofa('Left', 'book', { cover: true }),
      sofa('Right', 'doze', { cover: true }),
      between('sleep'),
    ],
    { parts: ['night'], weight: 3 },
  ),
  together(
    'cat-on-lap',
    [sofa('Left', 'stroke'), sofa('Right', 'talk'), cat(step('sofaLapLeft', 'sleep'))],
    { weight: 3 },
  ),
  together('pet-the-cat', [sofa('Left', 'stroke'), sofa('Right', 'stroke'), between()], {
    weight: 2,
  }),
  together(
    'board-game',
    [
      person(step('cushion', 'kneel', 'board', { meet: true })),
      person(step('cushionRight', 'kneel', 'board', { meet: true })),
    ],
    { parts: ['evening', 'midday'], weight: 3, lasts: 60 },
  ),
  together(
    'slow-dance',
    [standing('Left', 'stand', 'dance'), standing('Right', 'stand', 'dance')],
    { parts: LATE, weight: 3, lasts: 40 },
  ),
  together('hug', [standing('Left', 'stand', 'hug'), standing('Right', 'stand', 'hug')], {
    lasts: 15,
  }),
  together(
    'stretch-together',
    [standing('Left', 'stretch'), standing('Right', 'stretch'), cat(step('sofaMiddle', 'pounce'))],
    { weight: 1.5 },
  ),
  together(
    'window-together',
    [
      person(step('windowLeft', 'stand', 'none', { meet: true })),
      person(step('windowRight', 'stand', 'none', { meet: true })),
      cat(step('hearth', 'loaf')),
    ],
    { weight: 1.5 },
  ),
  together(
    'play-with-the-cat',
    [
      sofa('Left', 'cup'),
      person(step('cushionRight', 'kneel', 'toy', { meet: true })),
      cat(step('playCat', 'pounce')),
    ],
    { weight: 2 },
  ),
  together('cat-curls-up', [cat(step('rugRight', 'sleep'))]),
  together('cat-watches', [cat(step('rugLeft', 'loaf'))]),
  together('cat-washes', [cat(step('rightOfFire', 'groom'))]),
];

export const CATALOGUE: readonly Activity[] = [...QUIET, ...TOGETHER];

/** Said by one of them in the last minute of focus. */
export const PUT_KETTLE_ON = quiet('kettle', [
  person(
    step('kettle', 'crouch', 'kettle', { carry: 'kettle', seconds: 3, boil: true }),
    step('kettle', 'stand'),
  ),
]);

export const named = (name: string): Activity => CATALOGUE.find((a) => a.name === name) as Activity;
