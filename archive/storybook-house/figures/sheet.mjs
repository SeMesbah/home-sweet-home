// Renders sheet.png (4x), faces.png (10x) and hair.png (his three hairstyles beside the first picture): the figures on a plain sofa in the light of house.mjs.
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { Picture, mix } from '../kit.mjs';
import { drawCouple, drawCat, SPRITES } from './figures.mjs';
const here = (f) => fileURLToPath(new URL(f, import.meta.url));
const O = '#1b0c1c', vel = ['#2c0b20', '#4c122c', '#6e1c34', '#94283a', '#bc4248'];
// The sheet is a window on the big picture: its corner is at (OX, OY) there, so the light falls as in the house.
const OX = 196, OY = 136;
const FLOOR = 64, SEAT = FLOOR - 11, MID = 54;
function scene(him) {
const p = new Picture(152, 72, '#2c1636');
const rr = (x, y, w, h, c, r = 2) => { for (let j = 0; j < h; j++) { const d = Math.min(j, h - 1 - j), cut = d < r ? Math.round(r - Math.sqrt(Math.max(0, r * r - (r - d - 0.5) ** 2))) : 0; p.rect(x + cut, y + j, w - cut * 2, 1, c); } };
const box = (x, y, w, h, c, r = 2) => { rr(x - 1, y - 1, w + 2, h + 2, O, r + 1); rr(x, y, w, h, c, r); p.rect(x + r, y, w - r * 2, 1, mix(c, '#ffd890', 0.35)); p.rect(x + r, y + h - 1, w - r * 2, 1, mix(c, '#140a30', 0.45)); };
p.rect(0, FLOOR - 4, 152, 12, '#63322f'); p.rect(0, FLOOR - 4, 152, 1, '#8a4e36');
const sw = 68, sx = MID - sw / 2;
box(sx + 5, SEAT - 21, sw - 10, 26, vel[2], 8); rr(sx + 9, SEAT - 20, sw - 18, 3, vel[3], 2);
box(sx + 4, SEAT - 1, sw - 8, 10, vel[1], 3); rr(sx + 5, SEAT - 1, sw - 10, 5, vel[3], 2); p.rect(sx + 9, SEAT - 1, sw - 18, 1, vel[4]);
for (const x of [sx, sx + sw - 11]) { box(x, SEAT - 8, 11, 17, vel[2], 5); rr(x + 1, SEAT - 7, 9, 5, vel[3], 3); p.rect(x + 3, SEAT - 6, 5, 1, vel[4]); }
drawCouple(p, MID, SEAT, him);
box(104, 58, 32, 5, '#8c2e38', 1); p.rect(130, 59, 6, 3, '#e6d8b8'); p.rect(107, 58, 1, 5, '#cf9a3c');
drawCat(p, 120, 57);
p.light([0.55, 0.45, 0.62], [
  { x: 250, y: 172, rx: 42, ry: 34, color: '#ffe8cc', power: 0.18 }, { x: 250, y: 202, rx: 110, ry: 30, color: '#ff9c50', power: 0.3 },
  { x: 322, y: 184, rx: 30, ry: 24, color: '#ffc080', power: 0.3 }, { x: 185, y: 180, rx: 120, ry: 100, color: '#ff8a3c', power: 0.7 },
  { x: 250, y: 174, rx: 80, ry: 62, color: '#ffe0b8', power: 0.78 }, { x: 318, y: 195, rx: 42, ry: 34, color: '#ffd8a8', power: 0.45 },
  { x: 316, y: 146, rx: 60, ry: 60, color: '#6a90ff', power: 0.45 },
].map((l) => ({ ...l, x: l.x - OX, y: l.y - OY })));
p.bloom(185 - OX, 176 - OY, 34, 30, '#ff8030', 0.2); p.bloom(250 - OX, 170 - OY, 60, 44, '#ffb070', 0.07);
return p;
}
/** Reads a PNG that kit.mjs has written and undoes its enlargement. */
function readPicture(path, scale) {
  const b = readFileSync(path), w = b.readUInt32BE(16), h = b.readUInt32BE(20), parts = [];
  for (let at = 8; at < b.length; at += b.readUInt32BE(at) + 12) if (b.toString('latin1', at + 4, at + 8) === 'IDAT') parts.push(b.subarray(at + 8, at + 8 + b.readUInt32BE(at)));
  const raw = inflateSync(Buffer.concat(parts)), out = new Picture(w / scale, h / scale);
  for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) { const i = y * scale * (w * 3 + 1) + 1 + x * scale * 3; out.px(x, y, '#' + raw.toString('hex', i, i + 3)); }
  return out;
}
const p = scene();
p.save(here('sheet.png'), 4);
p.crop(here('faces.png'), MID - 21, SEAT - 23, 42, 36, 10);
// hair.png: the couple of the first picture beside his three versions; heads about equally high above, below all at 4x as on the screen
const old = readPicture(here('../../../docs/looks/library/c-storybook-house.png'), 4), people = [SPRITES.HIM_SITS, SPRITES.HIM_SITS_2, SPRITES.HIM_SITS_3].map(scene);
const big = new Picture(1584, 500, '#140a16');
const paste = (from, sx, sy, w, h, at, top, scale) => { for (let y = 0; y < h * scale; y++) for (let x = 0; x < w * scale; x++) big.px(at + x, top + y, from.get(sx + Math.floor(x / scale), sy + Math.floor(y / scale))); };
paste(old, 219, 151, 62, 47, 0, 4, 6); people.forEach((from, n) => paste(from, MID - 24, SEAT - 24, 48, 35, 384 + n * 400, 4, 8));
paste(old, 206, 146, 90, 56, 0, 300, 4); people.forEach((from, n) => paste(from, MID - 45, SEAT - 31, 90, 46, 384 + n * 400, 300, 4));
big.save(here('hair.png'), 1);
// node sheet.mjs 41,43 prints the final colour of that pixel
for (const a of process.argv.slice(2)) if (a.includes(',')) { const [x, y] = a.split(',').map(Number); console.log(a, p.get(x, y)); }
