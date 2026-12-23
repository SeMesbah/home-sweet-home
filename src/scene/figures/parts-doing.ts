/**
 * Arms and legs seen from the side, for what the two do.
 * Same canvas as parts.ts; side views look right. Drawn by the artist.
 */

import type { Who } from '../life/picture';
import { part, type Part } from './parts';

/** The arm that holds the kettle high. */
export const POUR: Record<Who, Part> = {
  her: part(
    [11, 7],
    [
      '.........osso',
      '.........osSo',
      '........oyvvo',
      '........oYyvo',
      '.......oYyyvo',
      '.......oYyyvo',
      '......oYyyvo.',
      '......oYyyvo.',
      '.....oYyyvo..',
      '....oYyyyvo..',
      '..vYYyyyvo...',
      '.vYYyyyvo....',
      'vYyyyyvo.....',
      'vYyyvoo......',
      '.vvv.........',
    ],
  ),
  him: part(
    [11, 7],
    [
      '.........osso',
      '.........osSo',
      '........ossSo',
      '........ossSo',
      '.......ossSo.',
      '.......ossSo.',
      '......ossSo..',
      '......ossSo..',
      '.....okkxo...',
      '....okkkxo...',
      '..rkkkkkxo...',
      '.rkkkkkxo....',
      'okkkkxxo.....',
      'okkkxoo......',
      '.ooo.........',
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
      [9, 19],
      [
        '...........oooo...',
        '..vvvvvvvooyvsso..',
        '.vYYYYYYYYyyvsSo..',
        'vYYyyyyyyyyvooo...',
        'vYyyyyyvvoo.......',
        'vyyvvoo...........',
        '.vv...............',
      ],
    ),
    far: part([19, 18], ['..oooo.', 'vvvsso.', 'vvvsSo.']),
  },
  him: {
    near: part(
      [8, 19],
      [
        '.............ooo...',
        '..rkkkkkooooosso...',
        '.rkkkkkkxsssssSo...',
        'okkkkkkkxsssSSo....',
        'okkkkkxxooooo......',
        'okkxxoo............',
        '.oo................',
      ],
    ),
    far: part([20, 18], ['.oooo.', 'SSsso.', 'SSSSo.']),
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
    [10, 27],
    [
      '..........oooo',
      '........oovsso',
      '...vvvoovyvsSo',
      '..vYYYyyyvvoo.',
      '.vYyyyyvvoo...',
      '.vyyvvoo......',
      '..vv..........',
    ],
  ),
  him: part(
    [10, 27],
    [
      '..........oooo',
      '........ooosso',
      '...rkkooosssSo',
      '..rkkkxssSSoo.',
      '.okkkkxooo....',
      '.okkxoo.......',
      '..oo..........',
    ],
  ),
};

export const ARM: Record<Who, Record<'carry' | 'up' | 'table' | 'lap' | 'sip', Part>> = {
  her: {
    carry: part(
      [8, 19],
      [
        'vYyv......',
        'vYyv......',
        'vYyvoo....',
        'vYyYyyoo..',
        '.vyyyyvsso',
        '..vvvvvsSo',
        '.......oo.',
      ],
    ),
    up: part(
      [10, 12],
      [
        '.........osso',
        '.........osSo',
        '.......ooyvo.',
        '.....ooYyvo..',
        '...ooYyyvo...',
        '.vvYYyyvo....',
        'vYYyyyvo.....',
        'vYyyyvo......',
        'vyyvoo.......',
        '.vv..........',
      ],
    ),
    table: part(
      [9, 24],
      [
        '........ooo.',
        '..vvvvvyvsso',
        '.vYYYyyyvsSo',
        'vYyyyyvvooo.',
        'vyyvvoo.....',
        '.vv.........',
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
      [
        'orkko.....',
        'orkko.....',
        'okkxoo....',
        'osSsssoo..',
        '.osssSssso',
        '..ooSSSsSo',
        '.......oo.',
      ],
    ),
    up: part(
      [10, 12],
      [
        '.........osso',
        '.........osSo',
        '.......oossSo',
        '.....oosssSo.',
        '...ooossSSo..',
        '.rkkxssSoo...',
        'okkkxoo......',
        'okkkxo.......',
        'okxxo........',
        '.oo..........',
      ],
    ),
    table: part(
      [9, 24],
      [
        '........ooo.',
        '.rkkoooosss.',
        'rkkkxssssSSo',
        'okkkxSSSooo.',
        'okxxooo.....',
        '.oo.........',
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
