import { expect, test, type Page } from '@playwright/test';
import { viewFor } from '../../src/scene/view.ts';

/** The row of the drawn floor under the couple. */
const FLOOR = 212;

/** Everything the first screen has to show, without scrolling. */
async function check(page: Page) {
  // The canvas gets its size once the window has been measured, a moment after the bar appears.
  await page.waitForFunction(
    () => document.querySelector<HTMLCanvasElement>('canvas.room')?.style.width,
  );
  const found = await page.evaluate(() => {
    const box = (e: Element) => e.getBoundingClientRect().toJSON() as DOMRect;
    const canvas = document.querySelector<HTMLCanvasElement>('canvas.room');
    const bar = document.querySelector('.timerbar .bar');
    const menu = document.querySelector('.stage .menu');
    if (!canvas || !bar) return null;
    return {
      window: { width: innerWidth, height: innerHeight },
      // A scroll bar would take width away from the picture.
      clientWidth: document.documentElement.clientWidth,
      scrolled: scrollY,
      ratio: devicePixelRatio,
      canvas: { ...box(canvas), pixels: canvas.width, rows: canvas.height },
      bar: box(bar),
      menu: menu && box(menu),
      // Whatever MENU must stay clear of: the clock and, when one is open, the card.
      covered: [bar, ...document.querySelectorAll('.above > *')].map(box),
      buttons: [...document.querySelectorAll('.timerbar button')].map(box),
      text: [...document.querySelectorAll('.timerbar :is(button, h2, p)')].map((e) =>
        parseFloat(getComputedStyle(e).fontSize),
      ),
    };
  });
  if (!found) throw new Error('No house or no timer bar.');
  const { window: size, canvas, bar, ratio } = found;
  expect(found.clientWidth).toBe(size.width);
  expect(found.scrolled).toBe(0);

  // Whole screen pixels for every drawn pixel, and the whole window covered.
  const view = viewFor(Math.round(size.width * ratio), Math.round(size.height * ratio), 'page');
  expect([canvas.pixels, canvas.rows]).toEqual([view.width, view.height]);
  expect(canvas.width * ratio).toBeCloseTo(view.width * view.scale, 0);
  expect(canvas.height * ratio).toBeCloseTo(view.height * view.scale, 0);
  expect([canvas.left, canvas.top]).toEqual([0, 0]);
  expect(canvas.right).toBeGreaterThanOrEqual(size.width - 0.5);
  expect(canvas.bottom).toBeGreaterThanOrEqual(size.height - 0.5);

  const { menu } = found;
  if (!menu) throw new Error('No MENU.');
  for (const other of found.covered) {
    const apart =
      menu.bottom <= other.top ||
      menu.top >= other.bottom ||
      menu.right <= other.left ||
      menu.left >= other.right;
    expect(apart).toBe(true);
  }
  expect(found.buttons.length).toBeGreaterThan(0);
  for (const element of [bar, menu, ...found.buttons]) {
    expect(element.left).toBeGreaterThanOrEqual(0);
    expect(element.top).toBeGreaterThanOrEqual(0);
    expect(element.right).toBeLessThanOrEqual(size.width);
    expect(element.bottom).toBeLessThanOrEqual(size.height);
  }
  for (const fontSize of found.text) expect(fontSize).toBeGreaterThanOrEqual(16);
  // The bar stays below the couple.
  expect(bar.top).toBeGreaterThanOrEqual(((FLOOR - view.top) * view.scale) / ratio);
}

/** MENU leads to the panel below, by mouse and by keyboard, and back again. */
async function menu(page: Page) {
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const scrolled = () => page.evaluate(() => scrollY);
  await button('Menu').click();
  await expect(button('Back to the house')).toBeFocused();
  await expect(button('Back to the house')).toBeInViewport();
  await expect.poll(scrolled).toBeGreaterThan(0);
  await button('Back to the house').click();
  await expect(button('Menu')).toBeFocused();
  await expect.poll(scrolled).toBe(0);
  await page.keyboard.press('Enter');
  await expect(button('Back to the house')).toBeFocused();
  await expect.poll(scrolled).toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  await expect(button('Menu')).toBeFocused();
  await expect.poll(scrolled).toBe(0);
}

const SCREENS = [
  { width: 1280, height: 720, ratio: 1 },
  { width: 1366, height: 768, ratio: 1 },
  { width: 1920, height: 944, ratio: 1 },
  { width: 2560, height: 1440, ratio: 1 },
  { width: 1280, height: 629, ratio: 1.5 },
  { width: 1280, height: 593, ratio: 1.5 },
  { width: 640, height: 629, ratio: 1.5 },
  { width: 390, height: 844, ratio: 3 },
];

for (const { width, height, ratio } of SCREENS) {
  test.describe(`${width} x ${height} at ${ratio}`, () => {
    test.use({ viewport: { width, height }, deviceScaleFactor: ratio });

    test('the house fills the window and the timer bar fits in it', async ({ page }) => {
      // Every break brings a check-in.
      await page.addInitScript(() => {
        const original = crypto.getRandomValues.bind(crypto);
        crypto.getRandomValues = ((array: Parameters<typeof original>[0]) => {
          if (!(array instanceof Uint32Array) || array.length !== 1) return original(array);
          array[0] = 0;
          return array;
        }) as typeof crypto.getRandomValues;
      });
      await page.clock.install({ time: new Date(2026, 0, 15, 9) });
      await page.goto('/');
      const button = (name: string) => page.getByRole('button', { name, exact: true });
      await expect(button('Start focus')).toBeVisible();
      await check(page);
      await menu(page);
      // The settings below the first screen would open a floating window.
      await page.getByText('Open the floating window when I start').click();
      await page.evaluate(() => scrollTo(0, 0));
      await button('Start focus').click();
      await expect(page.getByRole('timer')).toBeVisible();
      await check(page);
      // In the last five minutes all buttons of a round are there.
      await page.clock.fastForward('20:00');
      await expect(button('5 more minutes')).toBeVisible();
      await check(page);
      await page.clock.fastForward('05:00');
      await expect(page.getByRole('region', { name: 'Check-in' })).toBeVisible();
      await check(page);
      await button('I’m anxious now').click();
      await expect(button('Menu')).toHaveCount(0);
    });
  });
}

test('the house is drawn again at once when the window changes size', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Start focus' })).toBeVisible();
  const empty = () =>
    page.evaluate(() => {
      const canvas = document.querySelector<HTMLCanvasElement>('canvas.room');
      const g = canvas?.getContext('2d');
      if (!canvas || !g) return true;
      return g.getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data[3] === 0;
    });
  await expect.poll(empty).toBe(false);
  // Looked at in the same frame as the new size, before the next timed picture.
  const blank = page.evaluate(
    () =>
      new Promise<boolean>((resolve) => {
        const canvas = document.querySelector<HTMLCanvasElement>('canvas.room');
        const frame = canvas?.parentElement;
        const g = canvas?.getContext('2d');
        if (!canvas || !frame || !g) return resolve(true);
        const before = frame.clientWidth;
        new ResizeObserver(() => {
          // The first report is of the old size, unless the new one is already there.
          if (frame.clientWidth === before) return;
          resolve(g.getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data[3] === 0);
        }).observe(frame);
      }),
  );
  await page.setViewportSize({ width: 900, height: 600 });
  expect(await blank).toBe(false);
});
