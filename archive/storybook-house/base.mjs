// Shared ground for every part of the house: size, colours, the floor plan and small drawing helpers.
import { mix, random } from './kit.mjs';
export { mix, random };
export const W = 480, H = 270;

/* ================= floor plan (picture pixels) =================
 * feet    = the line where feet stand.  back = where furniture stands, a little behind that line.
 * x0..x1  = clear inside width (x1 is the first pixel of the wall).  ceil = first pixel under the ceiling. */
export const ROOMS = {
  kitchen: { x0: 44, x1: 124, ceil: 98, feet: 148, back: 145 },
  music: { x0: 44, x1: 124, ceil: 157, feet: 208, back: 205 },
  hall: { x0: 138, x1: 342, ceil: 102, feet: 208, back: 205 },
  computer: { x0: 356, x1: 440, ceil: 157, feet: 208, back: 205 },
  balcony: { x0: 356, x1: 444, ceil: 60, feet: 147, back: 145 },
  attic: { x0: 138, x1: 342, ceil: 19, feet: 92, back: 90 },
};
/** Walls and floors as solid blocks. The two inner walls are 14 thick, so the doorway in them is 14 wide. */
export const WALLS = {
  outerLeft: { x: 37, w: 7, y0: 92, y1: 210 },
  left: { x: 124, w: 14, y0: 80, y1: 210 },
  right: { x: 342, w: 14, y0: 80, y1: 210 },
  outerRight: { x: 440, w: 7, y0: 155, y1: 210 },
};
export const FLOORS = {
  ground: { x: 34, w: 416, y: 210, h: 7 },
  kitchen: { x: 36, w: 88, y: 149, h: 7 },
  attic: { x: 124, w: 232, y: 93, h: 8 },
  balcony: { x: 356, w: 94, y: 148, h: 8 },
};
export const DOORS = [
  { from: 'music', to: 'hall', x0: 124, x1: 138, top: 167, feet: 208 },
  { from: 'hall', to: 'computer', x0: 342, x1: 356, top: 167, feet: 208 },
  { from: 'bridge', to: 'kitchen', x0: 37, x1: 44, top: 107, feet: 148 },
];
/** Ladders: x = left edge, w = width. Stairs: the middle of the steps runs in a straight line from foot to top. */
export const LADDERS = {
  kitchen: { from: 'music', to: 'kitchen', x: 107, w: 11, y0: 208, y1: 148 },
  balcony: { from: 'computer', to: 'balcony', x: 425, w: 11, y0: 208, y1: 147 },
};
export const STAIR = { from: 'hall', to: 'attic', footX: 333, topX: 289, y0: 208, y1: 92, hatch: [280, 301] };
/** Fire, flue and chimney share one middle line. */
export const FIRE_X = 162;
export const SOFA = { x: 216, w: 68, seat: 197 };
export const CAT_BOOKS = { x: 273, w: 32, top: 186 };

/** Outer edge of the main roof at x, and the edge of the space under it. */
export const gableTop = (x) => { const t = Math.min(1, Math.abs(x + 0.5 - 240) / 128); return Math.round(8 + 78 * Math.pow(t, 1.18) - (t > 0.88 ? (t - 0.88) * 46 : 0)); };
export const ROOF_THICK = 11;
export const atticTop = (x) => gableTop(x) + ROOF_THICK;
/** Collar beam between the rafters, 3 high. */
export const COLLAR_Y = 32;
/** First free pixel under rafters and collar beam at x. */
export const atticCeil = (x) => (atticTop(x) + 3 < COLLAR_Y ? COLLAR_Y + 4 : atticTop(x) + 5);

/* ================= colours ================= */
export const O = '#1b0c1c';
export const wood = ['#2a1420', '#44212a', '#63322f', '#8a4e36', '#b8743f'];
export const brass = ['#5c3720', '#96632a', '#cf9a3c', '#f0c766', '#fff0b0'];
export const wine = ['#35101f', '#54162a', '#761f33', '#9c2f3c', '#c04a48'];
export const tile = ['#2a1438', '#46204a', '#66305a', '#8c4668', '#b86c78'];
export const brick = ['#3c1c2c', '#6c2e34', '#8e4438', '#b46a48'];
export const stone = ['#2c2140', '#453252', '#614862', '#856272', '#ab8682'];
export const leaf = ['#0d1a2c', '#142a3a', '#1e4048', '#2f5c56', '#528066'];
export const spines = ['#8c2e38', '#2f6458', '#3a4c88', '#a8742e', '#66346a', '#b45c3c', '#cbb48a', '#4c6038', '#762840', '#2c3862'];

