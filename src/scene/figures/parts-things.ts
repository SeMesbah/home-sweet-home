/**
 * Everything that is held or used, and its colours.
 * Same canvas as parts.ts; side views look right. Drawn by the artist.
 */

import type { Hold, Who } from '../life/picture';
import { part, type Part } from './parts';
import type { FigureColours } from './people';

export const THINGS: FigureColours = {
  glow: '',
  palette: {
    o: 0x1b0c1c,
    c: 0xc07038,
    C: 0xe08a4c,
    h: 0xffd090,
    k: 0x8a4428,
    b: 0xf0c766,
    B: 0xb07a34,
    t: 0xc8743a,
    T: 0xffc27a,
    w: 0x8a4e36,
    W: 0xb8743f,
    q: 0x5a2c2c,
    i: 0xf0e4c8,
    I: 0xbfa98c,
    D: 0x4f9f94,
    d: 0x2f6c68,
    R: 0xb8503c,
    r: 0x7e3030,
    f: 0x4a1e18,
    n: 0x140c18,
    N: 0x4a4058,
    g: 0x5a9468,
    G: 0x2f5c48,
    u: 0xa8dcf4,
    U: 0x5f9ccc,
    e: 0xdba05a,
    E: 0xa86a34,
    P: 0x9c2f3c,
    p: 0x761f33,
  },
};

/** The mug on the counter. */
export const MUG: Record<Who, readonly string[]> = {
  her: ['offfo.', 'oDDdoo', 'oDDdDo', 'oDDdoo', 'ooooo.'],
  him: ['offfo.', 'oRRroo', 'oRRrRo', 'oRRroo', 'ooooo.'],
};

/** The running tea, two pictures. */
export const TEA: readonly [Part, Part] = [
  part([31, 13], ['TT', 'tT', 'TT', 'tT', 'TT']),
  part([31, 13], ['tT', 'TT', 'tT', 'TT', 'tT']),
];

export const KETTLE: Part = part(
  [21, 4],
  [
    '..oooo.......',
    '.oBBBBobo....',
    'oBo..obBo....',
    'oBooocCcco...',
    '.oocChhccco..',
    '.ocCChcccckoo',
    '.occccccckkko',
    '.occccckkoCko',
    '..ookkoo.oko.',
    '....oo....o..',
  ],
);

/** Stirring, two pictures. */
export const BOWL: readonly [Part, Part] = [
  part(
    [17, 14],
    [
      '....W....',
      '....W....',
      '...iWi...',
      'oiiiiiiIo',
      'oDDDDDddo',
      '.oDDDddo.',
      '.oDDDddo.',
      '..ooooo..',
    ],
  ),
  part(
    [17, 14],
    [
      '.....W...',
      '....W....',
      '..iiWi...',
      'oiiiiiiIo',
      'oDDDDDddo',
      '.oDDDddo.',
      '.oDDDddo.',
      '..ooooo..',
    ],
  ),
];

export const CAN: Part = part(
  [18, 12],
  [
    '..ooo.........',
    '.oB.Boo.......',
    '.oBoDDDoo.....',
    '..oDDDDDDoo...',
    '.oDDDDDddDDoo.',
    '.oDDDDddoodDdo',
    '..oddddoo..ooo',
    '...oooo.......',
  ],
);

export const DROPS: readonly [Part, Part] = [
  part([29, 19], ['u..u', '.u..', '...U', 'U.u.', '..U.']),
  part([29, 19], ['.u..', 'u..u', '..U.', '.u.U', 'U...']),
];

/** The crank of the gramophone: handle up, handle down. */
export const CRANK: readonly [Part, Part] = [
  part([20, 14], ['bB..', '.oB.', '..oB']),
  part([20, 17], ['..oB', '.oB.', 'bB..', 'b...']),
];

export const CUSHION: Part = part(
  [1, 33],
  [
    '.oooooooooooooooo.',
    'oPPPPPPPPPPPPPPPpo',
    'opppppppppppppppqo',
    'oqpppppppppppppqqo',
    '.oooooooooooooooo.',
  ],
);

export const REST_CUSHION: Part = part(
  [-1, 32],
  [
    '.oooooooooooooooooooo.',
    'oPPPPPPPPPPPPPPPPPPPPo',
    'oppppppppppppppppppppo',
    'oqppppppppppppppppppqo',
    'oqqqqqqqqqqqqqqqqqqqqo',
    '.oooooooooooooooooooo.',
  ],
);

/** The book that is being taken from the shelf. */
export const FROM_SHELF: Record<Who, Part> = {
  her: part([-8, 5], ['.oooo.', 'oDDDio', 'oDDDio', 'obbDio', 'oDDDio', 'oddDio', '.oooo.']),
  him: part([-9, 4], ['.oooo.', 'oDDDio', 'oDDDio', 'obbDio', 'oDDDio', 'oddDio', '.oooo.']),
};

export const RING: Part = part(
  [15, 23],
  ['.ooo..', 'obBBo.', 'obBBo.', '.oobBo', '..oBBB', '...ooo'],
);

export type Carried = Exclude<Hold, 'nothing' | 'mug' | 'book'>;

