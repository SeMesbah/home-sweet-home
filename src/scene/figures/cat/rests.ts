/** The cat in one place: sitting, washing, stretching, playing with a ball of wool and asleep. */

import { CAT_SLEEPS } from '../cat';
import { build, done, leg, outlined, stamp, tail } from './build';
import { AWAKE, SHUT } from './heads';

/** The sitting body of ../cat.ts without its head. */
const SITTING = [
  '.oCccccccCoo............',
  '.occccccccGGo...........',
  '.occccccccGGGo..........',
  '.ocCccccCccGGGo.........',
  '.occcccccccGGGGo........',
  '.occcccccccGGGGo........',
  '.ocCcocCcccccGGo........',
  '.occcoccccCCcccGo.......',
  '..oooooooooooooo........',
];
const FACE = [
  '..oo.....oo.',
  '.ogpo...opGo',
  '.oggoooooGGo',
  'ogggccccGGGo',
  'oggccccccGGo',
  'occkkcckkcco',
  'occkkcckkcco',
  'occakccakcco',
  'obbccppccbbo',
];
const FACE_SHUT = FACE.map((row, i) => {
  if (i === 5 || i === 6) return 'occcccccccco';
  return i === 7 ? 'occkkcckkcco' : row;
});
/** The tail at rest and flicked. */
const TAILS = [
  done(['....oo.', '...occo', '...oGGo', '..oGGo.', 'ooGGo..', 'GGGo...', 'ooo....'], 18, 21),
  done(['.oo....', 'occo...', 'oGGo...', '.oGGo..', '.oGGo..', 'GGGo...', 'ooo....'], 19, 21),
] as const;

const seated = (face: readonly string[], t: 0 | 1, ...more: ReturnType<typeof outlined>[]) =>
  build(TAILS[t], done(SITTING, 4, 19), done(face, 4, 10), ...more);

export const sit = [seated(FACE, 0), seated(FACE, 1)];

/** 0: licks the lifted paw, 1: rubs the ear with it. */
export const wash = [
  seated(
    FACE_SHUT.map((row, i) => (i === 8 ? 'obbcwwccbbo.' : row)),
    0,
    outlined(stamp(['.cc..', 'cccc.', 'ccccc', '.cccc', '..ccc'], 5, 19)),
  ),
  seated(
    FACE_SHUT,
    0,
    outlined(stamp(['.ccc', 'cccc', 'ccc.', 'ccc.', 'ccc.', '.ccc', '.ccc', '..cc'], 3, 12)),
  ),
];

/** Chest on the floor, the hind end up. */
const BOWED = [
  '.........cccGGc.',
  '.......cccGGGGGc',
  '......ccccGGGGGc',
  '.....cccccGGGGcc',
  '...cccccccccGccc',
  '..ccccccccccccCc',
  'ccccccccccc.ccCc',
  'cccccccccc..cccC',
];

/** Front paws far out. */
export const stretch = [
  build(
    outlined(
      tail([
        [26, 15],
        [28, 11],
        [27, 7],
        [25, 5],
      ]),
    ),
    outlined(leg(22, 23, 26, 0, 'C', 2)),
    outlined(
      stamp(BOWED, 11, 17),
      leg(24, 24, 26, 0),
      stamp(['ccccccccccccccc', 'cccccccccccccc.'], 1, 25),
    ),
    done(SHUT, 4, 14),
  ),
];

/** A ball of wool with a loose thread. It belongs to this pose. */
const WOOL = ['.rrr.', 'rrwrr', 'rwrRr', 'rrRrR', '.RRR.'];
const LOW = [
  '.....ccGGGGc...',
  '..ccccGGGGGGcc.',
  '.cccccGGGGGGGcc',
  'ccccccccGGGGccc',
  'ccccccccccccccc',
  'cccccccccccccCc',
  'CCccCCCCCCccccC',
];

export const play = [
  build(
    outlined(
      tail([
        [25, 22],
        [28, 21],
        [29, 17],
      ]),
    ),
    outlined(stamp(LOW, 11, 20)),
    done(AWAKE, 5, 13),
    outlined(stamp(['.cc.', 'cccc', 'cccc', '.ccc', '..ccc', '...ccc'], 3, 16)),
    outlined(stamp(WOOL, 2, 22)),
  ),
  build(
    outlined(
      tail([
        [25, 22],
        [28, 21],
        [30, 19],
      ]),
    ),
    outlined(stamp(LOW, 11, 20)),
    done(AWAKE, 5, 14),
    outlined(stamp(WOOL, 1, 22)),
    outlined(stamp(['ccc...', 'cccccc', '.ccccc'], 4, 22)),
  ),
];

/** The rows of the sleeping cat that move as it breathes. */
const BREATH = [
  '.ogpo...opGo.oooooo.....',
  '.oggoooooGGoocccGGGoo...',
  'ogggccccGGGGCcccGGGGGo..',
  'oggccccccGGcCcccGGGGGco.',
];

/** The two "z" are not part of it. */
export const sleep = [
  build(done(CAT_SLEEPS, 4, 16)),
  build(done(CAT_SLEEPS, 4, 16), done(BREATH, 4, 17)),
];
