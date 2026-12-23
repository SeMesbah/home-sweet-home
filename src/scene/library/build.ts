import { CUSHION, KETTLE_STAND, SOFA } from '../life/places';
import type { Blocks } from './blocks';

/** The hall, in metres. x goes right, y goes up, z comes towards the viewer. */
export const HALL = { side: 8.5, back: -7, front: 5, height: 10.8, gallery: 4.6 };

const WALNUT = '#5b3420';
const WALNUT_DARK = '#38200f';
const WALNUT_LIGHT = '#7d4c2c';
const CREAM = '#e8d6b0';
const CREAM_SHADE = '#cdb588';
const GOLD = '#e0a83e';
const GOLD_DARK = '#a8752a';
const PLASTER = '#54607c';
const ROSE = '#a03a48';
const ROSE_DARK = '#7a2737';
const COVERS = [
  '#a8433a',
  '#3f7a63',
  '#3d6a9a',
  '#d09a3f',
  '#7d4f8c',
  '#e2cfa2',
  '#28506b',
  '#8a3350',
  '#5f8a4a',
  '#c46a35',
];

type Random = () => number;
const pick = <T>(random: Random, list: readonly T[]): T =>
  list[Math.floor(random() * list.length)] as T;

/** A bookcase that faces the viewer, with its foot at the origin. */
function bookcase(b: Blocks, random: Random, width: number, height: number, rows: number) {
  const depth = 0.7;
  const left = -width / 2;
  b.box(WALNUT_DARK, 0, 0, -depth / 2 + 0.05, width, height, 0.1);
  for (const x of [left + 0.09, -left - 0.09]) b.box(WALNUT, x, 0, 0, 0.18, height, depth);
  const base = 0.35;
  const top = 0.35;
  b.box(WALNUT, 0, 0, 0.04, width, base, depth);
  b.box(WALNUT_LIGHT, 0, height - top, 0.05, width + 0.1, top, depth + 0.1);
  b.box(GOLD, 0, height - top - 0.08, 0.36, width, 0.09, 0.12);
  const step = (height - base - top) / rows;
  for (let row = 0; row < rows; row++) {
    const y = base + row * step;
    if (row) b.box(WALNUT_LIGHT, 0, y - 0.05, 0, width - 0.3, 0.1, depth);
    let x = left + 0.24;
    const end = -left - 0.24;
    while (x < end - 0.12) {
      const chance = random();
      if (chance < 0.06) {
        x += 0.3;
        continue;
      }
      if (chance < 0.11 && x < end - 0.7) {
        for (let n = 0; n < 3; n++)
          b.box(pick(random, COVERS), x + 0.32, y + 0.05 + n * 0.13, 0.05, 0.56, 0.12, 0.46);
        x += 0.7;
        continue;
      }
      const w = Math.min(0.15 + random() * 0.17, end - x);
      const h = step * (0.58 + random() * 0.28);
      const cover = pick(random, COVERS);
      b.box(cover, x + w / 2, y + 0.05, 0.02 + random() * 0.08, w - 0.02, h, 0.5);
      if (random() < 0.3) b.box(GOLD, x + w / 2, y + 0.05 + h * 0.68, 0.06, w - 0.02, 0.07, 0.5);
      x += w;
    }
  }
}

function column(b: Blocks, x: number, z: number, height: number) {
  b.box(CREAM_SHADE, x, 0, z, 0.8, 0.35, 0.8);
  b.box(GOLD, x, 0.35, z, 0.68, 0.12, 0.68);
  b.box(CREAM, x, 0.47, z, 0.5, height - 1.15, 0.5);
  b.box(CREAM, x, 0.47, z, 0.38, height - 1.15, 0.62);
  b.box(GOLD, x, height - 0.68, z, 0.7, 0.18, 0.7);
  b.box(GOLD_DARK, x, height - 0.5, z, 0.84, 0.16, 0.84);
  b.box(CREAM, x, height - 0.34, z, 0.96, 0.34, 0.96);
}

