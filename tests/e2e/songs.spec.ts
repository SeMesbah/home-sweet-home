import { expect, test, type Page } from '@playwright/test';
import type {} from '../../src/spike/main.ts';
import { mixOf } from '../../src/audio/mix.ts';
import { level, listenIn } from './listen.ts';
import { openSettings } from './panels.ts';

const SONGS = mixOf({ songs: 1 });

async function chooseSteadyCalm(page: Page) {
  await openSettings(page, 'Sound');
  const focus = page.getByRole('group', { name: 'Sound while you focus' });
  await focus.getByText('Steady calm').click();
  await expect(focus.getByRole('radio', { name: 'Steady calm' })).toBeChecked();
  return focus;
}

test.use({ viewport: { width: 1280, height: 620 } });

test('Steady calm can be chosen, is heard, loads its files only then, and is kept', async ({
  page,
}) => {
  const files: string[] = [];
  const answers: string[] = [];
  page.on('response', (answer) => {
    const file = /([a-z]+)-[^/]*\.bin$/.exec(answer.url())?.[1];
    if (!file) return;
    files.push(file);
    answers.push(`${answer.status()} ${answer.headers()['content-type']}`);
  });
  await listenIn(page);
  await page.goto('/');
  const focus = await chooseSteadyCalm(page);
  // Its description does not make the settings scroll.
  const panel = page.getByRole('tabpanel');
  expect(await panel.evaluate((box) => box.scrollHeight <= box.clientHeight)).toBe(true);
  expect(files).toEqual([]);
  await focus.getByRole('button', { name: 'Listen' }).click();
  await expect
    .poll(() => files.sort(), { timeout: 15_000 })
    .toEqual(['cellos', 'contrabass', 'flute', 'grand', 'harp']);
  await expect.poll(() => level(page), { timeout: 15_000 }).toBeGreaterThan(-60);
  expect(new Set(answers)).toEqual(new Set(['200 application/octet-stream']));
  await page.waitForTimeout(300);
  await page.reload();
  await openSettings(page, 'Sound');
  await expect(focus.getByRole('radio', { name: 'Steady calm' })).toBeChecked();
});

test('without the sound files the songs still play, on calculated instruments', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.goto('/spike.html');
  const real = await page.evaluate((mix) => window.measureSound({ mood: 'focus', mix }, 30), SONGS);
  // One file is missing, one holds something else.
  await page.route('**/*.bin', (route) =>
    route.request().url().includes('grand')
      ? route.fulfill({ status: 200, body: '<html>not a sound</html>' })
      : route.abort(),
  );
  await page.goto('/spike.html');
  const other = await page.evaluate(
    (mix) => window.measureSound({ mood: 'focus', mix }, 30),
    SONGS,
  );
  expect(other.lufs).not.toBeCloseTo(real.lufs, 3);
  expect(other.lufs).toBeGreaterThan(-32);
  expect(other.peakDb).toBeLessThan(-3);
});
