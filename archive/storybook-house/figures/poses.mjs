// More pictures of the two and the cat: break, idle, and the small life (blink, page, sip, steam, breath).
// Everything is plain data: rows of characters plus the offset [dx, dy] from the corner of the pair.
// The corner of the pair is (x - 20, seatY - 21); the pair is 40 px wide and 32 px high, the feet end in row 31.
import { CAT, HER, HIM, SPRITES, drawCat, figure } from './figures.mjs';

const CORNER = { x: -20, y: -21 };
const HIS = [18, 0], HERS = [0, 3]; // where the two reading sprites stand in the pair

/** Blanket, sleeves, hands and mugs of the break. */
export const COSY = {
  o: '#22101c',
  L: '#dba24c', M: '#c0852f', m: '#8f5a26', W: '#ead9b0', w: '#b59a78', T: '#3f7f74', t: '#2b5955', // wool: mustard (light, plain, fold), cream, teal
  Y: HER.Y, y: HER.y, v: HER.v, s: HER.s, S: HER.S,                                     // her sleeves and hands
  R: HIM.R, K: HIM.K, k: HIM.k, p: HIM.s, P: HIM.S,                                     // his sleeves and forearms
  D: '#4f9f94', d: '#2f6c68', B: '#b8503c', b: '#7e3030', f: '#4a1e18',                 // teal mug (hers), brick-red mug (his), tea
  glow: '',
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
const COSY_TOP = 18;
const REST_COSY = [
  '...................................oo...',
  '..................................oLMo..',
  '.....oo..........................oLLLMo.',
  '....oLMo.........................oMLMMo.',
  '...oLLMMo.......................oMMMMMMo',
  '..oLLMMmMm.........mm...........mmMMMMmo',
  '.oWWWMMmMMmmmmmmmmmTTmmmmmmmmmmmMmMWWWwo',
  '.oTTTWwWWWWWWWWTTTTtTTTTTWWWWWWWWWwTTTto',
  'oTTTTTtTTTTTTTTTTTTwwTTTTTTTTTTTTTtTTTtw',
  'oWWWWtTTTTTtTTTWWWWMmWWWWTTTtTTTTTTwWWwm',
  '.oMMMWWWWWWwWWWMMMMmmMMMMWWWwWWWWWWMMmmo',
  '..WMMMMMwoWmMMMMwoWowoWMMMMMwoWMMMMMMmW.',
  '...owoWo...owoWo.......owoWo...owoWowo..',
];

const HIS_REST = [...SPRITES.HIM_SITS.slice(0, 22), '.orkkkkkkkKkkkkkkkkko.', '..orkkkkkkkkkkkkkkko..', '..orkkkkkkkkkkkkkkko..', ...Array(4).fill('.'.repeat(22)), ...SPRITES.HIM_SITS.slice(29)];
const HER_MUG = ['....oooo....', '..ooDffdoo..', '.oysDDDdsyo.', '.oysDDDdSvo.', '.oosSDDdSoo.', '....oooooo..'];
const HER_MUG_UP = ['....oooo....', '..osDDDdso..', '.oysDDDdsyo.', '.oyyDDDdyvo.', '.oyyooooyvo.', '.oyyo..oyvo.', '..ooo..ooo..'];
const HIS_MUG = ['....oooo....', '..ooBffboo..', '.oppBBBbppo.', '.oppBBBbpPo.', '.ooPpBBbPoo.', '....oooo....'];
const HIS_MUG_UP = ['....oooo....', '..opBBBbpo..', '.oppBBBbppo.', '.oppBBBbpPo.', '.oppooooPPo.', '.oppo..oPPo.', '.oppo..oPPo.', '..oPo..oPo..', '..ooo..ooo..'];

/* ---------- idle: she has a mug and looks over to him, he reads ---------- */
const HER_LOOKS = ['..oHssshhsssshhsdo..', '..oHssswesssswesdo..', '..oHssseesssseesdo..', '..oHbbsgessssgebdo..', '..oHhbbsssmmsbbhdo..'];
const HER_IDLE = [
  ...SPRITES.HER_SITS.slice(0, 7), ...HER_LOOKS, ...SPRITES.HER_SITS.slice(12, 17),
  'oYyyhYyyttttyyvdyyvo',
  'oYyyyYyyttttyyvyyyvo',
  '.oYyyyyyttttyyyyyvo.',
  '..oyyyyyttttyyyyvo..',
  '..oovvyyttttyyvvoo..',
  '..oJjyyvyyyyvyyjno..',
  ...SPRITES.HER_SITS.slice(23),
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

const HER_IDLE_MUG = ['...oooo...', '.ooDffdoo.', '.ysDDDdSy.', 'yysDDDdSyv', 'ooSsDDdSoo', '...oooo...'];
const HER_IDLE_MUG_UP = ['...oooo...', '.osDDDdso.', 'oysDDDdSyo', 'oyyDDDdyvo', 'oyyooooyvo', 'oyyo..oyvo', 'ooo....ooo'];

/* ---------- small life ---------- */
export const PAGE = { o: '#4a2a2c', i: HER.i, k: HER.k, glow: '' };
/** Two in-between pictures of a page. [dx, dy] counts from the left pixel of the spine, in the row of the page edges. */
export const PAGE_TURN = [
  { rows: ['...oo.', '..oiio', '.oiiko', 'oiik..'], at: [0, -3] },
  { rows: ['.oo...', 'oiio..', 'oikio.', '.oiko.', '..iik.'], at: [-3, -4] },
];
const SPINE = { her: [9, 21], him: [28, 22] };
/** Closed eyes: a small soft curve. */
export const BLINK = {
  her: { read: { rows: ['.ss....ss.', 'ess....sse', '.ee....ee.'], at: [5, 11] }, idle: { rows: ['.ss....ss.', 'ess....sse', '.ee....ee.'], at: [6, 11] }, rest: { rows: ['.ss.......', 'ess....ss.', '.ee....sse', '.......ee.'], at: [9, 14] } },
  him: { rows: ['.ss....ss.', 'ess....sse', '.ee....ee.'], at: [24, 11] },
};

/** Layers, back to front: { rows, colours, at: [dx, dy] }. */
export function layersOf(pose, { blinkHer = false, blinkHim = false, turnHer = 0, turnHim = 0, sipHer = false, sipHim = false, breath = false } = {}) {
  const out = [], add = (rows, colours, at) => out.push({ rows, colours, at }), page = (step, [x, y]) => { if (step) { const { rows, at } = PAGE_TURN[step - 1]; add(rows, PAGE, [x + at[0], y + at[1]]); } };
  if (pose === 'rest') {
    add(HIS_REST, HIM, HIS); add(SPRITES.HER_SITS.map((r, i) => (i < 26 ? '.'.repeat(20) : r)), HER, HERS); add(HER_LEANS, HER, [4, 6]);
  } else { add(pose === 'idle' ? HER_IDLE : SPRITES.HER_SITS, HER, HERS); if (pose === 'idle' && sipHer) add(HER_IDLE_SIP, HER, [0, 14]); add(SPRITES.HIM_SITS, HIM, HIS); }
  if (pose === 'idle') add(sipHer ? HER_IDLE_MUG_UP : HER_IDLE_MUG, COSY, sipHer ? [6, 14] : [5, 20]);
  if (blinkHer) add(BLINK.her[pose].rows, HER, BLINK.her[pose].at);
  if (blinkHim) add(BLINK.him.rows, HIM, BLINK.him.at);
  if (pose === 'rest') { add(REST_COSY, COSY, [0, COSY_TOP]); if (breath) add(REST_COSY.slice(0, 6), COSY, [0, COSY_TOP - 1]); add(sipHer ? HER_MUG_UP : HER_MUG, COSY, sipHer ? [8, 17] : [8, 20]); add(sipHim ? HIS_MUG_UP : HIS_MUG, COSY, sipHim ? [23, 14] : [23, 19]); }
  if (pose === 'read') page(turnHer, SPINE.her);
  if (pose !== 'rest') page(turnHim, SPINE.him);
  return out;
}

/* ---------- steam ---------- */
const STEAM = { a: '#cfc0d8', b: '#94849f', glow: 'ab' };
/** Three quiet pictures, 4 px wide and 6 px high. */
export const STEAM_ROWS = [
  ['.b..', '..b.', '..a.', '.a..', '.a..', '..a.'],
  ['..b.', '.b..', '.a..', '..a.', '..a.', '.a..'],
  ['....', '.b..', '..b.', '..a.', '.a..', '.a..'],
];
/** x: middle of the mug, y: row of its rim. step: 0, 1 or 2. */
export function drawSteam(p, x, y, step = 0) { figure(p, STEAM_ROWS[step % 3], STEAM, Math.round(x) - 2, y - 7); }
/** A held mug only gets a short wisp, 3 px high: a tall one would cross the face and look like tears. */
export const WISP_ROWS = [['.b..', '..a.', '.a..'], ['..b.', '.a..', '..a.'], ['....', '.b..', '.a..']];
/** Left upper corner of the wisp, from the corner of the pair. In the break her chin rests on the mug, so there is no room for hers. */
export const WISP_AT = { rest: { him: [27, 16] }, idle: { her: [8, 17] } };
export function drawPoseSteam(p, x, seatY, pose, who, step = 0) { const at = WISP_AT[pose]?.[who]; if (at) figure(p, WISP_ROWS[step % 3], STEAM, x + CORNER.x + at[0], seatY + CORNER.y + at[1]); }

/* ---------- the cat ---------- */
const CAT_AWAKE = { ...CAT, a: '#b9883e' }; // quiet amber eyes
/** Rows 1 to 4 of the sleeping cat with the back one pixel higher. */
export const CAT_BREATH = ['.ogpo...opGo.oooooo.....', '.oggoooooGGoocccGGGoo...', 'ogggccccGGGGCcccGGGGGo..', 'oggccccccGGcCcccGGGGGco.'];
export const CAT_SITS = [
  '..oo.....oo.............',
  '.ogpo...opGo............',
  '.oggoooooGGo............',
  'ogggccccGGGo............',
  'oggccccccGGo............',
  'occkkcckkcco............',
  'occkkcckkcco............',
  'occakccakcco............',
  'obbccppccbbo............',
  '.oCccccccCoo............',
  '.occccccccGGo...........',
  '.occccccccGGGo..........',
  '.ocCccccCccGGGo.........',
  '.occcccccccGGGGo........',
  '.occcccccccGGGGo........',
  '.ocCcocCcccccGGo........',
  '.occcoccccCCcccGo.......',
  '..oooooooooooooo........',
];
export const CAT_BLINK = ['cccccc', 'cccccc', 'kkcckk'];
export const CAT_TAIL = [
  { rows: ['....oo.', '...occo', '...oGGo', '..oGGo.', 'ooGGo..', 'GGGo...', 'ooo....'], at: [14, 11] },
  { rows: ['.oo....', 'occo...', 'oGGo...', '.oGGo..', '.oGGo..', 'GGGo...', 'ooo....'], at: [15, 11] },
];
/** pose: 'sleep' | 'sit'. x, y as in drawCat. breath, blink: on or off. tail: 0 or 1. */
export function drawCatPose(p, x, y, pose = 'sleep', { breath = false, blink = false, tail = 0 } = {}) {
  if (pose === 'sleep') { drawCat(p, x, y); if (breath) p.sprite(CAT_BREATH, CAT, x - 12, y - 11); return; }
  const top = y - CAT_SITS.length, t = CAT_TAIL[tail];
  p.sprite(t.rows, CAT, x - 12 + t.at[0], top + t.at[1]);
  p.sprite(CAT_SITS, CAT_AWAKE, x - 12, top);
  if (blink) p.sprite(CAT_BLINK, CAT, x - 9, top + 5);
}

/** pose: 'read' | 'rest' | 'idle'. x and seatY as in drawCouple. turnHer, turnHim: 0, 1 or 2. */
export function drawPose(p, x, seatY, pose = 'read', options = {}) {
  for (const { rows, colours, at } of layersOf(pose, options)) figure(p, rows, colours, x + CORNER.x + at[0], seatY + CORNER.y + at[1]);
}
