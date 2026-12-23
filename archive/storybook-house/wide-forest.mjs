// Hills and the forest on both sides of the clearing. Everything keeps clear of 0..480, where the house is painted over it.
import { mix } from './kit.mjs';
import { beside, GROUND, HOUSE, inFrame, tileRandom } from './wide-tools.mjs';

const LEAF = ['#0d1a2c', '#142a3a', '#1e4048', '#2f5c56', '#528066'], EDGE = '#080c1e', BARK = '#1c1424', HILL = '#232d5c', NIGHT = '#0a1022';
const soft = (t) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
const hillTop = (x) => Math.round(172 + Math.sin(x / 29) * 9 + Math.sin(x / 11) * 3);
/** The clearing is flat; further out the ground rises a few pixels. */
export const groundTop = (x) => { const b = beside(x); return GROUND - Math.round(soft((b - 34) / 130) * (6 + Math.sin(x / 41) * 3)); };
/** Leaves, outline and bark of one tree. haze: 0 near, 1 as pale as the hill. dark: how far night has taken it. */
const palette = (haze, dark) => ({ leaf: LEAF.map((c) => mix(mix(c, HILL, haze), NIGHT, dark)), edge: mix(EDGE, HILL, haze * 0.9), bark: mix(BARK, HILL, haze) });

function crown(p, R, c, cx, cy, r) {
  p.ellipse(cx, cy, r + 1, r * 0.85 + 1, c.edge); p.ellipse(cx, cy, r, r * 0.85, c.leaf[1]);
  for (let i = 0; i < r * 3.2; i++) { const a = R() * 6.28, d = Math.sqrt(R()) * (r - 3), x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.85, lit = (-(x - cx) - (y - cy) * 1.5) / r, k = lit > 0.7 ? 3 : lit > 0 ? 2 : lit > -0.7 ? 1 : 0; p.ellipse(x, y, Math.min(3, r / 3), Math.min(2, r / 4), c.leaf[k]); p.rect(x - 1, y - 2, 2, 1, c.leaf[Math.min(4, k + 1)]); }
}
function pine(p, c, cx, base, h, w) {
  p.rect(cx - 1, base - 6, 3, 8, c.bark); const tiers = h < 40 ? 4 : 5;
  for (let t = 0; t < tiers; t++) { const top = base - h + (t * (h - 8)) / tiers, th = h / tiers + 7 * Math.min(1, h / 60), half = w * (0.35 + (0.65 * t) / (tiers - 1)); for (let j = 0; j < th; j++) { const hw = Math.round((half * (j + 1)) / th), y = top + j; p.rect(cx - hw - 1, y, hw * 2 + 3, 1, c.edge); p.rect(cx - hw, y, hw * 2 + 1, 1, c.leaf[1]); p.rect(cx - hw, y, Math.ceil(hw * 0.6), 1, c.leaf[2]); if (j > th - 3) p.rect(cx - hw, y, hw * 2 + 1, 1, c.leaf[0]); if (hw > 1 && j % 2) p.px(cx - hw, y, c.leaf[3]); } }
}
/** A round tree: trunk, one branch and three crowns. */
function round(p, R, c, cx, base, h, r) {
  const w = Math.max(3, Math.round(r / 4)), top = base - h; p.rect(cx - (w >> 1) - 1, top, w + 2, h + 6, c.edge); p.rect(cx - (w >> 1), top, w, h + 6, c.bark); p.rect(cx - (w >> 1), top, 1, h + 6, mix(c.bark, '#6a4a50', 0.35)); p.line(cx, base - h * 0.4, cx + r * 0.6, top + r * 0.2, c.bark);
  crown(p, R, c, cx + r * 0.62, top + r * 0.12, r * 0.68); crown(p, R, c, cx - r * 0.6, top - r * 0.05, r * 0.72); crown(p, R, c, cx, top - r * 0.55, r);
}
function hills(p, f) {
  for (let x = f.left; x < f.left + f.width; x++) {
    const b = beside(x); if (!b) { x = HOUSE.right - 1; continue; } const y = hillTop(x), far = y - Math.round(soft(b / 90) * (13 + Math.sin(x / 47) * 9 + Math.sin(x / 17) * 2));
    if (far < y) { p.rect(x, far, 1, y - far, '#293565'); p.px(x, far, '#384678'); } p.rect(x, y, 1, 60, HILL); p.px(x, y, '#3d4c85');
  }
}
/** The only other light in the valley: a cottage far away, seen through the gap on the left. */
function cottage(p, x) { const y = hillTop(x) + 5; p.rect(x - 5, y - 5, 11, 6, '#141a3a'); for (let i = 0; i < 4; i++) p.rect(x - 6 + i, y - 6 - i, 13 - i * 2, 1, '#1a2146'); p.rect(x + 2, y - 11, 2, 3, '#141a3a'); p.rect(x - 2, y - 4, 2, 2, '#ffc870'); p.px(x - 2, y - 2, '#8a6a58'); p.px(x + 3, y - 14, '#46528a'); p.px(x + 4, y - 16, '#3c4880'); }
/** Walks outwards from both edges of today's picture in steps of w pixels. */
function outwards(f, w, layer, draw) { for (const side of [-1, 1]) for (let n = 0; n * w < 2600; n++) { const near = side < 0 ? -n * w : HOUSE.right + n * w, x0 = side < 0 ? near - w : near; if (inFrame(f, x0 - 60, 0, x0 + w + 60, 1)) draw(tileRandom(side * (n + 1), 0, layer), (t) => Math.round(side < 0 ? near - t : near + t), n * w, side); } }

