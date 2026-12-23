import { describe, expect, it } from 'vitest';
import { develop, LightMap } from './light';
import { mix, Picture } from './picture';

const whole = { left: 0, top: 0, width: 4, height: 3 };
const painted = (p: Picture) => [...p.colour].filter((c) => c >= 0).length;

describe('Picture', () => {
  it('starts empty, or in the background colour', () => {
    expect(painted(new Picture(whole))).toBe(0);
    expect(new Picture(whole, 0x101436).get(3, 2)).toBe(0x101436);
  });

  it('ignores everything outside the frame', () => {
    const p = new Picture(whole);
    p.px(-1, 0, 1);
    p.px(4, 0, 1);
    p.rect(-9, -9, 5, 5, 1);
    p.line(5, 0, 9, 9, 1);
    p.ellipse(20, 20, 3, 3, 1);
    expect(painted(p)).toBe(0);
    p.rect(-100, -100, 1000, 1000, 2);
    expect(painted(p)).toBe(12);
    expect(p.get(4, 0)).toBe(-1);
  });

  it('takes world coordinates, also negative ones', () => {
    const p = new Picture({ left: -3, top: -2, width: 4, height: 3 });
    p.px(-3, -2, 5);
    p.rect(-1, -1, 2, 2, 6);
    expect(p.colour[0]).toBe(5);
    expect(p.get(0, 0)).toBe(6);
    expect(painted(p)).toBe(5);
  });

  it('dithers a gradient the same way in every frame', () => {
    const wide = new Picture({ left: -8, top: -8, width: 16, height: 16 });
    const small = new Picture({ left: -3, top: -5, width: 5, height: 6 });
    for (const p of [wide, small]) p.gradient(-7, -7, 14, 14, 0x000000, 0xffffff, 3);
    for (let y = -5; y < 1; y++) {
      for (let x = -3; x < 2; x++) expect(small.get(x, y)).toBe(wide.get(x, y));
    }
  });

  it('draws sprites, flipped too', () => {
    const p = new Picture(whole);
    p.sprite(['ab.', ' a'], { a: 1, b: 2 }, 0, 0);
    expect([p.get(0, 0), p.get(1, 0), p.get(2, 0), p.get(1, 1)]).toEqual([1, 2, -1, 1]);
    p.sprite(['ab.'], { a: 1, b: 2 }, 0, 2, { flip: true });
    expect([p.get(0, 2), p.get(1, 2), p.get(2, 2)]).toEqual([-1, 2, 1]);
    expect(() => p.sprite(['x'], {}, 0, 0)).toThrow('no colour');
  });

  it('marks glowing pixels until something else is painted over them', () => {
    const p = new Picture(whole);
    p.glowing(() => p.rect(0, 0, 2, 1, 1));
    p.px(1, 0, 2);
    p.px(2, 0, 3);
    expect([...p.glows.slice(0, 3)]).toEqual([1, 0, 0]);
  });

  it('mixes colours channel by channel', () => {
    expect(mix(0x000000, 0xff8001, 0.5)).toBe(0x804001);
  });
});

describe('develop', () => {
  const dark = [0.5, 0.5, 0.5] as const;

  it('takes the top layer, darkens it and leaves glowing pixels alone', () => {
    const below = new Picture(whole, 0x646464);
    const above = new Picture(whole);
    above.px(1, 0, 0x202020);
    above.glowing(() => above.px(2, 0, 0x808080));
    const out = new Uint8ClampedArray(4 * 3 * 4);
    develop([below, above], new LightMap(whole, dark, []), out);
    expect([...out.slice(0, 12)]).toEqual([50, 50, 50, 255, 16, 16, 16, 255, 128, 128, 128, 255]);
  });

  it('writes only the asked area', () => {
    const out = new Uint8ClampedArray(4 * 3 * 4);
    const area = { left: 1, top: 1, width: 2, height: 1 };
    develop([new Picture(whole, 0)], new LightMap(whole, dark, []), out, area);
    const written = [...out].flatMap((v, i) => (v ? [i] : []));
    expect(written).toEqual([5 * 4 + 3, 6 * 4 + 3]);
  });

  it('switches a lamp and its haze off with strength 0', () => {
    const lamp = {
      room: 'r',
      name: 'n',
      x: 1,
      y: 1,
      rx: 9,
      ry: 9,
      color: 0xffffff,
      power: 1,
      bloom: [5, 0.5] as const,
    };
    const off = new LightMap(whole, dark, [{ ...lamp, strength: 0 }]);
    const on = new LightMap(whole, dark, [lamp]);
    expect([Math.max(...off.light), Math.min(...off.haze)]).toEqual([0.5, 1]);
    expect(Math.max(...on.light)).toBeGreaterThan(1);
    expect(Math.min(...on.haze)).toBeLessThan(1);
  });
});

describe('Picture.clipped', () => {
  it('leaves everything outside untouched, and nested clips intersect', () => {
    const p = new Picture(whole);
    p.clipped({ bottom: 2 }, () => {
      p.clipped({ left: 1, bottom: 3 }, () => p.rect(0, 0, 4, 3, 1));
      p.px(0, 2, 2);
    });
    expect(painted(p)).toBe(6);
    expect(p.get(0, 0)).toBe(-1);
    expect(p.get(1, 2)).toBe(-1);
    p.px(0, 2, 3);
    expect(p.get(0, 2)).toBe(3);
  });
});
