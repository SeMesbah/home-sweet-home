import { ARMCHAIRS, KETTLE_STAND, SOFA, type Point } from './places';

export const FLOOR = { left: -7.2, right: 6.8, back: -6.1, front: 2 };

interface Circle extends Point {
  r: number;
}
interface Rect {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

const circle = (x: number, z: number, r: number): Circle => ({ x, z, r });

/** Everything that cannot be walked through, as seen from above. Floor cushions can. */
const CIRCLES: readonly Circle[] = [
  circle(ARMCHAIRS.green.x, ARMCHAIRS.green.z, 0.88),
  circle(ARMCHAIRS.blue.x, ARMCHAIRS.blue.z, 0.88),
  circle(-4.05, -0.6, 0.32),
  circle(-5.9, -2.4, 0.6),
  circle(-4.9, 0.5, 0.4),
  circle(-5.5, -0.1, 0.4),
  circle(5.2, 0.9, 0.4),
  circle(-3.3, -5.4, 0.42),
  circle(KETTLE_STAND.x, KETTLE_STAND.z, 0.36),
  ...[-7.6, 7.6].flatMap((x) => [circle(x, -2.75, 0.5), circle(x, 0.95, 0.5)]),
];

const RECTS: readonly Rect[] = [
  { x0: -SOFA.halfWidth, x1: SOFA.halfWidth, z0: -0.95, z1: -0.22 }, // sofa
  { x0: -0.68, x1: 0.68, z0: -0.1, z1: 0.8 }, // tea table
  { x0: -1.95, x1: 1.95, z0: -7, z1: -5.45 }, // fireplace and hearth
  { x0: -5, x1: -4, z0: -6.2, z1: -5.15 }, // ladder
];

/** The staircase is a quarter ring around this point. */
const STAIRS = { x: 7.7, z: -0.6, inner: 2.2, outer: 4.05 };

/** Whether a body of this size would touch furniture or leave the floor. */
export function blocked(x: number, z: number, body: number): boolean {
  if (x < FLOOR.left || x > FLOOR.right || z < FLOOR.back || z > FLOOR.front) return true;
  if (CIRCLES.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + body)) return true;
  if (RECTS.some((r) => x > r.x0 - body && x < r.x1 + body && z > r.z0 - body && z < r.z1 + body))
    return true;
  const from = Math.hypot(x - STAIRS.x, z - STAIRS.z);
  return (
    x < STAIRS.x + body &&
    z < STAIRS.z + body &&
    from > STAIRS.inner - body &&
    from < STAIRS.outer + body
  );
}

const CELL = 0.2;
const COLUMNS = Math.round((FLOOR.right - FLOOR.left) / CELL) + 1;
const ROWS = Math.round((FLOOR.front - FLOOR.back) / CELL) + 1;
const NEIGHBOURS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const;

/** Someone else standing in the way. */
export type Avoid = Circle;

const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const at = (cell: number): Point => ({
  x: FLOOR.left + (cell % COLUMNS) * CELL,
  z: FLOOR.back + Math.floor(cell / COLUMNS) * CELL,
});

/** Which cells the furniture covers. It never moves, so this is worked out once for each size. */
const covered = new Map<number, Uint8Array>();
function furniture(body: number): Uint8Array {
  let cells = covered.get(body);
  if (!cells) {
    cells = Uint8Array.from({ length: COLUMNS * ROWS }, (_, cell) =>
      Number(blocked(at(cell).x, at(cell).z, body)),
    );
    covered.set(body, cells);
  }
  return cells;
}

/** A list that always hands out its cheapest entry first. */
function queue() {
  const items: { cell: number; guess: number }[] = [];
  const price = (i: number) => items[i]?.guess ?? Infinity;
  const swap = (i: number, j: number) =>
    ([items[i], items[j]] = [
      items[j] as (typeof items)[number],
      items[i] as (typeof items)[number],
    ]);
  return {
    add(cell: number, guess: number) {
      items.push({ cell, guess });
      for (let i = items.length - 1; i && price(i) < price((i - 1) >> 1); i = (i - 1) >> 1)
        swap(i, (i - 1) >> 1);
    },
    take(): number | undefined {
      const first = items[0];
      const last = items.pop();
      if (!first || !last || !items.length) return first?.cell;
      items[0] = last;
      for (let i = 0; ;) {
        let low = i;
        for (const child of [i * 2 + 1, i * 2 + 2]) if (price(child) < price(low)) low = child;
        if (low === i) return first.cell;
        swap(i, low);
        i = low;
      }
    },
  };
}

/**
 * The shortest free way from one point to another, without the starting point.
 * Returns undefined when someone or something closes every way.
 */
export function findRoute(
  from: Point,
  to: Point,
  body: number,
  others: readonly Avoid[] = [],
): Point[] | undefined {
  // Someone already too close may be walked away from, but not towards.
  const keep = others.map((o) => ({ ...o, r: Math.min(o.r, gap(from, o)) }));
  const nobody = (x: number, z: number) => keep.every((o) => Math.hypot(x - o.x, z - o.z) >= o.r);
  const clear = (a: Point, b: Point) => {
    const steps = Math.ceil(gap(a, b) / 0.08);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const x = a.x + (b.x - a.x) * t;
      const z = a.z + (b.z - a.z) * t;
      if (blocked(x, z, body) || !nobody(x, z)) return false;
    }
    return true;
  };
  if (clear(from, to)) return [to];

  const walls = furniture(body);
  const cost = new Float64Array(COLUMNS * ROWS).fill(Infinity);
  const came = new Int32Array(COLUMNS * ROWS).fill(-1);
  const done = new Uint8Array(COLUMNS * ROWS);
  const open = queue();
  const startColumn = Math.round((from.x - FLOOR.left) / CELL);
  const startRow = Math.round((from.z - FLOOR.back) / CELL);
  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      const cell = (startRow + dr) * COLUMNS + startColumn + dc;
      const p = at(cell);
      if (walls[cell] !== 0 || !clear(from, p)) continue;
      cost[cell] = gap(from, p);
      open.add(cell, gap(from, p) + gap(p, to));
    }
  }
  for (let cell = open.take(); cell !== undefined; cell = open.take()) {
    if (done[cell]) continue;
    done[cell] = 1;
    const here = at(cell);
    if (gap(here, to) < CELL * 2 && clear(here, to)) {
      const points = [to];
      for (let c = cell; c >= 0; c = came[c] as number) points.push(at(c));
      return straighten(from, points.reverse(), clear);
    }
    for (const [dc, dr] of NEIGHBOURS) {
      const column = (cell % COLUMNS) + dc;
      const row = Math.floor(cell / COLUMNS) + dr;
      if (column < 0 || column >= COLUMNS || row < 0 || row >= ROWS) continue;
      const next = row * COLUMNS + column;
      const p = at(next);
      const price = (cost[cell] as number) + gap(here, p);
      if (price >= (cost[next] as number) || walls[next] || !nobody(p.x, p.z)) continue;
      cost[next] = price;
      came[next] = cell;
      open.add(next, price + gap(p, to));
    }
  }
  return undefined;
}

/** Drops the grid's zigzags: keeps only the corners that are needed. */
function straighten(from: Point, points: Point[], clear: (a: Point, b: Point) => boolean): Point[] {
  const out: Point[] = [];
  let here = from;
  let i = 0;
  while (i < points.length) {
    let far = points.length - 1;
    while (far > i && !clear(here, points[far] as Point)) far--;
    here = points[far] as Point;
    out.push(here);
    i = far + 1;
  }
  return out;
}
