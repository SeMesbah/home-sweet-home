/**
 * The moving things of the house: kettle, record and notes, the old computer's screen, a shooting
 * star. Each paints exactly where the still drawing of its room had it.
 */

import type { Colour, Picture } from '../pixels/picture';
import { box, brass, O, rr } from './base';
import { drawKettleSteam, STEAM_AT } from './steam';

/**
 * On the stove. boiling: the lid rattles and the spout steams. lifted: somebody holds it, and only
 * the hot plate glows.
 */
export function drawKettle(p: Picture, { boiling = false, lifted = false, step = 0 } = {}): void {
  if (lifted) {
    p.glowing(() => {
      p.rect(86, 131, 9, 1, 0xa83c28);
      p.rect(88, 131, 5, 1, 0xe8683c);
    });
    return;
  }
  box(p, 85, 123, 11, 7, 0xc07038, 3);
  p.rect(87, 124, 3, 1, 0xffd090);
  p.line(84, 127, 82, 125, 0xd88048);
  p.line(84, 128, 82, 126, 0x8a4428);
  p.rect(87, 120, 7, 1, O);
  p.px(86, 121, O);
  p.px(94, 121, O);
  const up = boiling && step % 2 ? 1 : 0;
  p.rect(89, 122 - up, 3, 1, brass[3]);
  if (up) p.rect(88, 122, 5, 1, O);
  if (boiling) drawKettleSteam(p, STEAM_AT.kettle.x, STEAM_AT.kettle.y, step);
}

/** Where the two gleams are on the record, from its middle, per step. */
const GLEAMS = [
  [6, 0],
  [2, 1],
  [-6, 0],
  [-2, -1],
] as const;

/** The record turns: two gleams run round it, the dot on the label too. */
export function drawRecord(p: Picture, step = 0): void {
  p.ellipse(84, 181, 9, 1.6, 0x0c0610);
  const [gx, gy] = GLEAMS[(step % 4) as 0 | 1 | 2 | 3];
  for (const s of [1, -1]) {
    p.rect(84 + gx * s - 1, 181 + gy * s, 3, 1, 0x8a7088);
    p.px(84 + gx * s, 181 + gy * s, 0xd8c0d0);
  }
  p.ellipse(84, 181, 2.5, 0.8, 0xd8434e);
  p.px(84 + ([1, 0, -1, 0][step % 4] ?? 0), 181, 0xffd0a0);
}

const NOTE = ['.xxx', '.x.x', '.x..', '.x..', 'xx..', 'xx..'];
/** A drifting note as it fades, and the third one as it comes and goes. */
const FADING: readonly Colour[] = [0xffc090, 0xf0a878, 0xc07c60, 0x7c5050];
const COMING: readonly Colour[] = [0xd8a868, 0xffdc8a, 0xd8a868, 0x8c6854];

/**
 * Two notes drift from the horn over the shelf and fade; after four steps each is where the one
 * before it was. A third comes and goes over the neck.
 */
export function drawNotes(p: Picture, step = 0): void {
  const s = step % 4;
  const note = (x: number, y: number, c: Colour) =>
    p.sprite(NOTE, { x: c }, Math.round(x), Math.round(y));
  p.glowing(() => {
    for (const n of [1, 0]) {
      const u = (n + s / 4) / 2;
      note(68 - 18 * u + Math.sin(u * 9) * 1.5, 168 - 11 * u, FADING[Math.floor(u * 4)] as Colour);
    }
    const v = (s + 2) % 4;
    note(100 + v + (v % 2), 166 - v * 2, COMING[v] as Colour);
  });
}

/** The corner of the glass. */
const SX = 384;
const SY = 165;

