import { describe, expect, it } from 'vitest';
import { atticCeil, DOORS, ROOMS } from '../house/base';
import { LINKS, linkLength, PLACES, WALKS, type FloorId, type PlaceName } from '../house/map';
import {
  advance,
  arrived,
  CLIMB_SPEED,
  onLink,
  WALK_SPEED,
  WAIT_ASIDE,
  type Locks,
  type Walker,
} from './ways';

const walker = (id: string, floor: FloorId, x: number, small = false): Walker => ({
  id,
  small,
  pos: { floor, x },
  facing: 'front',
  walked: 0,
  motion: 'still',
});

const forPeople = (name: string) => !name.startsWith('cat');

describe('the map', () => {
  it('puts every place within reach on its floor', () => {
    for (const [name, { floor, x }] of Object.entries(PLACES)) {
      const { x0, x1 } = WALKS[floor];
      expect(x, name).toBeLessThanOrEqual(x1);
      if (forPeople(name)) expect(x, name).toBeGreaterThanOrEqual(x0);
    }
  });

  it('leads from every place to every other', () => {
    const names = Object.keys(PLACES) as PlaceName[];
    for (const from of names) {
      for (const to of names) {
        const cat = walker('cat', PLACES[from].floor, PLACES[from].x, true);
        expect(advance(cat, PLACES[to], 120, {}), `${from} to ${to}`).toBeGreaterThanOrEqual(0);
        expect(arrived(cat, PLACES[to])).toBe(true);
      }
    }
  });

  it('has room for a standing figure under the roof and in the doorways', () => {
    const { x0, x1, feetY } = WALKS.attic;
    for (let x = x0; x <= x1; x++) {
      for (let dx = -8; dx <= 8; dx++) expect(atticCeil(x + dx)).toBeLessThanOrEqual(feetY - 36);
      // His curls are round: the full width begins a little under the top of his head.
      for (const dx of [-11, 10]) expect(atticCeil(x + dx)).toBeLessThanOrEqual(feetY - 33);
    }
    for (const door of DOORS) expect(door.feet - door.top).toBeGreaterThanOrEqual(38);
    for (const room of ['hall', 'kitchen', 'music', 'computer'] as const) {
      expect(ROOMS[room].feet - ROOMS[room].ceil).toBeGreaterThanOrEqual(38);
    }
  });
});

describe('the ways', () => {
  it('walks at 18 and climbs at 12 pixels a second', () => {
    const one = walker('her', 'ground', 206);
    const link = LINKS.kitchenLadder;
    const seconds = (206 - link.footX) / WALK_SPEED + linkLength(link) / CLIMB_SPEED;
    const left = advance(one, { floor: 'kitchen', x: link.topX }, seconds + 1, {});
    expect(left).toBeCloseTo(1, 5);
  });

  it.each(['kitchenLadder', 'balconyLadder', 'stair'] as const)(
    'lets two take the %s one after the other in opposite directions',
    (id) => {
      const { upper, footX, topX } = LINKS[id];
      const her = walker('her', 'ground', footX - 40);
      const him = walker('him', upper, id === 'kitchenLadder' ? topX - 40 : topX);
      const up = { floor: upper, x: id === 'kitchenLadder' ? topX - 30 : topX };
      const down = { floor: 'ground' as const, x: footX - 60 };
      const locks: Locks = {};
      let waited = false;
      for (let t = 0; t < 60; t += 0.1) {
        advance(her, up, 0.1, locks);
        advance(him, down, 0.1, locks);
        expect(onLink(her.pos) && onLink(him.pos)).toBe(false);
        for (const [one, end] of [
          [her, footX],
          [him, topX],
        ] as const) {
          if (one.motion === 'still' && !onLink(one.pos)) {
            waited ||= Math.abs(Math.abs(one.pos.x - end) - WAIT_ASIDE) < 0.01;
          }
        }
      }
      expect(arrived(her, up) && arrived(him, down)).toBe(true);
      expect(waited).toBe(true);
      expect(locks).toEqual({});
    },
  );

  it('turns round on the spot when the goal changes halfway', () => {
    const one = walker('her', 'ground', 333);
    const locks: Locks = {};
    advance(one, { floor: 'attic', x: 240 }, 5, locks);
    expect(onLink(one.pos)).toBe(true);
    advance(one, { floor: 'ground', x: 206 }, 5, locks);
    expect(one.pos).toEqual({ floor: 'ground', x: 333 });
    expect(locks).toEqual({});
  });

  it('lets the cat pass a ladder that is taken', () => {
    const locks: Locks = { kitchenLadder: 'her' };
    const cat = walker('cat', 'ground', 140, true);
    expect(advance(cat, PLACES.catRoof, 60, locks)).toBeGreaterThan(0);
  });
});
