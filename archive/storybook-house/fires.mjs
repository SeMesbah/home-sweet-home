// node fires.mjs writes fires.png (low, today, high, embers) and checks: step 1 = today, nothing outside the opening changes.
import { fileURLToPath } from 'node:url';
import { drawEmbers, drawFire, FIRE_POWER } from './flames.mjs'; import { Picture } from './kit.mjs'; import { drawWideHouse } from './wide-house.mjs';
const view = { left: 100, top: 100, width: 140, height: 120 }, draw = (o) => drawWideHouse(view, { people: false, ...o }).p, today = draw({});
const kinds = [0, 1, 2].map((s) => ['step ' + s, (p) => drawFire(p, s), FIRE_POWER.steps[s]]); kinds.push(['embers', drawEmbers, FIRE_POWER.embers]);
const differ = (a, b) => { const at = []; for (let i = 0; i < a.lit.length; i++) if ([0, 1, 2].some((k) => a.data[i * 3 + k] !== b.data[i * 3 + k]) || a.lit[i] !== b.lit[i]) at.push([view.left + (i % view.width), view.top + Math.floor(i / view.width)]); return at; };
const box = (l) => (l.length ? `x ${Math.min(...l.map((q) => q[0]))}-${Math.max(...l.map((q) => q[0]))}, y ${Math.min(...l.map((q) => q[1]))}-${Math.max(...l.map((q) => q[1]))}` : '-');
const strip = new Picture(4 * 48, 66);
kinds.forEach(([name, fire, firePower], n) => {
  const same = differ(draw({ fire }), today), after = draw({ fire: (p) => { drawFire(p, 0); drawEmbers(p); drawFire(p, 2); fire(p); } }), again = differ(after, draw({ fire })); console.log(name, '| pixels unlike today:', same.length, box(same), '| after other fires:', again.length);
  const p = draw({ fire, firePower }); for (let y = 0; y < 66; y++) for (let x = 0; x < 48; x++) strip.px(n * 48 + x, y, p.get(138 + x, 146 + y));
});
strip.save(fileURLToPath(new URL('fires.png', import.meta.url)), 8);
