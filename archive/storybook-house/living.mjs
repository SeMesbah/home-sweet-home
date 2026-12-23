// node --no-warnings living.mjs writes living.png: all cat poses, the steam on every place, the moving things, and two whole houses lit by the app's own light.
import { fileURLToPath } from 'node:url';
import { app, view } from './app-view.mjs'; import { drawCat, POSES } from './cat-moves.mjs'; import { CAT_EATS, cornerLamp, drawCatCorner, drawFishSign, SKY_PLACES } from './cat-corner.mjs'; import { drawPerson } from './figures/people-move.mjs'; import { Picture } from './kit.mjs'; import { drawHotSteam, STEAM_AT, steamInHand } from './steam.mjs'; import { drawKettle, drawNotes, drawRecord, drawScreen, drawShootingStar } from './things.mjs';
const jobs = [], extra = [cornerLamp]; let X = 0, Y = 0, line = 0; const WIDTH = 1920;
const put = (p, scale) => { const w = p.width * scale + 8, h = p.height * scale + 8; if (X + w > WIDTH + 8) { X = 0; Y += line; line = 0; } jobs.push([p, X, Y, scale]); X += w; line = Math.max(line, h); }, next = () => { X = 0; Y += line + 12; line = 0; };
const part = (mood, left, top, width, height, draw, scale) => put(view(mood, draw, { frame: { left, top, width, height }, extra }), scale);
for (const [pose, list] of Object.entries(POSES)) list.forEach((_, step) => { const p = new Picture(33, 32, '#4b2b44'); p.rect(0, 29, 33, 3, '#8a4e36'); drawCat(p, 16, 29, { pose, step }); put(p, 8); }); next();
const steam = (p, a, step, heat = 2) => drawHotSteam(p, a.x, a.y, step, heat, a.lean);
for (let s = 0; s < 4; s++) part('focus', 246, 172, 32, 34, (p) => { app.drawTableMugs(p, { hers: true, his: true }); steam(p, STEAM_AT.tableHis, s); steam(p, STEAM_AT.tableHers, s + 2, s < 2 ? 2 : 1); }, 8);
for (const s of [0, 2]) part('rest', 192, 166, 50, 42, (p) => { app.drawPose(p, 216, 197, 'rest'); steam(p, STEAM_AT.restHer, s); steam(p, STEAM_AT.restHis, s + 1); }, 8);
part('rest', 192, 166, 50, 42, (p) => { app.drawPose(p, 216, 197, 'idle'); steam(p, STEAM_AT.idleHer, 1); }, 8);
part('rest', 288, 160, 62, 50, (p) => { for (const [who, facing, x] of [['her', 'front', 302], ['him', 'front', 332]]) { drawPerson(p, who, x, 208, { hold: 'mug', facing }); steam(p, steamInHand(who, facing, x, 208), 1); } }, 8);
part('rest', 288, 160, 62, 50, (p) => { for (const [who, facing, x] of [['her', 'right', 302], ['him', 'left', 334]]) { drawPerson(p, who, x, 208, { hold: 'mug', facing }); steam(p, steamInHand(who, facing, x, 208), 2); } }, 8); next();
for (let s = 0; s < 4; s++) part('rest', 64, 104, 44, 42, (p) => drawKettle(p, s < 3 ? { boiling: true, step: s } : { lifted: true }), 6);
for (const [w, s] of [['cat', 0], ['game', 0], ['game', 1], ['game', 2], ['game', 3], ['off', 0]]) part('rest', 378, 159, 30, 22, (p) => drawScreen(p, w, s), 6);
for (let s = 0; s < 4; s++) part('rest', 45, 157, 78, 50, (p) => { drawRecord(p, s); drawNotes(p, s); }, 6);
for (let s = 0; s < 5; s++) part('rest', 372, 4, 90, 48, (p) => drawShootingStar(p, s), 4); next();
const house = (mood, draw) => put(view(mood, (p) => { drawFishSign(p); draw(p); }, { extra }), 4);
house('rest', (p) => { app.drawFire(p, 2); app.drawTableMugs(p, { his: true }); app.drawPose(p, 216, 197, 'idle'); steam(p, STEAM_AT.idleHer, 1); steam(p, STEAM_AT.tableHis, 0); drawKettle(p, { boiling: true, step: 0 }); drawRecord(p, 1); drawNotes(p, 1); drawScreen(p, 'game', 1); drawShootingStar(p, 2); const c = CAT_EATS.food; drawCat(p, c.x, c.y, { ...c, step: 1 }); drawCatCorner(p, { food: 2 }); }); next();
house('focus', (p) => { app.drawFire(p, 1); app.drawTableMugs(p, { hers: true, his: true }); app.drawPose(p, 216, 197, 'read'); steam(p, STEAM_AT.tableHis, 0); steam(p, STEAM_AT.tableHers, 2); drawKettle(p, {}); drawRecord(p, 0); drawScreen(p, 'cat', 0); const c = SKY_PLACES.roof; drawCat(p, c.x, c.y, { pose: 'gaze', facing: c.facing }); drawCatCorner(p, { food: 1 }); }); next();
const sheet = new Picture(WIDTH, Y, '#120a18'); for (const [p, ox, oy, k] of jobs) for (let y = 0; y < p.height * k; y++) for (let x = 0; x < p.width * k; x++) { const i = ((oy + y) * WIDTH + ox + x) * 3, j = (Math.floor(y / k) * p.width + Math.floor(x / k)) * 3; sheet.data[i] = p.data[j]; sheet.data[i + 1] = p.data[j + 1]; sheet.data[i + 2] = p.data[j + 2]; }
sheet.save(fileURLToPath(new URL('living.png', import.meta.url)), 1); console.log(WIDTH, Y, jobs.map((j) => j[2]).filter((v, i, a) => a.indexOf(v) === i).join(' '));
if (process.argv[2]) { const [y, h] = process.argv.slice(2).map(Number); const c = new Picture(WIDTH, h); c.data.set(sheet.data.subarray(y * WIDTH * 3, (y + h) * WIDTH * 3)); c.save(fileURLToPath(new URL('try-part.png', import.meta.url)), 1); }
