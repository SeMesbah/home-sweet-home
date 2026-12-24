import { expect, test } from 'vitest';
import { isVisible } from './visible';

test('asks the browser, or looks for boxes where it cannot answer', () => {
  const element = (parts: object) => parts as Element;
  const boxes = (length: number) => () => ({ length });
  for (const shown of [true, false])
    expect(isVisible(element({ checkVisibility: () => shown, getClientRects: boxes(1) }))).toBe(
      shown,
    );
  expect(isVisible(element({ getClientRects: boxes(1) }))).toBe(true);
  expect(isVisible(element({ getClientRects: boxes(0) }))).toBe(false);
});