/* ================= helpers, all take the picture first ================= */
export const rr = (p, x, y, w, h, c, r = 2) => { for (let j = 0; j < h; j++) { const d = Math.min(j, h - 1 - j), cut = d < r ? Math.round(r - Math.sqrt(Math.max(0, r * r - (r - d - 0.5) ** 2))) : 0; p.rect(x + cut, y + j, w - cut * 2, 1, c); } };
/** A solid thing with outline, light top edge and dark bottom edge. The outline lies one pixel outside x, y, w, h. */
export const box = (p, x, y, w, h, c, r = 2) => { rr(p, x - 1, y - 1, w + 2, h + 2, O, r + 1); rr(p, x, y, w, h, c, r); p.rect(x + r, y, w - r * 2, 1, mix(c, '#ffd890', 0.35)); p.rect(x + r, y + h - 1, w - r * 2, 1, mix(c, '#140a30', 0.45)); };
export const shade = (p, x, y, a, c = '#0c0618') => { if (x >= 0 && y >= 0 && x < W && y < H) p.px(x, y, mix(p.get(x, y), c, a)); };
export const shadow = (p, cx, cy, rx, ry, a = 0.5) => { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) { const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2; if (d <= 1 && (d < 0.6 || (x + y) % 2)) shade(p, x, y, a); } };

/** A row of books standing on `base` (the first pixel of the board). R is the room's own random.
 * full: for bookcases. Books lean less and the last one fills the rest, so no gap is wider than 2 pixels. */
