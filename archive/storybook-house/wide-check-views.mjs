// Same place = same pixels: every view is compared with one very large view.
import { drawWideHouse } from './wide-house.mjs'; import { frameFor } from './wide-picture.mjs';
const big = drawWideHouse({ left: -420, top: -520, width: 1320, height: 1560 }, { people: false }).p;
for (const [w, h] of [[480, 236], [480, 300], [688, 287], [480, 472], [585, 1266], [640, 360], [961, 541], [1200, 700]]) {
  const f = frameFor(w, h), { p } = drawWideHouse(f, { people: false }); let n = 0, at = '';
  for (let y = f.top; y < f.top + h; y++) for (let x = f.left; x < f.left + w; x++) { const i = ((y - p.top) * p.width + x - p.left) * 3, j = ((y - big.top) * big.width + x - big.left) * 3; if (p.data[i] !== big.data[j] || p.data[i + 1] !== big.data[j + 1] || p.data[i + 2] !== big.data[j + 2]) { n++; at ||= `first at ${x},${y}`; } }
  console.log(`${w}x${h}`, 'pixels that differ:', n, at);
}
