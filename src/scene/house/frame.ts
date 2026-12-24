/** The building itself: chimney, roofs, walls, doorways, floor beams, ivy. */

import type { Lamp } from '../pixels/light';
import { mix, type Picture } from '../pixels/picture';
import {
  atticTop,
  box,
  brass,
  brick,
  CAT_LADDER,
  DOORS,
  FIRE_X,
  FLOORS,
  floorBoards,
  gableTop,
  LADDERS,
  ladder,
  O,
  pick,
  ROOF_THICK,
  STAIR,
  tile,
  WALLS,
  wingTop,
  wood,
  type Doorway,
} from './base';
import { NIGHT_LOOK, skyAt, type Look } from './look';
import { drawStair } from './stair';

/* ---------- roofs ---------- */

/** Tiles over every place that `inside` names, with an outline around the roof. */
export function shingles(
  p: Picture,
  inside: (x: number, y: number) => boolean,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
): void {
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      if (!inside(x, y)) continue;
      const row = Math.floor(y / 6);
      const v = y - row * 6;
      const u = (((x + (row % 2) * 4) % 8) + 8) % 8;
      const curve = Math.abs(u - 3.5) > 2.4 ? 1 : 0;
      let c = tile[2];
      if (v + curve >= 5) c = tile[0];
      else if (v + curve === 4) c = tile[1];
      else if (v <= 1) c = tile[1];
      else if (u === 2 && v === 2) c = tile[3];
      if (u === 0) c = tile[1];
      if (!inside(x, y - 2)) c = tile[3];
      p.px(x, y, c);
    }
  }
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      if (!inside(x, y)) continue;
      if (!inside(x, y - 1)) {
        p.px(x, y, tile[4]);
        p.px(x, y - 1, O);
      } else if (!inside(x, y + 1) || !inside(x - 1, y) || !inside(x + 1, y)) {
        p.px(x, y, O);
      }
    }
  }
}

/** Edge of the roof over the right annex. */
export const annexTop = (x: number) =>
  x > 392
    ? Math.round(77 + 18 * ((x - 392) / 20) ** 1.1 - (x > 407 ? (x - 407) * 0.8 : 0))
    : Math.round(77 - (392 - x) * 0.05);

/** Stands exactly above the fireplace; slightly crooked, as it always was. */
function chimney(p: Picture, [rim, body]: Look['smoke']): void {
  const blocks = [
    [FIRE_X - 10, 40, 20, 26],
    [FIRE_X - 11, 29, 20, 11],
    [FIRE_X - 10, 19, 19, 10],
  ] as const;
  for (const [x, y, w, h] of blocks) {
    p.rect(x - 1, y, w + 2, h, O);
    p.rect(x, y, w, h, brick[1]);
    for (let j = 1; j < h; j += 4) {
      p.rect(x, y + j + 2, w, 1, brick[0]);
      for (let i = j % 8 === 1 ? 2 : 6; i < w - 1; i += 8) p.rect(x + i, y + j - 1, 1, 3, brick[0]);
    }
    p.rect(x, y, 2, h, brick[2]);
    p.rect(x + w - 3, y, 3, h, brick[0]);
  }
  box(p, FIRE_X - 13, 15, 25, 5, brick[2], 1);
  box(p, FIRE_X - 8, 9, 6, 5, brick[1], 1);
  box(p, FIRE_X + 1, 10, 6, 4, brick[1], 1);
  // smoke
  p.glowing(() => {
    const puffs = [
      [163, 5, 4],
      [173, 2, 5],
      [185, 4, 4],
      [196, 2, 3],
    ] as const;
    for (const [x, y, r] of puffs) {
      p.ellipse(x, y, r + 1, r, rim);
      p.ellipse(x - 1, y - 1, r - 1, r - 2, body);
    }
  });
}

