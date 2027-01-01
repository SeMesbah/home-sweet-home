import { expect, test, type Page } from '@playwright/test';
import { SOUND_VERSION } from '../../src/audio/mix.ts';
import { closePanel, openMenu, openSettings, withoutFloatingWindow } from './panels.ts';

const main = (page: Page) => page.getByRole('main');
const button = (page: Page, name: string) =>
  main(page).getByRole('button', { name, exact: true }).first();
const heading = (page: Page) => page.getByRole('heading', { level: 2 });
const card = (page: Page) => page.getByRole('region', { name: 'Check-in' });

/** Fixes the draw for check-ins: seed 0 gives one, seed 1 does not, seed 9 asks about topics. */
async function draw(page: Page, seed: number) {
  await page.addInitScript((value) => {
    const original = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = ((array: Parameters<typeof original>[0]) => {
      if (!(array instanceof Uint32Array) || array.length !== 1) return original(array);
      array[0] = value;
      return array;
    }) as typeof crypto.getRandomValues;
  }, seed);
}

async function open(page: Page, seed = 0, floating = false) {
  await draw(page, seed);
  await page.clock.install({ time: new Date(2026, 0, 15, 9) });
  await page.goto('/');
  if (!floating) await withoutFloatingWindow(page);
}

async function begin(page: Page, seed = 0) {
  await open(page, seed);
  await button(page, 'Start focus').click();
  await expect(heading(page)).toHaveText('Focus');
}

async function rest(page: Page) {
  await page.clock.fastForward('25:00');
  await expect(heading(page)).toHaveText('Break');
}

const stored = (page: Page, table: string) =>
  page.evaluate(
    (name) =>
      new Promise<Record<string, unknown>[]>((resolve, reject) => {
        const request = indexedDB.open('nook');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const all = request.result.transaction(name).objectStore(name).getAll();
          all.onsuccess = () => {
            request.result.close();
            resolve(all.result.sort((a, b) => a.createdAt - b.createdAt));
          };
        };
      }),
    table,
  );

test('a check-in asks one thing at a time and follows up near the end of the break', async ({
  page,
}) => {
  await begin(page);
  await expect(card(page)).toHaveCount(0);
  await rest(page);
  await expect(card(page).getByRole('heading')).toHaveText('How anxious do you feel?');
  await button(page, '4').click();
  await button(page, '3').click();
  await expect(card(page).getByRole('heading')).toHaveText('How did you sleep last night?');
  await button(page, '5').click();
  await card(page).getByRole('textbox').fill('long morning');
  await button(page, 'Done').click();
  await expect(card(page)).toHaveCount(0);

  await page.clock.fastForward('04:25');
  await expect(card(page).getByRole('heading')).toHaveText('And now? How anxious do you feel?');
  await button(page, '2').click();
  await expect(card(page)).toHaveCount(0);
  await expect.poll(async () => (await stored(page, 'checkins')).length).toBe(2);
  const [first, second] = await stored(page, 'checkins');
  expect(first).toMatchObject({
    moment: 'breakStart',
    anxiety: 4,
    energy: 3,
    extra: { kind: 'sleep', value: 5 },
    note: 'long morning',
    pairId: null,
  });
  expect(second).toMatchObject({ moment: 'breakEnd', anxiety: 2, pairId: first?.id });
});

test('Skip closes it in one tap, with no reminder afterwards', async ({ page }) => {
  await begin(page);
  await rest(page);
  await button(page, 'Skip').click();
  await expect(card(page)).toHaveCount(0);
  await page.clock.fastForward('04:30');
  await expect(heading(page)).toHaveText('Break');
  await expect(card(page)).toHaveCount(0);
  expect(await stored(page, 'checkins')).toEqual([]);
});

test('about half of the breaks have none', async ({ page }) => {
  await begin(page, 1);
  await rest(page);
  await expect(card(page)).toHaveCount(0);
});

