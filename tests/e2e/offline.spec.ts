/**
 * Installing, working without internet and updating. Each test serves its own copy of the build, so
 * that it can publish new versions and switch the server off.
 */
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { cpSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { preview, type PreviewServer } from 'vite';
import { offline } from '../../config/offline.ts';
import { level, listenIn } from './listen.ts';
import { choose, closePanel, openSettings, withoutFloatingWindow } from './panels.ts';

test.use({ serviceWorkers: 'allow' });

let server: PreviewServer;
let site: string;
let address: string;
/** What the server does with the made-up sound files, and how often each one was asked for. */
let down: boolean;
let refused: Map<string, 'error' | 'page'>;
let asked: Map<string, number>;

test.beforeEach(async () => {
  site = test.info().outputPath('site');
  cpSync(resolve(process.env.NOOK_DIST ?? 'dist'), site, { recursive: true });
  down = false;
  refused = new Map();
  asked = new Map();
  server = await preview({
    logLevel: 'silent',
    plugins: [
      {
        name: 'test-network',
        configurePreviewServer(server) {
          server.middlewares.use((request, response, next) => {
            if (down) return void request.socket.destroy();
            const name = /\/assets\/(test-.+)\.bin$/.exec(request.url ?? '')?.[1];
            if (!name) return next();
            asked.set(name, (asked.get(name) ?? 0) + 1);
            const how = refused.get(name);
            if (!how) return next();
            response.statusCode = how === 'error' ? 503 : 200;
            response.setHeader('Content-Type', 'text/html');
            response.end('<!doctype html>');
          });
        },
      },
    ],
    build: { outDir: site },
    preview: { port: 4400 + test.info().parallelIndex, strictPort: false },
  });
  address = server.resolvedUrls?.local[0] ?? '';
});

async function serverOff() {
  if (!server.httpServer.listening) return;
  if ('closeAllConnections' in server.httpServer) server.httpServer.closeAllConnections();
  await server.close();
}

test.afterEach(serverOff);

const button = (page: Page, name: string) =>
  page.getByRole('main').getByRole('button', { name }).first();
const heading = (page: Page) => page.getByRole('heading', { level: 2 });

/** Loads the app and waits until the service worker holds everything and serves the page. */
async function install(page: Page) {
  await page.goto(address);
  await expect(button(page, 'Start focus')).toBeVisible();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
}

async function start(page: Page) {
  await withoutFloatingWindow(page);
  await button(page, 'Start focus').click();
  await expect(heading(page)).toHaveText('Focus');
}

const worker = (page: Page) =>
  page.evaluate(async () => {
    const found = await navigator.serviceWorker.getRegistration();
    return { waiting: !!found?.waiting, installing: !!found?.installing };
  });

const lookForUpdate = (page: Page) =>
  page.evaluate(async () => void (await (await navigator.serviceWorker.ready).update()));

/** Asks once more if the page was just then loading itself again, to change to a new version. */
async function afterReload<T>(page: Page, read: () => Promise<T>): Promise<T> {
  try {
    return await read();
  } catch (error) {
    if (!String(error).includes('context was destroyed')) throw error;
    await page.waitForLoadState();
    return read();
  }
}

const versions = (page: Page) =>
  afterReload(page, () =>
    page.evaluate(async () =>
      (await caches.keys()).filter((name) => name !== 'home-sweet-home-active'),
    ),
  );

/** Publishes a new version: the page asks for a file that no earlier version has stored. */
function publish(number: number) {
  const file = `/assets/new-in-${number}.js`;
  writeFileSync(join(site, file), `window.build = ${number};\n`);
  const page = join(site, 'index.html');
  const tag = `<script type="module" src="${file}"></script></head>`;
  writeFileSync(page, readFileSync(page, 'utf8').replace('</head>', tag));
  const script = join(site, 'sw.js');
  const changed = readFileSync(script, 'utf8')
    .replace(/const VERSION = '[^']*'/, `const VERSION = 'test-${number}'`)
    .replace('const FILES = [', `const FILES = ["${file}",`);
  writeFileSync(script, changed);
}

/** Undefined also while the page is just loading again. */
const build = (page: Page) =>
  page.evaluate(() => (window as unknown as { build?: number }).build).catch(() => undefined);

function problemsOf(context: BrowserContext) {
  const problems: string[] = [];
  context.on('console', (m) => {
    if (m.type() === 'error') problems.push(m.text());
  });
  context.on('weberror', (e) => problems.push(e.error().message));
  return problems;
}

test('after one visit everything works without the server and without a network', async ({
  page,
  context,
}) => {
  const problems = problemsOf(context);
  await listenIn(page);
  await install(page);
  const script = await page.request.get(`${address}sw.js`);
  expect(script.headers()['cache-control']).toBe('no-cache');
  expect(script.headers()['content-security-policy']).toContain("default-src 'self'");
  await serverOff();
  for (const offline of [false, true]) {
    await context.setOffline(offline);
    const response = await page.reload();
    expect(response?.fromServiceWorker()).toBe(true);
    expect(response?.headers()['content-security-policy']).toContain("default-src 'self'");
    await expect(page.getByRole('main')).toBeVisible();
  }
  await start(page);
  await expect.poll(() => level(page), { timeout: 25_000 }).toBeGreaterThan(-50);
  await openSettings(page, 'Sound');
  await closePanel(page);
  await choose(page, 'Looking back');
  await expect(page.getByRole('dialog').getByText('Your data', { exact: true })).toBeVisible();
  await closePanel(page);
  await choose(page, 'Support');
  await expect(page.getByRole('dialog', { name: 'Support' })).toBeVisible();
  expect(problems).toEqual([]);
});

test('a new version waits during a session and takes over afterwards, keeping the entries', async ({
  page,
  context,
}) => {
  test.setTimeout(90_000);
  const problems = problemsOf(context);
  await install(page);
  await start(page);
  const second = await context.newPage();
  await second.goto(address);
  await expect(second.getByText('already open in another tab')).toBeVisible();
  const first = await versions(page);
  expect(first).toHaveLength(1);

  publish(2);
  await lookForUpdate(page);
  await expect.poll(async () => (await worker(page)).waiting).toBe(true);
  await page.waitForTimeout(3500);
  expect((await worker(page)).waiting).toBe(true);
  expect(await build(page)).toBeUndefined();

  // A reload in the session: the new page comes from the network while the old worker still serves,
  // and its new file is found although no stored version has it.
  const added = page.waitForResponse(/new-in-2\.js/);
  await page.reload();
  expect((await added).fromServiceWorker()).toBe(true);
  await expect.poll(() => build(page)).toBe(2);
  await expect(heading(page)).toHaveText('Focus');
  await page.waitForTimeout(3500);
  expect((await worker(page)).waiting).toBe(true);
  expect(await versions(page)).toHaveLength(2);
  expect(await build(second)).toBeUndefined();

  let loads = 0;
  page.on('load', () => loads++);
  await choose(page, 'End session');
  await expect.poll(() => loads, { timeout: 15_000 }).toBe(1);
  // The other tab moves on too, although it could not ask for it.
  await expect.poll(() => build(second), { timeout: 15_000 }).toBe(2);
  await page.waitForTimeout(3500);
  expect(loads).toBe(1);
  expect((await worker(page)).waiting).toBe(false);
  expect(await versions(page)).toEqual([...first, 'home-sweet-home-test-2']);
  await expect(button(page, 'Start focus')).toBeVisible();
  const sessions = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((done) => {
      const open = indexedDB.open('nook');
      open.onsuccess = () => done(open.result);
    });
    const count = db.transaction('sessions').objectStore('sessions').count();
    await new Promise((done) => (count.onsuccess = done));
    return count.result;
  });
  expect(sessions).toBe(1);

  // Only the version before this one is kept.
  publish(3);
  await lookForUpdate(page);
  await expect.poll(() => loads, { timeout: 15_000 }).toBe(2);
  await expect.poll(() => build(page)).toBe(3);
  expect(await versions(page)).toEqual(['home-sweet-home-test-2', 'home-sweet-home-test-3']);
  expect(problems).toEqual([]);
});

