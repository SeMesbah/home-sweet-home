// The stream deep in the earth: small steps down from the left, a fall into the cave, and out again on the right.
import { beside, tileRandom } from './wide-tools.mjs';

export const WATER = ['#12264a', '#1a3660', '#38629a', '#86b0d6'];
export const FALL = 172, LEVEL = 713;
const STEPS = [[-46, 11], [38, 17], [118, 24]], ease = (t) => Math.max(0, Math.min(1, t));
/** Water line of the stream left of the fall. It drops at every step. */
export const streamIn = (x) => Math.round(546 + Math.sin(x / 31) * 2.6 + Math.sin(x / 12) * 1.2 + STEPS.reduce((sum, [at, drop]) => sum + (x >= at ? drop : 0), 0));
/** Water line right of the lake. It starts exactly at the lake's level. */
const streamOut = (x) => Math.round(LEVEL + ease((x - 340) / 60) * (Math.sin(x / 33) * 3 + Math.sin(x / 13) * 1.2 + (x - 340) / 24));
const room = (x) => 5 + Math.round(Math.sin(x / 19) * 2.6 + Math.sin(x / 7.3) * 1.5 + Math.sin(x / 3.1) * 0.6), bed = (x) => 3 + Math.round(Math.sin(x / 15 + 2) * 1.3 + Math.sin(x / 6) * 0.7);

/** Falling water w pixels wide: broken streaks, no pattern. */
export function falling(p, x, y0, y1, w) { p.glowing(() => { for (let i = 0; i < w; i++) for (let y = y0; y <= y1;) { const R = tileRandom(x + i, y, 44), run = 2 + Math.floor(R() * 6), n = R(); p.rect(x + i, y, 1, Math.min(run, y1 - y + 1), n < 0.5 ? WATER[1] : n < 0.88 ? WATER[2] : WATER[0]); if (n > 0.95) p.px(x + i, y, WATER[3]); y += run; } }); }
function foam(p, x, y, w) { p.glowing(() => { const R = tileRandom(x, y, 45); for (let i = 0; i < w * 1.4; i++) p.px(x - w / 2 + R() * w, y - R() * R() * 5, R() < 0.5 ? WATER[3] : WATER[2]); }); }

function run(p, from, to, level, narrow) {
  for (let x = from; x <= to; x++) { const y = level(x), high = Math.max(2, Math.round(room(x) * narrow(x))), low = bed(x); p.rect(x, y - high - 1, 1, high + low + 3, '#070410'); p.rect(x, y - high, 1, high, '#0d0a1e'); p.px(x, y + low + 1, '#33284c'); if ((x * 7) % 13 < 5) p.px(x, y - high - 1, '#2a2040'); }
  p.glowing(() => { for (let x = from; x <= to; x++) { const y = level(x), n = tileRandom(x >> 1, 1, 40)(); p.rect(x, y, 1, bed(x) + 1, WATER[0]); p.px(x, y, n < 0.55 ? WATER[2] : WATER[1]); if (n > 0.93) p.px(x, y, WATER[3]); if (n > 0.6 && n < 0.72) p.px(x, y + 2, WATER[1]); } });
}
export function drawStream(p, f) {
  const right = f.left + f.width;
  run(p, f.left - 1, Math.min(right, FALL + 1), streamIn, (x) => ease((FALL + 10 - x) / 24));
  for (const [x] of STEPS) { const y0 = streamIn(x - 1), y1 = streamIn(x); p.rect(x - 1, y0 - 5, 5, y1 - y0 + 5, '#0d0a1e'); falling(p, x - 1, y0, y1, 3); foam(p, x + 1, y1, 9); }
  // the crack between the last step and the roof of the cave
  for (let y = streamIn(FALL) + 1; y < 652; y++) { const s = Math.round(Math.sin(y / 7) * 1.4), w = 4 + Math.round(Math.sin(y / 5) * 0.8); p.rect(FALL - w + s, y, w * 2 + 1, 1, '#070410'); p.px(FALL - w - 1 + s, y, '#2a2040'); }
  if (right > 308) run(p, 308, right, streamOut, (x) => (beside(x) ? 1 : 0.35 + 0.65 * ease((x - 356) / 40)));
}
/** After the cave: the water in front of its back wall. */
export function drawFall(p) { falling(p, FALL - 1, streamIn(FALL), LEVEL, 3); foam(p, FALL, LEVEL, 13); p.glowing(() => p.rect(FALL - 5, LEVEL, 13, 1, WATER[2])); }
