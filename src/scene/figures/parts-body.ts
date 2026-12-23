/**
 * Bodies without arms, and the arms.
 * Canvas of a person: column 0 is x - 10, row 37 holds the soles (feetY - 1). A part is rows of
 * characters at [column, row] of that canvas, in the colours of its owner. Drawn by the artist.
 */

import type { Who } from '../life/picture';
import { part, type Part, type Side } from './parts';

/** 0 hangs, 1 forward, -1 back. */
export type Swing = -1 | 0 | 1;

export interface Arms {
  frontLeft: Part;
  frontRight: Part;
  backLeft: Part;
  backRight: Part;
  near: Record<Swing, Part>;
  far: Record<Swing, Part>;
}

/* ---------- bodies without arms ---------- */
export const BODIES: Record<Who, Record<Side, Part>> = {
  her: {
    front: part(
      [0, 17],
      [
        '.....dYytsstyyh.....',
        '....oYYyttttyyyo....',
        '....vYyyttttyyvv....',
        '....vYyyttttyyvv....',
        '....vYyyttttyyvv....',
        '....vYyyttttyyvv....',
        '....vYyyttttyyvv....',
        '....vYyyttttyyvv....',
        '....vYyyttttyyvv....',
        '....ovyyTTTTyvvo....',
      ],
    ),
    back: part(
      [0, 17],
      [
        '.....oYyyyyyyvo.....',
        '....oYyyyyyyyyvo....',
        '....vYyyyyyyyyvv....',
        '....vYyyyyyyyyvv....',
        '....vYyyyyyyyyvv....',
        '....vYyyyyyyyyvv....',
        '....vYyyyvyyyyvv....',
        '....vYyyyvyyyyvv....',
        '....vyyyyvyyyvvv....',
        '....ovvvvvvvvvvo....',
      ],
    ),
    right: part(
      [0, 17],
      [
        '.......oYyyvto......',
        '......oYyyyytTo.....',
        '......oYyyyyttTo....',
        '......oYyyyyttTo....',
        '......oYyyyyttTo....',
        '......oYyyyyttTo....',
        '......oYyyyyttTo....',
        '......oYyyyyttTo....',
        '......oyyyyyTTTo....',
        '......ovvvvvjjno....',
      ],
    ),
  },
  him: {
    front: part(
      [-1, 17],
      [
        '....oorKosSSsoKkoo....',
        '...orkkKKossoKKkkko...',
        '...orkkkKKooKKkkkko...',
        '......kkkkKukkkk......',
        '......okkkKukkko......',
        '......okkkKukkko......',
        '......okkkkkkkko......',
        '......okkkkkkkko......',
        '......okkkkkkkko......',
        '......oxkkkkkkxo......',
      ],
    ),
    back: part(
      [-1, 17],
      [
        '....oorkKKKKKKkkoo....',
        '...orkkkkkkkkkkkkko...',
        '...orkkkkkkkkkkkkko...',
        '......kkkkkkkkkk......',
        '......okkkkkkkko......',
        '......okkkkkkkko......',
        '......okkkkkkkko......',
        '......okkkkkkkko......',
        '......okkkkkkkko......',
        '......oxkkkkkkxo......',
      ],
    ),
    right: part(
      [-1, 17],
      [
        '......oorKKKssKoo.....',
        '.....orkkkkKKsKkko....',
        '.....orkkkkkkKukko....',
        '.....orkkkkkkkukko....',
        '......orkkkkkkukko....',
        '......orkkkkkkkkko....',
        '......orkkkkkkkkko....',
        '......okkkkkkkkkko....',
        '......okkkkkkkkkko....',
        '......oxkkkkkkkxxo....',
      ],
    ),
  },
};

/* ---------- arms: `near` is drawn over the body, `far` behind it (side views) ---------- */
export const ARMS: Record<Who, Arms> = {
  her: {
    frontLeft: part(
      [2, 18],
      ['.oo', 'oYy', 'oYy', 'oYy', 'oYy', 'oYy', 'oYy', 'oyy', 'oss', '.oo'],
    ),
    frontRight: part(
      [15, 18],
      ['oo.', 'yvo', 'yvo', 'yvo', 'yvo', 'yvo', 'yvo', 'vvo', 'sSo', 'oo.'],
    ),
    // from behind, holding something in front of them
    backLeft: part([2, 18], ['.oo', 'oYy', 'oYy', 'oYy', 'oYy', 'oYy', 'oyy', '.oo']),
    backRight: part([15, 18], ['oo.', 'yvo', 'yvo', 'yvo', 'yvo', 'yvo', 'vvo', 'oo.']),
    // side, swinging: 0 hangs, 1 forward, -1 back
    near: {
      0: part([8, 19], ['vYyv', 'vYyv', 'vYyv', 'vYyv', 'vYyv', 'vYyv', 'vyyv', 'ossS', '.oo.']),
      1: part(
        [9, 19],
        ['vYyv..', 'vYyv..', '.vYyv.', '.vYyv.', '..vYyv', '..vyvv', '...ssS', '....oo'],
      ),
      '-1': part(
        [5, 19],
        ['..vYyv', '..vYyv', '.vYyv.', '.vYyv.', 'vYyv..', 'vyvv..', 'ssS...', 'oo....'],
      ),
    },
    far: {
      0: part([0, 0], ['.']),
      1: part([14, 19], ['yvo..', 'yyvo.', '.yyvo', '.yyvo', '..SSo', '..oo.']),
      '-1': part([2, 20], ['..oyy', '.oyyv', 'oyyv.', 'oyvv.', 'oSS..', '.oo..']),
    },
  },
  him: {
    frontLeft: part(
      [1, 19],
      ['orkk', 'orkk', 'okkk', 'osso', 'osso', 'osso', 'osso', 'osso', '.oo.'],
    ),
    frontRight: part(
      [15, 19],
      ['kkko', 'kkko', 'kkxo', 'oSSo', 'oSSo', 'oSSo', 'oSSo', 'oSSo', '.oo.'],
    ),
    backLeft: part([1, 19], ['orkk', 'orkk', 'okkk', 'osso', 'osso', 'osso', '.oo.']),
    backRight: part([15, 19], ['kkko', 'kkko', 'kkxo', 'oSSo', 'oSSo', 'oSSo', '.oo.']),
    near: {
      0: part(
        [8, 19],
        ['orkko', 'orkko', 'okkxo', '.osSo', '.osSo', '.osSo', '.osSo', '.osSo', '..oo.'],
      ),
      1: part(
        [8, 19],
        ['.orkko', '.orkko', '.okkxo', '..osSo.', '...osSo', '...osSo', '....osS', '.....oo'].map(
          (r) => r.padEnd(7, '.'),
        ),
      ),
      '-1': part(
        [5, 19],
        ['..orkko', '..orkko', '..okkxo', '..osSo.', '.osSo..', '.osSo..', 'osSo...', '.oo....'],
      ),
    },
    far: {
      0: part([0, 0], ['.']),
      1: part([15, 20], ['kko..', 'kSSo.', '.SSSo', '.SSSo', '..SSo', '..oo.']),
      '-1': part([1, 20], ['...ok', '..oSS', '.oSSS', 'oSSS.', 'oSS..', '.oo..']),
    },
  },
};
