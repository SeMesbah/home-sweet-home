/** Hills and the forest on both sides of the clearing. Everything keeps clear of the house, which is painted over it. */

import type { Colour, Frame, Picture } from '../../pixels/picture';
import { mix, pick, type Random } from '../base';
import type { Land, Look } from '../look';
import { snowOnCrown, snowOnTier, type Snow } from '../snow';
import { beside, GROUND, HOUSE, inFrame, tileRandom } from './tools';

const soft = (t: number) => {
  const k = Math.max(0, Math.min(1, t));
  return k * k * (3 - 2 * k);
};
const hillTop = (x: number) => Math.round(172 + Math.sin(x / 29) * 9 + Math.sin(x / 11) * 3);

/** The clearing is flat; further out the ground rises a few pixels. */
export const groundTop = (x: number): number =>
  GROUND - Math.round(soft((beside(x) - 34) / 130) * (6 + Math.sin(x / 41) * 3));

interface Tree {
  leaves: readonly Colour[];
  edge: Colour;
  bark: Colour;
  barkLit: Colour;
  snow: Snow | undefined;
}

/** Leaves, outline and bark of one tree. haze: 0 near, 1 as pale as the hill. dark: how far the gloom has taken it. */
const palette = (land: Land, haze: number, dark: number, snow: Snow | undefined): Tree => ({
  leaves: land.leaves.map((c) => mix(mix(c, land.hill, haze), land.gloom, dark)),
  edge: mix(land.edge, land.hill, haze * 0.9),
  bark: mix(land.bark, land.hill, haze),
  barkLit: land.barkLit,
  snow: snow && (snow.map((c) => mix(c, land.hill, haze * 0.4)) as unknown as Snow),
});

function crown(p: Picture, R: Random, c: Tree, cx: number, cy: number, r: number): void {
  p.ellipse(cx, cy, r + 1, r * 0.85 + 1, c.edge);
  p.ellipse(cx, cy, r, r * 0.85, pick(c.leaves, 1));
  for (let i = 0; i < r * 3.2; i++) {
    const a = R() * 6.28;
    const d = Math.sqrt(R()) * (r - 3);
    const x = cx + Math.cos(a) * d;
    const y = cy + Math.sin(a) * d * 0.85;
    const lit = (-(x - cx) - (y - cy) * 1.5) / r;
    const k = lit > 0.7 ? 3 : lit > 0 ? 2 : lit > -0.7 ? 1 : 0;
    p.ellipse(x, y, Math.min(3, r / 3), Math.min(2, r / 4), pick(c.leaves, k));
    p.rect(x - 1, y - 2, 2, 1, pick(c.leaves, Math.min(4, k + 1)));
  }
  if (c.snow) snowOnCrown(p, c.snow, cx, cy, r);
}

function pine(p: Picture, c: Tree, cx: number, base: number, h: number, w: number): void {
  p.rect(cx - 1, base - 6, 3, 8, c.bark);
  const tiers = h < 40 ? 4 : 5;
  for (let t = 0; t < tiers; t++) {
    const top = base - h + (t * (h - 8)) / tiers;
    const tierHeight = h / tiers + 7 * Math.min(1, h / 60);
    const half = w * (0.35 + (0.65 * t) / (tiers - 1));
    for (let j = 0; j < tierHeight; j++) {
      const hw = Math.round((half * (j + 1)) / tierHeight);
      const y = top + j;
      p.rect(cx - hw - 1, y, hw * 2 + 3, 1, c.edge);
      p.rect(cx - hw, y, hw * 2 + 1, 1, pick(c.leaves, 1));
      p.rect(cx - hw, y, Math.ceil(hw * 0.6), 1, pick(c.leaves, 2));
      if (j > tierHeight - 3) p.rect(cx - hw, y, hw * 2 + 1, 1, pick(c.leaves, 0));
      if (hw > 1 && j % 2) p.px(cx - hw, y, pick(c.leaves, 3));
      if (c.snow) snowOnTier(p, c.snow, cx, y, hw, j, tierHeight);
    }
  }
}

