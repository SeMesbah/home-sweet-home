/**
 * The two people in parts, so that one drawing serves many activities: the shape of a part, and the heads.
 * Canvas of a person: column 0 is x - 10, row 37 holds the soles (feetY - 1). A part is rows of
 * characters at [column, row] of that canvas, in the colours of its owner. Drawn by the artist.
 */

import type { Who } from '../life/picture';
import { HIM_SITS } from './people';

export interface Part {
  at: readonly [number, number];
  rows: readonly string[];
}

/** The sides a person is drawn from. Facing left is `right` mirrored. */
export type Side = 'front' | 'back' | 'right';

export const part = (at: Part['at'], rows: readonly string[]): Part => ({ at, rows });

/* ---------- heads ---------- */
export const HEADS: Record<Who, Record<Side, Part>> = {
  her: {
    front: part(
      [0, 3],
      [
        '......oooooooo......',
        '....ooHHHHhhhhoo....',
        '...oHHIIIHhhhhhdo...',
        '..oHHIIHhhhhhhhhdo..',
        '..oHIHhhhhdddhhhdo..',
        '..oHHhhddssssdhhdo..',
        '..oHssssssssssssdo..',
        '..oHsshhsssshhssdo..',
        '..oHsswesssswessdo..',
        '..oHsseesssseessdo..',
        '..oHbsgessssgesbdo..',
        '..oHhbbssmmssbbhdo..',
        '..oHhhdSssssSdhhdo..',
        '..oHhdooSssSoodhdo..',
        '..oHhd........hhdo..',
        '..oHh..........hdo..',
        '..oHh..........hdo..',
        '...hh..........hd...',
        '....h..........d....',
      ],
    ),
    back: part(
      [0, 3],
      [
        '......oooooooo......',
        '....ooHHHHhhhhoo....',
        '...oHHIIIHhhhhhdo...',
        '..oHHIIHhhhhhhhhdo..',
        '..oHIIHhhhhhhhhhdo..',
        '..oHIHhhhhhhhhhhdo..',
        '..oHHhhhhhhhhhhhdo..',
        '..oHhhHhhhhdhhhhdo..',
        '..oHhhHhhhhhdhhhdo..',
        '..oHhhHhhhhhdhhhdo..',
        '..oHhhHhhhhhdhhhdo..',
        '..oHhhhHhhhhdhhhdo..',
        '..oHhhhHhhhhdhhhdo..',
        '...oHhhHhhhdhhhdo...',
        '...oHhhHhhhdhhhdo...',
        '....HhhHhhhdhhhd....',
        '....HhhHhhhdhhhd....',
        '....hhhhHhhdhhdd....',
        '....dhhdHhhdhhd.....',
        '.....hd.hhhd.hd.....',
        '......d..hd..d......',
      ],
    ),
    right: part(
      [0, 3],
      [
        '......oooooooo......',
        '....ooHHHHhhhhoo....',
        '...oHHIIIHhhhhhdo...',
        '..oHHIIHhhhhhhhhdo..',
        '..oHIHhhhhhhdddhhdo.',
        '..oHHhhhhhddssssddo.',
        '..oHhhhhhdsssssssso.',
        '..oHhhhhhdsshhsshso.',
        '..oHhhhhhdsswesseso.',
        '..oHhhhhhdsseesseso.',
        '..oHhhhhhdbbgessbso.',
        '..oHhhhhhhdbssmmso..',
        '..oHhHhhhhhdSssSo...',
        '..oHhHhhhhdooSSo....',
        '..oHhhHhhdd.........',
        '..oHhhHhhdo.........',
        '..oHhhHhhd..........',
        '..ohHhhhdo..........',
        '...ohhdhd...........',
        '....ohdo............',
        '.....oo.............',
      ],
    ),
  },
  him: {
    front: part([-1, 0], HIM_SITS.slice(0, 17)),
    back: part(
      [-1, 0],
      [
        '......ooo.ooo.ooo.....',
        '....ooHHhoHHIohHhoo...',
        '...oHIIhhHIhdhhhHIho..',
        '..otIhhHhhhhHIhhhhhHo.',
        '..ohhhHIhhdhIhhhHdhho.',
        '.otHIhhhhHhhhhdHIhhdo.',
        '.otIhhdhHIhhhHhhhhHdo.',
        '.otHhhhhIhhhdhhHIhdho.',
        '.ohhHIhdhhhhhdhhhhHho.',
        '.othhhHIhhhdhhHhhhhdo.',
        '..ohHIhhhhHhhhhhHIho..',
        '..othhhdhhHIhhdhhhdo..',
        '..otdhHIhhhhhHhhhhdo..',
        '...odhhhhdhhhhhhhdo...',
        '....odhhdhhhhdhhdo....',
        '.....ooddohhdoddo.....',
        '.......ooSSSSoo.......',
      ],
    ),
    right: part(
      [-1, 0],
      [
        '......ooo.ooo.ooo.....',
        '....ooHHhoHHIohHhoo...',
        '...oHIIhhHIhdhhhHIho..',
        '..otIhhHhhhhHIhhhhhHo.',
        '..ohhhHIhhdhIhhhHdhho.',
        '.otHIhhhhHhhhhdHIhhdo.',
        '.otIhhdhHIhhhHhhhhHdo.',
        '.otHhhhhIhhhdhhHIhdho.',
        '.ohhHIhdhhhhhhsshhHho.',
        '..othhHhhhhhdsssshdo..',
        '..ohhHIhhhhdsaassaso..',
        '..othhhhHhhdswesseso..',
        '..oohhHIhhdSseesseso..',
        '...oohhhhhdSbgessbSo..',
        '....oohhhhhdbbsmmsbo..',
        '......ooohhdSssssSo...',
        '........ooSSSSSoo.....',
      ],
    ),
  },
};

/** Closed eyes, laid over the head. The same for both: their eyes are at the same height. */
export const BLINKS: Record<'front' | 'right', Part> = {
  front: part([5, 11], ['.ss....ss.', 'ess....sse', '.ee....ee.']),
  right: part([12, 11], ['ss..s', 'ee..e', 'ss..s']),
};
