/**
 * Measures every recorded note that list.json names and writes tools/samples/notes.json: where
 * each note begins, how long the file is and how high it really sounds. It stops when a note does
 * not fit its file name, and tells which files someone should not trust their ears with.
 * The strokes of the drums have no pitch, so only their beginning and their level are measured.
 * Usage: node scripts/samples/measure.mjs
 */
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { namedMidi, onsetOf, peakOf, pitchOf, readWav } from './wav.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const folder = join(here, '..', '..', 'tools', 'samples');
const { libraries } = JSON.parse(await readFile(join(here, 'list.json'), 'utf8'));
const MOST_CENTS = 40;
/** Folders of strokes without a pitch. */
const DRUMS = ['cafekit'];
const touchOf = (instrument, file) => {
  if (instrument === 'piano') return file.includes('_pp_') ? 'pp' : 'mf';
  return 'soft';
};

const decibels = (value) => 20 * Math.log10(value || 1e-9);
const loudness = (samples) =>
  samples.length ? Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length) : 0;

/** The longest run of samples at full scale in one channel. */
function clipped(samples) {
  let longest = 0;
  let run = 0;
  for (const v of samples) {
    run = Math.abs(v) >= 0.9999 ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  return longest;
}

const notes = [];
for (const { instruments } of libraries)
  for (const [instrument, files] of Object.entries(instruments))
    for (const { path } of files) {
      const file = path.split('/').at(-1);
      const { rate, channels } = readWav(join(folder, instrument, file));
      const mono =
        channels.length === 1 ? channels[0] : channels[0].map((v, i) => (v + channels[1][i]) / 2);
      const onset = onsetOf(mono, rate);
      const drum = DRUMS.includes(instrument);
      const named = drum ? undefined : namedMidi(file);
      const midi = drum ? undefined : pitchOf(mono, rate, named);
      const peak = peakOf(mono);
      const before = mono.subarray(0, Math.floor(onset * rate));
      notes.push({
        instrument,
        file,
        touch: touchOf(instrument, file),
        midi,
        onset,
        seconds: mono.length / rate,
        named,
        peak: decibels(Math.max(...channels.map(peakOf))),
        clip: Math.max(...channels.map(clipped)),
        noise: before.length > rate / 100 ? decibels(loudness(before) / peak) : undefined,
        end: decibels(loudness(mono.subarray(-Math.round(rate / 20))) / peak),
        rate,
        channels: channels.length,
      });
    }

const wrong = [];
for (const instrument of new Set(notes.map((n) => n.instrument))) {
  if (DRUMS.includes(instrument)) continue;
  const own = notes.filter((n) => n.instrument === instrument);
  // The octave that most names of this instrument are off by.
  const offsets = own.map((n) => Math.round((n.midi - n.named) / 12)).sort((a, b) => a - b);
  const offset = offsets[Math.floor(offsets.length / 2)] + 0;
  for (const n of own) {
    const cents = (n.midi - n.named - 12 * offset) * 100;
    n.fromName = cents;
    if (Math.abs(cents) > MOST_CENTS)
      wrong.push(`${n.file}: ${cents.toFixed(0)} cents from its name (octave offset ${offset})`);
  }
  const pitches = [...new Set(own.map((n) => Math.round(n.midi)))].sort((a, b) => a - b);
  const gap = Math.max(0, ...pitches.slice(1).map((p, i) => p - pitches[i]));
  const range = (values) =>
    `${Math.min(...values).toFixed(1)} to ${Math.max(...values).toFixed(1)}`;
  console.log(
    `${instrument}: ${own.length} files, ${pitches.length} pitches, MIDI ${pitches[0]} to ${pitches.at(-1)}, widest gap ${gap}`,
  );
  console.log(`  names are off by ${offset} octaves (counted with C4 as middle C)`);
  console.log(`  cents from the name ${range(own.map((n) => n.fromName))}`);
  console.log(
    `  onset ${range(own.map((n) => n.onset))} s, peak ${range(own.map((n) => n.peak))} dBFS`,
  );
  for (const touch of new Set(own.map((n) => n.touch))) {
    const some = own.filter((n) => n.touch === touch).map((n) => Math.round(n.midi));
    console.log(`  ${touch}: ${some.sort((a, b) => a - b).join(' ')}`);
  }
}

console.log(
  '\nfile | midi | cents from name | onset s | seconds | peak dBFS | noise before dB | end dB | Hz, channels',
);
for (const n of notes)
  console.log(
    [n.file, n.midi?.toFixed(2) ?? '-', n.fromName?.toFixed(0) ?? '-', n.onset.toFixed(3), n.seconds.toFixed(1), n.peak.toFixed(1), n.noise?.toFixed(0) ?? '-', n.end.toFixed(0), `${n.rate}, ${n.channels}`].join(' | '), // prettier-ignore
  );

const problems = notes.flatMap((n) => [
  ...(n.clip >= 3 ? [`${n.file}: clips, ${n.clip} samples in a row at full scale`] : []),
  ...(n.peak < -30 ? [`${n.file}: nearly silent, peak ${n.peak.toFixed(1)} dBFS`] : []),
  ...(n.noise > -40 ? [`${n.file}: noise before the onset, ${n.noise.toFixed(0)} dB`] : []),
  ...(n.end > -40 ? [`${n.file}: ends abruptly, still at ${n.end.toFixed(0)} dB`] : []),
]);
console.log(`\nProblem files:\n${problems.join('\n') || 'none'}`);

if (wrong.length) {
  console.error(`\nNOTES DO NOT FIT THEIR NAMES, notes.json is not written:\n${wrong.join('\n')}`);
  process.exit(1);
}

notes.sort(
  (a, b) =>
    a.instrument.localeCompare(b.instrument) ||
    a.touch.localeCompare(b.touch) ||
    (a.midi ?? 0) - (b.midi ?? 0),
);
const round = (value, places) => Number(value.toFixed(places));
const written = notes.map(({ instrument, file, touch, midi, onset, seconds }) => ({
  instrument,
  file,
  touch,
  ...(midi && { midi: round(midi, 3), cents: round((midi - Math.round(midi)) * 100, 1) }),
  onset: round(onset, 4),
  seconds: round(seconds, 3),
}));
await writeFile(join(folder, 'notes.json'), `${JSON.stringify(written, null, 2)}\n`);
console.log(`\n${written.length} notes written to tools/samples/notes.json`);
