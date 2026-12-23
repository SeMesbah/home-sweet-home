import { Picture, hud, mix, random } from './kit.mjs';
import { fileURLToPath } from 'node:url';
const here = (f) => fileURLToPath(new URL(f, import.meta.url));
const p = new Picture(480, 270, '#101436');
const R = random(11);
const O = '#1b0c1c';
const wood = ['#2a1420', '#44212a', '#63322f', '#8a4e36', '#b8743f'];
const brass = ['#5c3720', '#96632a', '#cf9a3c', '#f0c766', '#fff0b0'];
const wine = ['#35101f', '#54162a', '#761f33', '#9c2f3c', '#c04a48'];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const rr = (x, y, w, h, c, r = 2) => { for (let j = 0; j < h; j++) { const d = Math.min(j, h - 1 - j), cut = d < r ? Math.round(r - Math.sqrt(Math.max(0, r * r - (r - d - 0.5) ** 2))) : 0; p.rect(x + cut, y + j, w - cut * 2, 1, c); } };
const box = (x, y, w, h, c, r = 2) => { rr(x - 1, y - 1, w + 2, h + 2, O, r + 1); rr(x, y, w, h, c, r); p.rect(x + r, y, w - r * 2, 1, mix(c, '#ffd890', 0.35)); p.rect(x + r, y + h - 1, w - r * 2, 1, mix(c, '#140a30', 0.45)); };
const shade = (x, y, a, c = '#0c0618') => { if (x >= 0 && y >= 0 && x < 480 && y < 270) { const was = p.emit; p.px(x, y, mix(p.get(x, y), c, a)); } };
const shadow = (cx, cy, rx, ry, a = 0.5) => { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) { const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2; if (d <= 1 && (d < 0.6 || (x + y) % 2)) shade(x, y, a); } };

/* ================= night sky ================= */
p.glowing(() => {
  p.gradient(0, 0, 480, 230, '#0b0e2c', '#35477e', 11);
  for (let i = 0; i < 230; i++) { const x = Math.floor(R() * 480), y = Math.floor(R() * 170); p.px(x, y, R() < 0.2 ? '#fff4d8' : R() < 0.5 ? '#9fb0e8' : '#5c6cae'); }
  for (const [x, y] of [[14, 20], [88, 14], [118, 40], [356, 30], [462, 52], [22, 92], [468, 108], [392, 58], [140, 12]]) { p.rect(x - 2, y, 5, 1, '#8d9ede'); p.rect(x, y - 2, 1, 5, '#8d9ede'); p.px(x, y, '#ffffff'); }
  // moon
  p.ellipse(58, 32, 20, 20, '#1d2555'); p.ellipse(58, 32, 16, 16, '#34427e'); p.ellipse(58, 32, 13, 13, '#fbeec6'); p.ellipse(55, 29, 9, 9, '#fffae2'); for (const [x, y, r] of [[63, 37, 3], [52, 38, 2], [64, 27, 1.5]]) p.ellipse(x, y, r, r, '#e2cfa4');
  for (const [x, y, w] of [[18, 42, 38], [34, 46, 46], [392, 40, 40], [414, 44, 52], [96, 24, 26]]) { p.rect(x, y, w, 2, '#2c3766'); p.rect(x + 5, y - 1, w - 14, 1, '#465489'); }
  // far hills
  for (let x = 0; x < 480; x++) { const y = Math.round(172 + Math.sin(x / 29) * 9 + Math.sin(x / 11) * 3); p.rect(x, y, 1, 100, '#232d5c'); p.px(x, y, '#3d4c85'); }
});
/* treetops */
const leaf = ['#0d1a2c', '#142a3a', '#1e4048', '#2f5c56', '#528066'];
function crown(cx, cy, r) {
  p.glowing(() => {
    p.ellipse(cx, cy, r + 1, r * 0.85 + 1, '#080c1e'); p.ellipse(cx, cy, r, r * 0.85, leaf[1]);
    for (let i = 0; i < r * 3.2; i++) { const a = R() * 6.28, d = Math.sqrt(R()) * (r - 3), x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.85, lit = (-(x - cx) - (y - cy) * 1.5) / r; const k = lit > 0.7 ? 3 : lit > 0 ? 2 : lit > -0.7 ? 1 : 0; p.ellipse(x, y, 3, 2, leaf[k]); p.rect(x - 1, y - 2, 2, 1, leaf[Math.min(4, k + 1)]); }
  });
}
const pine = (cx, base, h, w) => p.glowing(() => { p.rect(cx - 1, base - 6, 3, 8, '#1c1424'); const tiers = 5; for (let t = 0; t < tiers; t++) { const top = base - h + t * (h - 8) / tiers, th = h / tiers + 7, half = w * (0.35 + 0.65 * t / (tiers - 1)); for (let j = 0; j < th; j++) { const hw = Math.round(half * (j + 1) / th); p.rect(cx - hw - 1, top + j, hw * 2 + 3, 1, '#080c1e'); p.rect(cx - hw, top + j, hw * 2 + 1, 1, leaf[1]); p.rect(cx - hw, top + j, Math.ceil(hw * 0.6), 1, leaf[2]); if (j > th - 3) p.rect(cx - hw, top + j, hw * 2 + 1, 1, leaf[0]); if (hw > 1 && (j % 2)) p.px(cx - hw, top + j, leaf[3]); } } });
pine(9, 216, 104, 15); pine(26, 222, 46, 12); pine(461, 214, 92, 17); pine(478, 222, 62, 13);
for (const [x, y, r] of [[6, 156, 16], [2, 204, 22], [30, 222, 18], [2, 250, 28], [478, 212, 18], [454, 236, 22], [478, 256, 30]]) crown(x, y, r);

/* ================= books ================= */
const spines = ['#8c2e38', '#2f6458', '#3a4c88', '#a8742e', '#66346a', '#b45c3c', '#cbb48a', '#4c6038', '#762840', '#2c3862'];
function books(x0, x1, base, hmax, dim = 0) {
  let x = x0;
  const col = () => mix(spines[Math.floor(R() * spines.length)], '#1c0c1e', dim);
  while (x < x1 - 1) {
    const roll = R();
    if (roll < 0.07 && x < x1 - 9) { let y = base; for (let k = 0; k < 3; k++) { const c = col(), w = 8 - (k % 2); if (y - 3 < base - hmax) break; y -= 3; p.rect(x + (k % 2), y, w, 3, c); p.rect(x + (k % 2), y, w, 1, mix(c, '#ffe0a0', 0.3)); p.px(x + w - 2 + (k % 2), y + 1, '#d8c8a0'); } x += 9; continue; }
    if (roll > 0.95 && x < x1 - 7) { const c = col(); for (let j = 0; j < hmax - 2; j++) { p.rect(x + Math.floor(j * 0.4), base - 1 - j, 3, 1, c); p.px(x + Math.floor(j * 0.4), base - 1 - j, mix(c, '#ffe0a0', 0.3)); } x += Math.ceil(hmax * 0.4) + 3; continue; }
    const w = Math.min(x1 - x, 2 + Math.floor(R() * 3)), h = hmax - Math.floor(R() * 4), c = col();
    p.rect(x, base - h, w, h, c); p.rect(x, base - h, 1, h, mix(c, '#ffe0a0', 0.25)); if (w > 2) p.rect(x + w - 1, base - h, 1, h, mix(c, '#12081c', 0.45));
    if (R() < 0.65) { const g = mix(brass[2], '#1c0c1e', dim); p.rect(x, base - h + 2, w, 1, g); if (R() < 0.4) p.rect(x, base - 3, w, 1, g); }
    x += w;
  }
}
function shelf(x, y, w, rows, rh, dim = 0) {
  p.rect(x - 2, y - 2, w + 4, rows * rh + 3, O); p.rect(x - 1, y - 1, w + 2, rows * rh + 1, mix(wood[2], '#1c0c1e', dim)); p.rect(x, y, w, rows * rh - 1, '#1a0b18');
  for (let i = 0; i < rows; i++) { const base = y + rh * (i + 1) - 2; books(x + 1, x + w - 1, base, rh - 4, dim); p.rect(x, base, w, 1, mix(wood[4], '#1c0c1e', dim)); p.rect(x, base + 1, w, 1, mix(wood[2], '#1c0c1e', dim)); }
}

