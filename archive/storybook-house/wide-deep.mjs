// Very deep down, only phones and tall windows get here: a stream falls into a small cave with a lake and crystals.
import { drawFall, drawStream, LEVEL, WATER } from './wide-stream.mjs';
import { nearWater, tileRandom, tiles } from './wide-tools.mjs';

const CAVE = { x0: 106, x1: 374, mid: 240, level: LEVEL };
const PURPLE = ['#322a70', '#5a4cae', '#8c7cdc', '#d4caff'], TEAL = ['#1a4458', '#2c7484', '#54b0ac', '#c4f4e4'];
const caveTop = (x) => { const u = (x - CAVE.mid) / 134; return Math.round(690 - 62 * Math.max(0, 1 - u * u) ** 0.6 + Math.sin(x / 9) * 2.4 + Math.sin(x / 4.3) * 1.3); };
const caveFloor = (x) => { const k = Math.max(0, Math.min(1, (1 - Math.abs(x - 244) / 82) * 2.4)), u = Math.abs(x - CAVE.mid) / 134; return Math.round(706 - 14 * Math.max(0, u - 0.7) / 0.3 + 22 * k * k * (3 - 2 * k) + Math.sin(x / 7) * 1.2); };
function crystal(p, x, base, h, w, lean, c) {
  for (let j = 0; j < h; j++) { const tip = Math.max(0, j - (h - w)), half = Math.max(0, (w - tip) / 2), at = x + lean * j, l = Math.round(at - half), r = Math.round(at + half); p.rect(l - 1, base - j, r - l + 3, 1, '#0a0718'); }
  for (let j = 0; j < h; j++) { const tip = Math.max(0, j - (h - w)), half = Math.max(0, (w - tip) / 2), at = x + lean * j, l = Math.round(at - half), r = Math.round(at + half); p.rect(l, base - j, r - l + 1, 1, c[1]); p.rect(Math.round(at), base - j, r - Math.round(at) + 1, 1, c[0]); p.px(l, base - j, c[2]); if (j === h - w || j === h - 1) p.px(l, base - j, c[3]); }
}
export const cluster = (p, x, base, c, size = 1) => p.glowing(() => { for (const [dx, h, w, lean] of [[-5, 9, 3, -0.45], [6, 11, 3, 0.4], [-1, 17, 5, -0.08], [3, 8, 3, 0.15]]) crystal(p, x + dx * size, base, Math.round(h * size), Math.max(2, Math.round(w * size)), lean, c); });

function cave(p) {
  for (let x = CAVE.x0; x <= CAVE.x1; x++) { const top = caveTop(x), floor = caveFloor(x); if (floor - top < 3) continue; p.rect(x, top - 2, 1, floor - top + 4, '#070410'); p.rect(x, top, 1, floor - top, '#0f0c26'); p.px(x, top - 2, '#33284c'); p.px(x, floor, '#4a3a62'); p.px(x, floor + 1, '#33284c'); }
  const R = tileRandom(3, 3, 41);
  for (let i = 0; i < 34; i++) { const x = 130 + R() * 220, y = caveTop(x) + 5 + R() * 44, w = 5 + R() * 9; if (y < caveFloor(x) - 9) { p.ellipse(x, y, w / 2, 2, '#16122f'); p.rect(x - w / 4, y - 2, w / 2, 1, '#1e183a'); } }
  for (const [x, h, w] of [[136, 9, 3], [158, 14, 4], [196, 8, 3], [214, 17, 5], [251, 10, 3], [284, 20, 5], [296, 9, 3], [327, 12, 4], [348, 7, 3]]) for (let j = -2; j < h; j++) { const half = (w / 2) * (1 - Math.max(0, j) / h), y = caveTop(x) + j; p.rect(x - half - 1, y, half * 2 + 3, 1, '#070410'); p.rect(x - half, y, half * 2 + 1, 1, '#2a2044'); p.px(x - half, y, '#46385e'); }
}
function lake(p) {
  p.glowing(() => {
    for (let x = CAVE.x0; x <= CAVE.x1; x++) for (let y = CAVE.level; y < caveFloor(x); y++) p.px(x, y, y === CAVE.level ? WATER[2] : y < CAVE.level + 4 ? WATER[1] : WATER[0]);
    const R = tileRandom(5, 5, 42); for (let i = 0; i < 26; i++) { const x = 180 + Math.floor(R() * 124), y = CAVE.level + 2 + Math.floor(R() * 9), w = 3 + Math.floor(R() * 8); if (y < caveFloor(x) - 1 && y < caveFloor(x + w) - 1) p.rect(x, y, w, 1, R() < 0.4 ? WATER[2] : '#264c7c'); }
    for (const [x, c] of [[190, TEAL], [298, PURPLE]]) for (let j = 1; j < 9; j++) if (j % 3) p.rect(x - 2 + (j % 2), CAVE.level + j, 4 - (j >> 2), 1, c[1]);
  });
  // somebody's paper boat has come all the way down here
  p.sprite(['....w....', '...wWs...', 'w..wWs..s', 'WwwwwssSS', '.WWWwsss.'], { w: '#c8c0cc', W: '#e8e0dc', s: '#8a8098', S: '#a89cac' }, 236, CAVE.level - 4);
}
const CRYSTALS = [[126, 0.9, PURPLE], [150, 0.7, TEAL], [334, 1.25, PURPLE], [352, 0.7, TEAL], [318, 0.6, TEAL]];
export function drawDeep(p, f) {
  if (f.top + f.height < 526) return;
  cave(p); drawStream(p, f); lake(p); drawFall(p); for (const [x, size, c] of CRYSTALS) cluster(p, x, caveFloor(x) + 1, c, size);
  tiles(f, 190, 120, 43, 20, (R, x0, y0) => { const x = x0 + 20 + Math.floor(R() * 150), y = y0 + 30 + Math.floor(R() * 80), roll = R(); if (y < 460 || roll > 0.5 || nearWater(x, y)) return; p.ellipse(x, y - 4, 11, 9, '#0a0718'); cluster(p, x, y + 1, roll < 0.25 ? PURPLE : TEAL, 0.6); });
}
export const deepLights = [
  { room: 'deep', name: 'crystals left', x: 136, y: 694, rx: 62, ry: 46, color: '#7a70e0', power: 0.7, bloom: [20, 0.12] },
  { room: 'deep', name: 'crystals right', x: 336, y: 690, rx: 74, ry: 54, color: '#8070e0', power: 0.8, bloom: [24, 0.14] },
  { room: 'deep', name: 'lake', x: 244, y: 714, rx: 92, ry: 50, color: '#4a80c0', power: 0.5 },
];
