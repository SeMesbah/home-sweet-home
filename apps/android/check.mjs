/**
 * Proves what can be proven about the app without a phone.
 * Run after build.mjs: node apps/android/check.mjs [--debug]
 */
import { equal, ok } from 'node:assert/strict';
import { readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { homedir, userInfo } from 'node:os';
import { join, relative } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import * as sdk from './tools/sdk.mjs';

const debug = process.argv.includes('--debug');
const apk = sdk.apkFile(debug);
const work = sdk.workFolder();
let failed = false;

function check(what, prove) {
  try {
    const found = prove();
    console.log(`ok      ${what}${found ? `: ${found}` : ''}`);
  } catch (error) {
    failed = true;
    console.log(`FAILED  ${what}\n${error.stdout ?? ''}${error.message}`);
  }
}
const same = (found, wanted) =>
  ok(
    isDeepStrictEqual(found, wanted),
    `found   ${JSON.stringify(found)}\nwanted  ${JSON.stringify(wanted)}`,
  );
const files = (folder) =>
  readdirSync(folder, { recursive: true })
    .map((name) => join(folder, name))
    .filter((file) => statSync(file).isFile())
    .map((file) => relative(folder, file).replaceAll('\\', '/'))
    .sort();

const PERMISSIONS = [
  'FOREGROUND_SERVICE',
  'FOREGROUND_SERVICE_MEDIA_PLAYBACK',
  'POST_NOTIFICATIONS',
  'WAKE_LOCK',
].map((name) => `android.permission.${name}`);

/** Newer than the oldest Android the app runs on, and only called behind a look at the version. */
const GUARDED = new Set([
  'android/app/ActivityManager.getHistoricalProcessExitReasons',
  'android/app/ApplicationExitInfo.getProcessName',
  'android/app/ApplicationExitInfo.getTimestamp',
  'android/app/ApplicationExitInfo.getReason',
  'android/app/ApplicationExitInfo.getStatus',
  'android/app/ApplicationExitInfo.getPss',
  'android/app/ApplicationExitInfo.getDescription',
  'android/app/Activity.getOnBackInvokedDispatcher',
  'android/app/Notification$Builder.setForegroundServiceBehavior',
  'android/view/Window.setDecorFitsSystemWindows',
  'android/view/WindowInsets$Builder.setInsets',
  'android/view/WindowInsets$Type.displayCutout',
  'android/view/WindowInsets$Type.ime',
  'android/view/WindowInsets$Type.systemBars',
  'android/view/WindowInsets.getInsets',
  'android/view/WindowInsetsController.hide',
  'android/view/WindowInsetsController.setSystemBarsBehavior',
  'android/view/WindowInsetsController.show',
  'android/widget/FrameLayout.getWindowInsetsController',
  'android/window/OnBackInvokedDispatcher.registerOnBackInvokedCallback',
]);

/** Every call into Android that is newer than MIN_SDK. No emulator of that age is needed to see it. */
function tooNew(dex) {
  const xml = readFileSync(join(sdk.platform, 'data', 'api-versions.xml'), 'utf8');
  const classes = new Map();
  for (const [, name, attributes, inside] of xml.matchAll(
    /<class name="([^"]+)"([^>]*)>([\s\S]*?)<\/class>/g,
  )) {
    classes.set(name, {
      since: parseFloat(/since="([\d.]+)"/.exec(attributes)?.[1] ?? '1'),
      parents: [...inside.matchAll(/<(?:extends|implements) name="([^"]+)"/g)].map((m) => m[1]),
      methods: new Map(
        [...inside.matchAll(/<method name="([^"]+)"([^>]*)>/g)].map(([, method, more]) => [
          method.replace('&lt;', '<'),
          /since="([\d.]+)"/.exec(more)?.[1],
        ]),
      ),
    });
  }
  ok(classes.size > 3000, 'api-versions.xml could not be read');
  const since = (name, method) => {
    const found = classes.get(name);
    if (!found) return undefined;
    if (found.methods.has(method)) return parseFloat(found.methods.get(method) ?? found.since);
    const above = found.parents
      .map((parent) => since(parent, method))
      .filter((v) => v !== undefined);
    return above.length > 0 ? Math.max(found.since, Math.min(...above)) : undefined;
  };
  const calls = new Set(
    [
      ...sdk
        .android('dexdump', ['-d', dex])
        .matchAll(/invoke-\S+ \{[^}]*\}, L([^;]+);\.([^:]+):(\S+)/g),
    ].map(([, name, method, signature]) => `${name} ${method}${signature}`),
  );
  ok(calls.size > 100, `only ${calls.size} calls found`);
  const unknown = [];
  const newer = [];
  for (const call of calls) {
    const [name, method] = call.split(' ');
    if (!/^(android|java)\//.test(name)) continue;
    const from = since(name, method);
    if (from === undefined) unknown.push(call);
    else if (from > sdk.MIN_SDK && !GUARDED.has(`${name}.${method.split('(')[0]}`)) {
      newer.push(`${call}: Android API ${from}`);
    }
  }
  same(newer, []);
  same(unknown, []);
  return calls.size;
}

