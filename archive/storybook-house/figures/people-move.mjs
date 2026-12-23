// The two walking through the house: drawPerson from the contract. Now: stand, walk, climb; nothing, mug, book.
import { HER, HIM, figure } from './figures.mjs';
import { ARMS, BLINKS, BODIES, CLIMB, HEADS, HELD, LEGS, WALK_LEGS } from './people-parts.mjs';
import { COSY } from './poses.mjs';

export const PALETTES = { her: HER, him: HIM };
/** The same mugs as on the sofa: hers teal, his brick red. */
export const MUGS = {
  her: { ...HER, D: COSY.D, d: COSY.d, f: COSY.f },
  him: { ...HIM, B: COSY.B, b: COSY.b, f: COSY.f },
};
const TOP = 38; // rows of the canvas above feetY
const WIDTH = 20;

const reverse = (row) => [...row].reverse().join('');
export const mirror = ({ at, rows }) => ({ at: [WIDTH - at[0] - rows[0].length, at[1]], rows: rows.map(reverse) });

/* Facing left is the mirrored picture with the light still coming from the upper left. */
const DARKER = { H: 'd', t: 'd', Y: 'v', r: 'k' };
const LIGHTER = { d: 'H', v: 'Y', T: 't' };
const relight = (row) =>
  row.replace(/[^.o]+/g, (run) => {
    if (run.length < 2) return run;
    const first = run[0], last = run.at(-1);
    return (last === 'r' ? 'r' : (LIGHTER[first] ?? first)) + run.slice(1, -1) + (DARKER[last] ?? last);
  });
/** `crown`: this many rows of hair on top stay as they are, so the shine does not jump when they turn. */
export const toLeft = (part, crown = 0) => {
  const turned = mirror(part);
  return { at: turned.at, rows: turned.rows.map((row, j) => (j < crown ? part.rows[j] : relight(row))) };
};
export const CROWN = { her: 4, him: 8 };

/** The layers of someone seen from the side, looking right, from back to front: [part, rows raised]. */
function sideways(who, pose, step, hold) {
  const walking = pose === 'walk';
  const up = walking && step % 2 ? -1 : 0;
  const swing = walking ? [-1, 0, 1, 0][step] : 0;
  const far = hold === 'nothing' && swing ? [[ARMS[who].far[-swing], up]] : [];
  const near = hold === 'nothing' ? ARMS[who].near[swing] : HELD[who][`${hold}Side`];
  return { far, legs: walking ? WALK_LEGS[who][step] : LEGS[who].right, up, near };
}

/** From back to front: [part, rows raised, true for the arms with what they hold]. */
function layersOf(who, { pose, facing, step, hold, blink }) {
  if (pose === 'climb') {
    const { high, low, legs } = CLIMB[who];
    const turn = step % 2 ? mirror : (part) => part;
    return [[turn(legs)], [BODIES[who].back], [turn(high)], [turn(low)], [HEADS[who].back]];
  }
  if (facing === 'left' || facing === 'right') {
    const { far, legs, up, near } = sideways(who, pose, step % 4, hold);
    const left = facing === 'left';
    const turn = left ? toLeft : (part) => part;
    return [
      ...far.map(([part, dy]) => [left ? mirror(part) : part, dy]),
      [left ? mirror(legs) : legs],
      [turn(BODIES[who].right), up],
      [turn(near), up, true],
      [left ? toLeft(HEADS[who].right, CROWN[who]) : HEADS[who].right, up],
      ...(blink ? [[left ? mirror(BLINKS.right) : BLINKS.right, up]] : []),
    ];
  }
  const { frontLeft, frontRight, backLeft, backRight } = ARMS[who];
  const arms = hold === 'nothing' ? [[frontLeft], [frontRight]]
    : facing === 'back' ? [[backLeft], [backRight]] : [[HELD[who][`${hold}Front`], 0, true]];
  return [
    [LEGS[who][facing]], [BODIES[who][facing]], ...arms, [HEADS[who][facing]],
    ...(blink && facing === 'front' ? [[BLINKS.front]] : []),
  ];
}

export function drawPerson(p, who, x, feetY, { pose = 'stand', facing = 'front', step = 0, hold = 'nothing', blink = false } = {}) {
  for (const [part, dy = 0, holds = false] of layersOf(who, { pose, facing, step, hold, blink })) {
    const colours = holds && hold === 'mug' ? MUGS[who] : PALETTES[who];
    figure(p, part.rows, colours, x - 10 + part.at[0], feetY - TOP + part.at[1] + dy);
  }
}
