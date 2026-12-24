/** The sky beyond today's picture: the same evening blue to the sides, darker and fuller of stars further up. */

import { dither, type Colour, type Frame, type Picture } from '../../pixels/picture';
import { mix, pick } from '../base';
import { NIGHT_LOOK, skyAt, type Look } from '../look';
import { clearOfHouse, HOUSE, inFrame, tiles } from './tools';

const TOP = 0x0b0e2c;
const LOW = 0x35477e;
const DEEP = 0x04061a;
const SIDE = 11;
const UP = 6;
const UP_HEIGHT = 280;
const sideSteps = Array.from({ length: SIDE + 1 }, (_, i) => mix(TOP, LOW, i / SIDE));
const upSteps = Array.from({ length: UP + 1 }, (_, i) => mix(TOP, DEEP, i / UP));

function air(p: Picture, f: Frame): void {
  for (let y = f.top; y < Math.min(230, f.top + f.height); y++) {
    const up = y < 0;
    const steps = up ? upSteps : sideSteps;
    const last = steps.length - 1;
    const t = up ? Math.min(1, -y / UP_HEIGHT) * last : (y / 229) * last;
    const k = Math.floor(t);
    for (let x = f.left; x < f.left + f.width; x++) {
      // beside the house the sky is its own; in front of it only what lies above
      if (!up && x === HOUSE.left) x = HOUSE.right;
      if (x >= f.left + f.width) break;
      p.px(x, y, pick(steps, Math.min(last, k + (t - k > dither(x, y) ? 1 : 0))));
    }
  }
}

function cross(p: Picture, x: number, y: number, c: Colour = 0x8d9ede): void {
  p.rect(x - 2, y, 5, 1, c);
  p.rect(x, y - 2, 1, 5, c);
  p.px(x, y, 0xffffff);
}

function stars(p: Picture, f: Frame): void {
  tiles(f, 48, 48, 1, 3, (R, x0, y0, _ix, iy) => {
    if (y0 >= 170) return;
    for (let i = 0; i < (iy < 0 ? 8 : 6); i++) {
      const x = x0 + Math.floor(R() * 48);
      const y = y0 + Math.floor(R() * 48);
      const roll = R();
      if (y < 170) p.px(x, y, roll < 0.2 ? 0xfff4d8 : roll < 0.5 ? 0x9fb0e8 : 0x5c6cae);
    }
    if (R() < 0.3) {
      const x = x0 + 3 + Math.floor(R() * 42);
      const y = y0 + 3 + Math.floor(R() * 42);
      if (y < 125 && clearOfHouse(x - 2, y - 2, x + 3, y + 3)) {
        cross(p, x, y, iy < -2 ? 0x6c7cc0 : undefined);
      }
    }
  });
}

function clouds(p: Picture, f: Frame): void {
  tiles(f, 168, 72, 2, 70, (R, x0, y0) => {
    if (R() > 0.42) return;
    const w = 26 + Math.floor(R() * 34);
    const x = x0 + Math.floor(R() * 100);
    const y = y0 + 8 + Math.floor(R() * 50);
    if (y > 118) return;
    const dim = Math.min(0.6, Math.max(0, -y / 420));
    const low = mix(0x2c3766, DEEP, dim);
    const high = mix(0x465489, DEEP, dim);
    const banks: [number, number, number][] = [[0, 0, w]];
    if (R() < 0.5) banks.push([Math.round(w * 0.4), 4, Math.round(w * 0.9)]);
    for (const [dx, dy, len] of banks) {
      if (!clearOfHouse(x + dx, y + dy - 1, x + dx + len, y + dy + 2)) continue;
      p.rect(x + dx, y + dy, len, 2, low);
      p.rect(x + dx + 5, y + dy - 1, len - 14, 1, high);
    }
  });
}

type Point = readonly [number, number];

interface Figure {
  points: readonly Point[];
  /** Which points a dotted line joins. */
  lines: readonly Point[];
}

