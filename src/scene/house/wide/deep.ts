/** Very deep down, only phones and tall windows get here: a stream falls into a small cave with a lake and crystals. */

import type { Lamp } from '../../pixels/light';
import type { Colour, Frame, Picture } from '../../pixels/picture';
import { pick } from '../base';
import { drawFall, drawStream, LEVEL, WATER } from './stream';
import { inFrame, nearWater, tileRandom, tiles } from './tools';

const CAVE = { x0: 106, x1: 374, mid: 240 };
type Crystal = readonly [Colour, Colour, Colour, Colour];
const PURPLE: Crystal = [0x322a70, 0x5a4cae, 0x8c7cdc, 0xd4caff];
const TEAL: Crystal = [0x1a4458, 0x2c7484, 0x54b0ac, 0xc4f4e4];

const caveTop = (x: number) => {
  const u = (x - CAVE.mid) / 134;
  return Math.round(
    690 - 62 * Math.max(0, 1 - u * u) ** 0.6 + Math.sin(x / 9) * 2.4 + Math.sin(x / 4.3) * 1.3,
  );
};

const caveFloor = (x: number) => {
  const k = Math.max(0, Math.min(1, (1 - Math.abs(x - 244) / 82) * 2.4));
  const u = Math.abs(x - CAVE.mid) / 134;
  return Math.round(
    706 - (14 * Math.max(0, u - 0.7)) / 0.3 + 22 * k * k * (3 - 2 * k) + Math.sin(x / 7) * 1.2,
  );
};

function crystal(
  p: Picture,
  x: number,
  base: number,
  h: number,
  w: number,
  lean: number,
  c: Crystal,
): void {
  /** Left edge, middle and right edge of the row j above the base. */
  const row = (j: number) => {
    const tip = Math.max(0, j - (h - w));
    const half = Math.max(0, (w - tip) / 2);
    const at = x + lean * j;
    return [Math.round(at - half), Math.round(at), Math.round(at + half)] as const;
  };
  for (let j = 0; j < h; j++) {
    const [l, , r] = row(j);
    p.rect(l - 1, base - j, r - l + 3, 1, 0x0a0718);
  }
  for (let j = 0; j < h; j++) {
    const [l, m, r] = row(j);
    p.rect(l, base - j, r - l + 1, 1, c[1]);
    p.rect(m, base - j, r - m + 1, 1, c[0]);
    p.px(l, base - j, c[2]);
    if (j === h - w || j === h - 1) p.px(l, base - j, c[3]);
  }
}

/** Four crystals that grow from one place: [dx, height, width, lean]. */
const CLUSTER = [
  [-5, 9, 3, -0.45],
  [6, 11, 3, 0.4],
  [-1, 17, 5, -0.08],
  [3, 8, 3, 0.15],
] as const;

function cluster(p: Picture, x: number, base: number, c: Crystal, size: number): void {
  p.glowing(() => {
    for (const [dx, h, w, lean] of CLUSTER) {
      const height = Math.round(h * size);
      crystal(p, x + dx * size, base, height, Math.max(2, Math.round(w * size)), lean, c);
    }
  });
}

/** Stalactites: [x, height, width]. */
const HANGING = [
  [136, 9, 3],
  [158, 14, 4],
  [196, 8, 3],
  [214, 17, 5],
  [251, 10, 3],
  [284, 20, 5],
  [296, 9, 3],
  [327, 12, 4],
  [348, 7, 3],
] as const;

function cave(p: Picture): void {
  for (let x = CAVE.x0; x <= CAVE.x1; x++) {
    const top = caveTop(x);
    const floor = caveFloor(x);
    if (floor - top < 3) continue;
    p.rect(x, top - 2, 1, floor - top + 4, 0x070410);
    p.rect(x, top, 1, floor - top, 0x0f0c26);
    p.px(x, top - 2, 0x33284c);
    p.px(x, floor, 0x4a3a62);
    p.px(x, floor + 1, 0x33284c);
  }
  // rocks in the back wall
  const R = tileRandom(3, 3, 41);
  for (let i = 0; i < 34; i++) {
    const x = 130 + R() * 220;
    const y = caveTop(x) + 5 + R() * 44;
    const w = 5 + R() * 9;
    if (y >= caveFloor(x) - 9) continue;
    p.ellipse(x, y, w / 2, 2, 0x16122f);
    p.rect(x - w / 4, y - 2, w / 2, 1, 0x1e183a);
  }
  for (const [x, h, w] of HANGING) {
    for (let j = -2; j < h; j++) {
      const half = (w / 2) * (1 - Math.max(0, j) / h);
      const y = caveTop(x) + j;
      p.rect(x - half - 1, y, half * 2 + 3, 1, 0x070410);
      p.rect(x - half, y, half * 2 + 1, 1, 0x2a2044);
      p.px(x - half, y, 0x46385e);
    }
  }
}

