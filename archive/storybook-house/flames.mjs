// The moving fire. drawFire(p, step) repaints only the opening of the fireplace; step 1 is exactly today's fire.
// Call it after the hall is drawn and before the light (like the hall's own fire, it glows and is skipped by the light).
import { brass, FIRE_X as X, O, ROOMS, wood } from './base.mjs';
import { Picture } from './kit.mjs';

const BACK = ROOMS.hall.back, BASE = BACK - 4;
/** Pixels of the dark opening, without the arch stones over its rim and the slab's outline (y 202). Same shape as in fireplace.mjs. */
const OPENING = (() => {
  const L = X - 16, T = 160, stones = new Picture(33, 24), inside = []; stones.rect(0, 0, 33, 24, '#000000');
  for (let k = 0; k <= 10; k++) { const a = (k * Math.PI) / 10, x = X - Math.cos(a) * 12.5 - L, y = 177 - Math.sin(a) * 12 - T; stones.ellipse(x, y, 1.6, 1.6, '#ffffff'); stones.px(x + 1, y + 1, '#ffffff'); }
  for (let y = 166; y < BACK - 3; y++) for (let x = X - 11; x <= X + 11; x++) if ((y >= 177 || Math.hypot((x - X) / 11.5, (y - 177) / 11) <= 1) && (y - T > 23 || stones.get(x - L, y - T) === '#000000')) inside.push([x, y]);
  return inside;
})();
/** One flame: where, how wide, how high, colour. Each row is one tongue in the three steps low, today, high. */
const FLAMES = [
  { x: -4, w: [8, 8, 8], h: [14, 15, 17], c: '#cc401e' }, { x: 4, w: [8, 8, 9], h: [15, 17, 18], c: '#cc401e' }, { x: 0, w: [11, 11, 12], h: [20, 22, 24], c: '#e05020' },
  { x: -4, w: [5, 5, 5], h: [9, 10, 11], c: '#f98f20' }, { x: 4, w: [5, 5, 6], h: [10, 12, 13], c: '#f98f20' }, { x: 0, w: [8, 8, 9], h: [14, 16, 17], c: '#f98f20' }, { x: 0, w: [5, 5, 5], h: [10, 11, 12], c: '#ffbe36' }, { x: 0, w: [3, 3, 3], h: [5, 6, 7], c: '#fff0a0' },
];
const SPARKS = [[[-5, 24], [7, 19]], [[-6, 21], [5, 24]], [[-7, 18], [4, 28], [-3, 29]]], SWAY = [-0.3, 0, 0.3];
function flame(p, x, w, h, c, sway) { for (let j = 0; j < h; j++) { const t = j / h, half = Math.max(0, Math.round((w / 2) * Math.sin(Math.min(1, t * 0.85 + 0.15) * Math.PI) ** 0.8 * (1 - t * 0.35))), s = Math.round(Math.sin(j * 0.5 + x + sway) * 1.4 * t); p.rect(x - half + s, BASE - 1 - j, half * 2 + 1, 1, c); } }
const empty = (p) => { for (const [x, y] of OPENING) p.px(x, y, '#160810'); };
/** Crossed logs and the brass grate in front of every fire. */
function grate(p) {
  p.line(X - 8, BASE - 2, X + 7, BASE + 1, wood[2]); p.line(X - 8, BASE - 1, X + 7, BASE + 2, O); p.line(X + 7, BASE - 2, X - 8, BASE + 1, wood[3]);
  p.rect(X - 11, BASE - 3, 23, 1, brass[3]); for (let x = X - 11; x <= X + 11; x += 5) p.rect(x, BASE - 5, 1, 7, brass[2]);
}
/** step 0 a bit lower, 1 today's fire, 2 a bit higher and wider. */
export function drawFire(p, step = 1) {
  empty(p);
  p.glowing(() => { p.ellipse(X, BASE, 9, 2, '#a8301c'); for (const { x, w, h, c } of FLAMES) flame(p, X + x, w[step], h[step], c, SWAY[step]); for (const [x, y] of SPARKS[step]) p.px(X + x, BASE - y, '#ffb040'); });
  grate(p);
}
/** Nothing is running: the fire has burned down to coals with three small tongues. */
export function drawEmbers(p) {
  empty(p);
  p.glowing(() => {
    p.ellipse(X, BASE - 1, 9, 3, '#4a1420'); p.ellipse(X, BASE, 9, 2, '#8a2418');
    flame(p, X - 5, 4, 6, '#b8381c', 0); flame(p, X + 5, 4, 5, '#b8381c', 0.4); flame(p, X - 5, 2, 3, '#e05020', 0); flame(p, X + 5, 2, 3, '#e05020', 0); flame(p, X, 6, 9, '#cc401e', 0); flame(p, X, 3, 6, '#f98f20', 0); flame(p, X, 1, 3, '#ffbe36', 0);
    for (const [x, y, c] of [[-7, 1, '#e05020'], [-5, 2, '#f98f20'], [-2, 1, '#ffbe36'], [2, 2, '#f98f20'], [6, 2, '#e05020'], [8, 1, '#cc401e'], [-8, 0, '#cc401e'], [4, 0, '#f98f20']]) p.rect(X + x, BASE - y, 2, 1, c);
    p.px(X + 2, BASE - 15, '#c06a30');
  });
  grate(p);
}
/** Power of the hall light called 'fire' that suits each fire (today 0.72). Optional: the flames also work without changing the light. */
export const FIRE_POWER = { steps: [0.7, 0.72, 0.74], embers: 0.46 };
