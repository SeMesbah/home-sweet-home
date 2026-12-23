// Writes doing-sheet.png: everything they do at 6x with names, then the whole house at 4x twice. Run: OLD=1 node --no-warnings doing-sheet.mjs
import { Picture } from '../kit.mjs';
import { view } from '../app-view.mjs';
import { drawKettle, drawNotes, drawRecord, drawScreen } from '../things.mjs';
import { drawHotSteam } from '../steam.mjs';
import { drawCat } from '../cat-moves.mjs';
import { drawPerson } from './people-doing.mjs';
import { drawPair } from './people-together.mjs';
import { drawOnSofa } from './people-sofa.mjs';
import { drawBiscuitTray, drawBoardGame } from './table-things.mjs';

const WIDE = 40, HIGH = 54, SIX = 6, COLUMNS = 8, FEET = 42, WALL = '#5a4660';
const paste = (big, from, left, top, scale) => {
  for (let y = 0; y < from.height; y++) for (let x = 0; x < from.width; x++) big.rect(left + x * scale, top + y * scale, scale, scale, from.get(x, y));
};
/** One figure before a plain wall. */
const plain = (name, draw) => [name, () => { const p = new Picture(WIDE, HIGH, WALL); p.rect(0, FEET, WIDE, 1, '#3a2a3c'); draw(p); return p; }];
const one = (name, who, look, x = 15) => plain(name, (p) => drawPerson(p, who, x, FEET, look));
const two = (name, look) => plain(name, (p) => drawPair(p, 20, FEET, look));
/** The same in its real place, where furniture belongs to it. */
const placed = (name, left, top, draw) => [name, () => { const p = new Picture(WIDE, HIGH, WALL); paste(p, view('rest', draw, { frame: { left, top, width: WIDE, height: 44 } }), 0, 0, 1); return p; }];

const alone = (who) => {
  const R = 'right', at = (feetY, x, look) => (p) => drawPerson(p, who, x, feetY, look);
  return [
    one('POUR 0', who, { pose: 'pour', facing: R, hold: 'teapot' }, 11), one('POUR 1', who, { pose: 'pour', facing: R, hold: 'teapot', step: 1 }, 11), one('STIR', who, { pose: 'pour', facing: R }),
    one('DRINK 0', who, { pose: 'drink', facing: R }), one('DRINK 1', who, { pose: 'drink', facing: R, step: 1 }), one('DRINK', who, { pose: 'drink', step: 1 }, 20),
    one('REACH', who, { pose: 'reach', facing: 'back', hold: who === 'her' ? 'book' : 'record' }, 24), one('STRETCH', who, { pose: 'stretch', step: 1 }, 20),
    one('LOG', who, { pose: 'crouch', facing: R, hold: 'log' }), one('CAT FOOD', who, { pose: 'crouch', facing: R, hold: 'catFood' }), one('CROUCH', who, { pose: 'crouch', facing: R }),
    one('WIND 0', who, { pose: 'wind', facing: R }), one('WIND 1', who, { pose: 'wind', facing: R, step: 1 }), one('WATER', who, { pose: 'water', facing: R }, 11),
    one('WAVE 0', who, { pose: 'wave' }, 20), one('WAVE 1', who, { pose: 'wave', step: 1 }, 20),
    one('LEAN', who, { pose: 'lean', facing: 'front' }, 20), one('LEAN BACK', who, { pose: 'lean', facing: 'back' }, 20), one('READ', who, { pose: 'sitFloor', facing: 'front', hold: 'book' }, 20), one('SIT', who, { pose: 'sitFloor', facing: R }),
    placed('TYPE 0', 354, 167, (p) => { drawScreen(p, 'cat'); at(208, 366, { pose: 'type', facing: R })(p); }), placed('TYPE 1', 354, 167, (p) => { drawScreen(p, 'cat', 1); at(208, 366, { pose: 'type', facing: R, step: 1 })(p); }),
    placed('LOOK 0', 178, 51, at(92, 190, { pose: 'telescope', facing: R })), placed('LOOK 1', 178, 51, at(92, 190, { pose: 'telescope', facing: R, step: 1 })),
  ];
};
const carried = (who) => ['teapot', 'record', 'wateringCan', 'log', 'catFood', 'tray'].map((hold, n) =>
  one({ wateringCan: 'CAN', catFood: 'CAT FOOD' }[hold] ?? hold, who, n % 2 ? { hold } : { hold, pose: 'walk', facing: 'right', step: n }, n % 2 ? 20 : 15));
