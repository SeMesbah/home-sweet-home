import { expect, test, type Page } from '@playwright/test';
import { viewFor } from '../../src/scene/view.ts';
import type {} from '../../src/spike/main.ts';
import { securityHeaders } from '../../config/security-headers.ts';
import {
  FIRES,
  FOCUS_PRESET_IDS,
  FOCUS_PRESETS,
  mixOf,
  RAINS,
  REST_PRESET_IDS,
  REST_PRESETS,
  type Mix,
  type Mood,
} from '../../src/audio/mix.ts';
import { MUSIC_SEEDS } from '../../src/audio/music/focus.ts';
import { level, listenIn } from './listen.ts';
import { choose, closePanel, openMenu, openSettings, withoutFloatingWindow } from './panels.ts';

const heading = (page: Page) => page.getByRole('heading', { level: 2 });
const button = (page: Page, name: string) =>
  page.getByRole('main').getByRole('button', { name }).first();

/** Starts a session with a controllable clock and without the floating window. */
async function begin(page: Page) {
  // A morning, so that fast-forwarding never crosses midnight, when the day's count starts again.
  await page.clock.install({ time: new Date(2026, 0, 15, 9) });
  await page.goto('/');
  await withoutFloatingWindow(page);
  await button(page, 'Start focus').click();
  await expect(heading(page)).toHaveText('Focus');
}

test('runs four rounds and a long break by itself', async ({ page }) => {
  await begin(page);
  for (const round of [1, 2, 3]) {
    await expect(page.getByText(`Round ${round}/4`)).toBeVisible();
    await page.clock.fastForward('25:00');
    await expect(heading(page)).toHaveText('Break');
    await page.clock.fastForward('05:00');
    await expect(heading(page)).toHaveText('Focus');
  }
  await page.clock.fastForward('25:00');
  await expect(heading(page)).toHaveText('Long break');
  const menu = await openMenu(page);
  await expect(menu.getByText('4 focus rounds, 100 min')).toBeVisible();
  await expect(menu.getByText('3 of 3 breaks taken')).toBeVisible();
  await closePanel(page);
  await page.clock.fastForward('15:00');
  await expect(heading(page)).toHaveText('Focus');
  await expect(page.getByText('Round 1/4')).toBeVisible();
});

test('Reset begins the same round again, running or paused', async ({ page }) => {
  await begin(page);
  const timer = page.getByRole('timer');
  await page.clock.fastForward('10:00');
  await expect(timer).toHaveText(/^1[45]:/);
  await button(page, 'Reset').click();
  await expect(timer).toHaveText(/^2[45]:/);
  await expect(heading(page)).toHaveText('Focus');

  await page.clock.fastForward('10:00');
  await button(page, 'Pause').click();
  await button(page, 'Reset').click();
  await expect(timer).toHaveText('25:00');
  await expect(heading(page)).toHaveText('Paused');
  await page.reload();
  await expect(timer).toHaveText('25:00');
  await button(page, 'Resume').click();
  await page.clock.fastForward('25:00');
  await expect(heading(page)).toHaveText('Break');
  await expect(page.getByText('Round 1/4')).toBeVisible();

  await page.clock.fastForward('02:00');
  await button(page, 'Reset').click();
  await expect(timer).toHaveText(/^0[45]:/);
  await expect(heading(page)).toHaveText('Break');
  // The minutes before a reset were worked, but only the whole round counts as one.
  const menu = await openMenu(page);
  await expect(menu.getByText('1 focus round, 45 min')).toBeVisible();
});

test('allows five more minutes twice, then rests', async ({ page }) => {
  await begin(page);
  await page.clock.fastForward('25:00');
  await expect(heading(page)).toHaveText('Break');
  for (let i = 0; i < 2; i++) {
    await button(page, '5 more minutes').click();
    await expect(heading(page)).toHaveText('Focus');
    await page.clock.fastForward('05:00');
    await expect(heading(page)).toHaveText('Break');
  }
  await expect(button(page, '5 more minutes')).toHaveCount(0);
});