/* ================= roofs ================= */
const tile = ['#2a1438', '#46204a', '#66305a', '#8c4668', '#b86c78'];
function shingles(inside, x0, x1, y0, y1) {
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (inside(x, y)) {
    const row = Math.floor(y / 6), v = y - row * 6, u = (((x + (row % 2) * 4) % 8) + 8) % 8, curve = Math.abs(u - 3.5) > 2.4 ? 1 : 0;
    let c = tile[2]; if (v + curve >= 5) c = tile[0]; else if (v + curve === 4) c = tile[1]; else if (v <= 1) c = tile[1]; else if (u === 2 && v === 2) c = tile[3]; if (u === 0) c = tile[1];
    if (!inside(x - 2, y - 2)) c = tile[3];
    p.px(x, y, c);
  }
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (inside(x, y)) { if (!inside(x, y - 1)) { p.px(x, y, tile[4]); p.px(x, y - 1, O); } else if (!inside(x - 1, y) || !inside(x + 1, y)) p.px(x, y, O); }
}
/* chimney, crooked, behind the roof */
const brick = ['#3c1c2c', '#6c2e34', '#8e4438', '#b46a48'];
const chim = [[158, 46, 20], [156, 36, 19], [153, 27, 18], [151, 19, 18]];
for (const [x, y, w] of chim) { const h = y === 46 ? 34 : 10; p.rect(x - 1, y, w + 2, h, O); p.rect(x, y, w, h, brick[1]); for (let j = 1; j < h; j += 4) { p.rect(x, y + j + 2, w, 1, brick[0]); for (let i = (j % 8 ? 2 : 6); i < w - 1; i += 8) p.rect(x + i, y + j - 1, 1, 3, brick[0]); } p.rect(x, y, 2, h, brick[2]); p.rect(x + w - 3, y, 3, h, brick[0]); }
box(148, 15, 24, 5, brick[2], 1); box(153, 9, 6, 5, brick[1], 1); box(162, 10, 6, 4, brick[1], 1);
p.glowing(() => { for (const [x, y, r] of [[160, 5, 4], [170, 2, 5], [182, 4, 4], [192, 2, 3]]) { p.ellipse(x, y, r + 1, r, '#474f82'); p.ellipse(x - 1, y - 1, r - 1, r - 2, '#6b73a4'); } });

/* main gable */
const gableTop = (x) => { const t = Math.min(1, Math.abs(x + 0.5 - 240) / 128); return Math.round(7 + 78 * Math.pow(t, 1.18) - (t > 0.86 ? (t - 0.86) * 62 : 0)); };
shingles((x, y) => x >= 112 && x < 368 && y >= gableTop(x) && y < 86, 110, 370, 2, 86);
/* left wing roof, curled */
const lwTop = (x) => Math.round(90 - 30 * Math.pow(Math.max(0, (x - 30) / 100), 0.7) - (x < 40 ? (40 - x) * 0.6 : 0));
shingles((x, y) => x >= 30 && x < 132 && y >= lwTop(x) && y < 92, 28, 134, 50, 92);
// little dormer lantern on the wing
box(74, 66, 14, 14, wood[2], 6); p.glowing(() => { rr(76, 68, 10, 10, '#ffca6a', 4); p.rect(80, 68, 2, 10, wood[1]); p.rect(76, 73, 10, 1, wood[1]); });
// weathercock moon
p.rect(240, 0, 1, 8, brass[2]); p.glowing(() => { p.ellipse(240, 2, 2.5, 2.5, brass[3]); p.ellipse(242, 1, 2, 2, '#141a40'); });

/* ================= house body ================= */
const stone = ['#2c2140', '#453252', '#614862', '#856272', '#ab8682'];
p.rect(38, 90, 316, 126, O); p.rect(350, 148, 96, 68, O);
p.rect(39, 91, 314, 124, wood[1]); p.rect(352, 149, 92, 66, wood[1]);

/* an arched room opening */
const room = (x, y, w, h, wall, r) => {
  const inside = (i, j, g = 0) => { if (i < x - g || i >= x + w + g || j < y - g || j >= y + h) return false; const cx = i < x + r ? x + r : i >= x + w - r ? x + w - r : i; const cy = j < y + r ? y + r : j; return Math.hypot(i + 0.5 - cx, (j + 0.5 - cy)) <= r + g || (cx === i) && j >= y - g; };
  for (let j = y - 4; j < y + h; j++) for (let i = x - 4; i < x + w + 4; i++) if (inside(i, j, 3)) p.px(i, j, inside(i, j) ? wall : inside(i, j, 1) ? O : inside(i, j, 2) ? wood[3] : wood[4]);
  return inside;
};
const paper = (inside, x, y, w, h, c) => { for (let j = y + 3; j < y + h; j += 9) for (let i = x + 4 + ((j / 9) & 1) * 5; i < x + w - 2; i += 10) if (inside(i, j)) { p.px(i, j, c); p.px(i - 1, j + 1, c); p.px(i + 1, j + 1, c); p.px(i, j + 2, c); } };

/* ---------- attic ---------- */
const attic = (x, y) => x >= 138 && x < 342 && y >= gableTop(x) + 12 && y < 80;
for (let y = 14; y < 84; y++) for (let x = 134; x < 346; x++) {
  if (attic(x, y)) p.px(x, y, '#36213e');
  else if (y < 82 && (attic(x + 3, y) || attic(x - 3, y) || attic(x, y + 3))) p.px(x, y, attic(x + 1, y) || attic(x - 1, y) || attic(x, y + 1) ? O : wood[3]);
}
for (let x = 148; x < 336; x += 11) for (let y = gableTop(x) + 14; y < 79; y += 1) if (attic(x, y)) p.px(x, y, '#2a1832');
// rafters
for (const s of [-1, 1]) { for (let k = 0; k < 3; k++) p.line(240, 27 + k, 240 + s * 70, 79 + k - 12, k === 0 ? wood[3] : wood[1]); }
p.rect(176, 45, 128, 3, wood[2]); p.rect(176, 45, 128, 1, wood[4]); p.rect(176, 48, 128, 1, O);
// attic shelves following the slope
shelf(146, 66, 24, 1, 13, 0.3); shelf(172, 54, 22, 2, 13, 0.3); shelf(310, 66, 26, 1, 13, 0.3); shelf(290, 54, 18, 2, 13, 0.3);
// round window
p.ellipse(252, 49, 20, 20, O); p.ellipse(252, 49, 19, 19, wood[3]); p.ellipse(252, 49, 17, 17, wood[1]); p.ellipse(252, 49, 16, 16, O);
p.glowing(() => { p.ellipse(252, 49, 15, 15, '#27407e'); p.ellipse(250, 46, 11, 10, '#335296'); for (const [x, y] of [[243, 44], [249, 39], [261, 42], [258, 55], [246, 57], [263, 50]]) p.px(x, y, '#dfe6ff'); p.rect(255, 45, 5, 1, '#a9bcf4'); p.rect(257, 43, 1, 5, '#a9bcf4'); p.px(257, 45, '#fff'); p.ellipse(245, 53, 3, 3, '#e8a878'); p.ellipse(244, 52, 1.5, 1.5, '#f8d0a0'); p.line(239, 55, 251, 51, '#f4dcb0'); });
p.rect(251, 34, 2, 30, wood[2]); p.rect(237, 48, 30, 2, wood[2]); for (let a = 0; a < 6.28; a += 0.78) p.px(252 + Math.cos(a) * 18, 49 + Math.sin(a) * 18, brass[3]);
// telescope on a tripod
for (const [dx] of [[-9], [0], [9]]) { p.line(216, 64, 216 + dx, 79, O); p.line(217, 64, 217 + dx, 79, wood[4]); }
for (const [g, c] of [[1, O], [0, brass[2]]]) for (let t = 0; t <= 1; t += 0.03) p.ellipse(204 + t * 28, 70 - t * 16, 2.2 + t * 2 + g, 2.2 + t * 2 + g, c);
p.line(204, 67, 230, 51, brass[4]); p.line(222, 56, 226, 64, brass[0]); p.line(223, 56, 227, 63, brass[0]); p.ellipse(233, 53, 2.5, 4, '#9fd0e8'); p.px(232, 51, '#ffffff'); p.ellipse(202, 72, 2, 2, O); p.ellipse(216, 64, 2.5, 2.5, brass[1]);
// hanging attic lantern + cushion
p.line(284, 48, 284, 57, brass[1]); box(281, 58, 7, 9, brass[1], 2); p.glowing(() => rr(282, 60, 5, 6, '#ffd67c', 2));
box(266, 73, 18, 6, wine[2], 3); p.rect(269, 74, 12, 1, wine[4]); p.sprite(['owwwoowwwo', 'owkkwowkkw', 'orrrrorrrr'], { o: O, w: '#f6ecd4', k: '#a89078', r: '#3a4c88' }, 270, 70); box(186, 75, 13, 3, '#3a4c88', 1); box(187, 72, 11, 2, '#a8742e', 1); box(188, 69, 10, 2, '#2f6458', 1);

