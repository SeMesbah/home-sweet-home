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
import { namedMidi, peakOf, pitchOf, readWav } from './wav.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const samplesFolder = join(root, 'tools', 'samples');
const target = join(root, 'src', 'audio', 'sounds');
/** What the instruments of each music may take together. */
const MOST_BYTES = [
  { names: ['grand', 'harp', 'contrabass', 'cellos', 'flute'], most: 4_000_000 },
  { names: ['vibraphone', 'cafeKit'], most: 500_000 },
  { names: ['chimes', 'violins'], most: 900_000 },
];
const MOST_CENTS = 40;

/** The three touches of the piano, as numbers from 0 to 1. Each stands for a third of them. */
const TOUCHES = [0.2, 0.5, 0.8];
/** The harp was recorded with one touch. It is made as dull as the test piece made it for most notes. */
const HARP_TOUCH = 0.45;
/** How dull the soft mallets of the vibraphone are. */
const VIBRAPHONE_TOUCH = 0.6;
/** How dull the chimes are, so that they glow and do not ring for attention. */
const CHIMES_TOUCH = 0.7;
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
  // The two lowest bars are left out: the knock of the mallet is louder than their tone.
  vibraphone: ['C3', 'G3', 'D4', 'A4', 'E5'],
  // Both sound an octave higher than their names say.
  chimes: ['C4', 'F#4', 'C5', 'F#5', 'C6'],
  violins: ['G2', 'D3', 'A3', 'E4', 'B4'],
};

/**
 * The strokes of the café's kit. `low` and `high` say what is kept of the sound in Hz, `rise` and
 * `seconds` how it begins and how long it may last. Short strokes would stick out if they were as
 * loud as the calculated ones, so they are softer by some decibels. The two takes of the rim are
 * all there are.
 */
const STROKES = {
  thump: { files: /^BDrumNew_hit_/, low: 35, high: 900, rise: 0.006, seconds: 0.45, softer: 2.5 },
  snap: { files: /^Snare2_HitSN_/, low: 110, high: 3200, rise: 0.003, seconds: 0.35, softer: 0.5 },
  rim: { files: /^Snare2_stick_/, low: 250, high: 1800, rise: 0.002, seconds: 0.15, softer: 4 },
  closed: { files: /^HiHat_HitC_/, low: 500, high: 5000, rise: 0.003, seconds: 0.2, softer: 0 },
  open: {
    files: /^HiHat_Hit(Loose|O)_/,
    low: 500,
    high: 4500,
    rise: 0.005,
    seconds: 0.65,
    softer: 0,
  },
};

const app = await loadApp('audio/music/instruments', 'audio/music/recorded', 'audio/music/drums', 'audio/loudness', 'audio/filters', 'audio/noise'); // prettier-ignore
const {
  applyBiquad,
  headShelf,
  highpass,
  lowpass,
  loudness,
  rumbleCut,
  TARGET_LUFS,
  RECORDED_RANGE,
} = app;
const list = JSON.parse(await readFile(join(samplesFolder, 'notes.json'), 'utf8'));

function recording(folder, name, touch = 'soft') {
  const own = list.filter((n) => n.instrument === folder && n.touch === touch && n.file.includes(`_${name}_`)); // prettier-ignore
  if (!own.length) throw new Error(`No recording of ${folder} ${name}`);
  const note = { ...own[0], midi: TUNED[own[0].file] ?? own[0].midi };
  return { note, wav: readWav(join(samplesFolder, folder, note.file)) };
}

const decibels = (power) => 10 * Math.log10(power + 1e-16);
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

const vibraphone = () =>
  TAKEN.vibraphone.map((name) => {
    const { note, wav } = recording('vibraphone', name);
    const most = Math.min(4.5, 4.5 - (note.midi - 71) / 8.5);
    const { samples } = struckNote(note, wav, most, app, 0.3);
    return { midi: note.midi, touch: 0, samples: level(dulled(samples, VIBRAPHONE_TOUCH)), named: namedMidi(note.file) }; // prettier-ignore
  });

/**
 * How loud one stroke is, as an average over a second. The gates of the usual measure would let
 * some short strokes through and stop others.
 */
const strokeLoudness = (samples, rate) => {
  const heard = applyBiquad(applyBiquad(samples, headShelf(rate)), rumbleCut(rate));
  return -0.691 + decibels((powerOf(heard) * heard.length) / rate);
};

/** Takes the edge off a stroke until its peak is no higher than that of a calculated one. */
function softened(samples, wanted) {
  const edge = 0.04 * NOTE_RATE;
  let soft = samples;
  for (let round = 0; ; round++) {
    const gain = 10 ** ((wanted - strokeLoudness(soft, NOTE_RATE)) / 20);
    soft = soft.map((v) => v * gain);
    const over = decibels(peakOf(soft) ** 2);
    if (over < 0.2 || round === 24) return soft;
    soft = soft.map((v, i) => i < edge ? v * 10 ** ((-over * (0.5 + 0.5 * Math.cos((Math.PI * i) / edge))) / 20) : v); // prettier-ignore
  }
}

/**
 * A drum has no pitch: its touch is the number of the stroke in CAFE, its pitch the number of the
 * take. Every stroke is about as loud as the calculated one that stands in for it, so that a bar
 * sounds alike with either kit.
 */
