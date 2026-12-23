// The ground beyond today's picture: grass, earth that gets darker with depth, stones, roots, mushrooms, lost things.
import { rr } from './base.mjs';
import { mix } from './kit.mjs';
import { groundTop } from './wide-forest.mjs';
import { dither, ink } from './wide-picture.mjs';
import { beside, clearOfHouse, HOUSE, inFrame, nearWater, tiles, tileRandom } from './wide-tools.mjs';

const GRASS = ['#2f5a52', '#244644', '#1c3038'].map(ink), DEPTHS = ['#1a1230', '#181130', '#150f2a', '#130d26', '#100b21', '#0e0a1d', '#0c0819'].map(ink), LAST = DEPTHS.length - 1;
/** 0 at the bottom edge of today's picture, 1 very deep down. */
export const depth = (y) => Math.max(0, Math.min(1, (y - 270) / 560));

function soil(p, f) {
  const right = f.left + f.width, bottom = f.top + f.height, y0 = Math.max(f.top, 204);
  for (let x = f.left; x < right; x++) {
    const inside = x >= HOUSE.left && x < HOUSE.right, top = groundTop(x), wave = Math.sin(x / 19) * 3, bend = Math.sin(x / 53) * 6 + Math.sin(x / 23) * 3;
    for (let y = inside ? Math.max(y0, HOUSE.bottom) : Math.max(y0, top); y < bottom; y++) {
      const d = y - top + wave; if (d < 3) { p.put(x, y, GRASS[Math.max(0, Math.floor(d))]); continue; }
      const t = Math.max(0, Math.min(1, (y + bend - 284) / 560)) * LAST, k = Math.floor(t); p.put(x, y, DEPTHS[Math.min(LAST, k + (t - k > dither(x, y) ? 1 : 0))]);
    }
  }
}
function tufts(p, f) { tiles({ ...f, top: 0, height: 1 }, 7, 400, 20, 4, (R, x0, y0) => { if (y0 || R() > 0.6) return; const x = x0 + Math.floor(R() * 7); if (x > -5 && x < 484) return; const y = groundTop(x), h = 1 + Math.floor(R() * 3); p.rect(x, y - h, 1, h, '#244644'); if (h > 1) { p.px(x, y - h, '#2f5a52'); p.px(x + 1, y - 1, '#1c3038'); } }); }
function stones(p, f) {
  tiles(f, 48, 24, 21, 18, (R, x0, y0) => {
    if (y0 < 192) return; const deep = depth(y0), n = Math.round((9 - deep * 5.5) * (y0 < 288 ? 1 : 0.3 + R() * 0.7));
    for (let i = 0; i < n; i++) {
      const x = x0 + Math.floor(R() * 48), y = y0 + Math.floor(R() * 24), w = 4 + Math.floor(R() * (9 + deep * 6)), h = w > 13 ? 8 : w > 8 ? 6 : 4, tone = R() < 0.5 ? '#2a1e40' : '#241a38';
      if (y < groundTop(x) + 7 || !clearOfHouse(x, y, x + w, y + h) || nearWater(x + w / 2, y)) continue;
      rr(p, x, y, w, h, mix(tone, '#120c22', deep * 0.75), 2); p.rect(x + 2, y, w - 4, 1, mix('#3c2c54', '#1a1230', deep * 0.7));
    }
  });
}
/** One root with thinner side roots; it never reaches 0..480. */
function root(p, R, x, y, dx, n, w, branch = true) {
  for (let i = 0; i < n; i++) { x += dx + Math.sin(i / 4 + w) * 0.6; y += 0.85 + Math.sin(i / 6) * 0.4; if (x > -5 && x < 485) return; const r = w * (1 - i / n) + 0.4; p.ellipse(x, y, r, r, '#341d2e'); p.px(x - r * 0.5, y - r * 0.5, '#5a3a3e'); if (branch && i % 13 === 9) root(p, R, x, y, (R() - 0.5) * 2.2, 10 + Math.floor(R() * 14), w * 0.45, false); }
}
const ROOTS = [[-90, -0.5, 46, 3], [-88, 0.5, 40, 2.4], [-124, 0.4, 44, 3], [-128, -0.7, 38, 2.4], [560, -0.5, 44, 3], [564, 0.6, 50, 3], [594, 0.3, 42, 3], [597, 0.9, 30, 2]];
function roots(p, f) {
  for (const [x, dx, n, w] of ROOTS) if (inFrame(f, x - 70, 210, x + 70, 290)) root(p, tileRandom(x, 0, 22), x, groundTop(x) + 4, dx, n, w);
  tiles({ ...f, top: 0, height: 1 }, 40, 400, 23, 70, (R, x0, y0) => { const x = x0 + Math.floor(R() * 40); if (y0 || beside(x) < 170 || R() < 0.3) return; for (const dx of [-0.6, 0.5]) root(p, R, x, groundTop(x) + 4, dx + R() * 0.4 - 0.2, 24 + Math.floor(R() * 28), 1.8 + R()); });
}
export function mushroom(p, x, y, dim = 0, small = false) { p.rect(x, y, small ? 1 : 2, small ? 3 : 4, mix('#cbbbd0', '#2a1e40', dim)); p.glowing(() => { rr(p, x - (small ? 2 : 3), y - (small ? 2 : 3), small ? 5 : 8, small ? 3 : 4, mix('#58c8b8', '#1a1a3c', dim), small ? 1 : 2); p.px(x - 1, y - (small ? 1 : 2), mix('#d8fff0', '#1a1a3c', dim)); }); }
function mushrooms(p, f) {
  for (const [x, y, dim, small] of [[-46, 251, 0.1, false], [-40, 255, 0.3, true], [534, 262, 0.1, false], [118, 289, 0.25, true], [411, 296, 0.25, false], [418, 300, 0.4, true]]) mushroom(p, x, y, dim, small);
  tiles(f, 150, 74, 24, 10, (R, x0, y0) => { const x = x0 + Math.floor(R() * 140), y = y0 + 10 + Math.floor(R() * 56), dim = 0.3 + depth(y) * 0.35; if (R() > 0.5 || nearWater(x, y) || y < groundTop(x) + 24 || !clearOfHouse(x - 90, y - 24, x + 90, y + 40)) return; mushroom(p, x, y, dim, R() < 0.4); if (R() < 0.6) mushroom(p, x + 6, y + 3, dim + 0.12, true); });
}
export function drawEarth(p, f) { if (f.top + f.height <= 204) return; soil(p, f); tufts(p, f); stones(p, f); roots(p, f); mushrooms(p, f); }
