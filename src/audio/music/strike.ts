/** Mixes notes into one sound for both ears, without browser code: scripts use it as well. */
import { INSTRUMENT_RATE, INSTRUMENTS, soundFor } from './instruments';
import type { StereoLoops } from '../noise';
import type { Instrument, Note } from './note';

/** The prepared sounds of an instrument, as audio buffers in the player and as samples in scripts. */
export interface Sounds<Sound> {
  /** What really plays. It is another instrument when the recorded one could not be loaded. */
  plays: Instrument;
  rate: number;
  /** First by touch and then by pitch. */
  touches: Sound[][];
  /** The pitch of each sound if they were recorded. Calculated ones lie on an even grid. */
  pitches?: readonly (readonly number[])[];
}

/** The sound for a note, how much faster it runs, and for how long it can be heard. */
export function choose<Sound>(note: Note, sounds: Sounds<Sound> | undefined) {
  if (!sounds) return undefined;
  const { plays, pitches } = sounds;
  const { touch, index, rate } = soundFor({ ...note, instrument: plays }, pitches);
  const sound = sounds.touches[touch]?.[index];
  return sound && { sound, rate, held: INSTRUMENTS[plays].held ?? false };
}

/**
 * A loop stands in for a recorded string that brings its own soft beginning and end. Without them
 * it would start with a click.
 */
export function easedIn(note: Note, sounds: Sounds<unknown>): Note {
  if (sounds.plays === note.instrument || !INSTRUMENTS[sounds.plays].held) return note;
  const ease = Math.min(0.3, note.duration / 3);
  return {
    ...note,
    attack: Math.max(note.attack, ease),
    release: Math.max(note.release, ease),
  };
}

/** Where a sound is between two samples: a curve through four of them keeps recorded notes clean. */
function curve(samples: Float32Array, n: number, part: number): number {
  const b = samples[n] ?? 0;
  const a = samples[n - 1] ?? b;
  const c = samples[n + 1] ?? 0;
  const d = samples[n + 2] ?? 0;
  const bend = a - 2.5 * b + 2 * c - 0.5 * d;
  return b + part * (0.5 * (c - a) + part * (bend + part * (0.5 * (d - a) + 1.5 * (b - c))));
}

/** The notes of a chord as one sound. Held loops are left out: they are played one by one. */
export function mixStrike<Sound>(
  chord: readonly Note[],
  bankOf: (instrument: Instrument) => Sounds<Sound> | undefined,
  samplesOf: (sound: Sound) => Float32Array,
): StereoLoops & { begin: number; rate: number } {
  const begin = chord.reduce((first, n) => Math.min(first, n.time), Infinity);
  const banks = new Map(chord.map(({ instrument }) => [instrument, bankOf(instrument)]));
  // Recorded notes hold more than calculated ones, so the finest rate among them is kept.
  let mixed = INSTRUMENT_RATE;
  for (const bank of banks.values()) mixed = Math.max(mixed, bank?.rate ?? 0);
  const voices = chord.flatMap((note) => {
    const bank = banks.get(note.instrument);
    const found = choose(note, bank);
    if (!found || !bank || found.held) return [];
    const samples = samplesOf(found.sound);
    const rate = bank.rate === mixed ? found.rate : (found.rate * bank.rate) / mixed;
    const start = Math.round((note.time - begin) * mixed);
    const rings = Math.floor((samples.length - 2) / rate);
    const length = Math.min(rings, Math.round(note.duration * mixed));
    const smooth = bank.pitches !== undefined;
    return [{ ...note, samples, rate, start, length, smooth, letGo: length < rings }];
  });
  const longest = voices.reduce((most, v) => Math.max(most, v.start + v.length), 1);
  const [left, right] = [new Float32Array(longest), new Float32Array(longest)];
  for (const voice of voices) {
    const { samples, rate, start, length, smooth, letGo, velocity, pan, attack, release } = voice;
    const angle = ((pan + 1) * Math.PI) / 4;
    const [l, r] = [Math.cos(angle) * velocity, Math.sin(angle) * velocity];
    const rise = attack * mixed;
    const fall = release * mixed;
    for (let i = 0; i < length; i++) {
      const at = i * rate;
      const n = Math.floor(at);
      const here = samples[n] as number;
      const level = Math.min(1, rise > 0 ? i / rise : 1, letGo ? (length - i) / fall : 1);
      const sound = smooth
        ? curve(samples, n, at - n)
        : here + ((samples[n + 1] as number) - here) * (at - n);
      const v = sound * level;
      left[start + i] = (left[start + i] as number) + v * l;
      right[start + i] = (right[start + i] as number) + v * r;
    }
  }
  return { left, right, begin, rate: mixed };
}
