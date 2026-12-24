/**
 * Arms and legs seen from the side, for what the two do.
 * Same canvas as parts.ts; side views look right. Drawn by the artist.
 */

import type { Who } from '../life/picture';
import { part, type Part } from './parts';

/** The arm that holds the kettle high. */
export const POUR: Record<Who, Part> = {
  her: part(
    [9, 14],
    [
      '........oo.',
      '......oosso',
      '.vvYYyyvsSo',
      'vYYyyyyyvo.',
      'vYyyyyvoo..',
      'vYyyvoo....',
      'vyyvo......',
      '.vvo.......',
    ],
  ),
  him: part(
    [9, 14],
    [
      '........oo.',
      '.....ooosso',
      '.rkkkxsssSo',
      'rkkkkxssSo.',
      'okkkkxooo..',
      'okkkxo.....',
      'okxxo......',
      '.ooo.......',
    ],
  ),
};

/** Thighs on the cushion of the desk chair. */
export const SEATED: Record<Who, Part> = {
  her: part(
    [6, 24],
    [
      'oJjjjjjjjno...',
      'oJjjjjjjjjnno.',
      'oJjjjjjjjjjnno',
      '.oooooooJjjjno',
      '.......oJjjjno',
      '.......oJjjjno',
      '.......oJjjno.',
      '.......oJjjno.',
      '.......oJjjno.',
      '.......oJjjno.',
      '.......oKKKKo.',
      '.......oZZZzo.',
      '.......oZZZZzo',
      '.......ooooooo',
    ],
  ),
  him: part(
    [5, 24],
    [
      'oJjjjjjjjjco...',
      'oJjjjjjjjjjcco.',
      'oJjjjjjjjjjjcco',
      '.ooooooooJjjjco',
      '........oJjjjco',
      '........oJjjjco',
      '........oJjjco.',
      '........oJjjco.',
      '........oJjjco.',
      '........oJjjco.',
      '........oNNNNo.',
      '........oZZZzo.',
      '........oZZZZzo',
      '........ooooooo',
    ],
  ),
};

/** Hands on the keyboard. */
export const TYPE: Record<Who, { near: Part; far: Part }> = {
  her: {
    near: part(
      [9, 20],
      ['vYyv.......', 'vYyvooosso.', 'vYyyyyysSo.', '.vyyyyvoo..', '..vvvoo....'],
    ),
    far: part([15, 19], ['..oo.', 'vvsso', 'vvsSo', '.ooo.']),
  },
  him: {
    near: part(
      [8, 20],
      ['orkko......', 'orkkxooosso', 'okkxsssssSo', '.okxssSSoo.', '..ooooo....'],
    ),
    far: part([15, 19], ['..oo.', 'SSsso', 'SSSSo', '.ooo.']),
  },
};

export const FLOOR_LEGS: Record<Who, Part> = {
  her: part(
    [3, 32],
    [
      '..oJjjjjjjoo......',
      '.oJjjjjjjjjnnoo...',
      '.oJjjjjjjjjjjnnKo.',
      '.oJjjnnnnnnnnKZZzo',
      '..oooooooooooZZZzo',
      '.............oooo.',
    ],
  ),
  him: part(
    [2, 32],
    [
      '..oJjjjjjjjoo......',
      '.oJjjjjjjjjjccoo...',
      '.oJjjjjjjjjjjjccNo.',
      '.oJjjcccccccccNZZzo',
      '..ooooooooooooZZZzo',
      '..............oooo.',
    ],
  ),
};

/** The hand under the tube of the telescope. */
export const LOOK: Record<Who, Part> = {
  her: part(
    [10, 26],
    ['......oo.', '.....osso', '.vvooyvSo', 'vYYyyyvo.', 'vYyyyvo..', 'vyyvoo...', '.vvo.....'],
  ),
  him: part(
    [10, 26],
    ['......oo.', '....oosso', '.rkkxssSo', 'rkkkxsSo.', 'okkkxoo..', 'okxxo....', '.ooo.....'],
  ),
};

