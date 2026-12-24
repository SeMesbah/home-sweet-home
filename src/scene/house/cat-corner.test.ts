import { describe, expect, it } from 'vitest';
import { cornerCells, sheet, stored } from './living-sheets';
import { BOWLS, CAT_EATS, drawCatCorner, drawFishSign, SKY_PLACES } from './cat-corner';
import { CAT_LADDER, ROOMS, wingTop } from './base';
import { catLadderAt } from './frame';
import { linkPoints, LINKS, PLACES, WALKS } from './map';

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

  it('has the ladder or the tiles under its paws all the way to the roof', () => {
    const points = linkPoints(LINKS.catRoof);
    const inTheAir: string[] = [];
    points.slice(1).forEach((to, i) => {
      const from = points[i] ?? to;
      for (let part = 0; part <= 1; part += 0.05) {
        const x = from.x + (to.x - from.x) * part;
        const y = from.y + (to.y - from.y) * part;
        const onLadder = y >= CAT_LADDER.topY && Math.abs(x - catLadderAt(y)) <= 3;
        // the tiles are drawn from the slope down to the eave at 93
        const onTiles = x >= 28 && y >= wingTop(x) - 1 && y <= 93;
        if (!onLadder && !onTiles) inTheAir.push(`${x.toFixed(1)}, ${y.toFixed(1)}`);
      }
    });
    expect(inTheAir).toEqual([]);
  });

  it('ends the way to the roof where the cat looks up', () => {
    const { x, y } = SKY_PLACES.roof;
    const { floor, x: placeX } = PLACES.catRoof;
    expect([placeX, WALKS[floor].feetY]).toEqual([x, y]);
  });
});
