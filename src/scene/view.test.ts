import { describe, expect, it } from 'vitest';
import { CORE, viewFor, type Framing } from './view';

const SCREENS: [string, number, number, Framing][] = [
  ['laptop at 125%', 1920, 912, 'page'],
  ['small laptop', 1366, 650, 'page'],
  ['large screen', 2560, 1300, 'page'],
  ['4K', 3840, 2000, 'page'],
  ['very wide', 3440, 1300, 'page'],
  ['phone', 1170, 2532, 'page'],
  ['small phone', 375, 667, 'page'],
  ['floating window', 320, 340, 'close'],
  ['floating window at 125%', 400, 425, 'close'],
];

describe('the view of the room', () => {
  it.each(SCREENS)('fills the window with whole pixels: %s', (_, width, height, framing) => {
    const view = viewFor(width, height, framing);
    expect(Number.isInteger(view.scale)).toBe(true);
    expect(view.width * view.scale).toBeGreaterThanOrEqual(width);
    expect(view.height * view.scale).toBeGreaterThanOrEqual(height);
    expect((view.width - 1) * view.scale).toBeLessThan(width);
  });

  it.each(SCREENS)('keeps the core in the picture: %s', (_, width, height, framing) => {
    const view = viewFor(width, height, framing);
    if (view.scale === 1 && width < CORE[framing].width) return;
    const core = CORE[framing];
    expect(view.left).toBeLessThanOrEqual(core.x);
    expect(view.top).toBeLessThanOrEqual(core.y);
    expect(view.left + view.width).toBeGreaterThanOrEqual(core.x + core.width);
    expect(view.top + view.height).toBeGreaterThanOrEqual(core.y + core.height);
  });
});
