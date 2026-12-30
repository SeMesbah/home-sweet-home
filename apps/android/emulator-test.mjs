/**
 * Tries the debug app on a running emulator or a connected phone, over adb and the DevTools socket
 * of its WebView. Made for .github/workflows/android.yml. On a phone it deletes the app's entries.
 * Run after "build.mjs --debug": node apps/android/emulator-test.mjs
 */
import { equal, ok } from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { _android } from '@playwright/test';
import { apkFile, here, PACKAGE } from './tools/sdk.mjs';

const SCREEN_OFF_S = 90;
const pictures = join(here, 'build', 'screenshots');
mkdirSync(pictures, { recursive: true });

const adbProgram = process.env.ANDROID_HOME
  ? join(process.env.ANDROID_HOME, 'platform-tools', 'adb')
  : 'adb';
const adb = (...args) => execFileSync(adbProgram, args, { maxBuffer: 1 << 28 });
const shell = (command) => adb('shell', command).toString().trim();
const picture = (name) =>
  writeFileSync(join(pictures, `${name}.png`), adb('exec-out', 'screencap', '-p'));
const said = [];
const note = (text) => {
  said.push(text);
  console.log(text);
};
const say = (text) => note(`ok  ${text}`);
/** Shown beside the run on GitHub, readable without signing in. */
const onGitHub = (kind, text) => {
  if (!process.env.GITHUB_ACTIONS) return;
  // GitHub drops long messages and some with special characters.
  const plain = text.replace(/[^\w .,:=()/-]+/g, ' ').slice(0, 600);
  console.log(`\n::${kind} title=Android app::${plain}`);
};

async function until(what, test, seconds = 30) {
  const end = Date.now() + seconds * 1000;
  let last;
  do {
    try {
      if (await test()) return;
      last = undefined;
    } catch (error) {
      last = error;
    }
    await wait(500);
  } while (Date.now() < end);
  throw new Error(`Not within ${seconds} s: ${what}`, { cause: last });
}

const service = () => shell(`dumpsys activity services ${PACKAGE}`);
const inFront = () =>
  shell('dumpsys activity activities | grep -E "topResumedActivity|mResumedActivity"').includes(
    PACKAGE,
  );
/** The window that gets the keys. While the phone turns, it can be none, and a key press is lost. */
const keysGoTo = () => shell('dumpsys window | grep mCurrentFocus');
/** Only the locks held now. Android also keeps a log of those that were given back. */
const holdsWakeLock = () => /_WAKE_LOCK +'HomeSweetHome:session'/.test(shell('dumpsys power'));
const turn = (rotation) => {
  shell('settings put system accelerometer_rotation 0');
  shell(`settings put system user_rotation ${rotation}`);
};

let device;
async function open() {
  shell(`am start -W -n ${PACKAGE}/.MainActivity`);
  for (let attempt = 1; ; attempt++) {
    try {
      const view = await device.webView({ pkg: PACKAGE }, { timeout: 60_000 });
      const page = await view.page();
      page.setDefaultTimeout(30_000);
      await page.getByRole('main').waitFor();
      return page;
    } catch (error) {
      // Playwright offers the window of an app that was stopped for a moment longer.
      if (attempt === 6 || !error.message.includes('has been closed')) throw error;
      await wait(2000);
    }
  }
}

/** The same measurement as in tests/e2e/listen.ts. */
async function listenIn(page) {
  await page.addInitScript(() => {
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (...args) {
      if (args[0] instanceof AudioDestinationNode) {
        window.tap = new AnalyserNode(this.context, { fftSize: 8192 });
        connect.call(this, window.tap);
      }
      return connect.apply(this, args);
    };
  });
  await page.reload();
}
const state = (page) =>
  page.evaluate(() => {
    const wave = new Float32Array(window.tap.fftSize);
    window.tap.getFloatTimeDomainData(wave);
    const [minutes, seconds] = document
      .querySelector('[role=timer]')
      .textContent.split(':')
      .map(Number);
    return {
      db: 10 * Math.log10(wave.reduce((sum, v) => sum + v * v, 0) / wave.length),
      context: window.tap.context.state,
      heardFor: window.tap.context.currentTime,
      left: minutes * 60 + seconds,
      visibility: document.visibilityState,
    };
  });
