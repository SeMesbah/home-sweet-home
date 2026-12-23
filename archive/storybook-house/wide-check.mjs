// Compares the part 0..480 x 0..270 of the wide picture with today's picture, pixel by pixel, without people.
import { Picture } from './kit.mjs'; import { drawHouse } from './house-new.mjs'; import { drawWideHouse } from './wide-house.mjs'; import { frameFor } from './wide-picture.mjs';
const today = new Picture(480, 270, '#101436'); drawHouse(today, { people: false });
for (const [w, h] of [[480, 270], [480, 236], [480, 300], [688, 287], [480, 472], [585, 1266], [640, 360]]) {
  const f = frameFor(w, h), { p } = drawWideHouse(f, { people: false }); let bad = 0, n = 0, first = null;
  for (let y = 0; y < Math.min(270, f.top + h); y++) for (let x = 0; x < 480; x++) for (let k = 0; k < 3; k++) { n++; if (p.data[((y - f.top) * w + x - f.left) * 3 + k] !== today.data[(y * 480 + x) * 3 + k]) { bad++; first ??= [x, y]; } }
  console.log(`${w}x${h}`, JSON.stringify(f), 'different values:', bad, 'of', n, first ?? '');
}
