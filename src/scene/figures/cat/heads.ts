/**
 * The cat's head as in ../cat.ts, turned a little to the left, and seen from above and from behind.
 * With outline.
 */

const EARS = ['..oo.....oo.', '.ogpo...opGo', '.oggoooooGGo', 'ogggccccGGGo', 'oggccccccGGo'];

export const AWAKE: readonly string[] = [
  ...EARS,
  'ockkcckkccco',
  'ockkcckkccco',
  'ocakccakccco',
  'obcppcccbbco',
  '.oCccccccCo.',
  '..oooooooo..',
];

export const SHUT: readonly string[] = [
  ...EARS,
  'occcccccccco',
  'occcccccccco',
  'okkcckkcccco',
  'obcppcccbbco',
  '.oCccccccCo.',
  '..oooooooo..',
];

/** Bent down over the bowl: more of the crown, the closed eyes low, the mouth below the rim. */
export const DOWN: readonly string[] = [
  '..oo.....oo.',
  '.ogpo...opGo',
  '.oggoooooGGo',
  'ogggggcGGGGo',
  'ogggccccGGGo',
  'oggccccccGGo',
  'occcccccccco',
  'okkcckkcccco',
  'obcppcccbbco',
  '.occccccco..',
  '..ooooooo...',
];

/** From behind. */
export const BEHIND: readonly string[] = [
  '..oo.....oo.',
  '.oggo...oGGo',
  '.oggoooooGGo',
  'ogggggcGGGGo',
  'oggggccGGGGo',
  'ogggcccccGGo',
  'oggccccccGGo',
  'occccccccCco',
  '.occccccCCo.',
  '..oooooooo..',
];
