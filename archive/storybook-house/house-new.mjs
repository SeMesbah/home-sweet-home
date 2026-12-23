// Puts the house together. Import it to use the parts, start it directly to write the pictures.
import { existsSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Picture, hud } from './kit.mjs';
import { buildMap } from './map.mjs';
import { drawProof } from './proof.mjs';
import * as outside from './outside.mjs';
import * as frame from './frame.mjs';
import * as cellar from './cellar.mjs';
import * as kitchen from './kitchen.mjs';
import * as music from './music.mjs';
import * as hall from './hall.mjs';
import * as computer from './computer.mjs';
import * as balcony from './balcony.mjs';
import * as attic from './attic.mjs';
import { applyLight as light } from './light.mjs';
import { CAT_BOOKS, SOFA } from './base.mjs';
const here = (f) => fileURLToPath(new URL(f, import.meta.url));
// The people come from their own folder; without that file the sofa simply stays empty.
const figures = existsSync(here('figures/figures.mjs')) ? await import(new URL('figures/figures.mjs', import.meta.url)) : {};
const byName = { kitchen, music, hall, computer, balcony, attic }, rooms = Object.values(byName);
const parts = [outside, frame, cellar, ...rooms];

/** Everything people pass in front of. options: { overFire: false } shows the ship picture over the fireplace instead of books. */
export function drawBehind(p, options = {}) { outside.drawBehind(p); frame.drawBehind(p); cellar.drawBehind(p); for (const r of rooms) r.drawBehind(p, options); frame.frameOfTheHouse(p); }
export function drawFigures(p) { figures.drawCouple?.(p, SOFA.x, SOFA.seat); figures.drawCat?.(p, CAT_BOOKS.x + CAT_BOOKS.w / 2, CAT_BOOKS.top); }
/** Everything that stands before the people. */
export function drawFront(p) { for (const r of rooms) r.drawFront?.(p); }
export const places = Object.fromEntries(Object.entries(byName).map(([name, r]) => [name, r.places]));
export const lights = parts.flatMap((r) => r.lights ?? []);
export function applyLight(p, list = lights) { light(p, list); }
export const drawHud = (p) => hud(p, { panel: '#2a1224', edge: '#0e0610', line: '#96632a', ink: '#fff0cc', accent: '#f0c766' });
export function drawHouse(p, { people = true, front = true, overFire = true } = {}) { drawBehind(p, { overFire }); if (people) drawFigures(p); if (front) drawFront(p); applyLight(p); }

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const p = new Picture(480, 270, '#101436');
  drawHouse(p); drawHud(p); p.save(here('house-new.png'));
  if (figures.drawCouple) p.crop(here('faces.png'), SOFA.x - 23, 173, 46, 37, 10);
  writeFileSync(here('map.json'), JSON.stringify(buildMap(places, lights), null, 2));
  drawProof(p); drawHud(p); p.save(here('proof.png'));
}