/* ---------- kitchen ---------- */
const kit = room(44, 97, 80, 50, '#3c2a42', 14); paper(kit, 44, 97, 80, 50, '#4a3450');
p.rect(52, 109, 66, 2, wood[4]); p.rect(52, 111, 66, 1, O); books(54, 82, 109, 9, 0.25);
for (const [x, c] of [[86, '#7d2a34'], [96, '#3f8a80'], [106, '#cf9a3c']]) { box(x, 102, 7, 7, c, 2); p.rect(x + 1, 101, 5, 1, '#e8dcc4'); }
p.rect(52, 115, 40, 1, brass[2]); for (const [x, c] of [[54, '#e8dcc4'], [64, '#b4483e'], [74, '#3f8a80'], [84, '#cf9a3c']]) { p.rect(x + 2, 116, 1, 2, brass[1]); box(x, 118, 5, 6, c, 1); p.rect(x + 5, 119, 2, 1, c); p.rect(x + 6, 120, 1, 2, c); p.rect(x + 5, 122, 2, 1, c); }
box(48, 133, 72, 14, wood[2], 1); p.rect(46, 131, 76, 3, wood[4]); for (const x of [52, 70, 88, 104]) { box(x, 137, 13, 8, wood[1], 2); p.rect(x + 5, 139, 3, 1, brass[3]); }
for (const x of [112, 118]) { p.line(x, 101, x, 106, '#c0a070'); p.ellipse(x, 109, 2.5, 4, '#4c7a46'); p.ellipse(x - 1, 108, 1, 2, '#7aa85a'); p.px(x, 106, '#c0a070'); }
// stove and kettle
box(94, 126, 22, 5, '#2a2636', 1); p.glowing(() => { for (let x = 98; x < 113; x += 3) p.rect(x, 126, 2, 1, x % 2 ? '#ff8a3c' : '#ffc24a'); });
box(97, 117, 15, 9, '#c07038', 4); p.rect(100, 118, 4, 1, '#ffd090'); p.line(96, 120, 92, 116, '#c07038'); p.line(96, 121, 92, 117, '#8a4428'); p.rect(100, 113, 9, 1, O); p.rect(99, 114, 1, 3, O); p.rect(109, 114, 1, 3, O); p.rect(103, 115, 3, 2, brass[3]);
p.glowing(() => { for (let j = 0; j < 9; j++) p.px(90 + Math.round(Math.sin(j * 0.9) * 2), 114 - j, j < 5 ? '#d8cce0' : '#948aa8'); });
// loaf and jar
box(54, 126, 14, 5, '#c08048', 2); p.px(57, 127, '#f0c080'); p.px(61, 127, '#f0c080'); box(73, 123, 8, 8, '#5a7ca0', 2); p.rect(74, 122, 6, 1, wood[4]);

/* ---------- music corner ---------- */
const mus = room(44, 156, 80, 54, '#2b2448', 16); paper(mus, 44, 156, 80, 54, '#3a3260');
shelf(48, 172, 24, 3, 12, 0.2);
p.rect(44, 204, 80, 6, wood[2]); p.rect(44, 204, 80, 1, wood[4]); for (let x = 52; x < 124; x += 14) p.rect(x, 205, 1, 5, wood[0]);
// gramophone
box(80, 190, 30, 15, wood[2], 2); for (let x = 84; x < 108; x += 4) p.rect(x, 193, 3, 10, spines[(x / 4) % 7 | 0]); p.rect(82, 205, 3, 3, O); p.rect(105, 205, 3, 3, O);
box(83, 182, 24, 8, wood[3], 2); p.rect(84, 186, 22, 1, brass[2]); p.ellipse(95, 181, 11, 2.6, '#100814'); p.ellipse(95, 181, 3, 1, '#d8434e');
const bez = (t) => [(1 - t) ** 2 * 103 + 2 * (1 - t) * t * 111 + t * t * 93, (1 - t) ** 2 * 180 + 2 * (1 - t) * t * 164 + t * t * 167];
for (const [g, c] of [[1, O], [0, brass[2]]]) for (let t = 0; t <= 1; t += 0.03) { const [x, y] = bez(t); p.ellipse(x, y, 0.8 + t * 3 + g, 0.8 + t * 3 + g, c); }
p.ellipse(89, 166, 11, 10, O); p.ellipse(89, 166, 10, 9, brass[3]); for (let a = 0; a < 6.28; a += 0.78) p.line(89, 166, 89 + Math.cos(a) * 9, 166 + Math.sin(a) * 8, brass[2]); p.ellipse(89, 166, 7, 6, brass[1]); p.ellipse(90, 167, 4, 3.5, '#43201c'); p.px(83, 161, '#fff8d0'); p.px(82, 162, '#fff8d0');
p.glowing(() => { const note = (x, y, c) => { p.rect(x, y, 1, 6, c); p.rect(x + 1, y, 2, 1, c); p.px(x + 2, y + 1, c); p.rect(x - 2, y + 5, 3, 2, c); }; note(108, 162, '#ffdc8a'); note(75, 170, '#f0a878'); note(116, 174, '#c8b0f0'); });

