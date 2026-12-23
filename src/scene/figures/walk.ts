/** The two on their way through the house: standing, walking and climbing, with a mug or a book. */

import type { Facing, Hold, Who } from '../life/picture';
import type { Picture } from '../pixels/picture';
import { BLINKS, HEADS, type Part } from './parts';
import { ARMS, BODIES, type Swing } from './parts-body';
import { HELD } from './parts-held';
import { CLIMB, LEGS, WALK_LEGS } from './parts-legs';
import { figure, HER, HIM, type FigureColours } from './people';
import { COSY } from './poses';

export interface PersonLook {
  pose?: 'stand' | 'walk' | 'climb';
  facing?: Facing;
  step?: number;
  /** Other things than these two are not drawn yet. */
  hold?: Hold;
  blink?: boolean;
}

type Held = 'mug' | 'book' | undefined;

const PALETTES: Record<Who, FigureColours> = { her: HER, him: HIM };
const cosy = (...keys: string[]) =>
  Object.fromEntries(keys.map((key) => [key, COSY.palette[key] as number]));
/** The same mugs as on the sofa: hers teal, his brick red. */
const MUGS: Record<Who, FigureColours> = {
  her: { glow: HER.glow, palette: { ...HER.palette, ...cosy('D', 'd', 'f') } },
  him: { glow: HIM.glow, palette: { ...HIM.palette, ...cosy('B', 'b', 'f') } },
};
/** Rows of the canvas above feetY, and its width. */
const TOP = 38;
const WIDTH = 20;

const reverse = (row: string) => [...row].reverse().join('');
const mirror = ({ at, rows }: Part): Part => ({
  at: [WIDTH - at[0] - (rows[0]?.length ?? 0), at[1]],
  rows: rows.map(reverse),
});

/* Facing left is the mirrored picture with the light still coming from the upper left. */
const DARKER: Record<string, string> = { H: 'd', t: 'd', Y: 'v', r: 'k' };
const LIGHTER: Record<string, string> = { d: 'H', v: 'Y', T: 't' };
const relight = (row: string) =>
  row.replace(/[^.o]+/g, (run) => {
    if (run.length < 2) return run;
    const first = run.charAt(0);
    const last = run.charAt(run.length - 1);
    const lit = last === 'r' ? 'r' : (LIGHTER[first] ?? first);
    return lit + run.slice(1, -1) + (DARKER[last] ?? last);
  });
/** `crown`: this many rows of hair on top stay as they are, so the shine does not jump when they turn. */
const toLeft = (part: Part, crown = 0): Part => {
  const turned = mirror(part);
  return {
    at: turned.at,
    rows: turned.rows.map((row, j) => (j < crown ? (part.rows[j] as string) : relight(row))),
  };
};
const CROWN: Record<Who, number> = { her: 4, him: 8 };

/** A part, how many rows it is raised, and whether it is the arms with what they hold. */
type Layer = readonly [Part, number?, boolean?];

/** From the side, from back to front. */
function sideways(who: Who, look: Required<PersonLook>, held: Held): Layer[] {
  const walking = look.pose === 'walk';
  const step = look.step % 4;
  const up = walking && step % 2 ? -1 : 0;
  const swing = (walking ? ([-1, 0, 1, 0][step] ?? 0) : 0) as Swing;
  const left = look.facing === 'left';
  const turn = left ? (part: Part) => toLeft(part) : (part: Part) => part;
  const flip = left ? mirror : (part: Part) => part;
  const legs = (walking ? WALK_LEGS[who][step] : LEGS[who].right) as Part;
  const near = held ? HELD[who][`${held}Side`] : ARMS[who].near[swing];
  const head = left ? toLeft(HEADS[who].right, CROWN[who]) : HEADS[who].right;
  const layers: Layer[] = [];
  if (!held && swing) layers.push([flip(ARMS[who].far[-swing as Swing]), up]);
  layers.push([flip(legs)], [turn(BODIES[who].right), up], [turn(near), up, true], [head, up]);
  if (look.blink) layers.push([flip(BLINKS.right), up]);
  return layers;
}

/** From back to front. */
function layersOf(who: Who, look: Required<PersonLook>): Layer[] {
  const { pose, facing, step, blink } = look;
  if (pose === 'climb') {
    const { high, low, legs } = CLIMB[who];
    const turn = step % 2 ? mirror : (part: Part) => part;
    return [[turn(legs)], [BODIES[who].back], [turn(high)], [turn(low)], [HEADS[who].back]];
  }
  const held = look.hold === 'mug' || look.hold === 'book' ? look.hold : undefined;
  if (facing === 'left' || facing === 'right') return sideways(who, look, held);
  const { frontLeft, frontRight, backLeft, backRight } = ARMS[who];
  let arms: Layer[] = [[frontLeft], [frontRight]];
  if (facing === 'back') {
    if (held) arms = [[backLeft], [backRight]];
  } else if (held) arms = [[HELD[who][`${held}Front`], 0, true]];
  const layers: Layer[] = [[LEGS[who][facing]], [BODIES[who][facing]], ...arms];
  layers.push([HEADS[who][facing]]);
  if (blink && facing === 'front') layers.push([BLINKS.front]);
  return layers;
}

/** x: middle of the body. feetY: the line under the feet. */
export function drawPerson(
  p: Picture,
  who: Who,
  x: number,
  feetY: number,
  { pose = 'stand', facing = 'front', step = 0, hold = 'nothing', blink = false }: PersonLook = {},
): void {
  const look = { pose, facing, step, hold, blink };
  for (const [part, up = 0, holds = false] of layersOf(who, look)) {
    const colours = holds && hold === 'mug' ? MUGS[who] : PALETTES[who];
    figure(p, part.rows, colours, x - 10 + part.at[0], feetY - TOP + part.at[1] + up);
  }
}
