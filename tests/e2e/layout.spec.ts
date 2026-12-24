import { expect, test, type Page } from '@playwright/test';
import { viewFor } from '../../src/scene/view.ts';
import { choose, closePanel, openMenu, openSettings, withoutFloatingWindow } from './panels.ts';

/** The row of the drawn floor under the couple. */
const FLOOR = 212;

/** Nothing lies outside the window, and no script or key can move the page either. */
async function neverScrolls(page: Page) {
  const moved = await page.evaluate(() => {
    scrollTo(0, 1000);
    const { scrollHeight, scrollWidth } = document.documentElement;
    return { by: scrollY, high: scrollHeight - innerHeight, wide: scrollWidth - innerWidth };
  });
  expect(moved.by).toBe(0);
  expect(moved.high).toBeLessThanOrEqual(0);
  expect(moved.wide).toBeLessThanOrEqual(0);
}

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
    if (!canvas || !bar) return null;
    return {
      window: { width: innerWidth, height: innerHeight },
      // A scroll bar would take width away from the picture.
      clientWidth: document.documentElement.clientWidth,
      ratio: devicePixelRatio,
      canvas: { ...box(canvas), pixels: canvas.width, rows: canvas.height },
      bar: box(bar),
      corner: [...document.querySelectorAll('.corner button')].map(box),
      // Whatever MENU and SETTINGS must stay clear of: the clock and, when one is open, the card.
      covered: [bar, ...document.querySelectorAll('.above > *')].map(box),
      // Every button that can be reached without a panel, and the clock itself.
      buttons: [
        ...document.querySelectorAll('.corner button, .timerbar button, .above button'),
        ...document.querySelectorAll('[role=timer]'),
      ]
        .filter((e) => e.checkVisibility())
        .map(box),
      text: [...document.querySelectorAll('.timerbar :is(button, h2, p)')].map((e) =>
        parseFloat(getComputedStyle(e).fontSize),
      ),
    };
  });
  if (!found) throw new Error('No house or no timer bar.');
  const { window: size, canvas, bar, ratio } = found;
  expect(found.clientWidth).toBe(size.width);
  await neverScrolls(page);

  // Whole screen pixels for every drawn pixel, and the whole window covered.
  const view = viewFor(Math.round(size.width * ratio), Math.round(size.height * ratio), 'page');
  expect([canvas.pixels, canvas.rows]).toEqual([view.width, view.height]);
  expect(canvas.width * ratio).toBeCloseTo(view.width * view.scale, 0);
  expect(canvas.height * ratio).toBeCloseTo(view.height * view.scale, 0);
  expect([canvas.left, canvas.top]).toEqual([0, 0]);
  expect(canvas.right).toBeGreaterThanOrEqual(size.width - 0.5);
  expect(canvas.bottom).toBeGreaterThanOrEqual(size.height - 0.5);

  expect(found.corner.length).toBe(2);
  for (const opener of found.corner) {
    for (const other of found.covered) {
      const apart =
        opener.bottom <= other.top ||
        opener.top >= other.bottom ||
        opener.right <= other.left ||
        opener.left >= other.right;
      expect(apart).toBe(true);
    }
  }
  expect(found.buttons.length).toBeGreaterThan(0);
  for (const element of [bar, ...found.buttons]) {
    expect(element.left).toBeGreaterThanOrEqual(0);
    expect(element.top).toBeGreaterThanOrEqual(0);
    expect(element.right).toBeLessThanOrEqual(size.width);
    expect(element.bottom).toBeLessThanOrEqual(size.height);
  }
  for (const fontSize of found.text) expect(fontSize).toBeGreaterThanOrEqual(16);
  // The bar stays below the couple.
  expect(bar.top).toBeGreaterThanOrEqual(((FLOOR - view.top) * view.scale) / ratio);
}

