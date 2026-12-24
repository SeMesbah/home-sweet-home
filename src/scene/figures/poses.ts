/**
 * The pictures of the two in a break and when nothing runs, and their small life: blink, page, sip,
 * breath. Each layer is rows of characters and its offset from the corner of the pair,
 * which is (x - 20, seatY - 21). The pair is 40 px wide and 32 px high, the feet end in row 31.
 */

import type { Colour, Picture } from '../pixels/picture';
import { figure, HER, HER_SITS, HIM, HIM_SITS, type FigureColours } from './people';
import type { PoseFrame, Pose } from '../life/rhythms';

const CORNER = { x: -20, y: -21 };
type At = readonly [number, number];
/** Where the two reading sprites stand in the pair. */
const HIS: At = [18, 0];
const HERS: At = [0, 3];

const shared = (from: FigureColours, keys: string): Record<string, Colour> =>
  Object.fromEntries([...keys].map((key) => [key, from.palette[key] as Colour]));

/** Blanket, sleeves, hands and mugs of the break. */
export const COSY: FigureColours = {
  glow: '',
  palette: {
    o: 0x22101c,
    // wool: mustard (light, plain, fold), cream, teal
    L: 0xdba24c,
    M: 0xc0852f,
    m: 0x8f5a26,
    W: 0xead9b0,
    w: 0xb59a78,
    T: 0x3f7f74,
    t: 0x2b5955,
    // her sleeves and hands
    ...shared(HER, 'YyvsS'),
    // his sleeves and forearms
    ...shared(HIM, 'RKk'),
    p: HIM.palette.s as Colour,
    P: HIM.palette.S as Colour,
    // teal mug (hers), brick-red mug (his), tea
    D: 0x4f9f94,
    d: 0x2f6c68,
    B: 0xb8503c,
    b: 0x7e3030,
    f: 0x4a1e18,
  },
};

/* ---------- break: under one blanket, her head against his cheek ---------- */
const HER_LEANS = [
  '........oooooo.........',
  '......ooHHHHhhoo.......',
  '.....oHHIIIHhhhhoo.....',
  '....oHHIIHhhhhhhhdo....',
  '...oHIHhhhhhhhhhhdo....',
  '...oHHhhddsdddhhhdo....',
  '...oHssssssssddhhdo....',
  '...oHsshhssssssssdo....',
  '...oHsswesssshhssdo....',
  '...oHsseesssswessdo....',
  '..oHbsgesssseessdo.....',
  '..oHhbbsSssSgesbdo.....',
  '..oHhhdssmmssbbhdo.....',
  '..oHhdooSsssSdhhdo.....',
  '..oHhdyvtssSoodhdo.....',
  '.ooHhyyvttstyyhhdo.....',
  'oYYhhYyyttttyyyhdoo....',
  'oYyyhYyyttttyyvhdyvo...',
];
const COSY_TOP = 19;
/** It lies on the seat and over the knees. Shins and shoes stay in sight, so that both clearly sit. */
const REST_COSY = [
  '..................................oLMo..',
  '....oLMo.........................oMLMMo.',
  '..oLLMMmMm.........mm...........mmMMMMmo',
  '.oWWWMMmMMmmmmmmmmmTTmmmmmmmmmmmMmMWWWwo',
  'oTTTTWwWWWWWWWWTTTTtTTTTTWWWWWWWWWwTTTto',
  'oWWWWtTTTTTtTTTWWWWMmWWWWTTTtTTTTTTwWWwm',
  '.oMMMWWWWWWwWWWMMMMmmMMMMWWWwWWWWWWMMmmo',
  '..owoWowoWoWowoWowoWowoWowoWowoWowoWowo.',
];
/** The upper rows, which rise with a breath. */
const COSY_FOLDS = 3;
export const HIS_REST = [
  ...HIM_SITS.slice(0, 22),
  '.orkkkkkkkKkkkkkkkkko.',
  '..orkkkkkkkkkkkkkkko..',
  '..orkkkkkkkkkkkkkkko..',
  '.'.repeat(22),
  ...HIM_SITS.slice(26),
];
const HER_MUG = [
  '....oooo....',
  '..ooDffdoo..',
  '.oysDDDdsyo.',
  '.oysDDDdSvo.',
  '.oosSDDdSoo.',
  '....oooooo..',
];
const HER_MUG_UP = [
  '....oooo....',
  '..osDDDdso..',
  '.oysDDDdsyo.',
  '.oyyDDDdyvo.',
  '.oyyooooyvo.',
  '.oyyo..oyvo.',
  '..ooo..ooo..',
];
export const HIS_MUG = [
  '....oooo....',
  '..ooBffboo..',
  '.oppBBBbppo.',
  '.oppBBBbpPo.',
  '.ooPpBBbPoo.',
  '....oooo....',
];
export const HIS_MUG_UP = [
  '....oooo....',
  '..opBBBbpo..',
  '.oppBBBbppo.',
  '.oppBBBbpPo.',
  '.oppooooPPo.',
  '.oKko..okko.',
  '.oKko..okko.',
  '..oko..oko..',
  '..ooo..ooo..',
];

