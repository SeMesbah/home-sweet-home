import { describe, expect, it } from 'vitest';
import { Picture } from './pixels/picture';
import { drawCatPortrait } from './portrait';

const drawn = (blink?: boolean) => {
  const p = new Picture({ left: 0, top: 0, width: 32, height: 32 });
  drawCatPortrait(p, blink);
  return [...p.colour];
};

describe('the portrait of the cat', () => {
  it('fills 32 x 32 pixels and leaves the corners see-through', () => {
    const all = drawn();
    expect([all[0], all[31]]).toEqual([-1, -1]);
    const across = all.flatMap((c, i) => (c < 0 ? [] : [i % 32]));
    expect([Math.min(...across), Math.max(...across)]).toEqual([1, 30]);
    expect(all.slice(31 * 32).some((c) => c >= 0)).toBe(true);
  });

  it('closes only its eyes when it blinks', () => {
    const awake = drawn();
    const changed = drawn(true).flatMap((c, i) => (c === awake[i] ? [] : [i]));
    expect(changed.length).toBeGreaterThan(0);
    for (const i of changed) {
      expect(i >> 5).toBeGreaterThanOrEqual(15);
      expect(i >> 5).toBeLessThanOrEqual(20);
    }
  });
});
