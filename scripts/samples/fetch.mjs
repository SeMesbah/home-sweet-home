/**
 * Downloads the recorded notes that list.json names, from two libraries under CC0 1.0 at pinned
 * commits. The sizes in the list are added up before the first byte, and every file must have
 * just that size and begin like a WAV file.
 * Usage: node scripts/samples/fetch.mjs
 * The files land in tools/samples/, which is not part of the project's history.
 */
import { mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const folder = join(here, '..', '..', 'tools', 'samples');
const MOST_BYTES = 300_000_000;
const AT_ONCE = 6;

const { libraries } = JSON.parse(await readFile(join(here, 'list.json'), 'utf8'));

/** A name that stays inside the folder it is put in. */
const plain = (name) => /^[\w #()+,.-]+$/.test(name) && !name.includes('..') && !/^\./.test(name);

const jobs = [];
const targets = new Set();
for (const { repo, commit, instruments } of libraries) {
  if (!/^sgossner\/(VCSL|VSCO-2-CE)$/.test(repo)) throw new Error(`Unknown library: ${repo}`);
  if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error(`Not a full commit id: ${commit}`);
  for (const [instrument, files] of Object.entries(instruments)) {
    if (!/^[a-z]+$/.test(instrument)) throw new Error(`Bad instrument name: ${instrument}`);
    for (const { path, size } of files) {
      const parts = path.split('/');
      const name = parts.at(-1);
      if (!parts.every(plain) || !name.endsWith('.wav')) throw new Error(`Bad file name: ${path}`);
      if (!Number.isSafeInteger(size) || size <= 0) throw new Error(`Bad size: ${path}`);
      const target = join(folder, instrument, name);
      if (targets.has(target.toLowerCase())) throw new Error(`Listed twice: ${path}`);
      targets.add(target.toLowerCase());
      const address = `https://raw.githubusercontent.com/${repo}/${commit}/${parts.map(encodeURIComponent).join('/')}`;
      jobs.push({ address, target, size, name });
    }
  }
}

const total = jobs.reduce((sum, job) => sum + job.size, 0);
const megabytes = (bytes) => `${(bytes / 1e6).toFixed(1)} MB`;
console.log(`${jobs.length} files listed, ${megabytes(total)}`);
if (total > MOST_BYTES) throw new Error(`More than ${megabytes(MOST_BYTES)}, nothing is loaded.`);

const isWav = (bytes) =>
  bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WAVE';

/** Loads one file, and stops as soon as it is longer than listed. */
async function load({ address, size, name }) {
  const response = await fetch(address, {
    redirect: 'error',
    headers: { 'User-Agent': 'sample-fetch' },
    signal: AbortSignal.timeout(120_000),
  });
  if (!response.ok) throw new Error(`${name}: status ${response.status}`);
  const pieces = [];
  let length = 0;
  for await (const piece of response.body) {
    length += piece.length;
    if (length > size) throw new Error(`${name}: longer than the listed ${size} bytes`);
    pieces.push(piece);
  }
  const bytes = Buffer.concat(pieces);
  if (bytes.length !== size) throw new Error(`${name}: ${bytes.length} bytes instead of ${size}`);
  if (!isWav(bytes)) throw new Error(`${name}: not a WAV file`);
  return bytes;
}

let next = 0;
let loaded = 0;
let loadedBytes = 0;
let skipped = 0;
const failed = [];
const work = async () => {
  while (next < jobs.length) {
    const job = jobs[next++];
    const there = await stat(job.target).catch(() => undefined);
    if (there?.size === job.size) {
      skipped++;
      continue;
    }
    const part = `${job.target}.part`;
    try {
      const bytes = await load(job);
      await mkdir(dirname(job.target), { recursive: true });
      await writeFile(part, bytes);
      await rename(part, job.target);
      loaded++;
      loadedBytes += bytes.length;
      console.log(`${job.name}: ${megabytes(bytes.length)}`);
    } catch (error) {
      await rm(part, { force: true });
      failed.push(`${job.name}: ${error.message}`);
    }
  }
};
await Promise.all(Array.from({ length: AT_ONCE }, work));

console.log(`${loaded} files loaded (${megabytes(loadedBytes)}), ${skipped} already there`);
if (failed.length) {
  console.error(`${failed.length} files failed:\n${failed.join('\n')}`);
  process.exitCode = 1;
}
