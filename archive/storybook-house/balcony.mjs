// Balcony on top of the study: a real house wall with door and window, awning, lantern string, railing in front.
import { box, brass, O, random, ROOMS, rr, wine, wood } from './base.mjs';
const { x0, feet, back } = ROOMS.balcony;
const WALL = { x: x0, right: 405, top: 95 }, DOOR = { x: 361, w: 16, top: 106 }, POST = 445;
export const places = { stool: { x: 390, y: 134 }, door: { x: DOOR.x + DOOR.w / 2, y: feet } };

/** Plastered wall of the upper floor: timber frame, stone foot, closed at the top by its own roof. */
function wall(p, R) {
  p.rect(WALL.x, WALL.top, WALL.right - WALL.x, feet - WALL.top, '#5a3e54'); for (let i = 0; i < 70; i++) p.rect(WALL.x + Math.floor(R() * 46), WALL.top + 3 + Math.floor(R() * 44), 2, 1, i % 2 ? '#64475c' : '#4e364a');
  p.rect(WALL.x, WALL.top, WALL.right - WALL.x, 3, wood[2]); p.rect(WALL.x, WALL.top + 3, WALL.right - WALL.x, 1, O);
  p.rect(WALL.right - 5, WALL.top, 5, feet - WALL.top, O); p.rect(WALL.right - 4, WALL.top, 3, feet - WALL.top, wood[2]); p.rect(WALL.right - 4, WALL.top, 1, feet - WALL.top, wood[4]);
}
function door(p) {
  const { x, w, top } = DOOR, h = feet - top - 1;
  rr(p, x - 2, top - 2, w + 4, h + 3, O, 8); p.rect(x - 2, top + 10, w + 4, h - 9, O); rr(p, x - 1, top - 1, w + 2, h + 2, wood[4], 7); p.rect(x - 1, top + 10, w + 2, h - 9, wood[4]); rr(p, x, top, w, h + 1, wood[2], 6); p.rect(x, top + 10, w, h - 9, wood[2]);
  p.glowing(() => { rr(p, x + 2, top + 2, w - 4, 20, '#e89a4c', 5); p.rect(x + 2, top + 12, w - 4, 10, '#e89a4c'); p.rect(x + 3, top + 8, w - 6, 6, '#f8bc6c'); }); p.rect(x + w / 2 - 1, top + 2, 2, 20, wood[2]); p.rect(x + 2, top + 12, w - 4, 1, wood[2]);
  p.rect(x + 2, top + 26, w - 4, 11, wood[1]); p.rect(x + 2, top + 26, w - 4, 1, wood[3]); p.rect(x + w - 4, top + 23, 2, 2, brass[4]);
}
function window(p) { box(p, 383, 112, 14, 15, wood[3], 1); p.glowing(() => { p.rect(385, 114, 10, 11, '#e89a4c'); p.rect(386, 116, 8, 5, '#f8bc6c'); }); p.rect(389, 114, 2, 11, wood[2]); p.rect(385, 119, 10, 1, wood[2]); box(p, 382, 127, 16, 2, wood[4], 0); }
/** Striped cloth on a bar that is screwed to the wall right under the eaves. */
function awning(p) {
  const a = 357, b = 402, y = 99; p.rect(a - 1, y - 1, b - a + 2, 1, O); p.rect(a, y, b - a, 1, brass[3]);
  for (let x = a; x < b; x++) { const k = x - a, s = Math.floor(k / 5) % 2, d = 5 + Math.round(Math.sin(((k % 5) + 0.5) / 5 * Math.PI) * 2); p.rect(x, y + 1, 1, d, s ? '#d8b87c' : wine[3]); p.px(x, y + 1, s ? '#f4dca0' : wine[4]); p.px(x, y + 4, s ? '#b89460' : wine[2]); p.px(x, y + 1 + d, O); }
}
function stool(p) {
  const y = back - 11; for (const x of [385, 393]) { p.rect(x - 1, y + 2, 4, 10, O); p.rect(x, y + 2, 2, 9, wood[3]); p.rect(x, y + 2, 1, 9, wood[4]); } box(p, 383, y, 14, 2, wood[4], 0);
  p.sprite(['wwwwowwww', 'wkkwowkkw', 'rrrrrrrrr'], { o: O, w: '#f6ecd4', k: '#a89078', r: '#8a2c3a' }, 385, y - 3);
}
const LAMPS = [[413, 101, '#ffb858'], [424, 103, '#f07a58'], [435, 102, '#ffd878']];
function lanternString(p) {
  p.rect(POST - 1, 97, 4, feet - 96, O); p.rect(POST, 97, 2, feet - 97, wood[2]); p.rect(POST, 97, 1, feet - 97, wood[4]); p.rect(POST - 1, 95, 4, 2, brass[3]);
  p.rect(404, 98, 3, 1, brass[3]); let prev = [406, 98]; for (let i = 1; i <= 20; i++) { const x = 406 + i * 1.95, y = 98 + Math.sin(i / 20 * Math.PI) * 4; p.line(prev[0], prev[1], x, y, O); prev = [x, y]; }
  for (const [x, y, c] of LAMPS) { p.rect(x - 1, y - 1, 3, 1, brass[1]); p.glowing(() => { rr(p, x - 2, y, 5, 6, c, 2); p.rect(x, y + 1, 1, 4, '#fff0c0'); }); p.rect(x - 1, y + 6, 3, 1, brass[1]); }
}
export function drawBehind(p) {
  const R = random(61);
  wall(p, R); door(p); window(p); awning(p); lanternString(p);
  for (let x = x0; x < 448; x++) { p.rect(x, feet - 4, 1, 5, x % 9 ? wood[2] : wood[1]); p.px(x, feet - 4, x < WALL.right ? wood[0] : wood[3]); }
  stool(p);
}
/** Railing on the front edge, with a flower box hooked over it. */
export function drawFront(p) {
  const R = random(62), top = feet - 13, end = 449;
  for (let x = x0 + 4; x < end - 2; x += 6) { p.rect(x - 1, top + 3, 3, 11, O); p.rect(x, top + 3, 1, 11, brass[2]); }
  p.rect(x0, top - 1, end - x0, 5, O); p.rect(x0, top, end - x0, 3, wood[4]); p.rect(x0, top, end - x0, 1, '#d89a58'); p.rect(x0, top + 2, end - x0, 1, wood[3]);
  p.rect(x0, feet - 1, end - x0, 2, wood[3]); for (const x of [402, end - 3]) { p.rect(x - 1, top - 3, 5, 18, O); p.rect(x, top - 2, 3, 16, wood[3]); p.rect(x, top - 2, 1, 16, wood[4]); p.rect(x, top - 3, 3, 1, brass[3]); }
  for (let i = 0; i < 26; i++) { const x = 407 + Math.floor(R() * 13), y = top - 4 + Math.floor(R() * 6); p.rect(x, y, 2, 2, ['#2c6448', '#3f8054', '#6cac64'][i % 3]); }
  box(p, 407, top + 1, 14, 6, '#a8583c', 1); for (const [x, y] of [[409, -3], [414, -5], [418, -2]]) { p.rect(x - 1, top + y, 3, 1, '#f0a0b0'); p.rect(x, top + y - 1, 1, 3, '#f0a0b0'); p.px(x, top + y, '#ffe890'); }
}
export const lights = [
  { room: 'balcony', name: 'door light', x: 369, y: 122, rx: 46, ry: 42, color: '#ffb060', power: 0.62, bloom: [15, 0.18], glow: '#ffa850' },
  { room: 'balcony', name: 'window light', x: 390, y: 120, rx: 30, ry: 28, color: '#ffb060', power: 0.3 },
  ...LAMPS.map(([x, y]) => ({ room: 'balcony', name: 'lantern', x, y: y + 3, rx: 34, ry: 40, color: '#ffb870', power: 0.34, bloom: [11, 0.28], glow: '#ffa850' })),
];
