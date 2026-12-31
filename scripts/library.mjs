/**
 * Renders the beginning of "Magical library" into a WAV file to listen to. Nothing is played aloud.
 * Usage: node scripts/library.mjs [seed] [seconds]
 * Without seconds it renders the first song, whole.
 * It uses the same notes, sounds and mixing as the app. The file lands in listening/, at -23 LUFS.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openStudio } from './samples/play.mjs';

const seed = Number(process.argv[2] ?? 1);
const wanted = Number(process.argv[3] ?? 300);
if (!Number.isInteger(seed) || !(wanted >= 10 && wanted <= 3600))
  throw new Error('Usage: node scripts/library.mjs [whole number] [10 to 3600 seconds]');

const SOUND = { trim: 1, ceiling: 4500, room: 0.38 };
const FADE = 5;

const studio = await openStudio('audio/music/library', 'audio/noise');
const music = studio.app.libraryComposer(seed);
const seconds = process.argv[3] ? wanted : music.songAt(0).end;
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
const file = join(folder, `magical-library-seed-${seed}-long.wav`);
await writeFile(file, studio.wav(ears));

const clock = (time) => `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')}`; // prettier-ignore
for (let time = 0; time < seconds;) {
  const song = music.songAt(time);
  console.log(`${clock(song.start)} to ${clock(song.end)}: ${song.order.join(', ')}, ${song.mode}, ${song.bpm} beats a minute, ${song.chords.A.bars}`); // prettier-ignore
  time = song.end;
}
console.log(`written at ${before.toFixed(1)} LUFS, now ${studio.loudness(ears).toFixed(1)} LUFS, peak ${(20 * Math.log10(peak)).toFixed(1)} dBFS`); // prettier-ignore
console.log(file);
