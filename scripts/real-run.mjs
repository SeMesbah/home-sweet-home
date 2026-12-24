/**
 * Measures what the real app costs in the installed Chrome, with rain chosen and a 1280 x 720 page.
 * Three runs of 30 seconds, one after the other, about 2 minutes in all:
 *   1. focus in the floating window while the tab is hidden
 *   2. focus with the page visible
 *   3. the page visible, from the first moment of a break
 * Reports the processor share of one core (page, graphics, everything), pictures a second, the longest
 * gap between two pictures, and whether everything fits in the floating window.
 *
 * Usage: npm run build && npm run preview, then:
 *   node scripts/real-run.mjs [folder for the picture] [address] [--hidden] [--reduced-motion]
 * It opens real browser windows unless --hidden is given, so warn the user first. The sound plays but
 * is muted. The system's motion setting is overridden, so that the animation is measured even where
 * Windows has animations switched off.
 */
import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const SECONDS = 30;
const SIZE = { width: 1280, height: 720 };
const hidden = process.argv.includes('--hidden');
const given = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const folder = given.find((a) => !a.startsWith('http'));
const address = new URL(given.find((a) => a.startsWith('http')) ?? 'http://localhost:4173/').href;
const port = 9391;
const profile = await mkdtemp(join(tmpdir(), 'nook-run-'));
const child = spawn(
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  [
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--mute-audio',
    `--window-size=${SIZE.width},${SIZE.height}`,
    process.argv.includes('--reduced-motion')
      ? '--force-prefers-reduced-motion'
      : '--force-prefers-no-reduced-motion',
    ...(hidden ? ['--headless=new'] : []),
    address,
  ],
  { stdio: 'ignore' },
);
let done = false;
child.on('exit', (code, signal) => {
  if (done) return;
  console.error(`Chrome closed before the end (code ${code}, signal ${signal}).`);
  process.exit(1);
});

async function connect(url) {
  const socket = new WebSocket(url);
  const waiting = new Map();
  let id = 0;
  socket.onmessage = (m) => {
    const r = JSON.parse(m.data);
    waiting.get(r.id)?.(r);
    waiting.delete(r.id);
  };
  await new Promise((ok, no) => {
    socket.onopen = ok;
    socket.onerror = no;
  });
  return (method, params = {}) =>
    new Promise((ok) => {
      waiting.set(++id, ok);
      socket.send(JSON.stringify({ id, method, params }));
    });
}
const debug = (path, options) => fetch(`http://127.0.0.1:${port}/json${path}`, options);
const targets = () =>
  debug('')
    .then((r) => r.json())
    .catch(() => []);