const entries = (page) =>
  page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const request = indexedDB.open('nook');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const count = request.result.transaction('sessions').objectStore('sessions').count();
          count.onsuccess = () => {
            request.result.close();
            resolve(count.result);
          };
          count.onerror = () => reject(count.error);
        };
      }),
  );
const button = (page, name) => page.getByRole('button', { name, exact: true });

async function start(page) {
  await listenIn(page);
  const found = await page.evaluate(async () => {
    const response = await fetch('/');
    const refused = new Promise((done) =>
      document.addEventListener('securitypolicyviolation', () => done(true), { once: true }),
    );
    const script = document.createElement('script');
    script.textContent = 'window.broken = true';
    document.head.append(script);
    return {
      policy: response.headers.get('content-security-policy'),
      refused: await refused,
      broken: 'broken' in window,
      secure: isSecureContext,
      app: 'sweetHome' in window,
      webView: navigator.userAgent.match(/Chrome\/([\d.]+)/)?.[1],
    };
  });
  ok(found.policy?.startsWith("default-src 'self'"), JSON.stringify(found));
  equal(found.refused && !found.broken && found.secure && found.app, true, JSON.stringify(found));
  say(`page and security policy, WebView ${found.webView}`);

  const lies = () =>
    page.locator('#root').evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).b === 1);
  await until('the page lies turned', lies);
  await button(page, 'Start focus').waitFor();
  picture('1-upright');
  await page.evaluate(() => (window.sameOne = true));
  turn(1);
  await until('the page stands in a lying phone', async () => !(await lies()));
  await wait(1000);
  picture('2-lying');
  equal(await page.evaluate(() => window.sameOne), true, 'turning the phone loaded the page again');
  turn(0);
  await until('the page lies turned again', lies);
  say('turning the phone');

  await until('the app gets the keys', () => keysGoTo().includes(PACKAGE));
  await wait(1000);
  shell('input keyevent KEYCODE_BACK');
  await until('back leaves the app', () => {
    if (inFront()) throw new Error(`the keys go to ${keysGoTo()}`);
    return true;
  });
  shell(`am start -W -n ${PACKAGE}/.MainActivity`);
  await button(page, 'Menu').click();
  await page.getByRole('dialog').waitFor();
  picture('3-menu');
  shell('input keyevent KEYCODE_BACK');
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  equal(inFront(), true, 'back closed the panel and the app');
  say('back button');
}

async function focus(page) {
  await button(page, 'Start focus').click();
  await until('sound', async () => (await state(page)).db > -50);
  await until('foreground service', () => service().includes('isForeground=true'));
  equal(holdsWakeLock(), true, 'no wake lock');
  await until('audio focus', () => shell('dumpsys audio').includes(`pack: ${PACKAGE}`));
  picture('4-focus');
  say('focus with sound');

  const before = await state(page);
  const at = Date.now();
  shell('input keyevent KEYCODE_SLEEP');
  // The deepest sleep a phone knows, which else takes about an hour on a table.
  shell('dumpsys battery unplug');
  note(`    ${shell('dumpsys deviceidle force-idle')}`);
  const levels = [];
  while (Date.now() - at < SCREEN_OFF_S * 1000) {
    await wait(10_000);
    levels.push(Math.round((await state(page)).db));
  }
  const asleep = shell('dumpsys power').match(/mWakefulness=(\w+)/)?.[1];
  const drawn = await page.evaluate(
    () =>
      new Promise((done) => {
        let frames = 0;
        const count = () => {
          frames++;
          requestAnimationFrame(count);
        };
        requestAnimationFrame(count);
        setTimeout(() => done(frames / 3), 3000);
      }),
  );
  note(`    phone ${asleep}, ${drawn.toFixed(1)} pictures a second`);
  const after = await state(page);
  const passed = (Date.now() - at) / 1000;
  note(
    `    ${passed.toFixed(0)} s, levels ${levels.join(' ')} ${JSON.stringify({ before, after })}`,
  );
  shell('dumpsys deviceidle unforce');
  shell('dumpsys battery reset');
  shell('input keyevent KEYCODE_WAKEUP');
  shell('wm dismiss-keyguard');
  ok(asleep === 'Asleep' || asleep === 'Dozing', `the phone was ${asleep}`);
  ok(Math.abs(before.left - after.left - passed) < 5, 'the timer did not go on');
  ok(Math.abs(after.heardFor - before.heardFor - passed) < 5, 'the sound did not go on');
  ok(levels.filter((db) => db > -50).length >= levels.length - 1, 'the sound fell silent');
  say(`${SCREEN_OFF_S} s with the screen off`);
}

