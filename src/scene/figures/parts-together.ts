/**
 * Arms for the pictures of both.
 * Same canvas as parts.ts; side views look right. Drawn by the artist.
 */

import type { Who } from '../life/picture';
import { part, type Part } from './parts';

/** The near arms meet in the middle, the far hands hold on. */
export const DANCE: Record<Who, { near: Part; far: Part }> = {
  her: {
    near: part(
      [9, 17],
      [
        '.......oso',
        '.....oosSo',
        '.vvooyyvo.',
        'vYyyyyvo..',
        'vYyyyvo...',
        'vyyvoo....',
        '.vv.......',
      ],
    ),
    far: part([27, 17], ['oo.', 'sso', 'sSo']),
  },
  him: {
    near: part(
      [8, 17],
      [
        '........oso',
        '......oosSo',
        '.rkooosssSo',
        'rkkkxssSSo.',
        'kkkkxSSoo..',
        'okkxxoo....',
        '.oo........',
      ],
    ),
    far: part([28, 23], ['oo.', 'Sso', 'Sso', 'oo.']),
  },
};

/** Handing over a mug. */
export const GIVE: Record<Who, Part> = {
  her: part(
    [9, 19],
    [
      'vYyv........',
      'vYyyvoo.....',
      'vYyyyyyooo..',
      '.vvyyyyyvsso',
      '...oovvvvsSo',
      '........ooo.',
    ],
  ),
  him: part(
    [8, 19],
    [
      'orkko........',
      'orkkkoo......',
      'okkkkxsooo...',
      '.okkxsssssso.',
      '..oooSSSSsSo.',
      '.....oooooo..',
    ],
  ),
};

/** His arms on her back, seen from behind her. At the canvas of him. */
export const HUG: Record<'over' | 'under', Part> = {
  over: part(
    [-6, 19],
    [
      '...........oookkk..',
      '......oooosskkkkkko',
      '..oosssssssskkkkkko',
      '.ossssssSSSSxkkkxo.',
      '.oSSSSooooooooooo..',
      '..oooo.............',
    ],
  ),
  under: part([-8, 24], ['.ooo.....', 'osssooo..', 'oSssssSo.', '.ooSSSSo.', '...oooo..']),
};

/** His arm around her, seen from behind. At the canvas of him. */
export const AROUND: Part = part(
  [-14, 18],
  [
    '................ook',
    '............oookkkk',
    '.........ooskkkkkkk',
    '.....ooosssskkkkkx.',
    '..oossssssSSoxxxo..',
    '.ossssSSSoooooo....',
    '.oSSSooo...........',
    '..ooo..............',
  ],
);

/** Her hand on the shoulder of the one who sits. */
export const LEAN_ON: Record<'her', Part> = {
  her: part(
    [11, 17],
    [
      '.........ooo.',
      '......ooossso',
      '..vvvooyvvsSo',
      '.vYYYYyyvvoo.',
      'vYyyyyyvvo...',
      'vyyyvvoo.....',
      '.vvv.........',
    ],
  ),
};
