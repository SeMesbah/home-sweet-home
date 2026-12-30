/** Lets a script use the TypeScript of the app: its filters, its loudness, its music. */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Everything that these files of src/ export, in one object. */
export async function loadApp(...paths) {
  const quiet = { root, appType: 'custom', configFile: false, logLevel: 'error' };
  const server = await createServer({ ...quiet, server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true } }); // prettier-ignore
  try {
    const loaded = await Promise.all(paths.map((p) => server.ssrLoadModule(`/src/${p}.ts`)));
    return Object.assign({}, ...loaded);
  } finally {
    await server.close();
  }
}
