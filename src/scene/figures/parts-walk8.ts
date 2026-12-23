/**
 * The pictures between the four of walking, so that a walk has eight.
 * Same canvas as parts.ts; side views look right. Drawn by the artist.
 */

import type { Who } from '../life/picture';
import { part, type Part } from './parts';
import { WALK_LEGS } from './parts-legs';

/** 1: the front foot flat, the other lifts its heel. 3: the other swings past. 5 and 7: the legs changed. */
const BETWEEN: Record<Who, readonly Part[]> = {
  her: [
    part(
      [2, 27],
      [
        '....oJjjjjnno....',
        '....oJjjjjnno....',
        '....onJjjjjno....',
        '...onnoJjjjno....',
        '...onnooJjjno....',
        '...onnooJjjno....',
        '..oKKnooJjjno....',
        '..ozzKooKKKKo....',
        '..ozzzooZZZzo....',
        '...ozzooZZZZZo...',
        '....oo..oooooo...',
      ],
    ),
    part(
      [2, 26],
      [
        '....oJjjjjnno....',
        '....oJjjjjnno....',
        '....oJjjjjnno....',
        '....oJjjjnnno....',
        '....oJjjonnno....',
        '...oJjjnoonnno...',
        '...oJjno..onno...',
        '..oJjjno..onnno..',
        '..oKKKKo..oKKKo..',
        '..oZZZzo..ozzzzo.',
        '..oZZZZZo..oooo..',
        '...oooooo........',
      ],
    ),
    part(
      [2, 27],
      [
        '....oJjjjjnno....',
        '....oJjjjjnno....',
        '....oJjjjnnno....',
        '...oJjjjnnnno....',
        '...oJjjnonnno....',
        '...oJjnoonnno....',
        '..oKKjoonnno.....',
        '..oZZKooKKKKo....',
        '..oZZzoozzzzo....',
        '...oZZoozzzzzo...',
        '....oo..oooooo...',
      ],
    ),
    part(
      [2, 26],
      [
        '....oJjjjjnno....',
        '....oJjjjjnno....',
        '....oJjjjjnno....',
        '....onJjjjjno....',
        '....onnJjjjno....',
        '...onnnoJjjjno...',
        '...onno..oJjno...',
        '...onno..oJjjno..',
        '..oKKKKo.oKKKKo..',
        '..ozzzzo..oZZZzo.',
        '..ozzzzzo..oooo..',
        '...oooooo........',
      ],
    ),
  ],
  him: [
    part(
      [2, 27],
      [
        '...oJjjjjjcco....',
        '...oJjjjjjcco....',
        '...occJjjjjco....',
        '...occoJjjjco....',
        '...occooJjjco....',
        '...occooJjjco....',
        '..oNNcooJjjco....',
        '..ozzNooNNNNo....',
        '..ozzzooZZZzo....',
        '...ozzooZZZZZo...',
        '....oo..oooooo...',
      ],
    ),
    part(
      [2, 26],
      [
        '...oJjjjjjcco....',
        '...oJjjjjjcco....',
        '...oJjjjjjcco....',
        '...oJjjjjccco....',
        '...oJjjjocccco...',
        '...oJjjcooccco...',
        '...oJjco..occo...',
        '..oJjjco..occco..',
        '..oNNNNo..oNNNo..',
        '..oZZZZo..ozzzzo.',
        '..oZZZZZo..oooo..',
        '...oooooo........',
      ],
    ),
    part(
      [2, 27],
      [
        '...oJjjjjjcco....',
        '...oJjjjjjcco....',
        '...oJjjjjccco....',
        '...oJjjjcccco....',
        '...oJjjcoccco....',
        '...oJjcooccco....',
        '..oNNjooccco.....',
        '..oZZNooNNNNo....',
        '..oZZzoozzzzo....',
        '...oZZoozzzzzo...',
        '....oo..oooooo...',
      ],
    ),
    part(
      [2, 26],
      [
        '...oJjjjjjcco....',
        '...oJjjjjjcco....',
        '...oJjjjjjcco....',
        '...ocJjjjjcco....',
        '...occJjjjjco....',
        '...occcoJjjjco...',
        '...occo..oJjco...',
        '...occo..oJjjco..',
        '..oNNNNo.oNNNNo..',
        '..ozzzzo..oZZZZo.',
        '..ozzzzzo..oooo..',
        '...oooooo........',
      ],
    ),
  ],
};

/** 0, 2, 4 and 6 are the four of WALK_LEGS. */
const walk8 = (who: Who): readonly Part[] =>
  WALK_LEGS[who].flatMap((legs, n) => [legs, BETWEEN[who][n] as Part]);

export const WALK8: Record<Who, readonly Part[]> = { her: walk8('her'), him: walk8('him') };

/** The near arm half forward (1) and half back (-1). */
export const HALF: Record<Who, Record<1 | -1, Part>> = {
  her: {
    1: part(
      [8, 19],
      ['vYyv.', 'vYyv.', 'vYyv.', 'vYyv.', '.vYyv', '.vYyv', '.vyyv', '..ssS', '...oo'],
    ),
    [-1]: part(
      [7, 19],
      ['.vYyv', '.vYyv', '.vYyv', '.vYyv', 'vYyv.', 'vYyv.', 'vyyv.', 'ssS..', 'oo...'],
    ),
  },
  him: {
    1: part(
      [8, 19],
      ['orkko.', 'orkko.', 'okkxo.', '.osSo.', '.osSo.', '..osSo', '..osSo', '..osSo', '...oo.'],
    ),
    [-1]: part(
      [7, 19],
      ['.orkko', '.orkko', '.okkxo', '..osSo', '..osSo', '.osSo.', '.osSo.', '.osSo.', '..oo..'],
    ),
  },
};