function lake(p: Picture): void {
  p.glowing(() => {
    for (let x = CAVE.x0; x <= CAVE.x1; x++) {
      for (let y = LEVEL; y < caveFloor(x); y++) {
        p.px(x, y, y === LEVEL ? WATER[2] : y < LEVEL + 4 ? WATER[1] : WATER[0]);
      }
    }
    const R = tileRandom(5, 5, 42);
    for (let i = 0; i < 26; i++) {
      const x = 180 + Math.floor(R() * 124);
      const y = LEVEL + 2 + Math.floor(R() * 9);
      const w = 3 + Math.floor(R() * 8);
      if (y < caveFloor(x) - 1 && y < caveFloor(x + w) - 1) {
        p.rect(x, y, w, 1, R() < 0.4 ? WATER[2] : 0x264c7c);
      }
    }
    // the crystals shine back from the water
    const reflections = [
      [190, TEAL],
      [298, PURPLE],
    ] as const;
    for (const [x, c] of reflections) {
      for (let j = 1; j < 9; j++) {
        if (j % 3) p.rect(x - 2 + (j % 2), LEVEL + j, 4 - (j >> 2), 1, c[1]);
      }
    }
  });
  // somebody's paper boat has come all the way down here
  p.sprite(
    ['....w....', '...wWs...', 'w..wWs..s', 'WwwwwssSS', '.WWWwsss.'],
    { w: 0xc8c0cc, W: 0xe8e0dc, s: 0x8a8098, S: 0xa89cac },
    236,
    LEVEL - 4,
  );
}

/** [x, size, colours] */
const CRYSTALS = [
  [126, 0.9, PURPLE],
  [150, 0.7, TEAL],
  [334, 1.25, PURPLE],
  [352, 0.7, TEAL],
  [318, 0.6, TEAL],
] as const;

export function drawDeep(p: Picture, f: Frame): void {
  // the highest thing down here is a lone cluster a little below 440
  if (f.top + f.height < 440) return;
  cave(p);
  drawStream(p, f);
  lake(p);
  drawFall(p);
  for (const [x, size, c] of CRYSTALS) cluster(p, x, caveFloor(x) + 1, c, size);
  // lone clusters elsewhere in the deep
  tiles(f, 190, 120, 43, 20, (R, x0, y0) => {
    const x = x0 + 20 + Math.floor(R() * 150);
    const y = y0 + 30 + Math.floor(R() * 80);
    const roll = R();
    if (y < 460 || roll > 0.5 || nearWater(x, y)) return;
    p.ellipse(x, y - 4, 11, 9, 0x0a0718);
    cluster(p, x, y + 1, pick([PURPLE, TEAL], roll < 0.25 ? 0 : 1), 0.6);
  });
}

export const deepLamps: readonly Lamp[] = [
  {
    room: 'outside',
    name: 'crystals left',
    x: 136,
    y: 694,
    rx: 62,
    ry: 46,
    color: 0x7a70e0,
    power: 0.7,
    bloom: [20, 0.12],
  },
  {
    room: 'outside',
    name: 'crystals right',
    x: 336,
    y: 690,
    rx: 74,
    ry: 54,
    color: 0x8070e0,
    power: 0.8,
    bloom: [24, 0.14],
  },
  { room: 'outside', name: 'lake', x: 244, y: 714, rx: 92, ry: 50, color: 0x4a80c0, power: 0.5 },
];

/** None unless the frame reaches the cave far below. */
export const deepLampsIn = (f: Frame): Lamp[] =>
  deepLamps.filter((l) => inFrame(f, l.x - l.rx, l.y - l.ry, l.x + l.rx, l.y + l.ry));
