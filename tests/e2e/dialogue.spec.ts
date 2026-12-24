/** The box in which the cat asks, the large panels, and the things in the house. */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { viewFor } from '../../src/scene/view.ts';
import { HALL } from '../../src/ui/game/houseData.ts';
import { choose, withoutFloatingWindow } from './panels.ts';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const card = (page: Page) => page.getByRole('region', { name: 'Check-in' });
const dialog = (page: Page, name: string) => page.getByRole('dialog', { name, exact: true });
const focused = (page: Page) => page.evaluate(() => document.activeElement?.textContent ?? '');

/** A round with a check-in in its break. */
async function inBreak(page: Page) {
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
  await withoutFloatingWindow(page);
  await button(page, 'Start focus').click();
  await page.clock.fastForward('25:00');
  await expect(card(page)).toBeVisible();
}

test('a question takes no focus, arrows only move, and Esc does not close it', async ({ page }) => {
  await inBreak(page);
  expect(await page.evaluate(() => document.activeElement?.closest('.dialogue'))).toBeNull();
  await page.keyboard.press('Escape');
  await expect(card(page)).toBeVisible();
  const heading = card(page).getByRole('heading');
  await button(page, '4').focus();
  await page.keyboard.press('ArrowRight');
  await expect(button(page, '5')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowLeft');
  await expect(button(page, '5')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(heading).toHaveText('How anxious do you feel?');
  await page.keyboard.press('Enter');
  await expect(heading).toHaveText('How much energy do you have?');
});

test('a whole check-in can be logged with the keyboard alone', async ({ page }) => {
  await inBreak(page);
  const heading = card(page).getByRole('heading');
  const reach = async (target: Locator) => {
    for (let i = 0; i < 40; i++) {
      if (await target.evaluate((e) => e === document.activeElement)) return;
      await page.keyboard.press('Tab');
    }
    throw new Error('The Tab key never got there.');
  };
  const inCard = (name: string) => card(page).getByRole('button', { name, exact: true });
  for (const [question, answer] of [
    ['How anxious do you feel?', '4'],
    ['How much energy do you have?', '3'],
    ['How did you sleep last night?', '5'],
  ] as const) {
    await expect(heading).toHaveText(question);
    await reach(inCard(answer));
    await page.keyboard.press('Enter');
  }
  await reach(card(page).getByRole('textbox'));
  await page.keyboard.type('by keys');
  await reach(inCard('Done'));
  await page.keyboard.press('Enter');
  await expect(card(page)).toHaveCount(0);
});

test('Support opens over a question, and the question is still there', async ({ page }) => {
  await inBreak(page);
  const opener = card(page).getByRole('button', { name: 'Support' });
  await opener.click();
  await expect(dialog(page, 'Support')).toBeVisible();
  await expect(card(page)).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(card(page)).toBeVisible();
  await expect(opener).toBeFocused();
});

test('Support needs no network, and a missing file leaves no blank page', async ({ page }) => {
  await page.route(/\/Patterns-[^/]*\.js$/, (route) => route.abort());
  await page.clock.install({ time: new Date(2026, 0, 15, 9) });
  await page.goto('/');
  await withoutFloatingWindow(page);
  await button(page, 'Start focus').click();
  await choose(page, 'Looking back');
  const panel = dialog(page, 'Looking back');
  await expect(panel.getByRole('alert')).toContainText('Looking back could not be opened.');
  await expect(panel.getByRole('button', { name: 'Reload' })).toBeVisible();
  await expect(panel.getByRole('link', { name: '112' })).toBeVisible();
  const clock = page.getByRole('timer');
  const before = await clock.innerText();
  await page.clock.fastForward('00:10');
  await expect(clock).not.toHaveText(before);
  await page.keyboard.press('Escape');
  await expect(button(page, 'Menu')).toBeFocused();
  await page.context().setOffline(true);
  await choose(page, 'Support');
  await expect(dialog(page, 'Support').getByRole('link', { name: '112' })).toBeVisible();
});

const THINGS = [
  { name: 'Gramophone: sound', opens: 'Settings', chosen: 'Sound' },
  { name: 'Old computer: looking back', opens: 'Looking back', chosen: 'Close' },
  { name: 'Sit by the fire', opens: 'Menu', chosen: 'I’m anxious now' },
];

for (const { name, opens, chosen } of THINGS) {
  test(`${name} opens by mouse and by keyboard`, async ({ page }) => {
    await page.goto('/');
    const thing = button(page, name);
    await thing.click();
    await expect(dialog(page, opens)).toBeVisible();
    expect(await focused(page)).toContain(chosen);
    await expect(thing).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(thing).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(dialog(page, opens)).toBeVisible();
    // Nothing has started: the timer is still waiting.
    await expect(page.getByRole('timer')).toHaveCount(0);
  });
}

test('the things stay over their places and give way to a question', async ({ page }) => {
  await page.goto('/');
  const fire = button(page, 'Sit by the fire');
  const before = await fire.boundingBox();
  await page.setViewportSize({ width: 813, height: 914 });
  await expect.poll(async () => (await fire.boundingBox())?.width).not.toBe(before?.width);
  await expect(fire).toBeVisible();
  await button(page, 'I’m anxious now').click();
  await expect(fire).toHaveCount(0);
});

for (const { width, height } of [
  { width: 813, height: 914 },
  { width: 1280, height: 620 },
  { width: 1280, height: 720 },
  { width: 1920, height: 944 },
]) {
  test(`a question covers neither the couple nor the table, ${width} x ${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await inBreak(page);
    const view = viewFor(width, height, 'page');
    // The floor of the hall and the right end of the cat's table, on the page.
    const floor = (HALL.floor - view.top) * view.scale;
    const right = (HALL.right - view.left) * view.scale;
    await expect
      .poll(async () => {
        const box = await page.locator('.above .dialogue').boundingBox();
        return box !== null && (box.y >= floor || box.x >= right);
      })
      .toBe(true);
  });
}
