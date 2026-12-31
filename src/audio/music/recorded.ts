/**
 * Recorded single notes: what they can play, and the file they come in. No browser code.
 *
 * A file holds one instrument. All numbers are little endian.
 * - 12 bytes: the letters "HSHN", version (16 bit), number of notes (16 bit), sample rate (32 bit)
 * - 16 bytes for each note: pitch as a MIDI number with a fraction (32 bit float), what full scale
 *   means (32 bit float), length in samples (32 bit), first sample (16 bit), first step (8 bit),
 *   touch (8 bit)
 * - then the notes one after the other as IMA ADPCM: 4 bits for each sample, the low half first
 */
import type { Samples } from './grain';
import type { Recorded } from './note';

const GRAND = { low: 40, high: 88 };

/**
 * The lowest and the highest pitch that each instrument may play. No whole pitch between them is
 * moved by more than 3.5 half tones. The bass goes no lower, because the recordings of its lowest
 * strings drown in the noise of the room.
 */
export const RECORDED_RANGE: Record<Recorded, { low: number; high: number }> = {
  grand: GRAND,
  harp: { low: 41, high: 86 },
  contrabass: { low: 35, high: 57 },
  cellos: { low: 36, high: 64 },
  flute: { low: 60, high: 86 },
  felt: GRAND,
  vibraphone: { low: 57, high: 88 },
  chimes: { low: 69, high: 96 },
  violins: { low: 55, high: 86 },
};

export const isRecorded = (instrument: string): instrument is Recorded =>
  Object.hasOwn(RECORDED_RANGE, instrument);

export interface RecordedNote {
  /** The pitch it really has. It may lie between two keys. */
  midi: number;
  /** From 0 for the softest. */
  touch: number;
  samples: Samples;
}

export interface RecordedBank {
  rate: number;
  /** First by touch and then by pitch, lowest first. */
  sounds: Samples[][];
  /** The pitch of each of them. */
  pitches: number[][];
}

const MAGIC = 0x4e485348;
const VERSION = 1;
const HEADER = 12;
const ENTRY = 16;
const FULL = 32_767;
const MOST_SECONDS = 20;

/** The two tables of IMA ADPCM. */
const TURNS = [-1, -1, -1, -1, 2, 4, 6, 8];
const STEPS = Int32Array.of(
  7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73,
  80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494,
  544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499,
  2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487,
  12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767,
); // prettier-ignore

/** Follows a sound as the reader will hear it, four bits after four bits. */
function follower(first: number, firstStep: number) {
  let value = first;
  let index = firstStep;
  return {
    /** The four bits that come closest to the wanted value. */
    choose(wanted: number): number {
      const step = STEPS[index] as number;
      const apart = Math.abs(wanted - value);
      return (wanted < value ? 8 : 0) | Math.min(7, Math.floor((apart * 4) / step));
    },
    take(bits: number): number {
      const step = STEPS[index] as number;
      let move = step >> 3;
      if (bits & 4) move += step;
      if (bits & 2) move += step >> 1;
      if (bits & 1) move += step >> 2;
      value = Math.max(-32_768, Math.min(FULL, value + (bits & 8 ? -move : move)));
      index = Math.max(0, Math.min(STEPS.length - 1, index + (TURNS[bits & 7] as number)));
      return value;
    },
  };
}