test('the emergency worker removes every copy, and open pages load from the network', async ({
  page,
}) => {
  await install(page);
  await start(page);
  cpSync(resolve('emergency/sw.js'), join(site, 'sw.js'));
  await lookForUpdate(page);
  await expect.poll(() => page.evaluate(async () => (await caches.keys()).length)).toBe(0);
  // The next load of the open page, even in a session.
  const response = await page.reload();
  expect(response?.fromServiceWorker()).toBe(false);
  await expect(heading(page)).toHaveText('Focus');
  await choose(page, 'End session');
  let loads = 0;
  page.on('load', () => loads++);
  await page.waitForTimeout(5000);
  expect(loads).toBe(0);
  expect(await page.evaluate(() => navigator.serviceWorker.controller)).toBeNull();
  expect(await versions(page)).toEqual([]);
  await expect
    .poll(() =>
      page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length),
    )
    .toBe(0);
});

test('Chrome finds an app that can be installed, with icons of the right sizes', async ({
  page,
}) => {
  await install(page);
  const manifest = await page.evaluate(async () => {
    const link = document.querySelector<HTMLLinkElement>('link[rel=manifest]');
    return (await fetch(link?.href ?? '')).json();
  });
  expect(manifest).toMatchObject({
    id: '/',
    name: 'Home Sweet Home',
    start_url: '/',
    scope: '/',
    display: 'standalone',
  });
  expect(manifest.short_name.length).toBeLessThanOrEqual(12);
  expect(manifest.orientation).toBeUndefined();

  const size = (url: string) =>
    page.evaluate(async (url) => {
      const response = await fetch(url);
      if (!response.ok) return `${response.status}`;
      const image = await createImageBitmap(await response.blob());
      return `${image.width}x${image.height}`;
    }, url);
  const icons = manifest.icons as { src: string; sizes: string; purpose?: string }[];
  expect(icons.map((icon) => icon.sizes)).toEqual(['192x192', '512x512', '512x512']);
  expect(icons.at(-1)?.purpose).toBe('maskable');
  for (const icon of icons) expect(await size(icon.src)).toBe(icon.sizes);
  expect(await size('/icons/apple-touch-icon.png')).toBe('180x180');

  const chrome = await page.context().newCDPSession(page);
  const { installabilityErrors } = await chrome.send('Page.getInstallabilityErrors');
  // A test browser keeps nothing, like a private window, where Chrome never offers to install.
  const errors = installabilityErrors.map((e) => e.errorId).filter((id) => id !== 'in-incognito');
  expect(errors).toEqual([]);
});

