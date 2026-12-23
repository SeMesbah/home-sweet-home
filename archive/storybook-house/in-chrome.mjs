// The house as it sits in a 1920 x 944 Chrome window: four screen pixels for each drawn one, with the slim timer bar.
import { fileURLToPath } from 'node:url';
import { Picture } from './kit.mjs';
import { drawHouse } from './house-new.mjs';
const TOP = 0, ROWS = 236;
const p = new Picture(480, 270, '#101436');
drawHouse(p);
const ui = { panel: '#2a1224', edge: '#0e0610', line: '#96632a', ink: '#fff0cc', accent: '#f0c766' };
const box = (x, y, w, h, fill = ui.panel) => { p.rect(x + 1, y, w - 2, h, ui.edge); p.rect(x, y + 1, w, h - 2, ui.edge); p.rect(x + 1, y + 1, w - 2, h - 2, ui.line); p.rect(x + 2, y + 2, w - 4, h - 4, fill); };
const Y = TOP + ROWS - 24;
box(376, TOP + 8, 36, 15, ui.accent); p.text('MENU', 383, TOP + 12, ui.edge);
box(416, TOP + 8, 56, 15); p.text('SETTINGS', 421, TOP + 12, ui.ink);
box(146, Y, 188, 22); p.text('FOCUS', 154, Y + 8, ui.accent); p.text('24:10', 192, Y + 4, ui.ink, { size: 2, gap: 1 }); p.text('ROUND 2/4', 272, Y + 5, ui.ink); p.rect(272, Y + 14, 54, 4, ui.edge); p.rect(273, Y + 15, 19, 2, ui.accent);
p.crop(fileURLToPath(new URL('house-in-chrome.png', import.meta.url)), 0, TOP, 480, ROWS, 4);
