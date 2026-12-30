/**
 * Plays notes into arrays with the same banks and the same mixing as the app, for scripts that make
 * files to listen to or measure a piece. Nothing is played aloud.
 *
 *   const studio = await openStudio();
 *   const ears = studio.render(steadyComposer(1)(0, 150), { seconds: 150 });
 *   await writeFile(file, studio.wav(ears));
 */
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadApp } from './app.mjs';
import { inRoom, resampled, wavOf } from './tones.mjs';

const folder = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'src', 'audio', 'sounds');
const RATE = 48_000;
/** The same room as in src/audio/music/samples.ts. */
const ROOM_SEED = 4;

/** More files of src/ can be named, to get at a composer: openStudio('audio/music/steady'). */
export async function openStudio(...paths) {
  const app = await loadApp('audio/music/instruments', 'audio/music/recorded', 'audio/music/strike', 'audio/loudness', 'audio/filters', 'core/random', ...paths); // prettier-ignore
  const { applyBiquad, choose, instrumentBank, INSTRUMENT_RATE, isRecorded, lowpass, mixStrike, readRecorded, reverbImpulse, RECORDED_RANGE } = app; // prettier-ignore
  const recorded = {};
  for (const name of Object.keys(RECORDED_RANGE)) {
    const file = await readFile(join(folder, `${name}.bin`));
    const { rate, sounds, pitches } = readRecorded(Uint8Array.from(file).buffer);
    recorded[name] = { plays: name, rate, touches: sounds, pitches };
  }
  const calculated = {};
  /** The sounds of an instrument. Calculated ones are made when they are first asked for. */
  const bankOf = (name) =>
    isRecorded(name)
      ? recorded[name]
      : (calculated[name] ??= { plays: name, rate: INSTRUMENT_RATE, touches: instrumentBank(name, INSTRUMENT_RATE) }); // prettier-ignore

  /** A loop, for as long as the note lasts. */
  function heldLoop(note) {
    const bank = bankOf(note.instrument);
    const { sound, rate } = choose(note, bank);
    const step = (rate * bank.rate) / RATE;
    const from = (note.time * rate * bank.rate) % sound.length;
    const length = Math.round(note.duration * RATE);
    const angle = ((note.pan + 1) * Math.PI) / 4;
    const [left, right] = [new Float32Array(length), new Float32Array(length)];
    for (let i = 0; i < length; i++) {
      const at = from + i * step;
      const n = Math.floor(at);
      const here = sound[n % sound.length];
      const level = note.velocity * Math.min(1, i / Math.max(1, note.attack * RATE), (length - i) / Math.max(1, note.release * RATE)); // prettier-ignore
      const v = level * (here + (sound[(n + 1) % sound.length] - here) * (at - n));
      left[i] = v * Math.cos(angle);
      right[i] = v * Math.sin(angle);
    }
    return { left, right };
  }

  /**
   * The notes as two ears at 48 kHz. `trim`, `ceiling` and `room` mean the same as in MUSIC of
   * src/audio/mixer.ts. Without a ceiling and a room only the notes themselves are heard.
   */
  function render(notes, { seconds, trim = 1, ceiling, room = 0 }) {
    const ears = [0, 1].map(() => new Float32Array(Math.ceil(seconds * RATE)));
    const add = ({ left, right }, time) => {
      const start = Math.round(time * RATE);
      [left, right].forEach((side, e) => {
        for (let i = 0; i < side.length && start + i < ears[e].length; i++) ears[e][start + i] += trim * side[i]; // prettier-ignore
      });
    };
    for (const note of notes) {
      if (choose(note, bankOf(note.instrument))?.held) add(heldLoop(note), note.time);
      else {
        const { left, right, begin, rate } = mixStrike([note], bankOf, (samples) => samples);
        const step = rate / RATE;
        const length = Math.floor(left.length / step);
        add({ left: resampled(left, step, length), right: resampled(right, step, length) }, begin);
      }
    }
    // A Q of -3 dB in Web Audio is the same as 0.708 here.
    const soft = ceiling ? ears.map((ear) => { const f = lowpass(ceiling, RATE, 10 ** (-3 / 20)); return applyBiquad(applyBiquad(ear, f), f); }) : ears; // prettier-ignore
    if (!room) return soft;
    // A convolver with two channels plays the left ear in the left room and the right in the right.
    const { left, right } = reverbImpulse(RATE, ROOM_SEED);
    const none = new Float32Array(left.length);
    const echo = [inRoom(soft[0], { left, right: none })[0], inRoom(soft[1], { left: none, right })[1]]; // prettier-ignore
    return soft.map((ear, e) => ear.map((v, i) => v + room * echo[e][i]));
  }

  return {
    /** All that the app files export: composers, loudness, filters, seededRandom. */
    app,
    rate: RATE,
    bankOf,
    render,
    loudness: (ears) => app.loudness(ears, RATE),
    /** The bytes of a WAV file. */
    wav: (ears) => wavOf(ears, RATE, app.seededRandom(1)),
  };
}