/* ---------- arcade corner ---------- */
const arc = room(358, 156, 80, 54, '#1f2448', 16); paper(arc, 358, 156, 80, 54, '#2d3460');
shelf(362, 172, 18, 2, 12, 0.3); books(362, 380, 170, 8, 0.3);
p.rect(358, 204, 80, 6, wood[2]); p.rect(358, 204, 80, 1, wood[4]); for (let x = 366; x < 438; x += 14) p.rect(x, 205, 1, 5, wood[0]);
{ const x = 388, y = 158;
  box(x, y, 28, 49, '#6a2850', 5); p.rect(x + 1, y + 5, 2, 42, '#a04870'); p.rect(x + 24, y + 5, 3, 42, '#45183c');
  p.glowing(() => { rr(x + 4, y + 3, 20, 7, '#ffdc8a', 2); p.ellipse(x + 14, y + 6, 2.5, 2.5, '#7a2a50'); p.ellipse(x + 15, y + 5, 2, 2, '#ffdc8a'); p.px(x + 7, y + 6, '#c05038'); p.px(x + 20, y + 6, '#c05038'); });
  box(x + 3, y + 13, 22, 17, O, 2);
  p.glowing(() => { rr(x + 4, y + 14, 20, 15, '#1d6282', 2); for (const [a, b] of [[6, 17], [11, 16], [21, 20]]) p.px(x + a, y + b, '#d8fff0'); p.ellipse(x + 19, y + 18, 2, 2, '#fff0b0'); p.sprite(['o...o', 'ooooo', 'okoko', '.ooo.'], { o: '#ffb050', k: '#402030' }, x + 8, y + 21); p.rect(x + 4, y + 26, 20, 3, '#48c090'); p.rect(x + 17, y + 23, 3, 3, '#ff6a7a'); });
  box(x - 2, y + 32, 32, 5, wood[3], 1); p.rect(x + 6, y + 28, 1, 5, '#e8e0d0'); p.ellipse(x + 6, y + 28, 2, 2, '#e8505a');
  p.glowing(() => { p.rect(x + 16, y + 33, 3, 2, '#ffc24a'); p.rect(x + 22, y + 33, 3, 2, '#5ad8b0'); });
  box(x + 8, y + 40, 12, 7, wood[1], 1); p.rect(x + 11, y + 42, 1, 3, brass[3]); p.rect(x + 16, y + 42, 1, 3, brass[3]);
}
box(418, 197, 18, 8, '#3f7a80', 4); box(420, 190, 14, 7, '#b4483e', 3); p.px(427, 193, brass[3]); box(366, 198, 17, 7, '#b07c3c', 3);
p.line(428, 156, 428, 164, brass[1]); box(424, 165, 9, 9, brass[1], 4); p.glowing(() => rr(426, 167, 5, 6, '#ffc870', 2));

/* ================= the big room ================= */
p.rect(134, 84, 216, 8, wood[1]);
const big = room(134, 94, 212, 118, '#43203a', 30); paper(big, 134, 94, 212, 118, '#542946');
// wall of books, high
shelf(168, 106, 40, 3, 14, 0.12); shelf(212, 106, 36, 2, 14, 0.18); shelf(252, 106, 36, 2, 14, 0.18); shelf(292, 106, 46, 1, 14, 0.12);
shelf(140, 120, 24, 6, 13, 0.2);
// curved beam
for (let x = 137; x < 344; x++) { const t = (x - 240) / 106, y = Math.round(95 + 9 * t * t * t * t); p.rect(x, y, 1, 4, wood[2]); p.px(x, y, wood[4]); p.px(x, y + 4, O); }
// garland of warm bulbs under the upper shelves
const bulbs = [];
for (let x = 208; x <= 292; x += 8) { const y = 139 + Math.round(Math.sin(((x - 208) % 28) / 28 * Math.PI) * 4); bulbs.push([x, y]); }
for (let i = 1; i < bulbs.length; i++) p.line(bulbs[i - 1][0], bulbs[i - 1][1] - 2, bulbs[i][0], bulbs[i][1] - 2, O);
p.glowing(() => bulbs.forEach(([x, y]) => { p.rect(x - 1, y - 1, 2, 3, '#ffc15a'); p.px(x, y, '#fff6d0'); }));
// arched window on the right
const wcx = 316, wr = 22, wt = 124, wb = 170;
const inW = (x, y, g) => y < wb + g && (y >= wt + wr ? Math.abs(x + 0.5 - wcx) <= wr + g : Math.hypot(x + 0.5 - wcx, y - wt - wr) <= wr + g);
for (let y = wt - 5; y < wb + 4; y++) for (let x = wcx - 28; x < wcx + 28; x++) if (inW(x, y, 4)) p.px(x, y, inW(x, y, 0) ? '#000000' : inW(x, y, 1) ? O : inW(x, y, 3) ? wood[3] : wood[4]);
p.glowing(() => { const sky = new Picture(480, 270); sky.gradient(wcx - wr, wt, wr * 2, wb - wt, '#18214e', '#4668a8', 8); for (let y = wt; y < wb; y++) for (let x = wcx - wr; x < wcx + wr; x++) if (inW(x, y, 0)) p.px(x, y, sky.get(x, y)); for (const [x, y] of [[302, 140], [309, 132], [322, 146], [330, 137], [313, 152], [327, 156], [299, 154]]) p.px(x, y, '#e8edff'); p.ellipse(326, 135, 4, 4, '#fff3cc'); p.ellipse(328, 134, 3, 3, '#27366e'); for (let x = wcx - wr; x < wcx + wr; x++) { const y = 162 + Math.round(Math.sin(x / 4) * 2 + Math.sin(x / 7) * 2); p.rect(x, y, 1, wb - y, '#152248'); } });
p.rect(wcx - 1, wt, 2, wb - wt, wood[2]); p.rect(wcx - wr, 146, wr * 2, 2, wood[2]); box(wcx - 27, wb, 54, 4, wood[3], 1);
for (const s of [-1, 1]) for (let y = 126; y < 182; y++) { const w = y < 156 ? Math.round(11 - (y - 126) * 0.2) : y < 160 ? 5 : Math.round(6 + (y - 160) * 0.2); for (let i = 0; i < w; i++) { const x = wcx + s * (wr + 4 - i); p.px(x, y, i === w - 1 ? wine[0] : wine[[2, 3, 2, 1][i % 4]]); } if (y >= 156 && y < 159) p.rect(wcx + s * (wr + 4) - (s > 0 ? 5 : 0), y, 6, 1, brass[2]); }
// floor
for (let y = 190; y < 212; y++) for (let x = 134; x < 346; x++) { const row = Math.floor((y - 190) / 5); let c = ['#5a2e2e', '#673630', '#502830', '#5e302c'][(row + Math.floor((x + row * 13) / 27)) % 4]; if ((y - 190) % 5 === 0) c = '#2c1420'; else if ((x + row * 13) % 27 === 0) c = '#361826'; p.px(x, y, c); }
p.rect(134, 188, 212, 2, wood[0]); p.rect(134, 187, 212, 1, wood[3]);
// rug
rr(196, 194, 118, 16, wine[1], 7); rr(198, 195, 114, 14, brass[1], 6); rr(200, 196, 110, 12, '#252a54', 5); rr(204, 198, 102, 8, wine[2], 3); for (let x = 210; x < 302; x += 10) { p.px(x, 202, brass[3]); p.px(x - 1, 202, wine[4]); p.px(x + 1, 202, wine[4]); p.px(x, 201, wine[4]); p.px(x, 203, wine[4]); }

/* ---------- spiral stair to the attic, books under it ---------- */
shadow(153, 208, 20, 3, 0.55);
for (let k = 0; k < 4; k++) books(141 + k * 2, 165 - (k % 2) * 3, 208 - k * 6, 6, 0.1);
const niche = room(137, 110, 32, 78, '#26122a', 15);
for (const y of [132, 158]) { p.rect(137, y, 9, 2, wood[2]); books(137, 146, y, 9, 0.35); }
const helix = (y) => (186 - y) / 9 * 0.62 + 0.2;
const step = (i, y) => { const a = helix(y), ex = 153 + Math.cos(a) * 16, back = Math.sin(a) < 0, x0 = Math.round(Math.min(150, ex)), w = Math.round(Math.abs(ex - 153) + 5);
  box(x0, y, w, 3, back ? wood[1] : wood[4], 1); p.rect(x0 + 1, y + 2, w - 2, 1, wood[0]); p.line(ex, y - 11, ex, y - 1, back ? brass[0] : brass[2]); p.rect(Math.round(ex) - 1, y - 13, 2, 2, back ? brass[1] : brass[4]); };
const steps = []; for (let i = 0, y = 188; y > 90; i++, y -= 8) steps.push([i, y]);
steps.filter(([, y]) => Math.sin(helix(y)) < 0).forEach(([i, y]) => step(i, y));
p.rect(151, 82, 5, 108, O); p.rect(152, 82, 3, 108, brass[1]); p.rect(152, 82, 1, 108, brass[3]);
steps.filter(([, y]) => Math.sin(helix(y)) >= 0).forEach(([i, y]) => step(i, y));
for (let y = 186; y > 96; y--) { const a = helix(y), b = helix(y - 1); if (Math.sin(a) >= 0) { p.line(153 + Math.cos(a) * 16, y - 12, 153 + Math.cos(b) * 16, y - 13, brass[3]); } }

