/** Every sky but that of a clear night: one piece for the whole view, so there is no seam. */

import { dither, mix, type Colour, type Frame, type Picture } from '../../pixels/picture';
import { pick } from '../base';
import { skyAt, type Look } from '../look';
import { drawMoon } from '../outside';
import { bird } from './birds';
import { tileRandom, tiles } from './tools';

/** Height of one band of colour; between two of them the sky is dithered. */
const BAND = 13;
const LOW = 230;

function air(p: Picture, f: Frame, look: Look): void {
  const first = Math.floor(f.top / BAND);
  const bottom = Math.min(LOW, f.top + f.height);
  const shades: Colour[] = [];
  for (let n = first; (n - 1) * BAND <= bottom; n++) shades.push(skyAt(look, n * BAND));
  for (let y = f.top; y < bottom; y++) {
    const at = y / BAND - first;
    const k = Math.floor(at);
    for (let x = f.left; x < f.left + f.width; x++) {
      p.px(x, y, pick(shades, k + (at - k > dither(x, y) ? 1 : 0)));
    }
  }
}

/** The disc with stepped rings of light around it. */
function sun(p: Picture, { x, y, r, rim, body, halo }: NonNullable<Look['sun']>): void {
  const rings = halo.length;
  const reach = r + rings * 6;
  for (let j = -reach; j <= reach; j++) {
    for (let i = -reach; i <= reach; i++) {
      const d = Math.hypot(i, j);
      if (d >= reach) continue;
      const ring = (reach - d) / 6 + dither(x + i, y + j) * 0.9 - 0.45;
      if (ring < 0) continue;
      p.px(x + i, y + j, pick(halo, Math.min(rings - 1, Math.floor(ring))));
    }
  }
  p.ellipse(x, y, r, r, rim);
  p.ellipse(x, y, r - 1.5, r - 1.5, body);
  p.ellipse(x - 3, y - 3, r * 0.5, r * 0.5, mix(body, 0xffffff, 0.55));
}

/** The last or first stars, high up and pale. */
function paleStars(p: Picture, f: Frame, look: Look): void {
  tiles(f, 48, 48, 5, 2, (R, x0, y0) => {
    for (let i = 0; i < 3; i++) {
      const x = x0 + Math.floor(R() * 48);
      const y = y0 + Math.floor(R() * 48);
      const share = 0.55 - (y + 40) / 160;
      if (y < 44 && share > 0) p.px(x, y, mix(skyAt(look, y), 0xfff4e4, Math.min(0.75, share)));
    }
  });
}

/** Two or three birds, far away. */
const BIRDS = [
  [404, 30],
  [416, 24],
  [424, 34],
  [-46, 74],
  [-34, 68],
  [560, 60],
] as const;

export function drawOpenSky(p: Picture, f: Frame, look: Look): void {
  const { time, weather } = look.outside;
  p.glowing(() => {
    air(p, f, look);
    if (weather === 'clear' && time !== 'day') paleStars(p, f, look);
    if (look.light.moon) drawMoon(p, [skyAt(look, 70), skyAt(look, 120)]);
    if (look.sun) sun(p, look.sun);
    if (weather === 'clear' && time === 'day') {
      for (const [x, y] of BIRDS) bird(p, x, y, 0x4c7ca8);
    }
  }, 'sky');
}

/* ---------- clouds ---------- */

type Clouds = NonNullable<Look['clouds']>;

