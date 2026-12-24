/** The cat in motion, eating and drinking. Same colours, head and size as asleep. */

import { build, done, leg, outlined, stamp, tail, type Shape } from './build';
import { AWAKE, BEHIND, DOWN } from './heads';

const TRUNK = [
  '...cccGGGGc....',
  '.ccccGGGGGGGc..',
  'ccccccGGGGGGGcc',
  'cccccccGGGGGccc',
  'cccccccccGGcccc',
  'ccccccccccccccC',
  'CcccCCCCCCCcccC',
];

/** How far a paw is from under the body, and whether it is in the air. */
type Paw = readonly [number, number];
/** Per step: near front, far front, near back, far back. */
const GAIT: readonly (readonly [Paw, Paw, Paw, Paw])[] = [
  [
    [-2, 0],
    [1, 0],
    [1, 0],
    [-1, 0],
  ],
  [
    [0, 0],
    [1, 1],
    [0, 1],
    [-1, 0],
  ],
  [
    [2, 0],
    [-3, 0],
    [-2, 0],
    [1, 0],
  ],
  [
    [0, 1],
    [-1, 0],
    [0, 0],
    [1, 1],
  ],
];
/** How the tail tip sways over the four steps. */
const SWAY = [0, 1, 0, -1];

export const walk = GAIT.map(([nf, ff, nb, fb], n) => {
  const up = n % 2;
  const sway = SWAY[n] ?? 0;
  return build(
    outlined(
      tail([
        [26, 18],
        [28, 14],
        [28 + sway, 9],
        [27 + sway * 2, 6],
      ]),
    ),
    outlined(leg(15, 22, 26 - ff[1], ff[0], 'C', 2), leg(22, 22, 26 - fb[1], fb[0], 'C', 2)),
    outlined(
      stamp(TRUNK, 12, 17 - up),
      leg(12, 22, 26 - nf[1], nf[0]),
      leg(23, 22, 26 - nb[1], nb[0]),
    ),
    done(AWAKE, 3, 11 - up),
  );
});

/** How much higher the roof is for every pixel uphill. */
const SLOPE = 0.5;

/**
 * Walking along the edge of the roof, up (to the left) or down: legs and trunk follow the tiles, the
 * head stays upright. The lower paws are in the last row.
 */
const slope = (uphill: boolean) => {
  // the column of the paw that is lowest, and how far everything else is above it
  const low = uphill ? 25 : 11;
  const rise = (x: number) => Math.round((uphill ? x - low : low - x) * SLOPE);
  const along =
    (shape: Shape): Shape =>
    (put) =>
      shape((x, y, c) => put(x, y + rise(x), c));
  const up = (x: number) => rise(x);
  return GAIT.map(([nf, ff, nb, fb], n) => {
    const sway = SWAY[n] ?? 0;
    const legOn = (x: number, [step, high]: Paw, c: string, wide: number) =>
      leg(x, 20 + up(x + step), 26 - high + up(x + step), step, c, wide);
    return build(
      outlined(
        tail(
          uphill
            ? [
                [26, 18],
                [29, 16],
                [30 + sway, 12],
                [28 + sway, 9],
              ]
            : [
                [25, 12],
                [28, 10],
                [29 + sway, 7],
                [28 + sway, 4],
              ],
        ),
      ),
      outlined(legOn(15, ff, 'C', 2), legOn(22, fb, 'C', 2)),
      outlined(along(stamp(TRUNK, 12, 17)), legOn(12, nf, 'c', 3), legOn(23, nb, 'c', 3)),
      done(AWAKE, 3, 12 + up(uphill ? 13 : 12)),
    );
  });
};

export const walkUp = slope(true);
export const walkDown = slope(false);

/** Shoulders low, hind legs straight. */
const BENT = [
  '.......ccGGGGc.',
  '.....cccGGGGGGc',
  '...cccccGGGGGGc',
  '..ccccccGGGGGcc',
  '.cccccccccGGccc',
  'ccccccccccccccc',
  'CcccccccccccccC',
  '.CCcCCCCCCCcccC',
];

