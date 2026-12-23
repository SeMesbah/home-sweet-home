// Arms, legs and things for what the two do. Same canvas as people-parts.mjs: column 0 is x - 10, row 37 the soles.
// All side views look right; people-doing.mjs mirrors them. Parts may reach far outside the 20 columns.
import { HER, HIM } from './figures.mjs';

export const part = (at, rows) => ({ at, rows });

/** Colours of everything that is held or used. */
export const THINGS = {
  o: '#1b0c1c', // outline
  c: '#c07038', C: '#e08a4c', h: '#ffd090', k: '#8a4428', // the copper kettle of the stove
  b: '#f0c766', B: '#b07a34', // brass
  t: '#c8743a', T: '#ffc27a', // tea running
  w: '#8a4e36', W: '#b8743f', q: '#5a2c2c', // wood
  i: '#f0e4c8', I: '#bfa98c', // cream, paper
  D: '#4f9f94', d: '#2f6c68', // teal
  R: '#b8503c', r: '#7e3030', f: '#4a1e18', // brick red, tea in a mug
  n: '#140c18', N: '#4a4058', // black record
  g: '#5a9468', G: '#2f5c48', // green
  u: '#a8dcf4', U: '#5f9ccc', // water
  e: '#dba05a', E: '#a86a34', // biscuits
  glow: '',
};
export const SKIN = { her: { s: HER.s, S: HER.S }, him: { s: HIM.s, S: HIM.S } };

/* ---------- pouring tea: the kettle high in one hand, the mug on the counter ---------- */
export const POUR = {
  her: part([11, 7], [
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
  ]),
  him: part([11, 7], [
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
  ]),
  kettle: part([21, 4], [
    '..oooo......',
    '.oBBBBobo...',
    'oBo..obBo...',
    'oBooocCcco..',
    '.oocChhccco.',
    '.ocCChcccckoo',
    '.occccccckkko',
    '.occccckkoCko',
    '..ookkoo.oko',
    '....oo....o.',
  ].map((r) => r.padEnd(13, '.'))),
  // two pictures of the running tea; row 17 is the rim of the mug
  tea: [
    part([31, 13], ['TT', 'tT', 'TT', 'tT', 'TT']),
    part([31, 13], ['tT', 'TT', 'tT', 'TT', 'tT']),
  ],
};
/** The mug on the counter, 5 wide, 5 high, handle on the right. */
export const MUG = {
  her: ['offfo.', 'oDDdoo', 'oDDdDo', 'oDDdoo', 'ooooo.'],
  him: ['offfo.', 'oRRroo', 'oRRrRo', 'oRRroo', 'ooooo.'],
};

/* ---------- on the desk chair: thighs on the cushion (row 26), hands on the keyboard ---------- */
export const SEATED = {
  her: part([6, 24], [
    'oJjjjjjjjno...', 'oJjjjjjjjjnno.', 'oJjjjjjjjjjnno', '.oooooooJjjjno', '.......oJjjjno', '.......oJjjjno', '.......oJjjno.',
    '.......oJjjno.', '.......oJjjno.', '.......oJjjno.', '.......oKKKKo.', '.......oZZZzo.', '.......oZZZZzo', '.......ooooooo',
  ]),
  him: part([5, 24], [
    'oJjjjjjjjjco...', 'oJjjjjjjjjjcco.', 'oJjjjjjjjjjjcco', '.ooooooooJjjjco', '........oJjjjco', '........oJjjjco', '........oJjjco.',
    '........oJjjco.', '........oJjjco.', '........oJjjco.', '........oNNNNo.', '........oZZZzo.', '........oZZZZzo', '........ooooooo',
  ]),
};
export const TYPE = {
  her: {
    near: part([9, 19], [
      '...........oooo...', '..vvvvvvvooyvsso..', '.vYYYYYYYYyyvsSo..', 'vYYyyyyyyyyvooo...', 'vYyyyyyvvoo.......', 'vyyvvoo...........', '.vv...............',
    ]),
    far: part([19, 18], ['..oooo.', 'vvvsso.', 'vvvsSo.']),
  },
  him: {
    near: part([8, 19], [
      '.............ooo...', '..rkkkkkooooosso...', '.rkkkkkkxsssssSo...', 'okkkkkkkxsssSSo....', 'okkkkkxxooooo......', 'okkxxoo............', '.oo................',
    ]),
    far: part([20, 18], ['.oooo.', 'SSsso.', 'SSSSo.']),
  },
};

