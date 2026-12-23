import { describe, expect, it } from 'vitest';
import { Picture } from '../pixels/picture';
import { sheet, stored, thingCells } from './living-sheets';
import * as things from './things';

const FRAME = { left: 0, top: 0, width: 480, height: 270 };

const drawn = (draw: (p: Picture) => void) => {
  const p = new Picture(FRAME);
  draw(p);
  return p;
};

describe('the moving things', () => {
  it('are pixel for pixel the finished drawing', () => {
    expect(sheet(thingCells(things)).colour).toEqual(
      stored(new URL('./fixtures/things.png', import.meta.url)),
    );
  });

  it('look the same every time', () => {
    const [a, b] = [sheet(thingCells(things)), sheet(thingCells(things))];
    expect(a.colour).toEqual(b.colour);
    expect(a.glows).toEqual(b.glows);
  });

  it('light up the screen, but not when it is off', () => {
    expect(drawn((p) => things.drawScreen(p, 'game', 1)).glows).toContain(1);
    expect(drawn((p) => things.drawScreen(p, 'off')).glows).not.toContain(1);
  });

  it('lets the star fall once', () => {
    expect(drawn((p) => things.drawShootingStar(p, 5)).colour.every((c) => c < 0)).toBe(true);
  });
});
