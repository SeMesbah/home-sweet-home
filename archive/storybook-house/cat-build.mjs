// Building blocks of the moving cat. A picture of the cat is a stack of layers on a 33 x 28 grid (middle = column 16, soles = last row).
// A layer is either finished rows with their outline, or plain shapes that get a one pixel outline around all of them together.
export const CAT = { o: '#241426', c: '#f6ecd8', C: '#cfbcb4', g: '#6a6274', G: '#4c4658', k: '#3a2030', p: '#e58a86', b: '#eaa098', a: '#b9883e', r: '#c0484e', R: '#8a2c3c', w: '#e08a7c', W: '#a99fc0' };
/** Moonlight along the cat's edge while it looks at the sky; it glows, so the darkness does not swallow it. */
export const EDGE = { m: '#dfe0ff', n: '#8f97c8' };
export const WIDE = 33, HIGH = 28;
/** rows at column x, row y. */
export const stamp = (rows, x, y) => (set) => rows.forEach((row, j) => [...row].forEach((c, i) => c !== '.' && set(x + i, y + j, c)));
/** A leg of w pixels from (x, y) down to row `to`; the paw stands `step` pixels further along. */
export const leg = (x, y, to, step = 0, c = 'c', w = 3) => (set) => { for (let j = y; j <= to; j++) { const s = Math.round((step * (j - y)) / Math.max(1, to - y)); for (let i = 0; i < w; i++) set(x + s + i, j, c); } set(x + step - 1, to, c); };
/** A tail along points, two pixels thick, grey with a light tip. The last point is the tip. */
export const tail = (points, thick = 2) => (set) => { const all = []; for (let n = 1; n < points.length; n++) { const [ax, ay] = points[n - 1], [bx, by] = points[n], len = Math.max(Math.abs(bx - ax), Math.abs(by - ay)); for (let i = 0; i <= len; i++) all.push([Math.round(ax + ((bx - ax) * i) / len), Math.round(ay + ((by - ay) * i) / len)]); } all.forEach(([x, y], n) => { for (let i = 0; i < thick; i++) { set(x + i, y, n > all.length - 4 ? 'c' : 'G'); if (Math.abs((all[n + 1]?.[0] ?? x) - x)) set(x + i, y + 1, n > all.length - 4 ? 'c' : 'G'); } }); };
/** Shapes that share one outline. */
export const outlined = (...shapes) => ({ shapes });
/** Rows that bring their own outline. */
export const done = (rows, x, y) => ({ rows, x, y });
export function build(...layers) {
  const grid = Array.from({ length: HIGH }, () => Array(WIDE).fill('.')), put = (g) => (x, y, c) => { if (x >= 0 && y >= 0 && x < WIDE && y < HIGH) g[y][x] = c; };
  for (const l of layers) {
    if (l.rows) { stamp(l.rows, l.x, l.y)(put(grid)); continue; }
    const own = Array.from({ length: HIGH }, () => Array(WIDE).fill('.')); l.shapes.forEach((s) => s(put(own))); const full = (x, y) => (own[y]?.[x] ?? '.') !== '.';
    for (let y = 0; y < HIGH; y++) for (let x = 0; x < WIDE; x++) if (full(x, y)) grid[y][x] = own[y][x]; else if (full(x - 1, y) || full(x + 1, y) || full(x, y - 1) || full(x, y + 1)) grid[y][x] = 'o';
  }
  return grid.map((row) => row.join(''));
}