export function books(p, R, x0, x1, base, hmax, dim = 0, full = false) {
  let x = x0; const lean = full ? 0.25 : 0.4;
  const col = () => mix(spines[Math.floor(R() * spines.length)], '#1c0c1e', dim);
  while (x < x1 - 1) {
    const roll = R();
    if (roll < 0.07 && x < x1 - 9 && !(full && x1 - x === 10)) { let y = base; for (let k = 0; k < 3; k++) { const c = col(), w = 8 - (k % 2); if (y - 3 < base - hmax) break; y -= 3; p.rect(x + (k % 2), y, w, 3, c); p.rect(x + (k % 2), y, w, 1, mix(c, '#ffe0a0', 0.3)); p.px(x + w - 2 + (k % 2), y + 1, '#d8c8a0'); } x += 9; continue; }
    if (roll > 0.95 && x < x1 - Math.ceil(hmax * lean) - 4) { const c = col(); for (let j = 0; j < hmax - 2; j++) { p.rect(x + Math.floor(j * lean), base - 1 - j, 3, 1, c); p.px(x + Math.floor(j * lean), base - 1 - j, mix(c, '#ffe0a0', 0.3)); } x += (full ? Math.floor((hmax - 3) * lean) : Math.ceil(hmax * lean)) + 3; continue; }
    let w = Math.min(x1 - x, 2 + Math.floor(R() * 3)); if (full && x1 - x - w === 1) w++;
    const h = hmax - Math.floor(R() * 4), c = col();
    p.rect(x, base - h, w, h, c); p.rect(x, base - h, 1, h, mix(c, '#ffe0a0', 0.25)); if (w > 2) p.rect(x + w - 1, base - h, 1, h, mix(c, '#12081c', 0.45));
    if (R() < 0.65) { const g = mix(brass[2], '#1c0c1e', dim); p.rect(x, base - h + 2, w, 1, g); if (R() < 0.4) p.rect(x, base - 3, w, 1, g); }
    x += w;
  }
}
/** Outer height of a bookcase, frame included. */
export const caseHeight = (rows, rh) => rows * rh + 3;
/** Bookcase with its whole frame: outer box x, y, w and caseHeight(rows, rh). A thin dark frame and one warm line under each row, so the books are the bright part. */
export function bookcase(p, R, x, y, w, rows, rh, dim = 0) {
  const c = (v) => mix(v, '#1c0c1e', dim), h = caseHeight(rows, rh);
  p.rect(x, y, w, h, O); p.rect(x + 1, y + 1, w - 2, h - 2, c(wood[2])); p.rect(x + 2, y + 2, w - 4, h - 4, '#1a0b18');
  for (let i = 0; i < rows; i++) { const base = y + rh * (i + 1); books(p, R, x + 3, x + w - 3, base, rh - 4, dim, true); p.rect(x + 2, base, w - 4, 1, c(wood[4])); p.rect(x + 2, base + 1, w - 4, 1, c(wood[2])); }
}
/** Bookcase that stands on `base`. */
export const standingCase = (p, R, x, base, w, rows, rh, dim) => bookcase(p, R, x, base - caseHeight(rows, rh), w, rows, rh, dim);
/** A board on two brackets, fixed to the back wall. */
export function board(p, x, y, w) { p.rect(x - 1, y - 1, w + 2, 4, O); p.rect(x, y, w, 1, wood[4]); p.rect(x, y + 1, w, 1, wood[3]); for (const b of [x + 3, x + w - 5]) { p.rect(b, y + 2, 2, 4, wood[3]); p.px(b + 2, y + 2, wood[2]); } }
/** Wall, ceiling moulding and back wall of a room with rounded upper corners. Returns the inside test. */
export function roomShell(p, { x0, x1, ceil, feet }, wall, dots, r) {
  const inside = (i, j) => { if (i < x0 || i >= x1 || j < ceil || j >= feet + 2) return false; if (j >= ceil + r) return true; const cx = i < x0 + r ? x0 + r : i >= x1 - r ? x1 - r - 1 : i; return Math.hypot(i - cx, j - ceil - r) <= r + 0.3; };
  for (let j = ceil; j < feet + 2; j++) for (let i = x0; i < x1; i++) { const at = inside(i, j); p.px(i, j, at ? wall : wood[1]); if (!at && (inside(i, j + 1) || inside(i - 1, j) || inside(i + 1, j))) p.px(i, j, O); else if (!at && (inside(i, j + 2) || inside(i - 2, j) || inside(i + 2, j))) p.px(i, j, wood[4]); }
  for (let j = ceil + 5; j < feet - 10; j += 9) for (let i = x0 + 6 + ((j / 9) & 1) * 5; i < x1 - 4; i += 10) if (inside(i - 1, j - 2) && inside(i + 1, j - 2)) { p.px(i, j, dots); p.px(i - 1, j + 1, dots); p.px(i + 1, j + 1, dots); p.px(i, j + 2, dots); }
  return inside;
}
/** Skirting and floor boards. The boards run from 7 above the feet line to the beam under it. */
export function floorBoards(p, x0, x1, feet, [a, b, c] = ['#5a2e2e', '#673630', '#502830'], deep = 7) {
  const top = feet - deep; p.rect(x0, top - 3, x1 - x0, 1, wood[3]); p.rect(x0, top - 2, x1 - x0, 2, wood[0]);
  for (let y = top; y < feet + 2; y++) for (let x = x0; x < x1; x++) { const row = Math.floor((y - top) / 3); let k = [a, b, c][(row + Math.floor((x + row * 13) / 23)) % 3]; if ((y - top) % 3 === 0) k = mix(k, '#1c0a18', 0.35); if ((x + row * 13) % 23 === 0) k = '#361826'; p.px(x, y, k); }
}
/** Two rails and rungs from y1 (top) to y0 (floor), upright, so it always stands where the plan says. */
export function ladder(p, { x, w, y0, y1 }, over = 7) { for (let y = y1 + 2; y < y0 - 1; y += 5) { p.rect(x, y, w, 2, wood[4]); p.rect(x, y + 2, w, 1, O); } for (const dx of [0, w - 2]) { p.rect(x + dx - 1, y1 - over, 4, y0 - y1 + over, O); p.rect(x + dx, y1 - over, 2, y0 - y1 + over, wood[3]); p.rect(x + dx, y1 - over, 1, y0 - y1 + over, wood[4]); p.px(x + dx, y1 - over, brass[4]); } }
/** Hanging lantern: chain from `from` down to the lamp, y = top of the lamp. */
export function lantern(p, x, from, y, glow = '#ffd07a') { p.rect(x, from, 1, y - from, brass[1]); p.rect(x - 1, y - 1, 3, 1, brass[3]); box(p, x - 3, y, 7, 9, brass[1], 2); p.glowing(() => { rr(p, x - 2, y + 1, 5, 7, glow, 2); p.rect(x, y + 3, 1, 3, '#fff6d0'); }); }
/** A pot with a plant, standing on `base`. */
export function plant(p, R, x, base, w, c, r = 5, flowers = 0) {
  const cx = x + w / 2, cy = base - 8 - r; p.rect(cx - 1, cy, 2, r + 3, '#2c4430'); p.ellipse(cx, cy, r + 2, r + 1, O); p.ellipse(cx, cy, r + 1, r, '#2c6448');
  for (let i = 0; i < r * 5; i++) { const a = R() * 6.28, d = R() * (r - 1), x1 = cx + Math.cos(a) * d * 1.1, y1 = cy + Math.sin(a) * d; p.rect(x1, y1, 2, 1, y1 < cy ? '#6cac64' : '#3f8054'); }
  box(p, x, base - 8, w, 8, c, 2); p.rect(x, base - 8, w, 2, mix(c, '#ffd890', 0.3));
  for (let i = 0; i < flowers; i++) { const fx = Math.round(cx + (i - (flowers - 1) / 2) * 5), fy = Math.round(cy - 2 + (i % 2) * 4); p.rect(fx - 1, fy, 3, 1, '#f0a0b0'); p.rect(fx, fy - 1, 1, 3, '#f0a0b0'); p.px(fx, fy, '#ffe890'); }
}