/* ---------- on the floor, seen from the side ---------- */
export const FLOOR_LEGS = {
  her: part([3, 32], [
    '..oJjjjjjjoo......', '.oJjjjjjjjjnnoo...', '.oJjjjjjjjjjjnnKo.', '.oJjjnnnnnnnnKZZzo', '..oooooooooooZZZzo', '.............oooo.',
  ]),
  him: part([2, 32], [
    '..oJjjjjjjjoo......', '.oJjjjjjjjjjccoo...', '.oJjjjjjjjjjjjccNo.', '.oJjjcccccccccNZZzo', '..ooooooooooooZZZzo', '..............oooo.',
  ]),
};
/** The hand under the tube, and the ring at the eye. */
export const LOOK = {
  her: part([10, 27], ['..........oooo', '........oovsso', '...vvvoovyvsSo', '..vYYYyyyvvoo.', '.vYyyyyvvoo...', '.vyyvvoo......', '..vv..........']),
  him: part([10, 27], ['..........oooo', '........ooosso', '...rkkooosssSo', '..rkkkxssSSoo.', '.okkkkxooo....', '.okkxoo.......', '..oo..........']),
  ring: part([15, 23], ['.ooo..', 'obBBo.', 'obBBo.', '.oobBo', '..oBBB', '...ooo']),
};

/* ---------- arms from the side for several poses ---------- */
export const ARM = {
  her: {
    // forearm forward at the waist, hand at columns 14 to 16
    carry: part([8, 19], ['vYyv......', 'vYyv......', 'vYyvoo....', 'vYyYyyoo..', '.vyyyyvsso', '..vvvvvsSo', '.......oo.']),
    // stretched out and up to the hand at column 20, row 12
    up: part([10, 12], [
      '.........osso', '.........osSo', '.......ooyvo.', '.....ooYyvo..', '...ooYyyvo...', '.vvYYyyvo....', 'vYYyyyvo.....', 'vYyyyvo......', 'vyyvoo.......', '.vv..........',
    ]),
    // over the board on the tea table, from the floor
    table: part([9, 24], ['........ooo.', '..vvvvvyvsso', '.vYYYyyyvsSo', 'vYyyyyvvooo.', 'vyyvvoo.....', '.vv.........']),
    lap: part([8, 26], ['vYyv....', 'vYyvo...', 'vYyyvoo.', '.vyyyvso', '..oovsSo', '.....oo.']),
    // the mug at the mouth
    sip: part([10, 11], [
      '......oooo..', '......oDDDo.', '.....osDDdo.', '.....osSDdo.', '....oyvooo..', '..voYyvo....', '.vYYyyvo....', 'vYYyyvo.....', 'vYyyvo......', 'vyyvo.......', '.vvv........',
    ]),
  },
  him: {
    carry: part([8, 19], ['orkko.....', 'orkko.....', 'okkxoo....', 'osSsssoo..', '.osssSssso', '..ooSSSsSo', '.......oo.']),
    up: part([10, 12], [
      '.........osso', '.........osSo', '.......oossSo', '.....oosssSo.', '...ooossSSo..', '.rkkxssSoo...', 'okkkxoo......', 'okkkxo.......', 'okxxo........', '.oo..........',
    ]),
    table: part([9, 24], ['........ooo.', '.rkkoooosss.', 'rkkkxssssSSo', 'okkkxSSSooo.', 'okxxooo.....', '.oo.........']),
    lap: part([8, 26], ['orkko...', 'orkkxo..', 'okkxsoo.', '.osssSso', '..oosSSo', '.....oo.']),
    sip: part([10, 11], [
      '......oooo..', '......oBBBo.', '.....osBBbo.', '.....osSBbo.', '....ossSoo..', '...ossSo....', '.rkkxSo.....', 'okkkxo......', 'okkkxo......', 'okxxo.......', '.oo.........',
    ]),
  },
};
/** Kneeling on one knee, the other foot in front. */
export const KNEEL = {
  her: part([2, 30], [
    '....oJjjjjjno....', '....oJjjjjjjnno..', '...oJjjjjjjjjnno.', '..oJjjjnnooJjjno.', '.ooJjjnno..oJjno.', 'ozKJjnno...oKKKo.', 'ozzKnno....oZZZzo', 'oooooo.....oooooo',
  ]),
  him: part([1, 30], [
    '....oJjjjjjjco....', '....oJjjjjjjjcco..', '...oJjjjjjjjjjcco.', '..oJjjjcccoJjjjco.', '.ooJjjcco..oJjjco.', 'ozNJjcco...oNNNNo.', 'ozzNcco....oZZZZzo', 'oooooo.....ooooooo',
  ]),
};
/** Her watering arm is `up`. The can is tipped, two pictures of the drops. */
export const CAN = part([18, 12], ['..ooo.........', '.oB.Boo.......', '.oBoDDDoo.....', '..oDDDDDDoo...', '.oDDDDDddDDoo.', '.oDDDDddoodDdo', '..oddddoo..ooo', '...oooo.......']);
export const DROPS = [part([29, 19], ['u..u', '.u..', '...U', 'U.u.', '..U.']), part([29, 19], ['.u..', 'u..u', '..U.', '.u.U', 'U...'])];
/** The crank at the side of the gramophone: handle up, handle down. */
export const CRANK = [part([20, 14], ['bB..', '.oB.', '..oB']), part([20, 17], ['..oB', '.oB.', 'bB..', 'b...'])];
/** A bowl on the counter with a wooden spoon, two pictures of stirring. */
export const BOWL = [part([17, 14], ['....W....', '....W....', '...iWi...', 'oiiiiiiIo', 'oDDDDDddo', '.oDDDddo.', '.oDDDddo.', '..ooooo..']), part([17, 14], ['.....W...', '....W....', '..iiWi...', 'oiiiiiiIo', 'oDDDDDddo', '.oDDDddo.', '.oDDDddo.', '..ooooo..'])];
/** Where nothing else lies on the floor they sit on a cushion. */
export const CUSHION = part([1, 33], ['.oooooooooooooooo.', 'oPPPPPPPPPPPPPPPpo', 'opppppppppppppppqo', 'oqpppppppppppppqqo', '.oooooooooooooooo.']);
Object.assign(THINGS, { P: '#9c2f3c', p: '#761f33' });

