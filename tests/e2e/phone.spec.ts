/** Phones: held upright the page lies turned by a quarter, held sideways it is upright. */
import { expect, test, type Page } from '@playwright/test';
import { viewFor } from '../../src/scene/view.ts';
import { choose, closePanel, openMenu, openSettings } from './panels.ts';

/** The row under the feet of the couple. */
const FLOOR = 212;
/** What phone.css keeps free under them. */
const FOOT = 48;
const FINGER = 44;

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const root = (page: Page) => page.locator('#root');

/** A break brings a check-in, and time stands still between the steps. */
async function begin(page: Page) {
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
  await expect(button(page, 'Start focus')).toBeVisible();
  await page.waitForFunction(
    () => document.querySelector<HTMLCanvasElement>('canvas.room')?.style.width,
  );
}

/** Where the page's own right side points on the screen. */
const pointsDown = (page: Page) =>
  root(page).evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).b === 1);

/** A finger on the screen, as the browser gets it from a real one. */
async function finger(page: Page, from: [number, number], to: [number, number]) {
  const cdp = await page.context().newCDPSession(page);
  const at = ([x, y]: [number, number]) => ({ touchPoints: [{ x, y }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', ...at(from) });
  const steps = 12;
  for (let i = 1; i <= steps; i++) {
    const x = from[0] + ((to[0] - from[0]) * i) / steps;
    const y = from[1] + ((to[1] - from[1]) * i) / steps;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', ...at([x, y]) });
    // At the pace of a hand: faster, and the browser has no time to scroll.
    await page.waitForTimeout(16);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

/** The house is sharp and fills the screen, and the clock leaves the couple free. */
async function checkHouse(page: Page) {
  const found = await page.evaluate(() => {
    const box = (e: Element) => e.getBoundingClientRect().toJSON() as DOMRect;
    const canvas = document.querySelector<HTMLCanvasElement>('canvas.room');
    const bar = document.querySelector<HTMLElement>('.timerbar .bar');
    const home = document.querySelector<HTMLElement>('.home');
    if (!canvas || !bar || !home) return null;
    // Sizes of the page itself, whichever way it lies.
    let top = 0;
    for (let e: HTMLElement | null = bar; e && e !== home; e = e.offsetParent as HTMLElement) {
      top += e.offsetTop;
    }
    return {
      page: { width: home.clientWidth, height: home.clientHeight },
      screen: { width: innerWidth, height: innerHeight },
      ratio: devicePixelRatio,
      canvas: box(canvas),
      pixels: [canvas.width, canvas.height],
      css: [parseFloat(canvas.style.width), parseFloat(canvas.style.height)] as const,
      barTop: top,
      scrolls: document.documentElement.scrollHeight - innerHeight,
    };
  });
  if (!found) throw new Error('No house or no timer bar.');
  const { page: size, screen, ratio, canvas } = found;
  expect(size.width).toBeGreaterThan(size.height);
  const [width, height] = [Math.round(size.width * ratio), Math.round(size.height * ratio)];
  const view = viewFor(width, height, 'page', undefined, FOOT * ratio);
  expect(found.pixels).toEqual([view.width, view.height]);
  expect(found.css[0] * ratio).toBeCloseTo(view.width * view.scale, 0);
  expect(found.css[1] * ratio).toBeCloseTo(view.height * view.scale, 0);
  // Never more than the tip of the roof is lost, and at most a little sky or earth is added.
  expect(view.top).toBeLessThanOrEqual(26);
  expect(canvas.left).toBeLessThanOrEqual(0.5);
  expect(canvas.top).toBeLessThanOrEqual(0.5);
  expect(canvas.right).toBeGreaterThanOrEqual(screen.width - 0.5);
  expect(canvas.bottom).toBeGreaterThanOrEqual(screen.height - 0.5);
  expect(found.barTop).toBeGreaterThanOrEqual(((FLOOR - view.top) * view.scale) / ratio - 0.5);
  expect(found.scrolls).toBeLessThanOrEqual(0);
}

/** Every button lies on the screen, is large enough for a finger, and is hit where it is seen. */
async function checkTargets(page: Page) {
  const wrong = await page.evaluate((least) => {
    const problems: string[] = [];
    const targets = document.querySelectorAll<HTMLElement>(
      'button, select, summary, input, .choices label > span',
    );
    for (const e of targets) {
      if (!e.checkVisibility({ visibilityProperty: true }) || e.closest('[inert]')) continue;
      // The round buttons are invisible: their label is what is pressed.
      if (e.matches('.choices input')) continue;
      const target = e.matches('.check input') ? (e.closest('label') ?? e) : e;
      // What a panel holds back is looked at where a finger would scroll it to.
      target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const { left, top, right, bottom, width, height } = target.getBoundingClientRect();
      const name = target.textContent || target.getAttribute('aria-label') || target.tagName;
      if (Math.min(width, height) < least - 0.1) problems.push(`${name}: ${width} x ${height}`);
      if (left < -0.5 || top < -0.5 || right > innerWidth + 0.5 || bottom > innerHeight + 0.5) {
        problems.push(`${name} is off the screen`);
      }
      const hit = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
      if (!hit || !(target.contains(hit) || hit.contains(target))) {
        problems.push(`${name} is covered by ${hit?.className}`);
      }
    }
    return problems;
  }, FINGER);
  expect(wrong).toEqual([]);
}

/** A panel drops down first. */
const landed = (page: Page) =>
  page.getByRole('dialog').evaluate(async (e) => {
    await Promise.all(e.getAnimations().map((animation) => animation.finished));
  });

/** The panel does not lie over the clock. */
async function checkPanel(page: Page) {
  await landed(page);
  const apart = await page.evaluate(() => {
    const panel = document.querySelector('[role=dialog]')?.getBoundingClientRect();
    const bar = document.querySelector('.timerbar .bar')?.getBoundingClientRect();
    if (!panel || !bar) return false;
    return (
      panel.right <= bar.left ||
      panel.left >= bar.right ||
      panel.bottom <= bar.top ||
      panel.top >= bar.bottom
    );
  });
  expect(apart).toBe(true);
  await checkTargets(page);
}

const PHONES = [
  { width: 390, height: 844, ratio: 3, turned: true },
  { width: 360, height: 800, ratio: 3, turned: true },
  // the bars of the browser show
  { width: 390, height: 664, ratio: 3, turned: true },
  { width: 360, height: 640, ratio: 3, turned: true },
  { width: 375, height: 553, ratio: 2, turned: true },
  // no whole number of screen pixels for each pixel of the page
  { width: 412, height: 915, ratio: 2.625, turned: true },
  { width: 844, height: 390, ratio: 3, turned: false },
  { width: 667, height: 375, ratio: 2, turned: false },
];

for (const { width, height, ratio, turned } of PHONES) {
  test.describe(`phone ${width} x ${height} at ${ratio}`, () => {
    test.use({
      viewport: { width, height },
      deviceScaleFactor: ratio,
      hasTouch: true,
      isMobile: true,
    });

    test(`${turned ? 'lies turned' : 'is upright'} and everything can be pressed`, async ({
      page,
    }) => {
      await begin(page);
      expect(await pointsDown(page)).toBe(turned);
      await checkHouse(page);
      await checkTargets(page);
      for (const tab of ['Sound', 'Rhythm', 'Room', 'Check-ins', 'Alerts'] as const) {
        const settings = await openSettings(page, tab);
        if (tab === 'Sound') await settings.locator('summary').first().tap();
        await checkPanel(page);
      }
      await closePanel(page);
      await button(page, 'Start focus').tap();
      await checkHouse(page);
      // In the last five minutes all buttons of a round are there.
      await page.clock.fastForward('20:00');
      await expect(button(page, '5 more minutes')).toBeVisible();
      await checkTargets(page);
      await openMenu(page);
      await checkPanel(page);
      await closePanel(page);
      for (const entry of ['Looking back', 'Support']) {
        await choose(page, entry);
        await expect(page.locator('.sheet-body').first()).toBeVisible();
        await checkPanel(page);
        await closePanel(page);
      }
      await page.clock.fastForward('05:00');
      await expect(page.getByRole('region', { name: 'Check-in' })).toBeVisible();
      await checkHouse(page);
      await checkTargets(page);
      await button(page, 'I’m anxious now').tap();
      await expect(button(page, 'Menu')).toHaveCount(0);
      await checkTargets(page);
      await button(page, 'I’m done').tap();
      await expect(button(page, 'Save')).toBeVisible();
      await checkTargets(page);
    });
  });
}

// An emulated screen rounds the picture to whole pixels of the page, a real one does not. So only
// sizes are looked at where the picture ends on such a pixel.
for (const { width, height, ratio } of [
  { width: 390, height: 844, ratio: 3 },
  { width: 360, height: 800, ratio: 3 },
  { width: 360, height: 640, ratio: 3 },
  { width: 375, height: 553, ratio: 2 },
]) {
  test.describe(`turned at ${width} x ${height}`, () => {
    test.use({
      viewport: { width, height },
      deviceScaleFactor: ratio,
      hasTouch: true,
      isMobile: true,
    });

    test('every pixel of the drawing is a sharp square on the screen', async ({ page }) => {
      await begin(page);
      // The picture stands still while it is looked at.
      await page.clock.pauseAt(new Date(2026, 0, 15, 9, 1));
      await page.waitForTimeout(300);
      await page.evaluate(() => {
        for (const e of document.querySelectorAll<HTMLElement>('.corner, .timerbar, .things')) {
          e.style.visibility = 'hidden';
        }
      });
      const screen = (await page.screenshot()).toString('base64');
      const blurred = await page.evaluate(async (base64) => {
        const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
        const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
        const shot = new OffscreenCanvas(image.width, image.height).getContext('2d');
        const canvas = document.querySelector<HTMLCanvasElement>('canvas.room');
        const g = canvas?.getContext('2d');
        if (!shot || !canvas || !g) return 'no picture';
        shot.drawImage(image, 0, 0);
        const seen = new Uint32Array(
          shot.getImageData(0, 0, image.width, image.height).data.buffer,
        );
        const drawn = new Uint32Array(
          g.getImageData(0, 0, canvas.width, canvas.height).data.buffer,
        );
        const scale = Math.round(
          (parseFloat(canvas.style.width) * devicePixelRatio) / canvas.width,
        );
        let wrong = 0;
        for (let y = 0; y < image.height; y++) {
          for (let x = 0; x < image.width; x++) {
            // Down the screen is to the right in the drawing, and to the left is down.
            const column = Math.floor(y / scale);
            const row = Math.floor((image.width - 1 - x) / scale);
            if (seen[y * image.width + x] !== drawn[row * canvas.width + column]) wrong++;
          }
        }
        return wrong;
      }, screen);
      expect(blurred).toBe(0);
    });
  });
}

test.describe('a phone', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    hasTouch: true,
    isMobile: true,
  });

  test('all buttons of a long break fit on the shortest phone', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 553 });
    await begin(page);
    await button(page, 'Start focus').tap();
    for (let round = 0; round < 3; round++) {
      await button(page, 'Rest now').tap();
      await button(page, 'Skip break').tap();
    }
    await button(page, 'Rest now').tap();
    await expect(button(page, 'Breathe with me')).toBeVisible();
    await checkTargets(page);
  });

  test('turning it keeps the session, and turns the page at once', async ({ page }) => {
    await begin(page);
    await button(page, 'Start focus').tap();
    await page.clock.fastForward('10:00');
    const clock = page.getByRole('timer');
    // A slow computer needs a few seconds for all this. A new session would show 25:00.
    const goesOn = /^(15:00|14:\d\d)$/;
    await expect(clock).toHaveText(goesOn);
    for (const [width, height, turned] of [
      [844, 390, false],
      [390, 844, true],
    ] as const) {
      await page.setViewportSize({ width, height });
      expect(await pointsDown(page)).toBe(turned);
      await expect(clock).toHaveText(goesOn);
      await checkHouse(page);
    }
    // An open panel stays open, too.
    await page.touchscreen.tap(195, 300);
    await openMenu(page);
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible();
    await checkPanel(page);
  });

  for (const [width, height] of [
    [390, 844],
    [844, 390],
  ] as const) {
    test(`a slider follows the finger, ${width} x ${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await begin(page);
      const settings = await openSettings(page, 'Sound');
      await landed(page);
      const slider = settings.getByRole('slider', { name: 'Volume' });
      const box = await slider.boundingBox();
      if (!box) throw new Error('No slider.');
      const long = Math.max(box.width, box.height);
      const place = (share: number): [number, number] => {
        const along = 6 + share * (long - 12);
        return width < height
          ? [box.x + box.width / 2, box.y + along]
          : [box.x + along, box.y + box.height / 2];
      };
      const value = async () => Number(await slider.inputValue());
      const before = await value();
      await finger(page, place(before / 100), place(0.8));
      expect(Math.abs((await value()) - 80)).toBeLessThanOrEqual(2);
      await finger(page, place(0.8), place(0.2));
      expect(Math.abs((await value()) - 20)).toBeLessThanOrEqual(2);
      // One tap goes there at once.
      await page.touchscreen.tap(...place(0.6));
      expect(Math.abs((await value()) - 60)).toBeLessThanOrEqual(2);
    });
  }

  test('a panel follows the finger in the direction one sees', async ({ page }) => {
    await begin(page);
    await openSettings(page, 'Sound');
    await landed(page);
    const panel = page.getByRole('tabpanel');
    const box = await panel.boundingBox();
    if (!box) throw new Error('No panel.');
    const y = box.y + box.height / 2;
    const top = () => panel.evaluate((e) => e.scrollTop);
    expect(await top()).toBe(0);
    // Up on the turned page is to the right on the screen.
    await finger(page, [box.x + 40, y], [box.x + box.width - 20, y]);
    await expect.poll(top).toBeGreaterThan(60);
    const reached = await top();
    // Along the lines of the text nothing moves.
    await finger(page, [box.x + 80, y], [box.x + 80, y - 200]);
    await expect.poll(top).toBeGreaterThanOrEqual(reached);
    await finger(page, [box.x + box.width - 20, y], [box.x + 40, y]);
    await expect.poll(top).toBeLessThan(reached);
    // Beginning on a slider, too.
    const slider = await page.getByRole('slider', { name: 'Volume' }).boundingBox();
    if (!slider) throw new Error('No slider.');
    const value = await page.getByRole('slider', { name: 'Volume' }).inputValue();
    const from = await top();
    const middle = slider.y + slider.height / 4;
    await finger(page, [slider.x + 10, middle], [slider.x + 110, middle]);
    await expect.poll(top).toBeGreaterThan(from);
    expect(await page.getByRole('slider', { name: 'Volume' }).inputValue()).toBe(value);
  });

  test('while someone types the page stands upright, and the next tap still lands', async ({
    page,
  }) => {
    await begin(page);
    await button(page, 'I’m anxious now').tap();
    await button(page, 'I’m done').tap();
    await button(page, '6').tap();
    const note = page.getByRole('textbox');
    await note.tap();
    await page.clock.runFor(300);
    expect(await pointsDown(page)).toBe(false);
    await expect(note).toBeFocused();
    await expect(note).toBeInViewport({ ratio: 1 });
    await page.keyboard.type('the exam');
    await checkTargets(page);
    await button(page, 'Save').tap();
    await expect(page.getByText('the exam')).toBeVisible();
    await page.clock.runFor(300);
    expect(await pointsDown(page)).toBe(true);
  });

  test('the field stays above the keyboard, and the page turns back when that is put away', async ({
    page,
  }) => {
    // A browser under test has no keyboard, so the visible part is made shorter here.
    await page.addInitScript(() => {
      const real = window.visualViewport;
      const seen = new EventTarget();
      Object.defineProperties(seen, {
        height: { get: () => (document.title === 'keyboard' ? 480 : real?.height) },
        offsetTop: { value: 0 },
        scale: { value: 1 },
      });
      Object.defineProperty(window, 'visualViewport', { value: seen });
    });
    const keyboard = (open: boolean) =>
      page.evaluate(
        (title) => {
          document.title = title;
          window.visualViewport?.dispatchEvent(new Event('resize'));
        },
        open ? 'keyboard' : '',
      );
    await begin(page);
    await button(page, 'I’m anxious now').tap();
    await button(page, 'I’m done').tap();
    const note = page.getByRole('textbox');
    await note.tap();
    await keyboard(true);
    await page.clock.runFor(300);
    const box = await note.boundingBox();
    expect(await pointsDown(page)).toBe(false);
    expect((box?.y ?? 999) + (box?.height ?? 0)).toBeLessThanOrEqual(480);
    await keyboard(false);
    await page.clock.runFor(300);
    expect(await pointsDown(page)).toBe(true);
    await expect(note).toBeVisible();
  });

  test('there is no floating window, and nothing asks for one', async ({ page }) => {
    await page.addInitScript(() => {
      const asked = {
        window: null,
        requestWindow: () => {
          document.documentElement.dataset['asked'] = '';
          return Promise.reject(new Error('refused'));
        },
      };
      Object.defineProperty(window, 'documentPictureInPicture', { value: asked });
    });
    await begin(page);
    const settings = await openSettings(page, 'Alerts');
    await expect(settings.getByText(/floating window/)).toHaveCount(0);
    await closePanel(page);
    await button(page, 'Start focus').tap();
    await expect(page.getByRole('timer')).toBeVisible();
    await expect(page.locator('html[data-asked]')).toHaveCount(0);
    const menu = await openMenu(page);
    await expect(menu.getByRole('button', { name: /floating/i })).toHaveCount(0);
  });
});
