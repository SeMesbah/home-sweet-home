/**
 * Starts the built program and checks it from inside. Run: node apps/windows/test.mjs [folder]
 * Takes about two minutes. Its windows lie off screen, it is muted, and its data is thrown away.
 */
import { chromium, expect } from '@playwright/test';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));
const folder = process.argv[2] ? resolve(process.argv[2]) : path('build/Home Sweet Home');
const program = join(folder, 'Home Sweet Home.exe');
const data = mkdtempSync(join(tmpdir(), 'home-sweet-home-test-'));
const PORT = 9347;
const ORIGIN = 'https://homesweethome.example';
let app;

const log = () =>
  existsSync(join(data, 'log.txt')) ? readFileSync(join(data, 'log.txt'), 'utf8').split('\n') : [];
const logged = (start, timeout = 10_000) =>
  expect
    .poll(() => log().some((line) => line.startsWith(start)), { timeout, message: start })
    .toBe(true);
const windows = (action) => {
  const out = execFileSync(
    'powershell',
    [
      '-NoProfile',
      '-ExecutionPolicy',
      'Bypass',
      '-File',
      path('test-windows.ps1'),
      '-Root',
      app.pid,
      '-Do',
      action,
    ],
    { encoding: 'utf8' },
  ).trim();
  return out ? JSON.parse(out) : undefined;
};
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const ok = (what) => console.log(`ok  ${what}`);

const exitOf = (child) => new Promise((done) => child.once('exit', done));
const launch = () =>
  spawn(program, ['--test', data], {
    env: {
      ...process.env,
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${PORT} --mute-audio`,
    },
  });

/** Listens in on what the page sends to the speakers, as tests/e2e/listen.ts does. */
function listenIn() {
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (...args) {
    if (args[0] instanceof AudioDestinationNode) {
      window.tap = new AnalyserNode(this.context, { fftSize: 8192 });
      connect.call(this, window.tap);
    }
    return connect.apply(this, args);
  };
  // Which files of recorded notes the page got. Without them other instruments would play.
  window.recorded = [];
  const load = window.fetch;
  window.fetch = async (...args) => {
    const answer = await load(...args);
    const name = /([a-zA-Z]+)-[^/]*\.bin$/.exec(answer.url)?.[1];
    if (name) window.recorded.push(`${name} ${answer.status}`);
    return answer;
  };
  window.blocked = [];
  addEventListener('securitypolicyviolation', (e) => window.blocked.push(e.violatedDirective));
}
/** The files of recorded notes so far, each once. */
const files = (page) => page.evaluate(() => [...new Set(window.recorded)].sort());
const level = (page) =>
  page.evaluate(() => {
    if (!window.tap) return -Infinity;
    const wave = new Float32Array(window.tap.fftSize);
    window.tap.getFloatTimeDomainData(wave);
    return 10 * Math.log10(wave.reduce((sum, v) => sum + v * v, 0) / wave.length);
  });

async function start() {
  const began = Date.now();
  app = launch();
  let browser;
  await expect
    .poll(
      async () =>
        (browser ??= await chromium
          .connectOverCDP(`http://127.0.0.1:${PORT}`)
          .catch(() => undefined)),
      {
        timeout: 20_000,
      },
    )
    .toBeTruthy();
  const page = browser.contexts()[0].pages()[0];
  await expect(button(page, 'Start focus')).toBeVisible();
  return { page, browser, took: Date.now() - began };
}

async function close(browser) {
  const gone = exitOf(app);
  windows('close');
  await gone;
  await browser.close().catch(() => undefined);
  await sleep(1500); // The browser processes let go of the data folder.
}

const button = (page, name) => page.getByRole('main').getByRole('button', { name }).first();
const panelButton = async (page, name, entry) => {
  await page.getByRole('button', { name, exact: true }).click();
  const panel = page.getByRole('dialog', { name: name, exact: true });
  await panel.getByRole(name === 'Menu' ? 'button' : 'tab', { name: entry, exact: true }).click();
};
const closePanel = async (page) => {
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
};
async function backup(page) {
  rmSync(join(data, 'log.txt'), { force: true });
  await page.reload();
  await panelButton(page, 'Menu', 'Looking back');
  await page
    .getByRole('navigation', { name: 'Sections' })
    .getByRole('button', { name: 'Your data' })
    .click();
  await page.getByRole('button', { name: 'Export everything' }).click();
  await logged('saved ');
  const name = log()
    .find((line) => line.startsWith('saved '))
    .slice(6);
  return { name, file: JSON.parse(readFileSync(join(data, name), 'utf8')) };
}
/** No title bar and no taskbar: the page is as big as the screen. */
const filled = (page) =>
  page.evaluate(() => innerWidth === screen.width && innerHeight === screen.height);
const usage = async (what, seconds = 20) => {
  const before = windows('usage');
  const began = Date.now();
  await sleep(seconds * 1000);
  const after = windows('usage');
  const percent = (100 * (after.cpuSeconds - before.cpuSeconds)) / ((Date.now() - began) / 1000);
  console.log(
    `    ${what}: ${after.privateMB} MB in ${after.processes} processes, ${percent.toFixed(1)} % of one core`,
  );
};

