/**
 * Builds the Android app without Gradle. Run: node apps/android/build.mjs [--debug]
 * The debug app is only for tests: a computer connected to the phone can look into its page.
 */
import { randomBytes } from 'node:crypto';
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import * as sdk from './tools/sdk.mjs';

const debug = process.argv.includes('--debug');
const work = sdk.workFolder();
const inWork = { cwd: work };

/** Android only installs an app over an older one. The minutes since 2026 always grow. */
const now = new Date();
const versionCode = Math.floor((now.getTime() - Date.UTC(2026, 0, 1)) / 60_000);
const versionName = now.toISOString().slice(0, 10).replaceAll('-', '.');

function key() {
  const store = join(sdk.signing, 'home-sweet-home.p12');
  const password = join(sdk.signing, 'password.txt');
  if (existsSync(store) !== existsSync(password)) {
    throw new Error(`Only one of key and password is in ${sdk.signing}. Bring back the other one.`);
  }
  if (!existsSync(store)) {
    mkdirSync(sdk.signing, { recursive: true });
    writeFileSync(password, randomBytes(24).toString('hex'), { mode: 0o600 });
    sdk.java(
      'keytool',
      [
        ...['-genkeypair', '-alias', 'home', '-keyalg', 'RSA', '-keysize', '3072'],
        ...['-validity', '10957', '-dname', 'CN=Home Sweet Home'],
        ...['-storetype', 'PKCS12', '-keystore', store, '-storepass:file', password],
      ],
      { stdio: 'pipe' },
    );
    console.log(`Made a new key in ${sdk.signing}. Keep that folder: updates need the same key.`);
  }
  return ['--ks', store, '--ks-key-alias', 'home', '--ks-pass', `file:${password}`];
}

try {
  console.log('1/5 page');
  sdk.run(
    process.execPath,
    [
      join(sdk.project, 'node_modules/vite/bin/vite.js'),
      ...['build', '--mode', 'public', '--emptyOutDir', '--logLevel', 'warn'],
      ...['--outDir', join(work, 'assets', 'web')],
    ],
    { cwd: sdk.project, stdio: 'inherit' },
  );
  cpSync(join(sdk.here, 'page'), join(work, 'assets', 'app'), { recursive: true });

  console.log('2/5 pictures and texts');
  cpSync(join(sdk.here, 'res'), join(work, 'res'), { recursive: true });
  sdk.java('java', [
    '-Djava.awt.headless=true',
    join(sdk.here, 'tools', 'Icon.java'),
    join(sdk.project, 'public', 'icons', 'icon-maskable-512.png'),
    join(work, 'res'),
  ]);
  sdk.android('aapt2', ['compile', '--dir', 'res', '-o', 'res.zip'], inWork);
  const androidJar = join(sdk.platform, 'android.jar');
  sdk.android(
    'aapt2',
    [
      ...['link', '-o', 'app.apk', '-I', androidJar, '-A', 'assets', '--java', 'gen'],
      ...['--manifest', join(sdk.here, 'AndroidManifest.xml')],
      ...['--min-sdk-version', `${sdk.MIN_SDK}`, '--target-sdk-version', `${sdk.TARGET_SDK}`],
      ...['--version-code', `${versionCode}`, '--version-name', versionName],
      ...(debug ? ['--debug-mode'] : []),
      'res.zip',
    ],
    inWork,
  );

  console.log('3/5 Java');
  const folder = join('app', 'homesweethome');
  const sources = readdirSync(join(sdk.here, 'java', folder)).map((name) =>
    join(sdk.here, 'java', folder, name),
  );
  sdk.java(
    'javac',
    [
      ...['--release', '17', '-Xlint:all,-options', '-Werror', '-encoding', 'UTF-8'],
      ...['-classpath', androidJar, '-d', 'classes', join('gen', folder, 'R.java'), ...sources],
    ],
    inWork,
  );
  mkdirSync(join(work, 'dex'));
  const classes = readdirSync(join(work, 'classes', folder)).map((name) =>
    join('classes', folder, name),
  );
  sdk.d8(
    [
      debug ? '--debug' : '--release',
      ...['--min-api', `${sdk.MIN_SDK}`, '--lib', androidJar, '--output', 'dex', ...classes],
    ],
    inWork,
  );

  console.log('4/5 package');
  copyFileSync(join(work, 'dex', 'classes.dex'), join(work, 'classes.dex'));
  sdk.android('aapt', ['add', 'app.apk', 'classes.dex'], inWork);
  sdk.android('zipalign', ['-P', '16', '4', 'app.apk', 'aligned.apk'], inWork);

  console.log('5/5 signature');
  sdk.apksigner(
    [
      ...['sign', ...key(), '--v1-signing-enabled', 'false', '--v4-signing-enabled', 'false'],
      ...['--out', 'signed.apk', 'aligned.apk'],
    ],
    inWork,
  );
  mkdirSync(join(sdk.here, 'build'), { recursive: true });
  const target = sdk.apkFile(debug);
  copyFileSync(join(work, 'signed.apk'), target);
  console.log(`${target}\nversion ${versionName} (${versionCode})${debug ? ', debug' : ''}`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