/** A boat catches falling stars: step 3 is the catch, then the next star falls. */
function game(p: Picture, step: number): void {
  const s = step % 4;
  const boat = [2, 5, 8, 6][s] ?? 0;
  for (let x = 0; x < 18; x++) {
    p.px(SX + x, SY + 8, (x + s) % 4 < 2 ? 0x3f8fc0 : 0x2a5f94);
    p.px(SX + x, SY + 9, 0x1c4470);
  }
  const rows = ['..w..', '..ww.', 'bbbbb', '.bbb.'];
  p.sprite(rows, { w: 0xfff4d8, b: 0xffb04c }, SX + boat, SY + 4 + (s % 2));
  if (s < 3) {
    const y = SY + 1 + s * 2;
    if (y < SY + 5) {
      p.px(SX + 11, y, 0xffffff);
      for (const [a, b] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        if (y + b >= SY) p.px(SX + 11 + a, y + b, 0x8fd0f0);
      }
    } else p.px(SX + 11, SY + 4, 0xffffff);
  } else {
    for (const [a, b] of [
      [4, 1],
      [6, 2],
      [12, 2],
      [10, 1],
    ] as const) {
      p.px(SX + a, SY + b, 0xffe890);
    }
  }
  p.px(SX + 3, SY + 3 - (s >> 1), 0x8fd0f0);
  p.px(SX + 15, SY + 2 + (s >> 1), 0x8fd0f0);
  for (let i = 0; i < 3; i++) p.px(SX + 1 + i * 2, SY, 0x7af0a0);
}

/** Lines of text and a small creature. The cursor blinks with the step. */
function text(p: Picture, step: number): void {
  for (const [y, a, b] of [
    [5, 5, 5],
    [7, 5, 3],
    [9, 5, 4],
    [11, 5, 2],
  ] as const) {
    p.rect(380 + a, 161 + y, b, 1, 0x3aa878);
  }
  if (step % 2 === 0) p.px(388, 172, 0xd8fff0);
  p.sprite(
    ['g...g.', 'ggggg.', 'gkgkg.', 'ggggg.', '.ggggg', '.ggggg', '.g.g.g'],
    { g: 0x7af0a0, k: 0x0f3a34 },
    394,
    166,
  );
}

export function drawScreen(p: Picture, what: 'cat' | 'game' | 'off' = 'cat', step = 0): void {
  if (what === 'off') {
    rr(p, SX, SY, 18, 10, 0x12262a, 1);
    p.line(SX + 11, SY + 1, SX + 5, SY + 7, 0x1e3a3e);
    p.line(SX + 13, SY + 1, SX + 7, SY + 7, 0x1e3a3e);
    // the dimmed light under the glass
    p.px(384, 178, 0x5a3a28);
    return;
  }
  p.glowing(() => {
    rr(p, SX, SY, 18, 10, what === 'game' ? 0x10244c : 0x0f3a34, 1);
    if (what === 'game') game(p, step);
    else text(p, step);
  });
}

/** Per step: how far the head has come, how long the tail is, how bright it is. */
const FALL = [
  [4, 4, 1],
  [24, 18, 2],
  [44, 30, 2],
  [58, 26, 1],
  [66, 12, 0],
] as const;

/**
 * Falls through the open sky right of the big roof, from the upper right to the lower left. Five
 * steps, once; other steps draw nothing.
 */
export function drawShootingStar(p: Picture, step = 0): void {
  const now = FALL[step];
  if (!now) return;
  const [head, back, power] = now;
  const at = (d: number) => [452 - d, 12 + d * 0.46] as const;
  p.glowing(() => {
    for (let d = Math.max(0, head - back); d < head; d++) {
      const t = (head - d) / back;
      const [x, y] = at(d);
      p.px(x, y, t < 0.25 ? 0xe8ecff : t < 0.5 ? 0xa8b4ec : t < 0.78 ? 0x6876b8 : 0x404c88);
      if (power === 2 && t < 0.3) p.px(x, y - 1, 0x8d9ede);
    }
    const [x, y] = at(head);
    p.px(x, y, power ? 0xffffff : 0xa8b4ec);
    if (power !== 2) return;
    for (const [a, b] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [-2, 0],
      [0, 2],
    ] as const) {
      p.px(x + a, y + b, 0xcfd8ff);
    }
  });
}
