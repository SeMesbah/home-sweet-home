// What the two do in the rooms: drawPerson from the contract with every pose. Standing, walking and climbing come from people-move.mjs.
import { SPRITES, figure } from './figures.mjs';
import { ARMS, BLINKS, BODIES, HEADS, HELD, LEGS } from './people-parts.mjs';
import { CROWN, MUGS, PALETTES, drawPerson as drawMoving, mirror, toLeft } from './people-move.mjs';
import { ARM, BOWL, FROM_SHELF, REST_CUSHION, CAN, CRANK, CROSSED, CUSHION, DROPS, FLOOR_LEGS, FRONT, KNEEL, LOOK, MUG, POUR, SEATED, SKIN, THINGS, TYPE, part } from './doing-parts.mjs';
import { CARRIED, FINGERS, GIVEN } from './held-parts.mjs';
import { HALF, RISE, SWING, WALK8 } from './people-walk.mjs';
import { GIVE } from './together-parts.mjs';

const TOP = 38;
/* A layer: { part, dx, dy, as }. as: 'body' (relit when mirrored), 'head', 'flat' (mirrored only), 'thing' (colours of things), 'mug' (person with mug colours). */
export const layer = (piece, as = 'body', dx = 0, dy = 0) => ({ part: piece, as, dx, dy });
export const cut = ({ at, rows }, from, to) => ({ at: [at[0], at[1] + from], rows: rows.slice(from, to) });
/** Moves the rows of a part sideways, each as `by` says. */
export const slide = ({ at, rows }, by) => {
  const moves = rows.map((_, j) => by(j)), least = Math.min(...moves), most = Math.max(...moves);
  return { at: [at[0] + least, at[1]], rows: rows.map((r, j) => '.'.repeat(moves[j] - least) + r + '.'.repeat(most - moves[j])) };
};
/** Head and upper body from the side, moved together. `rows`: so much of the upper body is seen. */
export const upper = (who, dx, dy, rows = 10) => layer(cut(BODIES[who].right, 0, rows), 'body', dx, dy);
export const face = (who, dx, dy, shut) => [layer(HEADS[who].right, 'head', dx, dy), ...(shut ? [layer(BLINKS.right, 'flat', dx, dy)] : [])];
const legs = (who) => layer(LEGS[who].right, 'flat');
const standing = ({ who, blink }, shut = blink) => [legs(who), upper(who, 0, 0), ...face(who, 0, 0, shut)];
const thing = (piece, dx = 0, dy = 0) => layer(piece, 'thing', dx, dy);

/** From the side, all look right. They get { who, step, hold, blink }. */
export const SIDE = {
  pour: (look) => {
    const { who, step, hold } = look, n = step % 2;
    if (hold !== 'teapot') return [...standing(look), thing(BOWL[n]), layer(ARM[who].up, 'body', n - 1, 1)];
    return [...standing(look), thing(part([29, 17], MUG[who])), thing(POUR.tea[n]), thing(POUR.kettle), layer(POUR[who])];
  },
  type: ({ who, step, blink }) => [
    layer(TYPE[who].far, 'body', 3 - (step % 2), step % 2), upper(who, 1, 3, 7), layer(SEATED[who], 'flat'),
    ...face(who, 1, 3, blink), layer(TYPE[who].near, 'body', 1 + (step % 2), -(step % 2)),
  ],
  telescope: ({ who, step }) => [
    upper(who, 0, 12, 7), layer(FLOOR_LEGS[who], 'flat'), ...face(who, 0, 12, false),
    layer(part([12, 23], ['ss', 'ee', 'ss']), 'flat'), thing(LOOK.ring), layer(LOOK[who], 'body', step % 2, 0),
  ],
  drink: (look) => {
    const { who, step, blink } = look;
    return step % 2 ? [...standing(look, true), layer(ARM[who].sip, 'mug')] : [...standing(look, blink), layer(HELD[who].mugSide, 'mug')];
  },
  wind: (look) => [...standing(look), thing(CRANK[look.step % 2]), look.step % 2 ? layer(GIVE[look.who], 'body', 1, -2) : layer(ARM[look.who].up, 'body', 0, 1)],
  water: (look) => [...standing(look), thing(CAN, 0, look.step % 2), thing(DROPS[look.step % 2]), layer(ARM[look.who].up, 'body', 0, look.step % 2)],
  wave: (look) => [...standing(look), layer(slide(POUR[look.who], (j) => (look.step % 2 && j < 4 ? 1 : 0)), 'body', 1, 2)],
  crouch: ({ who, step, hold, blink }) => {
    const given = GIVEN[hold];
    return [upper(who, 0, 8, 8), layer(KNEEL[who], 'flat'), ...face(who, 0, 8, blink), given && thing(given[step % given.length]), layer(GIVE[who], 'body', 0, 7)].filter(Boolean);
  },
  sitFloor: ({ who, step, hold, blink }) => [
    thing(CUSHION), upper(who, 0, 8, 8), layer(FLOOR_LEGS[who], 'flat', 0, -4), ...face(who, 0, 8, blink),
    hold === 'book' ? layer(cut(HELD[who].bookSide, 0, 8), 'body', 0, 7) : step % 2 ? layer(ARM[who].table) : layer(ARM[who].lap),
  ],
};