try {
  check('signature', () => {
    const text = sdk.apksigner(['verify', '--verbose', '--print-certs', apk]);
    ok(/Verified using v3 scheme \(APK Signature Scheme v3\): true/.test(text), text);
    equal(/certificate DN: (.*)/.exec(text)?.[1]?.trim(), 'CN=Home Sweet Home');
    return `SHA-256 ${/certificate SHA-256 digest: (\w+)/.exec(text)?.[1]}`;
  });
  const badging = sdk.android('aapt2', ['dump', 'badging', apk]);
  check('name and versions', () => {
    ok(badging.includes(`package: name='${sdk.PACKAGE}'`), badging);
    ok(badging.includes("application-label:'Home Sweet Home'"), badging);
    ok(new RegExp(`(minSdk|sdk)Version:'${sdk.MIN_SDK}'`).test(badging), badging);
    ok(badging.includes(`targetSdkVersion:'${sdk.TARGET_SDK}'`), badging);
    equal(badging.includes('application-debuggable'), debug);
    return /version.*?(?= platform)/.exec(badging)?.[0];
  });
  check('exactly the permissions it needs, no internet', () => {
    const text = sdk.android('aapt2', ['dump', 'permissions', apk]);
    same(
      [...text.matchAll(/uses-permission[^']*name='([^']+)'/g)].map((m) => m[1]).sort(),
      PERMISSIONS,
    );
    ok(!/^permission:/m.test(text), text);
  });
  check('manifest', () => {
    const tree = sdk.android('aapt2', ['dump', 'xmltree', '--file', 'AndroidManifest.xml', apk]);
    const value = (name) => new RegExp(`:${name}\\(\\w+\\)=(\\S+)`).exec(tree)?.[1];
    equal(value('allowBackup'), 'false');
    equal(value('usesCleartextTraffic'), 'false');
    ok(tree.includes('dataExtractionRules'), tree);
    equal(
      [...tree.matchAll(/:exported\(\w+\)=true/g)].length,
      1,
      'only the launcher is open to others',
    );
    equal([...tree.matchAll(/E: (activity|service|receiver|provider) /g)].length, 2);
  });
  check('alignment for 16 KB pages', () => {
    sdk.android('zipalign', ['-c', '-P', '16', '4', apk]);
  });

  sdk.java('jar', ['--extract', '--file', apk], { cwd: work });
  const inside = files(work);
  check('no native code', () =>
    same(
      inside.filter((name) => name.endsWith('.so')),
      [],
    ),
  );

  check('the script that joins page and app', () =>
    same(files(join(work, 'assets', 'app')), ['page.js']),
  );

  const build = sdk.workFolder();
  try {
    sdk.run(
      process.execPath,
      [
        join(sdk.project, 'node_modules/vite/bin/vite.js'),
        ...['build', '--mode', 'public', '--emptyOutDir', '--logLevel', 'error', '--outDir', build],
      ],
      { cwd: sdk.project },
    );
    check('every file of the public build, byte for byte', () => {
      const web = join(work, 'assets', 'web');
      same(files(web), files(build));
      for (const name of files(build)) {
        ok(
          readFileSync(join(web, name)).equals(readFileSync(join(build, name))),
          `${name} is older. Build again.`,
        );
      }
      return `${files(build).length} files`;
    });
  } finally {
    rmSync(build, { recursive: true, force: true });
  }

  check('nothing about the person or the computer', () => {
    const git = (name) => {
      try {
        return sdk.run('git', ['config', name], { cwd: sdk.project }).trim();
      } catch {
        return '';
      }
    };
    const words = [userInfo().username, homedir(), sdk.project, git('user.name'), git('user.email')]
      .flatMap((word) => [word, word.replaceAll('\\', '/')])
      .filter((word) => word.length > 3);
    ok(words.length > 0, 'nothing to look for');
    const lower = (bytes) => bytes.toString('latin1').replaceAll('\0', '').toLowerCase();
    for (const name of [...inside, null]) {
      const content = lower(readFileSync(name === null ? apk : join(work, name)));
      for (const word of words) {
        ok(
          !content.includes(word.toLowerCase()),
          `${name ?? 'the package'} contains private words`,
        );
      }
    }
  });
  check(
    `nothing newer than Android API ${sdk.MIN_SDK} without looking`,
    () => `${tooNew(join(work, 'classes.dex'))} calls`,
  );

  check('plain Java', () => {
    const plain = ['Json', 'Message', 'Site', 'SoundRules'].map((name) =>
      join(sdk.here, 'java/app/homesweethome', `${name}.java`),
    );
    const test = join(sdk.here, 'test', 'PlainTest.java');
    sdk.java('javac', [
      '--release',
      '17',
      '-encoding',
      'UTF-8',
      '-d',
      join(work, 'test'),
      ...plain,
      test,
    ]);
    return sdk.java('java', ['-cp', join(work, 'test'), 'app.homesweethome.PlainTest']).trim();
  });
} finally {
  rmSync(work, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
