/* eslint-disable @typescript-eslint/no-unused-vars -- first.js and second.js use all of this. */
// Runs inside the page before anything else. `run.sh` puts it in front of first.js and second.js
// and says in `hasSpeaker` whether this Mac can play sound. TestRun.swift answers `ask`.
const ask = (message) => window.webkit.messageHandlers.test.postMessage(message);
const wait = (seconds) => ask({ do: 'wait', seconds });
const snapshot = (name) => ask({ do: 'snapshot', name });
const state = () => ask({ do: 'state' });

/** What went wrong in the page, and what its own security policy refused. */
const problems = [];
const refused = [];
window.addEventListener(
  'error',
  (e) => problems.push(e.message || `not loaded: ${e.target}`),
  true,
);
window.addEventListener('unhandledrejection', (e) => problems.push(String(e.reason)));
document.addEventListener('securitypolicyviolation', (e) =>
  refused.push(`${e.effectiveDirective} ${e.blockedURI}`),
);
for (const kind of ['error', 'warn']) {
  const say = console[kind];
  console[kind] = (...words) => {
    problems.push(words.join(' '));
    say.apply(console, words);
  };
}

/** Listens in on what goes to the speakers. */
let ear;
const { connect } = AudioNode.prototype;
AudioNode.prototype.connect = function (...args) {
  if (args[0] instanceof AudioDestinationNode) {
    ear = new AnalyserNode(this.context, { fftSize: 8192 });
    connect.call(this, ear);
  }
  return connect.apply(this, args);
};
function level() {
  if (!ear) return -Infinity;
  const wave = new Float32Array(ear.fftSize);
  ear.getFloatTimeDomainData(wave);
  return 10 * Math.log10(wave.reduce((sum, v) => sum + v * v, 0) / wave.length);
}

/** Thrown for what is worth knowing but does not stop the app from being used. */
class Warning extends Error {}

function expect(condition, message) {
  if (!condition) throw new Error(message);
}

async function until(what, look, seconds = 10) {
  const end = Date.now() + seconds * 1000;
  for (;;) {
    const found = await look();
    if (found) return found;
    expect(Date.now() < end, `waited ${seconds} s for ${what}`);
    await wait(0.25);
  }
}

const shown = (element) => element.getClientRects().length > 0;
const find = (label, selector = 'button') =>
  [...document.querySelectorAll(selector)].find(
    (element) => shown(element) && element.textContent.trim() === label,
  );
const heading = () => document.querySelector('.timerbar h2')?.textContent;

/** Clicks like a hand: the app sends the mouse to where the element is. */
async function tap(label, selector) {
  const element = await until(`"${label}"`, () => find(label, selector));
  element.scrollIntoView({ block: 'nearest' });
  await wait(0.3);
  const box = element.getClientRects()[0];
  await ask({ do: 'click', x: box.x + box.width / 2, y: box.y + box.height / 2 });
  await wait(0.5);
}

async function closePanel() {
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await until('the panel to close', () => !document.querySelector('[role="dialog"]'));
}

const stored = (table) =>
  new Promise((done, fail) => {
    const open = indexedDB.open('nook');
    open.onerror = () => fail(open.error);
    open.onsuccess = () => {
      const all = open.result.transaction(table).objectStore(table).getAll();
      all.onerror = () => fail(all.error);
      all.onsuccess = () => {
        open.result.close();
        done(all.result);
      };
    };
  });

async function events(start) {
  return (await state()).events.filter((event) => event.startsWith(start));
}

/** Goes on after a failure, so that one run shows everything. A step may return what it measured. */
function run(steps) {
  window.addEventListener('load', async () => {
    for (const [name, step] of Object.entries(steps)) {
      let result = 'passed';
      let detail = '';
      try {
        detail = await step();
      } catch (error) {
        result = error instanceof Warning ? 'warning' : 'failed';
        detail = error.message;
        if (result === 'failed') await snapshot(`failed ${name}`).catch(() => undefined);
        // A panel left open would make the next steps fail as well.
        await closePanel().catch(() => undefined);
      }
      await ask({ do: 'note', name, result, detail: String(detail ?? '') });
    }
    await ask({
      do: 'note',
      name: 'Nothing goes wrong in the page',
      result: problems.length ? 'failed' : 'passed',
      detail: problems.join('\n'),
    });
    await ask({ do: 'finish' });
  });
}
