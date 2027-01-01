/**
 * Steam. Over a mug only a breath of it: three dim pixels that shimmer over the rim. The kettle
 * boils, so two soft curls rise from it, thinner and dimmer above.
 */

import type { Facing, Who } from '../life/picture';
import type { Colour, Picture } from '../pixels/picture';
import { SOFA } from './base';

/** From thick to nearly gone. It glows, so it is seen in the dark of focus too. */
const TONES: readonly Colour[] = [0xfff8f4, 0xe0d0e4, 0xb7a2c4, 0x8d7a9e, 0x6a5578];
const toneOf = (tone: number) => TONES[Math.min(tone, TONES.length - 1)] as Colour;

/** The four pictures of a breath of steam: pixels beside the middle, rows over the rim, tone. */
const BREATH: readonly (readonly (readonly [number, number, number])[])[] = [
  [[-1, 0, 2], [1, 0, 3], [0, 1, 3]], // prettier-ignore
  [[0, 0, 2], [1, 1, 3], [0, 2, 4]], // prettier-ignore
  [[1, 0, 2], [-1, 0, 3], [0, 1, 3]], // prettier-ignore
  [[0, 0, 2], [-1, 1, 3], [0, 2, 4]], // prettier-ignore
];

/**
 * x: middle of the mug, y: row of its rim. step 0 to 3, over and over. heat 2: just filled, 1: a
 * while ago, and dimmer. lean: for a mug under a face. The steam then starts at that side of the
 * mug (minus = left) and goes aside, one pixel per row and at most `lean`.
 */
export function drawMugSteam(
  p: Picture,
  x: number,
  y: number,
  step = 0,
  heat: 1 | 2 = 2,
  lean = 0,
): void {
  const side = Math.sign(lean);
  const foot = Math.round(x) + (side > 0 ? 3 : side < 0 ? -4 : 0);
  const rim = Math.round(y);
  p.glowing(() => {
    for (const [dx, h, tone] of BREATH[step % 4] ?? []) {
      // on the way aside it only wiggles outwards, never back towards the face
      const wiggle = side ? side * Math.max(0, dx * side) : dx;
      const aside = side * Math.min(Math.abs(lean), h);
      p.px(foot + aside + wiggle, rim - 1 - h, toneOf(tone + 2 - heat));
    }
  });
}

/** One turn of a curl. Every step moves it up by two rows; after four steps it is where it was. */
const CURL = [0, 1, 1, 1, 0, -1, -1, -1];
/** A curl, row by row upwards: its tone and that of the softer pixel beside it (-1: none). */
const ROWS: readonly (readonly [number, number])[] = [
  [0, 0],
  [0, 1],
  [0, 1],
  [0, 2],
  [1, 2],
  [1, 3],
  [1, 3],
  [2, 4],
  [2, -1],
  [3, -1],
  [4, -1],
];
/** at: left pixel of the foot, counted from the middle of the spout. */
const CURLS = [
  { at: -3, rows: ROWS.slice(1) },
  { at: 1, rows: ROWS },
];

/** x: middle of the spout, y: its rim. step 0 to 3, over and over. */
export function drawKettleSteam(p: Picture, x: number, y: number, step = 0): void {
  p.glowing(() => {
    for (const { at, rows } of CURLS) {
      rows.forEach(([tone, soft], h) => {
        const px = x + at + (CURL[(((h - step * 2) % 8) + 8) % 8] ?? 0);
        if (soft >= 0) p.px(px + 1, y - 1 - h, toneOf(soft));
        p.px(px, y - 1 - h, toneOf(tone));
      });
    }
  });
}

/**
 * The known places: middle and rim of the mug or spout, and the lean. The sofa's mugs steam only
 * while they are not lifted for a sip.
 */
export const STEAM_AT = {
  tableHis: { x: 257, y: 187, lean: 0 },
  tableHers: { x: 266, y: 187, lean: 0 },
  restHer: { x: 210, y: SOFA.seat, lean: -5 },
  restHis: { x: 225, y: SOFA.seat - 1, lean: 6 },
  idleHer: { x: 206, y: SOFA.seat + 1, lean: -6 },
  kettle: { x: 81, y: 125, lean: 0 },
};

/** A mug held while standing or walking. x and feetY as for the person. */
export function steamInHand(
  who: Who,
  facing: Facing,
  x: number,
  feetY: number,
): { x: number; y: number; lean: number } {
  if (facing === 'front') return { x, y: feetY - 16, lean: who === 'her' ? -5 : 6 };
  const side = facing === 'left' ? -1 : 1;
  return { x: x + side * (who === 'her' ? 4 : 5), y: feetY - 16, lean: side * 3 };
}
