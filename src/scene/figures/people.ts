/**
 * Two readers on the sofa, drawn as rows of characters. '.' is see-through.
 * Colours are BEFORE lighting (firelight multiplies them by about 1.5, 1.18, 1.15).
 */

import type { Colour, Picture } from '../pixels/picture';

export interface FigureColours {
  palette: Readonly<Record<string, Colour>>;
  /** Characters that keep their colour when the picture is lit. */
  glow: string;
}

export const HER: FigureColours = {
  glow: 'egw',
  palette: {
    o: 0x22101c, // outline
    I: 0x9c7450,
    H: 0x704c3a,
    h: 0x50342a,
    d: 0x34201f, // brown hair, light to dark
    l: 0xf0c09a,
    s: 0xe0a680,
    S: 0xb8745e,
    b: 0xdc8478, // skin, blush
    m: 0x8e4a48, // mouth (her brows are hair colour)
    e: 0x331826,
    g: 0x2c6a48,
    w: 0xfff6e4, // eye, quiet green, light spot
    Y: 0xf09a3c,
    y: 0xd0702a,
    v: 0x944420, // orange cardigan
    t: 0xead9bc,
    T: 0xbda48c, // cream top
    C: 0x3c7f74,
    c: 0x2a5c5c,
    q: 0x1a3c42,
    i: 0xf0e4c8,
    k: 0xc0a888, // book
    J: 0x93bddc,
    j: 0x6c97c0,
    n: 0x456a96,
    K: 0xb4d2e4, // light blue jeans, cuff
    Z: 0xefe2cc,
    z: 0xc0a898, // knitted socks
  },
};

export const HIM: FigureColours = {
  glow: 'egw',
  palette: {
    o: 0x0c0a16,
    r: 0x5c4040, // warm rim on the shirt
    // black hair: warm rim, lilac-grey flecks, base, shade
    t: 0x54342e,
    I: 0x444460,
    H: 0x2e2f44,
    h: 0x161823,
    d: 0x0e0f17,
    l: 0xdccac2,
    s: 0xd0b8ae,
    S: 0xaa8680,
    b: 0xcc968e, // pale skin
    a: 0x3c3444,
    m: 0x8a5450,
    e: 0x241722,
    g: 0x46302e,
    w: 0xfff6e4, // eye, quiet brown, light spot
    // black polo: rim, collar, base, fold, button
    R: 0x6a4a48,
    K: 0x3a4a68,
    k: 0x1e2638,
    x: 0x141826,
    u: 0x7f93b0,
    B: 0xb8863a,
    f: 0x8a5c2c,
    q: 0x4e3020,
    i: 0xf0e4c8,
    E: 0xe4c070,
    J: 0x8696a2,
    j: 0x667582,
    N: 0x465060,
    c: 0x343c4c, // grey joggers, cuff
    Z: 0x7a4a3c,
    z: 0x4a2a28, // slippers
  },
};

export const HER_SITS: readonly string[] = [
  '......oooooooo......',
  '....ooHHHHhhhhoo....',
  '...oHHIIIHhhhhhdo...',
  '..oHHIIHhhhhhhhhdo..',
  '..oHIHhhhhdddhhhdo..',
  '..oHHhhddssssdhhdo..',
  '..oHssssssssssssdo..',
  '..oHsshhsssshhssdo..',
  '..oHsswesssswessdo..',
  '..oHsseesssseessdo..',
  '..oHbsgessssgesbdo..',
  '..oHhbbssmmssbbhdo..',
  '..oHhhdSssssSdhhdo..',
  '..oHhdooSssSoodhdo..',
  '..oHhdYytsstyyhhdo..',
  '.ooHhYYyttttyyyhdoo.',
  'oYYhhYyyttttyyvhdyvo',
  'oYyyhYyyttttyyvdyyvo',
  'oYyyoiiiiqqiiiioyyvo',
  'oyyssCCCCqqccccsSyvo',
  '.oossCiCCqqccccsSoo.',
  '..oJoCCCCqqccccojo..',
  '..oJJjnnnoonnnjjno..',
  '..oJJjjjnoojjjjnno..',
  '...oJjjno..ojjjno...',
  '...oJjjno..ojjjno...',
  '...oKKKKo..oKKKKo...',
  '...oZZZzo..oZZZzo...',
  '...oooooo..oooooo...',
];

