/**
 * The cat from the front as a portrait for a dialogue box, 32 x 32 pixels on a see-through ground.
 * The same cat as in figures/cat: light grey over its right ear, dark grey over its left.
 */

import { CAT } from './figures/cat';
import type { Colour, Picture } from './pixels/picture';

/** The cat's colours, plus the light in its eyes. */
const COLOURS: Readonly<Record<string, Colour>> = { ...CAT, a: 0xb9883e, w: 0xfffaf0 };

const AWAKE: readonly string[] = [
  '................................',
  '....oo....................oo....',
  '...oggo..................oGGo...',
  '..oggggo................oGGGGo..',
  '..ogppggo..............oGGppGo..',
  '..ogpppggo............oGGpppGo..',
  '..ogppppggooooooooooooGGppppGo..',
  '..ogpppbggggggccccGGGGGGbpppGo..',
  '..ogppbggggggggccGGGGGGGGbppGo..',
  '..ogpbgggggggggccGGGGGGGGGbpGo..',
  '..oggggggggggggccGGGGGGGGGGGGo..',
  '.ogggggggggggggccGGGGGGGGGGGGGo.',
  '.oggggggggggggccccGGGGGGGGGGGGo.',
  '.ogggggggggggccccccGGGGGGGGGGGo.',
  '.ogggggggggccccccccccGGGGGGGGGo.',
  '.oggggckkkkcccccccccckkkkcGGGGo.',
  '.ogggckwwkkkcccccccckwwkkkcGGGo.',
  '.oggcckwwkkkcccccccckwwkkkccGGo.',
  '.occcckkkkkkcccccccckkkkkkcccco.',
  '.occcckkkkakcccccccckkkkakcccco.',
  '.occccckaakcccppppccckaakccccco.',
  '.obbbccccccccccppccccccccccbbbo.',
  '.obbbbcccccckcckkcckccccccbbbbo.',
  '..obbcccccccckkcckkccccccccbbo..',
  '..oCccccccccccccccccccccccccCo..',
  '...oCccccccccccccccccccccccCo...',
  '....oCCccccccccccccccccccCCo....',
  '...ooooCCCCCCCCCCCCCCCCCCoooo...',
  '...occcooooooooooooooooooGGGo...',
  '..occcccCCCCCCCCCCCCCCCCGGGGGo..',
  '..occccCCcccccccccccccccGGGGGo..',
  '..occccCCcccccccccccccccGGGGGo..',
];

/** The rows of the eyes, closed. */
const FIRST = 15;
const SHUT: readonly string[] = [
  '.oggggccccccccccccccccccccGGGGo.',
  '.ogggccccccccccccccccccccccGGGo.',
  '.oggcckcccckcccccccckcccckccGGo.',
  '.occcckkcckkcccccccckkcckkcccco.',
  '.occccckkkkcccccccccckkkkccccco.',
  '.occccccccccccppppcccccccccccco.',
];

/** Drawn with its upper left corner at 0, 0. */
export function drawCatPortrait(p: Picture, blink = false): void {
  p.sprite(AWAKE, COLOURS, 0, 0);
  if (blink) p.sprite(SHUT, COLOURS, 0, FIRST);
}