/** Small house on the kitchen roof: own wall, own roof, round window in the middle of the wall. */
function dormer(p: Picture, cx: number, look: Look): void {
  p.rect(cx - 10, 72, 21, 17, O);
  p.rect(cx - 9, 72, 19, 16, wood[1]);
  for (const x of [cx - 9, cx + 8]) {
    p.rect(x, 72, 2, 16, wood[3]);
    p.px(x, 72, wood[4]);
  }
  p.rect(cx - 9, 87, 19, 1, wood[4]);
  const top = (x: number) => 59 + Math.round(Math.abs(x - cx) * 0.95);
  for (let y = 60; y < 74; y++) {
    for (let x = cx - 8; x <= cx + 8; x++) if (y > top(x) + 2) p.px(x, y, wood[1]);
  }
  shingles(
    p,
    (x, y) => Math.abs(x - cx) <= 14 && y >= top(x) && y < top(x) + 5,
    cx - 15,
    cx + 16,
    56,
    80,
  );
  p.ellipse(cx, 78, 6.5, 6.5, O);
  p.ellipse(cx, 78, 5.5, 5.5, wood[4]);
  p.ellipse(cx, 78, 4.4, 4.4, O);
  p.glowing(() => {
    const [pane, shine] = look.lanterns
      ? [0xffca6a, 0xffe6a0]
      : [skyAt(look, 90), mix(skyAt(look, 90), 0xffffff, 0.6)];
    p.ellipse(cx, 78, 4.2, 4.2, pane);
    p.ellipse(cx - 1, 77, 2, 2, shine);
    p.rect(cx, 74, 1, 9, wood[1]);
    p.rect(cx - 4, 78, 9, 1, wood[1]);
  });
}

export function drawBehind(p: Picture, look: Look = NIGHT_LOOK): void {
  chimney(p, look.smoke);
  shingles(p, (x, y) => x >= 28 && x < 146 && y >= wingTop(x) && y < 93, 27, 147, 58, 94);
  dormer(p, 84, look);
  shingles(p, (x, y) => x >= 330 && x < 412 && y >= annexTop(x) && y < 95, 329, 413, 66, 97);
  // dark block of the house, so no sky shows through any joint; the balcony stays open to the sky
  p.rect(37, 93, 319, 124, O);
  p.rect(356, 155, 91, 62, O);
  // the gable is a band as thick as the roof; below it is the attic
  for (let x = 124; x < 356; x++) {
    for (let y = atticTop(x); y < 94; y++) p.px(x, y, O);
  }
  shingles(
    p,
    (x, y) => x >= 112 && x < 368 && y >= gableTop(x) && y < gableTop(x) + ROOF_THICK,
    111,
    369,
    4,
    94,
  );
  p.rect(240, 1, 1, 7, brass[2]);
  p.glowing(() => {
    p.ellipse(240, 2, 2.5, 2.5, brass[3]);
    p.ellipse(242, 1, 2, 2, look.night ? 0x141a40 : skyAt(look, 1));
  });
}

/* ---------- timber ---------- */

function beam(p: Picture, { x, y, w, h }: { x: number; y: number; w: number; h: number }): void {
  p.rect(x, y - 1, w, h + 2, O);
  p.rect(x, y, w, h, wood[2]);
  p.rect(x, y, w, 1, wood[4]);
  p.rect(x, y + 1, w, 1, wood[3]);
  p.rect(x, y + h - 1, w, 1, wood[1]);
  for (let i = x + 6; i < x + w - 3; i += 24) {
    p.rect(i, y + 3, 2, 2, brass[1]);
    p.px(i, y + 3, brass[3]);
  }
}

function post(p: Picture, x: number, y: number, w: number, h: number): void {
  p.rect(x, y, w, h, O);
  p.rect(x + 1, y, w - 2, h, wood[2]);
  p.rect(x + 1, y, 1, h, wood[4]);
  p.rect(x + w - 2, y, 1, h, wood[1]);
}

