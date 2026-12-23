import { describe, expect, it } from 'vitest';
import { catCells, CAT_FRAMES, sheet, stored } from '../../house/living-sheets';
import { Picture } from '../../pixels/picture';
import { drawCatPose, drawSnore } from '../cat';
import { CAT_POSES, drawCat } from './draw';

const FRAME = { left: 0, top: 0, width: 33, height: 28 };

const drawn = (...args: Parameters<typeof drawCat> extends [Picture, ...infer R] ? R : never) => {
  const p = new Picture(FRAME);
  drawCat(p, ...args);
  return p;
};

describe('the cat that moves', () => {
  it('is pixel for pixel the finished drawing in every pose and step', () => {
    expect(sheet(catCells(drawCat)).colour).toEqual(
      stored(new URL('./fixtures/cat.png', import.meta.url)),
    );
  });

  it('has a picture for every step', () => {
    for (const [pose, steps] of CAT_FRAMES) expect(CAT_POSES[pose]).toHaveLength(steps);
    expect(Object.keys(CAT_POSES)).toHaveLength(CAT_FRAMES.length);
  });

  it('starts again after the last step', () => {
    expect(drawn(16, 28, { pose: 'walk', step: 5 }).colour).toEqual(
      drawn(16, 28, { pose: 'walk', step: 1 }).colour,
    );
  });

  it('is mirrored about its middle column when it looks right', () => {
    const left = drawn(16, 28, { pose: 'walk', facing: 'left' }).colour;
    const right = drawn(16, 28, { pose: 'walk', facing: 'right' }).colour;
    expect(right).toEqual(left.map((_, i) => left[i - (i % 33) + 32 - (i % 33)] ?? -1));
  });

  it('keeps only the moonlit edge bright', () => {
    expect(drawn(16, 28, { pose: 'gaze' }).glows).toContain(1);
    expect(drawn(16, 28, { pose: 'sit' }).glows).not.toContain(1);
  });

  it.each([
    [0, false],
    [1, true],
  ])('sleeps as the cat on the books does, step %i', (step, breath) => {
    // today's picture has the two "z" above the cat
    const before = new Picture(FRAME);
    drawCatPose(before, 16, 28, 'sleep', { breath });
    const snore = new Picture(FRAME);
    drawSnore(snore, 16, 28);
    const wanted = before.colour.map((c, i) => ((snore.colour[i] ?? -1) < 0 ? c : -1));
    expect(drawn(16, 28, { pose: 'sleep', step }).colour).toEqual(wanted);
  });

  it('keeps head and ears still while it breathes', () => {
    // the left twelve columns of the sleeping cat
    const head = (step: number) =>
      drawn(16, 28, { pose: 'sleep', step }).colour.filter((_, i) => i % 33 < 16);
    expect(head(1)).toEqual(head(0));
  });
});
