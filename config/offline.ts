/** Build step for offline use: writes sw.js with the lists of files a round needs. */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import type { Plugin, Rollup } from 'vite';

/** A chunk with everything it loads, at once or later. */
function reach(bundle: Rollup.OutputBundle, from: string, found = new Set<string>()) {
  if (found.has(from)) return found;
  found.add(from);
  const chunk = bundle[from];
  if (chunk?.type !== 'chunk') return found;
  const { importedCss = [], importedAssets = [] } = chunk.viteMetadata ?? {};
  const next = [...chunk.imports, ...chunk.dynamicImports, ...importedCss, ...importedAssets];
  for (const file of next) reach(bundle, file, found);
  return found;
}

/** What only the browser proof page needs. It is not stored for offline use. */
function onlySpike(bundle: Rollup.OutputBundle): Set<string> {
  const of = (page: string) => {
    const entry = Object.values(bundle).find(
      (file) => file.type === 'chunk' && file.isEntry && file.facadeModuleId?.endsWith(page),
    );
    return entry ? reach(bundle, entry.fileName) : new Set<string>();
  };
  const app = of('index.html');
  return new Set(['spike.html', ...[...of('spike.html')].filter((file) => !app.has(file))]);
}

const filesIn = (folder: string) =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(folder, join(entry.parentPath, entry.name)).split(sep).join('/'))
    .sort();

export function offline({ publicBuild }: { publicBuild: boolean }): Plugin {
  let skip = new Set<string>();
  return {
    name: 'offline',
    apply: 'build',
    generateBundle(_, bundle) {
      skip = onlySpike(bundle);
    },
    // Read from disk, so that the files of public/ are in the list too.
    writeBundle(options) {
      const folder = resolve(options.dir ?? 'dist');
      const source = readFileSync(resolve(import.meta.dirname, '../src/offline/sw.js'), 'utf8');
      const hash = createHash('sha256').update(source);
      const files: string[] = [];
      // The sound files have a list of their own: they are large and are stored after the rest.
      const sounds: string[] = [];
      for (const file of filesIn(folder)) {
        // .woff is the fallback of browsers that are too old to have a service worker.
        if (skip.has(file) || ['_headers', 'sw.js'].includes(file) || file.endsWith('.woff'))
          continue;
        const url = file === 'index.html' ? '/' : `/${file}`;
        hash.update(url).update(readFileSync(join(folder, file)));
        (file.endsWith('.bin') ? sounds : files).push(url);
      }
      const version = hash.digest('hex').slice(0, 12);
      const head = [
        `const VERSION = '${version}';`,
        `const FILES = ${JSON.stringify(files)};`,
        `const SOUNDS = ${JSON.stringify(sounds)};`,
        '',
      ].join('\n');
      writeFileSync(join(folder, 'sw.js'), head + source);
      if (publicBuild) assertNoSpike(folder);
    },
  };
}

/** A public build must not carry the browser proof. */
function assertNoSpike(folder: string) {
  const found = filesIn(folder).filter(
    (file) =>
      /spike/i.test(file) || /spike|measureSound/i.test(readFileSync(join(folder, file), 'utf8')),
  );
  if (found.length) throw new Error(`The public build mentions the browser proof: ${found}`);
}
