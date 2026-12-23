// Night sky, hills, trees and the rope bridge that arrives at the kitchen door.
import { box, brass, leaf, O, random, ROOMS, rr, wood } from './base.mjs';

function sky(p, R) {
  p.gradient(0, 0, 480, 230, '#0b0e2c', '#35477e', 11);
  for (let i = 0; i < 230; i++) { const x = Math.floor(R() * 480), y = Math.floor(R() * 170); p.px(x, y, R() < 0.2 ? '#fff4d8' : R() < 0.5 ? '#9fb0e8' : '#5c6cae'); }
  for (const [x, y] of [[14, 20], [88, 14], [118, 40], [350, 26], [462, 52], [22, 92], [456, 118], [392, 58], [120, 12], [420, 74]]) { p.rect(x - 2, y, 5, 1, '#8d9ede'); p.rect(x, y - 2, 1, 5, '#8d9ede'); p.px(x, y, '#ffffff'); }
}
function moon(p) {
  p.ellipse(58, 32, 20, 20, '#1d2555'); p.ellipse(58, 32, 16, 16, '#34427e'); p.ellipse(58, 32, 13, 13, '#fbeec6'); p.ellipse(55, 29, 9, 9, '#fffae2');
  for (const [x, y, r] of [[63, 37, 3], [52, 38, 2], [64, 27, 1.5]]) p.ellipse(x, y, r, r, '#e2cfa4');
  for (const [x, y, w] of [[18, 42, 38], [34, 46, 46], [392, 40, 40], [414, 44, 52], [96, 24, 26]]) { p.rect(x, y, w, 2, '#2c3766'); p.rect(x + 5, y - 1, w - 14, 1, '#465489'); }
}
function hills(p) { for (let x = 0; x < 480; x++) { const y = Math.round(172 + Math.sin(x / 29) * 9 + Math.sin(x / 11) * 3); p.rect(x, y, 1, 100, '#232d5c'); p.px(x, y, '#3d4c85'); } }
function crown(p, R, cx, cy, r) {
  p.ellipse(cx, cy, r + 1, r * 0.85 + 1, '#080c1e'); p.ellipse(cx, cy, r, r * 0.85, leaf[1]);
  for (let i = 0; i < r * 3.2; i++) { const a = R() * 6.28, d = Math.sqrt(R()) * (r - 3), x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.85, lit = (-(x - cx) - (y - cy) * 1.5) / r; const k = lit > 0.7 ? 3 : lit > 0 ? 2 : lit > -0.7 ? 1 : 0; p.ellipse(x, y, 3, 2, leaf[k]); p.rect(x - 1, y - 2, 2, 1, leaf[Math.min(4, k + 1)]); }
}
function pine(p, cx, base, h, w) {
  p.rect(cx - 1, base - 6, 3, 8, '#1c1424'); const tiers = 5;
  for (let t = 0; t < tiers; t++) { const top = base - h + t * (h - 8) / tiers, th = h / tiers + 7, half = w * (0.35 + 0.65 * t / (tiers - 1)); for (let j = 0; j < th; j++) { const hw = Math.round(half * (j + 1) / th); p.rect(cx - hw - 1, top + j, hw * 2 + 3, 1, '#080c1e'); p.rect(cx - hw, top + j, hw * 2 + 1, 1, leaf[1]); p.rect(cx - hw, top + j, Math.ceil(hw * 0.6), 1, leaf[2]); if (j > th - 3) p.rect(cx - hw, top + j, hw * 2 + 1, 1, leaf[0]); if (hw > 1 && (j % 2)) p.px(cx - hw, top + j, leaf[3]); } }
}
/** Rope bridge from the big tree. Its planks lie on the kitchen's feet line and end on a small landing. */
function bridge(p) {
  const deck = ROOMS.kitchen.feet + 1, end = 27;
  // tree trunk that carries the far end, and its lamp
  p.rect(1, 143, 12, 74, O); p.rect(2, 143, 10, 74, wood[0]); p.rect(3, 143, 3, 74, wood[1]);
  for (let x = 6; x < end; x++) { const s = Math.sin((x - 6) / (end - 6) * Math.PI), y = deck + Math.round(s * 3); if (x % 5) { p.rect(x, y, 1, 3, wood[3]); p.px(x, y, wood[4]); p.px(x, y + 3, O); } const h = 136 + Math.round(s * 5); p.px(x, h, '#c09060'); p.px(x, h + 1, O); if (x % 7 === 2) p.line(x, h, x, y, '#8a6448'); }
  p.rect(25, 134, 4, deck - 133, O); p.rect(26, 135, 2, deck - 135, wood[3]); p.rect(26, 135, 1, deck - 135, wood[4]); // rope post on the landing
  box(p, 4, 118, 4, 31, wood[2], 1); p.rect(1, 108, 10, 1, brass[1]); p.glowing(() => { rr(p, 2, 109, 8, 9, '#ffcc70', 3); p.rect(5, 111, 2, 5, '#fff4c8'); });
}
export function drawBehind(p) {
  const R = random(11);
  p.glowing(() => { sky(p, R); moon(p); hills(p); for (const [x, b, h, w] of [[9, 216, 104, 15], [26, 222, 46, 12], [462, 214, 92, 15], [478, 222, 62, 13]]) pine(p, x, b, h, w); });
  bridge(p);
  p.glowing(() => { for (const [x, y, r] of [[1, 176, 14], [2, 206, 21], [30, 222, 18], [2, 250, 28], [478, 212, 18], [458, 236, 20], [478, 256, 30]]) crown(p, R, x, y, r); });
}
export const lights = [
  { room: 'outside', name: 'moonlight', x: 58, y: 40, rx: 200, ry: 150, color: '#7088d8', power: 0.25 },
  { room: 'outside', name: 'moon', x: 58, y: 32, rx: 1, ry: 1, color: '#c0c8ff', power: 0, bloom: [34, 0.18] },
  { room: 'outside', name: 'bridge lamp', x: 6, y: 113, rx: 38, ry: 42, color: '#ffc070', power: 0.6, bloom: [14, 0.3], glow: '#ffb850' },
];