/* ---------- fireplace ---------- */
const fx = 185;
box(166, 152, 38, 40, stone[2], 6);
for (let y = 158, r = 0; y < 190; y += 7, r++) { p.rect(166, y, 38, 1, stone[1]); for (let x = 170 + (r % 2) * 6; x < 202; x += 12) { p.rect(x, y, 1, 7, stone[1]); p.rect(x + 2, y + 2, 3, 1, stone[3]); } }
box(163, 150, 44, 5, wood[3], 1);
for (let y = 161; y < 190; y++) for (let x = fx - 14; x <= fx + 14; x++) if (y >= 173 || Math.hypot((x - fx) / 14.5, (y - 173) / 12) <= 1) p.px(x, y, '#160810');
for (let a = 0; a <= 3.15; a += 0.3) { const x = fx - Math.cos(a) * 16, y = 173 - Math.sin(a) * 13.5; p.ellipse(x, y, 2, 2, stone[4]); p.px(x + 1, y + 1, stone[2]); }
p.glowing(() => {
  p.ellipse(fx, 188, 12, 3, '#a8301c');
  const flame = (x, w, h, c) => { for (let j = 0; j < h; j++) { const t = j / h, half = Math.max(0, Math.round((w / 2) * Math.sin(Math.min(1, t * 0.85 + 0.15) * Math.PI) ** 0.8 * (1 - t * 0.35))); const s = Math.round(Math.sin(j * 0.45 + x) * 1.8 * t); p.rect(x - half + s, 187 - j, half * 2 + 1, 1, c); } };
  flame(fx - 5, 10, 17, '#cc401e'); flame(fx + 6, 10, 19, '#cc401e'); flame(fx, 14, 24, '#e05020'); flame(fx - 5, 6, 12, '#f98f20'); flame(fx + 5, 6, 14, '#f98f20'); flame(fx, 10, 18, '#f98f20'); flame(fx, 6, 12, '#ffbe36'); flame(fx, 3, 7, '#fff0a0');
  p.px(178, 166, '#ffb040'); p.px(191, 163, '#ffb040');
});
p.line(175, 185, 196, 189, wood[2]); p.line(175, 186, 196, 190, O); p.line(195, 185, 174, 189, wood[3]);
box(164, 190, 42, 4, stone[2], 1); p.rect(170, 186, 31, 1, brass[3]); for (let x = 170; x <= 200; x += 6) p.rect(x, 184, 1, 6, brass[2]);
// mantle things: clock, candles, books
box(179, 139, 13, 11, wood[2], 5); p.glowing(() => p.ellipse(185, 144, 3.5, 3.5, '#f6e6c0')); p.line(185, 144, 185, 142, O); p.line(185, 144, 187, 145, O);
for (const [x, h] of [[167, 8], [172, 5], [199, 7]]) { p.rect(x, 149 - h, 3, h, '#ecdfc4'); p.rect(x + 2, 149 - h, 1, h, '#b8a088'); p.glowing(() => { p.rect(x, 149 - h - 3, 3, 3, '#ffb648'); p.px(x + 1, 149 - h - 4, '#fff0b0'); p.px(x + 1, 149 - h - 1, '#fff0b0'); }); }
books(193, 198, 149, 7);

/* ---------- sofa ---------- */
const vel = ['#2c0b20', '#4c122c', '#6e1c34', '#94283a', '#bc4248'];
shadow(251, 202, 52, 6, 0.55);
const sx = 205, sw = 92;
box(sx + 7, 154, sw - 14, 34, vel[2], 11); rr(sx + 12, 156, sw - 24, 4, vel[3], 2);
for (let x = sx + 17; x < sx + sw - 14; x += 11) for (const y of [163, 172]) { const xx = x + (y === 172 ? 5 : 0); p.px(xx, y, vel[0]); p.px(xx, y - 1, vel[3]); p.px(xx - 2, y - 2, vel[1]); p.px(xx + 2, y - 2, vel[1]); }
box(sx + 5, 184, sw - 10, 15, vel[1], 4); rr(sx + 6, 184, sw - 12, 7, vel[3], 3); p.rect(sx + 12, 184, sw - 24, 1, vel[4]); for (let x = sx + 9; x < sx + sw - 7; x += 5) p.px(x, 196, brass[3]);
for (const x of [sx, sx + sw - 16]) { box(x, 174, 16, 26, vel[2], 7); rr(x + 1, 175, 14, 8, vel[3], 4); p.rect(x + 4, 176, 7, 1, vel[4]); p.ellipse(x + 8, 188, 4, 4, vel[1]); p.ellipse(x + 8, 188, 2, 2, vel[3]); p.px(x + 8, 188, brass[3]); }
for (const x of [sx + 3, sx + sw - 7]) box(x, 201, 4, 3, brass[2], 1);
// knitted blanket over the back
for (let y = 154; y < 172; y++) for (let x = sx + 8; x < sx + 19; x++) if (y < 170 || x % 2) p.px(x, y, [ '#cf9a3c', '#cf9a3c', '#e8d8b0', '#3f7a70'][Math.floor((y + (x % 2)) / 3) % 4]);