export const ARM: Record<Who, Record<'carry' | 'up' | 'table' | 'lap' | 'sip', Part>> = {
  her: {
    carry: part(
      [8, 19],
      ['vYyv.....', 'vYyv.....', 'vYyvoo...', 'vYyYyyoo.', '.vyyyysso', '..vvvvsSo', '......oo.'],
    ),
    up: part(
      [9, 13],
      [
        '.......oo.',
        '......osso',
        '.....oysSo',
        '....oYyvo.',
        '.vvoYyyvo.',
        'vYYyyyvo..',
        'vYyyyvo...',
        'vYyyvo....',
        'vyyvo.....',
        '.vvo......',
      ],
    ),
    table: part(
      [9, 22],
      [
        '.......oo.',
        '......osso',
        '.vvvooysSo',
        'vYYYyyyvo.',
        'vYyyyyvo..',
        'vYyyvoo...',
        'vyyvo.....',
        '.vvo......',
      ],
    ),
    lap: part([8, 26], ['vYyv....', 'vYyvo...', 'vYyyvoo.', '.vyyyvso', '..oovsSo', '.....oo.']),
    sip: part(
      [10, 11],
      [
        '......oooo..',
        '......oDDDo.',
        '.....osDDdo.',
        '.....osSDdo.',
        '....oyvooo..',
        '..voYyvo....',
        '.vYYyyvo....',
        'vYYyyvo.....',
        'vYyyvo......',
        'vyyvo.......',
        '.vvv........',
      ],
    ),
  },
  him: {
    carry: part(
      [8, 19],
      ['orkko....', 'orkko....', 'okkxoo...', 'okxsssoo.', '.ossSssso', '..ooSSsSo', '......oo.'],
    ),
    up: part(
      [9, 13],
      [
        '.......oo.',
        '......osso',
        '.....ossSo',
        '....ossSo.',
        '.rkkxsSo..',
        'rkkkkxo...',
        'okkkkxo...',
        'okkkxo....',
        'okxxo.....',
        '.ooo......',
      ],
    ),
    table: part(
      [9, 22],
      [
        '.......oo.',
        '.....oosso',
        '.rkkxsssSo',
        'rkkkxssSo.',
        'okkkxooo..',
        'okkxo.....',
        'okxxo.....',
        '.ooo......',
      ],
    ),
    lap: part([8, 26], ['orkko...', 'orkkxo..', 'okkxsoo.', '.osssSso', '..oosSSo', '.....oo.']),
    sip: part(
      [10, 11],
      [
        '......oooo..',
        '......oBBBo.',
        '.....osBBbo.',
        '.....osSBbo.',
        '....ossSoo..',
        '...ossSo....',
        '.rkkxSo.....',
        'okkkxo......',
        'okkkxo......',
        'okxxo.......',
        '.oo.........',
      ],
    ),
  },
};

/** Kneeling on one knee. */
export const KNEEL: Record<Who, Part> = {
  her: part(
    [2, 30],
    [
      '....oJjjjjjno....',
      '....oJjjjjjjnno..',
      '...oJjjjjjjjjnno.',
      '..oJjjjnnooJjjno.',
      '.ooJjjnno..oJjno.',
      'ozKJjnno...oKKKo.',
      'ozzKnno....oZZZzo',
      'oooooo.....oooooo',
    ],
  ),
  him: part(
    [1, 30],
    [
      '....oJjjjjjjco....',
      '....oJjjjjjjjcco..',
      '...oJjjjjjjjjjcco.',
      '..oJjjjcccoJjjjco.',
      '.ooJjjcco..oJjjco.',
      'ozNJjcco...oNNNNo.',
      'ozzNcco....oZZZZzo',
      'oooooo.....ooooooo',
    ],
  ),
};

/** Fingers over the lower edge of log and tray. */
export const FINGERS: Record<Who, Part> = {
  her: part([4, 22], ['ss........SS', 'sS........SS', 'oo........oo']),
  him: part([3, 22], ['sss........SSS', 'sSS........SSS', 'ooo........ooo']),
};

/** Sitting cross-legged, seen from the front. */
export const CROSSED: Record<Who, Part> = {
  her: part(
    [0, 31],
    [
      '..oJJjjjnooJjjjnno..',
      '.oJjjjjnnnJJjjjjnno.',
      'oJjjjnnnjjjjnnnjjnno',
      'oKKzZonnnnnnnnoZzKKo',
      '.oooooooooooooooooo.',
    ],
  ),
  him: part(
    [-1, 31],
    [
      '..oJJjjjjcooJjjjjcco..',
      '.oJjjjjccccJjjjjjjcco.',
      'oJjjjjccjjjjjcccjjjcco',
      'oNNzZocccccccccoZzNNNo',
      '.oooooooooooooooooooo.',
    ],
  ),
};
