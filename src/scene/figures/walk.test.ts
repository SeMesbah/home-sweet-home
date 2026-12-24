import { describe, expect, it } from 'vitest';
import { readPng } from '../house/read-png';
import type { Who } from '../life/picture';
import { Picture } from '../pixels/picture';
import { drawPerson, type PersonLook } from './walk';

describe('the two on their way', () => {
  it('are pixel for pixel the approved drawings', () => {
    const sheet = new Picture({ left: 0, top: 0, width: 24 * 14, height: 88 }, 0x101436);
    const looks: PersonLook[] = [
      { facing: 'front' },
      { facing: 'back' },
      { facing: 'left', blink: true },
      { facing: 'right' },
      ...[0, 2, 4, 6].map((step) => ({ pose: 'walk' as const, facing: 'right' as const, step })),
      { pose: 'walk', facing: 'left', step: 4, hold: 'mug' },
      { pose: 'climb', step: 0 },
      { pose: 'climb', step: 1 },
      { facing: 'front', hold: 'mug', blink: true },
      { facing: 'front', hold: 'book' },
      { facing: 'right', hold: 'book' },
    ];
    (['her', 'him'] as const).forEach((who, row) =>
      looks.forEach((look, i) => drawPerson(sheet, who, i * 24 + 12, row * 44 + 43, look)),
    );
    const { rgb } = readPng(new URL('./fixtures/walk.png', import.meta.url));
    const wanted = Int32Array.from(
      { length: rgb.length / 3 },
      (_, i) => ((rgb[i * 3] ?? 0) << 16) | ((rgb[i * 3 + 1] ?? 0) << 8) | (rgb[i * 3 + 2] ?? 0),
    );
    expect(sheet.colour).toEqual(wanted);
  });

  it('stay inside their canvas of 22 x 43 with every option', () => {
    const p = new Picture({ left: 0, top: 0, width: 60, height: 60 });
    for (const who of ['her', 'him'] as const)
      for (const pose of ['stand', 'walk', 'climb'] as const)
        for (const facing of ['left', 'right', 'front', 'back'] as const)
          for (const hold of ['nothing', 'mug', 'book'] as const)
            for (const step of [0, 1, 2, 3, 4, 5, 6, 7])
              drawPerson(p, who, 30, 50, { pose, facing, step, hold, blink: true });
    const outside = [...p.colour].filter((c, i) => {
      const x = (i % 60) - (30 - 11);
      const y = Math.floor(i / 60) - (50 - 43);
      return c >= 0 && (x < 0 || x >= 22 || y < 0 || y >= 43);
    });
    expect(outside).toEqual([]);
  });

  it('have arms that reach from the shoulder to the hip, never above the hair or far to a side', () => {
    const FLOOR = 60;
    const reach = (who: Who, look: PersonLook) => {
      const p = new Picture({ left: 0, top: 0, width: 80, height: 70 });
      drawPerson(p, who, 40, FLOOR, look);
      const seen = [...p.colour.keys()].filter((i) => (p.colour[i] ?? -1) >= 0);
      return {
        height: FLOOR - Math.floor((seen[0] ?? 0) / 80),
        side: Math.max(...seen.map((i) => Math.abs((i % 80) - 40))),
      };
    };
    const poses = [
      'climb',
      'reach',
      'stretch',
      'wave',
      'lean',
      'type',
      'crouch',
      'sitFloor',
    ] as const;
    for (const who of ['her', 'him'] as const) {
      const { height } = reach(who, { facing: 'front' });
      for (const pose of poses)
        for (const facing of ['left', 'right', 'front', 'back'] as const)
          for (const step of [0, 1, 2, 3]) {
            const arm = reach(who, { pose, facing, step });
            expect(arm.height, `${who} ${pose} ${facing}`).toBeLessThanOrEqual(height);
            expect(arm.side, `${who} ${pose} ${facing}`).toBeLessThanOrEqual(15);
          }
    }
  });
});
