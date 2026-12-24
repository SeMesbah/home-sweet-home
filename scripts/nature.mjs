/**
 * Measures the nature sounds over a long time without playing them: node scripts/nature.mjs [minutes]
 * [seed] [kinds,with,commas]. Nothing opens and nothing is heard. With --old it measures the loops
 * that Nook had until 24 December 2026, taken from the project's history, for comparison.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// The app leaves out the ending of its own files; Node wants to know it.
registerHooks({
  resolve(name, context, next) {
    if (!name.startsWith('.') || /\.\w+$/.test(name)) return next(name, context);
    try {
      return next(`${name}.ts`, context);
    } catch {
      return next(`${name}/index.ts`, context);
    }
  },
});

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const old = process.argv.includes('--old');
const length = Number(args[0] ?? 60);
const seed = Number(args[1] ?? 11);

const LAST_WITH_LOOPS = 'dd6db2c';
const OLD_FILES = ['birds', 'dsp', 'fire', 'index', 'rain', 'stream'].map(
  (f) => `audio/nature/${f}`,
);

async function oldNature() {
  const folder = mkdtempSync(join(tmpdir(), 'nook-loops-'));
  mkdirSync(join(folder, 'audio/nature'), { recursive: true });
  mkdirSync(join(folder, 'core'));
  for (const file of [
    ...OLD_FILES,
    'audio/noise',
    'audio/filters',
    'audio/loudness',
    'core/random',
  ])
    writeFileSync(
      join(folder, `${file}.ts`),
      execFileSync('git', ['show', `${LAST_WITH_LOOPS}:src/${file}.ts`]),
    );
  try {
    return await import(pathToFileURL(join(folder, 'audio/nature/index.ts')).href);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

const { createListener, loudnessOf, minutes, brightness, mostAlike } =
  await import('../src/audio/nature/repeats.ts');
const { clicks } = await import('../src/spike/clicks.ts');
const {
  NATURE,
  NATURE_RATE,
  rateOf = () => NATURE_RATE,
} = old ? await oldNature() : await import('../src/audio/nature/index.ts');
const { PIECE } = await import('../src/audio/nature/dsp.ts');

/** One hop after the other, as it would be heard. */
function* hear(kind) {
  const rate = rateOf(kind);
  const hop = PIECE.hop * rate;
  if (old) {
    const parts = NATURE[kind](rate, seed);
    for (let n = 0; n * PIECE.hop < length * 60; n++) {
      const sides = ['left', 'right'].map((side) => {
        const out = new Float32Array(hop);
        for (const { [side]: loop } of parts)
          for (let i = 0; i < hop; i++) out[i] += loop[(n * hop + i) % loop.length];
        return out;
      });
      yield { sides, ms: 0 };
    }
    return;
  }
  let tail = [new Float32Array(0), new Float32Array(0)];
  for (let n = 0; n * PIECE.hop < length * 60; n++) {
    const from = performance.now();
    const piece = NATURE[kind](rate, seed, n);
    const ms = performance.now() - from;
    const parts = [piece.left, piece.right];
    parts.forEach((part, side) => tail[side].forEach((v, i) => (part[i] += v)));
    tail = parts.map((part) => part.slice(hop));
    yield { sides: parts.map((part) => part.subarray(0, hop)), ms };
  }
}

const rows = [];
for (const kind of args[2]?.split(',') ?? Object.keys(NATURE)) {
  const listener = createListener(rateOf(kind));
  let ms = 0;
  let found = 0;
  for (const part of hear(kind)) {
    ms += part.ms;
    found += clicks(part.sides[0]) + clicks(part.sides[1]);
    listener.push(part.sides[0], part.sides[1]);
  }
  const all = loudnessOf(listener.heard);
  const each = minutes(listener.heard).map((v) => v - all);
  const bright = brightness(listener.frames);
  const { alike, typical, at, again } = mostAlike(listener.frames, 100);
  rows.push({
    kind,
    LUFS: all.toFixed(2),
    start: loudnessOf(listener.heard.slice(0, 1500)).toFixed(2),
    'minutes from': Math.min(...each).toFixed(2),
    to: Math.max(...each).toFixed(2),
    'peak dB': listener.peak().toFixed(1),
    clicks: found,
    'bright Hz': `${Math.min(...bright).toFixed(0)}-${Math.max(...bright).toFixed(0)}`,
    'alike most': alike.toFixed(2),
    typical: typical.toFixed(2),
    where: `${at.toFixed(0)}/${again.toFixed(0)} s`,
    'ms per min': (ms / length).toFixed(0),
  });
}
console.table(rows);