try {
  let page;
  for (let i = 0; i < 60 && !page; i++) {
    await sleep(500);
    page = (await targets()).find((t) => t.type === 'page' && t.url === address);
  }
  if (!page) throw new Error(`Chrome did not open ${address}`);
  const send = await connect(page.webSocketDebuggerUrl);
  const run = async (expression) => {
    const { result } = await send('Runtime.evaluate', {
      expression,
      userGesture: true,
      awaitPromise: true,
      returnByValue: true,
    });
    if (result.exceptionDetails)
      throw new Error(JSON.stringify(result.exceptionDetails.exception ?? result.exceptionDetails));
    return result.result.value;
  };
  const browser = await connect((await (await debug('/version')).json()).webSocketDebuggerUrl);

  /** Waits for something visible with exactly this text, then clicks it. */
  const click = async (selector, label) => {
    await run(`(async () => {
      for (let i = 0; i < 100; i++) {
        const found = [...document.querySelectorAll(${JSON.stringify(selector)})].find(
          (e) => e.checkVisibility() && (${JSON.stringify(label ?? null)} === null ||
            e.textContent.trim() === ${JSON.stringify(label ?? null)}));
        if (found) return found.click();
        await new Promise((r) => setTimeout(r, 100));
      }
      throw new Error('Not on the page: ' + ${JSON.stringify(`${selector} ${label ?? ''}`)});
    })()`);
    await sleep(200);
  };
  const tab = (name) => click('[role=tab]', name);
  const uncheck = async () => {
    if (await run(`document.querySelector('[role=tabpanel] input[type=checkbox]').checked`))
      await click('[role=tabpanel] input[type=checkbox]');
  };

  await click('.corner button.settings');
  // The page inside the window gets the asked size, where the screen is large enough for it.
  const [innerWidth, innerHeight] = await run(`[innerWidth, innerHeight]`);
  const { result: found } = await browser('Browser.getWindowForTarget', { targetId: page.id });
  await browser('Browser.setWindowBounds', {
    windowId: found.windowId,
    bounds: {
      width: found.bounds.width + SIZE.width - innerWidth,
      height: found.bounds.height + SIZE.height - innerHeight,
    },
  });
  await tab('Room');
  await click('[role=tabpanel] label', 'Rain');
  // A check-in comes by chance, and would make one run unlike the next.
  await tab('Check-ins');
  await uncheck();
  await click('.corner button.settings');

  const cpu = async () => {
    const { result } = await browser('SystemInfo.getProcessInfo');
    const sum = (type) =>
      result.processInfo
        .filter((p) => !type || p.type === type)
        .reduce((all, p) => all + p.cpuTime, 0);
    return { page: sum('renderer'), graphics: sum('GPU'), everything: sum() };
  };

  /** Counts the pictures drawn in the tab or the floating window, and watches the processor. */
  const measure = async (host) => {
    await run(`{
      const w = ${host};
      const proto = w.CanvasRenderingContext2D.prototype;
      w.plain ??= proto.putImageData;
      window.drawn = [];
      proto.putImageData = function (...args) {
        if (this.canvas.className === 'room') drawn.push(performance.now());
        return w.plain.apply(this, args);
      };
      window.from = performance.now();
    }`);
    const before = await cpu();
    const began = Date.now();
    await sleep(SECONDS * 1000);
    const after = await cpu();
    const passed = (Date.now() - began) / 1000;
    const pictures = await run(`(() => {
      const times = [from, ...drawn, performance.now()];
      let longest = 0;
      for (let i = 1; i < times.length; i++) longest = Math.max(longest, times[i] - times[i - 1]);
      return { aSecond: +(drawn.length / ((performance.now() - from) / 1000)).toFixed(1),
        longestGapMs: Math.round(longest) };
    })()`);
    const share = (type) => `${(((after[type] - before[type]) / passed) * 100).toFixed(1)}%`;
    return {
      processorOfOneCore: {
        page: share('page'),
        graphics: share('graphics'),
        everything: share('everything'),
      },
      picturesASecond: pictures.aSecond,
      longestGapMs: pictures.longestGapMs,
      tab: await run(`document.visibilityState`),
      scene: await run(
        `(${host}).document.querySelector('canvas.room')?.getAttribute('aria-label')?.split(',')[0]`,
      ),
    };
  };

  const report = {};
  const step = (what) => console.error(new Date().toLocaleTimeString(), what);
  step('the settings are made');

  await click('button.primary');
  await run(`(async () => {
    for (let i = 0; i < 100 && !documentPictureInPicture.window?.document.querySelector('canvas.room'); i++)
      await new Promise((r) => setTimeout(r, 100));
  })()`);
  // A new tab in front hides the app's tab.
  const other = await (await debug('/new?about:blank', { method: 'PUT' })).json();
  await sleep(4000);
  step('floating window, focus');
  report.floatingFocusTabHidden = await measure('documentPictureInPicture.window');
  Object.assign(
    report.floatingFocusTabHidden,
    await run(`(() => {
      const w = documentPictureInPicture.window, d = w.document.documentElement;
      return { window: [w.innerWidth, w.innerHeight], content: [d.scrollWidth, d.scrollHeight],
        font: w.document.fonts.check('20px "Jersey 15"') };
    })()`),
  );
  const floating = (await targets()).find(
    (t) => t.url === 'about:blank' && t.id !== other.id && t.id !== page.id,
  );
  if (floating && folder) {
    const shot = await (
      await connect(floating.webSocketDebuggerUrl)
    )('Page.captureScreenshot', { format: 'png' });
    if (shot.result)
      await writeFile(join(folder, 'floating-real.png'), Buffer.from(shot.result.data, 'base64'));
  }

  await debug(`/close/${other.id}`);
  await send('Page.bringToFront');
  await run(`documentPictureInPicture.window?.close()`);
  await click('.corner button.menu');
  await click('[role=dialog] button', 'End session');
  await click('.corner button.settings');
  await tab('Alerts');
  await uncheck();
  await click('.corner button.settings');

  await click('button.primary');
  await sleep(4000);
  step('page, focus');
  report.pageFocus = await measure('window');
  await click('.timerbar button', 'Rest now');
  step('page, break');
  report.pageFromBreakStart = await measure('window');

  report.page = await run(`({ size: [innerWidth, innerHeight], pixelRatio: devicePixelRatio })`);
  report.graphicsCard = await run(
    `(() => { const g = document.createElement('canvas').getContext('webgl2'); const e = g?.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : null; })()`,
  );
  console.log(JSON.stringify(report, null, 2));
  done = true;
  await send('Browser.close');
} catch (error) {
  // The clean-up below ends the script, so an error has to be shown here.
  console.error(error);
  process.exitCode = 1;
} finally {
  done = true;
  child.kill();
  await sleep(1500);
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }).catch(
    () => {},
  );
  process.exit();
}
