/**
 * How a picture of the moving cat is put together: a stack of layers on a 33 x 28 grid, the middle in
 * column 16, the soles in the last row. A layer is either finished rows that bring their outline, or
 * plain shapes that get one outline around all of them together.
 */

import type { Colour } from '../../pixels/picture';
import { CAT } from '../cat';

export const WIDE = 33;
export const HIGH = 28;

/** The sleeping cat's colours, plus its eyes, the ball of wool and the whiskers against the sky. */
export const CAT_COLOURS: Readonly<Record<string, Colour>> = {
  ...CAT,
  a: 0xb9883e,
  r: 0xc0484e,
  R: 0x8a2c3c,
  w: 0xe08a7c,
  W: 0xa99fc0,
};

type Put = (x: number, y: number, c: string) => void;
export type Shape = (put: Put) => void;
type Layer =
  | { kind: 'rows'; rows: readonly string[]; x: number; y: number }
  | { kind: 'shapes'; shapes: readonly Shape[] };
export type Point = readonly [number, number];

/** Rows at column x, row y. */
export const stamp =
  (rows: readonly string[], x: number, y: number): Shape =>
  (put) =>
    rows.forEach((row, j) =>
      [...row].forEach((c, i) => {
        if (c !== '.') put(x + i, y + j, c);
      }),
    );

/** A leg of `wide` pixels from (x, y) down to row `to`; the paw stands `step` pixels further along. */
export const leg =
  (x: number, y: number, to: number, step = 0, c = 'c', wide = 3): Shape =>
  (put) => {
    for (let j = y; j <= to; j++) {
      const s = Math.round((step * (j - y)) / Math.max(1, to - y));
      for (let i = 0; i < wide; i++) put(x + s + i, j, c);
    }
    put(x + step - 1, to, c);
  };

/** A tail along points, two pixels thick, grey with a light tip. The last point is the tip. */
export const tail =
  (points: readonly Point[]): Shape =>
  (put) => {
    const all: Point[] = [];
    points.slice(1).forEach(([bx, by], n) => {
      const [ax, ay] = points[n] as Point;
      const length = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
      for (let i = 0; i <= length; i++) {
        all.push([
          Math.round(ax + ((bx - ax) * i) / length),
          Math.round(ay + ((by - ay) * i) / length),
        ]);
      }
    });
    all.forEach(([x, y], n) => {
      const c = n > all.length - 4 ? 'c' : 'G';
      const slants = (all[n + 1]?.[0] ?? x) !== x;
      for (let i = 0; i < 2; i++) {
        put(x + i, y, c);
        // fills the corner where the tail goes sideways
        if (slants) put(x + i, y + 1, c);
      }
    });
  };

/** Shapes that share one outline. */
export const outlined = (...shapes: Shape[]): Layer => ({ kind: 'shapes', shapes });

/** Rows that bring their own outline. */
export const done = (rows: readonly string[], x: number, y: number): Layer => ({
  kind: 'rows',
  rows,
  x,
  y,
});

const blank = () => Array.from({ length: HIGH }, () => Array<string>(WIDE).fill('.'));

const putOn =
  (grid: string[][]): Put =>
  (x, y, c) => {
    const row = grid[y];
    if (row && x >= 0 && x < WIDE) row[x] = c;
  };

/** The layers, back to front, as the rows of one sprite. */
export function build(...layers: Layer[]): readonly string[] {
  const grid = blank();
  const put = putOn(grid);
  for (const layer of layers) {
    if (layer.kind === 'rows') {
      stamp(layer.rows, layer.x, layer.y)(put);
      continue;
    }
    const own = blank();
    for (const shape of layer.shapes) shape(putOn(own));
    const full = (x: number, y: number) => (own[y]?.[x] ?? '.') !== '.';
    for (let y = 0; y < HIGH; y++) {
      for (let x = 0; x < WIDE; x++) {
        if (full(x, y)) put(x, y, own[y]?.[x] ?? '.');
        else if (full(x - 1, y) || full(x + 1, y) || full(x, y - 1) || full(x, y + 1)) {
          put(x, y, 'o');
        }
      }
    }
  }
  return grid.map((row) => row.join(''));
}
