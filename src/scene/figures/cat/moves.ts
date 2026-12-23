/** The cat in motion, eating and drinking. Same colours, head and size as asleep on the books. */

import { build, done, leg, outlined, stamp, tail } from './build';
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
const ARM = ['.cc...', 'cccc..', 'cccc..', '.cccc.', '.ccccc', '..cccc', '...ccc'];
const OTHER_ARM = ARM.map((row) => [...row].reverse().join(''));

/** Up or down a ladder: the paws alternate, the tail hangs. */
export const climb = [0, 1].map((s) =>
  build(
    outlined(stamp(ARM, 7, 9 + s * 3), stamp(OTHER_ARM, 20, 12 - s * 3)),
    outlined(stamp(BACK, 11, 14), leg(11, 22, 25 - s * 2, -1), leg(19, 22, 23 + s * 2, 1)),
    outlined(tail([[16, 22], [16, 25], s ? [18, 27] : [14, 27]])),
    done(BEHIND, 10, 6),
  ),
);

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