/** A straight railing along x, centred on the origin. */
function railing(b: Blocks, length: number) {
  b.box(GOLD_DARK, 0, 0, 0, length, 0.1, 0.16);
  const count = Math.round(length / 0.42);
  for (let i = 0; i <= count; i++)
    b.box(GOLD, -length / 2 + (i * length) / count, 0.1, 0, 0.1, 0.78, 0.1);
  b.box(CREAM, 0, 0.88, 0, length + 0.1, 0.13, 0.22);
}

/** Wall blocks around a pointed-top opening, built in steps so the arch stays chunky. */
export function archTop(halfWidth: number, straightTop: number, x: number): number {
  return straightTop + Math.sqrt(Math.max(0, halfWidth ** 2 - x ** 2));
}

export interface WindowShape {
  x: number;
  halfWidth: number;
  sill: number;
  straightTop: number;
}

export const WINDOWS: readonly WindowShape[] = [
  { x: 0, halfWidth: 1.8, sill: 4.5, straightTop: 7.7 },
  { x: -3.35, halfWidth: 0.7, sill: 5.6, straightTop: 8.3 },
  { x: 3.35, halfWidth: 0.7, sill: 5.6, straightTop: 8.3 },
];

function backWall(b: Blocks) {
  const { side, back, height } = HALL;
  const step = 0.2;
  for (let x = -side + step / 2; x < side; x += step) {
    const opening = WINDOWS.find((w) => Math.abs(x - w.x) < w.halfWidth);
    if (!opening) {
      b.box(PLASTER, x, 0, back - 0.25, step, height, 0.5);
      continue;
    }
    const top = archTop(opening.halfWidth, opening.straightTop, x - opening.x);
    b.box(PLASTER, x, 0, back - 0.25, step, opening.sill, 0.5);
    b.box(PLASTER, x, top, back - 0.25, step, height - top, 0.5);
    b.box(GOLD, x, top - 0.02, back + 0.02, step, 0.24, 0.16);
  }
  for (const w of WINDOWS) {
    const tall = w.straightTop - w.sill;
    b.box(CREAM, w.x, w.sill - 0.2, back + 0.12, w.halfWidth * 2 + 0.6, 0.22, 0.5);
    for (const s of [-1, 1])
      b.box(GOLD, w.x + s * (w.halfWidth + 0.08), w.sill, back + 0.02, 0.18, tall, 0.16);
    const panes = w.halfWidth > 1 ? [-0.9, 0, 0.9] : [0];
    for (const p of panes)
      b.box(
        GOLD_DARK,
        w.x + p,
        w.sill,
        back - 0.2,
        0.1,
        archTop(w.halfWidth, w.straightTop, p) - w.sill,
        0.1,
      );
    for (let y = w.sill + 1; y < w.straightTop + 0.3; y += 1.05)
      b.box(GOLD_DARK, w.x, y, back - 0.2, w.halfWidth * 2, 0.1, 0.1);
  }
  // Heavy curtains, gathered towards the middle of their height.
  for (const s of [-1, 1]) {
    for (let fold = 0; fold < 3; fold++) {
      const x = s * (1.98 + fold * 0.17);
      b.box(fold % 2 ? ROSE_DARK : ROSE, x, 4.5, back + 0.28, 0.18, 4.5 - fold * 0.35, 0.3);
    }
    b.box(GOLD, s * 2.14, 6, back + 0.34, 0.6, 0.16, 0.36);
  }
}

