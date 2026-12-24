/**
 * Makes the Windows app in `build/Home Sweet Home/`. Run: node apps/windows/build.mjs [folder]
 * Name another folder while the app is running, because a running program cannot be replaced.
 */
import { execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeIcon } from './icon.mjs';

const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));
const root = path('../../');
const out = process.argv[2] ? resolve(process.argv[2]) : path('build/Home Sweet Home');

const run = (program, args) =>
  execFileSync(program, args, {
    cwd: root,
    stdio: 'inherit',
    env: {
      ...process.env,
      DOTNET_CLI_TELEMETRY_OPTOUT: '1',
      DOTNET_CLI_WORKLOAD_UPDATE_NOTIFY_DISABLE: '1',
      DOTNET_NOLOGO: '1',
      NUGET_CERT_REVOCATION_MODE: 'offline',
    },
  });

for (const old of ['obj/site', 'obj/Release', 'bin'].map(path).concat(out)) {
  rmSync(old, { recursive: true, force: true });
}
const vite = path('../../node_modules/vite/bin/vite.js');
run(process.execPath, [
  vite,
  'build',
  '--mode',
  'public',
  '--outDir',
  path('obj/site'),
  '--emptyOutDir',
]);
writeIcon(path('../../public/icons/icon-192.png'), path('obj/icon.ico'));
run('dotnet', ['publish', path('HomeSweetHome.csproj'), '-c', 'Release', '-o', out]);
console.log(`\nBuilt: ${out}`);