/** Only the system may say that headphones were unplugged, so this needs `adb root`. */
async function unplug(page, isRoot) {
  if (!isRoot) return note('--  headphones not tried: no root');
  await until('the app is seen again', inFront);
  shell('am broadcast -a android.media.AUDIO_BECOMING_NOISY');
  await until('silence', async () => (await state(page)).context === 'suspended');
  picture('5-unplugged');
  await button(page, 'Pause').evaluate((e) => e.click());
  await button(page, 'Resume').evaluate((e) => e.click());
  await until('sound again', async () => (await state(page)).db > -50);
  say('unplugged headphones');
}

/** Ringing depends on the telephone app of the emulator, so it is only reported. */
async function call(page) {
  try {
    adb('emu', 'gsm', 'call', '5550100');
    await until(
      'silence during a call',
      async () => (await state(page)).context === 'suspended',
      15,
    );
    adb('emu', 'gsm', 'cancel', '5550100');
    await until('sound after the call', async () => (await state(page)).db > -50, 15);
    say('a phone call');
  } catch (error) {
    note(`--  a phone call could not be shown: ${error.message}`);
  }
}

async function comeBack(page) {
  await button(page, 'Rest now').click();
  await until('an entry', async () => (await entries(page)) > 0);
  const kept = await entries(page);
  // Stored things reach the disk within seconds.
  await wait(8000);
  shell(`am force-stop ${PACKAGE}`);
  const next = await open();
  await next.getByRole('timer').waitFor();
  equal(await entries(next), kept);
  await until('service for the session that came back', () =>
    service().includes('isForeground=true'),
  );
  picture('6-back');
  say('entries and session after the app was stopped');

  await button(next, 'Menu').click();
  await button(next, 'End session').click();
  // WebView keeps its page in a service that Android also counts as the app's.
  const services = () => [...new Set(service().match(/[\w.]+Service(?=[:\w]*[ }])/g))].join(', ');
  const ends = until('the service ends', () => !service().includes('.SessionService'));
  await ends.finally(() => note(`    services after the end: ${services() || 'none'}`));
  equal(holdsWakeLock(), false, 'the wake lock stayed');
  say('end of the session');
}

adb('root');
await wait(3000);
adb('wait-for-device');
const isRoot = shell('id -u') === '0';
shell('logcat -c');
// Right after its start a phone is not always ready to install.
await until(
  'the app is installed',
  () => {
    try {
      return adb('install', '-r', apkFile(true)).includes('Success');
    } catch (error) {
      throw new Error(String(error.stderr).slice(0, 800));
    }
  },
  90,
);
shell(`pm clear ${PACKAGE}`);
shell(`pm grant ${PACKAGE} android.permission.POST_NOTIFICATIONS`);
shell('input keyevent KEYCODE_WAKEUP');
shell('wm dismiss-keyguard');
turn(0);

try {
  [device] = await _android.devices();
  ok(device, 'no device');
  const page = await open();
  await start(page);
  await focus(page);
  await unplug(page, isRoot);
  await call(page);
  await comeBack(page);
  const crashes = shell('logcat -d -b crash');
  ok(!crashes.includes(PACKAGE), crashes);
  await device.close();
  for (const line of said.slice(-10)) onGitHub('notice', line);
} catch (error) {
  picture('failed');
  for (const line of said.slice(-9)) onGitHub('notice', line);
  onGitHub('error', `${error.message} ${error.cause?.message ?? ''}`);
  onGitHub('warning', error.stack.split('\n').slice(-6).join(' '));
  console.log(shell('logcat -d -t 400'));
  throw error;
}