const body = (who, facing, dy = 0) => layer(BODIES[who][facing], 'flat', 0, dy);
const head = (who, facing, dy = 0, shut = false) => [layer(HEADS[who][facing], 'flat', 0, dy), ...(shut && facing === 'front' ? [layer(BLINKS.front, 'flat', 0, dy)] : [])];
const under = (who, facing) => layer(LEGS[who][facing], 'flat');
const flat = (piece, dy = 0) => layer(piece, 'flat', 0, dy);
const sleeve = (who, facing, side) => layer(ARMS[who][`${facing === 'back' ? 'back' : 'front'}${side}`], 'flat');

/** What the raised hand takes from the shelf: a book, a record or a mug; nothing for every other hold. */
function inHand(who, hold) {
  const [left, top] = FROM_SHELF[who].at;
  if (hold === 'book') return [thing(FROM_SHELF[who])];
  if (hold === 'record') return [thing({ at: [left - 4, top - 3], rows: CARRIED.record.front.rows })];
  return hold === 'mug' ? [thing({ at: [left, top + 1], rows: MUG[who] })] : [];
}

/** From the front or from behind. They get { who, facing, step, hold, blink }. */
const FACING = {
  // one hand at the shelf, left of the head
  reach: ({ who, hold }) => [under(who, 'back'), body(who, 'back'), ...inHand(who, hold), flat(FRONT[who].reach), flat(ARMS[who].frontRight), ...head(who, 'back')],
  stretch: ({ who, step }) => [under(who, 'front'), body(who, 'front'), body(who, 'front', -(step % 2)), flat(FRONT[who].stretch, -(step % 2)), flat(mirror(FRONT[who].stretch), -(step % 2)), ...head(who, 'front', 0, true)],
  wave: ({ who, facing, step, blink }) => [
    under(who, facing), body(who, facing), flat(ARMS[who].frontLeft), ...head(who, facing, 0, blink), flat(slide(FRONT[who].wave, (j) => (step % 2 ? Math.max(0, 2 - (j >> 2)) : 0))),
  ],
  // front: the forearms on the rail, looking out. back: looking at the sky behind the house
  lean: ({ who, facing, blink }) => facing === 'back'
    ? [under(who, 'back'), body(who, 'back'), sleeve(who, 'back', 'Left'), sleeve(who, 'back', 'Right'), ...head(who, 'back', 1)]
    : [under(who, 'front'), body(who, 'front', 1), ...head(who, 'front', 1, blink), flat(FRONT[who].rail)],
  drink: ({ who, step, blink }) => step % 2
    ? [under(who, 'front'), body(who, 'front'), ...head(who, 'front', 0, true), layer(FRONT[who].sip, 'mug')]
    : [under(who, 'front'), body(who, 'front'), layer(HELD[who].mugFront, 'mug'), ...head(who, 'front', 0, blink)],
  // on a cushion like the one in the attic, which it covers
  sitFloor: ({ who, hold, blink }) => {
    const rows = SPRITES[who === 'her' ? 'HER_SITS' : 'HIM_SITS'], tall = who === 'her' ? 21 : 25, down = who === 'her' ? 8 : 7;
    if (hold === 'book') return [thing(REST_CUSHION), flat(CROSSED[who]), flat(part([who === 'her' ? 0 : -1, 32 - tall], rows.slice(0, tall))), ...(blink ? [flat(BLINKS.front, down)] : [])];
    return [thing(REST_CUSHION), layer(cut(BODIES[who].front, 0, 7), 'flat', 0, down), flat(CROSSED[who]), flat(FRONT[who].knees, down), ...head(who, 'front', down, blink)];
  },
};
/** The near arm from the side with what it holds, raised with the body. */
function handSide(who, hold, up, swing) {
  if (hold === 'mug' || hold === 'book') return [layer(HELD[who][`${hold}Side`], hold === 'mug' ? 'mug' : 'body', 0, up)];
  if (CARRIED[hold]) return [thing(CARRIED[hold].side, 0, up), layer(ARM[who].carry, 'body', 0, up)];
  return [layer(swing % 2 ? HALF[who][swing] : ARMS[who].near[swing / 2], 'body', 0, up)];
}
/** Standing and walking (8 steps) from the side, with everything they can carry. */
function sideways({ who, pose, step, hold, blink }) {
  const n = pose === 'walk' ? step % 8 : 2, walks = pose === 'walk', up = walks ? RISE[n] : 0, swing = walks ? SWING[n] : 0;
  const far = hold === 'nothing' && swing ? [layer(ARMS[who].far[-Math.sign(swing)], 'flat', swing % 2 ? Math.sign(swing) : 0, up)] : [];
  return [...far, walks ? layer(WALK8[who][n], 'flat') : legs(who), upper(who, 0, up), ...handSide(who, hold, up, swing), ...face(who, 0, up, blink)];
}
const carryFront = ({ who, hold, blink }) => {
  const arms = flat(FRONT[who].both), wide = hold === 'log' || hold === 'tray';
  return [under(who, 'front'), body(who, 'front'), ...(wide ? [arms, thing(CARRIED[hold].front), flat(FINGERS[who])] : [thing(CARRIED[hold].front), arms]), ...head(who, 'front', 0, blink)];
};