/** Thick inner wall, cut open: two posts, plaster between, cross pieces, closed at the top by the roof. */
function thickWall(p: Picture, { x, w }: { x: number; w: number }, y0: number, y1: number): void {
  const postColours = [O, wood[4], wood[2], wood[1], O];
  for (let y = y0; y < y1; y++) {
    for (let i = 0; i < w; i++) {
      if (y < atticTop(x + i)) continue;
      const side = i < 5 ? i : i > w - 6 ? i - (w - 5) : -1;
      const plaster = (i + y * 2) % 7 === 0 ? 0x5a3a4c : 0x4a2e42;
      p.px(x + i, y, side < 0 ? plaster : pick(postColours, side));
    }
  }
  for (let y = y0 + 10; y < y1 - 6; y += 26) {
    if (y > atticTop(x) + 2) {
      p.rect(x + 4, y, w - 8, 4, O);
      p.rect(x + 4, y + 1, w - 8, 2, wood[3]);
    }
  }
}

/** Doorway through a thick wall: lintel, two thin jambs, and the same wall and floor boards running on behind. */
function doorway(p: Picture, { x0, x1, top, feet }: Doorway): void {
  const w = x1 - x0;
  p.rect(x0, top, w, feet - top, 0x4c2a48);
  for (let k = 0; k < 8; k++) p.rect(x0, top + k, w, 1, mix(0x241228, 0x4c2a48, k / 8));
  floorBoards(p, x0, x1, feet);
  const jambs = [
    [x0, 1],
    [x1 - 1, -1],
  ] as const;
  for (const [a, b] of jambs) {
    p.rect(a, top, 1, feet - top + 2, O);
    for (let k = 0; k < 5; k++) {
      p.rect(b > 0 ? a : a - 4 + k, top + k, 5 - k, 1, k === 4 ? wood[2] : wood[3]);
    }
  }
  box(p, x0 - 1, top - 5, w + 2, 4, wood[3], 1);
  p.rect(x0 + w / 2 - 1, top - 4, 2, 2, brass[2]);
}

/** The kitchen's side door to the bridge: an opening in the outer wall and a landing on a strut. */
function sideDoor(p: Picture, { x0, x1, top, feet }: Doorway): void {
  for (let y = top; y < feet; y++) {
    p.rect(x0, y, x1 - x0, 1, mix(0x3a1e38, 0x7a4a58, Math.min(1, Math.floor((y - top) / 5) / 6)));
  }
  p.rect(x0, feet, x1 - x0, 2, wood[4]);
  box(p, x0 - 2, top - 4, x1 - x0 + 3, 3, wood[4], 0);
  // slim frame, open to the bridge
  p.rect(x0 - 1, top, 1, feet - top, O);
  p.rect(x0, top, 1, feet - top, wood[3]);
  p.rect(25, feet, 13, 5, O);
  p.rect(26, feet + 1, 12, 3, wood[3]);
  p.rect(26, feet + 1, 12, 1, wood[4]);
  for (let k = 0; k < 3; k++) p.line(28 + k, feet + 4, 37, feet + 13 - k, k === 1 ? wood[3] : O);
}

function ivy(p: Picture, x: number, y: number, n: number, dy: number, dx = 0): void {
  for (let i = 0; i < n; i++) {
    const vineX = x + dx * i + Math.sin(i / 3) * 2.2;
    const vineY = y + dy * i;
    p.px(vineX, vineY, 0x1e4038);
    if (i % 2 === 0) {
      const s = i % 4 ? 2 : -2;
      p.ellipse(vineX + s, vineY, 2, 1.5, 0x142c2c);
      p.ellipse(vineX + s, vineY - 1, 1.5, 1, i % 6 ? 0x3c7050 : 0x6aa064);
    }
  }
}

/** Middle of the cat's ladder at the height y. */
export const catLadderAt = (y: number): number => {
  const { footX, footY, topX, topY } = CAT_LADDER;
  return Math.round(footX + ((topX - footX) * (footY - y)) / (footY - topY));
};

