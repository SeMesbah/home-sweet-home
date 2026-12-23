// The big room. From left to right: fireplace, sofa under the bookcases, arched window with the cat's books, stair.
import { bookcase, box, brass, caseHeight, CAT_BOOKS, FIRE_X, floorBoards, lantern, mix, O, random, ROOMS, roomShell, shadow, SOFA, wood } from './base.mjs';
import { drawFireplace } from './fireplace.mjs';
import { drawSofa, drawTeaTable, TABLE } from './sofa.mjs';
const { x0, x1, ceil, feet, back } = ROOMS.hall;
export const WINDOW = { x: 266, r: 17, top: 131, middle: 143, bottom: 168 };
/** The library wall: one band of low, wide cases with the same top edge. Neighbours share their outline. The last one runs above the window. */
export const BAND = { y: 104, rh: 15, cases: [{ x: 179, w: 62, rows: 2 }, { x: 240, w: 44, rows: 1 }], overFire: { x: FIRE_X - 11, w: 23, rows: 2 } };
export const places = { fire: { x: FIRE_X, y: feet }, sofaLeft: { x: SOFA.x - 10, y: SOFA.seat }, sofaRight: { x: SOFA.x + 10, y: SOFA.seat }, teaTable: { x: TABLE.x + TABLE.w / 2, y: TABLE.top }, archedWindow: { x: WINDOW.x, y: feet }, catBooks: { x: CAT_BOOKS.x + CAT_BOOKS.w / 2, y: CAT_BOOKS.top }, shelves: { x: 210, y: feet } };

function wallShelves(p, R) { for (const { x, w, rows } of BAND.cases) bookcase(p, R, x, BAND.y, w, rows, BAND.rh, 0.12); }
/** The garland hangs from the lower edge of the wide case, in two bows from corner to corner. Above the window there is no room for it. */
export const bulbs = [0, 3, 5, 3, 0, 3, 5, 3, 0].map((sag, i) => [182 + i * 7, BAND.y + caseHeight(2, BAND.rh) + 2 + sag]);
function garland(p) { for (let i = 1; i < bulbs.length; i++) p.line(bulbs[i - 1][0], bulbs[i - 1][1] - 2, bulbs[i][0], bulbs[i][1] - 2, O); p.glowing(() => bulbs.forEach(([x, y]) => { p.rect(x - 1, y - 1, 2, 3, '#ffc15a'); p.px(x, y, '#fff6d0'); })); }