/** Round heaps on a flat base, bright above and blue below. */
function puffy(p: Picture, R: () => number, x: number, y: number, w: number, c: Clouds['colours']) {
  const heaps = Array.from({ length: Math.round(w / 9) }, (_, i, all = Math.round(w / 9)) => {
    const u = (i + 0.5) / all;
    const r = (0.35 + 0.65 * Math.sin(u * Math.PI)) * w * (0.15 + R() * 0.09);
    return { x: x + u * w, y: y - r * 0.55, r };
  });
  // from the dark base to the light: each layer a little smaller and higher up
  const layers = [
    [3, 0, 0],
    [2, 0.4, 1.4],
    [1, 1, 3],
    [0, 1.6, 4.6],
  ] as const;
  p.clipped({ bottom: y + 1 }, () => {
    for (const [tone, left, less] of layers) {
      for (const heap of heaps) {
        const r = heap.r - less * 0.8;
        if (r > 1) p.ellipse(heap.x - left, heap.y - less * 0.75, r * 1.25, r, pick(c, tone));
      }
    }
  });
  p.rect(x + w * 0.1, y, w * 0.82, 1, c[3]);
}

/** Long thin banks, lit from below or above. */
function streak(
  p: Picture,
  R: () => number,
  x: number,
  y: number,
  w: number,
  c: Clouds['colours'],
) {
  for (let k = 0; k < 4; k++) {
    const len = w * (0.5 + R() * 0.8);
    const at = x + (R() - 0.35) * w * 0.7;
    const row = y + k * 3 - 4;
    p.rect(at + 4, row - 1, len - 10, 1, c[0]);
    p.rect(at, row, len, 1, c[1]);
    p.rect(at + 3, row + 1, len - 5, 1, c[2]);
    if (k % 2) p.rect(at + 9, row + 2, len - 20, 1, c[3]);
  }
}

/** Wide soft clouds that nearly close the sky; their rims are dithered. */
function bank(p: Picture, R: () => number, x: number, y: number, w: number, c: Clouds['colours']) {
  const heaps = Array.from({ length: 6 }, (_, i) => ({
    x: x + ((i + R() * 0.8) / 6) * w * 1.5,
    y: y + (R() - 0.5) * 9,
    r: w * (0.13 + R() * 0.12),
  }));
  for (const [tone, less] of [
    [2, 0],
    [1, 3],
    [0, 6.5],
  ] as const) {
    for (const heap of heaps) {
      const rx = (heap.r - less) * 1.9;
      const ry = (heap.r - less) * 0.62;
      if (ry < 1.5) continue;
      const cy = heap.y - less * 0.7;
      for (let j = Math.floor(cy - ry); j <= cy + ry; j++) {
        const half = rx * Math.sqrt(Math.max(0, 1 - ((j - cy) / ry) ** 2));
        const from = Math.round(heap.x - half);
        const to = Math.round(heap.x + half);
        p.rect(from + 3, j, to - from - 5, 1, c[tone]);
        for (let i = 0; i < 3; i++) {
          if (dither(from + i, j) < (i + 1) / 4) p.px(from + i, j, c[tone]);
          if (dither(to - i, j) < (i + 1) / 4) p.px(to - i, j, c[tone]);
        }
      }
    }
  }
}

const DRAW = { puffy, streak, bank };
const TILE = { w: 124, h: 46 };
const LOWEST = { puffy: 112, streak: 150, bank: 128 };

/** The clouds, moved to the right by whole pixels. Nothing keeps them inside the sky but the caller. */
export function drawClouds(p: Picture, look: Look, drift: number): void {
  const { clouds } = look;
  if (!clouds) return;
  const { kind, colours, share } = clouds;
  const f = p.frame;
  const seen = { ...f, left: f.left - drift, height: Math.min(f.height, LOWEST[kind] - f.top) };
  if (seen.height <= 0) return;
  tiles(seen, TILE.w, TILE.h, 6, 96, (_R, x0, y0, ix, iy) => {
    const R = tileRandom(ix, iy, 6);
    // fewer and smaller ones far above the house
    if (R() > share * (y0 < -60 ? 0.6 : 1)) return;
    const w = 34 + Math.floor(R() * 44);
    const x = x0 + Math.floor(R() * 70) + drift;
    const y = y0 + 16 + Math.floor(R() * 26);
    if (y > LOWEST[kind]) return;
    DRAW[kind](p, R, x, y, w, colours);
  });
}
