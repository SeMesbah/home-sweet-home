/**
 * Makes files to listen to: every preset, each kind of sound alone, and "before and after" files
 * that begin with a minute of the sound as it was. All of it is rendered by the real mixer in a
 * hidden, muted Chrome, faster than it would play.
 * Usage: node scripts/listening.mjs [minutes] [part of a file name] [seed]
 * The files land in the folder listening/, which is not part of the project's history.
 */
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { build, preview } from 'vite';

const minutes = Number(process.argv[2] ?? 10);
const only = process.argv[3] ?? '';
const folder = 'listening';
const SEED = Number(process.argv[4] ?? 5);
const AT_ONCE = 3;
/** The last version before the sounds were renewed. */
const BEFORE = 'dd6db2c';
const BEFORE_SECONDS = 60;
const AFTER_SECONDS = 180;

const nothing = {
  noise: 0,
  rain: 0,
  snow: 0,
  fire: 0,
  stream: 0,
  birds: 0,
  music: 0,
  beats: 0,
  jazz: 0,
  songs: 0,
};
const alone = (levels, { rainKind = 'rainRoof', fireKind = 'fire' } = {}) => ({
  noise: 'brown',
  rainKind,
  fireKind,
  songKind: 'steadyCalm',
  pulse: false,
  levels: { ...nothing, ...levels },
});

const temporary = await mkdtemp(join(tmpdir(), 'nook-listening-'));
await mkdir(folder, { recursive: true });

/** Builds only the proof page, which holds the real mixer, and serves it from a port of its own. */
async function serve(root, name, port) {
  const outDir = join(temporary, name);
  const input = join(root, 'spike.html');
  const quiet = { root, configFile: false, logLevel: 'error', worker: { format: 'es' } };
  await build({ ...quiet, build: { outDir, rolldownOptions: { input } } });
  const server = await preview({
    ...quiet,
    build: { outDir },
    preview: { port, strictPort: true },
  });
  return { address: `http://localhost:${port}/spike.html`, server };
}

/** Runs in the page: renders, measures and packs one sound. */
async function record({ sound, seconds, seed }) {
  const channels = await window.renderSound(sound, seconds, seed);
  const rate = 48_000;
  const fade = 1.5 * rate;
  const length = channels[0].length;
  for (const c of channels)
    for (let i = 0; i < fade; i++) {
      c[i] *= i / fade;
      c[length - 1 - i] *= i / fade;
    }
  const peak = channels.reduce((most, c) => c.reduce((m, v) => Math.max(m, Math.abs(v)), most), 0);
  const report = {
    peakDb: 20 * Math.log10(peak),
    clicks: channels.reduce((sum, c) => sum + window.countClicks(c), 0),
    minutes: window.minuteByMinute?.(channels) ?? [],
  };
  const config = {
    codec: 'mp4a.40.2',
    sampleRate: rate,
    numberOfChannels: 2,
    bitrate: 128_000,
    aac: { format: 'adts' },
  };
  const parts = [];
  const canPack =
    'AudioEncoder' in window && (await AudioEncoder.isConfigSupported(config)).supported;
  if (canPack) {
    let failed;
    const encoder = new AudioEncoder({
      output(chunk) {
        const bytes = new Uint8Array(chunk.byteLength);
        chunk.copyTo(bytes);
        parts.push(bytes);
      },
      error: (e) => (failed = e),
    });
    encoder.configure(config);
    const step = rate;
    for (let at = 0; at < length; at += step) {
      const frames = Math.min(step, length - at);
      const data = new Float32Array(frames * 2);
      channels.forEach((c, side) => data.set(c.subarray(at, at + frames), side * frames));
      const timestamp = (at / rate) * 1e6;
      encoder.encode(
        new AudioData({
          format: 'f32-planar',
          sampleRate: rate,
          numberOfFrames: frames,
          numberOfChannels: 2,
          timestamp,
          data,
        }),
      );
      while (encoder.encodeQueueSize > 20) await new Promise((r) => setTimeout(r, 5));
    }
    await encoder.flush();
    if (failed) throw failed;
  } else {
    const wav = new DataView(new ArrayBuffer(44 + length * 4));
    const write = (at, letters) =>
      [...letters].forEach((l, i) => wav.setUint8(at + i, l.charCodeAt(0)));
    write(0, 'RIFF');
    wav.setUint32(4, 36 + length * 4, true);
    write(8, 'WAVEfmt ');
    wav.setUint32(16, 16, true);
    wav.setUint16(20, 1, true);
    wav.setUint16(22, 2, true);
    wav.setUint32(24, rate, true);
    wav.setUint32(28, rate * 4, true);
    wav.setUint16(32, 4, true);
    wav.setUint16(34, 16, true);
    write(36, 'data');
    wav.setUint32(40, length * 4, true);
    for (let i = 0; i < length; i++)
      channels.forEach((c, side) => wav.setInt16(44 + i * 4 + side * 2, c[i] * 32767, true));
    parts.push(new Uint8Array(wav.buffer));
  }
  const blob = new Blob(parts);
  const url = await new Promise((done) => {
    const reader = new FileReader();
    reader.onload = () => done(reader.result);
    reader.readAsDataURL(blob);
  });
  return { ...report, format: canPack ? 'aac' : 'wav', data: url.slice(url.indexOf(',') + 1) };
}

