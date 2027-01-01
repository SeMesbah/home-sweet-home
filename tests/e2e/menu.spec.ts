import { expect, test, type Locator, type Page } from '@playwright/test';
import { choose, closePanel, openMenu, openSettings, withoutFloatingWindow } from './panels.ts';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const heading = (page: Page) => page.getByRole('heading', { level: 2 });
const panels = (page: Page) => page.getByRole('dialog');

/** Presses Tab until the button has the focus, as somebody without a mouse would. */
async function tabTo(page: Page, target: Locator) {
  for (let i = 0; i < 20; i++) {
    if (await target.evaluate((e) => e === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error('The Tab key never got there.');
}

async function begin(page: Page, isPhone = false) {
  await page.clock.install({ time: new Date(2026, 0, 15, 9) });
  await page.goto('/');
  // Phones have none.
  if (!isPhone) await withoutFloatingWindow(page);
  await button(page, 'Start focus').click();
  await expect(heading(page)).toHaveText('Focus');
}

test('everything works with the keyboard alone', async ({ page }) => {
  await page.goto('/');
  await tabTo(page, button(page, 'Settings'));
  await page.keyboard.press('Enter');
  const settings = page.getByRole('dialog', { name: 'Settings' });
  const tab = (name: string) => settings.getByRole('tab', { name });
  await expect(tab('Sound')).toBeFocused();
  // From the last control Tab goes back to the first, never to the page behind.
  await page.keyboard.press('Shift+Tab');
  await expect(settings.getByRole('button', { name: 'Close' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(tab('Sound')).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(tab('Alerts')).toBeFocused();
  await expect(tab('Alerts')).toHaveAttribute('aria-selected', 'true');
  await tabTo(page, settings.getByRole('checkbox'));
  await page.keyboard.press('Space');
  await expect(settings.getByRole('checkbox')).not.toBeChecked();
  await page.keyboard.press('Escape');
  await expect(panels(page)).toHaveCount(0);
  await expect(button(page, 'Settings')).toBeFocused();

  await tabTo(page, button(page, 'Start focus'));
  await page.keyboard.press('Enter');
  await expect(heading(page)).toHaveText('Focus');
  await tabTo(page, button(page, 'Pause'));
  await page.keyboard.press('Space');
  await expect(heading(page)).toHaveText('Paused');
  await page.keyboard.press('Space');
  await expect(heading(page)).toHaveText('Focus');

  // The other way round the page, back to MENU.
  await tabTo(page, button(page, 'Menu'));
  await page.keyboard.press('Enter');
  const menu = page.getByRole('dialog', { name: 'Menu' });
  await expect(menu.getByRole('button', { name: 'Continue' })).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(menu.getByRole('button', { name: 'End session' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(menu.getByRole('button', { name: 'I’m anxious now' })).toBeFocused();
  await page.keyboard.press('Home');
  await page.keyboard.press('Enter');
  await expect(panels(page)).toHaveCount(0);
  await expect(button(page, 'Menu')).toBeFocused();

  await tabTo(page, button(page, 'Settings'));
  await page.keyboard.press('Enter');
  await page.keyboard.press('Home');
  await tabTo(page, settings.getByRole('radio', { name: 'Rainy library' }));
  await page.keyboard.press('ArrowRight');
  await expect(settings.getByRole('radio', { name: 'Steady calm' }).first()).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(button(page, 'Settings')).toBeFocused();
});

test('one panel at a time, and the focus goes back to its button', async ({ page }) => {
  await page.goto('/');
  await openMenu(page);
  await button(page, 'Settings').click();
  await expect(panels(page)).toHaveCount(1);
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
  await button(page, 'Menu').click();
  await expect(panels(page)).toHaveCount(1);
  await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible();
  // A second click on its button, a click beside it, and one on the timer behind it.
  await button(page, 'Menu').click();
  await expect(panels(page)).toHaveCount(0);
  await expect(button(page, 'Menu')).toBeFocused();
  await openSettings(page, 'Room');
  await page.mouse.click(40, 300);
  await expect(panels(page)).toHaveCount(0);
  await expect(button(page, 'Settings')).toBeFocused();
  await openMenu(page);
  const start = await button(page, 'Start focus').boundingBox();
  await page.mouse.click((start?.x ?? 0) + 10, (start?.y ?? 0) + 10);
  await expect(panels(page)).toHaveCount(0);
  await expect(button(page, 'Start focus')).toBeVisible();
  // The settings open again where they were left.
  await button(page, 'Settings').click();
  await expect(page.getByRole('tab', { name: 'Room' })).toBeFocused();
});

test('a new preset keeps the pulse, and a change applies at once', async ({ page }) => {
  await page.goto('/');
  await openSettings(page, 'Sound');
  const work = page.getByRole('group', { name: 'Sound while you focus' });
  await work.getByText('Adjust the mix').click();
  await work.getByRole('checkbox', { name: 'Focus pulse' }).check();
  await work.getByText('Fireside', { exact: true }).click();
  await expect(work.getByRole('checkbox', { name: 'Focus pulse' })).toBeChecked();
  await openSettings(page, 'Rhythm');
  await page.getByText('50 / 10', { exact: true }).click();
  await expect(page.locator('.rhythm')).toHaveText('50 / 10');
});

test('the F key fills the screen, but not while typing or with other keys', async ({ page }) => {
  await page.goto('/');
  await expect(button(page, 'Start focus')).toBeVisible();
  const full = () => page.evaluate(() => document.fullscreenElement !== null);
  for (const keys of ['Control+f', 'Alt+f', 'Shift+F', 'Meta+f']) await page.keyboard.press(keys);
  await openSettings(page, 'Rhythm');
  await page.getByText('Custom', { exact: true }).click();
  await page.getByLabel('Focus minutes').focus();
  await page.keyboard.press('f');
  await page.waitForTimeout(300);
  expect(await full()).toBe(false);
  await closePanel(page);
  await page.keyboard.press('f');
  await expect.poll(full).toBe(true);
  // Leaving the full screen closes an open panel with it.
  const menu = await openMenu(page);
  await expect(menu.getByRole('button', { name: 'Leave full screen' })).toBeVisible();
  await page.keyboard.press('f');
  await expect.poll(full).toBe(false);
  await expect(panels(page)).toHaveCount(0);
  await choose(page, 'Full screen');
  await expect.poll(full).toBe(true);
});

test('an app that holds its window is told what to do with it', async ({ page }) => {
  await page.addInitScript(() => {
    const told: string[] = [];
    Object.assign(window, { told });
    window.sweetHome = { holdsWindow: true, post: (message) => told.push(message) };
  });
  await page.goto('/');
  await expect(button(page, 'Start focus')).toBeVisible();
  const told = () =>
    page.evaluate(() =>
      (window as unknown as { told: string[] }).told
        .splice(0)
        .map((message) => (JSON.parse(message) as { change?: string }).change),
    );
  const fills = (detail: boolean) =>
    page.evaluate((d) => dispatchEvent(new CustomEvent('sweethome:screen', { detail: d })), detail);

  await fills(true);
  let menu = await openMenu(page);
  await expect(menu.getByRole('button', { name: 'Leave full screen' })).toBeVisible();
  // Esc is only for the menu here, and never brings the title bar back.
  await page.keyboard.press('Escape');
  await expect(panels(page)).toHaveCount(0);
  expect(await told()).toEqual([]);
  await choose(page, 'Minimise');
  await choose(page, 'Close the app');
  await page.keyboard.press('f');
  expect(await told()).toEqual(['minimise', 'close', 'fullScreen']);
  expect(await page.evaluate(() => document.fullscreenElement)).toBeNull();

  // With a title bar its own buttons are enough.
  await fills(false);
  menu = await openMenu(page);
  await expect(menu.getByRole('button', { name: 'Full screen', exact: true })).toBeVisible();
  await expect(menu.getByRole('button', { name: 'Minimise' })).toHaveCount(0);
  await expect(menu.getByRole('button', { name: 'Close the app' })).toHaveCount(0);
});

test('without full screen in the browser there is no entry for it', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(document, 'fullscreenEnabled', { get: () => false }),
  );
  await page.goto('/');
  const menu = await openMenu(page);
  await expect(menu.getByRole('button', { name: 'Support' })).toBeVisible();
  await expect(menu.getByRole('button', { name: 'Full screen' })).toHaveCount(0);
});

/** What can really be seen of something: its opacity times that of everything around it. */
const seen = (target: Locator) =>
  target.evaluate((element) => {
    let opacity = 1;
    for (let e: Element | null = element; e; e = e.parentElement)
      opacity *= Number(getComputedStyle(e).opacity);
    return opacity;
  });

for (const width of [1280, 813]) {
  test(`the buttons hide while you work and return, ${width} wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 720 });
    await begin(page);
    const names = ['Menu', 'Settings', 'Pause', 'Reset', 'Rest now', 'I’m anxious now'];
    const all = async (opacity: number) => {
      for (const name of names) await expect.poll(() => seen(button(page, name))).toBe(opacity);
      expect(await seen(page.getByRole('timer'))).toBe(1);
    };
    await page.mouse.move(300, 200);
    // The clock of the page also runs on by itself, so this stays well below the 4 seconds.
    await page.clock.runFor(1500);
    await all(1);
    await page.clock.runFor(4000);
    await all(0);
    await page.mouse.move(310, 200);
    await all(1);

    // A key brings them back too, and the Tab key finds them. A focused button stays.
    await page.clock.runFor(5000);
    await all(0);
    await page.keyboard.press('Shift');
    await all(1);
    await tabTo(page, button(page, 'Pause'));
    await page.clock.runFor(9000);
    await all(1);

    // Paused, hovered, or behind an open panel nothing hides.
    await button(page, 'Pause').click();
    await page.mouse.move(300, 200);
    await page.clock.runFor(9000);
    names[2] = 'Resume';
    await all(1);
    await button(page, 'Resume').click();
    names[2] = 'Pause';
    await page.clock.runFor(9000);
    await all(1);
    await openMenu(page);
    await page.mouse.move(300, 200);
    await page.clock.runFor(9000);
    expect(await seen(button(page, 'Menu'))).toBe(1);
  });
}

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test('the tap that brings the buttons back does not press one', async ({ page }) => {
    await begin(page, true);
    await page.touchscreen.tap(200, 300);
    await page.clock.runFor(5000);
    await expect.poll(() => seen(button(page, 'Rest now'))).toBe(0);
    const box = await button(page, 'Rest now').boundingBox();
    const tap = () => page.touchscreen.tap((box?.x ?? 0) + 20, (box?.y ?? 0) + 15);
    await tap();
    await expect.poll(() => seen(button(page, 'Rest now'))).toBe(1);
    await expect(heading(page)).toHaveText('Focus');
    await tap();
    await expect(heading(page)).toHaveText('Break');
  });
});

test('a check-in waits until the panel is closed, a message does not', async ({ page }) => {
  // Every break brings a check-in.
  await page.addInitScript(() => {
    const original = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = ((array: Parameters<typeof original>[0]) => {
      if (!(array instanceof Uint32Array) || array.length !== 1) return original(array);
      array[0] = 0;
      return array;
    }) as typeof crypto.getRandomValues;
  });
  await begin(page);
  const card = page.getByRole('region', { name: 'Check-in' });
  const menu = await openMenu(page);
  await page.clock.fastForward('25:00');
  await expect(heading(page)).toHaveText('Break');
  await expect(menu).toBeVisible();
  await expect(card).toHaveCount(0);
  await closePanel(page);
  await expect(card).toBeVisible();
  // It also waits when the panel opens over it.
  await openSettings(page, 'Room');
  await expect(card).toHaveCount(0);
  await closePanel(page);
  await expect(card).toBeVisible();

  await openMenu(page);
  await page.keyboard.press('End');
  await expect(menu.getByRole('button', { name: 'End session' })).toBeFocused();
  await page.clock.fastForward('02:00:00');
  await expect(page.getByText('Your device was asleep')).toBeVisible();
  await expect(menu).toBeVisible();
  // The chosen entry is gone with the session, but the keys still work in the menu.
  await expect(menu.getByRole('button', { name: 'End session' })).toHaveCount(0);
  await page.keyboard.press('Tab');
  expect(await menu.evaluate((e) => e.contains(document.activeElement))).toBe(true);
  await page.getByRole('button', { name: 'OK', exact: true }).click();
  await expect(menu).toBeVisible();
  await expect(page.getByText('Your device was asleep')).toHaveCount(0);
});

test('in a long break the menu offers calm in two ways', async ({ page }) => {
  await begin(page);
  for (let round = 1; round < 4; round++) {
    await button(page, 'Rest now').click();
    await button(page, 'Skip break').click();
  }
  await button(page, 'Rest now').click();
  await expect(heading(page)).toHaveText('Long break');
  const menu = await openMenu(page);
  await expect(menu.getByRole('button').nth(1)).toHaveText('I’m anxious now');
  await expect(menu.getByRole('button').nth(2)).toHaveText('Breathe with me');
  await menu.getByRole('button', { name: 'Breathe with me' }).click();
  await expect(page.getByText('Breathe in through your nose')).toBeVisible();
  await expect(panels(page)).toHaveCount(0);
  await button(page, 'Close').click();
  // Closed for good: nothing opens again by itself after the breathing.
  await expect(panels(page)).toHaveCount(0);
  await choose(page, 'Support');
  await expect(page.getByRole('heading', { name: 'If things feel too heavy' })).toBeVisible();
});

test('a change that cannot be saved is said, and stays said until OK', async ({ page }) => {
  // The database can still be read, but refuses everything that is written.
  await page.addInitScript(() => {
    const refuse = () => {
      throw new DOMException('No room.', 'QuotaExceededError');
    };
    IDBObjectStore.prototype.put = refuse;
    IDBObjectStore.prototype.add = refuse;
  });
  await page.clock.install({ time: new Date(2026, 0, 15, 9) });
  await page.goto('/');
  const message = page.getByRole('status').filter({ hasText: 'could not be saved' });
  await expect(button(page, 'Start focus')).toBeVisible();
  await expect(message).toHaveCount(0);
  await openSettings(page, 'Rhythm');
  await page.getByText('50 / 10', { exact: true }).click();
  await expect(message).toBeVisible();
  await closePanel(page);
  await page.clock.fastForward('10:00');
  await expect(message).toBeVisible();
  await message.getByRole('button', { name: 'OK' }).click();
  await expect(message).toHaveCount(0);
});

test('choosing a sound far down the list leaves everything in its place', async ({ page }) => {
  await page.goto('/');
  const settings = await openSettings(page, 'Sound');
  for (const mix of await settings.getByText('Adjust the mix').all()) await mix.click();
  const rest = settings.getByRole('group', { name: 'Sound while you rest' });
  const home = page.getByRole('main');
  for (const name of ['White', 'Pink', 'In the garden', 'Big crackling fire']) {
    const choice = rest.getByRole('radio', { name, exact: true });
    await rest.getByText(name, { exact: true }).click();
    await expect(choice).toBeChecked();
    await expect(choice).toBeInViewport();
    expect(await home.evaluate((e) => e.scrollTop)).toBe(0);
  }
  await page.keyboard.press('ArrowRight');
  await expect(rest.getByRole('radio', { name: 'Glowing embers' })).toBeChecked();
  expect(await home.evaluate((e) => e.scrollTop)).toBe(0);
  await expect(settings.getByRole('button', { name: 'Close' })).toBeInViewport();
});
