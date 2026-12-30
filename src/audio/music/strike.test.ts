import { describe, expect, it } from 'vitest';
import type { Samples } from './grain';
import { INSTRUMENT_RATE, instrumentBank } from './instruments';
import type { Instrument, Note } from './note';
import { choose, easedIn, mixStrike, type Sounds } from './strike';

const RATE = 32_000;
const sine = (hertz: number, seconds: number, rate: number): Samples =>
  Float32Array.from({ length: seconds * rate }, (_, i) =>
    Math.sin((2 * Math.PI * hertz * i) / rate),
  );
const note = (more: Partial<Note>): Note => ({
  time: 0,
  midi: 69,
  instrument: 'grand',
  velocity: 1,
  touch: 0.5,
  attack: 0,
  duration: 1,
  release: 0.1,
  pan: -1,
  ...more,
});
/** One recorded tone of 440 Hz. */
const grand: Sounds<Samples> = {
  plays: 'grand',
  rate: RATE,
  touches: [[sine(440, 3, RATE)]],
  pitches: [[69]],
};
const piano: Sounds<Samples> = {
  plays: 'piano',
  rate: INSTRUMENT_RATE,
  touches: instrumentBank('piano', INSTRUMENT_RATE),
};
const bankOf = (name: Instrument) => ({ grand, piano })[name as 'grand' | 'piano'];
const same = (samples: Samples) => samples;

/** Hertz, counted by the times it rises through zero in the middle of the sound. */
function hertzOf(samples: Float32Array, rate: number) {
  const rises: number[] = [];
  for (let i = Math.round(0.1 * rate); i < 0.9 * rate; i++) {
    const [a, b] = [samples[i - 1] ?? 0, samples[i] ?? 0];
    if (a < 0 && b >= 0) rises.push(i - 1 + a / (a - b));
  }
  const [first, last] = [rises[0] ?? 0, rises.at(-1) ?? 0];
  return ((rises.length - 1) * rate) / (last - first);
}

describe('a chord mixed into one sound', () => {
  it.each([69, 72, 66.5, 70.13])('plays a recorded note at the pitch %f', (midi) => {
    const { left, rate } = mixStrike([note({ midi })], bankOf, same);
    expect(rate).toBe(RATE);
    expect(hertzOf(left, rate)).toBeCloseTo(440 * 2 ** ((midi - 69) / 12), 1);
    // The same sine, calculated: what is left is the error of the moving.
    const step = (2 * Math.PI * 440 * 2 ** ((midi - 69) / 12)) / rate;
    const off = left.slice(100, 20_000).map((v, i) => v - Math.sin(step * (i + 100)));
    expect(Math.max(...off.map(Math.abs))).toBeLessThan(0.002);
  });

  it('keeps the pitch and the time of a calculated note beside a recorded one', () => {
    const calculated = note({ instrument: 'piano', midi: 58, attack: 0.01 });
    const alone = mixStrike([calculated], bankOf, same);
    expect(alone.rate).toBe(INSTRUMENT_RATE);
    const silent = note({ time: 0.5, velocity: 0 });
    const both = mixStrike([calculated, silent], bankOf, same);
    expect(both.rate).toBe(RATE);
    expect(both.left.length / RATE).toBeCloseTo(1.5, 3);
    expect(hertzOf(both.left, RATE)).toBeCloseTo(hertzOf(alone.left, INSTRUMENT_RATE), 0);
  });

  it('starts each note at its own moment and holds no wrong number', () => {
    const chord = [note({ time: 7.25, midi: 72 }), note({ time: 7 })];
    const { left, right, begin, rate } = mixStrike(chord, bankOf, same);
    expect(begin).toBe(7);
    expect(left.length / rate).toBeCloseTo(1.25, 3);
    expect([...left, ...right].every(Number.isFinite)).toBe(true);
  });
});

describe('a calculated instrument in the place of a recorded one', () => {
  it('picks its own sounds', () => {
    const asked = note({ midi: 60, touch: 0.9 });
    expect(choose(asked, piano)?.sound).toBe(
      choose({ ...asked, instrument: 'piano' }, piano)?.sound,
    );
  });

  it('brings in a loop softly, because it has no beginning of its own', () => {
    const strings: Sounds<Samples> = { ...piano, plays: 'strings' };
    const bowed = note({ instrument: 'cellos', duration: 4, release: 0.05 });
    expect(easedIn(bowed, strings)).toMatchObject({ attack: 0.3, release: 0.3 });
    expect(easedIn(note({}), grand)).toEqual(note({}));
  });
});