test('stops without a late alert after the computer slept', async ({ page }) => {
  await begin(page);
  await page.clock.fastForward('02:00:00');
  await expect(page.getByText('Your device was asleep')).toBeVisible();
  await expect(button(page, 'Start focus')).toBeVisible();
});

test('continues after a reload and keeps the settings', async ({ page }) => {
  await begin(page);
  await openSettings(page, 'Sound');
  const rest = page.getByRole('group', { name: 'Sound while you rest' });
  await rest.getByText('Fireside music').click();
  await closePanel(page);
  await page.clock.fastForward('10:00');
  await expect(page.getByRole('timer')).toHaveText(/^1[45]:/);
  await page.reload();
  await expect(page.getByRole('timer')).toHaveText(/^1[45]:/);
  await expect(button(page, 'Turn sound back on')).toBeVisible();
  await openSettings(page, 'Sound');
  await expect(rest.getByLabel('Fireside music')).toBeChecked();
});

test('only one tab runs at a time', async ({ page, context }) => {
  await begin(page);
  const second = await context.newPage();
  await second.goto('/');
  await expect(second.getByText('already open in another tab')).toBeVisible();
  await second.getByRole('button', { name: 'Use this tab' }).click();
  await expect(button(second, 'Start focus')).toBeVisible();
  await expect(page.getByText('already open in another tab')).toBeVisible();
});

test('custom rhythm is used and limited to sensible values', async ({ page }) => {
  await page.goto('/');
  await openSettings(page, 'Rhythm');
  await page.getByText('Custom', { exact: true }).click();
  await page.getByLabel('Focus minutes').fill('999');
  await expect(page.getByLabel('Focus minutes')).toHaveValue('180');
  await page.getByLabel('Focus minutes').fill('1');
  await withoutFloatingWindow(page);
  await button(page, 'Start focus').click();
  await expect(page.getByRole('timer')).toHaveText(/^(01:00|00:5\d)$/);
});

test('floating window shows the session, works by itself and closes cleanly', async ({ page }) => {
  await page.goto('/');
  await button(page, 'Start focus').click();
  const inside = <T>(read: string) =>
    page.evaluate<T>(
      `(() => { const d = documentPictureInPicture.window?.document; return ${read}; })()`,
    );
  await expect
    .poll(() => inside('d?.querySelector("[role=timer]")?.textContent'))
    .toMatch(/^2[45]:/);
  await inside('d.querySelectorAll(".buttons button")[0].click()');
  await expect(heading(page).first()).toHaveText('Paused');
  expect(await inside('d.defaultView.getComputedStyle(d.querySelector(".clock")).fontSize')).toBe(
    '52px',
  );
  expect(await inside('d.documentElement.scrollWidth <= d.defaultView.innerWidth')).toBe(true);
  await inside('d.defaultView.close()');
  const menu = await openMenu(page);
  await expect(menu.getByRole('button', { name: 'Floating window' })).toBeVisible();
});

