/** The time of day and the weather around the house. */
import { expect, test, type Page } from '@playwright/test';
import { closePanel, openSettings } from './panels.ts';

const room = (page: Page) => page.locator('canvas.room');

/** Clicks a choice on the Room tab and closes the panel. */
async function pick(page: Page, group: string, choice: string) {
  const settings = await openSettings(page, 'Room');
  await settings.getByRole('group', { name: group }).getByText(choice, { exact: true }).click();
  await closePanel(page);
}

/** The top left corner of the picture, where there is only sky and what falls from it. */
const sky = (page: Page) =>
  room(page).evaluate((canvas: HTMLCanvasElement) =>
    Array.from(canvas.getContext('2d')?.getImageData(0, 0, 80, 60).data ?? []),
  );

/** From 0 for black to 255 for white. */
async function brightness(page: Page) {
  const pixels = await sky(page);
  const colours = pixels.filter((_, i) => i % 4 !== 3);
  return colours.reduce((sum, v) => sum + v, 0) / (colours.length || 1);
}

test('day makes the sky bright, night dark, and the choice survives a reload', async ({ page }) => {
  await page.goto('/');
  await pick(page, 'Weather', 'Sunny');
  await pick(page, 'Time of day', 'Night');
  await expect(room(page)).toHaveAccessibleName(/^A storybook house at night, cut open/);
  await expect.poll(() => brightness(page)).toBeLessThan(90);
  await pick(page, 'Time of day', 'Day');
  await expect(room(page)).toHaveAccessibleName(/^A storybook house by day, cut open/);
  await expect.poll(() => brightness(page)).toBeGreaterThan(140);

  await page.reload();
  await expect.poll(() => brightness(page)).toBeGreaterThan(140);
  const settings = await openSettings(page, 'Room');
  await expect(settings.getByRole('radio', { name: 'Day', exact: true })).toBeChecked();
  await expect(settings.getByRole('radio', { name: 'Sunny' })).toBeChecked();
});

test('rain and snow change the picture, and stand still without movement', async ({ page }) => {
  await page.goto('/');
  const settings = await openSettings(page, 'Room');
  await settings.getByRole('group', { name: 'Movement in the room' }).getByText('Still').click();
  await closePanel(page);
  await pick(page, 'Time of day', 'Day');
  const seen: string[] = [];
  for (const [weather, told] of [
    ['Sunny', 'by day, cut open'],
    ['Rain', 'by day in the rain'],
    ['Snow', 'by day in falling snow'],
  ] as const) {
    await pick(page, 'Weather', weather);
    await expect(room(page)).toHaveAccessibleName(new RegExp(told));
    await expect.poll(async () => seen.includes((await sky(page)).join())).toBe(false);
    const first = (await sky(page)).join();
    // Longer than a still room waits between two pictures at the least.
    await page.waitForTimeout(2200);
    expect((await sky(page)).join()).toBe(first);
    seen.push(first);
  }
});

test('the sky follows the clock while the page stays open', async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 0, 15, 12) });
  await page.goto('/');
  await expect(room(page)).toHaveAccessibleName(/house by day/);
  await page.clock.fastForward('08:00:00');
  await expect(room(page)).toHaveAccessibleName(/house at night/);
});