/** Placed by hand next to the house: [kind, x, base, height, width or radius]. The gaps left and right let the hills show. */
const MID = [['pine', -20, 209, 44, 9], ['pine', -35, 207, 34, 8], ['pine', -80, 208, 40, 9], ['round', -118, 206, 22, 11], ['pine', 499, 209, 40, 9], ['pine', 511, 208, 30, 7], ['pine', 549, 207, 36, 8], ['round', 604, 206, 20, 11]];
const NEAR = [['pine', -92, 218, 82, 14], ['round', -124, 219, 44, 17], ['pine', -109, 220, 54, 12], ['bush', -78, 215, 0, 8], ['bush', -38, 217, 0, 7], ['pine', 562, 218, 96, 15], ['round', 594, 219, 42, 18], ['pine', 578, 221, 56, 12], ['bush', 545, 215, 0, 8], ['bush', 520, 218, 0, 6]];
function plant(p, f, [kind, x, base, h, w], c, i) { if (!inFrame(f, x - w * 2 - 3, base - h - w * 2, x + w * 2 + 3, base + 8)) return; const R = tileRandom(x, i, 9); if (i < 3) { p.rect(x - w, base + 1, w * 2 + 1, 1, '#1e2752'); p.rect(x - w + 3, base + 2, w * 2 + 3, 1, '#1e2752'); } if (kind === 'pine') pine(p, c, x, base, h, w); else if (kind === 'round') round(p, R, c, x, base, h, w); else crown(p, R, c, x, base, w); }

export function drawForest(p, f) {
  if (f.top > GROUND || (f.left >= HOUSE.left && f.left + f.width <= HOUSE.right)) return;
  hills(p, f);
  outwards(f, 9, 10, (R, at, b) => { if (b < 40 || R() > 0.62) return; const x = at(4 + R() * 3), h = 6 + Math.floor(R() * 7), y = hillTop(x) + 3; for (let j = 0; j < h; j++) { const hw = Math.floor(((j % 4) + j / 2) / 3); p.rect(x - hw, y - h + j, hw * 2 + 1, 1, '#1c2550'); } });
  if (inFrame(f, -70, 100, -46, 220)) cottage(p, -57);
  outwards(f, 26, 11, (R, at, b) => { if (b < 130 || R() < 0.22) return; const x = at(R() * 26), tall = R(); plant(p, f, [R() < 0.72 ? 'pine' : 'round', x, 204 + Math.floor(R() * 6), 24 + Math.floor(tall * 26), 7 + Math.round(tall * 4)], palette(0.62, Math.min(0.2, b / 1500)), 1); });
  MID.forEach((t) => plant(p, f, t, palette(0.55, 0), 2));
  outwards(f, 56, 12, (R, at, b) => {
    if (b < 168) return; const gap = R() < 0.27, dark = Math.min(0.42, b / 900), c = palette(0, dark), low = (x) => groundTop(x) + 2;
    if (!gap) { const x = at(10 + R() * 26), kind = R() < 0.6 ? 'pine' : 'round', tall = R(); plant(p, f, [kind, x, low(x), kind === 'pine' ? 62 + Math.floor(tall * 48) : 36 + Math.floor(tall * 22), kind === 'pine' ? 12 + Math.round(tall * 4) : 15 + Math.round(tall * 6)], c, 3); if (R() < 0.6) { const x2 = at(38 + R() * 14); plant(p, f, ['pine', x2, low(x2) + 2, 34 + Math.floor(R() * 24), 10], c, 4); } }
    const x3 = at(R() * 56); plant(p, f, ['bush', x3, low(x3) - 1, 0, 6 + Math.floor(R() * 5)], c, 5);
  });
  NEAR.forEach((t) => plant(p, f, t, palette(0, 0.08), 6));
}