function cafeKit() {
  const calculated = app.drumKit(app.INSTRUMENT_RATE);
  return app.CAFE.flatMap((stroke, s) => {
    const { files, low, high, rise, seconds, softer } = STROKES[stroke];
    const louds = calculated[app.CAFE_STAND_IN[stroke]].map((v) => strokeLoudness(v, app.INSTRUMENT_RATE)); // prettier-ignore
    const wanted = total(louds) / louds.length - softer;
    const takes = list.filter((n) => n.instrument === 'cafekit' && files.test(n.file));
    return takes.map(({ file }, take) => {
      const { rate, channels } = readWav(join(samplesFolder, 'cafekit', file));
      // One microphone here as well.
      let mono = applyBiquad(channels[0], highpass(low, rate));
      const filter = lowpass(high, rate);
      mono = applyBiquad(applyBiquad(mono, filter), filter);
      const peak = peakOf(mono);
      // Every take speaks at the same moment.
      const begin = Math.max(0, mono.findIndex((v) => Math.abs(v) > peak / 4) - rise * rate);
      const step = rate / NOTE_RATE;
      const samples = resampled(mono, step, Math.floor(seconds * NOTE_RATE), begin, bell(0.95 / step)); // prettier-ignore
      const up = Math.round(rise * NOTE_RATE);
      const down = Math.round(0.5 * samples.length);
      for (let i = 0; i < up; i++) samples[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / up);
      for (let i = 0; i < down; i++) samples[samples.length - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / down); // prettier-ignore
      return { midi: take, touch: s, samples: softened(samples, wanted), stroke, file };
    });
  });
}

const MAKERS = {
  grand,
  harp: struck('harp', 5, (samples) => dulled(samples, HARP_TOUCH)),
  contrabass: struck('contrabass', 2.5),
  cellos: held('cellos'),
  flute: held('flute'),
  vibraphone,
  chimes: struck('chimes', 4.2, (samples) => dulled(samples, CHIMES_TOUCH)),
  violins: held('violins'),
  cafeKit,
};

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
const sizes = {};
await mkdir(target, { recursive: true });
for (const [name, make] of Object.entries(MAKERS)) {
  const file = join(target, `${name}.bin`);
  if (asked.length && !asked.includes(name)) {
    sizes[name] = (await readFile(file).catch(() => [])).length;
    continue;
  }
  const notes = make().sort((a, b) => a.touch - b.touch || a.midi - b.midi);
  const packed = app.packRecorded(notes, NOTE_RATE);
  const bank = app.readRecorded(packed.buffer);
  const heard = bank.sounds.flat();
  // Notes are equally loud throughout, the strokes of a drum only among themselves.
  const louds = {};
  console.log(`\n${name}: ${(packed.length / 1000).toFixed(0)} kB`);
  notes.forEach(({ midi, touch, samples, named, stroke, file }, i) => {
    const { all, tail, hissBefore, hissAfter } = compare(samples, heard[i]);
    const peak = peakOf(heard[i]);
    const sizeOf = `${(samples.length / NOTE_RATE).toFixed(2)} s, peak ${decibels(peak ** 2).toFixed(0)} dBFS`;
    const errors = `error ${all.toFixed(0)}, in the tail ${tail.toFixed(0)}`;
    if (stroke) {
      const loud = strokeLoudness(heard[i], NOTE_RATE);
      (louds[stroke] ??= []).push(loud);
      console.log(
        `  ${stroke} ${midi}: ${sizeOf}, ${loud.toFixed(2)} LUFS | error ${all.toFixed(0)} dB, ${file}`,
      );
      return;
    }
    const loud = loudness([heard[i].subarray(0, 1.5 * NOTE_RATE)], NOTE_RATE);
    (louds[name] ??= []).push(loud);
    const measured = pitchOf(heard[i], NOTE_RATE, midi);
    const cents = 100 * (measured - midi);
    const fromName = 100 * (midi - named - 12 * Math.round((midi - named) / 12));
    // Three bass notes were corrected by hand, because the search is misled by their overtones.
    const byHand = name === 'contrabass' && Object.values(TUNED).includes(midi);
    if (Math.abs(fromName) > MOST_CENTS || (!byHand && Math.abs(cents) > 15)) wrong.push(`${name} ${midi}: ${cents.toFixed(0)} cents off, ${fromName.toFixed(0)} from its name`); // prettier-ignore
    console.log(`  ${midi.toFixed(2)} touch ${touch}: ${sizeOf}, ${cents.toFixed(0)} cents, ${loud.toFixed(2)} LUFS | ${errors}, hiss there ${hissBefore.toFixed(0)} -> ${hissAfter.toFixed(0)} dB`); // prettier-ignore
  });
  for (const [what, own] of Object.entries(louds)) {
    const spread = Math.max(...own) - Math.min(...own);
    console.log(`  ${what}: loudness within ${spread.toFixed(2)} dB`);
    if (spread > 1) wrong.push(`${what}: the notes are not equally loud, ${spread.toFixed(1)} dB`);
  }
  if (wrong.length) continue;
  await writeFile(file, packed);
  sizes[name] = packed.length;
}
for (const { names, most } of MOST_BYTES) {
  const bytes = total(names.map((name) => sizes[name] ?? 0));
  console.log(`\n${names.join(', ')} together ${(bytes / 1e6).toFixed(2)} MB`);
  if (bytes > most) wrong.push(`${names.join(', ')}: more than ${most / 1e6} MB`);
}
if (wrong.length) {
  console.error(`\nNOT RIGHT:\n${wrong.join('\n')}`);
  process.exitCode = 1;
}
