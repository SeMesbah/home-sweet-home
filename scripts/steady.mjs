/**
 * Renders the beginning of "Steady calm" into a WAV file to listen to. Nothing is played aloud.
 * Usage: node scripts/steady.mjs [seed] [seconds]
 * It uses the same notes, sounds and mixing as the app, without the water of the preset. The file
 * lands in the folder listening/, at -23 LUFS.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openStudio } from './samples/play.mjs';

const seed = Number(process.argv[2] ?? 10);
const seconds = Number(process.argv[3] ?? 300);
if (!Number.isInteger(seed) || !(seconds >= 10 && seconds <= 3600))
  throw new Error('Usage: node scripts/steady.mjs [whole number] [10 to 3600 seconds]');

/** The same as the app does to its music: dull above 4000 Hz and a small room. */
const SOUND = { trim: 1, ceiling: 4000, room: 0.3 };
const FADE = 4;

const studio = await openStudio('audio/music/steady', 'audio/noise');
const music = studio.app.steadyComposer(seed);
const ears = studio.render(music.notes(0, seconds), { seconds, ...SOUND });

const before = studio.loudness(ears);
const gain = 10 ** ((studio.app.TARGET_LUFS - before) / 20);
const fade = FADE * studio.rate;
let peak = 0;
for (const ear of ears)
  for (let i = 0; i < ear.length; i++) {
    ear[i] *= gain * Math.min(1, (ear.length - i) / fade);
    peak = Math.max(peak, Math.abs(ear[i]));
  }

const folder = join(dirname(fileURLToPath(import.meta.url)), '..', 'listening');
await mkdir(folder, { recursive: true });
const file = join(folder, `steady-calm-seed-${seed}.wav`);
await writeFile(file, studio.wav(ears));

const clock = (time) => `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')}`; // prettier-ignore
for (let time = 0; time < seconds;) {
  const song = music.songAt(time);
  console.log(`${clock(song.start)} to ${clock(song.end)}: ${song.parts.join(', ')}`);
  for (time = song.end; music.phraseAt(time + 0.01).quiet; ) time += music.phraseAt(time + 0.01).length; // prettier-ignore
}
console.log(`written at ${before.toFixed(1)} LUFS, now ${studio.loudness(ears).toFixed(1)} LUFS, peak ${(20 * Math.log10(peak)).toFixed(1)} dBFS`); // prettier-ignore
console.log(file);
