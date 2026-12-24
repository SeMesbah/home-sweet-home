/**
 * Arms seen from the front and from behind.
 * Same canvas as parts.ts; side views look right. Drawn by the artist.
 */

import type { Who } from '../life/picture';
import { part, type Part } from './parts';

export const FRONT: Record<
  Who,
  Record<'reach' | 'stretch' | 'rail' | 'both' | 'sip' | 'knees', Part>
> = {
  her: {
    reach: part(
      [-2, 9],
      [
        '.oo....',
        'osSo...',
        'osSo...',
        'oyvo...',
        'oYyo...',
        'oYyyo..',
        '.oYyyo.',
        '..oYyyo',
        '...oYyy',
        '....oYy',
        '.....oy',
      ],
    ),
    stretch: part(
      [-2, 9],
      [
        '.oo....',
        'osSo...',
        'osSo...',
        'oyvo...',
        'oYyo...',
        'oYyyo..',
        '.oYyyo.',
        '..oYyyo',
        '...oYyy',
        '....oYy',
        '.....oy',
      ],
    ),
    rail: part(
      [2, 19],
      [
        'oYy..........yvo',
        'oYyv........vyvo',
        'oYyyyvvvvvvyyyvo',
        '.oyyyyyssSyyvvo.',
        '..ovvvvsSSvvoo..',
        '...oooooooooo...',
      ],
    ),
    both: part(
      [3, 18],
      [
        '.oo........oo.',
        'oYy........yvo',
        'oYy........yvo',
        'oYyv......vyvo',
        'oyYYv....vyyvo',
        '.oyyss..SSyvo.',
        '..oosS..SSoo..',
        '....oo..oo....',
      ],
    ),
    sip: part(
      [3, 14],
      [
        '.....dddd.....',
        '....oDDDdo....',
        '...osDDDdSo...',
        '..oysDDDdSvo..',
        '..oYvDDDdyvo..',
        '.oYyvoooovyvo.',
        '.oYyvo..ovyvo.',
        'oYyvo....ovyvo',
        'oYyvo....ovyvo',
        'oyvo......ovvo',
        '.oo........oo.',
      ],
    ),
    knees: part(
      [1, 17],
      [
        '.oo............oo.',
        'oYy............yvo',
        'oYyo..........oyvo',
        'oYyo..........oyvo',
        'oyyo..........ovvo',
        '.oss..........SSo.',
        '..oo..........oo..',
      ],
    ),
  },
  him: {
    reach: part(
      [-4, 10],
      [
        '.oo.....',
        'osSo....',
        'osSo....',
        'ossSo...',
        '.osSo...',
        '.ossSo..',
        '..oxkko.',
        '..orkkko',
        '...orkkk',
        '....orkk',
        '.....okk',
      ],
    ),
    stretch: part(
      [-4, 10],
      [
        '.oo.....',
        'osSo....',
        'osSo....',
        'ossSo...',
        '.osSo...',
        '.ossSo..',
        '..oxkko.',
        '..orkkko',
        '...orkkk',
        '....orkk',
        '.....okk',
      ],
    ),
    rail: part(
      [1, 19],
      [
        'orkk..........kkko',
        'orkkkk......kkkkko',
        '.okkkxssssssxkkko.',
        '..oxxsssSSSSSxxo..',
        '...oooooSSSooo....',
        '........ooo.......',
      ],
    ),
    both: part(
      [2, 19],
      [
        'orkk........kkko',
        'orkk........kkko',
        'okkxo......oxkxo',
        'osSo........oSSo',
        '.osssso..oSSSSo.',
        '..oosSo..oSSoo..',
        '....oo....oo....',
      ],
    ),
    sip: part(
      [2, 14],
      [
        '......bbbb......',
        '.....oBBBbo.....',
        '....osBBBbSo....',
        '...ossBBBbSSo...',
        '...osSBBBbSSo...',
        '..osSoooooSSSo..',
        '.osSo......SSSo.',
        'orkko......okkxo',
        'orkko......okkxo',
        'okkxo......okxxo',
        '.ooo........ooo.',
      ],
    ),
    knees: part(
      [0, 18],
      [
        '.oo..............oo.',
        'orkk............kkko',
        'orkko..........okkko',
        'okkxo..........okkxo',
        '.ossso........oSSSo.',
        '..osso........oSSo..',
        '...oo..........oo...',
      ],
    ),
  },
};
