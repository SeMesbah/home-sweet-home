/**
 * A person as a stack of parts, and how one part is put on the picture: in which colours, and how
 * it is mirrored for someone who looks left.
 */

import type { Facing, Hold, PersonPose, Who } from '../life/picture';
import type { Picture } from '../pixels/picture';
import type { Part } from './parts';
import { THINGS } from './parts-things';
import { figure, HER, HIM, type FigureColours } from './people';
import { COSY } from './poses';

export interface PersonLook {
  /** Alone on the sofa one is drawn by drawOnSofa. */
  pose?: Exclude<PersonPose, 'sofaRead' | 'sofaDrink'>;
  facing?: Facing;
  step?: number;
  hold?: Hold;
  blink?: boolean;
}

export type Look = Required<PersonLook> & { who: Who };

/**
 * How a part takes its colours and turns. `body` keeps the light from the upper left when mirrored,
 * `head` does so below the shine of the hair, `flat` is only mirrored. `thing`: colours of things.
 * `mug`: the person's colours with those of the mug.
 */
export type As = 'body' | 'head' | 'flat' | 'thing' | 'mug';

export interface Layer {
  part: Part;
  as: As;
  dx: number;
  dy: number;
}

export const layer = (part: Part, as: As = 'body', dx = 0, dy = 0): Layer => ({ part, as, dx, dy });

const PALETTES: Record<Who, FigureColours> = { her: HER, him: HIM };
const cosy = (...keys: string[]) =>
  Object.fromEntries(keys.map((key) => [key, COSY.palette[key] as number]));
/** The same mugs as on the sofa: hers teal, his brick red. */
const MUGS: Record<Who, FigureColours> = {
  her: { glow: HER.glow, palette: { ...HER.palette, ...cosy('D', 'd', 'f') } },
  him: { glow: HIM.glow, palette: { ...HIM.palette, ...cosy('B', 'b', 'f') } },
};
/** Things, with the skin of the hand that holds them. */
const withSkin = ({ palette }: FigureColours): FigureColours => ({
  glow: THINGS.glow,
  palette: { ...THINGS.palette, s: palette['s'] as number, S: palette['S'] as number },
});
const HELD_THINGS: Record<Who, FigureColours> = { her: withSkin(HER), him: withSkin(HIM) };

/** Rows of the canvas above feetY, and its width. */
const TOP = 38;
const WIDTH = 20;

const reverse = (row: string) => [...row].reverse().join('');
export const mirror = ({ at, rows }: Part): Part => ({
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

/** x: middle of the body. feetY: the line under the feet. left: the layer is turned to the left. */
export function put(
  p: Picture,
  who: Who,
  x: number,
  feetY: number,
  { part, as, dx, dy }: Layer,
  left = false,
): void {
  let turned = part;
  if (left && as === 'head') turned = toLeft(part, CROWN[who]);
  else if (left && (as === 'body' || as === 'mug')) turned = toLeft(part);
  else if (left) turned = mirror(part);
  const colours = as === 'thing' ? HELD_THINGS[who] : as === 'mug' ? MUGS[who] : PALETTES[who];
  const atX = x - 10 + turned.at[0] + (left ? -dx : dx);
  figure(p, turned.rows, colours, atX, feetY - TOP + turned.at[1] + dy);
}
