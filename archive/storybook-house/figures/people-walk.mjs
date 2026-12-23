// Walking in 8 pictures, one for every 2.25 px of way: 0, 2, 4, 6 are the four of people-parts.mjs, the others lie between them.
import { WALK_LEGS } from './people-parts.mjs';
import { part } from './doing-parts.mjs';

/** 1: the front foot flat, the other lifts its heel. 3: the carrying foot behind, the other swings past. 5 and 7: the same with the legs changed. */
const BETWEEN = {
  her: [
    part([2, 27], ['....oJjjjjnno....', '....oJjjjjnno....', '....onJjjjjno....', '...onnoJjjjno....', '...onnooJjjno....', '...onnooJjjno....', '..oKKnooJjjno....', '..ozzKooKKKKo....', '..ozzzooZZZzo....', '...ozzooZZZZZo...', '....oo..oooooo...']),
    part([2, 26], ['....oJjjjjnno....', '....oJjjjjnno....', '....oJjjjjnno....', '....oJjjjnnno....', '....oJjjonnno....', '...oJjjnoonnno...', '...oJjno..onno...', '..oJjjno..onnno..', '..oKKKKo..oKKKo..', '..oZZZzo..ozzzzo.', '..oZZZZZo..oooo..', '...oooooo........']),
    part([2, 27], ['....oJjjjjnno....', '....oJjjjjnno....', '....oJjjjnnno....', '...oJjjjnnnno....', '...oJjjnonnno....', '...oJjnoonnno....', '..oKKjoonnno.....', '..oZZKooKKKKo....', '..oZZzoozzzzo....', '...oZZoozzzzzo...', '....oo..oooooo...']),
    part([2, 26], ['....oJjjjjnno....', '....oJjjjjnno....', '....oJjjjjnno....', '....onJjjjjno....', '....onnJjjjno....', '...onnnoJjjjno...', '...onno..oJjno...', '...onno..oJjjno..', '..oKKKKo.oKKKKo..', '..ozzzzo..oZZZzo.', '..ozzzzzo..oooo..', '...oooooo........']),
  ],
  him: [
    part([2, 27], ['...oJjjjjjcco....', '...oJjjjjjcco....', '...occJjjjjco....', '...occoJjjjco....', '...occooJjjco....', '...occooJjjco....', '..oNNcooJjjco....', '..ozzNooNNNNo....', '..ozzzooZZZzo....', '...ozzooZZZZZo...', '....oo..oooooo...']),
    part([2, 26], ['...oJjjjjjcco....', '...oJjjjjjcco....', '...oJjjjjjcco....', '...oJjjjjccco....', '...oJjjjocccco...', '...oJjjcooccco...', '...oJjco..occo...', '..oJjjco..occco..', '..oNNNNo..oNNNo..', '..oZZZZo..ozzzzo.', '..oZZZZZo..oooo..', '...oooooo........']),
    part([2, 27], ['...oJjjjjjcco....', '...oJjjjjjcco....', '...oJjjjjccco....', '...oJjjjcccco....', '...oJjjcoccco....', '...oJjcooccco....', '..oNNjooccco.....', '..oZZNooNNNNo....', '..oZZzoozzzzo....', '...oZZoozzzzzo...', '....oo..oooooo...']),
    part([2, 26], ['...oJjjjjjcco....', '...oJjjjjjcco....', '...oJjjjjjcco....', '...ocJjjjjcco....', '...occJjjjjco....', '...occcoJjjjco...', '...occo..oJjco...', '...occo..oJjjco..', '..oNNNNo.oNNNNo..', '..ozzzzo..oZZZZo.', '..ozzzzzo..oooo..', '...oooooo........']),
  ],
};
export const WALK8 = Object.fromEntries(['her', 'him'].map((who) => [who, [0, 1, 2, 3, 4, 5, 6, 7].map((n) => (n % 2 ? BETWEEN[who][n >> 1] : WALK_LEGS[who][n / 2]))]));

/** The near arm half forward and half back. */
export const HALF = {
  her: {
    1: part([8, 19], ['vYyv.', 'vYyv.', 'vYyv.', 'vYyv.', '.vYyv', '.vYyv', '.vyyv', '..ssS', '...oo']),
    '-1': part([7, 19], ['.vYyv', '.vYyv', '.vYyv', '.vYyv', 'vYyv.', 'vYyv.', 'vyyv.', 'ssS..', 'oo...']),
  },
  him: {
    1: part([8, 19], ['orkko.', 'orkko.', 'okkxo.', '.osSo.', '.osSo.', '..osSo', '..osSo', '..osSo', '...oo.']),
    '-1': part([7, 19], ['.orkko', '.orkko', '.okkxo', '..osSo', '..osSo', '.osSo.', '.osSo.', '.osSo.', '..oo..']),
  },
};
/** In halves: how far the near arm is forward (2 = fully), and how many rows the body is raised. */
export const SWING = [-2, -1, 0, 1, 2, 1, 0, -1];
export const RISE = [0, 0, -1, -1, 0, 0, -1, -1];
