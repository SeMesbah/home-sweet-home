/**
 * Legs: standing, walking and climbing, the last with the arms that go with it.
 * Canvas of a person: column 0 is x - 10, row 37 holds the soles (feetY - 1). A part is rows of
 * characters at [column, row] of that canvas, in the colours of its owner. Drawn by the artist.
 */

import type { Who } from '../life/picture';
import { part, type Part, type Side } from './parts';

/* ---------- legs: row 27 is the waist, row 37 the soles ---------- */
export const LEGS: Record<Who, Record<Side, Part>> = {
  her: {
    front: part(
      [4, 27],
      [
        'oJjjnnjjjnno',
        'oJjjnnjjjnno',
        'oJjjnoojjnno',
        'oJjjno.ojjno',
        'oJjjno.ojjno',
        '.oJjno.ojno.',
        '.oJjno.ojno.',
        '.oKKKo.oKKo.',
        '.oZZzo.oZzo.',
        'oZZZzo.oZZzo',
        'oooooo.ooooo',
      ],
    ),
    back: part(
      [4, 27],
      [
        'oJjjjnjjjnno',
        'oJjjjnjjjnno',
        'oJjjnoojjnno',
        'oJjjno.ojjno',
        'oJjjno.ojjno',
        '.oJjno.ojno.',
        '.oJjno.ojno.',
        '.oKKKo.oKKo.',
        '.oZZzo.oZzo.',
        '.oZZzo.oZzo.',
        '.ooooo.oooo.',
      ],
    ),
    right: part(
      [6, 27],
      [
        'oJjjjjnno.',
        'oJjjjjnno.',
        'oJjjjjno..',
        '.oJjjnno..',
        '.oJjjno...',
        '.oJjjno...',
        '.oJjjno...',
        '.oKKKKo...',
        '.oZZZzo...',
        '.oZZZZzo..',
        '.ooooooo..',
      ],
    ),
  },
  him: {
    front: part(
      [4, 27],
      [
        'oJjjjjjjjcco',
        'oJjjjccjjcco',
        'oJjjcoojjcco',
        'oJjjco.ojjco',
        'oJjjco.ojjco',
        'oJjjco.ojjco',
        '.oJjco.ojco.',
        '.oNNNo.oNNo.',
        '.oZZzo.oZzo.',
        'oZZZzo.oZZzo',
        'oooooo.ooooo',
      ],
    ),
    back: part(
      [4, 27],
      [
        'oJjjjjjjjcco',
        'oJjjjcjjjcco',
        'oJjjcoojjcco',
        'oJjjco.ojjco',
        'oJjjco.ojjco',
        'oJjjco.ojjco',
        '.oJjco.ojco.',
        '.oNNNo.oNNo.',
        '.oZZzo.oZzo.',
        '.oZZzo.oZzo.',
        '.ooooo.oooo.',
      ],
    ),
    right: part(
      [5, 27],
      [
        'oJjjjjjcco.',
        'oJjjjjjcco.',
        'oJjjjjjco..',
        '.oJjjjjco..',
        '.oJjjjco...',
        '.oJjjjco...',
        '.oJjjjco...',
        '.oNNNNNo...',
        '.oZZZZzo...',
        '.oZZZZZzo..',
        '.oooooooo..',
      ],
    ),
  },
};

/* ---------- walking to the right, 4 pictures, one for every 4.5 px (18 px a second) ----------
   0 near leg in front, 1 near leg carries, 2 far leg in front, 3 far leg carries. In 1 and 3 the body is 1 px higher.
   A foot on the floor moves back 4.5 px in every picture, so it stays where it is in the room. */
