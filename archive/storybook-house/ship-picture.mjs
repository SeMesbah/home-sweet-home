// Writes house-ship-picture.png: the same house with the ship picture over the fireplace instead of books.
import { fileURLToPath } from 'node:url';
import { Picture } from './kit.mjs';
import { drawHouse, drawHud } from './house-new.mjs';
const p = new Picture(480, 270, '#101436'); drawHouse(p, { overFire: false }); drawHud(p);
p.save(fileURLToPath(new URL('house-ship-picture.png', import.meta.url)));