/* ---------- the two readers ---------- */
const A = [
  '.........oooooooooo.........',
  '......oooHHHHHHHhhhooo......',
  '.....oHHHIIIIHHhhhhhhhoo....',
  '....oHHIIIHHhhhhhhhhhhhdo...',
  '...oHIIHHhhhhhhhhhhhhhhhdo..',
  '..oHIHHhhhhhhhhhHHHHhhhhdo..',
  '..oHHhhhhhhhhhdhhhhHHhhhhdo.',
  '.oHHhhhhhhhhddslhhhhhhhhhdo.',
  '.oHhhhhhhhddssllsdhhhhhhhdo.',
  '.oHhhhhddssllsssssddhhhhhdo.',
  '.oHhhhdsllssssssssssddhhhdo.',
  '.oHhhhdsdddssssssssdddshhdo.',
  '.ohhhdssssssssssssssssshhdo.',
  '.ohhhdsweessssssssssweshhdo.',
  '.ohhhdseeessssssssssaeehhdo.',
  '.ohhhdseeessssssssssseehhdo.',
  '.ohhhdbbbbsssssssssbbbbhhdo.',
  '.ohhhhdbbsssmmmmssssbbdhhdo.',
  '.ohHhhdsssssssssssssssdhhdo.',
  '.ohHhhhdSSssssssssSSSdhhhdo.',
  '.ohHhhhhooSSSSSSSSooohhhhdo.',
  '.oHhhhhoYYyooSSooyyyyohhhdo.',
  '.oHhhhoYYyyyyooyyyyyggohhdo.',
  '.oHhhoYYyyyyyyyyyyyyyggohdo.',
  '..oHhoYyyyooooooooooyyggoo..',
  '..ooooooooCCCCqqCCCCoooooo..',
  '...oYyoCCCCiiCqqcCCCCcoygo..',
  '...oyyoCCiiiiCqqccccccogyo..',
  '...osssoCCCCCCqqccccccosSso.',
  '...ossSoCCCiiCqqcccccoossSo.',
  '....ooooccccccqqccccccoooo..',
  '....opppkkkkkkkkkkkkkkpppo..',
  '...opppppppppppppppppppppPo.',
  '...opppppPPPPPooPPPPPppppPo.',
  '....oPppppppPo..oPppppppPo..',
  '....oPpppppPo....oPpppppPo..',
  '....oPPppppPo....oPPppppPo..',
  '....oPPPPPPPo....oPPPPPPPo..',
  '....ozzZzzzzo....ozzZzzzzo..',
  '.....ooooooo......ooooooo...',
].map((r) => r.replace('a', 's'));
p.sprite(A, { o: '#2a0f20', h: '#b4532a', H: '#d2723a', I: '#f4a45e', d: '#80322a', s: '#e3a57c', l: '#f2bd93', S: '#b8705c', e: '#2a1220', w: '#ffffff', b: '#e58272', m: '#9c4446', y: '#f2b632', Y: '#ffd768', g: '#bd7a2a', C: '#3f8a76', c: '#2c6660', i: '#e8d9a0', q: '#1c4248', k: '#f4ead2', p: '#6b2f5c', P: '#46204a', z: '#24101c', Z: '#6a4050' }, 223, 155);
const B = [
  '........ooo..ooo..ooo.......',
  '.....oooHHhooHHhooHhhooo....',
  '....oHHIIhhHHIIhhHHhhHhho...',
  '...oHIIhhhHIhhhhHIhhhhhhho..',
  '..ooHhhhHHhhhhIIhhhhHHhhhoo.',
  '..oHhhHIIhhhHHhhhhHIIhhHhhdo',
  '.oHIhhIhhhhHIhhhhhHhhhhIIhdo',
  '.oIIhhhhHHhhhhhHHhhhhhhhhhdo',
  '.ohhhHHhIhhhhhhIIhhhHHhhhhdo',
  '.ooHhIIhhhhhhhhhhhhHIIhhhdoo',
  '.ohhhhhhddshhddhhsdhhhdhhhdo',
  '.ohhhddssllsddsssssddssdhhdo',
  '..ohdsllsssssssssssssssshdo.',
  '..ohdsdddssssssssssdddsdhoo.',
  '.osodssssssssssssssssssdosso',
  '.osSdsweessssssssssweesdsSso',
  '.osSdseeesssssssssseeesdsso.',
  '..oodseeessssssssssseesdoo..',
  '...odbbbbsssssssssbbbbsdo...',
  '...odsbbsssmmmmsssssbbsdo...',
  '....odssssssssssssssssdo....',
  '.....odSSsssssssssSSSdo.....',
  '......ooooSSSSSSSSoooo......',
  '....oooKKKsssSSsssKKkooo....',
  '...oKKKKKKKssssssKKKKkkko...',
  '..oKKKKKkooooooooooKKkkkko..',
  '..oKkoooooRRRRqqRRRRoooooo..',
  '..ooosoRRRiiRRqrrRRrrrosoo..',
  '..ossSoRRiiiiRqrrrrrrroSsso.',
  '..ojsssoRRRRRRqrrrrrrossSjo.',
  '...ooooorrrrrrqrrrrrroooo...',
  '....onnnxxxxxxxxxxxxxxnnno..',
  '...onnnnnnnnnnnnnnnnnnnnnNo.',
  '...onnnnnNNNNNooNNNNNnnnnNo.',
  '....oNnnnnnnNo..oNnnnnnnNo..',
  '....oNnnnnnNo....oNnnnnnNo..',
  '....oNNnnnnNo....oNNnnnnNo..',
  '....oNNNNNNNo....oNNNNNNNo..',
  '....ozzZzzzzo....ozzZzzzzo..',
  '.....ooooooo......ooooooo...',
];
p.sprite(B, { o: '#0d0610', h: '#1d1416', H: '#3c3048', I: '#6e5c86', d: '#120a10', s: '#a86b48', l: '#c2845c', S: '#7c4838', e: '#140810', w: '#ffffff', b: '#bc584c', m: '#5e2630', K: '#f1ead8', k: '#cbbba8', j: '#ddd0bc', R: '#b4483e', r: '#8a3038', i: '#f0d090', q: '#561c2c', x: '#f4ead2', n: '#2e3d70', N: '#1f2850', z: '#4a2a20', Z: '#8a5a40' }, 248, 155);

/* ---------- little table with mugs and a candle ---------- */
p.rect(249, 210, 4, 4, wood[1]); box(232, 207, 38, 3, wood[3], 1); p.rect(234, 210, 3, 4, wood[1]); p.rect(265, 210, 3, 4, wood[1]);
const mug = (x, y, c) => { box(x, y, 5, 6, c, 1); p.rect(x + 3, y + 1, 2, 4, mix(c, '#140a30', 0.3)); p.rect(x + 5, y + 1, 2, 1, c); p.rect(x + 6, y + 2, 1, 2, c); p.rect(x + 5, y + 4, 2, 1, c); p.rect(x + 1, y, 3, 1, '#4a1e18'); };
mug(233, 201, '#e8dcc4'); mug(264, 201, '#3f8a80'); box(245, 204, 12, 2, '#e8dcc4', 1); p.ellipse(248, 203, 2, 1, '#c8803a'); p.ellipse(253, 203, 2, 1, '#d89a50');
p.glowing(() => { for (const x of [235, 266]) for (let j = 0; j < 6; j++) p.px(x + Math.round(Math.sin(j * 1.1 + x) * 1.2), 198 - j, j < 3 ? '#dccce0' : '#a090b0'); });

/* ---------- cat asleep on a cushion on books ---------- */
shadow(319, 209, 22, 3, 0.6);
const stack = (x, y, w, c) => { box(x, y, w, 4, c, 1); p.rect(x + w - 5, y + 1, 5, 2, '#e6d8b8'); p.rect(x + 3, y, 1, 4, brass[2]); p.rect(x + 6, y, 1, 4, brass[2]); };
stack(302, 205, 36, '#3a4c88'); stack(304, 200, 33, '#2f6a58'); stack(301, 195, 37, '#8c2e38');
box(301, 189, 37, 6, '#c9974a', 3); for (const x of [301, 337]) { p.rect(x, 193, 1, 4, brass[3]); }
const cat = [
  '...oo......oo...................',
  '..ogpo....opGo..................',
  '..oggpoooopGGoooooooooo.........',
  '.oggggggccGGGGcccccccGGGoo......',
  '.ogggggccccGGcccccccGGGGGGoo....',
  'ogggggccccccccccccccGGGGGGcco...',
  'oggggcccccccccccccccccGGGccccoo.',
  'occcccccccccccccccccccccccccccco',
  'occkkkccccckkkcccccccccccccccCco',
  'oCbbccccpcccccbbcccccccccccccCco',
  'oCbbcccckkkcccbbccccccccccccGGco',
  '.oCccccccccccccccccoooooooGGGGo.',
  '..ooCCCCccccCCCCooocggGGGGggoo..',
  '....oooooooooooocccoogggggoo....',
  '..............oooooooooooo......',
];
p.sprite(cat, { o: '#241426', c: '#f6ecd8', C: '#cfbcb4', g: '#5a5262', G: '#4a4254', k: '#3a2030', p: '#e58a86', b: '#eaa098' }, 303, 176);
// tail hanging over the books
p.sprite(['ooooo.', 'oGGGGo', '.ooGGo', '..oGgo', '..oGGo', '..ogGo', '.oGGo.', '.occo.', '..oo..'], { o: '#241426', g: '#5a5262', G: '#4a4254', c: '#f6ecd8' }, 331, 186);
p.sprite(['.ooo.', 'occco', '.ooo.'], { o: '#241426', c: '#f6ecd8' }, 311, 189);
p.glowing(() => { p.sprite(['zzz', '.z.', 'zzz'], { z: '#f0e8ff' }, 334, 180); p.sprite(['zzzz', '..z.', '.z..', 'zzzz'], { z: '#d8d0f8' }, 339, 172); });

