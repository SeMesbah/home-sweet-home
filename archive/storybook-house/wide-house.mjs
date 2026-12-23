// The whole house in any window: first the world beyond 480 x 270, then today's house on top of it.
import { WidePicture } from './wide-picture.mjs';
import * as outside from './outside.mjs'; import * as frame from './frame.mjs'; import * as cellar from './cellar.mjs';
import * as kitchen from './kitchen.mjs'; import * as music from './music.mjs'; import * as hall from './hall.mjs'; import * as computer from './computer.mjs'; import * as balcony from './balcony.mjs'; import * as attic from './attic.mjs';
import { applyLight, drawFigures, drawFront, lights } from './house-new.mjs';
import { drawOutsideWide, wideLights } from './outside-wide.mjs';

/** fire: optional function that repaints the fire, firePower: strength of its light. */
export function drawWideHouse(view, { people = true, fire, firePower } = {}) {
  const p = new WidePicture(view, '#101436'), t0 = performance.now();
  drawOutsideWide(p, view); const ms = performance.now() - t0;
  // today's trees reach a little over the edge; below the grass they are hidden by earth, so they stop there
  p.clipped({ bottom: 217 }, () => outside.drawBehind(p));
  frame.drawBehind(p); cellar.drawBehind(p); for (const r of [kitchen, music, hall, computer, balcony, attic]) r.drawBehind(p, { overFire: true }); frame.frameOfTheHouse(p); fire?.(p);
  if (people) drawFigures(p); drawFront(p); const t1 = performance.now(); applyLight(p, [...lights.map((l) => (l.name === 'fire' && firePower ? { ...l, power: firePower } : l)), ...wideLights(view)]);
  return { p, ms, lightMs: performance.now() - t1 };
}
