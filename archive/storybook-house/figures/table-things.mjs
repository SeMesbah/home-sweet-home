// On the tea table of the hall (x 253 to 269, its top is row 196): the board game and the tray of biscuits.
import { THINGS } from './doing-parts.mjs';

/** The board lies between the two mugs, seen a little from above, with red and teal pieces. step 1: one piece has moved. */
const BOARD = [
  ['...oRo...oDo...', '..oooRoDoooDoo.', '.oiwiwRwDwiwiwo', 'oiwiwiwiwiwiwo.', 'ooooooooooooo..'],
  ['.....oRo.oDo...', '..ooooRDoooDoo.', '.oiwiwRwDwiwiwo', 'oiwiwiwiwiwiwo.', 'ooooooooooooo..'],
];
const BISCUITS = ['....oEEo....', '..oEeeeEoo..', '.oEeeEoeeEo.', 'oooooooooooo', 'oWWWWWWWWWWo', '.oooooooooo.'];
const TABLE = { x: 253, top: 196 };

export function drawBoardGame(p, step = 0) {
  p.sprite(BOARD[step % 2], THINGS, TABLE.x + 1, TABLE.top - 4);
}
export function drawBiscuitTray(p) {
  p.sprite(BISCUITS, THINGS, TABLE.x + 3, TABLE.top - 5);
}
