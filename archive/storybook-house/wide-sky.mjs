// The sky beyond today's picture: the same evening blue to the sides, darker and fuller of stars further up.
import { mix } from './kit.mjs';
import { dither, ink } from './wide-picture.mjs';
import { clearOfHouse, HOUSE, inFrame, tiles } from './wide-tools.mjs';

const TOP = '#0b0e2c', LOW = '#35477e', DEEP = '#04061a', SIDE = 11, UP = 6, UP_HEIGHT = 280;
const sideSteps = Array.from({ length: SIDE + 1 }, (_, i) => ink(mix(TOP, LOW, i / SIDE))), upSteps = Array.from({ length: UP + 1 }, (_, i) => ink(mix(TOP, DEEP, i / UP)));

function air(p, f) {
  for (let y = f.top; y < Math.min(230, f.top + f.height); y++) {
    const up = y < 0, steps = up ? upSteps : sideSteps, last = steps.length - 1, t = up ? Math.min(1, -y / UP_HEIGHT) * last : (y / 229) * last, k = Math.floor(t), rest = t - k;
    for (let x = f.left; x < f.left + f.width; x++) { if (!up && x === HOUSE.left) x = HOUSE.right; if (x >= f.left + f.width) break; p.put(x, y, steps[Math.min(last, k + (rest > dither(x, y) ? 1 : 0))]); }
  }
}
const cross = (p, x, y, c = '#8d9ede') => { p.rect(x - 2, y, 5, 1, c); p.rect(x, y - 2, 1, 5, c); p.px(x, y, '#ffffff'); };
function stars(p, f) {
  tiles(f, 48, 48, 1, 3, (R, x0, y0, ix, iy) => {
    if (y0 >= 170) return;
    for (let i = 0; i < (iy < 0 ? 8 : 6); i++) { const x = x0 + Math.floor(R() * 48), y = y0 + Math.floor(R() * 48), roll = R(); if (y < 170) p.px(x, y, roll < 0.2 ? '#fff4d8' : roll < 0.5 ? '#9fb0e8' : '#5c6cae'); }
    if (R() < 0.3) { const x = x0 + 3 + Math.floor(R() * 42), y = y0 + 3 + Math.floor(R() * 42); if (y < 125 && clearOfHouse(x - 2, y - 2, x + 3, y + 3)) cross(p, x, y, iy < -2 ? '#6c7cc0' : undefined); }
  });
}
function clouds(p, f) {
  tiles(f, 168, 72, 2, 70, (R, x0, y0) => {
    if (R() > 0.42) return; const w = 26 + Math.floor(R() * 34), x = x0 + Math.floor(R() * 100), y = y0 + 8 + Math.floor(R() * 50); if (y > 118) return;
    const dim = Math.min(0.6, Math.max(0, -y / 420)), low = mix('#2c3766', DEEP, dim), high = mix('#465489', DEEP, dim);
    for (const [dx, dy, len] of [[0, 0, w], ...(R() < 0.5 ? [[Math.round(w * 0.4), 4, Math.round(w * 0.9)]] : [])]) { if (!clearOfHouse(x + dx, y + dy - 1, x + dx + len, y + dy + 2)) continue; p.rect(x + dx, y + dy, len, 2, low); p.rect(x + dx + 5, y + dy - 1, len - 14, 1, high); }
  });
}
/** Own constellations: a cat's head, an open book, a cup, a key. Points, and which points a dotted line joins. */
const FIGURES = [
  { points: [[0, 14], [3, 0], [11, 7], [22, 7], [30, 0], [33, 14], [28, 26], [16, 31], [5, 26]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 0]] },
  { points: [[0, 4], [14, 9], [28, 4], [28, 21], [14, 26], [0, 21]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [1, 4]] },
  { points: [[0, 0], [24, 0], [20, 18], [5, 18], [32, 4], [28, 13]], lines: [[0, 1], [1, 2], [2, 3], [3, 0], [1, 4], [4, 5], [5, 2]] },
  { points: [[6, 0], [12, 6], [6, 12], [0, 6], [22, 6], [34, 6], [34, 13], [28, 12]], lines: [[0, 1], [1, 2], [2, 3], [3, 0], [1, 4], [4, 5], [5, 6], [4, 7]] },
];
/** Hand-placed near the house, by chance further away. */
const PLACED = [[0, 338, -56], [1, 526, 34], [2, 44, -178], [3, 402, -262]];
function figure(p, f, n, x, y) {
  const { points, lines } = FIGURES[n]; if (!inFrame(f, x, y, x + 36, y + 34) || !clearOfHouse(x - 3, y - 3, x + 38, y + 35)) return;
  for (const [a, b] of lines) { const [ax, ay] = points[a], [bx, by] = points[b], len = Math.max(Math.abs(bx - ax), Math.abs(by - ay)); for (let i = 3; i < len - 2; i += 3) p.px(x + ax + ((bx - ax) * i) / len, y + ay + ((by - ay) * i) / len, '#46548f'); }
  points.forEach(([a, b], i) => { p.px(x + a, y + b, '#f4f0ff'); if (i % 3 === 0) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.px(x + a + dx, y + b + dy, '#6c7cc0'); });
}
function constellations(p, f) {
  for (const [n, x, y] of PLACED) figure(p, f, n, x, y);
  tiles(f, 240, 180, 3, 40, (R, x0, y0) => { if (R() > 0.4) return; const n = Math.floor(R() * 4), x = x0 + 20 + Math.floor(R() * 170), y = y0 + 20 + Math.floor(R() * 110); if (y < 80 && (x < -150 || x > 640 || y < -330)) figure(p, f, n, x, y); });
}
/** The chimney's smoke drifts on above today's picture and thins out. */
function smoke(p) { for (const [x, y, r, t] of [[208, -5, 3.4, 0.15], [217, -9, 3, 0.3], [227, -12, 3.2, 0.42], [238, -18, 2.6, 0.55], [247, -24, 2.4, 0.68], [259, -30, 2, 0.8]]) { p.ellipse(x, y, r + 1, r, mix('#474f82', TOP, t)); p.ellipse(x - 1, y - 1, r - 1, r - 1.6, mix('#6b73a4', TOP, t)); } }

export function drawSky(p, f) { air(p, f); stars(p, f); clouds(p, f); constellations(p, f); if (f.top < 0) smoke(p); }
