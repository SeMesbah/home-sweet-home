import { describe, expect, it } from 'vitest';
import { HER, HIM } from '../figures/people';
import { drawPose } from '../figures/poses';
import { drawOnSofa } from '../figures/sofa-one';
import type { PageStep, Pose } from '../life/rhythms';
import { drawPerson } from '../figures/walk';
import type { Facing, Who } from '../life/picture';
import { Picture, type Frame } from '../pixels/picture';
import { SOFA } from './map';
import { sheet, steamCells, stored } from './living-sheets';
import { drawHotSteam, STEAM_AT, steamInHand } from './steam';

const FRAME = { left: 180, top: 140, width: 120, height: 70 };
/** Skin, blush, eyes and mouth: what steam must not lie over. */
const FACE = new Set(
  [HER, HIM].flatMap(({ palette }) => [...'lsSbmegwa'].flatMap((key) => palette[key] ?? [])),
);

/** Every pixel that the steam of this place paints, over all steps and both heats. */
function steamOf(frame: Frame, at: { x: number; y: number; lean: number }): number[] {
  const painted = new Set<number>();
  for (const heat of [1, 2] as const) {
    for (const step of [0, 1, 2, 3]) {
      const p = new Picture(frame);
      drawHotSteam(p, at.x, at.y, step, heat, at.lean);
      p.colour.forEach((c, i) => {
        if (c >= 0) painted.add(i);
      });
    }
  }
  return [...painted];
}

describe('the steam', () => {
  it('is pixel for pixel the finished drawing', () => {
    expect(sheet(steamCells(drawHotSteam)).colour).toEqual(
      stored(new URL('./fixtures/steam.png', import.meta.url)),
    );
  });

  it.each([1, 2] as const)('is back where it was after four steps, heat %i', (heat) => {
    for (const lean of [-6, 0, 6]) {
      const [a, b, c] = [0, 4, 1].map((step) => {
        const p = new Picture({ left: 0, top: 0, width: 24, height: 16 });
        drawHotSteam(p, 12, 15, step, heat, lean);
        return p;
      });
      expect(a?.colour).toEqual(b?.colour);
      expect(a?.colour).not.toEqual(c?.colour);
      // all of it glows
      expect(a?.glows).toEqual(Uint8Array.from(a?.colour ?? [], (colour) => Number(colour >= 0)));
    }
  });

  it('rises from the tables and past the faces on the sofa', () => {
    const tables = [STEAM_AT.tableHis, STEAM_AT.tableHers];
    const under: Record<Pose, readonly (typeof STEAM_AT.kettle)[]> = {
      read: tables,
      idle: [...tables, STEAM_AT.idleHer],
      rest: [...tables, STEAM_AT.restHer, STEAM_AT.restHis],
    };
    for (const pose of ['read', 'idle', 'rest'] as const) {
      for (const turn of [0, 1, 2] as PageStep[]) {
        for (const on of [false, true]) {
          const two = new Picture(FRAME);
          drawPose(two, SOFA.x, SOFA.seat, pose, {
            blinkHer: on,
            blinkHim: on,
            turnHer: turn,
            turnHim: turn,
            breath: on,
          });
          for (const at of under[pose]) {
            const hit = steamOf(FRAME, at).filter((i) => FACE.has(two.colour[i] ?? -1));
            expect({ pose, at, hit }).toEqual({ pose, at, hit: [] });
          }
        }
      }
    }
  });

  it('goes past the face of one alone on the sofa', () => {
    for (const [who, at] of [
      ['her', STEAM_AT.idleHer],
      ['him', STEAM_AT.restHis],
    ] as const) {
      for (const blink of [false, true]) {
        const one = new Picture(FRAME);
        const x = SOFA.x + (who === 'her' ? -10 : 10);
        drawOnSofa(one, who, x, SOFA.seat, { pose: 'sofaDrink', blink });
        const hit = steamOf(FRAME, at).filter((i) => FACE.has(one.colour[i] ?? -1));
        expect({ who, hit }).toEqual({ who, hit: [] });
      }
    }
  });

  it('goes past the face of whoever holds a mug', () => {
    const [x, feetY] = [240, 208];
    for (const who of ['her', 'him'] as Who[]) {
      for (const facing of ['front', 'left', 'right', 'back'] as Facing[]) {
        const one = new Picture(FRAME);
        drawPerson(one, who, x, feetY, { hold: 'mug', facing });
        // above the chest, so that the hands on the mug do not count
        const hit = steamOf(FRAME, steamInHand(who, facing, x, feetY)).filter((i) => {
          const y = FRAME.top + Math.floor(i / FRAME.width);
          return y < feetY - 20 && FACE.has(one.colour[i] ?? -1);
        });
        expect({ who, facing, hit }).toEqual({ who, facing, hit: [] });
      }
    }
  });
});
