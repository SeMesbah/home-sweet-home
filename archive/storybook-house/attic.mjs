// Attic under the main roof. Tall enough to walk in the middle; the hatch of the stair opens there.
import { atticTop, COLLAR_Y, bookcase, box, brass, brick, caseHeight, FIRE_X, floorBoards, lantern, O, random, ROOMS, rr, shadow, standingCase, wine, wood } from './base.mjs';
const { x0, x1, feet, back } = ROOMS.attic;
const WINDOW = { x: 240, y: 56, r: 13 }, COLLAR = COLLAR_Y;
export const places = { telescope: { x: 206, y: feet }, roundWindow: { x: WINDOW.x, y: feet }, shelf: { x: 188, y: feet }, readingCushion: { x: 262, y: feet } };

/** Boarded back wall, rafters along the slope, collar beam with a king post. The window has the wall below them to itself. */
function shell(p) {
  for (let x = x0; x < x1; x++) for (let y = atticTop(x); y < feet + 1; y++) { const d = y - atticTop(x); p.px(x, y, d === 0 ? O : d === 1 ? wood[4] : d < 4 ? wood[2] : d === 4 ? O : (x - x0) % 11 === 0 ? '#2a1832' : (x - x0) % 11 === 1 ? '#40294a' : '#36213e'); }
  const half = (y) => { let h = 0; while (atticTop(240 + h) + 3 < y) h++; return h; };
  const h = half(COLLAR); p.rect(239 - h, COLLAR - 1, h * 2 + 3, 5, O); p.rect(240 - h, COLLAR, h * 2 + 1, 3, wood[2]); p.rect(240 - h, COLLAR, h * 2 + 1, 1, wood[4]);
  p.rect(238, 23, 5, COLLAR - 24, O); p.rect(239, 23, 3, COLLAR - 23, wood[2]); p.rect(239, 23, 1, COLLAR - 23, wood[4]);
}
function chimneyStack(p) {
  const a = FIRE_X - 10, w = 20;
  for (let x = a; x < a + w; x++) for (let y = atticTop(x) + 4; y < feet - 1; y++) { const edge = x === a || x === a + w - 1, row = Math.floor((y - 60) / 4), j = (y - 60) - row * 4; p.px(x, y, edge ? O : j === 3 || (x - a + (row % 2) * 4) % 8 === 0 ? brick[0] : x < a + 3 ? brick[2] : brick[1]); }
}
function roundWindow(p) {
  const { x, y, r } = WINDOW;
  p.ellipse(x, y, r + 4, r + 4, O); p.ellipse(x, y, r + 3, r + 3, wood[4]); p.ellipse(x, y, r + 2, r + 2, wood[2]); p.ellipse(x, y, r + 0.6, r + 0.6, O);
  p.glowing(() => { p.ellipse(x, y, r - 0.4, r - 0.4, '#27407e'); p.ellipse(x - 1, y - 3, r - 4, r - 5, '#335296'); for (const [a, b] of [[-7, -5], [-3, -9], [8, -7], [6, 6], [-5, 8], [10, 1], [3, 9]]) p.px(x + a, y + b, '#dfe6ff'); p.rect(x + 3, y - 4, 3, 1, '#a9bcf4'); p.rect(x + 4, y - 5, 1, 3, '#a9bcf4'); p.px(x + 4, y - 4, '#ffffff'); p.ellipse(x - 6, y + 4, 2.4, 2.4, '#e8a878'); p.px(x - 7, y + 3, '#f8d0a0'); p.line(x - 10, y + 6, x - 2, y + 2, '#f4dcb0'); });
  p.rect(x, y - r, 1, r * 2, wood[2]); p.rect(x - r, y, r * 2, 1, wood[2]); for (let a = 0.39; a < 6.28; a += 0.785) p.px(x + Math.cos(a) * (r + 2.4), y + Math.sin(a) * (r + 2.4), brass[3]);
}
/** Stands on three legs and looks out of the round window. */
function telescope(p) {
  const cx = 209, cy = 75; shadow(p, cx, back + 1, 11, 2, 0.5);
  for (const d of [-8, 0, 8]) { p.line(cx, cy, cx + d, back, O); p.line(cx + 1, cy, cx + d + 1, back, wood[4]); }
  for (const [g, c] of [[1, O], [0, brass[2]]]) for (let t = 0; t <= 1; t += 0.03) p.ellipse(201 + t * 22, 79 - t * 13, 1.6 + t * 1.6 + g, 1.6 + t * 1.6 + g, c);
  p.line(201, 77, 221, 65, brass[4]); p.line(212, 69, 215, 75, brass[0]); p.ellipse(224, 65.5, 2, 3.2, '#9fd0e8'); p.px(223, 64, '#ffffff'); p.ellipse(199, 80, 1.5, 1.5, brass[1]); p.ellipse(cx, cy, 2, 2, brass[1]);
}
function cushion(p) { shadow(p, 262, back + 1, 11, 2, 0.5); box(p, 253, back - 6, 18, 6, wine[2], 2); p.rect(255, back - 5, 14, 1, wine[4]); p.sprite(['wwwwowwww', 'wkkwowkkw', 'rrrrrrrrr'], { o: O, w: '#f6ecd4', k: '#a89078', r: '#3a4c88' }, 258, back - 9); }
/** Globe on the low bookcase, and a chest where the roof is lowest. */
function rightCorner(p, R) {
  const top = back - caseHeight(1, 14); shadow(p, 315, back + 1, 13, 2, 0.5); bookcase(p, R, 304, top, 22, 1, 14, 0.15);
  rr(p, 304, top - 9, 9, 9, O, 3); rr(p, 305, top - 8, 7, 7, '#3a6a9c', 2); p.rect(306, top - 7, 3, 2, '#6aa064'); p.rect(309, top - 4, 2, 2, '#6aa064'); p.px(309, top - 7, '#a8d0f0'); p.rect(306, top - 1, 5, 1, brass[3]); p.rect(312, top - 6, 1, 4, brass[2]);
  box(p, 329, back - 7, 10, 7, wood[3], 1); p.rect(329, back - 5, 10, 1, brass[1]); p.rect(333, back - 5, 2, 2, brass[3]);
}
export function drawBehind(p) {
  const R = random(81);
  shell(p); floorBoards(p, x0, x1, feet, ['#4e2a34', '#583034', '#462432'], 5); chimneyStack(p); roundWindow(p);
  shadow(p, 184, back + 1, 13, 2, 0.5); standingCase(p, R, 173, back, 21, 2, 14, 0.15);
  telescope(p); cushion(p); rightCorner(p, R); lantern(p, 272, atticTop(272) + 4, 44);
}
export const lights = [
  { room: 'attic', name: 'lantern', x: 272, y: 48, rx: 84, ry: 56, color: '#ffc070', power: 0.68, bloom: [16, 0.3], glow: '#ffb850' },
  { room: 'attic', name: 'round window', x: WINDOW.x, y: WINDOW.y, rx: 56, ry: 44, color: '#7890e8', power: 0.42 },
  { room: 'attic', name: 'warm corner', x: 186, y: 74, rx: 52, ry: 36, color: '#e09060', power: 0.36 },
];
