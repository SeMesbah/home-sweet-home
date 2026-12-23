/** What lies on the small table: the board game and the tray of biscuits. */

import { THINGS } from '../figures/parts-things';
import type { Picture } from '../pixels/picture';
import { TABLE } from './sofa';

/** Two pictures: a piece has moved. */
const BOARD: readonly [string[], string[]] = [
  ['...oRo...oDo...', '..oooRoDoooDoo.', '.oiwiwRwDwiwiwo', 'oiwiwiwiwiwiwo.', 'ooooooooooooo..'],
  ['.....oRo.oDo...', '..ooooRDoooDoo.', '.oiwiwRwDwiwiwo', 'oiwiwiwiwiwiwo.', 'ooooooooooooo..'],
];
const BISCUITS = [
  '....oEEo....',
  '..oEeeeEoo..',
  '.oEeeEoeeEo.',
  'oooooooooooo',
  'oWWWWWWWWWWo',
  '.oooooooooo.',
];

export function drawBoardGame(p: Picture, step = 0): void {
  p.sprite(BOARD[step % 2 ? 1 : 0], THINGS.palette, TABLE.x + 1, TABLE.top - 4);
}

export function drawBiscuitTray(p: Picture): void {
  p.sprite(BISCUITS, THINGS.palette, TABLE.x + 3, TABLE.top - 5);
}
