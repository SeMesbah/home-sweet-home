/**
 * Turns the recorded notes into the small files that the app plays: src/audio/sounds/<name>.bin.
 * Usage: node scripts/samples/pack.mjs [instrument ...]
 * Run fetch.mjs and measure.mjs first. It stops when a finished note is out of tune or not equally
 * loud, and tells how much noise the compression has added.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadApp } from './app.mjs';
import { bell, heldNote, meeting, NOTE_RATE, noiseIn, powerOf, resampled, struckNote, total, TUNED } from './tones.mjs'; // prettier-ignore
import { namedMidi, pitchOf, readWav } from './wav.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const samplesFolder = join(root, 'tools', 'samples');
const target = join(root, 'src', 'audio', 'sounds');
const MOST_BYTES = 4_000_000;
const MOST_CENTS = 40;

/** The three touches of the piano, as numbers from 0 to 1. Each stands for a third of them. */
const TOUCHES = [0.2, 0.5, 0.8];
/** The harp was recorded with one touch. It is made as dull as the test piece made it for most notes. */
const HARP_TOUCH = 0.45;
/** Seconds for which a flute or a cello can be held, even where it is played faster. */
const HELD = 5.3;

/**
 * The recordings that are used, by the note in their file name. They are the cleanest ones that
 * leave no gap wider than seven half tones. The lowest notes of the bass drown in the noise of the
 * room, and the soft piano notes below C4 and above C6 do too.
 */
const TAKEN = {
  grand: {
    firm: ['G2', 'C3', 'G3', 'C4', 'G4', 'C5', 'G5', 'C6', 'G6'],
    soft: ['C4', 'G4', 'C5', 'G5', 'C6'],
  },
  harp: ['E1', 'A#1', 'E2', 'A#2', 'E3', 'A#3', 'E4', 'A#4', 'E5'],
  contrabass: ['D1', 'F#1', 'A1', 'C#2', 'E2', 'B2'],
  cellos: ['C1', 'G1', 'B1', 'F2', 'C3', 'E3'],
  flute: ['C3', 'E3', 'A3', 'E4', 'A4', 'E5'],
};

const app = await loadApp('audio/music/instruments', 'audio/music/recorded', 'audio/loudness', 'audio/filters', 'audio/noise'); // prettier-ignore
const { applyBiquad, lowpass, loudness, TARGET_LUFS, RECORDED_RANGE } = app;
const list = JSON.parse(await readFile(join(samplesFolder, 'notes.json'), 'utf8'));

function recording(folder, name, touch = 'soft') {
  const own = list.filter((n) => n.instrument === folder && n.touch === touch && n.file.includes(`_${name}_`)); // prettier-ignore
  if (!own.length) throw new Error(`No recording of ${folder} ${name}`);
  const note = { ...own[0], midi: TUNED[own[0].file] ?? own[0].midi };
  return { note, wav: readWav(join(samplesFolder, folder, note.file)) };
}

const level = (samples) => {
  const lift = TARGET_LUFS + 3 - loudness([samples.subarray(0, 1.5 * NOTE_RATE)], NOTE_RATE);
  return samples.map((v) => v * 10 ** (lift / 20));
};
/** The same dulling as the test piece does while it plays. */
const dulled = (samples, touch) => applyBiquad(samples, lowpass(1100 + 3200 * touch, NOTE_RATE));
/** Moves a note by a few cents, so that two recordings of a key are at the same pitch. */
const tuned = (samples, from, to) => {
  const step = 2 ** ((to - from) / 12);
  return resampled(samples, step, Math.floor((samples.length - 1) / step), 0, bell(1));
};

/** The firm notes are clean and the soft ones hiss, so a soft touch is a blend of both. */
function grand() {
  const { firm, soft } = TAKEN.grand;
  return firm.flatMap((name) => {
    // High strings are silent long before five seconds are over.
    const most = (midi) => Math.min(5, 5 - (midi - 72) / 7.5);
    const own = recording('piano', name, 'mf');
    const midi = Math.round(own.note.midi);
    const mf = tuned(struckNote(own.note, own.wav, most(midi), app).samples, own.note.midi, midi);
    let pp;
    if (soft.includes(name)) {
      const other = recording('piano', name, 'pp');
      pp = tuned(struckNote(other.note, other.wav, most(midi), app).samples, other.note.midi, midi);
    }
    return TOUCHES.map((touch, t) => {
      const firmness = pp ? Math.min(1, touch / 0.7) : 1;
      const first = dulled(mf, touch);
      const blend = first.map((v) => v * Math.sin((firmness * Math.PI) / 2));
      if (pp && firmness < 0.98) {
        const shift = meeting(first, pp, midi, NOTE_RATE);
        const share = Math.cos((firmness * Math.PI) / 2);
        for (let i = 0; i < blend.length; i++) blend[i] += share * (pp[i - shift] ?? 0);
      }
      return { midi, touch: t, samples: level(blend), named: namedMidi(own.note.file) };
    });
  });
}

