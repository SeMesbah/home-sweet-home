/** Music room under the kitchen: records, gramophone, ladder on the right, doorway to the hall. */

import type { Lamp } from '../pixels/light';
import type { Picture } from '../pixels/picture';
import {
  box,
  brass,
  floorBoards,
  O,
  pick,
  random,
  ROOMS,
  roomShell,
  shadow,
  spines,
  standingCase,
  wood,
} from './base';

const { x0, x1, feet, back } = ROOMS.music;

export const places = { gramophone: { x: 86, y: feet }, shelf: { x: 58, y: feet } };

/** Cabinet with records, turntable box on it, horn on a bent neck that grows out of the box. */
function gramophone(p: Picture): void {
  const x = 74;
  const w = 25;
  const top = back - 16;
  shadow(p, x + w / 2, back + 1, 16, 2.5, 0.5);
  box(p, x, top, w, 13, wood[2], 2);
  p.rect(x + 2, top + 2, w - 4, 9, 0x1a0b18);
  for (let i = 0; i < 7; i++) p.rect(x + 2 + i * 3, top + 3, 2, 8, pick(spines, i));
  for (const foot of [x + 1, x + w - 4]) p.rect(foot, back - 2, 3, 2, O);
  box(p, x + 2, top - 7, w - 4, 6, wood[3], 1);
  p.rect(x + 3, top - 4, w - 6, 1, brass[2]);
  // the record
  p.ellipse(x + 10, top - 8, 9, 1.6, 0x0c0610);
  p.ellipse(x + 10, top - 8, 2.5, 0.8, 0xd8434e);
  // the neck is a curve of dots that grow thicker, first as outline, then in brass
  const bend = (t: number) =>
    [
      (1 - t) ** 2 * 95 + 2 * (1 - t) * t * 101 + t * t * 86,
      (1 - t) ** 2 * (top - 8) + 2 * (1 - t) * t * (top - 21) + t * t * (top - 19),
    ] as const;
  const passes = [
    [1, O],
    [0, brass[2]],
  ] as const;
  for (const [g, c] of passes) {
    for (let t = 0; t <= 1; t += 0.03) {
      const [a, b] = bend(t);
      p.ellipse(a, b, 0.6 + t * 2.6 + g, 0.6 + t * 2.6 + g, c);
    }
  }
  // the horn
  const hx = 82;
  const hy = top - 18;
  p.ellipse(hx, hy, 9.4, 8.6, O);
  p.ellipse(hx, hy, 8.4, 7.6, brass[3]);
  for (let a = 0; a < 6.28; a += 0.78) {
    p.line(hx, hy, hx + Math.cos(a) * 7.6, hy + Math.sin(a) * 6.8, brass[2]);
  }
  p.ellipse(hx, hy, 5.6, 5, brass[1]);
  p.ellipse(hx + 0.6, hy + 0.6, 3.2, 2.8, 0x43201c);
  p.px(hx - 5, hy - 4, 0xfff8d0);
  p.px(hx - 6, hy - 3, 0xfff8d0);
}

function notes(p: Picture): void {
  p.glowing(() => {
    const two = [
      [102, 161, 0xffdc8a],
      [66, 160, 0xf0a878],
    ] as const;
    for (const [x, y, c] of two) {
      p.rect(x, y, 1, 6, c);
      p.rect(x + 1, y, 2, 1, c);
      p.px(x + 2, y + 1, c);
      p.rect(x - 2, y + 5, 3, 2, c);
    }
  });
}

export function drawBehind(p: Picture): void {
  const R = random(31);
  roomShell(p, ROOMS.music, 0x2b2448, 0x3a3260, 15);
  floorBoards(p, x0, x1, feet, [0x502c34, 0x5a3236, 0x482634]);
  shadow(p, 58, back + 1, 14, 2.5, 0.5);
  standingCase(p, R, 47, back, 22, 3, 11, 0.15);
  gramophone(p);
  notes(p);
}

export const lamps: readonly Lamp[] = [
  { room: 'music', name: 'warm glow', x: 88, y: 178, rx: 60, ry: 48, color: 0xf0b078, power: 0.62 },
];
