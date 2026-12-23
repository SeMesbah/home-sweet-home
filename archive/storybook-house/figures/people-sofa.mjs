// One of them alone on the sofa, so that nothing jumps when the other sits down or gets up:
// the same pixels as this person has in the poses 'read' and 'idle' of poses.mjs.
import { HER, HIM, SPRITES, figure } from './figures.mjs';
import { COSY, layersOf } from './poses.mjs';

/** Where the picture of the pair begins, seen from the middle of the sofa (as in poses.mjs). */
const SOFA_CORNER = { x: -20, y: -21 };
/** His body without the book and his mug, down and at the mouth: taken from the pose 'rest'. */
const resting = layersOf('rest'), HIS_REST = resting[0].rows, HIS_MUG = resting.at(-1).rows, HIS_MUG_UP = layersOf('rest', { sipHim: true }).at(-1).rows;
/** From the place of a person to the middle of the sofa. */
const ASIDE = { her: 10, him: -10 };
/** He without the book: both forearms at the mug, the hands belong to it. */
const HIS_LAP = [...SPRITES.HIM_SITS.slice(0, 22), ...HIS_REST.slice(22, 24), '...oJokkkkkkkkkkoJo...', '...oJJjccccccccjjjo...', ...SPRITES.HIM_SITS.slice(26)];

/** pose: 'sofaRead' | 'sofaDrink'. x: this person's place (she 206, he 226), seatY: 197. turn: 0, 1, 2 (a page). sip: the mug at the mouth. */
export function drawOnSofa(p, who, x, seatY, { pose = 'sofaRead', blink = false, turn = 0, sip = false } = {}) {
  const left = x + ASIDE[who] + SOFA_CORNER.x, top = seatY + SOFA_CORNER.y;
  const show = ({ rows, colours, at }) => figure(p, rows, colours, left + at[0], top + at[1]);
  if (who === 'him' && pose === 'sofaDrink') {
    show({ rows: HIS_LAP, colours: HIM, at: [18, 0] });
    if (blink || sip) show({ rows: ['.ss....ss.', 'ess....sse', '.ee....ee.'], colours: HIM, at: [24, 11] });
    show(sip ? { rows: HIS_MUG_UP, colours: COSY, at: [23, 14] } : { rows: HIS_MUG, colours: COSY, at: [23, 19] });
    return;
  }
  const options = who === 'her' ? { blinkHer: blink, turnHer: turn, sipHer: sip } : { blinkHim: blink, turnHim: turn };
  const hers = ({ colours, at }) => colours !== HIM && (colours === HER || at[0] < 18);
  layersOf(pose === 'sofaDrink' ? 'idle' : 'read', options).filter((each) => hers(each) === (who === 'her')).forEach(show);
}
