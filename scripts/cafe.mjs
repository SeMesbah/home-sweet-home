/**
 * Renders the beginning of "Lo-fi café" into a WAV file to listen to. Nothing is played aloud.
 * Usage: node scripts/cafe.mjs [seed] [seconds]
 * It uses the same notes, drums, sounds and mixing as the app, with the dust and the sway of the
 * tape. The file lands in the folder listening/, at -23 LUFS.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openStudio } from './samples/play.mjs';

const seed = Number(process.argv[2] ?? 1);
const seconds = Number(process.argv[3] ?? 300);
if (!Number.isInteger(seed) || !(seconds >= 10 && seconds <= 3600))
  throw new Error('Usage: node scripts/cafe.mjs [whole number] [10 to 3600 seconds]');

/** Dull above 3300 Hz, a soft room, and a tape that wavers by five cents. */
const SOUND = { trim: 1, ceiling: 3300, room: 0.3, drums: 'cafe', sway: 5 };
const FADE = 4;

const studio = await openStudio('audio/music/cafe', 'audio/noise');
const music = studio.app.cafeComposer(seed);
const ears = studio.render(music.notes(0, seconds), { seconds, bars: music.bars(0, seconds), ...SOUND }); // prettier-ignore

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
const file = join(folder, `lofi-cafe-seed-${seed}.wav`);
await writeFile(file, studio.wav(ears));

const clock = (time) => `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')}`; // prettier-ignore
for (let time = 0; time < seconds;) {
  const song = music.songAt(time);
  const part = (song.end - song.start) / song.parts.length;
  console.log(`${clock(song.start)} to ${clock(song.end)}: ${song.mood}, ${song.mode}, ${song.bpm} beats a minute, theme between ${song.reach.join(' and ')}`); // prettier-ignore
  console.log(
    `  ${song.parts.map((name, p) => `${clock(song.start + p * part)} ${name}`).join(', ')}`,
  );
  time = song.end;
}
console.log(`written at ${before.toFixed(1)} LUFS, now ${studio.loudness(ears).toFixed(1)} LUFS, peak ${(20 * Math.log10(peak)).toFixed(1)} dBFS`); // prettier-ignore
console.log(file);
