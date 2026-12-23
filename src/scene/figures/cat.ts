/** The sleeping cat, drawn as rows of characters. '.' is see-through. */

import type { Colour, Picture } from '../pixels/picture';

export const CAT: Readonly<Record<string, Colour>> = {
  o: 0x241426,
  c: 0xf6ecd8,
  C: 0xcfbcb4,
  g: 0x6a6274,
  G: 0x4c4658,
  k: 0x3a2030,
  p: 0xe58a86,
  b: 0xeaa098,
};
export const CAT_SLEEPS: readonly string[] = [
  '..oo.....oo.............',
  '.ogpo...opGo............',
  '.oggoooooGGoooooooo.....',
  'ogggccccGGGGCccccGGoo...',
  'oggccccccGGcCcccGGGGGo..',
  'ockckcckckccCcccGGGGGco.',
  'occkcccckcccCccccGGGccco',
  'obbccppccbbcCcccccccccCo',
  'oCcccccccccCCooooooogGGo',
  '.oCCccccCCoocccgggGGGGo.',
  '..ooooooooocccgggggggoo.',
  '...........ooooooooooo..',
];

/** x: middle. y: the surface the cat lies on. */
export function drawCat(p: Picture, x: number, y: number): void {
  p.sprite(CAT_SLEEPS, CAT, x - 12, y - 12);
}

const Z = ['zzzz', '..z.', '.z..', 'zzzz'];

/** The two "z" above the sleeping cat. x and y as for drawCat. */
export function drawSnore(p: Picture, x: number, y: number): void {
  p.glowing(() => {
    p.sprite(Z, { z: 0xd8d0f0 }, x + 1, y - 18);
    p.sprite(Z, { z: 0xb8b0dc }, x + 7, y - 25);
  });
}
