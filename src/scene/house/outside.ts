/** The sky of a clear night, hills, trees and the rope bridge that arrives at the kitchen door. */

import type { Lamp } from '../pixels/light';
import { Picture, type Colour } from '../pixels/picture';
import {
  box,
  brass,
  BRIDGE,
  bridgeTop,
  O,
  pick,
  random,
  ROOMS,
  rr,
  wood,
  type Random,
} from './base';
import { NIGHT_LOOK, type Land, type Look } from './look';
import { snowOnCrown, snowOnTier, type Snow } from './snow';

function sky(p: Picture, R: Random): void {
  p.gradient(0, 0, 480, 230, 0x0b0e2c, 0x35477e, 11);
  for (let i = 0; i < 230; i++) {
    const x = Math.floor(R() * 480);
    const y = Math.floor(R() * 170);
    p.px(x, y, R() < 0.2 ? 0xfff4d8 : R() < 0.5 ? 0x9fb0e8 : 0x5c6cae);
  }
  const brightStars = [
    [14, 20],
    [88, 14],
    [118, 40],
    [350, 26],
    [462, 52],
    [22, 92],
    [456, 118],
    [392, 58],
    [120, 12],
    [420, 74],
  ] as const;
  for (const [x, y] of brightStars) {
    p.rect(x - 2, y, 5, 1, 0x8d9ede);
    p.rect(x, y - 2, 1, 5, 0x8d9ede);
    p.px(x, y, 0xffffff);
  }
}

export function drawMoon(p: Picture, halo: readonly [Colour, Colour] = [0x1d2555, 0x34427e]): void {
  p.ellipse(58, 32, 20, 20, halo[0]);
  p.ellipse(58, 32, 16, 16, halo[1]);
  p.ellipse(58, 32, 13, 13, 0xfbeec6);
  p.ellipse(55, 29, 9, 9, 0xfffae2);
  const craters = [
    [63, 37, 3],
    [52, 38, 2],
    [64, 27, 1.5],
  ] as const;
  for (const [x, y, r] of craters) p.ellipse(x, y, r, r, 0xe2cfa4);
}

function clouds(p: Picture): void {
  const banks = [
    [18, 42, 38],
    [34, 46, 46],
    [392, 40, 40],
    [414, 44, 52],
    [96, 24, 26],
  ] as const;
  for (const [x, y, w] of banks) {
    p.rect(x, y, w, 2, 0x2c3766);
    p.rect(x + 5, y - 1, w - 14, 1, 0x465489);
  }
}

function hills(p: Picture, { hill, hillTop }: Land): void {
  for (let x = 0; x < 480; x++) {
    const y = Math.round(172 + Math.sin(x / 29) * 9 + Math.sin(x / 11) * 3);
    p.rect(x, y, 1, 100, hill);
    p.px(x, y, hillTop);
  }
}

/** The crown of a leafy tree, lit from the upper left. */
function crown(
  p: Picture,
  R: Random,
  { leaves: leaf, edge }: Land,
  cx: number,
  cy: number,
  r: number,
  snow?: Snow,
): void {
  p.ellipse(cx, cy, r + 1, r * 0.85 + 1, edge);
  p.ellipse(cx, cy, r, r * 0.85, leaf[1]);
  for (let i = 0; i < r * 3.2; i++) {
    const a = R() * 6.28;
    const d = Math.sqrt(R()) * (r - 3);
    const x = cx + Math.cos(a) * d;
    const y = cy + Math.sin(a) * d * 0.85;
    const lit = (-(x - cx) - (y - cy) * 1.5) / r;
    const k = lit > 0.7 ? 3 : lit > 0 ? 2 : lit > -0.7 ? 1 : 0;
    p.ellipse(x, y, 3, 2, pick(leaf, k));
    p.rect(x - 1, y - 2, 2, 1, pick(leaf, Math.min(4, k + 1)));
  }
  if (snow) snowOnCrown(p, snow, cx, cy, r);
}