/** A narrow plank with rungs for the cat: it stands on the bridge and leans on the eave. */
function catLadder(p: Picture): void {
  const { footY, topY } = CAT_LADDER;
  for (let y = topY; y < footY; y++) {
    const x = catLadderAt(y);
    p.rect(x - 3, y, 7, 1, O);
    if (y > topY) {
      p.rect(x - 2, y, 5, 1, wood[3]);
      p.px(x - 2, y, wood[4]);
      p.px(x + 2, y, wood[2]);
    }
  }
  for (let y = topY + 4; y < footY - 2; y += 6) {
    const x = catLadderAt(y);
    p.rect(x - 7, y - 1, 15, 4, O);
    p.rect(x - 2, y - 1, 5, 4, wood[2]);
    p.rect(x - 6, y, 13, 1, wood[4]);
    p.rect(x - 6, y + 1, 13, 1, wood[3]);
  }
}

/** Opening in a floor: the beam is cut, with a trimmer on both sides. */
export function hatch(p: Picture, a: number, b: number, { y, h }: { y: number; h: number }): void {
  p.rect(a, y - 2, b - a, h + 3, 0x1a0c1c);
  for (const x of [a - 2, b]) {
    p.rect(x, y - 1, 2, h + 2, wood[4]);
    p.rect(x === b ? x + 2 : x - 1, y - 1, 1, h + 2, O);
  }
}

/** The openings the ladders and the stair lead through: between `top` and `bottom` the floor. */
export const HOLES = [
  ...(
    [
      [LADDERS.kitchen, FLOORS.kitchen],
      [LADDERS.balcony, FLOORS.balcony],
    ] as const
  ).map(([l, f]) => ({ left: l.x - 3, right: l.x + l.w + 3, top: f.y, bottom: f.y + f.h + 1 })),
  {
    left: STAIR.hatch[0],
    right: STAIR.hatch[1],
    top: FLOORS.attic.y,
    bottom: FLOORS.attic.y + FLOORS.attic.h + 1,
  },
];

/** Last step of the building: the only one that lies over the edges of the rooms. */
export function frameOfTheHouse(p: Picture): void {
  const [toHall, toComputer, side] = DOORS;
  post(p, WALLS.outerLeft.x, 93, 7, 118);
  post(p, WALLS.outerRight.x, 155, 7, 56);
  thickWall(p, WALLS.left, 78, 211);
  thickWall(p, WALLS.right, 78, 211);
  doorway(p, toHall);
  doorway(p, toComputer);
  sideDoor(p, side);
  beam(p, { x: 36, y: 93, w: 88, h: 4 });
  for (const f of [FLOORS.kitchen, FLOORS.attic, FLOORS.balcony, FLOORS.ground]) beam(p, f);
  const ladders = [
    [LADDERS.kitchen, FLOORS.kitchen],
    [LADDERS.balcony, FLOORS.balcony],
  ] as const;
  for (const [l, f] of ladders) {
    hatch(p, l.x - 3, l.x + l.w + 3, f);
    ladder(p, l);
  }
  hatch(p, ...STAIR.hatch, FLOORS.attic);
  drawStair(p);
  catLadder(p);
  ivy(p, 38, 160, 48, 1);
  ivy(p, 31, 93, 9, 0.1, 1.2);
  ivy(p, 60, 93, 30, 0.03, 1.4);
  ivy(p, 444, 160, 46, 1);
  ivy(p, 116, 90, 7, 0.3, -1);
  ivy(p, 364, 91, 12, 0.7, -0.4);
}

/** The passages get a little light of their own, so they read as open. */
export const lamps: readonly Lamp[] = [
  { room: 'music', name: 'passage', x: 131, y: 190, rx: 20, ry: 30, color: 0xffb070, power: 0.5 },
  {
    room: 'computer',
    name: 'passage',
    x: 349,
    y: 190,
    rx: 20,
    ry: 30,
    color: 0xffb070,
    power: 0.6,
  },
  {
    room: 'outside',
    name: 'dormer window',
    x: 84,
    y: 78,
    rx: 26,
    ry: 18,
    color: 0xffc070,
    power: 0.35,
    bloom: [13, 0.25],
    glow: 0xffb850,
  },
];