/* ---------- idle: she has a mug and looks over to him, he reads ---------- */
const HER_IDLE = [
  ...HER_SITS.slice(0, 7),
  '..oHssshhsssshhsdo..',
  '..oHssswesssswesdo..',
  '..oHssseesssseesdo..',
  '..oHbbsgessssgebdo..',
  '..oHhbbsssmmsbbhdo..',
  ...HER_SITS.slice(12, 17),
  'oYyyhYyyttttyyvdyyvo',
  'oYyyyYyyttttyyvyyyvo',
  '.oYyyyyyttttyyyyyvo.',
  '..oyyyyyttttyyyyvo..',
  '..oovvyyttttyyvvoo..',
  '..oJjyyvyyyyvyyjno..',
  ...HER_SITS.slice(23),
];
const HER_IDLE_SIP = [
  '..oHhbbsssmmsbbhdo..',
  '..oHhhdSssssSdhhdo..',
  '..oHhdyoSssSoyyhdo..',
  '..oHhYyytsstyyyvdo..',
  '.ooHhYyyttttyyyvhoo.',
  'oYYhhYyyttttyyvhdyvo',
  'oYyyhYyyttttyyvdyyvo',
  'oYyyyYyttttttyvvyyvo',
  '.oYyyYyttttttyvyyvo.',
  '..oovYyyttttyyvvoo..',
  '..oJovyyyyyyyyvojo..',
  '..oJJjnnnoonnnjjno..',
];
const HER_IDLE_MUG = [
  '...oooo...',
  '.ooDffdoo.',
  '.ysDDDdSy.',
  'yysDDDdSyv',
  'ooSsDDdSoo',
  '...oooo...',
];
const HER_IDLE_MUG_UP = [
  '...oooo...',
  '.osDDDdso.',
  'oysDDDdSyo',
  'oyyDDDdyvo',
  'oyyooooyvo',
  'oyyo..oyvo',
  'ooo....ooo',
];

/* ---------- small life ---------- */
const PAGE: FigureColours = { glow: '', palette: { o: 0x4a2a2c, ...shared(HER, 'ik') } };
/** Two in-between pictures of a page. `at` counts from the left pixel of the spine, in the row of the page edges. */
const PAGE_TURN: readonly { rows: string[]; at: At }[] = [
  { rows: ['...oo.', '..oiio', '.oiiko', 'oiik..'], at: [0, -3] },
  { rows: ['.oo...', 'oiio..', 'oikio.', '.oiko.', '..iik.'], at: [-3, -4] },
];
const SPINE = { her: [9, 21], him: [28, 22] } as const;
/** Closed eyes: a small soft curve. */
const EYES_SHUT = ['.ss....ss.', 'ess....sse', '.ee....ee.'];
const BLINK_HER: Record<Pose, { rows: string[]; at: At }> = {
  read: { rows: EYES_SHUT, at: [5, 11] },
  idle: { rows: EYES_SHUT, at: [6, 11] },
  rest: { rows: ['.ss.......', 'ess....ss.', '.ee....sse', '.......ee.'], at: [9, 14] },
};
const BLINK_HIM: At = [24, 11];

export interface PoseLayer {
  rows: readonly string[];
  colours: FigureColours;
  at: At;
}

/** The layers of a pose, back to front. */
export function layersOf(pose: Pose, frame: Partial<PoseFrame>): PoseLayer[] {
  const { blinkHer, blinkHim, turnHer = 0, turnHim = 0, sipHer, sipHim, breath } = frame;
  const { asleepHer, asleepHim } = frame;
  const out: PoseLayer[] = [];
  const add = (rows: readonly string[], colours: FigureColours, at: At) =>
    out.push({ rows, colours, at });
  const page = (step: number, [x, y]: At) => {
    const turning = PAGE_TURN[step - 1];
    if (turning) add(turning.rows, PAGE, [x + turning.at[0], y + turning.at[1]]);
  };

  if (pose === 'rest') {
    add(HIS_REST, HIM, HIS);
    add(
      HER_SITS.map((row, i) => (i < 22 ? '.'.repeat(20) : row)),
      HER,
      HERS,
    );
    add(HER_LEANS, HER, [4, 6]);
  } else {
    add(pose === 'idle' ? HER_IDLE : HER_SITS, HER, HERS);
    if (pose === 'idle' && sipHer) add(HER_IDLE_SIP, HER, [0, 14]);
    add(HIM_SITS, HIM, HIS);
  }
  if (pose === 'idle') {
    add(sipHer ? HER_IDLE_MUG_UP : HER_IDLE_MUG, COSY, sipHer ? [6, 14] : [5, 20]);
  }
  if (blinkHer) add(BLINK_HER[pose].rows, HER, BLINK_HER[pose].at);
  if (blinkHim) add(EYES_SHUT, HIM, BLINK_HIM);
  if (pose === 'rest') {
    add(REST_COSY, COSY, [0, COSY_TOP]);
    if (breath) add(REST_COSY.slice(0, COSY_FOLDS), COSY, [0, COSY_TOP - 1]);
    // asleep, the hands are under the blanket
    if (!asleepHer) add(sipHer ? HER_MUG_UP : HER_MUG, COSY, sipHer ? [8, 17] : [8, 20]);
    if (!asleepHim) add(sipHim ? HIS_MUG_UP : HIS_MUG, COSY, sipHim ? [23, 14] : [23, 19]);
  }
  if (pose === 'read') page(turnHer, SPINE.her);
  if (pose !== 'rest') page(turnHim, SPINE.him);
  return out;
}

/** x and seatY as in drawCouple. */
export function drawPose(
  p: Picture,
  x: number,
  seatY: number,
  pose: Pose,
  frame: Partial<PoseFrame> = {},
): void {
  for (const { rows, colours, at } of layersOf(pose, frame)) {
    figure(p, rows, colours, x + CORNER.x + at[0], seatY + CORNER.y + at[1]);
  }
}