function pine(
  p: Picture,
  { leaves: leaf, edge, bark }: Land,
  cx: number,
  base: number,
  h: number,
  w: number,
  snow?: Snow,
): void {
  p.rect(cx - 1, base - 6, 3, 8, bark);
  const tiers = 5;
  for (let t = 0; t < tiers; t++) {
    const top = base - h + (t * (h - 8)) / tiers;
    const tierHeight = h / tiers + 7;
    const half = w * (0.35 + (0.65 * t) / (tiers - 1));
    for (let j = 0; j < tierHeight; j++) {
      const hw = Math.round((half * (j + 1)) / tierHeight);
      p.rect(cx - hw - 1, top + j, hw * 2 + 3, 1, edge);
      p.rect(cx - hw, top + j, hw * 2 + 1, 1, leaf[1]);
      p.rect(cx - hw, top + j, Math.ceil(hw * 0.6), 1, leaf[2]);
      if (j > tierHeight - 3) p.rect(cx - hw, top + j, hw * 2 + 1, 1, leaf[0]);
      if (hw > 1 && j % 2) p.px(cx - hw, top + j, leaf[3]);
      if (snow) snowOnTier(p, snow, cx, top + j, hw, j, tierHeight);
    }
  }
}

/** Rope bridge from the big tree. Its planks lie on the kitchen's feet line and end on a small landing. */
function bridge(p: Picture, lit: boolean): void {
  const deck = ROOMS.kitchen.feet + 1;
  const { x0, x1: end } = BRIDGE;
  // tree trunk that carries the far end, and its lamp
  p.rect(1, 143, 12, 74, O);
  p.rect(2, 143, 10, 74, wood[0]);
  p.rect(3, 143, 3, 74, wood[1]);
  for (let x = x0; x < end; x++) {
    const s = Math.sin(((x - x0) / (end - x0)) * Math.PI);
    const y = bridgeTop(x);
    if (x % 5) {
      p.rect(x, y, 1, 3, wood[3]);
      p.px(x, y, wood[4]);
      p.px(x, y + 3, O);
    }
    const h = 136 + Math.round(s * 5);
    p.px(x, h, 0xc09060);
    p.px(x, h + 1, O);
    if (x % 7 === 2) p.line(x, h, x, y, 0x8a6448);
  }
  // rope post on the landing
  p.rect(25, 134, 4, deck - 133, O);
  p.rect(26, 135, 2, deck - 135, wood[3]);
  p.rect(26, 135, 1, deck - 135, wood[4]);
  box(p, 4, 118, 4, 31, wood[2], 1);
  p.rect(1, 108, 10, 1, brass[1]);
  if (!lit) {
    rr(p, 2, 109, 8, 9, 0xa8a88c, 3);
    p.rect(4, 110, 2, 5, 0xd8d8bc);
    return;
  }
  p.glowing(() => {
    rr(p, 2, 109, 8, 9, 0xffcc70, 3);
    p.rect(5, 111, 2, 5, 0xfff4c8);
  });
}

/** Any other sky than that of a clear night is there already. */
export function drawBehind(p: Picture, look: Look = NIGHT_LOOK): void {
  const R = random(11);
  const { land } = look;
  const snow = look.snow?.onLand;
  p.glowing(() => {
    sky(look.night ? p : new Picture({ left: 0, top: 0, width: 0, height: 0 }), R);
    if (look.night) {
      drawMoon(p);
      clouds(p);
    }
    hills(p, land);
    const pines = [
      [9, 216, 104, 15],
      [26, 222, 46, 12],
      [462, 214, 92, 15],
      [478, 222, 62, 13],
    ] as const;
    for (const [x, base, h, w] of pines) pine(p, land, x, base, h, w, snow);
  });
  bridge(p, look.lanterns);
  p.glowing(() => {
    const crowns = [
      [1, 176, 14],
      [2, 206, 21],
      [30, 222, 18],
      [2, 250, 28],
      [478, 212, 18],
      [458, 236, 20],
      [478, 256, 30],
    ] as const;
    for (const [x, y, r] of crowns) crown(p, R, land, x, y, r, snow);
  });
}

export const lamps: readonly Lamp[] = [
  {
    room: 'outside',
    name: 'moonlight',
    x: 58,
    y: 40,
    rx: 200,
    ry: 150,
    color: 0x7088d8,
    power: 0.25,
  },
  {
    room: 'outside',
    name: 'moon',
    x: 58,
    y: 32,
    rx: 1,
    ry: 1,
    color: 0xc0c8ff,
    power: 0,
    bloom: [34, 0.18],
  },
  {
    room: 'outside',
    name: 'bridge lamp',
    x: 6,
    y: 113,
    rx: 38,
    ry: 42,
    color: 0xffc070,
    power: 0.6,
    bloom: [14, 0.3],
    glow: 0xffb850,
  },
];
