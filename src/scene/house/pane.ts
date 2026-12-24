/** Drops on the outside of a window pane. */

import { mix, type Picture } from '../pixels/picture';

/** Each hangs or has run down the glass: [x, y, length] from the given corner. */
export function dropsOnPane(
  p: Picture,
  x: number,
  y: number,
  drops: readonly (readonly [number, number, number])[],
  inside: (x: number, y: number) => boolean,
): void {
  p.glowing(() => {
    for (const [a, b, long] of drops) {
      for (let j = 0; j < long; j++) {
        const under = p.get(x + a, y + b + j);
        if (under < 0 || !inside(x + a, y + b + j)) continue;
        p.px(x + a, y + b + j, mix(under, 0xf4faff, j === long - 1 ? 0.7 : 0.3));
      }
    }
  }, 'pane');
}