/** What they carry through the house, seen from the front and from the side. */
export const CARRIED: Record<Carried, { front: Part; side: Part }> = {
  teapot: {
    front: part(
      [4, 21],
      [
        '....oooo......',
        '...oBBBBo.....',
        '..oBooooBo....',
        '..oBobboBo.oo.',
        '..ooccccooooCo',
        '.occhhcccckoko',
        '.ocChccccckCo.',
        '.occccccccko..',
        '..okcccckko...',
        '...ooooooo....',
      ],
    ),
    side: part(
      [11, 21],
      [
        '....oooo......',
        '...oBBBBo.....',
        '..oBooooBo....',
        '..oBobboBo.oo.',
        '..ooccccooooCo',
        '.occhhcccckoko',
        '.ocChccccckCo.',
        '.occccccccko..',
        '..okcccckko...',
        '...ooooooo....',
      ],
    ),
  },
  wateringCan: {
    front: part(
      [4, 21],
      [
        '...oooo.......',
        '..oBBBBo...oo.',
        '.oBo..oBo.oDdo',
        '.oBoooooooDdo.',
        '..oDDDDDdDdo..',
        '..oDDDDDddo...',
        '..oDDDDdddo...',
        '..oDDDDdddo...',
        '..oddddddo....',
        '...oooooo.....',
      ],
    ),
    side: part(
      [11, 21],
      [
        '...oooo.......',
        '..oBBBBo...oo.',
        '.oBo..oBo.oDdo',
        '.oBoooooooDdo.',
        '..oDDDDDdDdo..',
        '..oDDDDDddo...',
        '..oDDDDdddo...',
        '..oDDDDdddo...',
        '..oddddddo....',
        '...oooooo.....',
      ],
    ),
  },
  record: {
    front: part(
      [4, 14],
      [
        '..onnnnno..',
        '.onNnnnnno.',
        'ooooooooooo',
        'oRRRRRRRRro',
        'oRRiiiiRRro',
        'oRiInnIiRro',
        'oRinbbniRro',
        'oRiInnIiRro',
        'oRRiiiiRRro',
        'oRRRRRRRRro',
        'orbbbrrrrro',
        'ooooooooooo',
      ],
    ),
    side: part(
      [11, 14],
      [
        '..onnnnno..',
        '.onNnnnnno.',
        'ooooooooooo',
        'oRRRRRRRRro',
        'oRRiiiiRRro',
        'oRiInnIiRro',
        'oRinbbniRro',
        'oRiInnIiRro',
        'oRRiiiiRRro',
        'oRRRRRRRRro',
        'orbbbrrrrro',
        'ooooooooooo',
      ],
    ),
  },
  log: {
    front: part(
      [0, 18],
      [
        '.oooooooooooooooooo.',
        'oWWWWWwWWWWWWWWWWoio',
        'owwwwwwqwwwwqwwwoiWo',
        'owqqwwwwwwwwwwwwoWio',
        'oqwwwwwwqqwwwwqqoiio',
        '.oooooooooooooooooo.',
      ],
    ),
    side: part(
      [9, 18],
      [
        '.oooooooooooo.',
        'oWWWWwWWWWWoio',
        'owwwwwwqwwoiWo',
        'owqqwwwwwwoWio',
        'oqwwwwqqwqoiio',
        '.oooooooooooo.',
      ],
    ),
  },
  catFood: {
    front: part(
      [5, 15],
      [
        '.oIoooIo.',
        'oiiiiiiIo',
        'oiiiiiiIo',
        'oiiUUiUIo',
        'oiUnUUUIo',
        'oiiUUiUIo',
        'oiiiiiiIo',
        'oIIIIIIIo',
        '.ooooooo.',
      ],
    ),
    side: part(
      [12, 15],
      [
        '.oIoooIo.',
        'oiiiiiiIo',
        'oiiiiiiIo',
        'oiiUUiUIo',
        'oiUnUUUIo',
        'oiiUUiUIo',
        'oiiiiiiIo',
        'oIIIIIIIo',
        '.ooooooo.',
      ],
    ),
  },
  tray: {
    front: part(
      [1, 18],
      [
        '...oEEooEEooEEo...',
        '..oEeeEoeeEoeeEo..',
        'oooooooooooooooooo',
        'oWWWWWWWWWWWWWWWWo',
        '.owwwwwwwwwwwwwwo.',
        '..oooooooooooooo..',
      ],
    ),
    side: part(
      [12, 18],
      [
        '..oEEooEEo..',
        '.oEeeEoeeEo.',
        'oooooooooooo',
        'oWWWWWWWWWWo',
        '.owwwwwwwwo.',
        '..oooooooo..',
      ],
    ),
  },
};

/** Offered while kneeling. */
export const GIVEN: Partial<Record<Hold, readonly Part[]>> = {
  log: [
    part(
      [17, 24],
      [
        '.oooooooooooo.',
        'oWWWWwWWWWWoio',
        'owwwwwwqwwoiWo',
        'owqqwwwwwwoWio',
        'oqwwwwqqwqoiio',
        '.oooooooooooo.',
      ],
    ),
  ],
  catFood: [
    part(
      [16, 21],
      [
        '..ooooo...',
        '.oiiiiIo..',
        'oiUUiUiIo.',
        'oiUnUUiiIo',
        '.oUUiUiiIo',
        '..oiiiiIo.',
        '...ooIIo..',
        '....eoo...',
        '...e.e....',
        '....e.....',
        '...e.e....',
      ],
    ),
    part(
      [16, 21],
      [
        '..ooooo...',
        '.oiiiiIo..',
        'oiUUiUiIo.',
        'oiUnUUiiIo',
        '.oUUiUiiIo',
        '..oiiiiIo.',
        '...ooIIo..',
        '...e.oo...',
        '....e.....',
        '...e.e....',
        '....e.....',
      ],
    ),
  ],
  tray: [
    part(
      [17, 24],
      [
        '..oEEooEEo..',
        '.oEeeEoeeEo.',
        'oooooooooooo',
        'oWWWWWWWWWWo',
        '.owwwwwwwwo.',
        '..oooooooo..',
      ],
    ),
  ],
};
