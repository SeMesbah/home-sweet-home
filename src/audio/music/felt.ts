/** The recorded piano with felt between hammers and strings: for the lo-fi café. */
import { applyBiquad, lowpass } from '../filters';
import { loudness } from '../loudness';
import type { RecordedBank } from './recorded';

/** What lies above this many Hz is mostly taken away. */
const DULL = 1700;
/** The start of a note decides how loud it is. */
const HEARD_SECONDS = 1.5;

/** The same notes, duller but as loud as before. */
export function felted({ rate, sounds, pitches }: RecordedBank): RecordedBank {
  const filter = lowpass(DULL, rate);
  const loudnessOf = (note: Float32Array) =>
    loudness([note.subarray(0, HEARD_SECONDS * rate)], rate);
  const muffled = sounds.map((touch) =>
    touch.map((note) => {
      const dull = applyBiquad(applyBiquad(note, filter), filter);
      const gain = 10 ** ((loudnessOf(note) - loudnessOf(dull)) / 20);
      return dull.map((v) => v * gain);
    }),
  );
  return { rate, sounds: muffled, pitches };
}
