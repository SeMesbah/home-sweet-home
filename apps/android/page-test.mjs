/**
 * Tries the page of the built APK in the Chrome of this computer, without a window: the files as the
 * app serves them, and page/page.js. Android itself is not in it, that is emulator-test.mjs.
 * Run after build.mjs: node apps/android/page-test.mjs [--debug]
 */
import { deepEqual, equal, ok } from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import * as sdk from './tools/sdk.mjs';

const work = sdk.workFolder();
const source = (folder, name) => join(sdk.here, folder, `${name}.java`);
sdk.java('jar', ['--extract', '--file', sdk.apkFile(process.argv.includes('--debug'))], {
  cwd: work,
});
sdk.java('javac', [
  ...['--release', '17', '-encoding', 'UTF-8', '-d', join(work, 'server')],
  source('java/app/homesweethome', 'Site'),
  source('test', 'SiteServer'),
]);
const server = spawn(
  join(
    process.env.JAVA_HOME ??
      (process.platform === 'win32' ? 'C:/Program Files/Java/jdk-25' : '/usr'),
    'bin',
    'java',
  ),
  ['-cp', join(work, 'server'), 'app.homesweethome.SiteServer', join(work, 'assets')],
  { stdio: ['ignore', 'pipe', 'inherit'] },
);
const [port] = await once(server.stdout, 'data');
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL ?? 'chrome',
  args: ['--autoplay-policy=no-user-gesture-required'],
});

