// Writes the reference pictures of the archived house, which the tests of src/scene/house compare with.
// Run: node scripts/house-fixtures.mjs
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  applyLight,
  drawBehind,
  drawFront,
  drawHouse,
} from '../archive/storybook-house/house-new.mjs';
import { Picture } from '../archive/storybook-house/kit.mjs';

const folder = new URL('../src/scene/house/fixtures/', import.meta.url);
mkdirSync(folder, { recursive: true });

function write(name, draw) {
  const picture = new Picture(480, 270, '#101436');
  draw(picture);
  picture.save(fileURLToPath(new URL(name, folder)), 1);
  console.log(`wrote ${name}`);
}

function house(p) {
  drawBehind(p);
  drawFront(p);
}

write('unlit.png', house);
write('lit.png', (p) => {
  house(p);
  applyLight(p);
});
write('people-lit.png', (p) => drawHouse(p));