const servers = [];
let browser;
try {
  const now = await serve(process.cwd(), 'now', 4186);
  servers.push(now.server);
  browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });

  const render = async (address, job) => {
    const page = await browser.newPage();
    try {
      await page.goto(address);
      return await page.evaluate(record, { seed: SEED, ...job });
    } finally {
      await page.close();
    }
  };

  // The presets are read from the app itself, so the files always match it.
  const page = await browser.newPage();
  await page.goto(now.address);
  const presets = await page.evaluate(() => window.presets);
  await page.close();
  const kebab = (name) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
  const files = [];
  for (const [mood, mixes] of Object.entries(presets))
    for (const [name, mix] of Object.entries(mixes))
      if (name !== 'silence')
        files.push({
          name: `${mood === 'rest' ? 'break' : mood}-${kebab(name)}`,
          sound: { mood, mix },
        });
  files.push(
    { name: 'alone-jazz', sound: { mood: 'focus', mix: alone({ jazz: 1 }) } },
    { name: 'alone-snow', sound: { mood: 'focus', mix: alone({ snow: 1 }) } },
    { name: 'alone-beats', sound: { mood: 'focus', mix: alone({ beats: 1 }) } },
    { name: 'alone-fire-small-hearth', sound: { mood: 'focus', mix: alone({ fire: 1 }) } },
    {
      name: 'alone-fire-big',
      sound: { mood: 'focus', mix: alone({ fire: 1 }, { fireKind: 'fireBig' }) },
    },
    {
      name: 'alone-fire-embers',
      sound: { mood: 'focus', mix: alone({ fire: 1 }, { fireKind: 'embers' }) },
    },
    ...['roof', 'garden', 'steady'].map((place) => ({
      name: `alone-rain-${place}`,
      sound: {
        mood: 'focus',
        mix: alone({ rain: 1 }, { rainKind: `rain${place[0].toUpperCase()}${place.slice(1)}` }),
      },
    })),
  );
  // The page from before the three rains knows no rainKind and plays its one rain, which is just
  // what a "before" file needs. Today's half uses the rain on the roof.
  const compared = [
    ['rain', 'focus', alone({ rain: 1 })],
    ['birds', 'focus', alone({ birds: 1 })],
    ['fire', 'focus', alone({ fire: 1 })],
    ['focus-music', 'focus', alone({ music: 1 })],
    ['break-music', 'rest', alone({ music: 1 })],
  ].map(([name, mood, mix]) => ({
    name: `before-after-${name}-first-minute-is-old`,
    sound: { mood, mix },
    before: true,
  }));
  const wanted = [...files, ...compared].filter((f) => f.name.includes(only));

  let old;
  if (wanted.some((f) => f.before)) {
    const source = join(temporary, 'source');
    await mkdir(source);
    const packed = join(temporary, 'source.tar');
    execFileSync('git', ['archive', '-o', packed, BEFORE, 'src', 'spike.html', 'public']);
    execFileSync('tar', ['-xf', 'source.tar', '-C', 'source'], { cwd: temporary });
    old = await serve(source, 'before', 4187);
    servers.push(old.server);
  }

  const started = Date.now();
  let next = 0;
  const work = async () => {
    while (next < wanted.length) {
      const { name, sound, before } = wanted[next++];
      const from = Date.now();
      const parts = before
        ? [
            await render(old.address, { sound, seconds: BEFORE_SECONDS }),
            await render(now.address, { sound, seconds: AFTER_SECONDS }),
          ]
        : [await render(now.address, { sound, seconds: minutes * 60 })];
      const { format, peakDb, clicks, minutes: each } = parts.at(-1);
      // Pieces of this format may simply follow one another. Two WAV files may not.
      if (format === 'aac')
        await writeFile(join(folder, `${name}.aac`), Buffer.concat(parts.map((p) => Buffer.from(p.data, 'base64')))); // prettier-ignore
      else
        for (const [i, p] of parts.entries())
          await writeFile(join(folder, `${name}${parts.length > 1 ? `-${i + 1}` : ''}.wav`), Buffer.from(p.data, 'base64')); // prettier-ignore
      console.log(
        `${name}: ${((Date.now() - from) / 1000).toFixed(0)} s, peak ${peakDb.toFixed(1)} dBFS, clicks ${clicks}`,
      );
      console.log(`  loudness each minute ${each.map((m) => m.lufs.toFixed(1)).join(' ')}`);
      console.log(
        `  above 6 kHz, percent ${each.map((m) => (m.bright * 100).toFixed(3)).join(' ')}`,
      );
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, work));
  console.log(`${wanted.length} files in ${((Date.now() - started) / 60_000).toFixed(1)} minutes`);
} finally {
  await browser?.close();
  for (const server of servers) await server.close();
  await rm(temporary, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
}