/** An open panel lies inside the window, over no part of the clock, and hides none of its buttons. */
async function checkPanel(page: Page, mayScroll: boolean) {
  await neverScrolls(page);
  const outside = await page.evaluate(() => {
    const panel = document.querySelector('[role=dialog]');
    const bar = document.querySelector('.timerbar .bar');
    if (!panel || !bar) return ['no panel or no bar'];
    // Without the frame, which is drawn 8 pixels around it.
    const frame = panel.getBoundingClientRect();
    const wrong: string[] = [];
    if (frame.left < 8 || frame.top < 8 || frame.right > innerWidth - 8) wrong.push('frame');
    if (frame.bottom + 8 > bar.getBoundingClientRect().top) wrong.push('covers the clock');
    for (const control of panel.querySelectorAll('button, input, summary')) {
      if (!control.checkVisibility()) continue;
      // What a scroll box holds back can be reached by scrolling.
      const { left, right, top, bottom } = control.getBoundingClientRect();
      const name = control.textContent || control.getAttribute('aria-label') || control.tagName;
      if (left < frame.left || right > frame.right) wrong.push(`${name} is cut at the side`);
      const box = control.closest('[role=tabpanel], .sheet-body') ?? panel;
      const scrolls = box.scrollHeight > box.clientHeight;
      // Half a pixel is rounding.
      const above = frame.top - top > 0.5;
      const below = bottom - frame.bottom > 0.5;
      if (!scrolls && (above || below)) wrong.push(`${name} is cut`);
    }
    return wrong;
  });
  expect(outside).toEqual([]);
  if (mayScroll) return;
  const scrolls = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('[role=dialog], [role=tabpanel]')].some(
        (box) => box.scrollHeight > box.clientHeight,
      ),
    );
  expect(await scrolls()).toBe(false);
}

async function panels(page: Page, mayScroll: boolean) {
  await openMenu(page);
  await checkPanel(page, mayScroll);
  await closePanel(page);
  for (const tab of ['Sound', 'Rhythm', 'Room', 'Check-ins', 'Alerts'] as const) {
    await openSettings(page, tab);
    await checkPanel(page, mayScroll);
  }
  await closePanel(page);
  // The large panels scroll inside themselves at every size.
  for (const entry of ['Looking back', 'Support']) {
    await choose(page, entry);
    await expect(page.locator('.sheet-body').first()).toBeVisible();
    await checkPanel(page, true);
    await closePanel(page);
  }
}

const SCREENS = [
  { width: 1280, height: 720, ratio: 1 },
  { width: 1366, height: 768, ratio: 1 },
  { width: 1920, height: 944, ratio: 1 },
  { width: 2560, height: 1440, ratio: 1 },
  { width: 1280, height: 620, ratio: 1 },
  { width: 1280, height: 629, ratio: 1.5 },
  { width: 1280, height: 593, ratio: 1.5 },
  { width: 813, height: 914, ratio: 1 },
  { width: 640, height: 629, ratio: 1.5 },
  // as narrow as a phone, but with a mouse: nothing is turned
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
      // Low and narrow windows may scroll inside a panel. From 1280 x 620 on nothing does.
      const mayScroll = width < 800 || height < 620;
      await panels(page, mayScroll);
      await withoutFloatingWindow(page);
      await button('Start focus').click();
      await expect(page.getByRole('timer')).toBeVisible();
      await check(page);
      // In the last five minutes all buttons of a round are there.
      await page.clock.fastForward('20:00');
      await expect(button('5 more minutes')).toBeVisible();
      await check(page);
      await openMenu(page);
      await checkPanel(page, mayScroll);
      await closePanel(page);
      await page.clock.fastForward('05:00');
      await expect(page.getByRole('region', { name: 'Check-in' })).toBeVisible();
      await check(page);
      if (width === 813) {
        // There is earth enough here for a question that covers nobody.
        const card = await page.getByRole('region', { name: 'Check-in' }).boundingBox();
        const view = viewFor(width, height, 'page');
        expect(card?.y).toBeGreaterThanOrEqual((FLOOR - view.top) * view.scale);
      }
      await button('I’m anxious now').click();
      await expect(button('Menu')).toHaveCount(0);
      await expect(button('Settings')).toHaveCount(0);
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
