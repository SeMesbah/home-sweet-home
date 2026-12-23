/** The cat's corner in the kitchen, and the places outside where it looks at the sky. */

import type { CatPose, Facing } from '../life/picture';
import type { Lamp } from '../pixels/light';
import type { Picture } from '../pixels/picture';
import { box, O } from './base';

/**
 * Food in the free corner beside the side door, water next to it at the foot of the counter. Both
 * stand on the front edge of the floor.
 */
export const BOWLS = { food: { x: 48, y: 148 }, water: { x: 59, y: 148 } };

/** Middle of the cat while it eats or drinks, its feet on the kitchen floor. */
export const CAT_EATS = {
  food: { x: 56, y: 148, facing: 'left', pose: 'eat' },
  water: { x: 67, y: 148, facing: 'left', pose: 'drink' },
} as const satisfies Record<string, { x: number; y: number; facing: Facing; pose: CatPose }>;

/** Outside: where it sits (middle, soles), where it looks, and the way there. */
export const SKY_PLACES = {
  // out of the kitchen through the open left side, over the landing, onto the rope bridge
  bridge: { x: 18, y: 152, facing: 'right' },
  // from the bridge up the lantern post
  roof: {
    x: 63,
    y: 71,
    facing: 'left',
    points: [
      { x: 18, y: 152, pose: 'walk' },
      { x: 7, y: 150, pose: 'climb' },
      { x: 7, y: 108, pose: 'climb' },
      { x: 33, y: 87, pose: 'jump' },
      { x: 52, y: 72, pose: 'walk' },
      { x: 63, y: 71, pose: 'gaze' },
    ],
  },
  // up the study ladder, out of the hatch, one jump up between flower box and post
  balconyRail: { x: 431, y: 133, facing: 'left' },
} as const;

/**
 * Light of the bridge lantern that falls in through the open side; without it the corner is too dark
 * for the cat. In the group 'outside' it also stays in focus.
 */
export const cornerLamp: Lamp = {
  room: 'outside',
  name: 'lantern through the side door',
  x: 50,
  y: 140,
  rx: 36,
  ry: 26,
  color: 0xffc070,
  power: 0.55,
};

const FISH = ['...n....', '..n.n...', '.oooo.oo', 'offffofo', 'ofkffffo', 'offffofo', '.oooo.oo'];

/** A small wooden fish on a nail over the bowls. Part of the wall: draw it before cat and people. */
export function drawFishSign(p: Picture): void {
  p.sprite(FISH, { o: O, n: 0x8a6a50, f: 0xe0b060, k: 0x5a3020 }, 45, 124);
}

function bowl(
  p: Picture,
  { x, y }: { x: number; y: number },
  light: number,
  body: number,
  dark: number,
): void {
  box(p, x - 3, y - 4, 7, 4, body, 1);
  p.rect(x - 3, y - 4, 7, 1, light);
  p.rect(x - 2, y - 1, 5, 1, dark);
  p.px(x - 2, y - 3, light);
}

/** Draw it AFTER the cat: the rims hide its chin. Food: 0 empty, 1 half, 2 heaped. */
export function drawCatCorner(
  p: Picture,
  { food = 2, water = true }: { food?: 0 | 1 | 2; water?: boolean } = {},
): void {
  const f = BOWLS.food;
  bowl(p, f, 0xff9a80, 0xd0525a, 0x8a2c3c);
  p.rect(f.x - 2, f.y - 4, 5, 1, food ? 0xc88a44 : 0x4a1626);
  if (food === 2) {
    p.rect(f.x - 3, f.y - 6, 7, 2, O);
    p.rect(f.x - 2, f.y - 5, 5, 1, 0xc88a44);
    p.rect(f.x - 1, f.y - 6, 3, 1, 0xe8b468);
    p.rect(f.x - 1, f.y - 7, 3, 1, O);
    p.px(f.x - 1, f.y - 5, 0x8a5428);
    p.px(f.x + 1, f.y - 5, 0x8a5428);
  }
  const w = BOWLS.water;
  bowl(p, w, 0x90d8cc, 0x469a90, 0x2a5e5c);
  p.rect(w.x - 2, w.y - 4, 5, 1, water ? 0xa8dcf0 : 0x1c3e42);
  if (water) p.rect(w.x - 1, w.y - 4, 2, 1, 0xf0fcff);
}