try {
  const phone = await browser.newContext({
    viewport: { width: 412, height: 915 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await phone.newPage();
  const problems = [];
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
  page.on('pageerror', (error) => problems.push(String(error)));
  await page.addInitScript(() => {
    window.told = [];
    // Which files of recorded notes the page got. Without them other instruments would play.
    window.recorded = [];
    const load = window.fetch;
    window.fetch = async (...args) => {
      const answer = await load(...args);
      const name = /([a-zA-Z]+)-[^/]*\.bin$/.exec(answer.url)?.[1];
      if (name) window.recorded.push(`${name} ${answer.status}`);
      return answer;
    };
    window.sweetHome = { post: (message) => window.told.push(JSON.parse(message)) };
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (...args) {
      if (args[0] instanceof AudioDestinationNode) {
        window.tap = new AnalyserNode(this.context, { fftSize: 8192 });
        connect.call(this, window.tap);
        window.context = this.context;
      }
      return connect.apply(this, args);
    };
  });
  const level = () =>
    page.evaluate(() => {
      const wave = new Float32Array(window.tap.fftSize);
      window.tap.getFloatTimeDomainData(wave);
      return 10 * Math.log10(wave.reduce((sum, v) => sum + v * v, 0) / wave.length);
    });
  const until = (what, test, arg) =>
    page.waitForFunction(test, arg, { timeout: 20_000 }).catch(() => {
      throw new Error(`never: ${what}`);
    });
  const told = (type) => page.evaluate((t) => window.told.filter((m) => m.type === t), type);
  const button = (name) => page.getByRole('button', { name, exact: true });

  const response = await page.goto(`http://localhost:${Number(port)}/`);
  ok(response.headers()['content-security-policy'].startsWith("default-src 'self'"));
  await button('Start focus').waitFor();
  equal(await page.evaluate(() => window.isSecureContext), true);
  const refused = page.evaluate(
    () =>
      new Promise((done) =>
        document.addEventListener('securitypolicyviolation', (e) => done(e.violatedDirective)),
      ),
  );
  await page.evaluate(() => {
    const script = document.createElement('script');
    script.textContent = 'window.broken = true';
    document.head.append(script);
  });
  equal(await refused, 'script-src-elem');
  equal(await page.evaluate(() => window.broken), undefined);
  equal(problems.length, 1, problems.join('\n'));
  problems.length = 0;
  console.log('ok  page, fonts and security policy');

  equal(await page.evaluate(() => window.sweetHomeApp.back()), false);
  await button('Menu').click();
  await page.getByRole('dialog').waitFor();
  equal(await page.evaluate(() => window.sweetHomeApp.back()), true);
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  console.log('ok  back closes a panel, and says when there is none');

  await button('Settings').click();
  /** The loudest moment of three seconds, because music has pauses. */
  const loudest = async () => {
    let most = -Infinity;
    for (let n = 0; n < 12; n++) {
      await page.waitForTimeout(250);
      most = Math.max(most, await level());
    }
    return most;
  };
  let heard;
  const sounds = page.getByRole('group', { name: 'Sound while you focus' });
  const files = () => page.evaluate(() => [...new Set(window.recorded)].sort());
  await sounds.getByText('Lo-fi café', { exact: true }).first().click();
  await sounds.getByRole('button', { name: 'Listen' }).click();
  await until('the notes of the café', () => new Set(window.recorded).size === 4);
  deepEqual(await files(), ['cafeKit 200', 'contrabass 200', 'grand 200', 'vibraphone 200']);
  heard = await loudest();
  ok(heard > -50, `only ${heard} dB`);
  console.log(`ok  "Lo-fi café" can be listened to, ${Math.round(heard)} dB`);
  await sounds.getByText('Magical library', { exact: true }).first().click();
  await until('the notes of the library', () => new Set(window.recorded).size === 9);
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
  deepEqual(await files(), everyFile);
  await page.waitForTimeout(1500);
  heard = await loudest();
  ok(heard > -50, `only ${heard} dB`);
  console.log(`ok  "Magical library" can be listened to, ${Math.round(heard)} dB`);
  await sounds.getByText('Steady calm', { exact: true }).first().click();
  await page.evaluate(() => window.sweetHomeApp.back());
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  await button('Start focus').click();
  await until('audible', () => window.told.some((m) => m.type === 'audible' && m.on));
  const [session] = await told('session');
  equal(session.session.title, 'Focus');
  ok(session.session.endsAt > Date.now());
  deepEqual(await files(), everyFile);
  heard = await loudest();
  ok(heard > -50, `only ${heard} dB`);
  console.log(`ok  workers and "Steady calm" on recorded instruments, ${Math.round(heard)} dB`);

  await page.evaluate(() => window.sweetHomeApp.hold(true));
  await until('suspended', () => window.context.state === 'suspended');
  const clock = await page.getByRole('timer').innerText();
  await page.waitForTimeout(2500);
  ok((await page.getByRole('timer').innerText()) !== clock, 'the clock stood still');
  await page.evaluate(() => window.sweetHomeApp.hold(false));
  await until('running', () => window.context.state === 'running');
  await page.waitForTimeout(1500);
  ok((await level()) > -50, `only ${await level()} dB after a hold`);
  equal((await told('audible')).length, 2);
  console.log('ok  a call takes the sound but not the time, and the sound comes back');

  await button('Pause').click();
  await page.evaluate(() => window.sweetHomeApp.hold(true));
  await until('suspended', () => window.context.state === 'suspended');
  await button('Resume').click();
  await until('soundWanted', () => window.told.some((m) => m.type === 'soundWanted'));
  equal(await page.evaluate(() => window.context.state), 'suspended');
  console.log('ok  a press on Resume asks the app for sound');

  const clockWas = await page.getByRole('timer').innerText();
  await page.waitForTimeout(1500);
  await page.close();
  // A new page has nothing of the old one but what is stored, as after Android closed the app.
  const next = await phone.newPage();
  await next.addInitScript(() => (window.sweetHome = { post() {} }));
  await next.goto(`http://localhost:${Number(port)}/`);
  await next.getByRole('button', { name: 'Turn sound back on' }).waitFor();
  const seconds = (text) => text.split(':').reduce((sum, part) => sum * 60 + Number(part), 0);
  const gone = seconds(clockWas) - seconds(await next.getByRole('timer').innerText());
  ok(gone >= 1 && gone < 20, `${gone} s`);
  await next.getByRole('button', { name: 'Menu', exact: true }).click();
  await next.getByRole('button', { name: 'End session', exact: true }).click();
  await next.waitForFunction(() => localStorage.getItem('nook-app-open') === null);
  console.log(
    'ok  the session comes back after the app was closed, and stays away once it is ended',
  );

  deepEqual(problems, []);
} finally {
  await browser.close();
  server.kill();
  await once(server, 'exit');
  rmSync(work, { recursive: true, force: true });
}
