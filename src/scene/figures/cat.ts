/** The cat, asleep or sitting, drawn as rows of characters. '.' is see-through. */

import type { Colour, Picture } from '../pixels/picture';

export type CatPose = 'sleep' | 'sit';

export interface CatFrame {
  /** The sleeping cat's back is raised: breathed in. */
  breath: boolean;
  blink: boolean;
  /** 1: the tail of the sitting cat is flicked. */
  tail: 0 | 1;
}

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
/** Quiet amber eyes. */
const CAT_AWAKE = { ...CAT, a: 0xb9883e };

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

/** Rows 1 to 4 of the sleeping cat with the back one pixel higher. */
const CAT_BREATH = [
  '.ogpo...opGo.oooooo.....',
  '.oggoooooGGoocccGGGoo...',
  'ogggccccGGGGCcccGGGGGo..',
  'oggccccccGGcCcccGGGGGco.',
];

const CAT_SITS = [
  '..oo.....oo.............',
  '.ogpo...opGo............',
  '.oggoooooGGo............',
  'ogggccccGGGo............',
  'oggccccccGGo............',
  'occkkcckkcco............',
  'occkkcckkcco............',
  'occakccakcco............',
  'obbccppccbbo............',
  '.oCccccccCoo............',
  '.occccccccGGo...........',
  '.occccccccGGGo..........',
  '.ocCccccCccGGGo.........',
  '.occcccccccGGGGo........',
  '.occcccccccGGGGo........',
  '.ocCcocCcccccGGo........',
  '.occcoccccCCcccGo.......',
  '..oooooooooooooo........',
];
const CAT_SHUT = ['cccccc', 'cccccc', 'kkcckk'];
/** The tail at rest and flicked. */
const CAT_TAILS = [
  {
    rows: ['....oo.', '...occo', '...oGGo', '..oGGo.', 'ooGGo..', 'GGGo...', 'ooo....'],
    at: [14, 11],
  },
  {
    rows: ['.oo....', 'occo...', 'oGGo...', '.oGGo..', '.oGGo..', 'GGGo...', 'ooo....'],
    at: [15, 11],
  },
] as const;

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

/** x and y as for drawCat. */
export function drawCatPose(
  p: Picture,
  x: number,
  y: number,
  pose: CatPose = 'sleep',
  { breath = false, blink = false, tail = 0 }: Partial<CatFrame> = {},
): void {
  if (pose === 'sleep') {
    drawCat(p, x, y);
    drawSnore(p, x, y);
    if (breath) p.sprite(CAT_BREATH, CAT, x - 12, y - 11);
    return;
  }
  const top = y - CAT_SITS.length;
  const { rows, at } = CAT_TAILS[tail];
  p.sprite(rows, CAT, x - 12 + at[0], top + at[1]);
  p.sprite(CAT_SITS, CAT_AWAKE, x - 12, top);
  if (blink) p.sprite(CAT_SHUT, CAT, x - 9, top + 5);
}