/** Own constellations: a cat's head, an open book, a cup, a key. */
const FIGURES: readonly Figure[] = [
  {
    points: [
      [0, 14],
      [3, 0],
      [11, 7],
      [22, 7],
      [30, 0],
      [33, 14],
      [28, 26],
      [16, 31],
      [5, 26],
    ],
    lines: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 6],
      [6, 7],
      [7, 8],
      [8, 0],
    ],
  },
  {
    points: [
      [0, 4],
      [14, 9],
      [28, 4],
      [28, 21],
      [14, 26],
      [0, 21],
    ],
    lines: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 0],
      [1, 4],
    ],
  },
  {
    points: [
      [0, 0],
      [24, 0],
      [20, 18],
      [5, 18],
      [32, 4],
      [28, 13],
    ],
    lines: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 0],
      [1, 4],
      [4, 5],
      [5, 2],
    ],
  },
  {
    points: [
      [6, 0],
      [12, 6],
      [6, 12],
      [0, 6],
      [22, 6],
      [34, 6],
      [34, 13],
      [28, 12],
    ],
    lines: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 0],
      [1, 4],
      [4, 5],
      [5, 6],
      [4, 7],
    ],
  },
];

/** Hand-placed near the house, by chance further away: [figure, x, y]. */
const PLACED = [
  [0, 338, -56],
  [1, 526, 34],
  [2, 44, -178],
  [3, 402, -262],
] as const;

function figure(p: Picture, f: Frame, n: number, x: number, y: number): void {
  const { points, lines } = pick(FIGURES, n);
  if (!inFrame(f, x, y, x + 36, y + 34) || !clearOfHouse(x - 3, y - 3, x + 38, y + 35)) return;
  for (const [a, b] of lines) {
    const [ax, ay] = pick(points, a);
    const [bx, by] = pick(points, b);
    const len = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
    for (let i = 3; i < len - 2; i += 3) {
      p.px(x + ax + ((bx - ax) * i) / len, y + ay + ((by - ay) * i) / len, 0x46548f);
    }
  }
  points.forEach(([a, b], i) => {
    p.px(x + a, y + b, 0xf4f0ff);
    if (i % 3) return;
    p.px(x + a + 1, y + b, 0x6c7cc0);
    p.px(x + a - 1, y + b, 0x6c7cc0);
    p.px(x + a, y + b + 1, 0x6c7cc0);
    p.px(x + a, y + b - 1, 0x6c7cc0);
  });
}

function constellations(p: Picture, f: Frame): void {
  for (const [n, x, y] of PLACED) figure(p, f, n, x, y);
  tiles(f, 240, 180, 3, 40, (R, x0, y0) => {
    if (R() > 0.4) return;
    const n = Math.floor(R() * 4);
    const x = x0 + 20 + Math.floor(R() * 170);
    const y = y0 + 20 + Math.floor(R() * 110);
    if (y < 80 && (x < -150 || x > 640 || y < -330)) figure(p, f, n, x, y);
  });
}

/** The chimney's smoke drifts on above today's picture and thins out: [x, y, radius, how thin]. */
const SMOKE = [
  [208, -5, 3.4, 0.15],
  [217, -9, 3, 0.3],
  [227, -12, 3.2, 0.42],
  [238, -18, 2.6, 0.55],
  [247, -24, 2.4, 0.68],
  [259, -30, 2, 0.8],
] as const;

export function drawSmoke(p: Picture, look: Look = NIGHT_LOOK): void {
  const [rim, body] = look.smoke;
  for (const [x, y, r, t] of SMOKE) {
    p.ellipse(x, y, r + 1, r, mix(rim, look.night ? TOP : skyAt(look, y), t));
    p.ellipse(x - 1, y - 1, r - 1, r - 1.6, mix(body, look.night ? TOP : skyAt(look, y), t));
  }
}

export function drawSky(p: Picture, f: Frame): void {
  air(p, f);
  stars(p, f);
  clouds(p, f);
  constellations(p, f);
  if (f.top < 0) drawSmoke(p);
}