test('focus closes an open check-in and keeps what was answered', async ({ page }) => {
  await begin(page);
  await rest(page);
  await button(page, '7').click();
  await page.clock.fastForward('05:00');
  await expect(heading(page)).toHaveText('Focus');
  await expect(card(page)).toHaveCount(0);
  await expect.poll(async () => (await stored(page, 'checkins')).length).toBe(1);
  expect((await stored(page, 'checkins'))[0]).toMatchObject({ anxiety: 7, energy: null });
});

test('check-ins can be paused from the card and turned off in the settings', async ({ page }) => {
  await begin(page);
  await rest(page);
  await button(page, 'Pause check-ins').click();
  await expect(card(page)).toHaveCount(0);
  await openSettings(page, 'Check-ins');
  await expect(page.getByRole('checkbox', { name: 'Check-ins' })).not.toBeChecked();
  await closePanel(page);
  await button(page, 'Skip break').click();
  await rest(page);
  await expect(card(page)).toHaveCount(0);
});

test('anxious now pauses, breathes, logs and resumes', async ({ page }) => {
  let dialogs = 0;
  page.on('dialog', (dialog) => {
    dialogs++;
    void dialog.dismiss();
  });
  await begin(page);
  await page.clock.fastForward('05:00');
  await button(page, 'I’m anxious now').click();
  await expect(main(page).getByText('Breathe in through your nose')).toBeVisible();
  await expect(main(page).getByText('Stop and breathe normally')).toBeVisible();
  await page.clock.fastForward('01:00');
  await expect(main(page).getByRole('heading', { level: 3 })).toHaveText(
    'How anxious do you feel?',
  );
  await button(page, '9').click();
  await expect(main(page).getByText('Support is here if you want it.')).toBeVisible();
  // Support opens at once, not only after the entry is finished, and the answer is still there.
  await button(page, 'See support').click();
  await expect(page.getByRole('heading', { name: 'If things feel too heavy' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(button(page, '9')).toHaveAttribute('aria-pressed', 'true');
  const note = '<img src=x onerror=alert(1)><script>alert(2)</script>';
  await main(page).getByRole('textbox').fill(note);
  await button(page, 'Save').click();
  await expect(main(page).getByText(note)).toBeVisible();
  await expect(main(page).locator('img, script')).toHaveCount(0);
  await button(page, 'Rate it again').click();
  await button(page, '5').click();
  await button(page, 'Resume').click();
  await expect(heading(page)).toHaveText('Focus');
  await expect(page.getByRole('timer')).toHaveText(/^(20:00|19:5\d)$/);
  const [first, second] = await stored(page, 'checkins');
  expect(first).toMatchObject({ moment: 'anxious', anxiety: 9, note, pairId: null });
  expect(second).toMatchObject({ moment: 'afterBreathing', anxiety: 5, pairId: first?.id });
  expect(dialogs).toBe(0);

  await button(page, 'See support').click();
  await expect(page.getByRole('heading', { name: 'If things feel too heavy' })).toBeVisible();
});

test('the breathing can be left with one tap, from the start screen too', async ({ page }) => {
  await open(page);
  await button(page, 'I’m anxious now').click();
  await button(page, '3 min').click();
  await expect(main(page).getByText('03:00 left')).toBeVisible();
  await button(page, 'Close').click();
  await expect(button(page, 'Start focus')).toBeVisible();
});

test('Support is one click away while breathing, and the breathing is still there afterwards', async ({
  page,
}) => {
  await open(page);
  await button(page, 'I’m anxious now').click();
  await expect(main(page).getByText('Breathe in through your nose')).toBeVisible();
  await button(page, 'Support').click();
  await expect(page.getByRole('dialog', { name: 'Support' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Support' })).toBeHidden();
  await expect(button(page, 'I’m done')).toBeVisible();
});

test('long breaks offer to breathe', async ({ page }) => {
  await begin(page, 1);
  for (let round = 1; round < 4; round++) {
    await rest(page);
    await button(page, 'Skip break').click();
  }
  await page.clock.fastForward('25:00');
  await button(page, 'Breathe with me').click();
  await expect(main(page).getByText('Breathe in through your nose')).toBeVisible();
  await page.clock.fastForward('01:00');
  await expect(heading(page)).toHaveText('Long break');
});

test('a sound test names its sound, asks once after the round and keeps your choice', async ({
  page,
}) => {
  await open(page);
  await expect(button(page, 'Start focus')).toBeVisible();
  await page.evaluate(
    (soundVersion) =>
      new Promise<void>((resolve) => {
        const request = indexedDB.open('nook');
        request.onsuccess = () => {
          const transaction = request.result.transaction('soundTests', 'readwrite');
          transaction.objectStore('soundTests').put({
            id: crypto.randomUUID(),
            createdAt: 1,
            schemaVersion: 1,
            options: ['fireside', 'quietHum'],
            order: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
            ratings: [],
            finishedAt: null,
            soundVersion,
          });
          transaction.oncomplete = () => {
            request.result.close();
            resolve();
          };
        };
      }),
    SOUND_VERSION,
  );
  const testSound = async (name: string) => {
    const menu = await openMenu(page);
    await expect(menu.getByText(`Sound test: ${name}`)).toBeVisible();
    await closePanel(page);
  };
  await button(page, 'Start focus').click();
  await testSound('Fireside');
  await rest(page);
  await expect(
    main(page).getByRole('heading', { name: 'How well could you focus?' }),
  ).toBeVisible();
  await expect(card(page)).toHaveCount(0);
  // Skipped: the same sound comes again.
  await button(page, 'Skip').click();
  await button(page, 'Skip break').click();
  await testSound('Fireside');
  await rest(page);
  await button(page, '4').click();
  await button(page, 'Skip break').click();
  await testSound('Quiet hum');
  const [saved] = await stored(page, 'soundTests');
  expect(saved?.ratings).toMatchObject([{ option: 0, rating: 4 }]);
  await openSettings(page, 'Sound');
  await expect(
    page.getByRole('group', { name: 'Sound while you focus' }).getByLabel('Rainy library'),
  ).toBeChecked();
});

/**
 * A headless browser opens floating windows at the size of the tab, so a frame of the real size
 * stands in for one.
 */
const smallWindow = (page: Page) =>
  page.addInitScript(() => {
    const api = window.documentPictureInPicture;
    if (!api) return;
    api.requestWindow = async (size) => {
      const frame = document.createElement('iframe');
      frame.id = 'floating';
      Object.assign(frame.style, { position: 'fixed', top: '0', left: '0', border: '0' });
      Object.assign(frame, size);
      document.body.append(frame);
      const floating = frame.contentWindow as Window;
      floating.document.open();
      floating.document.write('<!doctype html><title></title>');
      floating.document.close();
      // Emulation of reduced motion reaches the tab only.
      floating.matchMedia = window.matchMedia.bind(window);
      return floating;
    };
  });

const small = (page: Page) => page.frameLocator('#floating');
const floating = (page: Page) => small(page).locator('.floating');
const tap = (page: Page, name: string) =>
  small(page).getByRole('button', { name, exact: true }).click();
/** Nothing scrolls, and every button, field and clock lies completely inside the small window. */
const fits = (page: Page) =>
  floating(page).evaluate((room) => {
    const { documentElement, defaultView } = room.ownerDocument;
    if (!defaultView) return false;
    const still = [documentElement, room].every(
      (e) => e.scrollHeight <= e.clientHeight && e.scrollWidth <= e.clientWidth,
    );
    const controls = [...room.querySelectorAll('button, input, textarea, [role=timer]')];
    const inside = controls
      .filter((e) => e.checkVisibility())
      .every((e) => {
        const { left, top, right, bottom } = e.getBoundingClientRect();
        // Half a pixel is rounding.
        return (
          left >= -0.5 &&
          top >= -0.5 &&
          right <= defaultView.innerWidth + 0.5 &&
          bottom <= defaultView.innerHeight + 0.5
        );
      });
    return still && inside;
  });

test('the check-in works in the floating window without scrolling or taking focus', async ({
  page,
}) => {
  await smallWindow(page);
  await open(page, 9, true);
  await page.evaluate(() => {
    localStorage.setItem('nook-checkins', `${new Date().toDateString()}|1`);
  });
  await button(page, 'Start focus').click();
  await expect(floating(page)).toContainText('Focus');
  expect(await fits(page)).toBe(true);
  // near the end there are four buttons
  await page.clock.fastForward('21:00');
  await expect(floating(page)).toContainText('5 more minutes');
  expect(await fits(page)).toBe(true);
  await page.clock.fastForward('04:00');
  await expect(floating(page)).toContainText('How anxious do you feel?');
  expect(
    await floating(page).evaluate((e) => e.ownerDocument.activeElement === e.ownerDocument.body),
  ).toBe(true);
  expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe('IFRAME');
  expect(await fits(page)).toBe(true);
  await tap(page, '10');
  // Both windows move on together.
  await expect(card(page).getByRole('heading')).toHaveText('How much energy do you have?');
  await expect(floating(page)).toContainText('How much energy do you have?');
  expect(await fits(page)).toBe(true);
  await tap(page, '2');
  await expect(floating(page)).toContainText('What’s on your mind?');
  expect(await fits(page)).toBe(true);
  await tap(page, 'Money');
  await expect(floating(page)).toContainText('Anything to add?');
  expect(await fits(page)).toBe(true);
  await tap(page, 'Done');
  await expect(card(page)).toHaveCount(0);
  await expect.poll(async () => (await stored(page, 'checkins')).length).toBe(1);

  await tap(page, 'I’m anxious now');
  await expect(floating(page)).toContainText('through your nose');
  expect(await fits(page)).toBe(true);
  await tap(page, 'I’m done');
  await expect(floating(page)).toContainText('Save');
  await tap(page, '9');
  await expect(floating(page)).toContainText('Support is here');
  expect(await fits(page)).toBe(true);
  await tap(page, 'Save');
  await expect(floating(page)).toContainText('Saved on this device.');
  expect(await fits(page)).toBe(true);
});

const picture = (page: Page) =>
  page.evaluate(() => document.querySelector<HTMLCanvasElement>('canvas.room')?.toDataURL());
/** How many different pictures appear over a few seconds. */
async function pictures(page: Page) {
  const seen = new Set<string | undefined>();
  for (let i = 0; i < 8; i++) {
    seen.add(await picture(page));
    await page.waitForTimeout(400);
  }
  return seen.size;
}

test('the room stands still until it is told to move', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // A fixed hour, so that no dawn or sunset changes the sky while the pictures are compared.
  await page.clock.install({ time: new Date(2026, 0, 15, 9) });
  await page.goto('/');
  const menu = await openMenu(page);
  const line = menu.getByText('Your device asks for less movement');
  await expect(line).toBeVisible();
  await page.waitForTimeout(2500);
  expect(await pictures(page)).toBe(1);
  await closePanel(page);
  await openSettings(page, 'Room');
  await expect(page.getByLabel('Still', { exact: true })).toBeChecked();
  await expect(
    page.getByRole('group', { name: 'Movement in the room' }).getByRole('radio'),
  ).toHaveCount(2);
  await closePanel(page);
  await openMenu(page);
  await button(page, 'Let it move').click();
  await expect(line).toHaveCount(0);
  await closePanel(page);
  await openSettings(page, 'Room');
  await expect(page.getByLabel('On', { exact: true })).toBeChecked();
  expect(await pictures(page)).toBeGreaterThan(3);
  await page.getByText('Still', { exact: true }).click();
  await page.waitForTimeout(1500);
  expect(await pictures(page)).toBe(1);
});

test('the floating window offers the same, without scrolling', async ({ page }) => {
  await smallWindow(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await button(page, 'Start focus').click();
  await expect(floating(page)).toContainText('asks for less movement');
  await expect(small(page).getByRole('slider')).toBeVisible();
  // The styles reach the new window a moment after its content.
  await expect.poll(() => fits(page)).toBe(true);
  await tap(page, 'Let it move');
  await expect(floating(page)).not.toContainText('asks for less movement');
  const menu = await openMenu(page);
  await expect(menu.getByText('Your device asks for less movement')).toHaveCount(0);
});
