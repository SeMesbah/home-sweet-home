/** Small pixel pictures for the menus. Each letter is one pixel, a dot is nothing. */

const COLOURS: Record<string, string> = {
  g: '#f0c766',
  b: '#96632a',
  d: '#5a3520',
  c: '#fff0cc',
  r: '#c8443c',
  n: '#ee9a8c',
  o: '#e8843a',
  t: '#c79a5e',
  s: '#8fb4e8',
  v: '#2b3f7a',
};

const PICTURES = {
  paw: [
    '...gg..gg...',
    '...gg..gg...',
    'gg.gg..gg.gg',
    'gg........gg',
    'gg..gggg..gg',
    '...gggggg...',
    '..gggggggg..',
    '..gggggggg..',
    '..ggg..ggg..',
  ],
  fire: [
    '.....o......',
    '.....oo.....',
    '....ooo..o..',
    '.o..oooo.o..',
    '.oo.ooooooo.',
    '.ooooggoooo.',
    '.oooggggooo.',
    '.ooggccggoo.',
    '..oggcccgo..',
    '...ogccgo...',
    '.dddddddddd.',
    '..bb.bb.bb..',
  ],
  heart: [
    '............',
    '..rrr..rrr..',
    '.rnnrrrrrrr.',
    '.rnrrrrrrrr.',
    '.rrrrrrrrrr.',
    '.rrrrrrrrrr.',
    '..rrrrrrrr..',
    '...rrrrrr...',
    '....rrrr....',
    '.....rr.....',
    '............',
  ],
  wind: [
    '............',
    '.......ss...',
    '......s..s..',
    '.........s..',
    '.ssssssss...',
    '............',
    '.cccccccccc.',
    '...........c',
    '.sssssss..c.',
    '........s...',
    '......ss....',
    '............',
  ],
  book: [
    '............',
    '.cccc..cccc.',
    'bccccddccccb',
    'bctttddtttcb',
    'bccccddccccb',
    'bctttddtttcb',
    'bccccddccccb',
    'bcttcddtttcb',
    'bccccddccccb',
    'bbbbbddbbbbb',
    '............',
  ],
  window: [
    'bbbbbbbbb...',
    'bvvvbvcvb...',
    'bvcvbvvvb...',
    'bvvvbvvvb...',
    'bbbbbbbbb...',
    'bvvvggggggg.',
    'bvcvgvvvvvg.',
    'bvvvgvcccvg.',
    'bbbbgvcccvg.',
    '....gvvvvvg.',
    '....ggggggg.',
    '............',
  ],
  corners: [
    'gggg....gggg',
    'gggg....gggg',
    'gg........gg',
    'gg........gg',
    '............',
    '............',
    '............',
    '............',
    'gg........gg',
    'gg........gg',
    'gggg....gggg',
    'gggg....gggg',
  ],
  shelf: [
    '.....gg.....',
    '.....gg.....',
    '.....gg.....',
    '..gg.gg.gg..',
    '...gggggg...',
    '....gggg....',
    '.....gg.....',
    '............',
    'bbbbbbbbbbbb',
    'bbbbbbbbbbbb',
  ],
  lantern: [
    '.....bb.....',
    '....b..b....',
    '...bbbbbb...',
    '..bbbbbbbb..',
    '...dgccgd...',
    '...dgccgd...',
    '...dccccd...',
    '...dgccgd...',
    '...dggggd...',
    '..bbbbbbbb..',
    '..bbbbbbbb..',
    '............',
  ],
  moon: [
    '....cccc....',
    '..cccc......',
    '.cccc.......',
    '.ccc.....g..',
    'cccc....ggg.',
    'cccc.....g..',
    'cccc........',
    '.cccc.....c.',
    '.cccccccccc.',
    '..cccccccc..',
    '....cccc....',
    '............',
  ],
  note: [
    '............',
    '....ggggggg.',
    '....ggggggg.',
    '....g.....g.',
    '....g.....g.',
    '....g.....g.',
    '....g.....g.',
    '..ggg...ggg.',
    '.gggg..gggg.',
    '.gggg..gggg.',
    '..gg....gg..',
    '............',
  ],
  hourglass: [
    '.bbbbbbbbbb.',
    '..c......c..',
    '..cggggggc..',
    '...cggggc...',
    '....cggc....',
    '.....gc.....',
    '....cg.c....',
    '...c.g..c...',
    '..c.ggg..c..',
    '..cggggggc..',
    '.bbbbbbbbbb.',
    '............',
  ],
  house: [
    '.....rr.....',
    '....rrrr....',
    '...rrrrrr...',
    '..rrrrrrrr..',
    '.rrrrrrrrrr.',
    '..bbbbbbbb..',
    '..bggbbddb..',
    '..bggbbddb..',
    '..bbbbbddb..',
    '..bbbbbddb..',
    '............',
  ],
  bubble: [
    '............',
    '.cccccccccc.',
    'cccccccccccc',
    'cccccccccccc',
    'ccddcddcddcc',
    'ccddcddcddcc',
    'cccccccccccc',
    '.cccccccccc.',
    '..ccc.......',
    '..cc........',
    '..c.........',
  ],
  bell: [
    '.....gg.....',
    '....gggg....',
    '...ggcggg...',
    '...gcgggg...',
    '...gcgggg...',
    '..ggcggggg..',
    '..gggggggg..',
    '.gggggggggg.',
    '.bbbbbbbbbb.',
    '.....gg.....',
    '............',
  ],
  cross: [
    'cc....cc',
    'ccc..ccc',
    '.cccccc.',
    '..cccc..',
    '..cccc..',
    '.cccccc.',
    'ccc..ccc',
    'cc....cc',
  ],
} satisfies Record<string, string[]>;

export type IconName = keyof typeof PICTURES;

/** One outline per colour: every run of equal letters is a rectangle. */
function outlines(rows: string[]): [string, string][] {
  const paths = new Map<string, string>();
  rows.forEach((row, y) => {
    for (const run of row.matchAll(/([a-z])\1*/g)) {
      const letter = run[1] ?? '';
      const length = run[0].length;
      const path = `M${run.index} ${y}h${length}v1h-${length}z`;
      paths.set(letter, (paths.get(letter) ?? '') + path);
    }
  });
  return [...paths];
}

export function Icon({ name }: { name: IconName }) {
  const rows: string[] = PICTURES[name];
  return (
    <svg
      className={`icon ${name}`}
      viewBox={`0 0 ${rows[0]?.length ?? 1} ${rows.length}`}
      shapeRendering="crispEdges"
      aria-hidden
    >
      {outlines(rows).map(([letter, path]) => (
        <path key={letter} d={path} fill={COLOURS[letter]} />
      ))}
    </svg>
  );
}
