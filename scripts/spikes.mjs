/**
 * Runs the browser proof in the installed Chrome (or Edge), driven over its debugging port.
 * Playwright is not used here: it switches off the very background throttling being measured.
 * Usage: npm run build && npm run preview, then: node scripts/spikes.mjs [minutes] [chrome|msedge] [part of a scenario name]
 */
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const minutes = Number(process.argv[2] ?? 8);
const browser = process.argv[3] ?? 'chrome';
const executable = {
  chrome: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  msedge: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
}[browser];
const only = process.argv[4] ?? '';
const page = 'http://localhost:4173/spike.html';
// Volume 0.1 is 40 dB below full: hardly to be noticed, but the browser still counts it as sound.
// The preset "Late night" plays through the real mixer, so a gap in it would show.
const scenarios = {
  'muted, no floating window': { sound: false, float: false },
  'muted, floating window': { sound: false, float: true },
  'sound, floating window': { sound: true, float: true, level: 0.1 },
};

function connect(url) {
  const socket = new WebSocket(url);
  const waiting = new Map();
  let id = 0;
  socket.onmessage = (m) => {
    const reply = JSON.parse(m.data);
    waiting.get(reply.id)?.(reply);
    waiting.delete(reply.id);
  };
  const send = (method, params = {}) =>
    new Promise((resolve) => {
      waiting.set(++id, resolve);
      socket.send(JSON.stringify({ id, method, params }));
    });
  return new Promise((resolve, reject) => {
    socket.onopen = () => resolve({ send, close: () => socket.close() });
    socket.onerror = reject;
  });
}

async function run([name, options], index) {
  const port = (browser === 'chrome' ? 9340 : 9360) + index;
  const profile = await mkdtemp(join(tmpdir(), 'nook-spike-'));
  const child = spawn(
    executable,
    [
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profile}`,
      '--no-first-run',
      '--no-default-browser-check',
      page,
    ],
    { stdio: 'ignore' },
  );
  try {
    let target;
    for (let i = 0; i < 60 && !target; i++) {
      await sleep(500);
      const list = await fetch(`http://127.0.0.1:${port}/json`)
        .then((r) => r.json())
        .catch(() => []);
      target = list.find((t) => t.type === 'page' && t.url === page);
    }
    if (!target) throw new Error('browser did not open the page');
    const tab = await connect(target.webSocketDebuggerUrl);
    const evaluate = async (expression) => {
      const { result } = await tab.send('Runtime.evaluate', {
        expression,
        userGesture: true,
        awaitPromise: true,
        returnByValue: true,
      });
      if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
      return result.result.value;
    };
    await sleep(1000);
    await evaluate(`runProof(${JSON.stringify({ minutes, ...options })})`);
    await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' });
    await sleep(minutes * 60_000 + 3000);
    const report = await evaluate('window.proof');
    await tab.send('Browser.close');
    tab.close();
    return { name, ...report };
  } finally {
    child.kill();
    await sleep(1500);
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }).catch(
      () => {},
    );
  }
}

const results = await Promise.allSettled(
  Object.entries(scenarios)
    .filter(([name]) => name.includes(only))
    .map(run),
);
console.log(
  JSON.stringify(
    { browser, minutes, results: results.map((r) => r.value ?? String(r.reason)) },
    null,
    2,
  ),
);
