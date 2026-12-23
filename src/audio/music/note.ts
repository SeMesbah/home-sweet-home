export type Instrument = 'piano' | 'pad' | 'pluck';

export interface Note {
  /** Seconds on the music clock. */
  time: number;
  midi: number;
  instrument: Instrument;
  /** Loudness from 0 to 1. */
  velocity: number;
  /** Seconds to reach full level. */
  attack: number;
  /** Seconds until it has faded away. */
  duration: number;
  pan: number;
}

/** Returns the notes that begin from `from` up to, but not including, `to`, earliest first. */
export type Composer = (from: number, to: number) => Note[];

export const frequencyOf = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