function archedWindow(p) {
  const { x: cx, r, top, middle, bottom } = WINDOW;
  const inside = (x, y, g) => y < bottom + g && (y >= top + r ? Math.abs(x + 0.5 - cx) <= r + g : Math.hypot(x + 0.5 - cx, y - top - r) <= r + g);
  const tint = (y) => mix('#18214e', '#4a6cac', Math.round((y - top) / (bottom - top) * 7) / 7);
  for (let y = top - 4; y < bottom; y++) for (let x = cx - r - 5; x < cx + r + 5; x++) if (inside(x, y, 4)) { const glass = inside(x, y, 0), draw = () => p.px(x, y, glass ? tint(y) : inside(x, y, 1) ? O : inside(x, y, 3) ? wood[3] : wood[4]); if (glass) p.glowing(draw); else draw(); }
  p.glowing(() => {
    for (const [a, b] of [[-11, 138], [-5, 134], [4, 147], [13, 148], [-3, 153], [10, 154], [-13, 150]]) p.px(cx + a, b, '#e8edff');
    p.ellipse(cx + 7, top + 7, 3.4, 3.4, '#fff3cc'); p.ellipse(cx + 9, top + 6, 2.8, 2.8, tint(top + 6));
    for (let x = cx - r; x < cx + r; x++) { const y = bottom - 9 + Math.round(Math.sin(x / 4) * 2 + Math.sin(x / 7) * 2); p.rect(x, y, 1, bottom - y, '#152248'); }
  });
  p.rect(cx - 1, top, 2, bottom - top, wood[2]); p.rect(cx - r, middle, r * 2, 2, wood[2]); box(p, cx - r - 5, bottom, r * 2 + 10, 3, wood[3], 1);
  // curtains hang from a rod with two knobs
  p.rect(cx - 22, top - 6, 44, 2, brass[1]); p.rect(cx - 22, top - 6, 44, 1, brass[3]); for (const x of [cx - 23, cx + 21]) p.rect(x, top - 7, 2, 4, brass[3]);
  const cloth = ['#761f33', '#9c2f3c', '#761f33', '#54162a'];
  for (const s of [-1, 1]) for (let y = top - 4; y < 178; y++) { const d = y - middle + 25, w = d < 30 ? Math.round(10 - d * 0.17) : d < 33 ? 4 : Math.round(5 + (d - 33) * 0.12); for (let i = 0; i <= w; i++) p.px(s < 0 ? cx - 21 + i : cx + 20 - i, y, i === w ? O : cloth[i % 4]); if (d >= 30 && d < 32) p.rect(s < 0 ? cx - 21 : cx + 16, y, 5, 1, brass[3]); }
}
function catBooks(p) {
  const { x, w, top } = CAT_BOOKS; shadow(p, x + w / 2, back + 1, w / 2 + 4, 2.5, 0.6);
  for (const [y, a, b, c] of [[back - 4, 0, w, '#3a4c88'], [back - 9, 2, w - 3, '#2f6a58'], [back - 14, 0, w - 1, '#8c2e38']]) { box(p, x + a, y, b, 4, c, 1); p.rect(x + a + b - 5, y + 1, 5, 2, '#e6d8b8'); p.rect(x + a + 3, y, 1, 4, brass[2]); p.rect(x + a + 6, y, 1, 4, brass[2]); }
  box(p, x + 1, top, w - 3, 4, '#c9974a', 2);
}
function picture(p) { box(p, 321, 126, 14, 11, brass[2], 0); p.rect(323, 128, 10, 7, '#2c3a6c'); p.rect(323, 132, 10, 3, '#3f6a5a'); p.ellipse(330, 130, 1.2, 1.2, '#fbeec6'); p.line(328, 122, 324, 125, brass[1]); p.line(328, 122, 332, 125, brass[1]); p.px(328, 122, brass[4]); }

/** overFire: the band also runs over the fireplace, on the chimney breast, in place of the ship picture. On unless { overFire: false } is asked for; then the ship picture hangs there. */
export function drawBehind(p, { overFire = true } = {}) {
  const R = random(41);
  roomShell(p, ROOMS.hall, '#43203a', '#542946', 14); floorBoards(p, x0, x1, feet);
  wallShelves(p, R); garland(p); archedWindow(p); picture(p); lantern(p, 330, ceil, ceil + 4);
  drawFireplace(p, { picture: !overFire }); if (overFire) bookcase(p, random(42), BAND.overFire.x, BAND.y, BAND.overFire.w, BAND.overFire.rows, BAND.rh, 0.12);
  drawSofa(p); drawTeaTable(p); catBooks(p);
}
export const lights = [
  { room: 'hall', name: 'fire', x: FIRE_X, y: 186, rx: 124, ry: 100, color: '#ff8a3c', power: 0.72, bloom: [30, 0.2, 28], glow: '#ff8030' },
  { room: 'hall', name: 'floor glow', x: 214, y: 204, rx: 96, ry: 24, color: '#ff9c50', power: 0.28 },
  { room: 'hall', name: 'reading light', x: SOFA.x, y: 182, rx: 74, ry: 54, color: '#ffe6c8', power: 0.74 },
  { room: 'hall', name: 'shelves', x: 216, y: 124, rx: 90, ry: 40, color: '#e8a068', power: 0.4 },
  { room: 'hall', name: 'window', x: WINDOW.x, y: 142, rx: 50, ry: 52, color: '#6a90ff', power: 0.42 },
  { room: 'hall', name: 'cat', x: 288, y: 186, rx: 42, ry: 32, color: '#ffe0b8', power: 0.66 },
  { room: 'hall', name: 'stair lantern', x: 330, y: 111, rx: 66, ry: 70, color: '#ffb868', power: 0.62, bloom: [15, 0.3], glow: '#ffb850' },
  ...bulbs.map(([x, y]) => ({ room: 'hall', name: 'garland bulb', x, y, rx: 9, ry: 9, color: '#ffb850', power: 0.12, bloom: [6, 0.3] })),
];