/** Head in the bowl, the tail in a calm bow. Draw the bowls AFTER the cat: they hide its chin. */
const atBowl = (head: readonly string[], dip: number, sway: number) =>
  build(
    outlined(
      tail([
        [25, 19],
        [28, 17],
        [30, 14 + sway],
        [29, 11 + sway],
      ]),
    ),
    outlined(leg(15, 23, 26, 0, 'C'), leg(21, 23, 26, 0, 'C')),
    outlined(stamp(BENT, 11, 17), leg(12, 24, 26, 0), leg(23, 23, 26, 0)),
    done(head, 3, 13 + dip),
  );

/** The head at the water, the tongue out or nearly in. */
const lap = (at: 0 | 1) =>
  DOWN.map((row, i) => {
    if (i === 8) return 'obcpp' + row.slice(5);
    return i === 9 && at ? '.occwwcco...' : row;
  });

export const eat = [atBowl(DOWN, 1, 0), atBowl(DOWN, 0, 1)];
export const drink = [atBowl(lap(0), 0, 0), atBowl(lap(1), 0, 0)];

/** From behind, for the ladders. */
const BACK = [
  '..ccccccc..',
  '.ccccccccc.',
  '.ccGGGccccc',
  '.cGGGGGcccc',
  '.cGGGGGccCc',
  '.ccGGGccccC',
  'ccccccccccC',
  'cccccccccCC',
  'ccccccccCCC',
  '.ccccccCCC.',
];
/** A front leg behind head and back: the paw in row `paw`, on the rail or the end of a rung. */
const FRONT_LEGS = [10, 20] as const;
const reach = (x: number, paw: number): Shape =>
  stamp(['.c.', ...Array.from({ length: Math.max(2, 16 - paw) }, () => 'ccc')], x, paw);

/** From behind on a ladder: front paws in these rows, the hind legs in turn, the tail hangs. */
const onLadder = (left: number, right: number, s: number) =>
  build(
    outlined(reach(FRONT_LEGS[0], left)),
    outlined(reach(FRONT_LEGS[1], right)),
    outlined(stamp(BACK, 11, 14), leg(11, 22, 25 - s * 2, -1), leg(19, 22, 23 + s * 2, 1)),
    outlined(tail([[16, 22], [16, 25], s ? [18, 27] : [14, 27]])),
    done(BEHIND, 10, 7),
  );

/** Up or down a ladder: one paw is always further up than the other. */
export const climb = [onLadder(2, 6, 0), onLadder(6, 2, 1)];

/**
 * The end of a ladder: no rung is left over its head. It holds on to the top, and that comes nearer:
 * beside the ears, beside the cheeks, then in front of its chest, where one does not see the paws.
 */
export const climbOver = [onLadder(6, 6, 1), onLadder(10, 10, 0), onLadder(14, 14, 1)];

const COILED = [
  '........cccc...',
  '.....cccGGGGcc.',
  '..cccccGGGGGGcc',
  '.ccccccGGGGGGcc',
  'ccccccccGGGGccc',
  'cccccccccccccCc',
  '.cccCCCCCCcccCC',
];

/** 0: ready to leap, 1: in the air. */
export const jump = [
  build(
    outlined(
      tail([
        [25, 20],
        [28, 20],
        [30, 18],
      ]),
    ),
    outlined(stamp(COILED, 11, 18), leg(10, 24, 26, -2), leg(21, 24, 26, 0), leg(23, 24, 26, 1)),
    done(AWAKE, 3, 14),
  ),
  build(
    outlined(
      tail([
        [25, 17],
        [29, 15],
        [30, 12],
      ]),
    ),
    outlined(
      stamp(TRUNK, 11, 14),
      stamp(['..ccccc', 'cccccc.', 'ccccc..'], 5, 20),
      stamp(['ccc...', '.cccc.', '..cccc', '...ccc'], 24, 18),
    ),
    done(AWAKE, 3, 9),
  ),
];