export const WALK_LEGS: Record<Who, readonly Part[]> = {
  her: [
    part(
      [2, 27],
      [
        '....oJjjjjnno....',
        '....onJjjjjno....',
        '....onnJjjjno....',
        '...onnooJjjjno...',
        '...onno.oJjjno...',
        '..onnno..oJjjno..',
        '..onno...oJjjno..',
        '.oKKKo...oKKKKo..',
        '.ozzzzo..oZZZzo..',
        '..ozzzo..oZZZZZo.',
        '...oooo...oooooo.',
      ],
    ),
    part(
      [2, 26],
      [
        '....oJjjjjnno....',
        '....oJjjjjnno....',
        '....oJjjjjnno....',
        '....onJjjjno.....',
        '....onJjjnno.....',
        '....onoJjjno.....',
        '...onnoJjjno.....',
        '...oKKoJjjno.....',
        '..ozzzoKKKKo.....',
        '..ozzzoZZZzo.....',
        '...oooooZZZZo....',
        '......oooooo.....',
      ],
    ),
    part(
      [2, 27],
      [
        '....oJjjjjnno....',
        '....oJjjjjnno....',
        '....oJjjjnnno....',
        '...oJjjnonnnno...',
        '...oJjno.onnno...',
        '..oJjjno..onnno..',
        '..oJjno...onnno..',
        '.oKKKo...oKKKKo..',
        '.oZZZzo..ozzzzo..',
        '..oZZzo..ozzzzzo.',
        '...oooo...oooooo.',
      ],
    ),
    part(
      [2, 26],
      [
        '....oJjjjjnno....',
        '....oJjjjjnno....',
        '....oJjjjjnno....',
        '....oJjjjnno.....',
        '....oJjjnnno.....',
        '....oJjjonno.....',
        '...oJjjoonno.....',
        '...oKKKoonno.....',
        '..oZZZooKKKo.....',
        '..oZZZzozzzo.....',
        '...oooooozzzo....',
        '......oooooo.....',
      ],
    ),
  ],
  him: [
    part(
      [2, 27],
      [
        '...oJjjjjjcco....',
        '...ocJjjjjcco....',
        '...occJjjjjco....',
        '..occcoJjjjjco...',
        '..occco.oJjjco...',
        '..occo...oJjjco..',
        '.occco...oJjjco..',
        '.oNNNo...oNNNNo..',
        '.ozzzzo..oZZZZo..',
        '..ozzzo..oZZZZZo.',
        '...oooo...oooooo.',
      ],
    ),
    part(
      [2, 26],
      [
        '...oJjjjjjcco....',
        '...oJjjjjjcco....',
        '...oJjjjjjcco....',
        '...ocJjjjjco.....',
        '...ocJjjjjco.....',
        '...occoJjjco.....',
        '...occoJjjco.....',
        '...oNNoJjjco.....',
        '..ozzzoNNNNo.....',
        '..ozzzoZZZZo.....',
        '...oooooZZZZo....',
        '......oooooo.....',
      ],
    ),
    part(
      [2, 27],
      [
        '...oJjjjjjcco....',
        '...oJjjjjccco....',
        '...oJjjjjccco....',
        '..oJjjjcocccco...',
        '..oJjjco.occco...',
        '..oJjco...occco..',
        '.oJjjco...occco..',
        '.oNNNo...oNNNNo..',
        '.oZZZZo..ozzzzo..',
        '..oZZZo..ozzzzzo.',
        '...oooo...oooooo.',
      ],
    ),
    part(
      [2, 26],
      [
        '...oJjjjjjcco....',
        '...oJjjjjjcco....',
        '...oJjjjjjcco....',
        '...oJjjjjcco.....',
        '...oJjjjccco.....',
        '...oJjjcoccco....',
        '...oJjcooccco....',
        '...oNNNoocco.....',
        '..oZZZooNNNo.....',
        '..oZZZZozzzo.....',
        '...oooooozzzo....',
        '......oooooo.....',
      ],
    ),
  ],
};

/* ---------- climbing, from behind: hands on the rungs, 2 pictures, one for every 5 px ---------- */
export const CLIMB: Record<Who, Record<'high' | 'low' | 'legs', Part>> = {
  her: {
    // high: the hand on the rail above the hair; low: the elbow of the other arm. Mirrored for the second picture.
    high: part(
      [-1, 11],
      [
        '...ooo.',
        '..osSo.',
        '..osSo.',
        '.oyvo..',
        'oYyo...',
        'oYyo...',
        'oYyyo..',
        '.oYyyo.',
        '..oYyyo',
        '...oYyy',
        '....oyy',
      ],
    ),
    low: part([15, 16], ['oo..', 'yvo.', 'yyvo', 'yyvo', 'yyvo', 'yvo.', 'oo..']),
    legs: part(
      [4, 27],
      [
        'oJjjjnjjjnno',
        'oJjjjnjjjnno',
        'oJjjnnojjnno',
        'oJjjnoojjno.',
        'oKKKKoojjno.',
        'oZZZzo.ojno.',
        'oZZZzo.ojno.',
        '.oooo..oKKo.',
        '.......oZzo.',
        '.......oZzo.',
        '.......oooo.',
      ],
    ),
  },
  him: {
    high: part(
      [-1, 11],
      [
        '...ooo..',
        '..osSo..',
        '..osSo..',
        '.ossSo..',
        'ossSo...',
        'ossSo...',
        'okxko...',
        'orkkko..',
        '.orkkko.',
        '..orkkkk',
        '...okkkk',
      ],
    ),
    low: part([15, 17], ['oo...', 'kko..', 'kkko.', 'kkkxo', 'okSSo', '.oSSo', '..oo.']),
    legs: part(
      [4, 27],
      [
        'oJjjjcjjjcco',
        'oJjjjcjjjcco',
        'oJjjccojjcco',
        'oJjjcoojjcco',
        'oNNNNoojjco.',
        'oZZZzo.ojco.',
        'oZZZzo.ojco.',
        '.oooo..oNNo.',
        '.......oZzo.',
        '.......oZzo.',
        '.......oooo.',
      ],
    ),
  },
};
