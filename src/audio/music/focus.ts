/**
 * Music to work beside: five short phrases in D major pentatonic, each looping at its own length,
 * so that they keep meeting in new ways. Every note sits on a 120 BPM grid.
 */
import { seededRandom } from '../../core/random';
import type { Composer, Note } from './note';

export const FOCUS_BPM = 120;
/** Eighth notes. */
export const FOCUS_GRID = 60 / FOCUS_BPM / 2;
export const FOCUS_LOOPS = [17.3, 21.1, 25.7, 29.9, 31.3] as const;

/**
 * The pieces to choose from. A seed decides which phrases there are, and some come out louder or
 * thinner than others, so these were picked by measuring them.
 */
export const MUSIC_SEEDS = [4, 5, 6, 7, 8, 11, 20, 22, 23, 24] as const;

export const FOCUS_PIANO = [62, 64, 66, 69, 71, 74, 76, 78, 81] as const;
export const FOCUS_PAD = [50, 57, 62, 64, 66, 69] as const;

/** Which loops are piano phrases (and where they sit) and which are held pad notes. */
const VOICES = [
  { instrument: 'piano', low: 4, pan: 0.3 },
  { instrument: 'piano', low: 0, pan: -0.25 },
  { instrument: 'pad', low: 0, pan: -0.15 },
  { instrument: 'piano', low: 2, pan: 0.1 },
  { instrument: 'pad', low: 2, pan: 0.2 },
] as const;

type PhraseNote = Omit<Note, 'time'> & { offset: number };

function phrase(voice: number, seed: number): PhraseNote[] {
  const random = seededRandom(seed * 31 + voice);
  const { instrument, low, pan } = VOICES[voice] as (typeof VOICES)[number];
  if (instrument === 'pad') {
    const midi = FOCUS_PAD[low + Math.floor(random() * 4)] as number;
    return [{ offset: 0, midi, instrument, velocity: 0.34, attack: 2.5, duration: 16, pan }];
  }
  // A small walk up or down the scale, with unhurried gaps.
  let step = low + Math.floor(random() * 4);
  let offset = 0;
  return Array.from({ length: 2 + Math.floor(random() * 2) }, () => {
    const note = {
      offset,
      midi: FOCUS_PIANO[step] as number,
      instrument,
      velocity: 0.55 + 0.2 * random(),
      attack: 0.03,
      duration: 4.5,
      pan,
    };
    step = Math.min(low + 4, Math.max(low, step + (random() < 0.5 ? -1 : 1)));
    offset += FOCUS_GRID * (3 + Math.floor(random() * 4));
    return note;
  });
}

export function focusComposer(seed: number): Composer {
  const phrases = FOCUS_LOOPS.map((_, voice) => phrase(voice, seed));
  const longest = Math.max(...phrases.flat().map((n) => n.offset));
  return (from, to) => {
    const notes: Note[] = [];
    FOCUS_LOOPS.forEach((length, voice) => {
      const first = Math.max(0, Math.floor((from - longest) / length));
      for (let turn = first; turn * length - FOCUS_GRID < to; turn++) {
        const start = Math.round((turn * length) / FOCUS_GRID) * FOCUS_GRID;
        // Small changes of touch, so that a phrase is not stamped out identically.
        const touch = seededRandom(seed + voice * 7919 + turn * 104729);
        for (const { offset, ...note } of phrases[voice] ?? []) {
          const time = start + offset;
          const velocity = note.velocity * (0.85 + 0.3 * touch());
          if (time >= from && time < to) notes.push({ ...note, time, velocity });
        }
      }
    });
    return notes.sort((a, b) => a.time - b.time);
  };
}