/** A round tree: trunk, one branch and three crowns. */
function roundTree(p: Picture, R: Random, c: Tree, cx: number, base: number, h: number, r: number) {
  const w = Math.max(3, Math.round(r / 4));
  const top = base - h;
  p.rect(cx - (w >> 1) - 1, top, w + 2, h + 6, c.edge);
  p.rect(cx - (w >> 1), top, w, h + 6, c.bark);
  p.rect(cx - (w >> 1), top, 1, h + 6, mix(c.bark, c.barkLit, 0.35));
  p.line(cx, base - h * 0.4, cx + r * 0.6, top + r * 0.2, c.bark);
  crown(p, R, c, cx + r * 0.62, top + r * 0.12, r * 0.68);
  crown(p, R, c, cx - r * 0.6, top - r * 0.05, r * 0.72);
  crown(p, R, c, cx, top - r * 0.55, r);
}

function hills(p: Picture, f: Frame, land: Land): void {
  for (let x = f.left; x < f.left + f.width; x++) {
    const b = beside(x);
    if (!b) {
      x = HOUSE.right - 1;
      continue;
    }
    const y = hillTop(x);
    const far = y - Math.round(soft(b / 90) * (13 + Math.sin(x / 47) * 9 + Math.sin(x / 17) * 2));
    if (far < y) {
      p.rect(x, far, 1, y - far, land.far);
      p.px(x, far, land.farTop);
    }
    p.rect(x, y, 1, 60, land.hill);
    p.px(x, y, land.hillTop);
  }
}

/** The only other light in the valley: a cottage far away, seen through the gap on the left. */
function cottage(
  p: Picture,
  x: number,
  [wall, roof, pane, shine, ...smoke]: Land['cottage'],
): void {
  const y = hillTop(x) + 5;
  p.rect(x - 5, y - 5, 11, 6, wall);
  for (let i = 0; i < 4; i++) p.rect(x - 6 + i, y - 6 - i, 13 - i * 2, 1, roof);
  p.rect(x + 2, y - 11, 2, 3, wall);
  p.rect(x - 2, y - 4, 2, 2, pane);
  p.px(x - 2, y - 2, shine);
  p.px(x + 3, y - 14, smoke[0]);
  p.px(x + 4, y - 16, smoke[1]);
}

/** Walks outwards from both edges of today's picture in steps of w pixels. */
function outwards(
  f: Frame,
  w: number,
  layer: number,
  draw: (R: Random, at: (t: number) => number, out: number) => void,
): void {
  for (const side of [-1, 1]) {
    for (let n = 0; n * w < 2600; n++) {
      const near = side < 0 ? -n * w : HOUSE.right + n * w;
      const x0 = side < 0 ? near - w : near;
      if (x0 + w + 60 <= f.left || x0 - 60 >= f.left + f.width) continue;
      const at = (t: number) => Math.round(side < 0 ? near - t : near + t);
      draw(tileRandom(side * (n + 1), 0, layer), at, n * w);
    }
  }
}

type Kind = 'pine' | 'round' | 'bush';

/** [kind, x, base, height, width or radius] */
type Plant = readonly [Kind, number, number, number, number];

/** Placed by hand next to the house. The gaps left and right let the hills show. */
const MID: readonly Plant[] = [
  ['pine', -20, 209, 44, 9],
  ['pine', -35, 207, 34, 8],
  ['pine', -80, 208, 40, 9],
  ['round', -118, 206, 22, 11],
  ['pine', 499, 209, 40, 9],
  ['pine', 511, 208, 30, 7],
  ['pine', 549, 207, 36, 8],
  ['round', 604, 206, 20, 11],
];
const NEAR: readonly Plant[] = [
  ['pine', -92, 218, 82, 14],
  ['round', -124, 219, 44, 17],
  ['pine', -109, 220, 54, 12],
  ['bush', -78, 215, 0, 8],
  ['bush', -38, 217, 0, 7],
  ['pine', 562, 218, 96, 15],
  ['round', 594, 219, 42, 18],
  ['pine', 578, 221, 56, 12],
  ['bush', 545, 215, 0, 8],
  ['bush', 520, 218, 0, 6],
];

