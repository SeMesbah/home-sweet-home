// Writes people-sheet.png (all views, both walks, climbing and holding, then the two in the house) and walk.png.
import { Picture } from '../kit.mjs';
import * as house from '../house-new.mjs';
import { ladder } from '../base.mjs';
import { drawCouple } from './figures.mjs';
import { drawPerson } from './people-move.mjs';

const WALL = '#33243a', FLOOR = '#5a3a34';
const STEPS = [0, 1, 2, 3];

function paste(big, from, left, top, scale) {
  for (let y = 0; y < from.height; y++) for (let x = 0; x < from.width; x++) big.rect(left + x * scale, top + y * scale, scale, scale, from.get(x, y));
}

/** One row of figures on a floor line, `wide` px for each. */
function line(p, feetY, wide, list) {
  p.rect(0, feetY, p.width, 1, FLOOR);
  list.forEach(([who, options], n) => drawPerson(p, who, Math.round(wide * (n + 0.5)), feetY, options));
}

const views = ['front', 'left', 'right', 'back'];
const walk = (who) => ['left', 'right'].flatMap((facing) => STEPS.map((step) => [who, { pose: 'walk', facing, step }]));
const figures = new Picture(240, 238, WALL);
line(figures, 43, 30, ['her', 'him'].flatMap((who) => views.map((facing) => [who, { facing }])));
line(figures, 90, 30, walk('her'));
line(figures, 137, 30, walk('him'));
// climbing on the ladder of the house, then beside themselves on the sofa
for (const n of [0, 1, 2, 3]) ladder(figures, { x: 9 + 30 * n, w: 11, y0: 187, y1: 147 });
line(figures, 187, 30, ['her', 'him'].flatMap((who) => [0, 1].map((step) => [who, { pose: 'climb', step }])));
drawPerson(figures, 'her', 140, 187, {});
drawCouple(figures, 180, 176);
drawPerson(figures, 'him', 222, 187, {});
line(figures, 234, 30, ['her', 'him'].flatMap((who) => [
  [who, { hold: 'mug' }], [who, { hold: 'book' }],
  [who, { pose: 'walk', facing: 'left', step: 0, hold: 'mug' }], [who, { pose: 'walk', facing: 'right', step: 2, hold: 'book' }],
]));

export function room() {
  const p = new Picture(480, 270, '#101436');
  house.drawBehind(p);
  drawPerson(p, 'her', 131, 208, { pose: 'walk', facing: 'left', step: 0 });
  drawPerson(p, 'him', 90, 148, { facing: 'back' });
  house.drawFront(p);
  house.applyLight(p);
  return p;
}

const inside = room();
const sheet = new Picture(1920, 238 * 8 + 270 * 4, WALL);
paste(sheet, figures, 0, 0, 8);
paste(sheet, inside, 0, 238 * 8, 4);
sheet.save('people-sheet.png', 1);

const strides = new Picture(120, 90, WALL);
line(strides, 43, 30, STEPS.map((step) => ['her', { pose: 'walk', facing: 'right', step }]));
line(strides, 87, 30, STEPS.map((step) => ['him', { pose: 'walk', facing: 'right', step }]));
strides.save('walk.png', 12);
