import { describe, expect, it } from 'vitest';
import { PLACES } from './house/map';
import { CORE, viewFor, type Framing } from './view';

/** The middle of the sofa area, and the row of the floor. */
const HALL = 240;
const FLOOR = 212;

/** Sizes in device pixels. */
const SCREENS: [string, number, number, Framing][] = [
  ['720p', 1280, 720, 'page'],
  ['small laptop', 1366, 768, 'page'],
  ['laptop at 150%', 1920, 944, 'page'],
  ['with the bookmarks bar', 1920, 890, 'page'],
  ['large screen', 2560, 1440, 'page'],
  ['half a screen', 960, 944, 'page'],
  ['phone', 1170, 2532, 'page'],
  ['4K', 3840, 2000, 'page'],
  ['very wide', 3440, 1300, 'page'],
  ['small phone', 375, 667, 'page'],
  ['tiny window', 300, 150, 'page'],
  ['floating window', 320, 340, 'close'],
  ['floating window at 125%', 400, 425, 'close'],
  ['room of the floating window', 320, 100, 'close'],
];

describe('the view of the house', () => {
  it.each([
    [320, 203, 1],
    [400, 254, 2],
    [480, 305, 2],
    [640, 406, 3],
  ])('draws the floating window of %i x %i at %i', (width, height, scale) => {
    expect(viewFor(width, height, 'close').scale).toBe(scale);
  });

  it.each(SCREENS)('fills the window with whole pixels: %s', (_, width, height, framing) => {
    const view = viewFor(width, height, framing);
    expect(Number.isInteger(view.scale)).toBe(true);
    expect(view.width * view.scale).toBeGreaterThanOrEqual(width);
    expect(view.height * view.scale).toBeGreaterThanOrEqual(height);
    expect((view.width - 1) * view.scale).toBeLessThan(width);
  });

  it.each(SCREENS)('keeps what matters in the picture: %s', (_, width, height, framing) => {
    const view = viewFor(width, height, framing);
    const core = CORE[framing];
    if (view.width >= core.width) {
      expect(view.left).toBeLessThanOrEqual(core.x);
      expect(view.left + view.width).toBeGreaterThanOrEqual(core.x + core.width);
    } else {
      // Too small even at one pixel per pixel: the middle of the hall.
      expect(Math.abs(view.left + view.width / 2 - HALL)).toBeLessThanOrEqual(1);
    }
    if (view.height >= core.height) {
      expect(view.top).toBeLessThanOrEqual(core.y);
      expect(view.top + view.height).toBeGreaterThanOrEqual(core.y + core.height);
    } else {
      expect(view.top).toBeLessThanOrEqual(FLOOR);
      expect(view.top + view.height).toBeGreaterThan(FLOOR);
    }
  });

  it.each([
    [1280, 720, 3],
    [1366, 768, 3],
    [1920, 944, 4],
    [1920, 890, 4],
    [2560, 1440, 6],
    [960, 944, 2],
    [1170, 2532, 2],
    [813, 914, 2],
    [800, 900, 2],
    // too narrow even for the tight view
    [799, 900, 1],
    // too low: the timer bar would cover the couple
    [813, 679, 1],
    // 640 x 629 at 150% and two phones keep their scale
    [960, 944, 2],
    [1080, 2220, 2],
  ])('draws %i x %i at %i screen pixels per pixel', (width, height, scale) => {
    expect(viewFor(width, height, 'page').scale).toBe(scale);
  });

  it.each([
    [800, 900],
    [813, 914],
    [828, 1792],
    [1240, 1100],
  ])('keeps every place in the picture when %i x %i is drawn larger', (width, height) => {
    const view = viewFor(width, height, 'page');
    // Half a standing person on each side of the middle.
    const half = 10;
    for (const [name, place] of Object.entries(PLACES)) {
      // The cat alone goes out onto the bridge and up to the roof.
      if (name === 'catBridge' || name === 'catRoof') continue;
      expect(place.x - half).toBeGreaterThanOrEqual(view.left);
      expect(place.x + half).toBeLessThanOrEqual(view.left + view.width);
    }
  });
});

/** What phones keep free under the feet, in device pixels at a ratio of 3. */
const PHONE_FOOT = 48 * 3;

describe('the view on a phone that lies on its side', () => {
  it.each([
    [2532, 1170, 5],
    [2400, 1080, 5],
    [1992, 1170, 4],
    [1920, 1080, 4],
    // keeping five here would cost the round window under the roof
    [2532, 1071, 4],
  ])('draws %i x %i at %i and leaves room for the timer', (width, height, scale) => {
    const view = viewFor(width, height, 'page', undefined, PHONE_FOOT);
    expect(view.scale).toBe(scale);
    expect((FLOOR - view.top) * view.scale + PHONE_FOOT).toBeLessThanOrEqual(height);
    expect(view.top).toBeLessThanOrEqual(26);
  });
});
