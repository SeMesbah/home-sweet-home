import { expect, test, type Page } from '@playwright/test';

const KEY = 'nook-checkin';

const card = (page: Page) => page.getByRole('region', { name: 'Check-in' });
const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).first();
/** A tap on a number of the question that is showing. */
const rate = (page: Page, value: string) =>
  card(page).getByRole('button', { name: value }).first().click();
const kept = (page: Page) => page.evaluate((key) => sessionStorage.getItem(key), KEY);
const question = (page: Page) => card(page).getByRole('heading', { level: 3 }).innerText();

/** Saves the settings before the app reads them: no floating window in these tests. */
const noFloatingWindow = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('nook');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const tx = request.result.transaction('settings', 'readwrite');
          tx.objectStore('settings').put({
            id: 'app',
            createdAt: 0,
            schemaVersion: 3,
            floatOnStart: false,
          });
          tx.oncomplete = () => {
            request.result.close();
            resolve();
          };
        };
      }),
  );

/** A break with its check-in open. */
async function inBreak(page: Page) {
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
  await expect(button(page, 'Start focus')).toBeVisible();
  await noFloatingWindow(page);
  await reload(page);
  await button(page, 'Start focus').click();
  await expect(page.getByRole('timer')).toBeVisible();
  await page.clock.fastForward('25:00');
  await expect(card(page)).toBeVisible();
}

async function reload(page: Page) {
  await page.reload();
  await expect(page.getByRole('button', { name: /^(Start focus|Skip break)$/ })).toBeVisible();
}

test('the open question is there again after a reload, until the break ends', async ({ page }) => {
  await inBreak(page);
  const first = await question(page);
  await rate(page, '3');
  await expect(card(page).getByRole('heading', { level: 3 })).not.toHaveText(first);
  const second = await question(page);
  await reload(page);
  await expect(card(page).getByRole('heading', { level: 3 })).toHaveText(second);

  await button(page, 'Skip break').click();
  await expect(card(page)).toHaveCount(0);
  expect(await kept(page)).toBeNull();
  await page.reload();
  await expect(page.getByRole('timer')).toBeVisible();
  await expect(card(page)).toHaveCount(0);
});

test('nothing is left after switching check-ins off', async ({ page }) => {
  await inBreak(page);
  expect(await kept(page)).not.toBeNull();
  await card(page).getByRole('button', { name: 'Pause check-ins' }).click();
  await expect(card(page)).toHaveCount(0);
  expect(await kept(page)).toBeNull();
});

test('a broken or a foreign draft is ignored', async ({ page }) => {
  await inBreak(page);
  for (const value of ['{"round":', null]) {
    // A draft of another break: right shape, wrong start.
    const stored =
      value ?? (await kept(page))?.replace(/"breakStartedAt":\d+/, '"breakStartedAt":1');
    await page.addInitScript(
      ([key, draft]) => {
        if (sessionStorage.getItem('planted') === draft) return;
        sessionStorage.setItem('planted', draft);
        sessionStorage.setItem(key, draft);
      },
      [KEY, stored ?? ''] as const,
    );
    await reload(page);
    await expect(card(page)).toHaveCount(0);
    expect(await kept(page)).toBeNull();
    // The next round of the loop needs a kept draft again.
    if (value !== null) {
      await button(page, 'Skip break').click();
      await page.clock.fastForward('25:00');
      await expect(card(page)).toBeVisible();
    }
  }
});

test('nothing is left after "Delete everything" and after an import', async ({ page }) => {
  await inBreak(page);
  const data = async () => {
    const patterns = page.getByRole('button', { name: 'Your patterns' });
    if (!(await patterns.isVisible())) await button(page, 'Menu').click();
    await patterns.click();
    await page
      .getByRole('navigation', { name: 'Sections' })
      .getByRole('button', { name: 'Your data' })
      .click();
  };
  await data();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export everything' }).click(),
  ]);
  const backup = await download.path();
  expect(await kept(page)).not.toBeNull();
  await page.getByLabel('Import a backup file').setInputFiles(backup);
  await expect(page.getByText(/added or updated/)).toBeVisible();
  expect(await kept(page)).toBeNull();

  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(card(page)).toHaveCount(0);
  await button(page, 'Skip break').click();
  await page.clock.fastForward('25:00');
  await expect(card(page)).toBeVisible();
  expect(await kept(page)).not.toBeNull();
  await data();
  await page.getByRole('button', { name: 'Delete everything', exact: true }).click();
  await page.getByRole('button', { name: 'Yes, delete everything for good' }).click();
  await expect(page.getByText('Everything was deleted.')).toBeVisible();
  expect(await kept(page)).toBeNull();
});
