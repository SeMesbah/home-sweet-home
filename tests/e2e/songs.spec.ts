import { expect, test, type Page } from '@playwright/test';
import type {} from '../../src/spike/main.ts';
import { FOCUS_PRESETS, mixOf, type Mix } from '../../src/audio/mix.ts';
import { level, listenIn } from './listen.ts';
import { openSettings } from './panels.ts';

/** Each kind of song with the files of recorded notes that it needs. */
const SONGS: [name: string, mix: Mix, files: string[]][] = [
  ['Steady calm', mixOf({ songs: 1 }), ['cellos', 'contrabass', 'flute', 'grand', 'harp']],
  ['Lo-fi café', FOCUS_PRESETS.lofiCafe, ['cafeKit', 'contrabass', 'grand', 'vibraphone']],
  [
    'Magical library',
    FOCUS_PRESETS.magicLibrary,
    ['cellos', 'chimes', 'contrabass', 'flute', 'grand', 'harp', 'violins'],
  ],
];

async function chooseSong(page: Page, name: string) {
  await openSettings(page, 'Sound');
  const focus = page.getByRole('group', { name: 'Sound while you focus' });
  await focus.locator('.choices').first().getByText(name).click();
  await expect(focus.locator('.choices').first().getByRole('radio', { name })).toBeChecked();
  return focus;
}

test.use({ viewport: { width: 1280, height: 620 } });

for (const [name, , needed] of SONGS)
  test(`${name} can be chosen, is heard, loads its files only then, and is kept`, async ({
    page,
  }) => {
    const files: string[] = [];
    const answers: string[] = [];
    page.on('response', (answer) => {
      const file = /([a-zA-Z]+)-[^/]*\.bin$/.exec(answer.url())?.[1];
      if (!file) return;
      files.push(file);
      answers.push(`${answer.status()} ${answer.headers()['content-type']}`);
    });
    await listenIn(page);
    await page.goto('/');
    const focus = await chooseSong(page, name);
    // Its description does not make the settings scroll.
    const panel = page.getByRole('tabpanel');
    expect(await panel.evaluate((box) => box.scrollHeight <= box.clientHeight)).toBe(true);
    expect(files).toEqual([]);
    await focus.getByRole('button', { name: 'Listen' }).click();
    await expect.poll(() => files.sort(), { timeout: 15_000 }).toEqual(needed);
    await expect.poll(() => level(page), { timeout: 15_000 }).toBeGreaterThan(-60);
    expect(new Set(answers)).toEqual(new Set(['200 application/octet-stream']));
    await page.waitForTimeout(300);
    await page.reload();
    await openSettings(page, 'Sound');
    await expect(focus.locator('.choices').first().getByRole('radio', { name })).toBeChecked();
  });

for (const [name, song] of SONGS)
  test(`without the sound files ${name} still plays, on calculated instruments`, async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.goto('/spike.html');
    const real = await page.evaluate(
      (mix) => window.measureSound({ mood: 'focus', mix }, 30),
      song,
    );
    // One file is missing, one holds something else.
    await page.route('**/*.bin', (route) =>
      route.request().url().includes('grand')
        ? route.fulfill({ status: 200, body: '<html>not a sound</html>' })
        : route.abort(),
    );
    await page.goto('/spike.html');
    const other = await page.evaluate(
      (mix) => window.measureSound({ mood: 'focus', mix }, 30),
      song,
    );
    expect(other.lufs).not.toBeCloseTo(real.lufs, 3);
    expect(other.lufs).toBeGreaterThan(-32);
    expect(other.peakDb).toBeLessThan(-3);
  });

test('the kind of song can be changed in a mix of one’s own, and is kept', async ({ page }) => {
  await page.goto('/');
  const focus = await chooseSong(page, 'Lo-fi café');
  await focus.getByText('Adjust').click();
  const kinds = focus.getByRole('group', { name: 'Kind of song' });
  await expect(kinds.getByRole('radio', { name: 'Lo-fi café' })).toBeChecked();
  await kinds.getByText('Magical library').click();
  await expect(focus.getByText('Custom', { exact: true })).toBeVisible();
  await page.waitForTimeout(300);
  await page.reload();
  await openSettings(page, 'Sound');
  await focus.getByText('Adjust').click();
  await expect(kinds.getByRole('radio', { name: 'Magical library' })).toBeChecked();
});
