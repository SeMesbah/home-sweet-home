// node wide-render.mjs [wide tall half ...] writes the pictures of the wide world and says how long drawing takes.
import { fileURLToPath } from 'node:url';
import { drawWideHouse } from './wide-house.mjs'; import { frameFor } from './wide-picture.mjs';
const here = (f) => fileURLToPath(new URL(f, import.meta.url)), SIZES = { wide: [688, 287, 2], tall: [585, 1266, 1], half: [480, 472, 2] };
for (const name of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(SIZES)) { const [w, h, s] = SIZES[name], { p, ms, lightMs } = drawWideHouse(frameFor(w, h)); p.save(here(`${name}.png`), s); console.log(name, `${w}x${h}`, 'drawOutsideWide', ms.toFixed(0), 'ms, light', lightMs.toFixed(0), 'ms'); }
