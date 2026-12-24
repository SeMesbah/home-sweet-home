/**
 * Steam that one notices: two soft curls side by side, a bright foot over the cup, thinner and
 * dimmer above.
 */

import type { Facing, Who } from '../life/picture';
import type { Colour, Picture } from '../pixels/picture';

/** From thick to nearly gone. It glows, so it is seen in the dark of focus too. */
const TONES: readonly Colour[] = [0xfff8f4, 0xe0d0e4, 0xb7a2c4, 0x8d7a9e, 0x6a5578];
/** One turn of a curl. Every step moves it up by two rows; after four steps it is where it was. */
const CURL = [0, 1, 1, 1, 0, -1, -1, -1];

/** Tone of the curl and of the softer pixel beside it (-1: none). */
type Row = readonly [number, number];
/** Curls, row by row upwards. */
const STRONG: readonly Row[] = [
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
const THIN: readonly Row[] = [
  [1, 2],
  [1, 3],
  [1, 3],
  [2, 4],
  [2, -1],
  [3, -1],
  [4, -1],
];
/** Past a face: one curl, longer, because its foot starts beside the mug. */
const ASIDE: readonly Row[] = [
  [0, 1],
  [0, 2],
  [0, 2],
  [1, 3],
  [1, 3],
  [1, 3],
  [1, 4],
  [2, 4],
  [2, 4],
  [2, -1],
  [3, -1],
  [3, -1],
  [4, -1],
];
/** The same for a mug filled a while ago: shorter and fainter. */
const ASIDE_WARM: readonly Row[] = ASIDE.slice(3, 12).map(([tone, soft]) => [
  Math.min(4, tone + 1),
  soft < 0 ? soft : 4,
]);

/** at: left pixel of the foot, counted from the middle of the mug. */
const CURLS: Record<1 | 2, readonly { at: number; rows: readonly Row[] }[]> = {
  2: [
    { at: -3, rows: STRONG.slice(1) },
    { at: 1, rows: STRONG },
  ],
  1: [{ at: -1, rows: THIN }],
};

const sway = (h: number, step: number) => CURL[(((h - step * 2) % 8) + 8) % 8] ?? 0;

/**
 * x: middle of the mug, y: row of its rim. step 0 to 3, over and over. heat 2: just filled, 1: a
 * while ago. lean: for a mug under a face. One curl then starts at that side of the mug, goes `lean`
 * pixels aside (minus = left), one per row, and rises there.
 */
export function drawHotSteam(
  p: Picture,
  x: number,
  y: number,
  step = 0,
  heat: 1 | 2 = 2,
  lean = 0,
): void {
  const left = Math.round(x);
  const rim = Math.round(y);
  const side = Math.sign(lean);
  const far = Math.abs(lean);
  const curl = (rows: readonly Row[], at: (h: number) => number) =>
    rows.forEach(([tone, soft], h) => {
      const px = at(h);
      const py = rim - 1 - h;
      if (soft >= 0) p.px(px + 1, py, TONES[soft] as Colour);
      p.px(px, py, TONES[tone] as Colour);
    });
  // on the way aside it only wiggles outwards, never back towards the face
  const wiggle = (h: number) => {
    if (h === 0) return 0;
    if (h >= far) return sway(h, step);
    return sway(h, step) > 0 ? side : 0;
  };
  p.glowing(() => {
    if (!lean) {
      for (const { at, rows } of CURLS[heat]) curl(rows, (h) => left + at + sway(h, step));
      return;
    }
    const foot = left + (side > 0 ? 3 : -4);
    curl(heat === 2 ? ASIDE : ASIDE_WARM, (h) => foot + side * Math.min(far, h) + wiggle(h));
  });
}

/**
 * The known places: middle and rim of the mug or spout, and the lean. The sofa's mugs steam only
 * while they are not lifted for a sip.
 */
export const STEAM_AT = {
  tableHis: { x: 257, y: 187, lean: 0 },
  tableHers: { x: 266, y: 187, lean: 0 },
  restHer: { x: 210, y: 197, lean: -5 },
  restHis: { x: 225, y: 196, lean: 6 },
  idleHer: { x: 206, y: 198, lean: -6 },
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