function fireplace(b: Blocks) {
  const z = HALL.back + 0.45;
  for (const s of [-1, 1]) {
    b.box(CREAM, s * 1.45, 0, z, 0.8, 2.9, 0.9);
    b.box(GOLD, s * 1.45, 2.5, z + 0.05, 0.86, 0.14, 0.92);
    b.box(CREAM_SHADE, s * 1.45, 0, z + 0.06, 0.92, 0.35, 0.94);
  }
  b.box(CREAM, 0, 2.15, z, 2.2, 0.75, 0.9);
  b.box(GOLD, 0, 2.38, z + 0.44, 0.5, 0.36, 0.1);
  b.box(CREAM, 0, 2.9, z + 0.1, 4.2, 0.26, 1.2);
  b.box(CREAM_SHADE, 0, 3.16, z - 0.1, 3.3, 1.1, 0.6);
  b.box('#17100c', 0, 0, HALL.back + 0.1, 2.2, 2.2, 0.1);
  b.box('#4b423c', 0, 0, z + 0.6, 3.4, 0.12, 1.1);
  b.box(WALNUT_DARK, 0, 0.14, z - 0.05, 1.5, 0.2, 0.3).box(
    WALNUT,
    0.1,
    0.3,
    z - 0.1,
    1.1,
    0.18,
    0.26,
  );
  for (const s of [-1, 1]) {
    b.box(GOLD_DARK, s * 1.5, 3.16, z + 0.35, 0.22, 0.1, 0.22);
    b.box(CREAM, s * 1.5, 3.26, z + 0.35, 0.12, 0.4, 0.12);
  }
  b.box(GOLD, 0, 3.16, z + 0.35, 0.6, 0.66, 0.22).box(CREAM, 0, 3.32, z + 0.47, 0.36, 0.36, 0.04);
}

/** The curved staircase on the right, rising to the gallery. */
function staircase(b: Blocks) {
  const centre = { x: 7.7, z: -0.6 };
  const steps = 16;
  const rise = HALL.gallery / steps;
  const point = (i: number, radius: number) => {
    const angle = Math.PI + ((i + 0.5) / steps) * (Math.PI / 2);
    return {
      x: centre.x + Math.cos(angle) * radius,
      z: centre.z + Math.sin(angle) * radius,
      turn: -angle,
    };
  };
  for (let i = 0; i < steps; i++) {
    const middle = point(i, 3.1);
    const y = i * rise;
    b.box(
      CREAM_SHADE,
      middle.x,
      Math.max(0, y - 0.45),
      middle.z,
      1.7,
      rise + Math.min(0.45, y),
      0.46,
      middle.turn,
    );
    b.box(ROSE, middle.x, y + rise, middle.z, 1.15, 0.05, 0.44, middle.turn);
    for (const radius of [2.32, 3.88]) {
      const edge = point(i, radius);
      const length = radius * (Math.PI / 2 / steps) + 0.06;
      b.box(
        CREAM,
        edge.x,
        Math.max(0, y - 0.45),
        edge.z,
        0.12,
        rise + Math.min(0.5, y + 0.05),
        length + 0.04,
        edge.turn,
      );
      if (i % 2) b.box(GOLD, edge.x, y + rise, edge.z, 0.09, 0.85, 0.09, edge.turn);
      b.box(GOLD, edge.x, y + rise + 0.8, edge.z, 0.16, rise + 0.02, length + 0.04, edge.turn);
    }
  }
  for (const radius of [2.32, 3.88]) {
    const foot = point(-0.9, radius);
    b.box(CREAM, foot.x, 0, foot.z, 0.34, 1.25, 0.34).box(
      GOLD,
      foot.x,
      1.25,
      foot.z,
      0.42,
      0.3,
      0.42,
    );
  }
}

function ladder(b: Blocks, x: number, z: number, height: number) {
  const lean = -0.2;
  const run = Math.sin(-lean) * height;
  for (const s of [-1, 1])
    b.box('#d9a866', x + s * 0.38, 0, z - run / 2, 0.13, height, 0.12, 0, lean);
  for (let y = 0.4; y < height - 0.2; y += 0.42)
    b.box('#e9c58c', x, y, z - (y / height) * run, 0.72, 0.1, 0.12);
  for (const s of [-1, 1]) b.box(WALNUT_DARK, x + s * 0.38, 0, z + 0.02, 0.2, 0.2, 0.2);
}