try {
  let { page, browser, took } = await start();
  await page.addInitScript(listenIn);
  await page.reload();
  await expect(button(page, 'Start focus')).toBeVisible();
  expect(page.url()).toBe(`${ORIGIN}/index.html`);
  ok(`page loads, ${took} ms from starting the program`);

  const headers = await page.evaluate(async () =>
    Object.fromEntries((await fetch('/index.html')).headers),
  );
  expect(headers['content-security-policy']).toContain("script-src 'self'");
  expect(headers['x-content-type-options']).toBe('nosniff');
  const ran = await page.evaluate(async () => {
    const script = document.createElement('script');
    script.textContent = 'window.inlineRan = true';
    document.head.append(script);
    await new Promise((done) => setTimeout(done, 200));
    return { inline: window.inlineRan === true, blocked: window.blocked.splice(0) };
  });
  expect(ran).toEqual({ inline: false, blocked: ['script-src-elem'] });
  ok('security headers are there and an inline script is blocked');

  expect(await page.evaluate(() => typeof window.sweetHome?.post)).toBe('function');
  expect(
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length),
  ).toBe(0);
  expect(await page.evaluate(() => Notification.permission)).not.toBe('granted');
  ok('sweetHome is there, no service worker');

  const everyFile = [
    'cafeKit',
    'cellos',
    'chimes',
    'contrabass',
    'flute',
    'grand',
    'harp',
    'vibraphone',
    'violins',
  ].map((name) => `${name} 200`);
  await panelButton(page, 'Settings', 'Sound');
  const sounds = page.getByRole('group', { name: 'Sound while you focus' });
  await sounds.getByText('Lo-fi café', { exact: true }).first().click();
  await sounds.getByRole('button', { name: 'Listen' }).click();
  await expect
    .poll(() => files(page), { timeout: 15_000 })
    .toEqual(['cafeKit 200', 'contrabass 200', 'grand 200', 'vibraphone 200']);
  await expect.poll(() => level(page), { timeout: 15_000 }).toBeGreaterThan(-50);
  ok(`"Lo-fi café" can be listened to, sound at ${(await level(page)).toFixed(1)} dB`);
  await sounds.getByText('Magical library', { exact: true }).first().click();
  await expect.poll(() => files(page), { timeout: 15_000 }).toEqual(everyFile);
  await expect.poll(() => level(page), { timeout: 15_000 }).toBeGreaterThan(-50);
  ok(`"Magical library" can be listened to, sound at ${(await level(page)).toFixed(1)} dB`);
  await sounds.getByText('Steady calm', { exact: true }).first().click();
  await closePanel(page);
  await panelButton(page, 'Settings', 'Rhythm');
  await page.getByRole('dialog').getByText('Custom', { exact: false }).first().click();
  await page.getByRole('dialog').getByRole('spinbutton').first().fill('2');
  await closePanel(page);
  const began = Date.now();
  await button(page, 'Start focus').click();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Focus');
  await logged('session {"title":"Focus"');
  ok('a round starts and the program hears of it');

  await expect.poll(() => files(page), { timeout: 15_000 }).toEqual(everyFile);
  await expect.poll(() => level(page), { timeout: 15_000 }).toBeGreaterThan(-50);
  ok(`"Steady calm" on recorded instruments, sound at ${(await level(page)).toFixed(1)} dB`);

  await logged('floating True');
  const inFloating = () =>
    page.evaluate(() => {
      const floating = window.documentPictureInPicture.window;
      return (
        floating && {
          width: floating.innerWidth,
          rules: floating.document.styleSheets[0].cssRules.length,
        }
      );
    });
  await expect.poll(inFloating).toMatchObject({ width: 320 });
  expect((await inFloating()).rules).toBeGreaterThan(100);
  const small = windows('list').find((w) => w.tool);
  expect(small.topmost).toBe(true);
  const press = (name) =>
    page.evaluate((name) => {
      const buttons = window.documentPictureInPicture.window.document.querySelectorAll('button');
      [...buttons].find((b) => b.innerText === name).click();
    }, name);
  await press('Pause');
  await expect(button(page, 'Resume')).toBeVisible();
  await press('Resume');
  ok(`floating window stays on top (${small.width}x${small.height}), styled, its buttons work`);

  windows('minimise');
  expect(windows('list').find((w) => !w.tool).minimised).toBe(true);
  expect(windows('list').some((w) => w.tool && !w.minimised)).toBe(true);
  ok('floating window stays while the main window is minimised');
  windows('closeFloating');
  await expect.poll(inFloating).toBeNull();
  ok('closing the floating window tells the page');

  const minimisedAt = Date.now();
  await usage('minimised, sound on', 30);
  expect(await level(page)).toBeGreaterThan(-50);
  await logged('alert True', 180_000);
  const late = (Date.now() - began) / 1000;
  expect(late).toBeGreaterThan(115);
  expect(late).toBeLessThan(135);
  // Wait on into the break.
  await sleep(Math.max(0, 65_000 - (Date.now() - minimisedAt)));
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Break');
  await expect.poll(() => level(page), { timeout: 15_000 }).toBeGreaterThan(-50);
  const state = await page.evaluate(() => document.visibilityState);
  ok(
    `${Math.round((Date.now() - minimisedAt) / 1000)} s minimised (page "${state}"): the round ended after ` +
      `${late.toFixed(0)} s of 120, the alert reached the program, sound goes on`,
  );
  windows('clickNotice');
  await logged('front');
  windows('restore');
  ok('a click on the notification brings the window back');

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await usage('open, room moving, sound on');
  await page.emulateMedia({ reducedMotion: null });

  await expect.poll(() => filled(page)).toBe(true);
  await page.keyboard.press('f');
  await expect.poll(() => filled(page)).toBe(false);
  await page.keyboard.press('f');
  await expect.poll(() => filled(page)).toBe(true);
  await panelButton(page, 'Menu', 'Leave full screen');
  await expect.poll(() => filled(page)).toBe(false);
  await panelButton(page, 'Menu', 'Full screen');
  await expect.poll(() => filled(page)).toBe(true);
  // Esc belongs to the menu alone.
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await closePanel(page);
  await panelButton(page, 'Menu', 'Minimise');
  await expect.poll(() => windows('list').find((w) => !w.tool).minimised).toBe(true);
  windows('restore');
  await expect.poll(() => filled(page)).toBe(true);
  ok('opens on the whole screen; F and the menu leave it, fill it and minimise');

  await panelButton(page, 'Menu', 'Support');
  await page.getByRole('dialog').locator('a[href^="https://"]').first().click();
  await logged('outside https://');
  // By the mouse alone: a click on the locator would wait for a page that never comes.
  const call = await page.getByRole('dialog').locator('a[href^="tel:"]').first().boundingBox();
  await page.mouse.click(call.x + call.width / 2, call.y + call.height / 2);
  await logged('outside tel:');
  // Playwright goes on waiting for the call to become a page, so ask the page itself.
  await page.keyboard.press('Escape');
  await expect
    .poll(() =>
      page.evaluate(() => document.querySelectorAll('dialog[open], [role=dialog]').length),
    )
    .toBe(0);
  await page.evaluate(() => void (location.href = 'https://example.org/'));
  await logged('refused https://example.org/');
  await page.evaluate(() => void window.open('https://example.org/popup'));
  await sleep(1000);
  await page.evaluate(() => void (location.href = 'http://example.org/plain'));
  await logged('refused http://example.org/plain');
  expect(page.url()).toBe(`${ORIGIN}/index.html`);
  expect(log().some((line) => line.startsWith('outside http:'))).toBe(false);
  expect(browser.contexts()[0].pages()).toHaveLength(1);
  ok('links go to the real browser (https and tel only), the window goes nowhere else');
  // The refusal is noted before the browser has given the page up, and a reload in between fails.
  await sleep(1000);
  await page.reload();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Break');

  await page.evaluate(() => {
    window.sweetHome.post('not json');
    window.sweetHome.post('{"type":"nonsense"}');
    window.sweetHome.post(
      JSON.stringify({ type: 'save', name: '..\\..\\evil.bat', content: '{}' }),
    );
  });
  await logged('saved evil.txt');
  ok('odd messages are ignored, a file name with folders becomes a plain name');

  const first = await backup(page);
  expect(first.name).toMatch(/^home-sweet-home-backup-\d{4}-\d\d-\d\d\.json$/);
  expect(first.file.sessions.length).toBeGreaterThan(0);
  ok(`the backup is written to a file (${first.name}, ${first.file.sessions.length} session)`);
  expect(await page.evaluate(() => window.blocked)).toEqual([]);

  const second = launch();
  expect(await exitOf(second)).toBe(0);
  await logged('front');
  ok('a second start ends at once and brings the first window to the front');

  const size = () => {
    const { width, height } = windows('list').find((w) => !w.tool);
    return `${width}x${height}`;
  };
  await page.keyboard.press('f');
  await expect.poll(() => filled(page)).toBe(false);
  windows('resize');
  await close(browser);

  ({ page, browser } = await start());
  await expect.poll(() => filled(page)).toBe(true);
  await page.keyboard.press('f');
  await expect.poll(size).toBe('1000x700');
  const again = await backup(page);
  expect(again.file.sessions.map((s) => s.id)).toEqual(first.file.sessions.map((s) => s.id));
  ok('after a restart it fills the screen again; the entries and the small size are still there');
  await page.keyboard.press('f');
  await expect.poll(() => filled(page)).toBe(true);
  const gone = exitOf(app);
  await panelButton(page, 'Menu', 'Close the app').catch(() => undefined);
  expect(await gone).toBe(0);
  await browser.close().catch(() => undefined);
  ok('"Close the app" in the menu closes it');
  console.log('All checks passed.');
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  if (app && app.exitCode === null) app.kill();
  await sleep(1500);
  rmSync(data, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
  process.exit(process.exitCode);
}