test('sends the security headers, breaks none of its own rules and contacts nobody else', async ({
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
  const response = await page.goto('/');
  for (const [name, value] of Object.entries(securityHeaders))
    expect(response?.headers()[name.toLowerCase()]).toBe(value);
  for (const tab of ['Sound', 'Rhythm', 'Room', 'Check-ins', 'Alerts'] as const)
    await openSettings(page, tab);
  await closePanel(page);
  await openMenu(page);
  await choose(page, 'Continue');
  await button(page, 'Start focus').click();
  await expect(page.getByRole('timer').first()).toBeVisible();
  // The house is really drawn under these rules.
  await expect.poll(async () => (await picture(page)).colors).toBeGreaterThan(200);
  await page.waitForTimeout(1500);
  expect(problems).toEqual([]);
  expect(outside).toEqual([]);
});

const SOUNDS: [string, { mood: Mood; mix: Mix }][] = [
  ...FOCUS_PRESET_IDS.filter((id) => id !== 'silence').map(
    (id) => [id, { mood: 'focus' as const, mix: FOCUS_PRESETS[id] }] as const,
  ),
  ...REST_PRESET_IDS.filter((id) => id !== 'silence').map(
    (id) => [`${id} in breaks`, { mood: 'rest' as const, mix: REST_PRESETS[id] }] as const,
  ),
  ...(['white', 'pink', 'brown'] as const).map(
    (kind) =>
      [
        `${kind} noise`,
        { mood: 'focus' as const, mix: mixOf({ noise: 1 }, { noise: kind }) },
      ] as const,
  ),
  ...RAINS.map(
    (rainKind) =>
      [
        `${rainKind} alone`,
        { mood: 'focus' as const, mix: mixOf({ rain: 1 }, { rainKind }) },
      ] as const,
  ),
  ...FIRES.map(
    (fireKind) =>
      [
        `${fireKind} alone`,
        { mood: 'focus' as const, mix: mixOf({ fire: 1 }, { fireKind }) },
      ] as const,
  ),
  ['beats alone', { mood: 'focus', mix: mixOf({ beats: 1 }) }],
  ['snow alone', { mood: 'focus', mix: mixOf({ snow: 1 }) }],
  [
    'music with the focus pulse',
    { mood: 'focus', mix: { ...FOCUS_PRESETS.musicOnly, pulse: true } },
  ],
].map(([name, sound]) => [name, sound] as [string, { mood: Mood; mix: Mix }]);

for (const [name, sound] of SOUNDS) {
  // Only the quiet snow is meant to be softer than everything else.
  const target = name.startsWith('quietSnow') ? -28 : -23;
  test(`${name}: ${target} LUFS, safe peaks and no clicks`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto('/spike.html');
    const result = await page.evaluate((s) => window.measureSound(s, 150), sound);
    test.info().annotations.push({ type: 'measured', description: JSON.stringify(result) });
    console.log(name, result.lufs.toFixed(2), result.peakDb.toFixed(1), result.clicks);
    expect(Math.abs(result.lufs - target)).toBeLessThan(1);
    expect(result.peakDb).toBeLessThan(-3);
    // Sharp drops of rain look like clicks to the counter: up to 6 a minute on each side, in 150 s.
    // Where two pieces meet, nature.test.ts allows none.
    expect(result.clicks).toBeLessThanOrEqual(sound.mix.levels.rain > 0 ? 30 : 0);
  });
}

const PIECES = [
  ['focus', { mood: 'focus', mix: mixOf({ music: 1 }) }],
  ['rest', { mood: 'rest', mix: mixOf({ music: 1 }) }],
  ['beats', { mood: 'rest', mix: mixOf({ beats: 1 }) }],
  ['jazz', { mood: 'rest', mix: mixOf({ jazz: 1 }) }],
  ['steady calm', { mood: 'rest', mix: mixOf({ songs: 1 }) }],
  ['lo-fi café', { mood: 'rest', mix: REST_PRESETS.lofiCafe }],
  ['magical library', { mood: 'rest', mix: REST_PRESETS.magicLibrary }],
] as const satisfies [string, { mood: Mood; mix: Mix }][];

for (const [name, sound] of PIECES) {
  for (const piece of MUSIC_SEEDS) {
    test(`${name} music number ${piece} is at the same loudness`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.goto('/spike.html');
      const { lufs, peakDb, clicks } = await page.evaluate(
        ([sound, n]) => window.measureSound(sound, 120, n),
        [sound, piece] as const,
      );
      console.log(name, piece, lufs.toFixed(2), peakDb.toFixed(1), clicks);
      expect(Math.abs(lufs + 23)).toBeLessThan(1);
      expect(peakDb).toBeLessThan(-3);
      expect(clicks).toBe(0);
    });
  }
}