/** Publishes a version with these made-up sound files. The build step writes its sw.js. */
function publishSounds(...names: string[]) {
  const folder = join(site, 'assets');
  for (const file of readdirSync(folder))
    if (/^test-.+\.bin$/.test(file)) rmSync(join(folder, file));
  for (const name of names) writeFileSync(join(folder, `${name}.bin`), `sound ${name}`);
  const write = offline({ publicBuild: false }).writeBundle as (options: { dir: string }) => void;
  write({ dir: site });
}

/** The made-up sounds in the newest store. */
const storedSounds = (page: Page) =>
  afterReload(page, () =>
    page.evaluate(async () => {
      const names = (await caches.keys()).filter((name) => name !== 'home-sweet-home-active');
      const requests = await (await caches.open(names.at(-1) ?? '')).keys();
      return requests
        .map((request) => /\/(test-.+)\.bin$/.exec(request.url)?.[1])
        .filter(Boolean)
        .sort();
    }),
  );

const sound = (page: Page, name: string) =>
  page.evaluate(async (name) => (await fetch(`/assets/${name}.bin`)).text(), name);

test('a sound file that fails does not stop the page, and is stored later', async ({ page }) => {
  publishSounds('test-a', 'test-b', 'test-c', 'test-d');
  refused.set('test-b', 'error').set('test-c', 'page');
  await install(page);
  await expect.poll(() => storedSounds(page)).toEqual(['test-a', 'test-d']);
  expect(asked.get('test-b')).toBeGreaterThan(0);

  down = true;
  await page.reload();
  await expect(button(page, 'Start focus')).toBeVisible();
  expect(await sound(page, 'test-a')).toBe('sound test-a');

  // One is asked for by the page, the other is tried again at the next start.
  down = false;
  refused.delete('test-b');
  expect(await sound(page, 'test-b')).toBe('sound test-b');
  expect(await storedSounds(page)).toEqual(['test-a', 'test-b', 'test-d']);
  refused.clear();
  await page.reload();
  await expect.poll(() => storedSounds(page)).toEqual(['test-a', 'test-b', 'test-c', 'test-d']);
});

test('a new version loads no unchanged sound file again', async ({ page }) => {
  test.setTimeout(60_000);
  publishSounds('test-a', 'test-b');
  await install(page);
  await expect.poll(() => storedSounds(page)).toEqual(['test-a', 'test-b']);
  const first = await versions(page);

  publishSounds('test-a', 'test-c');
  await lookForUpdate(page);
  await expect.poll(() => storedSounds(page), { timeout: 15_000 }).toEqual(['test-a', 'test-c']);

  // The first store is deleted now. What it shared with the newer ones is still there.
  publishSounds('test-a', 'test-c', 'test-d');
  await lookForUpdate(page);
  await expect
    .poll(() => storedSounds(page), { timeout: 15_000 })
    .toEqual(['test-a', 'test-c', 'test-d']);
  await expect.poll(async () => (await versions(page)).includes(first[0] ?? '')).toBe(false);
  expect(Object.fromEntries(asked)).toEqual({
    'test-a': 1,
    'test-b': 1,
    'test-c': 1,
    'test-d': 1,
  });
});