function plant(
  p: Picture,
  f: Frame,
  [kind, x, base, h, w]: Plant,
  c: Tree,
  i: number,
  shade: Colour,
): void {
  if (!inFrame(f, x - w * 2 - 3, base - h - w * 2, x + w * 2 + 3, base + 8)) return;
  const R = tileRandom(x, i, 9);
  if (i < 3) {
    p.rect(x - w, base + 1, w * 2 + 1, 1, shade);
    p.rect(x - w + 3, base + 2, w * 2 + 3, 1, shade);
  }
  if (kind === 'pine') pine(p, c, x, base, h, w);
  else if (kind === 'round') roundTree(p, R, c, x, base, h, w);
  else crown(p, R, c, x, base, w);
}

export function drawForest(p: Picture, f: Frame, { land, snow }: Look): void {
  const { shade } = land;
  const tones = (haze: number, dark: number) => palette(land, haze, dark, snow?.onLand);
  if (f.top > GROUND || (f.left >= HOUSE.left && f.left + f.width <= HOUSE.right)) return;
  hills(p, f, land);
  // small far trees on the hills
  outwards(f, 9, 10, (R, at, b) => {
    if (b < 40 || R() > 0.62) return;
    const x = at(4 + R() * 3);
    const h = 6 + Math.floor(R() * 7);
    const y = hillTop(x) + 3;
    for (let j = 0; j < h; j++) {
      const hw = Math.floor(((j % 4) + j / 2) / 3);
      p.rect(x - hw, y - h + j, hw * 2 + 1, 1, snow && j % 4 < 2 ? land.hillTop : land.farTree);
    }
  });
  if (inFrame(f, -70, 100, -46, 220)) cottage(p, -57, land.cottage);
  outwards(f, 26, 11, (R, at, b) => {
    if (b < 130 || R() < 0.22) return;
    const x = at(R() * 26);
    const tall = R();
    const kind = R() < 0.72 ? 'pine' : 'round';
    const base = 204 + Math.floor(R() * 6);
    const tree: Plant = [kind, x, base, 24 + Math.floor(tall * 26), 7 + Math.round(tall * 4)];
    plant(p, f, tree, tones(0.62, Math.min(0.2, b / 1500)), 1, shade);
  });
  for (const tree of MID) plant(p, f, tree, tones(0.55, 0), 2, shade);
  outwards(f, 56, 12, (R, at, b) => {
    if (b < 168) return;
    const gap = R() < 0.27;
    const dark = Math.min(0.42, b / 900);
    const c = tones(0, dark);
    const low = (x: number) => groundTop(x) + 2;
    if (!gap) {
      const x = at(10 + R() * 26);
      const kind = R() < 0.6 ? 'pine' : 'round';
      const tall = R();
      const h = kind === 'pine' ? 62 + Math.floor(tall * 48) : 36 + Math.floor(tall * 22);
      const w = kind === 'pine' ? 12 + Math.round(tall * 4) : 15 + Math.round(tall * 6);
      plant(p, f, [kind, x, low(x), h, w], c, 3, shade);
      if (R() < 0.6) {
        const x2 = at(38 + R() * 14);
        plant(p, f, ['pine', x2, low(x2) + 2, 34 + Math.floor(R() * 24), 10], c, 4, shade);
      }
    }
    const x3 = at(R() * 56);
    plant(p, f, ['bush', x3, low(x3) - 1, 0, 6 + Math.floor(R() * 5)], c, 5, shade);
  });
  for (const tree of NEAR) plant(p, f, tree, tones(0, 0.08), 6, shade);
}
