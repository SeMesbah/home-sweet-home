import { describe, expect, it } from 'vitest';
import { cornerCells, sheet, stored } from './living-sheets';
import { BOWLS, CAT_EATS, drawCatCorner, drawFishSign, SKY_PLACES } from './cat-corner';
import { ROOMS } from './base';

describe("the cat's corner", () => {
  it('is pixel for pixel the finished drawing, empty, half and heaped', () => {
    expect(sheet(cornerCells(drawFishSign, drawCatCorner)).colour).toEqual(
      stored(new URL('./fixtures/cat-corner.png', import.meta.url)),
    );
  });

  it('stands on the front edge of the kitchen floor', () => {
    for (const place of [BOWLS.food, BOWLS.water, CAT_EATS.food, CAT_EATS.water]) {
      expect(place.y).toBe(ROOMS.kitchen.feet);
    }
  });

  it('ends the way to the roof where the cat looks up', () => {
    const { x, y, points } = SKY_PLACES.roof;
    expect(points.at(-1)).toEqual({ x, y, pose: 'gaze' });
  });
});