/** A wing chair facing the viewer. */
function armchair(b: Blocks, color: string, shade: string) {
  for (const x of [-0.6, 0.6])
    for (const z of [-0.5, 0.5]) b.box(WALNUT_DARK, x, 0, z, 0.14, 0.24, 0.14);
  b.box(shade, 0, 0.24, 0, 1.5, 0.34, 1.3);
  b.box(color, 0, 0.58, 0.1, 1.06, 0.2, 1.08);
  b.box(color, 0, 0.5, -0.58, 1.5, 1.5, 0.28);
  b.box(shade, 0, 0.8, -0.43, 0.96, 1, 0.06);
  for (const s of [-1, 1]) {
    b.box(color, s * 0.68, 0.5, 0.04, 0.28, 0.56, 1.2);
    b.box(color, s * 0.68, 1.06, -0.4, 0.2, 0.8, 0.44);
    b.box(GOLD, s * 0.68, 1.02, 0.62, 0.3, 0.08, 0.06);
  }
  b.box(GOLD, 0, 1.98, -0.58, 1.1, 0.08, 0.3);
}

/** A low love seat by the tea table: the fire stays visible over the heads of two people on it. */
function sofa(b: Blocks) {
  const { x, z, halfWidth, seat } = SOFA;
  const plum = '#6b4282';
  const dark = '#4c2d60';
  for (const s of [-1, 1])
    for (const d of [-0.3, 0.3])
      b.box(WALNUT_DARK, x + s * (halfWidth - 0.1), 0, z + d, 0.12, 0.14, 0.12);
  b.box(dark, x, 0.12, z, halfWidth * 2, seat - 0.24, 0.72);
  b.box(plum, x, seat - 0.12, z + 0.03, halfWidth * 2 - 0.1, 0.12, 0.68);
  b.box(plum, x, 0.2, z - 0.34, halfWidth * 2, 0.78, 0.18);
  b.box(GOLD, x, 0.98, z - 0.34, halfWidth * 2 - 0.2, 0.07, 0.2);
  for (const s of [-1, 1]) {
    b.box(plum, x + s * (halfWidth - 0.04), 0.12, z, 0.2, seat + 0.14, 0.76);
    b.box(GOLD, x + s * (halfWidth - 0.04), seat + 0.26, z + 0.34, 0.22, 0.06, 0.08);
  }
}

/** Floor cushions by the tea table, a sheet of paper, and the coffee corner by the fire. */
function smallThings(b: Blocks) {
  b.box('#2f6f78', CUSHION.x, 0.1, CUSHION.z, 0.56, 0.14, 0.56);
  b.box('#a8762f', 1.2, 0.1, CUSHION.z, 0.56, 0.14, 0.56);
  b.box('#fbf3dc', -0.45, 0.625, 0.55, 0.36, 0.015, 0.28, 0.2);
  const { x, z, height } = KETTLE_STAND;
  b.box(WALNUT_LIGHT, x, height - 0.08, z, 0.84, 0.08, 0.5);
  b.box('#aab4c4', x - 0.26, height, z - 0.08, 0.16, 0.26, 0.16);
  b.box(CREAM, x - 0.3, height, z + 0.14, 0.11, 0.11, 0.11);
  for (const dx of [-0.36, 0.36])
    for (const dz of [-0.17, 0.17])
      b.box(WALNUT_DARK, x + dx, 0, z + dz, 0.07, height - 0.08, 0.07);
}

export const LAMP = { x: -4.05, y: 2.35, z: -0.6 };