// He is drawn in two layers: head and body without hair, and the hair on top. Both are 22 px wide.
const HIM_BALD: readonly string[] = [
  '...odssssssssssssdo...',
  '...odssaassssaassdo...',
  '..osSsswesssswessSso..',
  '..osSsseesssseessSSo..',
  '...oobsgessssgesboo...',
  '....obbbsSmmSsbbbo....',
  '.....oSSssssssSSo.....',
  '......ooSSSSSSoo......',
  '....oorKosSSsoKkoo....',
  '...orkkKKossoKKkkko...',
  '..orkkkkKKooKKkkkkko..',
  '.orkkkkkkkKukkkkkkkko.',
  '.orkkxkkkkKukkkkxkkko.',
  '.oRKKoiiiiqqiiiioKKKo.',
  '..osSsBBBBqqffffsSso..',
  '..oossBEEBqqffffsSoo..',
  '...oJoBBBBqqffffojo...',
  '...oJJjNNNooNNNjjNo...',
  '...oJJjjjNoojjjjNNo...',
  '....oJjjNo..ojjjNo....',
  '....occcco..occcco....',
  '....oZZZzo..oZZZzo....',
  '....oooooo..oooooo....',
];

/** Lays hair over the head. The last four rows of hair cover the forehead, brows and temples; '.' lets the face show. */
function withHair(hair: readonly string[]): string[] {
  const face = HIM_BALD.map((row, j) => {
    const strands = hair[hair.length - 4 + j];
    if (!strands) return row;
    return [...row].map((c, i) => (strands[i] === '.' ? c : (strands[i] ?? ''))).join('');
  });
  return [...hair.slice(0, -4), ...face];
}

/**
 * Short soft waves: a parting over his right eye, longer strands swing across the top and end in a
 * loose fringe. The empty row keeps his height of 32 rows.
 */
export const HIM_SITS: readonly string[] = withHair([
  '......................',
  '.........oooo.........',
  '.....oo.oIIHHooo......',
  '....oHIooIHhhhHIIo....',
  '...oIHhhdHhhhhhhIHo...',
  '..otHhhdIIHhhhIHhIHo..',
  '..oIhhdIHhhhIIHhhhdo..',
  '..oHhhdhHhhIHhhhIHdo..',
  '..othdsssdhhIhhdIHdo..',
  '...ohds...dhHhd.dIHdo.',
  '...od......dd....dHo..',
  '......................',
  '......................',
]);

/** Draws a sprite, then the glowing characters once more so that the light does not tint them. */
export function figure(
  p: Picture,
  rows: readonly string[],
  { palette, glow }: FigureColours,
  x: number,
  y: number,
): void {
  p.sprite(rows, palette, x, y);
  const bright = rows.map((r) => [...r].map((c) => (glow.includes(c) ? c : '.')).join(''));
  p.glowing(() => p.sprite(bright, palette, x, y));
}

const SEAT_TO_SOLE = 11;

/**
 * x: middle between the two. seatY: height of the seat surface. The last row of the feet is
 * seatY + 10, so the floor starts at seatY + 11.
 */
export function drawCouple(p: Picture, x: number, seatY: number): void {
  figure(p, HER_SITS, HER, x - 20, seatY + SEAT_TO_SOLE - HER_SITS.length);
  figure(p, HIM_SITS, HIM, x - 2, seatY + SEAT_TO_SOLE - HIM_SITS.length);
}
