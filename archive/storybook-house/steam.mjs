// Steam that one notices: two soft curls side by side, a bright foot two pixels wide over the cup, thinner and dimmer above.
/** From thick to nearly gone. It glows, so it is seen in the dark of focus too. */
const TONES = ['#fff8f4', '#e0d0e4', '#b7a2c4', '#8d7a9e', '#6a5578'];
/** One turn of a curl, eight rows. Every step moves it up by two rows; after four steps it is where it was. */
const CURL = [0, 1, 1, 1, 0, -1, -1, -1];
/** Row by row upwards: tone of the curl and of the softer pixel beside it (-1: none). */
const STRONG = [[0, 0], [0, 1], [0, 1], [0, 2], [1, 2], [1, 3], [1, 3], [2, 4], [2, -1], [3, -1], [4, -1]], THIN = [[1, 2], [1, 3], [1, 3], [2, 4], [2, -1], [3, -1], [4, -1]];
/** Past a face: one curl, longer, because its foot starts beside the mug. */
const ASIDE = [[0, 1], [0, 2], [0, 2], [1, 3], [1, 3], [1, 3], [1, 4], [2, 4], [2, 4], [2, -1], [3, -1], [3, -1], [4, -1]];
/** at: left pixel of the foot, counted from the middle of the mug. low: so many rows shorter. */
const CURLS = { 2: [{ at: -3, rows: STRONG, low: 1 }, { at: 1, rows: STRONG, low: 0 }], 1: [{ at: -1, rows: THIN, low: 0 }] };
const sway = (h, step) => CURL[(((h - step * 2) % 8) + 8) % 8];

/**
 * x: middle of the mug, y: row of its rim. step 0 to 3, over and over. heat 2: just filled, 1: a while ago.
 * lean: for a mug under a face. One curl starts at that side of the mug, goes lean pixels aside (minus = left), one per row, and rises there.
 */
export function drawHotSteam(p, x, y, step = 0, heat = 2, lean = 0) {
  const left = Math.round(x), rim = Math.round(y), side = Math.sign(lean), far = Math.abs(lean);
  const curl = (rows, at) => rows.forEach(([tone, soft], h) => { const px = at(h), py = rim - 1 - h; if (soft >= 0) p.px(px + 1, py, TONES[soft]); p.px(px, py, TONES[tone]); });
  p.glowing(() => {
    if (!lean) for (const { at, rows, low } of CURLS[heat]) curl(rows.slice(low), (h) => left + at + sway(h, step));
    else curl(heat === 2 ? ASIDE : ASIDE.slice(3).map(([a, b]) => [Math.min(4, a + 1), b < 0 ? b : 4]).slice(0, 9), (h) => left + (side > 0 ? 3 : -4) + side * Math.min(far, h) + (h === 0 ? 0 : h < far ? (sway(h, step) > 0 ? side : 0) : sway(h, step)));
  });
}
/** The known places: middle and rim of the mug or spout, and the lean. The sofa's mugs steam only while they are not lifted for a sip. */
export const STEAM_AT = {
  tableHis: { x: 257, y: 191, lean: 0 }, tableHers: { x: 266, y: 191, lean: 0 },
  restHer: { x: 210, y: 197, lean: -5 }, restHis: { x: 225, y: 196, lean: 6 }, idleHer: { x: 206, y: 198, lean: -6 },
  kettle: { x: 81, y: 125, lean: 0 },
};
/** A mug held while standing or walking (drawPerson in figures/people-move.mjs, hold 'mug'). x, feetY as for the person. */
export function steamInHand(who, facing, x, feetY) {
  if (facing === 'front') return { x, y: feetY - 16, lean: who === 'her' ? -5 : 6 };
  const side = facing === 'left' ? -1 : 1; return { x: x + side * (who === 'her' ? 4 : 5), y: feetY - 16, lean: side * 3 };
}
