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

const pid = () => shell(`pidof ${PACKAGE}`);
const crash = () => shell('logcat -b crash -d -v brief').trim();

let opened = '';
/** The app must still be the same process, and nothing may stand in the list of crashes. */
function alive(after) {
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
async function tap(name, tries = 6) {
  for (let i = 0; i < tries; i++) {
    const tree = shell('uiautomator dump /sdcard/tree.xml > /dev/null 2>&1; cat /sdcard/tree.xml');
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
adb('install', '-r', apkFile(false));
shell('logcat -b all -c');
open();
await wait(3000);
opened = pid();
if (!opened) alive('opening');
await wait(12_000);
picture('opened');
alive('opening');

const started = await tap(/^Start focus$/);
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
tell(
  started ? 'notice' : 'warning',
  `Stays open. WebView ${webView}. ${started ? 'A round was started.' : 'No round: Start focus was not on the screen.'}`,
);
