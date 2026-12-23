/**
 * Music to rest to: the same key, slower and warmer. Four rich chords go round, a soft bass note
 * opens each one, and a melody wanders over them without repeating.
 */
import { seededRandom } from '../../core/random';
import type { Composer, Note } from './note';

export const REST_BPM = 63;
export const REST_BEAT = 60 / REST_BPM;
export const CHORD_BEATS = 8;

export const CHORDS = [
  { name: 'Dmaj9', bass: 50, pad: [57, 61, 64, 66] },
  { name: 'Bm7', bass: 47, pad: [54, 57, 62, 66] },
  { name: 'Gmaj9', bass: 43, pad: [55, 59, 66, 69] },
  { name: 'A9sus', bass: 45, pad: [55, 59, 62, 64] },
] as const;

const MELODY_LOW = 64;
const MELODY_HIGH = 81;

/** The notes of a chord, in every octave of the melody's range. */
export function melodyTones(chord: (typeof CHORDS)[number]): number[] {
  const classes = new Set([chord.bass, ...chord.pad].map((m) => m % 12));
  const tones: number[] = [];
  for (let midi = MELODY_LOW; midi <= MELODY_HIGH; midi++)
    if (classes.has(midi % 12)) tones.push(midi);
  return tones;
}

function bar(index: number, seed: number): Note[] {
  const random = seededRandom(seed * 17 + index * 7907);
  const chord = CHORDS[index % CHORDS.length] as (typeof CHORDS)[number];
  const start = index * CHORD_BEATS * REST_BEAT;
  const length = CHORD_BEATS * REST_BEAT;
  const notes: Note[] = chord.pad.map((midi, n) => ({
    time: start + n * 0.12,
    midi,
    instrument: 'pad',
    velocity: 0.22,
    attack: 1.6,
    duration: length + 2,
    pan: -0.45 + n * 0.3,
  }));
  notes.push({
    time: start,
    midi: chord.bass,
    instrument: 'pluck',
    velocity: 0.5,
    attack: 0.08,
    duration: 4,
    pan: 0,
  });
  // The melody follows a slow wave up and down, so it moves in small steps.
  const tones = melodyTones(chord);
  for (const beat of [1, 2, 3, 4, 5, 6]) {
    if (random() > 0.55) continue;
    const time = start + beat * REST_BEAT;
    const aim = 73 + 6 * Math.sin(time / 11 + seed) + (random() - 0.5) * 5;
    const midi = tones.reduce((best, t) => (Math.abs(t - aim) < Math.abs(best - aim) ? t : best));
    notes.push({
      time,
      midi,
      instrument: random() < 0.75 ? 'piano' : 'pluck',
      velocity: 0.55 + 0.25 * random(),
      attack: 0.06,
      duration: 4,
      pan: 0.15,
    });
  }
  return notes;
}

export function restComposer(seed: number): Composer {
  const length = CHORD_BEATS * REST_BEAT;
  return (from, to) => {
    const notes: Note[] = [];
    for (let i = Math.max(0, Math.floor(from / length) - 1); i * length < to; i++)
      notes.push(...bar(i, seed).filter((n) => n.time >= from && n.time < to));
    return notes.sort((a, b) => a.time - b.time);
  };
}
