import { describe, expect, it } from 'vitest';
import { readPng } from '../house/read-png';
import { Picture } from '../pixels/picture';
import { drawCatPose } from './cat';
import { drawCouple } from './people';
import { drawPose, drawPoseSteam } from './poses';
import type { PageStep, Pose } from '../life/rhythms';

const POSES: readonly Pose[] = ['read', 'rest', 'idle'];
const FRAME = { left: 0, top: 0, width: 120, height: 80 };
const [X, SEAT] = [60, 50];
const NIGHT = 0x101436;

describe('the poses', () => {
  it('reads exactly as before', () => {
    const [a, b] = [new Picture(FRAME), new Picture(FRAME)];
    drawPose(a, X, SEAT, 'read');
    drawCouple(b, X, SEAT);
    expect(a.colour).toEqual(b.colour);
    expect(a.glows).toEqual(b.glows);
  });

  it('are pixel for pixel the approved pictures, cats too', () => {
    const p = new Picture({ left: 0, top: 0, width: 168, height: 32 }, NIGHT);
    POSES.forEach((pose, i) => drawPose(p, i * 40 + 20, 21, pose));
    drawCatPose(p, 132, 26, 'sleep');
    drawCatPose(p, 156, 26, 'sit');
    const { rgb } = readPng(new URL('./fixtures/poses.png', import.meta.url));
    const wanted = Int32Array.from(
      { length: rgb.length / 3 },
      (_, i) => ((rgb[i * 3] ?? 0) << 16) | ((rgb[i * 3 + 1] ?? 0) << 8) | (rgb[i * 3 + 2] ?? 0),
    );
    expect(p.colour).toEqual(wanted);
  });

  it.each(POSES)('stays inside its box of 40 x 32 with every option: %s', (pose) => {
    const p = new Picture(FRAME);
    for (const turn of [0, 1, 2] as PageStep[]) {
      for (const on of [false, true]) {
        drawPose(p, X, SEAT, pose, {
          blinkHer: on,
          blinkHim: on,
          turnHer: turn,
          turnHim: turn,
          sipHer: on,
          sipHim: on,
          breath: on,
        });
      }
      for (const who of ['her', 'him'] as const) drawPoseSteam(p, X, SEAT, pose, who, turn);
    }
    const outside = [...p.colour].filter((c, i) => {
      const x = (i % FRAME.width) - (X - 20);
      const y = Math.floor(i / FRAME.width) - (SEAT - 21);
      return c >= 0 && (x < 0 || x >= 40 || y < 0 || y >= 32);
    });
    expect(outside).toEqual([]);
  });
});
