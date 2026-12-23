// The cat in motion. Same colours, head and size as asleep on the books. drawCat(p, x, feetY, { pose, facing, step }).
import { build, CAT, done, EDGE, HIGH, leg, outlined, stamp, tail, WIDE } from './cat-build.mjs';
import { gaze, moonlit } from './cat-gaze.mjs';
import { AWAKE, BEHIND, DOWN } from './cat-heads.mjs';

import { play, sit, sleep, stretch, wash } from './cat-rests.mjs';

const TRUNK = ['...cccGGGGc....', '.ccccGGGGGGGc..', 'ccccccGGGGGGGcc', 'cccccccGGGGGccc', 'cccccccccGGcccc', 'ccccccccccccccC', 'CcccCCCCCCCcccC'];
/** near front, far front, near back, far back: how far the paw is from under the body, and whether it is in the air. */
const GAIT = [[[-2, 0], [1, 0], [1, 0], [-1, 0]], [[0, 0], [1, 1], [0, 1], [-1, 0]], [[2, 0], [-3, 0], [-2, 0], [1, 0]], [[0, 1], [-1, 0], [0, 0], [1, 1]]];
const walk = GAIT.map(([nf, ff, nb, fb], n) => { const up = n % 2, sway = [0, 1, 0, -1][n]; return build(
  outlined(tail([[26, 18], [28, 14], [28 + sway, 9], [27 + sway * 2, 6]])),
  outlined(leg(15, 22, 26 - ff[1], ff[0], 'C', 2), leg(22, 22, 26 - fb[1], fb[0], 'C', 2)),
  outlined(stamp(TRUNK, 12, 17 - up), leg(12, 22, 26 - nf[1], nf[0]), leg(23, 22, 26 - nb[1], nb[0])),
  done(AWAKE, 3, 11 - up)); });

/** Head in the bowl: shoulders low, hind legs straight, the tail lies in a calm bow. Draw the bowls AFTER the cat, they hide its chin. */
const BENT = ['.......ccGGGGc.', '.....cccGGGGGGc', '...cccccGGGGGGc', '..ccccccGGGGGcc', '.cccccccccGGccc', 'ccccccccccccccc', 'CcccccccccccccC', '.CCcCCCCCCCcccC'];
const atBowl = (head, dip, sway) => build(
  outlined(tail([[25, 19], [28, 17], [30, 14 + sway], [29, 11 + sway]])), outlined(leg(15, 23, 26, 0, 'C'), leg(21, 23, 26, 0, 'C')),
  outlined(stamp(BENT, 11, 17), leg(12, 24, 26, 0), leg(23, 23, 26, 0)), done(head, 3, 13 + dip));
const lap = (at) => DOWN.map((row, i) => (i === 8 ? 'obcpp' + row.slice(5) : i === 9 ? (at ? '.occwwcco...' : row) : row));
const eat = [atBowl(DOWN, 1, 0), atBowl(DOWN, 0, 1)], drink = [atBowl(lap(0), 0, 0), atBowl(lap(1), 0, 0)];

/** Up or down a ladder, seen from behind. Paws alternate, the tail hangs. */
const BACK = ['..ccccccc..', '.ccccccccc.', '.ccGGGccccc', '.cGGGGGcccc', '.cGGGGGccCc', '.ccGGGccccC', 'ccccccccccC', 'cccccccccCC', 'ccccccccCCC', '.ccccccCCC.'];
const ARM = ['.cc...', 'cccc..', 'cccc..', '.cccc.', '.ccccc', '..cccc', '...ccc'];
const climb = [0, 1].map((s) => build(
  outlined(stamp(ARM, 7, 9 + s * 3), stamp(ARM.map((row) => [...row].reverse().join('')), 20, 12 - s * 3)), outlined(stamp(BACK, 11, 14), leg(11, 22, 25 - s * 2, -1), leg(19, 22, 23 + s * 2, 1)),
  outlined(tail(s ? [[16, 22], [16, 25], [18, 27]] : [[16, 22], [16, 25], [14, 27]])), done(BEHIND, 10, 6)));

/** 0: ready to leap, 1: in the air. */
const COILED = ['........cccc...', '.....cccGGGGcc.', '..cccccGGGGGGcc', '.ccccccGGGGGGcc', 'ccccccccGGGGccc', 'cccccccccccccCc', '.cccCCCCCCcccCC'];
const jump = [
  build(outlined(tail([[25, 20], [28, 20], [30, 18]])), outlined(stamp(COILED, 11, 18), leg(10, 24, 26, -2), leg(21, 24, 26, 0), leg(23, 24, 26, 1)), done(AWAKE, 3, 14)),
  build(outlined(tail([[25, 17], [29, 15], [30, 12]])), outlined(stamp(TRUNK, 11, 14), stamp(['..ccccc', 'cccccc.', 'ccccc..'], 5, 20), stamp(['ccc...', '.cccc.', '..cccc', '...ccc'], 24, 18)), done(AWAKE, 3, 9)),
];
const PICTURES = { walk, eat, drink, climb, jump, sit, sleep, wash, stretch, play, gaze };
/** x: middle of the body. feetY: the line it stands on. facing 'left' or 'right'. */
export function drawCat(p, x, feetY, { pose = 'sit', facing = 'left', step = 0 } = {}) {
  const list = PICTURES[pose], at = [Math.round(x) - (WIDE >> 1), Math.round(feetY) - HIGH, { flip: facing === 'right' }];
  p.sprite(list[step % list.length], CAT, ...at);
  if (pose === 'gaze') p.glowing(() => p.sprite(moonlit[step % list.length], EDGE, ...at));
}
export const POSES = PICTURES;
