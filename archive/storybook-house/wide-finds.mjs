// Things lost or left in the earth long ago: ammonite, bottle with a letter, key, fish bones, bone, pocket watch.
import { mix } from './kit.mjs';
import { beside, clearOfHouse, inFrame, nearWater, tiles } from './wide-tools.mjs';

const SOIL = '#110b20';
const PICTURES = {
  bottle: { rows: ['....eeeeeeee.', '.eeegGggggggge', 'cceGpppppGgge', 'cceggPpPppgge', '.eeegggggggge', '....eeeeeeee.'], ink: { e: '#152430', g: '#2f5a5c', G: '#6aa09a', p: '#c8b898', P: '#8a7a68', c: '#8a5a3c' } },
  key: { rows: ['.kKk..........', 'kk.kk.........', 'K...kKKKKKKKKk', 'kk.kk.....k.kk', '.kkk......k.k.'], ink: { k: '#8a6a3a', K: '#c09a58' } },
  fish: { rows: ['b...b.b.b...bbb.', 'bb..b.b.b.b.bobb', '.bBBBBBBBBBBBBBB', 'bb..b.b.b.b.bbb.', 'b...b.b.b...bb..'], ink: { b: '#8d8296', B: '#aaa0ac', o: '#1a1228' } },
  bone: { rows: ['bB......Bb', 'bBBBBBBBBb', '.bbbbbbbb.', 'bb......bb'], ink: { b: '#85798c', B: '#aaa0ac' } },
  watch: { rows: ['...kk...', '..k..k..', '...kk...', '..kKKk..', '.kffffk.', 'kfftfffk', 'KfftfffK', 'kfftttfk', 'kffffffk', '.kffffk.', '..kkkk..'], ink: { k: '#7a5c34', K: '#c09a58', f: '#a89c90', t: '#2a1c30' } },
};
function ammonite(p, x, y, dim) {
  const c = (hex) => mix(hex, SOIL, dim); p.ellipse(x, y, 7.4, 6.6, '#0e091c'); p.ellipse(x, y, 6.4, 5.6, c('#6c5a70')); p.ellipse(x - 1, y - 1, 4.6, 3.8, c('#8c7a88'));
  for (let i = 0; i < 26; i++) { const a = i * 0.5 + 2.6, r = 6 - i * 0.215; p.px(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.87, c('#3c2c48')); }
  for (let a = 0; a < 6.28; a += 0.7) p.px(x + Math.cos(a) * 5, y + Math.sin(a) * 4.3, c('#4e3e58')); p.px(x - 3, y - 4, c('#c0b0b4')); p.px(x - 2, y - 4, c('#c0b0b4'));
}
/** x, y is the middle of the thing. dim: 0 as given, 1 gone. */
export function find(p, kind, x, y, dim = 0, flip = false) {
  if (kind === 'ammonite') return ammonite(p, x, y, dim);
  const { rows, ink } = PICTURES[kind], w = rows[0].length, h = rows.length; p.ellipse(x, y, w / 2 + 2, h / 2 + 1.5, '#0f0a1d');
  p.sprite(rows, Object.fromEntries(Object.entries(ink).map(([k, c]) => [k, mix(c, SOIL, dim)])), Math.round(x - w / 2), Math.round(y - h / 2), { flip });
}
const PLACED = [['ammonite', 104, 322, 0.1], ['bottle', 366, 318, 0.1], ['key', 226, 350, 0.05], ['fish', 306, 384, 0.1], ['bone', -72, 264, 0.1], ['ammonite', 552, 275, 0.2], ['watch', 150, 446, 0.1], ['bone', 372, 470, 0.2]];
const KINDS = ['ammonite', 'fish', 'bone', 'bottle', 'ammonite', 'key', 'bone'];
export function drawFinds(p, f) {
  for (const [kind, x, y, dim] of PLACED) if (inFrame(f, x - 12, y - 10, x + 12, y + 10)) find(p, kind, x, y, dim);
  tiles(f, 136, 104, 30, 14, (R, x0, y0) => { const x = x0 + 14 + Math.floor(R() * 108), y = y0 + 12 + Math.floor(R() * 80), kind = KINDS[Math.floor(R() * KINDS.length)], flip = R() < 0.5; if (R() > 0.36 || nearWater(x, y) || y < 290 || (y < 500 && beside(x) < 60) || !clearOfHouse(x - 12, y - 10, x + 12, y + 10)) return; find(p, kind, x, y, 0.2 + Math.min(0.25, (y - 290) / 2000), flip); });
}
