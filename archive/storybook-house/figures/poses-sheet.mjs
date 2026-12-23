// Renders poses.png and house-rest.png in the light of the house. It only reads the parent folder.
import { fileURLToPath } from 'node:url';
import { Picture } from '../kit.mjs';
import * as house from '../house-new.mjs';
import { CAT_BOOKS, SOFA } from '../base.mjs';
import { drawCat } from './figures.mjs';
import * as poses from './poses.mjs';
const here = (f) => fileURLToPath(new URL(f, import.meta.url));
const CAT_X = CAT_BOOKS.x + CAT_BOOKS.w / 2;
/** The whole house with whatever `people` draws on the sofa and the books. */
function room(people, hud = false) { const p = new Picture(480, 270, '#101436'); house.drawBehind(p); people(p); house.drawFront(p); house.applyLight(p); if (hud) { house.drawHud(p); p.glowing(() => { p.rect(168, 229, 48, 11, '#2a1224'); p.text('BREAK', 170, 231, '#f0c766'); p.rect(234, 228, 78, 18, '#2a1224'); p.text('04:10', 236, 230, '#fff0cc', { size: 2, gap: 1 }); }); } return p; }
const pair = (pose, options) => (p) => { poses.drawPose(p, SOFA.x, SOFA.seat, pose, options); drawCat(p, CAT_X, CAT_BOOKS.top); };
const big = new Picture(1560, 2000, '#140a16');
const paste = (from, sx, sy, w, h, at, top, scale) => { for (let y = 0; y < h * scale; y++) for (let x = 0; x < w * scale; x++) big.px(at + x, top + y, from.get(sx + Math.floor(x / scale), sy + Math.floor(y / scale))); };
['read', 'rest', 'idle'].forEach((pose, n) => { const p = room(pair(pose)); paste(p, 151, 160, 128, 54, n * 520, 4, 4); paste(p, SOFA.x - 32, 171, 64, 40, n * 520, 230, 8); });
const life = [['read', { blinkHer: true, blinkHim: true }], ['read', { turnHer: 1, turnHim: 1 }], ['read', { turnHer: 2, turnHim: 2 }], ['rest', { blinkHer: true, blinkHim: true }], ['rest', { sipHer: true }], ['rest', { sipHim: true }], ['idle', { blinkHer: true, blinkHim: true }], ['idle', { sipHer: true }]];
life.forEach(([pose, o], n) => { const p = room(pair(pose, o)); paste(p, SOFA.x - 24, 173, 48, 37, (n % 4) * 388, 560 + Math.floor(n / 4) * 300, 8); });
const cats = [['sleep', {}], ['sleep', { breath: true }], ['sit', {}], ['sit', { blink: true }], ['sit', { tail: 1 }]];
cats.forEach(([pose, o], n) => { const p = room((q) => poses.drawCatPose(q, CAT_X, CAT_BOOKS.top, pose, o)); paste(p, CAT_X - 18, 158, 36, 34, n * 292, 1160, 8); });
[0, 1, 2].forEach((step) => { const p = room((q) => { poses.drawPose(q, SOFA.x, SOFA.seat, 'rest', { breath: step === 1 }); for (const who of ['her', 'him']) poses.drawPoseSteam(q, SOFA.x, SOFA.seat, 'rest', who, step); drawCat(q, CAT_X, CAT_BOOKS.top); }); paste(p, SOFA.x - 24, 173, 48, 37, step * 388, 1444, 8); });
{ const p = room((q) => { poses.drawPose(q, SOFA.x, SOFA.seat, 'idle'); poses.drawPoseSteam(q, SOFA.x, SOFA.seat, 'idle', 'her', 0); poses.drawCatPose(q, CAT_X, CAT_BOOKS.top, 'sit'); }); paste(p, SOFA.x - 24, 173, 48, 37, 1164, 1444, 8); paste(p, 151, 155, 160, 60, 0, 1752, 4); }
{ const p = room((q) => { poses.drawPose(q, SOFA.x, SOFA.seat, 'rest', { breath: true }); for (const who of ['her', 'him']) poses.drawPoseSteam(q, SOFA.x, SOFA.seat, 'rest', who, 1); poses.drawCatPose(q, CAT_X, CAT_BOOKS.top, 'sleep', { breath: true }); }); paste(p, 151, 155, 160, 60, 660, 1752, 4); }
// the three steam pictures over a mug
[0, 1, 2].forEach((step) => { const q = new Picture(12, 15, '#3a1a34'); poses.drawSteam(q, 6, 9, step); q.rect(3, 9, 6, 6, '#22101c'); q.rect(4, 10, 4, 4, '#3f8a80'); q.rect(4, 9, 4, 1, '#4a1e18'); paste(q, 0, 0, 12, 15, 1470, 1160 + step * 92, 6); });
big.save(here('poses.png'), 1);
const rest = room((q) => { poses.drawPose(q, SOFA.x, SOFA.seat, 'rest'); for (const who of ['her', 'him']) poses.drawPoseSteam(q, SOFA.x, SOFA.seat, 'rest', who, 0); drawCat(q, CAT_X, CAT_BOOKS.top); }, true);
rest.save(here('house-rest.png'), 4);
