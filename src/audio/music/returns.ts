/** For the tests: how much a piece of music repeats itself. */
import type { Note } from './note';

/**
 * How often the most frequent figure returns: four notes in a row from one hand, with the same
 * pitches and, to a fifth of a second, the same rhythm.
 */
export function mostReturns(notes: Pick<Note, 'time' | 'midi' | 'instrument' | 'pan'>[]): number {
  const hands = new Map<string, typeof notes>();
  for (const note of notes) {
    const hand = `${note.instrument} ${note.pan.toFixed(1)}`;
    hands.set(hand, [...(hands.get(hand) ?? []), note]);
  }
  const counts = new Map<string, number>();
  for (const [hand, played] of hands)
    for (let i = 3; i < played.length; i++) {
      const four = played.slice(i - 3, i + 1);
      // One low note for each chord is no figure. Rows of chords are looked at below.
      if (four.every((n, j) => j === 0 || n.time - (four[j - 1]?.time ?? 0) > 2.9)) continue;
      const figure = four.map(
        (n, j) => `${n.midi}+${Math.round((n.time - (four[j - 1]?.time ?? n.time)) * 5)}`,
      );
      const key = `${hand} ${figure.join()}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  return Math.max(...counts.values());
}
export const MOST_RETURNS = 10;