const struck = (folder, seconds, shape) => () =>
  TAKEN[folder].map((name) => {
    const { note, wav } = recording(folder, name);
    const { samples } = struckNote(note, wav, seconds, app);
    return { midi: note.midi, touch: 0, samples: level(shape ? shape(samples) : samples), named: namedMidi(note.file) }; // prettier-ignore
  });

const held = (folder) => () => {
  const found = TAKEN[folder].map((name) => recording(folder, name));
  return found.map(({ note, wav }, i) => {
    // Half way to the next recording it is played fastest and lasts shortest.
    const next = found[i + 1]?.note.midi;
    const up = next ? (next - note.midi) / 2 : Math.max(0, RECORDED_RANGE[folder].high - note.midi);
    const { samples } = heldNote(note, wav, HELD * 2 ** (up / 12), app);
    return { midi: note.midi, touch: 0, samples, named: namedMidi(note.file) };
  });
};

const MAKERS = {
  grand,
  harp: struck('harp', 5, (samples) => dulled(samples, HARP_TOUCH)),
  contrabass: struck('contrabass', 2.5),
  cellos: held('cellos'),
  flute: held('flute'),
};

const decibels = (power) => 10 * Math.log10(power + 1e-16);

/** What the compression has done to one note, in decibels beside its tone. */
function compare(before, after) {
  const length = before.length;
  const tone = powerOf(before, 0, Math.min(length, 1.5 * NOTE_RATE));
  const error = before.map((v, i) => v - after[i]);
  const size = 2 ** 13;
  // The quiet tail, shortly before the end.
  const tail = Math.max(0, Math.floor(0.8 * length) - size);
  const hiss = (samples) => decibels(total(noiseIn(samples, NOTE_RATE, tail, size).slice(5)) / tone); // prettier-ignore
  return {
    all: decibels(powerOf(error) / powerOf(before)),
    tail: decibels(powerOf(error, tail, tail + size) / tone),
    hissBefore: hiss(before),
    hissAfter: hiss(after),
  };
}

const asked = process.argv.slice(2);
const wrong = [];
let bytes = 0;
await mkdir(target, { recursive: true });
for (const [name, make] of Object.entries(MAKERS)) {
  const file = join(target, `${name}.bin`);
  if (asked.length && !asked.includes(name)) {
    bytes += (await readFile(file)).length;
    continue;
  }
  const notes = make().sort((a, b) => a.touch - b.touch || a.midi - b.midi);
  const packed = app.packRecorded(notes, NOTE_RATE);
  const bank = app.readRecorded(packed.buffer);
  const heard = bank.sounds.flat();
  const louds = [];
  console.log(`\n${name}: ${(packed.length / 1000).toFixed(0)} kB`);
  notes.forEach(({ midi, touch, samples, named }, i) => {
    const { all, tail, hissBefore, hissAfter } = compare(samples, heard[i]);
    const loud = loudness([heard[i].subarray(0, 1.5 * NOTE_RATE)], NOTE_RATE);
    louds.push(loud);
    const measured = pitchOf(heard[i], NOTE_RATE, midi);
    const cents = 100 * (measured - midi);
    const fromName = 100 * (midi - named - 12 * Math.round((midi - named) / 12));
    // Three bass notes were corrected by hand, because the search is misled by their overtones.
    const byHand = name === 'contrabass' && Object.values(TUNED).includes(midi);
    if (Math.abs(fromName) > MOST_CENTS || (!byHand && Math.abs(cents) > 15)) wrong.push(`${name} ${midi}: ${cents.toFixed(0)} cents off, ${fromName.toFixed(0)} from its name`); // prettier-ignore
    const peak = heard[i].reduce((most, v) => Math.max(most, Math.abs(v)), 0);
    console.log(`  ${midi.toFixed(2)} touch ${touch}: ${(samples.length / NOTE_RATE).toFixed(1)} s, peak ${decibels(peak ** 2).toFixed(0)} dBFS, ${cents.toFixed(0)} cents, ${loud.toFixed(2)} LUFS | error ${all.toFixed(0)}, in the tail ${tail.toFixed(0)}, hiss there ${hissBefore.toFixed(0)} -> ${hissAfter.toFixed(0)} dB`); // prettier-ignore
  });
  const spread = Math.max(...louds) - Math.min(...louds);
  console.log(`  loudness within ${spread.toFixed(2)} dB`);
  if (spread > 1) wrong.push(`${name}: the notes are not equally loud, ${spread.toFixed(1)} dB`);
  if (wrong.length) continue;
  await writeFile(file, packed);
  bytes += packed.length;
}
console.log(`\nAll files together ${(bytes / 1e6).toFixed(2)} MB`);
if (bytes > MOST_BYTES) wrong.push(`More than ${MOST_BYTES / 1e6} MB`);
if (wrong.length) {
  console.error(`\nNOT RIGHT:\n${wrong.join('\n')}`);
  process.exitCode = 1;
}
