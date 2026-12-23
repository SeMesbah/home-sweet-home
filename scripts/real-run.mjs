/**
 * Plays a real one-minute round in the installed Chrome with the tab hidden, using the real app.
 * Reports when the break began and whether everything fits in the floating window.
 * Usage: npm run build && npm run preview, then: node scripts/real-run.mjs [folder for the picture] [address] [--visible] [--reduced-motion]
 * It runs without showing a window unless --visible is given. The system's motion setting is
 * overridden, so that the animation is measured even where Windows has animations switched off.
 */
import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const visible = process.argv.includes('--visible');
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
    process.argv.includes('--reduced-motion')
      ? '--force-prefers-reduced-motion'
      : '--force-prefers-no-reduced-motion',
    ...(visible ? [] : ['--headless=new', '--mute-audio']),
    address,
  ],
  { stdio: 'ignore' },
);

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
const targets = () =>
  fetch(`http://127.0.0.1:${port}/json`)
    .then((r) => r.json())
    .catch(() => []);

try {
  let page;
  for (let i = 0; i < 60 && !page; i++) {
    await sleep(500);
    page = (await targets()).find((t) => t.type === 'page' && t.url === address);
  }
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
  await sleep(1500);
  await run(`(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const type = (input, value) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    [...document.querySelectorAll('input[name=rhythm]')][2].click();
    await wait(200);
    const [focus, rest] = document.querySelectorAll('.custom input');
    type(focus, '1'); await wait(100); type(rest, '1'); await wait(100);
    type(document.querySelector('input[type=range]'), '2'); await wait(100);
  })()`);
  await run(`window.startedAt = Date.now(); document.querySelector('button.primary').click()`);
  await sleep(1500);
  await run(`window.seen = []; {
    const read = () => documentPictureInPicture.window?.document.querySelector('h2')?.textContent;
    let last = read();
    new MutationObserver(() => { const now = read(); if (now !== last) { last = now; seen.push([now, Date.now() - startedAt]); } })
      .observe(documentPictureInPicture.window.document.body, { subtree: true, childList: true, characterData: true });
  }`);
  await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' });
  const { webSocketDebuggerUrl } = await fetch(`http://127.0.0.1:${port}/json/version`).then((r) =>
    r.json(),
  );
  const browser = await connect(webSocketDebuggerUrl);
  const cpu = async () => {
    const { result } = await browser('SystemInfo.getProcessInfo');
    return Object.fromEntries(
      [...new Set(result.processInfo.map((p) => p.type))].map((t) => [
        t,
        result.processInfo.filter((p) => p.type === t).reduce((sum, p) => sum + p.cpuTime, 0),
      ]),
    );
  };
  // Pictures that differ from the one before, sampled every quarter of a second.
  await run(`window.pictures = { taken: 0, changed: 0 }; {
    const beat = new Worker(performance.getEntriesByType('resource').find((r) => r.name.includes('metronome.worker')).name, { type: 'module' });
    let before;
    beat.onmessage = () => {
      const c = documentPictureInPicture.window?.document.querySelector('canvas');
      const now = c?.toDataURL();
      pictures.taken++;
      if (now !== before) pictures.changed++;
      before = now;
    };
    setTimeout(() => beat.terminate(), 5000);
  }`);
  await sleep(12_000);
  const from = await cpu();
  await sleep(30_000);
  const to = await cpu();
  const load = Object.fromEntries(
    Object.keys(to).map((t) => [
      t,
      `${(((to[t] - (from[t] ?? 0)) / 30) * 100).toFixed(1)}% of one core`,
    ]),
  );
  await sleep(19_500);
  const report = await run(`(() => {
    const w = documentPictureInPicture.window, d = w.document.documentElement;
    return { tab: document.visibilityState, pictures, title: document.title, changes: seen,
      window: [w.innerWidth, w.innerHeight], content: [d.scrollWidth, d.scrollHeight],
      font: w.document.fonts.check('20px "Jersey 15"') };
  })()`);
  const floating = (await targets()).find(
    (t) => t.url === 'about:blank' && t.title !== 'about:blank' && t.id !== page.id,
  );
  if (floating && folder) {
    const shot = await (
      await connect(floating.webSocketDebuggerUrl)
    )('Page.captureScreenshot', { format: 'png' });
    if (shot.result)
      await writeFile(join(folder, 'floating-real.png'), Buffer.from(shot.result.data, 'base64'));
  }
  report.graphics = await run(
    `(() => { const g = document.createElement('canvas').getContext('webgl2'); const e = g?.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : null; })()`,
  );
  console.log(JSON.stringify({ ...report, load }, null, 2));
  await send('Browser.close');
} finally {
  child.kill();
  await sleep(1500);
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }).catch(
    () => {},
  );
  process.exit();
}
