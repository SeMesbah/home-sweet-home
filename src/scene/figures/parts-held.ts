/**
 * Things in the hands, with the arms that hold them.
 * Canvas of a person: column 0 is x - 10, row 37 holds the soles (feetY - 1). A part is rows of
 * characters at [column, row] of that canvas, in the colours of its owner. Drawn by the artist.
 */

import type { Who } from '../life/picture';
import { part, type Part } from './parts';

export type HeldPart = 'mugFront' | 'mugSide' | 'bookFront' | 'bookSide';

/* ---------- things in the hands ---------- */
export const HELD: Record<Who, Record<HeldPart, Part>> = {
  her: {
    // mug in front of the chest with both hands
    mugFront: part(
      [3, 18],
      [
        '.oo........oo.',
        'oYy........yvo',
        'oYy........yvo',
        'oYyoooooooovvo',
        'oyYYoDffdoyyvo',
        '.oyysDDDdSyvo.',
        '..oosDDDdSoo..',
        '.....oDDdo....',
        '......oo......',
      ],
    ),
    mugSide: part(
      [8, 19],
      [
        'vYyv......',
        'vYyv......',
        'vYyvoooooo',
        'vYyYoDffdo',
        '.vyyssDDdo',
        '..vvsSDDdo',
        '....oooooo',
      ],
    ),
    bookFront: part(
      [3, 18],
      [
        '.oo........oo.',
        'oYyooooooooyvo',
        'oYyocCCCCioyvo',
        'oYyocCqqCioyvo',
        'oYyocCqqCioyvo',
        'oysssCCCCisSvo',
        '.oosscCCCSSoo.',
        '...ociiiiio...',
        '...oooooooo...',
      ],
    ),
    bookSide: part(
      [8, 19],
      [
        'vYyv.....',
        'vYyvooooo',
        'vYyocCCio',
        'vYyocCqio',
        '.vyyscCio',
        '..vvsSCio',
        '...ocCCio',
        '...oooooo',
      ],
    ),
  },
  him: {
    mugFront: part(
      [2, 19],
      [
        'orkk........kkko',
        'orkk........kkko',
        'okkxoooooooxkkxo',
        'osSo.oBfffbooSSo'.slice(0, 16),
        '.ossssBBBbSSSSo.',
        '..ooSsBBBbSSoo..',
        '....ooBBBboo....',
        '......oooo......',
      ],
    ),
    mugSide: part(
      [8, 19],
      [
        'orkko......',
        'orkko......',
        'okkxooooooo',
        'osSo.oBffbo',
        '.osssSBBBbo',
        '..ooSSBBBbo',
        '....ooooooo',
      ],
    ),
    bookFront: part(
      [2, 19],
      [
        'orkkooooooookkko',
        'orkkoqBBBBiokkko',
        'okkxoqBEEBioxkxo',
        'osSooqBEEBiooSSo',
        'osssSsBBBBisSSSo',
        '.ooosSqBBBSSooo.',
        '....oqiiiiio....',
        '....oooooooo....',
      ],
    ),
    bookSide: part(
      [8, 19],
      [
        'orkko.....',
        'orkkoooooo',
        'okkxoqBBio',
        'osSooqBEio',
        '.osssSBBio',
        '..ooSSBBio',
        '....oqBBio',
        '....oooooo',
      ],
    ),
  },
};
