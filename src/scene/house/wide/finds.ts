/** Things lost or left in the earth long ago: ammonite, bottle with a letter, key, fish bones, bone, pocket watch. */

import type { Colour, Frame, Picture } from '../../pixels/picture';
import { mix, pick } from '../base';
import { beside, clearOfHouse, inFrame, nearWater, tiles } from './tools';

const SOIL = 0x110b20;

interface Drawing {
  rows: readonly string[];
  ink: Readonly<Record<string, Colour>>;
}

const bottle: Drawing = {
  rows: [
    '....eeeeeeee.',
    '.eeegGggggggge',
    'cceGpppppGgge',
    'cceggPpPppgge',
    '.eeegggggggge',
    '....eeeeeeee.',
  ],
  ink: { e: 0x152430, g: 0x2f5a5c, G: 0x6aa09a, p: 0xc8b898, P: 0x8a7a68, c: 0x8a5a3c },
};
const key: Drawing = {
  rows: ['.kKk..........', 'kk.kk.........', 'K...kKKKKKKKKk', 'kk.kk.....k.kk', '.kkk......k.k.'],
  ink: { k: 0x8a6a3a, K: 0xc09a58 },
};
const fish: Drawing = {
  rows: [
    'b...b.b.b...bbb.',
    'bb..b.b.b.b.bobb',
    '.bBBBBBBBBBBBBBB',
    'bb..b.b.b.b.bbb.',
    'b...b.b.b...bb..',
  ],
  ink: { b: 0x8d8296, B: 0xaaa0ac, o: 0x1a1228 },
};
const bone: Drawing = {
  rows: ['bB......Bb', 'bBBBBBBBBb', '.bbbbbbbb.', 'bb......bb'],
  ink: { b: 0x85798c, B: 0xaaa0ac },
};
const watch: Drawing = {
  rows: [
    '...kk...',
    '..k..k..',
    '...kk...',
    '..kKKk..',
    '.kffffk.',
    'kfftfffk',
    'KfftfffK',
    'kfftttfk',
    'kffffffk',
    '.kffffk.',
    '..kkkk..',
  ],
  ink: { k: 0x7a5c34, K: 0xc09a58, f: 0xa89c90, t: 0x2a1c30 },
};
const DRAWINGS = { bottle, key, fish, bone, watch };

type Kind = keyof typeof DRAWINGS | 'ammonite';

function ammonite(p: Picture, x: number, y: number, dim: number): void {
  const c = (colour: Colour) => mix(colour, SOIL, dim);
  p.ellipse(x, y, 7.4, 6.6, 0x0e091c);
  p.ellipse(x, y, 6.4, 5.6, c(0x6c5a70));
  p.ellipse(x - 1, y - 1, 4.6, 3.8, c(0x8c7a88));
  // the spiral and its outer ring of chambers
  for (let i = 0; i < 26; i++) {
    const a = i * 0.5 + 2.6;
    const r = 6 - i * 0.215;
    p.px(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.87, c(0x3c2c48));
  }
  for (let a = 0; a < 6.28; a += 0.7) p.px(x + Math.cos(a) * 5, y + Math.sin(a) * 4.3, c(0x4e3e58));
  p.px(x - 3, y - 4, c(0xc0b0b4));
  p.px(x - 2, y - 4, c(0xc0b0b4));
}

/** x, y is the middle of the thing. dim: 0 as given, 1 gone. */
function find(p: Picture, kind: Kind, x: number, y: number, dim: number, flip = false): void {
  if (kind === 'ammonite') {
    ammonite(p, x, y, dim);
    return;
  }
  const { rows, ink } = DRAWINGS[kind];
  const w = pick(rows, 0).length;
  const h = rows.length;
  p.ellipse(x, y, w / 2 + 2, h / 2 + 1.5, 0x0f0a1d);
  const dimmed = Object.fromEntries(Object.entries(ink).map(([k, c]) => [k, mix(c, SOIL, dim)]));
  p.sprite(rows, dimmed, Math.round(x - w / 2), Math.round(y - h / 2), { flip });
}

/** [kind, x, y, dim] */
const PLACED = [
  ['ammonite', 104, 322, 0.1],
  ['bottle', 366, 318, 0.1],
  ['key', 226, 350, 0.05],
  ['fish', 306, 384, 0.1],
  ['bone', -72, 264, 0.1],
  ['ammonite', 552, 275, 0.2],
  ['watch', 150, 446, 0.1],
  ['bone', 372, 470, 0.2],
] as const;

/** How often each turns up by chance. */
const KINDS: readonly Kind[] = ['ammonite', 'fish', 'bone', 'bottle', 'ammonite', 'key', 'bone'];

export function drawFinds(p: Picture, f: Frame): void {
  for (const [kind, x, y, dim] of PLACED) {
    if (inFrame(f, x - 12, y - 10, x + 12, y + 10)) find(p, kind, x, y, dim);
  }
  tiles(f, 136, 104, 30, 14, (R, x0, y0) => {
    const x = x0 + 14 + Math.floor(R() * 108);
    const y = y0 + 12 + Math.floor(R() * 80);
    const kind = pick(KINDS, Math.floor(R() * KINDS.length));
    const flip = R() < 0.5;
    if (
      R() > 0.36 ||
      nearWater(x, y) ||
      y < 290 ||
      (y < 500 && beside(x) < 60) ||
      !clearOfHouse(x - 12, y - 10, x + 12, y + 10)
    ) {
      return;
    }
    find(p, kind, x, y, 0.2 + Math.min(0.25, (y - 290) / 2000), flip);
  });
}