/* ---------- arms from the front and from behind ---------- */
export const FRONT = {
  her: {
    reach: part([-4, 7], ['.oo.....', 'osSo....', 'osSo....', 'oyvoo...', 'oYyyo...', '.oYyyo..', '.oYyyo..', '..oYyyo.', '..oYyyyo', '...oYyyy', '...oYyyy', '....oYyy', '.....oyy']),
    stretch: part([-2, 2], ['...oo..', '..osSo.', '..osSo.', '.oyvo..', '.oYyo..', 'oYyvo..', 'oYyvo..', 'oYyvo..', 'oYyvo..', 'oYyvo..', 'oYyvo..', '.oYyvo.', '.oYyvo.', '..oYyvo', '..oYyyv', '...oYyy', '....oYy']),
    wave: part([15, 5], ['...ooo.', '...osso', '...osSo', '...oyvo', '...oYvo', '..oYyvo', '..oYyvo', '..oYyvo', '.oYyvo.', '.oYyvo.', 'oYyvo..', 'yYyvo..', 'yyvo...', 'yvo....']),
    rail: part([2, 19], ['oYy..........yvo', 'oYyv........vyvo', 'oYyyyvvvvvvyyyvo', '.oyyyyyssSyyvvo.', '..ovvvvsSSvvoo..', '...oooooooooo...']),
    both: part([3, 18], ['.oo........oo.', 'oYy........yvo', 'oYy........yvo', 'oYyv......vyvo', 'oyYYv....vyyvo', '.oyyss..SSyvo.', '..oosS..SSoo..', '....oo..oo....']),
    sip: part([3, 14], ['.....dddd.....', '....oDDDdo....', '...osDDDdSo...', '..oysDDDdSvo..', '..oYvDDDdyvo..', '.oYyvoooovyvo.', '.oYyvo..ovyvo.', 'oYyvo....ovyvo', 'oYyvo....ovyvo', 'oyvo......ovvo', '.oo........oo.']),
    knees: part([1, 17], ['.oo............oo.', 'oYy............yvo', 'oYyo..........oyvo', 'oYyo..........oyvo', 'oyyo..........ovvo', '.oss..........SSo.', '..oo..........oo..']),
  },
  him: {
    reach: part([-5, 6], ['..oo.....', '.osSo....', '.osSo....', '.osSo....', '.ossSo...', '..ossSo..', '..ossSo..', '...ossSo.', '...oosSSo', '....orkkk', '....orkkk', '.....orkk', '.....orkk', '......okk']),
    stretch: part([-4, 1], ['....oo...', '...osSo..', '...osSo..', '..osSo...', '..osSo...', '.osSSo...', '.osSSo...', '.osSSo...', '.osSSo...', '.ossSSo..', '..ossSo..', '..ossSSo.', '...oossSo', '...orkkkx', '...orkkkk', '....orkkk', '.....orkk', '......okk']),
    wave: part([15, 4], ['.....ooo', '.....osso'.slice(0, 8), '....ossSo'.slice(0, 8), '....osSo', '....osSo', '....osSo', '...ossSo', '...ossSo', '..ossSo.', '..ossSo.', '.ossSo..', 'kkkxo...', 'kkkko...', 'kkkko...', 'kkko....', 'kko.....']),
    rail: part([1, 19], ['orkk..........kkko', 'orkkk........kkkko', '.okkxsssssssSxkko.', '..ossssssSsSSSSo..', '...oooSSSSSoooo...', '......oooooo......']),
    both: part([2, 19], ['orkk........kkko', 'orkk........kkko', 'okkxo......oxkxo', 'osSo........oSSo', '.osssso..oSSSSo.', '..oosSo..oSSoo..', '....oo....oo....']),
    sip: part([2, 14], ['......bbbb......', '.....oBBBbo.....', '....osBBBbSo....', '...ossBBBbSSo...', '...osSBBBbSSo...', '..osSoooooSSSo..', '.osSo......SSSo.', 'orkko......okkxo', 'orkko......okkxo', 'okkxo......okxxo', '.ooo........ooo.']),
    knees: part([0, 18], ['.oo..............oo.', 'orkk............kkko', 'orkko..........okkko', 'okkxo..........okkxo', '.ossso........oSSSo.', '..osso........oSSo..', '...oo..........oo...']),
  },
};
/** Sitting cross-legged, seen from the front. The cushion lies below. */
export const CROSSED = {
  her: part([0, 31], ['..oJJjjjnooJjjjnno..', '.oJjjjjnnnJJjjjjnno.', 'oJjjjnnnjjjjnnnjjnno', 'oKKzZonnnnnnnnoZzKKo', '.oooooooooooooooooo.']),
  him: part([-1, 31], ['..oJJjjjjcooJjjjjcco..', '.oJjjjjccccJjjjjjjcco.', 'oJjjjjccjjjjjcccjjjcco', 'oNNzZocccccccccoZzNNNo', '.oooooooooooooooooooo.']),
};
/** The same cushion from the front, a little wider than the one in the attic. */
export const REST_CUSHION = part([-1, 32], ['.oooooooooooooooooooo.', 'oPPPPPPPPPPPPPPPPPPPPo', 'oppppppppppppppppppppo', 'oqppppppppppppppppppqo', 'oqqqqqqqqqqqqqqqqqqqqo', '.oooooooooooooooooooo.']);
/** The book that is being taken from the shelf, at the raised hand. */
export const FROM_SHELF = { her: part([-8, 5], ['.oooo.', 'oDDDio', 'oDDDio', 'obbDio', 'oDDDio', 'oddDio', '.oooo.']), him: part([-9, 4], ['.oooo.', 'oDDDio', 'oDDDio', 'obbDio', 'oDDDio', 'oddDio', '.oooo.']) };