export function put(p, who, x, feetY, { part: piece, as, dx, dy }, left) {
  const turned = !left ? piece : as === 'head' ? toLeft(piece, CROWN[who]) : as === 'body' || as === 'mug' ? toLeft(piece) : mirror(piece);
  const colours = as === 'thing' ? { ...THINGS, ...SKIN[who] } : as === 'mug' ? MUGS[who] : PALETTES[who];
  figure(p, turned.rows, colours, x - 10 + turned.at[0] + (left ? -dx : dx), feetY - TOP + turned.at[1] + dy);
}

/** Things they face sideways for, whatever way the place looks. */
const NEVER_FRONTAL = ['pour', 'type', 'telescope', 'wind', 'water', 'crouch'];

export function drawPerson(p, who, x, feetY, look = {}) {
  const { pose = 'stand', facing = 'front', step = 0, hold = 'nothing', blink = false } = look;
  const full = { who, pose, facing, step, hold, blink }, side = facing === 'left' || facing === 'right';
  const draw = (layers) => layers.forEach((each) => put(p, who, x, feetY, each, facing === 'left'));
  if (pose === 'reach') return FACING.reach(full).forEach((each) => put(p, who, x, feetY, facing === 'right' ? { ...each, part: mirror(each.part) } : each, false));
  if (pose === 'stretch' || pose === 'lean') return draw(FACING[pose]({ ...full, facing: facing === 'back' ? 'back' : 'front' }));
  if (SIDE[pose] && (side || NEVER_FRONTAL.includes(pose) || (pose === 'drink' && facing === 'back'))) return draw(SIDE[pose](full));
  if (FACING[pose]) return draw(FACING[pose](full));
  if (side && pose !== 'climb') return draw(sideways(full));
  if (CARRIED[hold] && facing === 'front' && pose !== 'climb') return draw(carryFront(full));
  drawMoving(p, who, x, feetY, { ...look, hold: CARRIED[hold] ? 'book' : hold });
}
