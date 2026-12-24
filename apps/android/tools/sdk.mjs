/** Where the tools are. ANDROID_HOME, JAVA_HOME and SIGNING_DIR change it, for example on GitHub. */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const windows = process.platform === 'win32';
const { env } = process;

export const project = fileURLToPath(new URL('../../../', import.meta.url));
export const here = join(project, 'apps', 'android');
const sdk = env.ANDROID_HOME ?? join(project, 'tools', 'sdk');
const buildTools = join(sdk, 'build-tools', env.ANDROID_BUILD_TOOLS ?? '36.0.0');
export const platform = join(sdk, 'platforms', env.ANDROID_PLATFORM ?? 'android-36');
export const signing = env.SIGNING_DIR ?? join(project, 'tools', 'signing');

export const PACKAGE = 'app.homesweethome';
export const MIN_SDK = 29;
export const TARGET_SDK = 36;

export const apkFile = (debug) =>
  join(here, 'build', `home-sweet-home${debug ? '-debug' : ''}.apk`);

const jdk = env.JAVA_HOME ?? (windows ? 'C:/Program Files/Java/jdk-25' : undefined);
const program = (folder, name) => {
  const file = join(folder, windows ? `${name}.exe` : name);
  if (!existsSync(file)) throw new Error(`Missing: ${file}`);
  return file;
};

/** Runs a program and returns what it prints. Windows cuts long paths, so work in short folders. */
export const run = (file, args, options = {}) =>
  execFileSync(file, args, { encoding: 'utf8', maxBuffer: 1 << 28, ...options });
export const java = (name, args, options) =>
  run(jdk ? program(join(jdk, 'bin'), name) : name, args, options);
export const android = (name, args, options) => run(program(buildTools, name), args, options);

const lib = (name) => join(buildTools, 'lib', `${name}.jar`);
export const d8 = (args, options) =>
  java('java', ['-cp', lib('d8'), 'com.android.tools.r8.D8', ...args], options);
export const apksigner = (args, options) =>
  java('java', ['--enable-native-access=ALL-UNNAMED', '-jar', lib('apksigner'), ...args], options);

export const workFolder = () => mkdtempSync(join(tmpdir(), 'hsh-'));