function furniture(b: Blocks, random: Random) {
  b.box(ROSE_DARK, 0, 0.02, -0.4, 7.4, 0.04, 4.6);
  b.box(GOLD, 0, 0.04, -0.4, 6.9, 0.04, 4.1);
  b.box(ROSE, 0, 0.06, -0.4, 6.6, 0.04, 3.8);
  b.box('#38507a', 0, 0.08, -0.4, 3, 0.04, 1.9);
  b.box(GOLD, 0, 0.1, -0.4, 2.3, 0.04, 1.3).box(ROSE, 0, 0.12, -0.4, 2, 0.04, 1);

  b.at(-2.55, 0, -0.3, 0.55, () => armchair(b, '#3f7a63', '#2f5d4b'));
  b.at(2.35, 0, -0.5, -0.5, () => armchair(b, '#3d5f96', '#2d4773'));

  b.box(GOLD_DARK, LAMP.x, 0, LAMP.z, 0.6, 0.1, 0.6).box(GOLD, LAMP.x, 0.1, LAMP.z, 0.1, 1.9, 0.1);

  b.box(WALNUT_DARK, 0, 0, 0.35, 0.3, 0.5, 0.3).box(WALNUT, 0, 0.5, 0.35, 1.3, 0.12, 0.9);
  b.box(CREAM, 0.42, 0.62, 0.3, 0.26, 0.17, 0.24).box(CREAM, 0.16, 0.62, 0.62, 0.14, 0.1, 0.14);
  for (let i = 0; i < 2; i++)
    b.box(pick(random, COVERS), -0.46, 0.62 + i * 0.07, 0.3, 0.42, 0.09, 0.32, i * 0.25);

  const pile = (x: number, z: number, count: number) => {
    for (let i = 0; i < count; i++)
      b.box(pick(random, COVERS), x, i * 0.14, z, 0.66, 0.13, 0.48, random() * 0.8 - 0.4);
  };
  pile(-4.9, 0.5, 5);
  pile(-5.5, -0.1, 3);
  pile(5.2, 0.9, 4);
  pile(-3.3, -5.4, 6);

  // Globe on a stand.
  b.box(WALNUT_DARK, -5.9, 0, -2.4, 0.8, 0.14, 0.8).box(WALNUT, -5.9, 0.14, -2.4, 0.16, 0.86, 0.16);
  const radius = 0.62;
  for (let i = 0; i < 9; i++) {
    const from = -radius + (i * radius * 2) / 9;
    const wide = Math.sqrt(radius ** 2 - (from + radius / 9) ** 2);
    for (const turn of [0, Math.PI / 4]) {
      b.box(
        i === 4 ? GOLD : '#3f78a8',
        -5.9,
        1.6 + from,
        -2.4,
        wide * 1.75,
        (radius * 2) / 9,
        wide * 1.75,
        turn,
      );
    }
    if (i > 1 && i < 8 && i !== 4)
      b.box(
        '#79a55c',
        -5.9 + (i % 3) * 0.16 - 0.1,
        1.6 + from,
        -2.4 + wide * 0.86,
        0.36,
        (radius * 2) / 9,
        0.12,
      );
  }
  b.box(GOLD_DARK, -5.9, 2.2, -2.4, 0.12, 0.16, 0.12);
}

export const CHANDELIERS = [
  { x: -4.6, y: 7.5, z: -3 },
  { x: 4.6, y: 7.5, z: -3 },
] as const;

/** Eight candles on the wide ring, four on the small one above it. */
export function candlesOf(c: { x: number; y: number; z: number }) {
  return [
    { count: 8, radius: 1.05, y: c.y + 0.16 },
    { count: 4, radius: 0.5, y: c.y + 1.01 },
  ].flatMap(({ count, radius, y }) =>
    Array.from({ length: count }, (_, i) => {
      const angle = ((i + 0.5) / count) * Math.PI * 2;
      return { x: c.x + Math.cos(angle) * radius, y, z: c.z + Math.sin(angle) * radius };
    }),
  );
}

