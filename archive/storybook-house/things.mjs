// The moving things of the house. Each one paints exactly where today's drawing stands; left-out.mjs says what has to go there.
import { box, brass, O, rr } from './base.mjs';
import { drawHotSteam, STEAM_AT } from './steam.mjs';

/** On the stove. boiling: the lid rattles and the spout steams. lifted: somebody holds it, the hot plate glows. */
export function drawKettle(p, { boiling = false, lifted = false, step = 0 } = {}) {
  if (lifted) { p.glowing(() => { p.rect(86, 131, 9, 1, '#a83c28'); p.rect(88, 131, 5, 1, '#e8683c'); }); return; }
  box(p, 85, 123, 11, 7, '#c07038', 3); p.rect(87, 124, 3, 1, '#ffd090'); p.line(84, 127, 82, 125, '#d88048'); p.line(84, 128, 82, 126, '#8a4428');
  p.rect(87, 120, 7, 1, O); p.px(86, 121, O); p.px(94, 121, O);
  const up = boiling && step % 2 ? 1 : 0; p.rect(89, 122 - up, 3, 1, brass[3]); if (up) p.rect(88, 122, 5, 1, O);
  if (boiling) drawHotSteam(p, STEAM_AT.kettle.x, STEAM_AT.kettle.y, step, 2);
}
/** The record turns: two gleams run round it, the dot on the label too. */
export function drawRecord(p, step = 0) {
  p.ellipse(84, 181, 9, 1.6, '#0c0610'); const [gx, gy] = [[6, 0], [2, 1], [-6, 0], [-2, -1]][step % 4];
  for (const s of [1, -1]) { p.rect(84 + gx * s - 1, 181 + gy * s, 3, 1, '#8a7088'); p.px(84 + gx * s, 181 + gy * s, '#d8c0d0'); }
  p.ellipse(84, 181, 2.5, 0.8, '#d8434e'); p.px(84 + [1, 0, -1, 0][step % 4], 181, '#ffd0a0');
}
const NOTE = ['.xxx', '.x.x', '.x..', '.x..', 'xx..', 'xx..'];
/** Two notes drift from the horn over the shelf and fade; after four steps each is where the one before it was. A third comes and goes over the neck. */
export function drawNotes(p, step = 0) {
  const s = step % 4, note = (x, y, c) => p.sprite(NOTE, { x: c }, Math.round(x), Math.round(y));
  p.glowing(() => {
    for (const n of [1, 0]) { const u = (n + s / 4) / 2; note(68 - 18 * u + Math.sin(u * 9) * 1.5, 168 - 11 * u, ['#ffc090', '#f0a878', '#c07c60', '#7c5050'][Math.floor(u * 4)]); }
    const v = (s + 2) % 4; note(100 + v + (v % 2), 166 - v * 2, ['#d8a868', '#ffdc8a', '#d8a868', '#8c6854'][v]);
  });
}
const SX = 384, SY = 165;
/** The boat catches falling stars: step 3 is the catch, then the next star falls. */
function game(p, step) {
  const s = step % 4, boat = [2, 5, 8, 6][s];
  for (let x = 0; x < 18; x++) { p.px(SX + x, SY + 8, (x + s) % 4 < 2 ? '#3f8fc0' : '#2a5f94'); p.px(SX + x, SY + 9, '#1c4470'); }
  p.sprite(['..w..', '..ww.', 'bbbbb', '.bbb.'], { w: '#fff4d8', b: '#ffb04c' }, SX + boat, SY + 4 + (s % 2));
  if (s < 3) { const y = SY + 1 + s * 2; if (y < SY + 5) { p.px(SX + 11, y, '#ffffff'); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (y + b >= SY) p.px(SX + 11 + a, y + b, '#8fd0f0'); } else p.px(SX + 11, SY + 4, '#ffffff'); } else for (const [a, b] of [[4, 1], [6, 2], [12, 2], [10, 1]]) p.px(SX + a, SY + b, '#ffe890');
  p.px(SX + 3, SY + 3 - (s >> 1), '#8fd0f0'); p.px(SX + 15, SY + 2 + (s >> 1), '#8fd0f0'); for (let i = 0; i < 3; i++) p.px(SX + 1 + i * 2, SY, '#7af0a0');
}
/** what: 'cat' (today's picture; its cursor blinks with the step), 'game' (4 steps), 'off'. */
export function drawScreen(p, what = 'cat', step = 0) {
  if (what === 'off') { rr(p, SX, SY, 18, 10, '#12262a', 1); p.line(SX + 11, SY + 1, SX + 5, SY + 7, '#1e3a3e'); p.line(SX + 13, SY + 1, SX + 7, SY + 7, '#1e3a3e'); p.px(384, 178, '#5a3a28'); return; }
  p.glowing(() => {
    rr(p, SX, SY, 18, 10, what === 'game' ? '#10244c' : '#0f3a34', 1); if (what === 'game') return game(p, step);
    for (const [y, a, b] of [[5, 5, 5], [7, 5, 3], [9, 5, 4], [11, 5, 2]]) p.rect(380 + a, 161 + y, b, 1, '#3aa878'); if (step % 2 === 0) p.px(388, 172, '#d8fff0');
    p.sprite(['g...g.', 'ggggg.', 'gkgkg.', 'ggggg.', '.ggggg', '.ggggg', '.g.g.g'], { g: '#7af0a0', k: '#0f3a34' }, 394, 166);
  });
}
/** Falls through the open sky right of the big roof, from the upper right to the lower left. Five steps, once. */
export function drawShootingStar(p, step = 0) {
  const [head, back, power] = [[4, 4, 1], [24, 18, 2], [44, 30, 2], [58, 26, 1], [66, 12, 0]][step] ?? [0, 0, -1]; if (power < 0) return;
  const at = (d) => [452 - d, 12 + d * 0.46]; p.glowing(() => {
    for (let d = Math.max(0, head - back); d < head; d++) { const t = (head - d) / back, [x, y] = at(d); p.px(x, y, t < 0.25 ? '#e8ecff' : t < 0.5 ? '#a8b4ec' : t < 0.78 ? '#6876b8' : '#404c88'); if (power === 2 && t < 0.3) p.px(x, y - 1, '#8d9ede'); }
    const [x, y] = at(head); p.px(x, y, power ? '#ffffff' : '#a8b4ec'); if (power === 2) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [-2, 0], [0, 2]]) p.px(x + a, y + b, '#cfd8ff');
  });
}