test('Beats and the kinds of fire can be chosen and are kept', async ({ page }) => {
  await page.goto('/');
  await openSettings(page, 'Sound');
  const focus = page.getByRole('group', { name: 'Sound while you focus' });
  await focus.getByText('Late night').click();
  await expect(focus.getByRole('radio', { name: 'Late night' })).toBeChecked();
  await focus.getByText('Adjust').click();
  await expect(focus.getByRole('slider', { name: 'Beats' })).toHaveValue('100');
  await expect(focus.getByRole('radio', { name: 'Glowing embers' })).toBeChecked();
  await focus.getByText('Big crackling fire').click();
  await expect(focus.getByText('Custom', { exact: true })).toBeVisible();
  await page.waitForTimeout(300);
  await page.reload();
  await openSettings(page, 'Sound');
  await focus.getByText('Adjust').click();
  await expect(focus.getByRole('radio', { name: 'Big crackling fire' })).toBeChecked();
  await expect(focus.getByRole('slider', { name: 'Beats' })).toHaveValue('100');
});

test('the kinds of rain can be chosen and are kept', async ({ page }) => {
  await page.goto('/');
  await openSettings(page, 'Sound');
  const focus = page.getByRole('group', { name: 'Sound while you focus' });
  await focus.getByText('Adjust').click();
  await expect(focus.getByRole('radio', { name: 'On the roof' })).toBeChecked();
  await focus.getByText('In the garden').click();
  await expect(focus.getByText('Custom', { exact: true })).toBeVisible();
  await focus.getByText('Steady, far away').click();
  await expect(focus.getByRole('radio', { name: 'Steady, far away' })).toBeChecked();
  await page.waitForTimeout(300);
  await page.reload();
  await openSettings(page, 'Sound');
  await focus.getByText('Adjust').click();
  await expect(focus.getByRole('radio', { name: 'Steady, far away' })).toBeChecked();
});

test('a sound test from before the new sounds ends with one kind sentence', async ({ page }) => {
  await page.goto('/');
  await expect(button(page, 'Start focus')).toBeVisible();
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((done, fail) => {
      const open = indexedDB.open('nook');
      open.onsuccess = () => done(open.result);
      open.onerror = () => fail(open.error);
    });
    const change = db.transaction('soundTests', 'readwrite');
    change.objectStore('soundTests').put({
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      schemaVersion: 1,
      options: ['fireside', 'silence'],
      order: Array.from({ length: 16 }, (_, i) => i % 2),
      ratings: [{ at: Date.now(), option: 0, rating: 4 }],
      finishedAt: null,
    });
    await new Promise((done) => (change.oncomplete = done));
    db.close();
  });
  await page.reload();
  await expect(page.getByText('your running sound test has ended')).toBeVisible();
  await page.getByRole('status').getByRole('button', { name: 'OK' }).first().click();
  await page.reload();
  await expect(button(page, 'Start focus')).toBeVisible();
  await expect(page.getByText('your running sound test has ended')).toHaveCount(0);
});

test('silence is silent', async ({ page }) => {
  await page.goto('/spike.html');
  const { peakDb } = await page.evaluate(
    (mix) => window.measureSound({ mood: 'focus', mix }, 5),
    FOCUS_PRESETS.silence,
  );
  expect(peakDb).toBe(-Infinity);
});

test('the click check notices a break in the sound', async ({ page }) => {
  await page.goto('/spike.html');
  const found = await page.evaluate(() => {
    const tone = Float32Array.from({ length: 48_000 }, (_, i) => 0.2 * Math.sin(i / 20));
    tone.fill(0, 20_010, 20_500);
    return window.countClicks(tone);
  });
  expect(found).toBeGreaterThan(0);
});

test('the focus pulse throbs the middle of the music at 16 Hz and nothing else', async ({
  page,
}) => {
  await page.goto('/spike.html');
  const depth = await page.evaluate(async () => {
    const measure = async (pitch: number, on: boolean) => {
      const channel = await window.renderPulse(pitch, on);
      // Level in windows of 1/128 s, so the peaks and dips of a 16 Hz throb both show.
      const levels = [];
      for (let at = 48_000; at + 375 <= channel.length; at += 375)
        levels.push(Math.hypot(...channel.subarray(at, at + 375)));
      return 1 - Math.min(...levels) / Math.max(...levels);
    };
    return {
      middle: await measure(448, true),
      off: await measure(448, false),
      high: await measure(4000, true),
      low: await measure(64, true),
    };
  });
  expect(depth.middle).toBeGreaterThan(0.2);
  expect(depth.middle).toBeLessThan(0.35);
  expect(depth.off).toBeLessThan(0.05);
  expect(depth.high).toBeLessThan(0.05);
  expect(depth.low).toBeLessThan(0.05);
});