/* ================= balcony ================= */
// door into the big room
box(354, 108, 20, 20, wood[2], 9); p.rect(353, 118, 22, 30, O); p.rect(354, 118, 20, 30, wood[2]); p.rect(354, 118, 1, 30, wood[4]); p.rect(357, 136, 14, 9, wood[1]); p.glowing(() => { rr(357, 112, 14, 21, '#e89a4c', 6); p.rect(363, 112, 2, 22, wood[1]); p.rect(357, 123, 14, 1, wood[1]); }); p.px(359, 138, brass[4]);
box(348, 148, 100, 6, wood[3], 2); for (let x = 356; x < 448; x += 12) p.rect(x, 149, 1, 5, wood[1]);
for (const x of [372, 428]) for (let k = 0; k < 4; k++) p.line(x + k, 154, x - 16 + k, 156, wood[1]);
// awning
for (let x = 348; x < 412; x++) { const y = 98 + Math.round((x - 348) * 0.12), s = Math.floor((x - 348) / 8) % 2; p.rect(x, y, 1, 7 + Math.round(Math.sin(((x - 348) % 8) / 8 * Math.PI) * 3), s ? '#d8b87c' : wine[3]); p.px(x, y - 1, O); p.px(x, y, s ? '#f4dca0' : wine[4]); p.px(x, y + 7 + Math.round(Math.sin(((x - 348) % 8) / 8 * Math.PI) * 3), O); }
const pot = (x, y, w, c) => { for (const [dx, dy, r] of [[2, -4, 4], [w - 3, -5, 4], [w / 2, -9, 5]]) { p.ellipse(x + dx, y + dy, r + 1, r, O); p.ellipse(x + dx, y + dy, r, r - 1, '#2c6448'); p.ellipse(x + dx - 1, y + dy - 1, r - 2, r - 2, '#54905c'); } box(x, y - 2, w, 9, c, 2); p.rect(x, y - 2, w, 2, mix(c, '#ffd890', 0.3)); };
pot(378, 141, 13, '#a8583c'); pot(431, 141, 14, '#a8583c'); pot(396, 143, 9, '#5a6ca0');
for (const [x, y] of [[381, 127], [398, 133], [440, 130], [434, 134]]) { p.glowing(() => { p.rect(x - 1, y, 3, 1, '#f0a0b0'); p.rect(x, y - 1, 1, 3, '#f0a0b0'); p.px(x, y, '#ffe890'); }); }
const bush = (cx, cy, r) => { p.ellipse(cx, cy, r + 1, r + 1, O); p.ellipse(cx, cy, r, r, '#2c6448'); for (let i = 0; i < r * 4; i++) { const a = R() * 6.28, d = R() * (r - 1), x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d; p.rect(x, y, 2, 1, y < cy ? '#6cac64' : '#3f8054'); } };
// a stool with an open book
box(409, 137, 16, 3, wood[4], 1); p.rect(411, 140, 2, 8, wood[2]); p.rect(421, 140, 2, 8, wood[2]); p.sprite(['owwwoowwwo', 'owkkwowkkw', 'orrrrorrrr'], { o: O, w: '#f6ecd4', k: '#a89078', r: '#8a2c3a' }, 412, 134);
// railing
p.rect(348, 133, 26, 1, O); p.rect(374, 135, 74, 2, brass[1]); p.rect(374, 134, 74, 1, brass[3]); for (let x = 376; x < 448; x += 8) { p.rect(x, 137, 1, 11, brass[1]); p.px(x, 141, brass[3]); }
for (const [x, y, r] of [[384, 129, 6], [437, 128, 7], [401, 134, 4]]) bush(x, y, r);
pot(378, 141, 13, '#a8583c'); pot(431, 141, 14, '#a8583c');
for (const [x, y] of [[381, 126], [387, 131], [440, 125], [434, 131]]) p.glowing(() => { p.rect(x - 1, y, 3, 1, '#f0a0b0'); p.rect(x, y - 1, 1, 3, '#f0a0b0'); p.px(x, y, '#ffe890'); });
// lantern string from roof to post
p.rect(445, 104, 2, 44, wood[2]); p.rect(445, 104, 1, 44, wood[4]); p.ellipse(446, 102, 2.5, 2.5, brass[3]);
const lanterns = [];
for (let i = 1; i <= 3; i++) { const x = 368 + i * 20, y = 103 + Math.round(Math.sin(i / 4 * Math.PI) * 9); lanterns.push([x, y + 6]); }
let prev = [368, 101]; for (let i = 1; i <= 20; i++) { const x = 368 + i * 3.9, y = 101 + Math.sin(i / 20 * Math.PI) * 11 + i * 0.1; p.line(prev[0], prev[1], x, y, O); prev = [x, y]; }
lanterns.forEach(([x, y], i) => { p.rect(x - 2, y - 2, 5, 1, brass[1]); p.glowing(() => { rr(x - 3, y - 1, 7, 8, ['#ffb858', '#f07a58', '#ffd878'][i], 3); p.rect(x - 1, y + 1, 2, 4, '#fff0c0'); }); p.rect(x - 2, y + 7, 5, 1, brass[1]); });

/* ---------- bridge to the left tree, with a lamp ---------- */
for (let x = 0; x < 40; x++) { const y = 146 + Math.round(Math.sin(x / 40 * Math.PI) * 3); if (x % 6 !== 5) { p.rect(x, y, 1, 4, wood[3]); p.px(x, y, wood[4]); p.px(x, y + 4, O); } const h = 134 + Math.round(Math.sin(x / 40 * Math.PI) * 7); p.px(x, h, '#c09060'); p.px(x, h + 1, O); if (x % 12 === 3) p.line(x, h, x, y, '#8a6448'); }
box(5, 118, 4, 28, wood[2], 1); p.glowing(() => rr(3, 109, 8, 9, '#ffcc70', 3)); p.rect(2, 108, 10, 1, brass[1]); p.rect(6, 111, 2, 5, '#fff4c8');
// ladder from kitchen down to the music corner, outside wall
const ladder = (x, y0, y1) => { for (let y = y0 + 3; y < y1; y += 5) { p.rect(x, y, 9, 1, wood[4]); p.rect(x, y + 1, 9, 1, O); } for (const dx of [0, 8]) { p.rect(x + dx, y0, 2, y1 - y0, wood[3]); p.px(x + dx, y0, brass[4]); p.rect(x + dx + 2, y0, 1, y1 - y0, O); } };
ladder(114, 134, 205);
ladder(355, 176, 205);

/* posts, curved braces and floor beams */
const beam = (x, y, w, h = 6) => { p.rect(x, y - 1, w, h + 2, O); p.rect(x, y, w, h, wood[2]); p.rect(x, y, w, 1, wood[4]); p.rect(x, y + 1, w, 1, wood[3]); p.rect(x, y + h - 1, w, 1, wood[1]); for (let i = x + 4; i < x + w - 3; i += 24) { p.rect(i, y + 2, 2, 2, brass[1]); p.px(i, y + 2, brass[3]); } };
const post = (x, y, h) => { p.rect(x - 1, y, 8, h, O); p.rect(x, y, 6, h, wood[2]); p.rect(x + 1, y, 1, h, wood[4]); p.rect(x + 4, y, 2, h, wood[1]); };
const brace = (x, y, s) => { for (let j = 0; j < 12; j++) { const w = Math.round(12 - Math.sqrt(144 - (12 - j) ** 2)) ; const len = Math.max(2, Math.round(11 * (1 - j / 11) ** 2) + 1); p.rect(s > 0 ? x : x - len + 1, y + j, len, 1, wood[2]); p.px(s > 0 ? x + len - 1 : x - len + 1, y + j, wood[4]); } };
post(37, 92, 124); post(126, 90, 126); post(347, 90, 126); post(440, 154, 62);
beam(36, 149, 94); beam(126, 84, 228, 7); beam(34, 210, 418, 7);
for (const [x, y] of [[43, 155], [43, 92]]) brace(x, y, 1); brace(125, 155, -1); brace(125, 96, -1); brace(353, 155, 1); brace(439, 160, -1); brace(133, 91, 1); brace(346, 91, -1);
// hatch and short ladder into attic
ladder(318, 68, 85);

