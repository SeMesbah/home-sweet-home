/**
 * Opens the app as it is installed on phones (not the debug app) on the connected emulator, starts
 * a round, leaves, comes back, and tells the phone's own words when the app stops. Made for
 * .github/workflows/android-versions.yml. Run after build.mjs: node apps/android/versions-test.mjs
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { apkFile, here, PACKAGE } from './tools/sdk.mjs';

const adbProgram = process.env.ANDROID_HOME
  ? join(process.env.ANDROID_HOME, 'platform-tools', 'adb')
  : 'adb';
const adb = (...args) =>
  execFileSync(adbProgram, args, { maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] });
const shell = (command) => adb('shell', `${command} || true`).toString().trim();
const pictures = join(here, 'build', 'screenshots');
mkdirSync(pictures, { recursive: true });
const picture = (name) =>
  writeFileSync(join(pictures, `${name}.png`), adb('exec-out', 'screencap', '-p'));

const release = shell('getprop ro.build.version.release');
const api = shell('getprop ro.build.version.sdk');
/** Beside the run on GitHub, readable without signing in. GitHub drops long and odd messages. */
const tell = (kind, text) => {
  console.log(text);
  if (!process.env.GITHUB_ACTIONS) return;
  const plain = text.replace(/[^\w .,:=()$/-]+/g, ' ').slice(0, 900);
  console.log(`::${kind} title=Android ${release} (API ${api})::${plain}`);
};

process.on('uncaughtException', (error) => {
  tell('error', `The test itself failed: ${error.message} ${error.stderr ?? ''}`);
  process.exit(1);
});

const pid = () => shell(`pidof ${PACKAGE}`);
const crash = () => shell('logcat -b crash -d -v brief').trim();
/** An emulator that breaks down by itself says nothing about the app. */
function phoneHolds() {
  const broken = /name: \S+ +>*\s*(\/system\/bin\/surfaceflinger|system_server)/.exec(crash())?.[1];
  if (!broken) return;
  tell('warning', `No answer: the emulator itself broke down (${broken}).`);
  process.exit(1);
}

let opened = '';
/** The app must still be the same process, and nothing may stand in the list of crashes. */
function alive(after) {
  phoneHolds();
  const words = crash();
  const now = pid();
  if (words.includes(PACKAGE) || now !== opened) {
    picture('stopped');
    const lines = words.split('\n').map((line) => line.replace(/^\w\/\S*\s*\(\s*\d+\):\s*/, ''));
    tell('error', `Stopped after ${after} (process ${opened}, now ${now || 'none'})`);
    for (let i = 0; i < Math.min(lines.length, 40); i += 8) {
      tell('error', lines.slice(i, i + 8).join(' / '));
    }
    const why = shell(`dumpsys activity exit-info ${PACKAGE}`).split('\n').slice(0, 14).join(' ');
    tell('error', `Exit: ${why.replace(/\s+/g, ' ')}`);
    process.exit(1);
  }
  console.log(`ok  ${after}`);
}

/** The page's buttons as the phone's screen reader finds them. */
let onScreen = '';
async function tap(name, tries = 6) {
  for (let i = 0; i < tries; i++) {
    const answer = shell('rm -f /sdcard/tree.xml; uiautomator dump /sdcard/tree.xml 2>&1');
    const tree = shell('cat /sdcard/tree.xml 2> /dev/null');
    const texts = [...tree.matchAll(/ (?:text|content-desc)="([^"]+)"/g)].map(([, text]) => text);
    onScreen = tree ? `${texts.length} texts: ${texts.join(', ')}` : answer;
    for (const [node] of tree.matchAll(/<node [^>]*>/g)) {
      if (!name.test(/ text="([^"]*)"/.exec(node)?.[1] ?? '')) continue;
      const [, x1, y1, x2, y2] = /bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(node).map(Number);
      shell(`input tap ${(x1 + x2) >> 1} ${(y1 + y2) >> 1}`);
      return true;
    }
    await wait(1500);
  }
  return false;
}
const open = () => shell(`am start -W -n ${PACKAGE}/.MainActivity`);

const webView = /versionName=(\S+)/.exec(
  shell(
    `dumpsys package $(dumpsys webviewupdate | grep 'Current WebView package' | sed 's/.*(\\([^,]*\\),.*/\\1/')`,
  ),
)?.[1];
/** Right after its start a phone is not always ready to install. */
for (let attempt = 1; ; attempt++) {
  try {
    adb('install', '-r', apkFile(false));
    break;
  } catch (error) {
    if (attempt === 6) throw error;
    await wait(10_000);
  }
}
shell('logcat -b all -c');
open();
await wait(3000);
opened = pid();
if (!opened) alive('opening');
await wait(12_000);
picture('opened');
alive('opening');

const started = await tap(/^Start focus$/);
if (!started)
  tell(
    'warning',
    `On the screen: ${onScreen}, ${shell('dumpsys window | grep -m1 mCurrentFocus')}`,
  );
if (started) {
  await wait(4000);
  await tap(/^(Allow|ALLOW)$/, 2);
  await wait(12_000);
  picture('started');
  alive('starting a round');
}
shell('input keyevent HOME');
await wait(6000);
alive('leaving');
shell('input keyevent SLEEP');
await wait(6000);
shell('input keyevent WAKEUP');
shell('wm dismiss-keyguard');
open();
await wait(5000);
alive('coming back');
for (const rotation of [1, 0]) {
  shell('settings put system accelerometer_rotation 0');
  shell(`settings put system user_rotation ${rotation}`);
  await wait(3000);
}
alive('turning the phone');
shell('input keyevent BACK');
await wait(3000);
open();
await wait(5000);
picture('back');
alive('Back and opening again');

// Stopped on purpose: the next start says why, and the house can still be opened.
const place = () =>
  `focus ${shell('dumpsys window | grep -m1 mCurrentFocus')}, ${shell('dumpsys power | grep -m1 mWakefulness=')}`;
console.log(place());
shell('settings put global hide_error_dialogs 1');
shell('logcat -b crash -c');
// By its number, because the name also fits the process of the page.
shell(`am crash ${opened}`);
await wait(4000);
const first = crash();
shell('logcat -b crash -c');
const answer = open();
await wait(4000);
picture('told');
const told = await tap(/^open the house$/i);
await wait(10_000);
picture('after');
phoneHolds();
if (!told || !pid() || crash().includes(PACKAGE)) {
  tell('error', `After a crash: told ${told}, process ${pid() || 'none'}, ${place()}`);
  tell('error', `On the screen: ${onScreen}`);
  tell('error', `Start said: ${answer}`);
  tell('error', `First crash: ${first.slice(0, 700)}`);
  tell('error', `Second crash: ${crash().slice(0, 800) || 'none'}`);
  process.exit(1);
}

tell(
  started ? 'notice' : 'warning',
  `Stays open. WebView ${webView}. ${started ? 'A round was started.' : 'No round: Start focus was not on the screen.'}`,
);
