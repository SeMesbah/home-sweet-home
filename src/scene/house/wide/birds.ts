import type { Colour, Picture } from '../../pixels/picture';

/** A bird far away: two wings. */
export function bird(p: Picture, x: number, y: number, c: Colour): void {
  for (const [a, b] of [
    [-3, -1],
    [-2, -2],
    [-1, -1],
    [0, 0],
    [1, -1],
    [2, -2],
    [3, -1],
  ] as const) {
    p.px(x + a, y + b, c);
  }
}
