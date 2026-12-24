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
    far: part([20, 19], ['oo.', 'sso', 'sSo']),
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
    far: part([20, 23], ['oo.', 'Sso', 'Sso', 'oo.']),
  },
};

/** Handing over a mug. */
export const GIVE: Record<Who, Part> = {
  her: part(
    [9, 19],
    ['vYyv......', 'vYyyvo....', 'vYyyyyooo.', '.vyyyyysso', '..vvvvvsSo', '.......oo.'],
  ),
  him: part(
    [8, 19],
    ['orkko......', 'orkkkoo....', 'okkkkxoooo.', '.okkxssssso', '..ooosSSsSo', '.....ooooo.'],
  ),
};

/** His arm on her back, seen from behind her, and the other one in front of him. At the canvas of him. */
export const HUG: Record<'over' | 'under', Part> = {
  over: part(
    [-5, 19],
    ['.....oookk..', '..ooossxkkko', '.osssssxkkko', '.oSSSSSoxxo.', '..ooooo.oo..'],
  ),
  under: part([13, 19], ['..kkko', '..kkko', '.okkxo', 'osSSo.', 'osSo..', '.oo...']),
};

/** His arm around her, seen from behind. At the canvas of him. */
export const AROUND: Part = part(
  [-6, 18],
  ['......ook', '...oookkk', '.oosskkkk', 'osssskkkx', 'oSSSooxx.', '.ooo..oo.'],
);