/** Writes the notes of one instrument into one file. Used by scripts/samples/pack.mjs. */
export function packRecorded(
  notes: readonly RecordedNote[],
  rate: number,
): Uint8Array<ArrayBuffer> {
  const sorted = [...notes].sort((a, b) => a.touch - b.touch || a.midi - b.midi);
  const start = HEADER + ENTRY * sorted.length;
  const total = sorted.reduce((sum, n) => sum + Math.ceil(n.samples.length / 2), start);
  const bytes = new Uint8Array(total);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, MAGIC, true);
  view.setUint16(4, VERSION, true);
  view.setUint16(6, sorted.length, true);
  view.setUint32(8, rate, true);
  let at = start;
  sorted.forEach(({ midi, touch, samples }, n) => {
    const peak = samples.reduce((most, v) => Math.max(most, Math.abs(v)), 1e-6);
    // The steps may shoot a little past the highest peak.
    const full = peak * 1.02;
    const wanted = (i: number) => Math.round(((samples[i] as number) / full) * FULL);
    const first = wanted(0);
    // The first step fits the first move, or the start would be blurred.
    const move = Math.abs(wanted(Math.min(1, samples.length - 1)) - first);
    const found = STEPS.findIndex((step) => step >= move);
    const step = found < 0 ? STEPS.length - 1 : found;
    const entry = HEADER + ENTRY * n;
    view.setFloat32(entry, midi, true);
    view.setFloat32(entry + 4, full, true);
    view.setUint32(entry + 8, samples.length, true);
    view.setInt16(entry + 12, first, true);
    view.setUint8(entry + 14, step);
    view.setUint8(entry + 15, touch);
    const heard = follower(first, step);
    for (let i = 0; i < samples.length; i++) {
      const bits = heard.choose(wanted(i));
      heard.take(bits);
      bytes[at + (i >> 1)] = (bytes[at + (i >> 1)] as number) | (i % 2 ? bits << 4 : bits);
    }
    at += Math.ceil(samples.length / 2);
  });
  return bytes;
}

/** Reads such a file. Anything that does not fit is refused, before a single note is unpacked. */
export function readRecorded(bytes: ArrayBuffer): RecordedBank {
  const refuse = (why: string): never => {
    throw new Error(`Not a file of recorded notes: ${why}`);
  };
  const view = new DataView(bytes);
  if (bytes.byteLength < HEADER || view.getUint32(0, true) !== MAGIC) refuse('wrong beginning');
  const version = view.getUint16(4, true);
  if (version !== VERSION) refuse(`unknown version ${version}`);
  const count = view.getUint16(6, true);
  const rate = view.getUint32(8, true);
  if (rate < 8000 || rate > 96_000) refuse(`sample rate ${rate}`);
  const start = HEADER + ENTRY * count;
  if (count === 0 || bytes.byteLength < start) refuse('the list of notes is cut off');

  const entries = Array.from({ length: count }, (_, n) => {
    const entry = HEADER + ENTRY * n;
    return {
      midi: view.getFloat32(entry, true),
      full: view.getFloat32(entry + 4, true),
      length: view.getUint32(entry + 8, true),
      first: view.getInt16(entry + 12, true),
      step: view.getUint8(entry + 14),
      touch: view.getUint8(entry + 15),
    };
  });
  let end = start;
  let [touch, midi] = [0, -Infinity];
  for (const note of entries) {
    if (!(note.midi >= 0 && note.midi <= 127)) refuse('a pitch that no instrument has');
    if (!(note.full > 0 && note.full < 1000)) refuse('a loudness that makes no sense');
    if (note.length === 0 || note.length > MOST_SECONDS * rate) refuse('a note of a wrong length');
    if (note.step >= STEPS.length) refuse('a step that does not exist');
    // Touches follow each other without a gap, and the pitches of each rise.
    const next = note.touch === touch + 1 && midi > -Infinity;
    if (!next && !(note.touch === touch && note.midi > midi)) refuse('notes out of order');
    [touch, midi] = [note.touch, note.midi];
    end += Math.ceil(note.length / 2);
  }
  if (end !== bytes.byteLength) refuse(`${bytes.byteLength} bytes instead of ${end}`);

  const bank: RecordedBank = { rate, sounds: [], pitches: [] };
  const packed = new Uint8Array(bytes);
  let at = start;
  for (const note of entries) {
    const heard = follower(note.first, note.step);
    const samples = new Float32Array(note.length);
    const scale = note.full / FULL;
    for (let i = 0; i < note.length; i++) {
      const both = packed[at + (i >> 1)] as number;
      samples[i] = heard.take(i % 2 ? both >> 4 : both & 15) * scale;
    }
    at += Math.ceil(note.length / 2);
    (bank.sounds[note.touch] ??= []).push(samples);
    (bank.pitches[note.touch] ??= []).push(note.midi);
  }
  return bank;
}