test('the bell is gentle: no louder than the safe peak', async ({ page }) => {
  await page.goto('/spike.html');
  const { peakDb, clicks } = await page.evaluate(() => window.measureSound('bell', 6));
  expect(clicks).toBe(0);
  expect(peakDb).toBeLessThan(-12);
  expect(peakDb).toBeGreaterThan(-30);
});

test('plays while focusing, goes quiet on pause and stops at the end', async ({ page }) => {
  await listenIn(page);
  await page.goto('/');
  await withoutFloatingWindow(page);
  await button(page, 'Start focus').click();
  // Usually 1.5 seconds. Much longer when all browser tests make their sounds at the same time.
  await expect.poll(() => level(page), { timeout: 25_000 }).toBeGreaterThan(-50);
  await button(page, 'Pause').click();
  await expect.poll(() => level(page)).toBeLessThan(-100);
  await button(page, 'Resume').click();
  await expect.poll(() => level(page)).toBeGreaterThan(-50);
  await choose(page, 'End session');
  await expect.poll(() => level(page)).toBeLessThan(-100);
});

test('the calm break sound plays during guided breathing and stops afterwards', async ({
  page,
}) => {
  await listenIn(page);
  await page.goto('/');
  await button(page, 'I’m anxious now').click();
  await expect.poll(() => level(page), { timeout: 10_000 }).toBeGreaterThan(-50);
  await button(page, 'Close').click();
  await expect.poll(() => level(page), { timeout: 10_000 }).toBeLessThan(-100);
});

/** How bright two places of the house are, and how many different colours the whole picture has. */
const picture = async (page: Page) => {
  const size = page.viewportSize() ?? { width: 1280, height: 720 };
  const { left, top } = viewFor(size.width, size.height, 'page');
  return page.evaluate(
    ([left, top]) => {
      const canvas = document.querySelector<HTMLCanvasElement>('canvas.room');
      const g = canvas?.getContext('2d');
      if (!canvas || !g) return { fire: 0, kitchen: 0, colors: 0 };
      const all = g.getImageData(0, 0, canvas.width, canvas.height).data;
      const colors = new Set<number>();
      for (let i = 0; i < all.length; i += 4)
        colors.add(((all[i] ?? 0) << 16) | ((all[i + 1] ?? 0) << 8) | (all[i + 2] ?? 0));
      /** Average red of a part of the house, given in pixels of the drawing. */
      const red = (x: number, y: number, width: number, height: number) => {
        const part = g.getImageData(x - left, y - top, width, height).data;
        let sum = 0;
        for (let i = 0; i < part.length; i += 4) sum += part[i] ?? 0;
        return sum / (part.length / 4);
      };
      return {
        fire: red(152, 172, 21, 28),
        kitchen: red(46, 100, 60, 44),
        colors: colors.size,
      };
    },
    [left, top] as const,
  );
};

test('the house is drawn, the fire grows for focus and the other rooms light up for a break', async ({
  page,
}) => {
  await page.goto('/');
  await withoutFloatingWindow(page);
  // By day or in falling snow the light would be another one.
  const settings = await openSettings(page, 'Room');
  await settings.getByRole('radio', { name: 'Night' }).check({ force: true });
  await settings.getByRole('radio', { name: 'Sunny' }).check({ force: true });
  await closePanel(page);
  await expect
    .poll(async () => (await picture(page)).colors, { timeout: 15_000 })
    .toBeGreaterThan(200);
  const idle = await picture(page);
  await button(page, 'Start focus').click();
  await expect
    .poll(async () => (await picture(page)).fire, { timeout: 15_000 })
    .toBeGreaterThan(idle.fire + 25);
  // The light takes a moment to change.
  await page.waitForTimeout(3000);
  const focus = await picture(page);
  expect(focus.kitchen).toBeLessThan(idle.kitchen);
  await button(page, 'Rest now').click();
  await expect
    .poll(async () => (await picture(page)).kitchen, { timeout: 15_000 })
    .toBeGreaterThan(focus.kitchen + 15);
});

