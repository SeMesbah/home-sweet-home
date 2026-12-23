// Two readers and a sleeping cat, drawn as rows of characters. '.' is see-through.
// Colours are BEFORE lighting (firelight multiplies them by about 1.5, 1.18, 1.15).
// Characters listed in `glow` keep their colour when the picture is lit.

export const HER = {
  o: '#22101c',                                                       // outline
  I: '#9c7450', H: '#704c3a', h: '#50342a', d: '#34201f',             // brown hair, light to dark
  l: '#f0c09a', s: '#e0a680', S: '#b8745e', b: '#dc8478',             // skin, blush
  m: '#8e4a48',                                                       // mouth (her brows are hair colour)
  e: '#331826', g: '#2c6a48', w: '#fff6e4',                           // eye, quiet green, light spot
  Y: '#f09a3c', y: '#d0702a', v: '#944420',                           // orange cardigan
  t: '#ead9bc', T: '#bda48c',                                         // cream top
  C: '#3c7f74', c: '#2a5c5c', q: '#1a3c42', i: '#f0e4c8', k: '#c0a888', // book
  J: '#93bddc', j: '#6c97c0', n: '#456a96', K: '#b4d2e4',             // light blue jeans, cuff
  Z: '#efe2cc', z: '#c0a898',                                         // knitted socks
  glow: 'egw',
};
export const HIM = {
  o: '#0c0a16',
  r: '#5c4040',                                                       // warm rim on the shirt
  t: '#54342e', I: '#444460', H: '#2e2f44', h: '#161823', d: '#0e0f17', // black hair: warm rim, lilac-grey flecks, base, shade
  l: '#dccac2', s: '#d0b8ae', S: '#aa8680', b: '#cc968e',             // pale skin
  a: '#3c3444', m: '#8a5450',
  e: '#241722', g: '#46302e', w: '#fff6e4',                         // eye, quiet brown, light spot
  R: '#6a4a48', K: '#3a4a68', k: '#1e2638', x: '#141826', u: '#7f93b0', // black polo: rim, collar, base, fold, button
  B: '#b8863a', f: '#8a5c2c', q: '#4e3020', i: '#f0e4c8', E: '#e4c070',
  J: '#8696a2', j: '#667582', N: '#465060', c: '#343c4c',             // grey joggers, cuff
  Z: '#7a4a3c', z: '#4a2a28',                                         // slippers
  glow: 'egw',
};
export const CAT = { o: '#241426', c: '#f6ecd8', C: '#cfbcb4', g: '#6a6274', G: '#4c4658', k: '#3a2030', p: '#e58a86', b: '#eaa098' };

const HER_SITS = [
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
const HIM_BALD = [
  '...odssssssssssssdo...',
  '...odssaassssaassdo...',
  '...oSsswesssswessSo...',
  '...oSsseesssseessSo...',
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
// Lays hair over the head. The last four rows of hair cover the forehead, brows and temples; '.' lets the face show.
const withHair = (hair) => [...hair.slice(0, -4), ...HIM_BALD.map((row, j) => { const h = hair[hair.length - 4 + j]; return h ? [...row].map((c, i) => (h[i] === '.' ? c : h[i])).join('') : row; })];
/** His hair 1: a soft cloud of small curls, as in the first picture (used in drawCouple). */
export const HIM_SITS = withHair([
  '......ooo.ooo.ooo.....',
  '....ooHHhoHHIohHhoo...',
  '...oHIIhhHIhdhhhHIho..',
  '..otIhhHhhhhHIhhhhhHo.',
  '..ohhhHIhhdhIhhhHdhho.',
  '.otHIhhhhHhhhhdHIhhdo.',
  '.otIhhdhHIhhhHhhhhHdo.',
  '.otHhhhhIhhhdhhHIhdho.',
  '.ohhHIhdhhhssdhhhhHho.',
  '..othd..hhd....dhhdo..',
  '..ohd............dho..',
  '...od............do...',
  '......................',
]);
/** His hair 2: the same curls, shorter at the sides and higher on top. */
export const HIM_SITS_2 = withHair([
  '.......ooo.ooo........',
  '.....ooHIhoHHhoo......',
  '....oHIhhHIhhhHhoo....',
  '...ohIhhhHhhdHIhhho...',
  '..oHhhHIhhhhhhhhHIho..',
  '..otHIhhhhdHIhhHhhdo..',
  '..oHhhhhHhhIhhhhIhho..',
  '..othHIhhhhhHhdhhhdo..',
  '...ohhhHhdhhsshIhdo...',
  '...othd..hhd...dhdo...',
  '...od............do...',
  '......................',
  '......................',
]);
/** His hair 3: looser, larger curls, two of them falling onto the forehead. */
export const HIM_SITS_3 = withHair([
  '......oooo..oooo......',
  '...ooohHHhoohHHhooo...',
  '..ohHHIhhhdHIIhhhhho..',
  '..oHIhhhhdhHhhhhhHHho.',
  '.oohhhhdhhhhhhdhHIhhdo',
  'othHHIhhhhhHHIhhHhhhdo',
  'otHIhhhhdhHIhhhhhhdhdo',
  '.ohhhhIhhdhhhhHIhhhdo.',
  '.ohhhhhdhhhdsshdhHHho.',
  '.othHhd..hd...dhhhhdo.',
  '..ohhd....d...hhddho..',
  '...od...........ddo...',
  '......................',
]);

/** Draws a sprite, then the glowing characters once more so that the light does not tint them. */
export function figure(p, rows, colours, x, y) {
  p.sprite(rows, colours, x, y);
  p.glowing(() => p.sprite(rows.map((r) => [...r].map((c) => (colours.glow.includes(c) ? c : '.')).join('')), colours, x, y));
}
/** The rows themselves, for later poses and for tests. */
export const SPRITES = { HER_SITS, HIM_SITS, HIM_SITS_2, HIM_SITS_3 };
const SEAT_TO_SOLE = 11;
/** x: middle between the two. seatY: height of the seat surface. The last row of the feet is seatY + 10, so the floor starts at seatY + 11. */
/** him: another version of his rows, for example HIM_SITS_2. */
export function drawCouple(p, x, seatY, him = HIM_SITS) {
  figure(p, HER_SITS, HER, x - 20, seatY + SEAT_TO_SOLE - HER_SITS.length);
  figure(p, him, HIM, x - 2, seatY + SEAT_TO_SOLE - him.length);
}

const CAT_SLEEPS = [
  '..oo.....oo.............',
  '.ogpo...opGo............',
  '.oggoooooGGoooooooo.....',
  'ogggccccGGGGCccccGGoo...',
  'oggccccccGGcCcccGGGGGo..',
  'ockckcckckccCcccGGGGGco.',
  'occkcccckcccCccccGGGccco',
  'obbccppccbbcCcccccccccCo',
  'oCcccccccccCCooooooogGGo',
  '.oCCccccCCoocccgggGGGGo.',
  '..ooooooooocccgggggggoo.',
  '...........ooooooooooo..',
];
/** x: middle. y: the surface the cat lies on. */
export function drawCat(p, x, y) { 
  p.sprite(CAT_SLEEPS, CAT, x - 12, y - 12);
  p.glowing(() => {
    p.sprite(['zzzz', '..z.', '.z..', 'zzzz'], { z: '#d8d0f0' }, x + 1, y - 18);
    p.sprite(['zzzz', '..z.', '.z..', 'zzzz'], { z: '#b8b0dc' }, x + 7, y - 25);
  });
}
