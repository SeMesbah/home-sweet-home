/** Fireplace with its chimney breast. The breast runs up to the hall ceiling, right below the chimney on the roof. */

import type { Picture } from '../pixels/picture';
import { box, brass, FIRE_X as X, mix, O, ROOMS, shadow, stone, wood } from './base';

const { ceil, back } = ROOMS.hall;
const MANTEL = 153;
/** The line the fire stands on. */
const BASE = back - 4;

/** 1 is the fire of the finished picture. */
export type FireStep = 0 | 1 | 2;

function breast(p: Picture): void {
  p.rect(X - 14, ceil, 29, MANTEL - ceil, O);
  p.rect(X - 13, ceil, 27, MANTEL - ceil, 0x5c3a4e);
  for (let y = ceil + 1, r = 0; y < MANTEL - 1; y += 6, r++) {
    p.rect(X - 13, y + 5, 27, 1, 0x4a2c42);
    for (let x = X - 9 + (r % 2) * 5; x < X + 13; x += 10) p.rect(x, y, 1, 5, 0x4a2c42);
    for (const a of [X - 13, X + 10]) p.rect(a, y, r % 2 ? 3 : 4, 5, stone[2]);
  }
}

/** Small picture of a ship on a nail. */
function ship(p: Picture): void {
  p.px(X, 108, brass[4]);
  p.line(X, 108, X - 5, 112, brass[1]);
  p.line(X, 108, X + 5, 112, brass[1]);
  box(p, X - 8, 113, 17, 14, brass[2], 1);
  p.rect(X - 6, 115, 13, 10, 0x33508c);
  p.rect(X - 6, 121, 13, 4, 0x2a6a78);
  p.rect(X - 3, 120, 7, 2, wood[1]);
  p.rect(X, 116, 1, 4, 0xe8dcc4);
  p.rect(X + 1, 117, 2, 3, 0xf4e8cc);
  p.rect(X - 2, 118, 2, 2, 0xf4e8cc);
  p.px(X + 5, 116, 0xfff3cc);
}

function hearth(p: Picture): void {
  shadow(p, X, back + 1, 21, 2.5, 0.5);
  box(p, X - 16, MANTEL + 3, 33, back - MANTEL - 4, stone[2], 1);
  for (let y = MANTEL + 6, r = 0; y < back - 3; y += 6, r++) {
    p.rect(X - 16, y, 33, 1, stone[1]);
    for (let x = X - 12 + (r % 2) * 5; x < X + 16; x += 10) {
      p.rect(x, y, 1, 6, stone[1]);
      p.rect(x + 2, y + 2, Math.min(3, X + 15 - x), 1, stone[3]);
    }
  }
  box(p, X - 19, MANTEL, 39, 3, wood[3], 1);
  // the dark opening and the arch of stones over it
  for (let y = 166; y < back - 2; y++) {
    for (let x = X - 11; x <= X + 11; x++) {
      if (y >= 177 || Math.hypot((x - X) / 11.5, (y - 177) / 11) <= 1) p.px(x, y, 0x160810);
    }
  }
  for (let k = 0; k <= 10; k++) {
    const a = (k * Math.PI) / 10;
    const x = X - Math.cos(a) * 12.5;
    const y = 177 - Math.sin(a) * 12;
    p.ellipse(x, y, 1.6, 1.6, stone[4]);
    p.px(x + 1, y + 1, stone[2]);
  }
  box(p, X - 18, back - 2, 37, 3, stone[3], 1);
}

/** Logs and grate: they stand in front of the flames. */
function logsAndGrate(p: Picture): void {
  p.line(X - 8, BASE - 2, X + 7, BASE + 1, wood[2]);
  p.line(X - 8, BASE - 1, X + 7, BASE + 2, O);
  p.line(X + 7, BASE - 2, X - 8, BASE + 1, wood[3]);
  p.rect(X - 11, BASE - 3, 23, 1, brass[3]);
  for (let x = X - 11; x <= X + 11; x += 5) p.rect(x, BASE - 5, 1, 7, brass[2]);
}

function flame(p: Picture, x: number, w: number, h: number, c: number): void {
  for (let j = 0; j < h; j++) {
    const t = j / h;
    const half = Math.max(
      0,
      Math.round(
        (w / 2) * Math.sin(Math.min(1, t * 0.85 + 0.15) * Math.PI) ** 0.8 * (1 - t * 0.35),
      ),
    );
    const sway = Math.round(Math.sin(j * 0.5 + x) * 1.4 * t);
    p.rect(x - half + sway, BASE - 1 - j, half * 2 + 1, 1, c);
  }
}

/**
 * Embers and flames, with the logs and the grate in front of them. Draw it over the finished hearth.
 * The steps 0 and 2 are not drawn yet: every step shows the same fire.
 */
export function drawFire(p: Picture, step: FireStep = 1): void {
  void step;
  p.glowing(() => {
    p.ellipse(X, BASE, 9, 2, 0xa8301c);
    flame(p, X - 4, 8, 15, 0xcc401e);
    flame(p, X + 4, 8, 17, 0xcc401e);
    flame(p, X, 11, 22, 0xe05020);
    flame(p, X - 4, 5, 10, 0xf98f20);
    flame(p, X + 4, 5, 12, 0xf98f20);
    flame(p, X, 8, 16, 0xf98f20);
    flame(p, X, 5, 11, 0xffbe36);
    flame(p, X, 3, 6, 0xfff0a0);
    p.px(X - 6, BASE - 21, 0xffb040);
    p.px(X + 5, BASE - 24, 0xffb040);
  });
  logsAndGrate(p);
}

/** Clock, candles and three books. All of them stand on the mantelpiece. */
function onTheMantel(p: Picture): void {
  const y = MANTEL - 1;
  box(p, X - 5, y - 10, 11, 10, wood[2], 4);
  p.glowing(() => p.ellipse(X, y - 6, 3.2, 3.2, 0xf6e6c0));
  p.line(X, y - 6, X, y - 8, O);
  p.line(X, y - 6, X + 2, y - 5, O);
  const candles = [
    [X - 16, 7],
    [X - 11, 4],
  ] as const;
  for (const [x, h] of candles) {
    p.rect(x, y - h, 3, h, 0xecdfc4);
    p.rect(x + 2, y - h, 1, h, 0xb8a088);
    p.glowing(() => {
      p.rect(x, y - h - 3, 3, 2, 0xffb648);
      p.px(x + 1, y - h - 4, 0xffe08a);
      p.px(x + 1, y - h - 2, 0xfff0b0);
      p.px(x + 1, y - h - 1, 0x5a3020);
    });
  }
  const standing = [
    [X + 8, 8, 0x2f6458],
    [X + 11, 7, 0x8c2e38],
    [X + 14, 8, 0x3a4c88],
  ] as const;
  for (const [x, h, c] of standing) {
    p.rect(x, y - h, 3, h, c);
    p.rect(x, y - h, 1, h, mix(c, 0xffe0a0, 0.35));
    p.rect(x, y - h + 2, 3, 1, brass[2]);
  }
}

/** Without flames: drawFire adds them. */
export function drawFireplace(p: Picture, { picture = true }: { picture?: boolean } = {}): void {
  breast(p);
  if (picture) ship(p);
  hearth(p);
  logsAndGrate(p);
  onTheMantel(p);
}