export function buildHall(b: Blocks, random: Random): void {
  const { side, back, front, height, gallery } = HALL;

  for (let x = -side; x < side; x++) {
    for (let z = back; z < front; z++) {
      const light = (Math.floor(x) + z) % 2 === 0;
      b.box(light ? '#c08a52' : '#93602f', x + 0.5, -0.2, z + 0.5, 1, 0.2, 1);
    }
  }
  backWall(b);
  for (const s of [-1, 1])
    b.box(PLASTER, s * (side + 0.25), 0, (back + front) / 2, 0.5, height, front - back);
  b.box('#3b2a3f', 0, height, (back + front) / 2, side * 2, 0.2, front - back);
  for (let z = back + 0.4; z < front; z += 2.4)
    b.box(GOLD_DARK, 0, height - 0.3, z, side * 2, 0.3, 0.35);
  b.box(CREAM, 0, height - 0.45, back + 0.15, side * 2, 0.45, 0.4).box(
    GOLD,
    0,
    height - 0.6,
    back + 0.1,
    side * 2,
    0.15,
    0.3,
  );

  // Bookcases on two floors: beside the fireplace, then along both sides.
  const upper = height - gallery - 1;
  for (const s of [-1, 1]) {
    const middle = s * 5.35;
    b.at(middle, 0, back + 0.4, 0, () => bookcase(b, random, 5, gallery - 0.35, 5));
    b.at(s * 6.35, gallery, back + 0.4, 0, () => bookcase(b, random, 4, upper, 6));
    for (const z of [-4.6, -0.9, 2.8]) {
      b.at(s * (side - 0.4), 0, z, (-s * Math.PI) / 2, () =>
        bookcase(b, random, 3.4, gallery - 0.35, 5),
      );
      b.at(s * (side - 0.4), gallery, z, (-s * Math.PI) / 2, () =>
        bookcase(b, random, 3.4, upper, 6),
      );
    }
    for (const z of [-2.75, 0.95]) b.at(s * (side - 0.9), 0, z, 0, () => column(b, 0, 0, height));
    column(b, s * 2.62, back + 0.5, height);

    // Gallery floor and railing.
    b.box(WALNUT, s * 5.6, gallery - 0.3, back + 0.85, 5.8, 0.3, 1.7);
    b.box(GOLD, s * 5.6, gallery - 0.34, back + 1.72, 5.8, 0.16, 0.08);
    b.box(WALNUT, s * (side - 0.85), gallery - 0.3, -1, 1.7, 0.3, 9);
    b.box(GOLD, s * (side - 1.72), gallery - 0.34, -1, 0.08, 0.16, 9);
    b.at(s * 4.95, gallery, back + 1.62, 0, () => railing(b, 3.9));
    if (s < 0) b.at(s * (side - 1.62), gallery, -0.7, Math.PI / 2, () => railing(b, 9));
    else b.at(side - 1.62, gallery, -5.1, Math.PI / 2, () => railing(b, 0.8));
  }
  b.box(GOLD, -5.35, 3.72, back + 0.95, 5, 0.09, 0.09);

  fireplace(b);
  staircase(b);
  ladder(b, -4.5, back + 1.75, 4);
  furniture(b, random);
  sofa(b);
  smallThings(b);

  for (const c of CHANDELIERS) {
    b.box(GOLD_DARK, c.x, c.y + 0.2, c.z, 0.08, height - c.y, 0.08);
    for (const ring of [
      { radius: 1.05, y: c.y, sides: 16 },
      { radius: 0.5, y: c.y + 0.85, sides: 8 },
    ]) {
      for (let i = 0; i < ring.sides; i++) {
        const angle = ((i + 0.5) / ring.sides) * Math.PI * 2;
        const long = (ring.radius * Math.PI * 2) / ring.sides + 0.05;
        b.box(
          GOLD,
          c.x + Math.cos(angle) * ring.radius,
          ring.y,
          c.z + Math.sin(angle) * ring.radius,
          0.12,
          0.16,
          long,
          -angle,
        );
      }
    }
    for (const candle of candlesOf(c)) b.box(CREAM, candle.x, candle.y, candle.z, 0.12, 0.2, 0.12);
    b.box(GOLD_DARK, c.x, c.y - 0.3, c.z, 0.16, 1.4, 0.16).box(
      GOLD,
      c.x,
      c.y - 0.4,
      c.z,
      0.28,
      0.2,
      0.28,
    );
    b.box(GOLD_DARK, c.x, c.y, c.z, 2.1, 0.07, 0.07).box(GOLD_DARK, c.x, c.y, c.z, 0.07, 0.07, 2.1);
  }
}