/** The pixels of the record on the gramophone. */
const record = async (page: Page) => {
  const size = page.viewportSize() ?? { width: 1280, height: 720 };
  const { left, top } = viewFor(size.width, size.height, 'page');
  return page.evaluate(
    ([x, y]) => {
      const g = document.querySelector<HTMLCanvasElement>('canvas.room')?.getContext('2d');
      return Array.from(g?.getImageData(x, y, 20, 5).data ?? []);
    },
    [74 - left, 179 - top] as const,
  );
};

for (const [preset, turns] of [
  ['Fireside music', true],
  ['Silence', false],
] as const) {
  test(`in a break the record ${turns ? 'turns with music' : 'rests in silence'}`, async ({
    page,
  }) => {
    await page.goto('/');
    await withoutFloatingWindow(page);
    // Neither the hour nor the weather may change the light while the record is watched.
    const room = await openSettings(page, 'Room');
    await room.getByRole('radio', { name: 'Night' }).check({ force: true });
    await room.getByRole('radio', { name: 'Sunny' }).check({ force: true });
    await openSettings(page, 'Sound');
    await page.getByRole('group', { name: 'Sound while you rest' }).getByText(preset).click();
    await closePanel(page);
    await expect
      .poll(async () => (await picture(page)).colors, { timeout: 15_000 })
      .toBeGreaterThan(200);
    await button(page, 'Start focus').click();
    await button(page, 'Rest now').click();
    // The light takes a moment to change.
    await page.waitForTimeout(2500);
    /** How far a colour moves within two seconds. */
    const moves = async () => {
      const first = await record(page);
      let most = 0;
      for (let i = 0; i < 8; i++) {
        await page.waitForTimeout(250);
        const now = await record(page);
        most = Math.max(most, ...now.map((v, j) => Math.abs(v - (first[j] ?? 0))));
      }
      return most;
    };
    // The flickering light moves a colour by a step or two; the gleams on the record far more.
    if (turns) expect(await moves()).toBeGreaterThan(20);
    // Somebody may walk past in front of it. A record that turns would never be still this long.
    else await expect.poll(moves, { timeout: 18_000 }).toBeLessThan(10);
  });
}

test('without 3D graphics the flat room appears instead', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      kind: string,
      ...rest: unknown[]
    ) {
      return kind.startsWith('webgl') ? null : Reflect.apply(original, this, [kind, ...rest]);
    } as typeof original;
  });
  await page.goto('/');
  await expect.poll(async () => (await picture(page)).colors).toBeGreaterThan(20);
  await button(page, 'Start focus').click();
  await expect(page.getByRole('timer').first()).toBeVisible();
});

test('Listen plays the chosen sound until it is pressed again or a session starts', async ({
  page,
}) => {
  await listenIn(page);
  await page.goto('/');
  await withoutFloatingWindow(page);
  await openSettings(page, 'Sound');
  const work = page.getByRole('group', { name: 'Sound while you focus' });
  await work.getByRole('button', { name: 'Listen' }).click();
  await expect.poll(() => level(page), { timeout: 15_000 }).toBeGreaterThan(-50);
  await work.getByRole('button', { name: 'Stop listening' }).click();
  await expect.poll(() => level(page)).toBeLessThan(-100);
  await work.getByText('Adjust the mix').click();
  await work.getByLabel('Rain', { exact: true }).fill('0');
  await expect(work.getByText('Your own mix.')).toBeVisible();
  await work.getByRole('button', { name: 'Listen' }).click();
  await closePanel(page);
  await button(page, 'Start focus').click();
  await openSettings(page, 'Sound');
  await expect(page.getByRole('button', { name: /listen/i })).toHaveCount(0);
  await choose(page, 'End session');
  await expect.poll(() => level(page)).toBeLessThan(-100);
  await openSettings(page, 'Sound');
  await expect(work.getByRole('button', { name: 'Listen' })).toBeVisible();
});
