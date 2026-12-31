/** Made by the app from sine waves and noise. */
export type Calculated =
  'piano' | 'guitar' | 'vibes' | 'keys' | 'bass' | 'pad' | 'strings' | 'upright';

/**
 * Played from recorded single notes. Their ranges are in recorded.ts. The felt piano is the grand
 * with something soft in front of its strings.
 */
export type Recorded =
  | 'grand'
  | 'harp'
  | 'contrabass'
  | 'cellos'
  | 'flute'
  | 'felt'
  | 'vibraphone'
  | 'chimes'
  | 'violins';

export type Instrument = Calculated | Recorded;

export interface Note {
  /** Seconds on the music clock. */
  time: number;
  midi: number;
  instrument: Instrument;
  /** Loudness from 0 to 1: at 1 every instrument is equally loud, whatever its pitch. */
  velocity: number;
  /** How firmly it is played, from 0 to 1: a firm touch sounds brighter, not only louder. */
  touch: number;
  /** Seconds to reach full level, on top of the instrument's own. */
  attack: number;
  /** Seconds until it has faded away. */
  duration: number;
  /** Seconds of that in which it is let go. */
  release: number;
  pan: number;
  /** Notes of one hand coming down share a number. They may be played as a single sound. */
  strike?: number;
}

/** Returns the notes that begin from `from` up to, but not including, `to`, earliest first. */
export type Composer = (from: number, to: number) => Note[];

export const frequencyOf = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** One stretch of a piece, usually a chord with all that is played over it. */
export interface Stretch {
  length: number;
  notes: Note[];
}

/**
 * A piece told from its beginning, one stretch after the other, each of which may look back at what
 * was played before. What has been told is kept, so any moment always sounds the same.
 */
export function tell(next: (index: number, start: number) => Stretch): Composer {
  const starts: number[] = [];
  const told: Note[][] = [];
  let end = 0;
  return (from, to) => {
    while (end < to) {
      const { length, notes } = next(told.length, end);
      starts.push(end);
      told.push(notes.sort((a, b) => a.time - b.time));
      end += length;
    }
    let at = starts.length - 1;
    // Every note begins within its own stretch.
    while (at > 0 && (starts[at] as number) >= from) at--;
    const found: Note[] = [];
    for (; at < told.length && (starts[at] as number) < to; at++)
      for (const note of told[at] as Note[])
        if (note.time >= from && note.time < to) found.push(note);
    return found;
  };
}
