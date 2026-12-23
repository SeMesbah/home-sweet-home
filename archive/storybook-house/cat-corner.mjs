// The cat's corner in the kitchen and the places outside where it looks at the sky, with the way there.
import { box, O } from './base.mjs';
/** Food in the free corner beside the side door, water next to it at the foot of the counter. They stand on the front edge of the floor. */
export const BOWLS = { food: { x: 48, y: 148 }, water: { x: 59, y: 148 } };
/** Middle of the cat while it eats or drinks, its feet on the kitchen floor. */
export const CAT_EATS = { food: { x: 56, y: 148, facing: 'left', pose: 'eat' }, water: { x: 67, y: 148, facing: 'left', pose: 'drink' } };
/** Light of the bridge lantern that falls in through the open side. Without it the corner is too dark for the cat. In the group 'outside' it also stays in focus. */
export const cornerLamp = { room: 'outside', name: 'lantern through the side door', x: 50, y: 140, rx: 36, ry: 26, color: '#ffc070', power: 0.55 };
/** Outside: where it sits (middle, soles), where it looks, and the way there step by step. */
export const SKY_PLACES = {
  bridge: { x: 18, y: 152, facing: 'right', way: 'walk out of the kitchen through the open left side (y 148), over the landing (x 27-43, y 149), onto the middle of the rope bridge' },
  roof: { x: 63, y: 71, facing: 'left', way: 'from the bridge up the lantern post', points: [{ x: 18, y: 152, pose: 'walk' }, { x: 7, y: 150, pose: 'climb' }, { x: 7, y: 108, pose: 'climb' }, { x: 33, y: 87, pose: 'jump' }, { x: 52, y: 72, pose: 'walk' }, { x: 63, y: 71, pose: 'gaze' }] },
  balconyRail: { x: 431, y: 133, facing: 'left', way: 'up the ladder in the study (x 430), out of the hatch onto the balcony floor (y 147), one jump up onto the rail between flower box and post' },
};
function bowl(p, x, y, light, body, dark) { box(p, x - 3, y - 4, 7, 4, body, 1); p.rect(x - 3, y - 4, 7, 1, light); p.rect(x - 2, y - 1, 5, 1, dark); p.px(x - 2, y - 3, light); }
/** A small wooden fish on a nail over the bowls. Part of the wall: draw it with the kitchen, before cat and people. */
export function drawFishSign(p) {
  p.sprite(['...n....', '..n.n...', '.oooo.oo', 'offffofo', 'ofkffffo', 'offffofo', '.oooo.oo'], { o: O, n: '#8a6a50', f: '#e0b060', k: '#5a3020' }, 45, 124);
}
/** Draw it AFTER the cat: the rims hide its chin. food 0 empty, 1 half, 2 heaped. */
export function drawCatCorner(p, { food = 2, water = true } = {}) {
  const f = BOWLS.food, w = BOWLS.water;
  bowl(p, f.x, f.y, '#ff9a80', '#d0525a', '#8a2c3c'); p.rect(f.x - 2, f.y - 4, 5, 1, food ? '#c88a44' : '#4a1626');
  if (food === 2) { p.rect(f.x - 3, f.y - 6, 7, 1, O); p.rect(f.x - 3, f.y - 5, 7, 1, O); p.rect(f.x - 2, f.y - 5, 5, 1, '#c88a44'); p.rect(f.x - 1, f.y - 6, 3, 1, '#e8b468'); p.rect(f.x - 1, f.y - 7, 3, 1, O); p.px(f.x - 1, f.y - 5, '#8a5428'); p.px(f.x + 1, f.y - 5, '#8a5428'); }
  bowl(p, w.x, w.y, '#90d8cc', '#469a90', '#2a5e5c'); p.rect(w.x - 2, w.y - 4, 5, 1, water ? '#a8dcf0' : '#1c3e42'); if (water) p.rect(w.x - 1, w.y - 4, 2, 1, '#f0fcff');
}
