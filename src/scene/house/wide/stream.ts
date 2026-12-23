/** The stream deep in the earth: small steps down from the left, a fall into the cave, and out again on the right. */

import type { Colour, Frame, Picture } from '../../pixels/picture';
import { beside, tileRandom } from './tools';

export const WATER = [0x12264a, 0x1a3660, 0x38629a, 0x86b0d6] as const;
const [DARK, BODY, SHINE, SPRAY] = WATER;
/** Where the water falls, and how high the lake stands. */
const FALL = 172;
export const LEVEL = 713;
/** [x, drop] */
const STEPS = [
  [-46, 11],
  [38, 17],
  [118, 24],
] as const;

const ease = (t: number) => Math.max(0, Math.min(1, t));

/** Water line of the stream left of the fall. It drops at every step. */
const streamIn = (x: number) =>
  Math.round(
    546 +
      Math.sin(x / 31) * 2.6 +
      Math.sin(x / 12) * 1.2 +
      STEPS.reduce((sum, [at, drop]) => sum + (x >= at ? drop : 0), 0),
  );

/** Water line right of the lake. It starts exactly at the lake's level. */
const streamOut = (x: number) =>
  Math.round(
    LEVEL + ease((x - 340) / 60) * (Math.sin(x / 33) * 3 + Math.sin(x / 13) * 1.2 + (x - 340) / 24),
  );

/** Height of the tunnel above the water and depth of the water. */
const room = (x: number) =>
  5 + Math.round(Math.sin(x / 19) * 2.6 + Math.sin(x / 7.3) * 1.5 + Math.sin(x / 3.1) * 0.6);
const bed = (x: number) => 3 + Math.round(Math.sin(x / 15 + 2) * 1.3 + Math.sin(x / 6) * 0.7);

/** Falling water w pixels wide: broken streaks, no pattern. */
function falling(p: Picture, x: number, y0: number, y1: number, w: number): void {
  p.glowing(() => {
    for (let i = 0; i < w; i++) {
      for (let y = y0; y <= y1;) {
        const R = tileRandom(x + i, y, 44);
        const run = 2 + Math.floor(R() * 6);
        const n = R();
        p.rect(x + i, y, 1, Math.min(run, y1 - y + 1), n < 0.5 ? BODY : n < 0.88 ? SHINE : DARK);
        if (n > 0.95) p.px(x + i, y, SPRAY);
        y += run;
      }
    }
  });
}

function foam(p: Picture, x: number, y: number, w: number): void {
  p.glowing(() => {
    const R = tileRandom(x, y, 45);
    for (let i = 0; i < w * 1.4; i++) {
      const fx = x - w / 2 + R() * w;
      const fy = y - R() * R() * 5;
      p.px(fx, fy, R() < 0.5 ? SPRAY : SHINE);
    }
  });
}

/** A stretch of the stream in its tunnel. `narrow` closes the tunnel towards its ends. */
function stretch(
  p: Picture,
  from: number,
  to: number,
  level: (x: number) => number,
  narrow: (x: number) => number,
): void {
  for (let x = from; x <= to; x++) {
    const y = level(x);
    const high = Math.max(2, Math.round(room(x) * narrow(x)));
    const low = bed(x);
    p.rect(x, y - high - 1, 1, high + low + 3, 0x070410);
    p.rect(x, y - high, 1, high, 0x0d0a1e);
    p.px(x, y + low + 1, 0x33284c);
    if ((x * 7) % 13 < 5) p.px(x, y - high - 1, 0x2a2040);
  }
  p.glowing(() => {
    for (let x = from; x <= to; x++) {
      const y = level(x);
      const n = tileRandom(x >> 1, 1, 40)();
      p.rect(x, y, 1, bed(x) + 1, DARK);
      p.px(x, y, n < 0.55 ? SHINE : BODY);
      if (n > 0.93) p.px(x, y, SPRAY);
      if (n > 0.6 && n < 0.72) p.px(x, y + 2, BODY);
    }
  });
}

export function drawStream(p: Picture, f: Frame): void {
  const right = f.left + f.width;
  stretch(p, f.left - 1, Math.min(right, FALL + 1), streamIn, (x) => ease((FALL + 10 - x) / 24));
  for (const [x] of STEPS) {
    const y0 = streamIn(x - 1);
    const y1 = streamIn(x);
    p.rect(x - 1, y0 - 5, 5, y1 - y0 + 5, 0x0d0a1e);
    falling(p, x - 1, y0, y1, 3);
    foam(p, x + 1, y1, 9);
  }
  // the crack between the last step and the roof of the cave
  for (let y = streamIn(FALL) + 1; y < 652; y++) {
    const s = Math.round(Math.sin(y / 7) * 1.4);
    const w = 4 + Math.round(Math.sin(y / 5) * 0.8);
    const edge: Colour = 0x2a2040;
    p.rect(FALL - w + s, y, w * 2 + 1, 1, 0x070410);
    p.px(FALL - w - 1 + s, y, edge);
  }
  if (right > 308) {
    stretch(p, 308, right, streamOut, (x) => (beside(x) ? 1 : 0.35 + 0.65 * ease((x - 356) / 40)));
  }
}

/** After the cave: the water in front of its back wall. */
export function drawFall(p: Picture): void {
  falling(p, FALL - 1, streamIn(FALL), LEVEL, 3);
  foam(p, FALL, LEVEL, 13);
  p.glowing(() => p.rect(FALL - 5, LEVEL, 13, 1, SHINE));
}
