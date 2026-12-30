/**
 * Plays notes into arrays with the same banks and the same mixing as the app, for scripts that make
 * files to listen to or measure a piece. Nothing is played aloud.
 *
 *   const studio = await openStudio();
 *   const ears = studio.render(steadyComposer(1)(0, 150), { seconds: 150 });
 *   await writeFile(file, studio.wav(ears));
 *
 * Music with drums gives its bars and the name of its kit ('sticks', 'brushes' or 'cafe'), and
 * `sway` lets the pitch waver by so many cents, at most 6. Both mean the same as in the app:
 *
 *   const { notes, bars } = score(seed);
 *   studio.render(notes(0, 150), { seconds: 150, bars: bars(0, 150), drums: 'cafe', sway: 5, ceiling: 4500, room: 0.22 });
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
  const app = await loadApp('audio/music/instruments', 'audio/music/recorded', 'audio/music/felt', 'audio/music/strike', 'audio/music/drums', 'audio/music/sway', 'audio/loudness', 'audio/filters', 'core/random', ...paths); // prettier-ignore
  const { applyBiquad, choose, instrumentBank, INSTRUMENT_RATE, isRecorded, lowpass, mixStrike, readRecorded, reverbImpulse, RECORDED_RANGE } = app; // prettier-ignore
  const soundFile = async (name) => Uint8Array.from(await readFile(join(folder, `${name}.bin`))).buffer; // prettier-ignore
  const recorded = {};
  for (const name of Object.keys(RECORDED_RANGE)) {
    // The felt piano is made from the file of the grand, as in src/audio/music/sounds.ts.
    const bank = readRecorded(await soundFile(name === 'felt' ? 'grand' : name));
    const { rate, sounds, pitches } = name === 'felt' ? app.felted(bank) : bank;
    recorded[name] = { plays: name, rate, touches: sounds, pitches };
  }
  const calculated = {};
  /** The sounds of an instrument. Calculated ones are made when they are first asked for. */
  const bankOf = (name) =>
    isRecorded(name)
      ? recorded[name]
      : (calculated[name] ??= { plays: name, rate: INSTRUMENT_RATE, touches: instrumentBank(name, INSTRUMENT_RATE) }); // prettier-ignore

  const cafe = app.cafeKit(readRecorded(await soundFile('cafeKit')));
  const kits = {};
  /** The strokes of a kit and their rate, like drumLoader in src/audio/music/sounds.ts. */
  const kitOf = (name) => {
    if (name === 'cafe') return cafe;
    const make = { sticks: app.drumKit, brushes: app.brushKit }[name];
    if (!make) throw new Error(`No such drums: ${name}`);
    return (kits[name] ??= { rate: INSTRUMENT_RATE, kit: make(INSTRUMENT_RATE) });
  };

  /** A sound at the rate of its own, brought to 48 kHz. */
  function atFullRate({ left, right }, rate) {
    const step = rate / RATE;
    const length = Math.floor(left.length / step);
    return { left: resampled(left, step, length), right: resampled(right, step, length) };
  }

  /** What the delay in src/audio/music/sway.ts does. It reads between two samples in a straight line. */
  function swayed(ears, cents) {
    const shape = app.swayShape(cents);
    const outs = ears.map((ear) => new Float32Array(ear.length));
    for (let i = 0; i < outs[0].length; i++) {
      const at = i - app.swayAt(shape, i / RATE) * RATE;
      const n = Math.floor(at);
      if (n < 0) continue;
      ears.forEach((ear, e) => (outs[e][i] = ear[n] + (ear[n + 1] - ear[n]) * (at - n)));
    }
    return outs;
  }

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
   * src/audio/mixer.ts, and so do `sway` and `drums`, the kit that plays the `bars`. Without a
   * ceiling and a room only the notes themselves are heard.
   */
  function render(notes, { seconds, trim = 1, ceiling, room = 0, bars = [], drums, sway }) {
    if (bars.length && !drums) throw new Error('Bars of drums need the name of a kit.');
    const dry = [0, 1].map(() => new Float32Array(Math.ceil(seconds * RATE)));
    const add = ({ left, right }, time) => {
      const start = Math.round(time * RATE);
      [left, right].forEach((side, e) => {
        for (let i = 0; i < side.length && start + i < dry[e].length; i++) dry[e][start + i] += trim * side[i]; // prettier-ignore
      });
    };
    for (const note of notes) {
      if (choose(note, bankOf(note.instrument))?.held) add(heldLoop(note), note.time);
      else {
        const { left, right, begin, rate } = mixStrike([note], bankOf, (samples) => samples);
        add(atFullRate({ left, right }, rate), begin);
      }
    }
    for (const bar of bars) {
      const { kit, rate } = kitOf(drums);
      add(atFullRate(app.drumBar(kit, bar, rate), rate), bar.time);
    }
    const ears = sway ? swayed(dry, sway) : dry;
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
    kitOf,
    render,
    loudness: (ears) => app.loudness(ears, RATE),
    /** The bytes of a WAV file. */
    wav: (ears) => wavOf(ears, RATE, app.seededRandom(1)),
  };
}
