/**
 * The cat looks at the sky: seated, from behind, the round head tipped back and tilted towards the
 * moon, which is to the left in these rows.
 */

import type { Colour } from '../../pixels/picture';
import { build, done, outlined, stamp, tail, type Point } from './build';

/** Crown and ears from behind; the ear on the moon's side is lower. W: whiskers against the sky. */
const HEAD = [
  '........ooo...',
  '.oo.....oGGo..',
  '.oggo..oGGGo..',
  '.ogggooGGGGGo.',
  '.oggggcGGGGGo.',
  '.oggggccGGGGo.',
  'WogggccccGGGo.',
  '.occcccccccGo.',
  'W.occcccccccoW',
  '..oocccccccCo.',
  '....oCCCCCCo..',
];
const BODY = [
  '....ccccc....',
  '...cccccGG...',
  '..ccccGGGGG..',
  '..ccccGGGGGc.',
  '.cccccGGGGcc.',
  '.ccccccGGccc.',
  'cccccccccccCC',
  'ccccccccccCCC',
  '.CccccccccCC.',
];
/** The tail lies beside it and lifts its tip, slowly, first a little to one side, then to the other. */
const TAILS: readonly (readonly Point[])[] = [
  [
    [20, 25],
    [25, 25],
    [27, 23],
    [27, 21],
    [25, 19],
  ],
  [
    [20, 25],
    [26, 25],
    [29, 23],
    [30, 20],
  ],
];

export const gaze = TAILS.map((way) =>
  build(outlined(tail(way)), outlined(stamp(BODY, 9, 18)), done(HEAD, 9, 9)),
);

/** Moonlight along the cat's edge. It glows, so the darkness does not swallow it. */
export const EDGE: Readonly<Record<string, Colour>> = { m: 0xdfe0ff, n: 0x8f97c8 };

/** The pixels just inside the outline that face up or towards the moon: m on light fur, n on grey. */
export const moonlit: readonly (readonly string[])[] = gaze.map((rows) =>
  rows.map((row, y) =>
    [...row]
      .map((c, x) => {
        const edge = rows[y - 1]?.[x] === 'o' || row[x - 1] === 'o';
        if (!'cCGg'.includes(c) || y >= 24 || !edge) return '.';
        return 'cC'.includes(c) ? 'm' : 'n';
      })
      .join(''),
  ),
);
