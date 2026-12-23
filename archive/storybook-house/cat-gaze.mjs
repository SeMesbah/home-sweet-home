// The cat looks at the sky: seated, from behind, the round head (as large as the sitting cat's) tipped back and tilted towards the moon (left in these rows).
import { build, done, outlined, stamp, tail } from './cat-build.mjs';
/** Crown and ears from behind; the ear on the moon's side is lower. W: whiskers against the sky. */
const HEAD = ['........ooo...', '.oo.....oGGo..', '.oggo..oGGGo..', '.ogggooGGGGGo.', '.oggggcGGGGGo.', '.oggggccGGGGo.', 'WogggccccGGGo.', '.occcccccccGo.', 'W.occcccccccoW', '..oocccccccCo.', '....oCCCCCCo..'];
const BODY = ['....ccccc....', '...cccccGG...', '..ccccGGGGG..', '..ccccGGGGGc.', '.cccccGGGGcc.', '.ccccccGGccc.', 'cccccccccccCC', 'ccccccccccCCC', '.CccccccccCC.'];
/** The tail lies beside it and lifts its tip, slowly, first a little to one side, then to the other. */
const TAILS = [[[20, 25], [25, 25], [27, 23], [27, 21], [25, 19]], [[20, 25], [26, 25], [29, 23], [30, 20]]];
export const gaze = TAILS.map((way) => build(outlined(tail(way)), outlined(stamp(BODY, 9, 18)), done(HEAD, 9, 9)));
/** The pixels just inside the outline that face up or towards the moon: m on the light fur, n on the grey. */
export const moonlit = gaze.map((rows) => rows.map((row, y) => [...row].map((c, x) => ('cCG'.includes(c) || c === 'g') && y < 24 && (rows[y - 1]?.[x] === 'o' || row[x - 1] === 'o') ? ('cC'.includes(c) ? 'm' : 'n') : '.').join('')));