/* ivy on the posts and eaves */
const ivy = (x, y, n, dy, dx = 0) => { for (let i = 0; i < n; i++) { const X = x + dx * i + Math.sin(i / 3) * 2.2, Y = y + dy * i; p.px(X, Y, '#1e4038'); if (i % 2 === 0) { const s = i % 4 ? 2 : -2; p.ellipse(X + s, Y, 2, 1.5, '#142c2c'); p.ellipse(X + s, Y - 1, 1.5, 1, i % 6 ? '#3c7050' : '#6aa064'); } } };
ivy(39, 92, 60, 1); ivy(33, 90, 40, 0.05, 1.3); ivy(444, 156, 52, 1); ivy(129, 92, 22, 1); ivy(114, 62, 30, 0.85, 0.3); ivy(350, 152, 16, 0.4, 1); ivy(366, 80, 14, 0.6, -0.5);

/* ================= foundation: roots and a book cellar ================= */
p.rect(0, 217, 480, 53, '#1a1230');
for (let y = 217; y < 270; y++) for (let x = 0; x < 480; x++) { const d = y - 217 + Math.sin(x / 19) * 3; if (d < 3) p.px(x, y, ['#2f5a52', '#244644', '#1c3038'][Math.max(0, Math.floor(d))]); }
for (let i = 0; i < 170; i++) { const x = Math.floor(R() * 480), y = 224 + Math.floor(R() * 46), w = 4 + Math.floor(R() * 9); rr(x, y, w, 4 + (w > 8 ? 2 : 0), R() < 0.5 ? '#2a1e40' : '#241a38', 2); p.rect(x + 2, y, w - 4, 1, '#3c2c54'); }
// stone footing under the house
for (let x = 36; x < 450; x += 18) { box(x + (x % 36 ? 1 : 0), 219, 15, 5, stone[x % 36 ? 1 : 2], 2); }
for (let x = 44; x < 440; x += 37) p.line(x, 218, x + 3, 218, '#3f7a58');
// cellars
const cellar = (x, y, w, h) => { const c = room(x, y, w, h, '#20112a', 13); return c; };
for (const [x, w] of [[54, 88], [338, 90]]) { cellar(x, 231, w, 36); shelf(x + 8, 238, w - 34, 2, 13, 0.3); p.rect(x, 264, w, 3, wood[1]); p.rect(x, 264, w, 1, wood[3]); }
box(123, 252, 15, 12, wood[2], 3); p.rect(123, 255, 15, 1, brass[1]); p.rect(123, 260, 15, 1, brass[1]);
for (const [y, x, w, c] of [[261, 405, 19, '#8c2e38'], [257, 407, 16, '#3a4c88'], [253, 406, 17, '#a8742e'], [249, 409, 13, '#2f6458']]) { box(x, y, w, 3, c, 1); p.rect(x + w - 4, y + 1, 3, 1, '#e6d8b8'); }
const lamp = (x, y) => { p.line(x, y - 8, x, y - 2, brass[1]); box(x - 3, y - 2, 7, 9, brass[1], 2); p.glowing(() => { rr(x - 2, y, 5, 6, '#ffc460', 2); p.px(x, y + 2, '#fff4c0'); }); };
lamp(129, 240); lamp(414, 238);
// roots
const root = (x, y, dx, n, w) => { for (let i = 0; i < n; i++) { x += dx + Math.sin(i / 4) * 0.7; y += 0.8 + Math.sin(i / 6) * 0.5; const r = w * (1 - i / n) + 0.5; p.ellipse(x, y, r, r, '#3a2030'); p.px(x - r * 0.5, y - r * 0.5, '#6a4440'); } };
root(40, 216, -0.9, 46, 4); root(48, 218, 0.1, 44, 2.5); root(150, 217, 0.5, 30, 3); root(326, 217, -0.4, 34, 3); root(442, 216, 0.7, 46, 4); root(434, 218, -0.1, 40, 2);
// glow mushrooms
for (const [x, y] of [[150, 258], [158, 262], [326, 256], [20, 262], [463, 250], [333, 262]]) { p.rect(x, y, 2, 4, '#cbbbd0'); p.glowing(() => { rr(x - 3, y - 3, 8, 4, '#58c8b8', 2); p.px(x - 1, y - 2, '#d8fff0'); }); }

/* ================= light ================= */
p.light([0.55, 0.45, 0.62], [
  { x: 250, y: 172, rx: 42, ry: 34, color: '#ffe8cc', power: 0.18 },
  { x: 250, y: 202, rx: 110, ry: 30, color: '#ff9c50', power: 0.3 },
  { x: 322, y: 184, rx: 30, ry: 24, color: '#ffc080', power: 0.3 },
  { x: 185, y: 180, rx: 120, ry: 100, color: '#ff8a3c', power: 0.7 },
  { x: 250, y: 174, rx: 80, ry: 62, color: '#ffe0b8', power: 0.78 },
  { x: 318, y: 195, rx: 42, ry: 34, color: '#ffd8a8', power: 0.45 },
  { x: 316, y: 146, rx: 60, ry: 60, color: '#6a90ff', power: 0.45 },
  { x: 240, y: 115, rx: 110, ry: 50, color: '#e8a068', power: 0.35 },
  { x: 252, y: 50, rx: 60, ry: 45, color: '#7890e8', power: 0.45 },
  { x: 284, y: 62, rx: 70, ry: 40, color: '#ffc070', power: 0.55 },
  { x: 180, y: 70, rx: 50, ry: 35, color: '#e09060', power: 0.3 },
  { x: 100, y: 122, rx: 60, ry: 44, color: '#ffb060', power: 0.55 },
  { x: 92, y: 180, rx: 54, ry: 44, color: '#f0b078', power: 0.5 },
  { x: 402, y: 178, rx: 46, ry: 40, color: '#70c0d8', power: 0.45 },
  { x: 428, y: 172, rx: 40, ry: 36, color: '#ffb060', power: 0.4 },
  { x: 366, y: 128, rx: 44, ry: 38, color: '#ffb060', power: 0.6 },
  { x: 410, y: 122, rx: 56, ry: 40, color: '#ffc080', power: 0.55 },
  { x: 129, y: 244, rx: 48, ry: 34, color: '#ffa850', power: 0.75 },
  { x: 414, y: 244, rx: 48, ry: 34, color: '#ffa850', power: 0.75 },
  { x: 8, y: 120, rx: 36, ry: 40, color: '#ffc070', power: 0.6 },
  { x: 58, y: 40, rx: 200, ry: 150, color: '#7088d8', power: 0.25 },
]);
p.bloom(185, 176, 34, 30, '#ff8030', 0.2); p.bloom(250, 170, 60, 44, '#ffb070', 0.07);
for (const [x, y] of bulbs) p.bloom(x, y, 6, 6, '#ffb850', 0.3, 3);
for (const [x, y] of lanterns) p.bloom(x, y + 3, 12, 12, '#ffa850', 0.3, 4);
p.bloom(7, 113, 14, 14, '#ffb850', 0.3); p.bloom(58, 32, 34, 34, '#c0c8ff', 0.18); p.bloom(80, 73, 14, 14, '#ffb850', 0.3); p.bloom(284, 63, 16, 16, '#ffb850', 0.3); p.bloom(402, 178, 22, 20, '#50c0d8', 0.16); p.bloom(129, 243, 14, 14, '#ffb850', 0.3); p.bloom(414, 241, 14, 14, '#ffb850', 0.3);
hud(p, { panel: '#2a1224', edge: '#0e0610', line: '#96632a', ink: '#fff0cc', accent: '#f0c766' });
p.save(here('mock.png'));
p.crop(here('c-mid.png'), 160, 130, 180, 86, 7);
p.crop(here('c-top.png'), 100, 0, 250, 90, 5);
p.crop(here('c-left.png'), 0, 90, 160, 130, 5);
p.crop(here('c-right.png'), 320, 90, 160, 130, 5);
