import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { choose } from './panels.ts';

/** Writes `days` days of entries straight into the app's database. Evenings are the worse time. */
async function seed(page: Page, days: number) {
  await page.evaluate(async (days) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('nook');
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    const tx = db.transaction(['sessions', 'checkins'], 'readwrite');
    for (let day = 0; day < days; day++) {
      for (const [i, hour] of [9, 13, 18].entries()) {
        const at = new Date();
        at.setDate(at.getDate() - day - 1);
        at.setHours(hour, 0, 0, 0);
        const time = at.getTime();
        const base = { createdAt: time, schemaVersion: 1 };
        tx.objectStore('sessions').put({
          ...base,
          id: crypto.randomUUID(),
          type: 'focus',
          round: 1,
          startedAt: time - 1_500_000,
          endedAt: time,
          plannedMs: 1_500_000,
          actualMs: 1_500_000,
          outcome: 'completed',
        });
        const anxiety = (hour === 18 ? 7 : 3) + ((day + i) % 2);
        const before = crypto.randomUUID();
        const entry = { ...base, pairId: null, energy: 3, extra: null, note: '=1+1' };
        tx.objectStore('checkins').put({ ...entry, id: before, moment: 'breakStart', anxiety });
        tx.objectStore('checkins').put({
          ...entry,
          id: crypto.randomUUID(),
          createdAt: time + 300_000,
          moment: 'breakEnd',
          pairId: before,
          anxiety: anxiety - 2,
        });
      }
    }
    await new Promise((resolve) => (tx.oncomplete = resolve));
    db.close();
  }, days);
}

async function open(page: Page, days = 0) {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Start focus' })).toBeVisible();
  if (days) await seed(page, days);
  await choose(page, 'Looking back');
  await expect(page.getByRole('heading', { name: 'Looking back' })).toBeVisible();
}

const section = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name }).click();

test('says kindly what is missing when there is nothing yet', async ({ page }) => {
  await open(page);
  await expect(page.getByText('No focus time yet.')).toBeVisible();
  await section(page, 'Patterns');
  await expect(page.getByText('5 more breaks with a check-in at both ends')).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('button', { name: 'Start focus' })).toBeVisible();
});

test('shows the week and the patterns, and turns check-ins off in one tap', async ({ page }) => {
  await open(page, 30);
  await expect(page.getByText(/You focused for 450 min on 6 days/)).toBeVisible();
  await page.getByRole('button', { name: 'Too much, turn them off' }).click();
  await expect(page.getByText('Check-ins are off.')).toBeVisible();
  await section(page, 'Patterns');
  await expect(page.getByText(/higher in the evening than at other times/)).toBeVisible();
  await expect(page.getByText(/lower at the end of a break/)).toBeVisible();
  await expect(page.getByText('Rests on 90 breaks')).toBeVisible();
});

test('starts a sound test and stops it', async ({ page }) => {
  await open(page);
  await section(page, 'Sound test');
  await expect(page.getByText('what you expect can influence your ratings')).toBeVisible();
  await page.getByRole('button', { name: 'Start the test' }).click();
  await expect(page.getByText('0 of 16 rounds rated')).toBeVisible();
  await page.getByRole('button', { name: 'Stop this test' }).click();
  await page.getByRole('button', { name: 'Yes, stop' }).click();
  await expect(page.getByText('Stopped after 0 ratings')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start a new test' })).toBeVisible();
});

test('exports, deletes after asking twice, and imports everything again', async ({ page }) => {
  await open(page, 10);
  await section(page, 'Your data');
  const save = async (button: string) => {
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: button }).click(),
    ]);
    return download.path();
  };
  const csv = await readFile(await save('Export check-ins (CSV)'), 'utf8');
  expect(csv).toContain(`"'=1+1"`);
  const backup = await save('Export everything');
  await expect(page.getByText(/Last backup:/)).toBeVisible();

  await page.getByRole('button', { name: 'Delete everything', exact: true }).click();
  await page.getByRole('button', { name: 'Keep my data' }).click();
  await page.getByRole('button', { name: 'Delete everything', exact: true }).click();
  await page.getByRole('button', { name: 'Yes, delete everything for good' }).click();
  await expect(page.getByText('Everything was deleted.')).toBeVisible();
  await expect(page.getByText('No backup yet.')).toBeVisible();

  const picker = page.getByLabel('Import a backup file');
  await picker.setInputFiles({
    name: 'other.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"hello":"world"}'),
  });
  await expect(page.getByText('This file is not a Home Sweet Home backup.')).toBeVisible();
  await picker.setInputFiles(backup);
  // 30 rounds and 60 check-ins.
  await expect(page.getByText('90 records added or updated.')).toBeVisible();
  await expect(page.getByText(/Last backup:/)).toBeVisible();
  await section(page, 'Patterns');
  await expect(page.getByText(/higher in the evening/)).toBeVisible();
});

test('lists crisis lines, keeps to the security rules and contacts nobody', async ({
  page,
  baseURL,
}) => {
  const problems: string[] = [];
  const outside: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(m.text());
  });
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('request', (r) => {
    if (!/^(blob|data):/.test(r.url()) && !r.url().startsWith(baseURL ?? '')) outside.push(r.url());
  });
  await open(page, 3);
  for (const name of ['Patterns', 'Sound test', 'Your data', 'Support']) await section(page, name);
  await expect(page.getByRole('heading', { name: 'If things feel too heavy' })).toBeVisible();
  await expect(page.getByText('no replacement for help from a person')).toBeVisible();
  await expect(page.getByRole('link', { name: '112' })).toBeVisible();
  const links = page.locator('a[target="_blank"]');
  expect(await links.count()).toBeGreaterThan(15);
  for (const link of await links.all())
    await expect(link).toHaveAttribute('rel', 'noreferrer noopener');
  await page.setViewportSize({ width: 360, height: 700 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  expect(problems).toEqual([]);
  expect(outside).toEqual([]);
});
