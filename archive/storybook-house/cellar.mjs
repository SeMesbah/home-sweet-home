// Earth, stone footing, two book cellars, roots and glowing mushrooms.
import { bookcase, box, brass, caseHeight, lantern, mix, O, random, rr, stone, wood } from './base.mjs';

const CELLARS = [{ x0: 54, x1: 142, lamp: 126 }, { x0: 338, x1: 426, lamp: 410 }];
const CEIL = 231, FEET = 264;

function earth(p, R) {
  p.rect(0, 217, 480, 53, '#1a1230');
  for (let y = 217; y < 270; y++) for (let x = 0; x < 480; x++) { const d = y - 217 + Math.sin(x / 19) * 3; if (d < 3) p.px(x, y, ['#2f5a52', '#244644', '#1c3038'][Math.max(0, Math.floor(d))]); }
  for (let i = 0; i < 170; i++) { const x = Math.floor(R() * 480), y = 224 + Math.floor(R() * 46), w = 4 + Math.floor(R() * 9); rr(p, x, y, w, 4 + (w > 8 ? 2 : 0), R() < 0.5 ? '#2a1e40' : '#241a38', 2); p.rect(x + 2, y, w - 4, 1, '#3c2c54'); }
}
function footing(p) { p.rect(34, 217, 416, 9, O); for (let i = 0, x = 36; x < 448; i++, x += 18) box(p, x, 219, Math.min(16, 448 - x), 5, stone[i % 2 ? 1 : 2], 2); }
function root(p, x, y, dx, n, w) { for (let i = 0; i < n; i++) { x += dx + Math.sin(i / 4) * 0.7; y += 0.8 + Math.sin(i / 6) * 0.5; const r = w * (1 - i / n) + 0.5; p.ellipse(x, y, r, r, '#3a2030'); p.px(x - r * 0.5, y - r * 0.5, '#6a4440'); } }
function cellar(p, R, { x0, x1, lamp }) {
  // vault: distance to the rounded inside gives outline, wooden arch and outer outline in one go
  const r = 13, far = (x, y) => { const cx = Math.max(x0 + r, Math.min(x1 - r - 1, x)); return y >= CEIL + r ? Math.max(x0 - x, x - x1 + 1) : Math.hypot(x - cx, y - CEIL - r) - r; };
  for (let y = CEIL - 4; y < FEET; y++) for (let x = x0 - 4; x < x1 + 4; x++) { const d = far(x, y); if (d < 3.4) p.px(x, y, d <= 0.3 ? ((x * 3 + y * 5) % 23 === 0 ? '#2a1836' : '#20112a') : d < 1.3 ? O : d < 2.4 ? wood[4] : wood[2]); }
  p.rect(x0 - 3, FEET, x1 - x0 + 6, 4, O); p.rect(x0 - 3, FEET, x1 - x0 + 6, 3, wood[2]); p.rect(x0 - 3, FEET, x1 - x0 + 6, 1, wood[4]);
  bookcase(p, R, x0 + 8, FEET - caseHeight(2, 13), 52, 2, 13, 0.25);
  lantern(p, lamp, CEIL, CEIL + 5, '#ffc460');
}
function mushrooms(p) { for (const [x, y] of [[152, 258], [326, 257], [20, 262], [464, 252]]) { p.rect(x, y, 2, 4, '#cbbbd0'); p.glowing(() => { rr(p, x - 3, y - 3, 8, 4, '#58c8b8', 2); p.px(x - 1, y - 2, '#d8fff0'); }); } }

export function drawBehind(p) {
  const R = random(71);
  earth(p, R); footing(p);
  root(p, 40, 219, -0.9, 44, 4); root(p, 47, 221, -0.1, 42, 2.5); root(p, 441, 219, 0.7, 44, 4); root(p, 434, 221, 0.1, 40, 2);
  for (const c of CELLARS) cellar(p, R, c);
  // a barrel and a pile of books on the cellar floors, under the lamps
  box(p, 119, 252, 14, 11, wood[2], 3); p.rect(119, 254, 14, 1, brass[1]); p.rect(119, 260, 14, 1, brass[1]);
  for (const [y, x, w, c] of [[260, 401, 19, '#8c2e38'], [256, 403, 16, '#3a4c88'], [252, 402, 17, '#a8742e']]) { box(p, x, y, w, 3, c, 1); p.rect(x + w - 4, y + 1, 3, 1, '#e6d8b8'); p.rect(x + 3, y, 1, 3, mix(c, '#ffe0a0', 0.5)); }
  mushrooms(p);
}
export const lights = CELLARS.map((c) => ({ room: 'cellar', name: 'cellar lamp', x: c.lamp, y: 241, rx: 50, ry: 34, color: '#ffa850', power: 0.75, bloom: [14, 0.3], glow: '#ffb850' }));