const sofa = (who) => ['sofaRead', 'sofaDrink'].map((pose) => plain(pose === 'sofaRead' ? 'READ' : 'DRINK', (p) => drawOnSofa(p, who, 20, 31, { pose })));
const walk = (who) => [0, 1, 2, 3, 4, 5, 6, 7].map((step) => one(`WALK ${step}`, who, { pose: 'walk', facing: 'right', step }, 20));
const cells = [
  ...alone('her'), ...alone('him'), ...carried('her'), ...sofa('her'), ...carried('him'), ...sofa('him'), ...walk('her'), ...walk('him'),
  ...[0, 1, 2, 3].map((step) => two(`DANCE ${step}`, { pose: 'dance', step })), two('GIVE 0', { pose: 'handOver' }), two('GIVE 1', { pose: 'handOver', step: 1 }), two('HUG 0', { pose: 'hug' }), two('HUG 1', { pose: 'hug', step: 1 }),
  two('STARS', { pose: 'stargaze' }), placed('GAME 0', 335, 167, (p) => { drawScreen(p, 'game'); drawPair(p, 356, 208, { pose: 'playGame' }); }), placed('GAME 1', 335, 167, (p) => { drawScreen(p, 'game', 1); drawPair(p, 356, 208, { pose: 'playGame', step: 1 }); }),
  placed('BOARD 0', 241, 167, (p) => { drawBoardGame(p); drawPerson(p, 'her', 243, 208, { pose: 'sitFloor', facing: 'right', step: 1 }); drawPerson(p, 'him', 281, 208, { pose: 'sitFloor', facing: 'left' }); }),
  placed('BOARD 1', 241, 167, (p) => { drawBoardGame(p, 1); drawPerson(p, 'her', 243, 208, { pose: 'sitFloor', facing: 'right' }); drawPerson(p, 'him', 281, 208, { pose: 'sitFloor', facing: 'left', step: 1 }); }),
  placed('BISCUITS', 241, 167, (p) => drawBiscuitTray(p)),
];

const houses = [
  (p) => { drawKettle(p, { lifted: true }); drawPerson(p, 'her', 98, 148, { pose: 'pour', facing: 'left', hold: 'teapot', step: 1 }); drawHotSteam(p, 76, 129, 1, 1, -4); drawScreen(p, 'cat'); drawPerson(p, 'him', 366, 208, { pose: 'type', facing: 'right' }); drawCat(p, 56, 148, { pose: 'eat', facing: 'left' }); },
  (p) => { drawKettle(p); drawRecord(p); drawNotes(p); drawPair(p, 61, 208, { pose: 'dance', step: 1 }); drawScreen(p, 'cat'); drawCat(p, 130, 208, { pose: 'sit', facing: 'left' }); },
];
const rows = Math.ceil(cells.length / COLUMNS), top = rows * HIGH * SIX;
const sheet = new Picture(1920, top + houses.length * 1090, '#2a1e30');
cells.forEach(([name, draw], n) => {
  const left = (n % COLUMNS) * WIDE * SIX, y = Math.floor(n / COLUMNS) * HIGH * SIX;
  paste(sheet, draw(), left, y, SIX);
  sheet.text(name, left + 12, y + 46 * SIX, '#fff1d0', { size: 3 });
});
houses.forEach((draw, n) => paste(sheet, view('rest', draw), 0, top + 10 + n * 1090, 4));
sheet.save('doing-sheet.png', 1);
console.log('sheet', sheet.width, sheet.height, 'poses', cells.length);
if (process.argv[2]) { // parts to look at
  for (let n = 0; n * 1296 < top; n++) sheet.crop(`${process.argv[2]}/look${n}.png`, 0, n * 1296, 1920, Math.min(1296, top - n * 1296), 1);
  houses.forEach((_, n) => sheet.crop(`${process.argv[2]}/house${n}.png`, 0, top + 10 + n * 1090, 1920, 1080, 1));
}
