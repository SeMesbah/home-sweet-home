import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyBiquad, highpass } from '../filters';
import { headShelf, loudness, rumbleCut } from '../loudness';
import { TARGET_LUFS } from '../noise';
import { CAFE, CAFE_STAND_IN, cafeKit, drumKit } from './drums';
import type { Samples } from './grain';
import { INSTRUMENT_RATE, INSTRUMENTS, soundFor } from './instruments';
import type { Recorded } from './note';
import {
  packRecorded,
  readRecorded,
  RECORDED_RANGE,
  type RecordedBank,
  type RecordedNote,
} from './recorded';
import { prepareMusic } from './samples';
import { fileFor, type SoundFile } from './sounds';

const RATE = 32_000;

const tone = (seconds: number, hertz: number, decay = Infinity): Samples =>
  Float32Array.from(
    { length: seconds * RATE },
    (_, i) => 0.3 * Math.exp(-i / RATE / decay) * Math.sin((2 * Math.PI * hertz * i) / RATE),
  );
const power = (samples: Float32Array) => samples.reduce((sum, v) => sum + v * v, 0);
const errorDb = (before: Float32Array, after: Float32Array) =>
  10 * Math.log10(power(before.map((v, i) => v - (after[i] ?? 0))) / power(before));

const NOTES: RecordedNote[] = [
  { midi: 69.25, touch: 0, samples: tone(1, 440) },
  { midi: 48, touch: 0, samples: tone(2.5, 220, 0.4) },
  // An odd number of samples leaves half a byte over.
  { midi: 60.5, touch: 1, samples: tone(1, 330).subarray(0, 9999) as Samples },
];
const packed = () => packRecorded(NOTES, RATE);

describe('a file of recorded notes', () => {
  it('gives back a steady and a dying tone, with an error 30 dB below them', () => {
    const { rate, sounds, pitches } = readRecorded(packed().buffer);
    expect(rate).toBe(RATE);
    expect(pitches).toEqual([[48, 69.25], [60.5]]);
    const [dying, steady] = sounds[0] ?? [];
    expect(dying).toHaveLength(2.5 * RATE);
    expect(sounds[1]?.[0]).toHaveLength(9999);
    expect(errorDb(NOTES[0]?.samples as Samples, steady as Samples)).toBeLessThan(-30);
    expect(errorDb(NOTES[1]?.samples as Samples, dying as Samples)).toBeLessThan(-30);
    expect(errorDb(NOTES[2]?.samples as Samples, sounds[1]?.[0] as Samples)).toBeLessThan(-30);
  });

  const broken: [string, (view: DataView) => void][] = [
    ['another beginning', (v) => v.setUint8(0, 0)],
    ['an unknown version', (v) => v.setUint16(4, 2, true)],
    ['no notes at all', (v) => v.setUint16(6, 0, true)],
    ['more notes than there are', (v) => v.setUint16(6, 65_535, true)],
    ['a senseless sample rate', (v) => v.setUint32(8, 0, true)],
    ['a pitch that is not a number', (v) => v.setFloat32(12, NaN, true)],
    ['an endless loudness', (v) => v.setFloat32(16, Infinity, true)],
    ['a note without length', (v) => v.setUint32(20, 0, true)],
    ['a note that is too long', (v) => v.setUint32(20, 0xffffffff, true)],
    ['a note one byte longer', (v) => v.setUint32(20, v.getUint32(20, true) + 2, true)],
    ['a step outside the table', (v) => v.setUint8(26, 89)],
    ['a touch that is left out', (v) => v.setUint8(12 + 2 * 16 + 15, 2)],
    ['pitches that fall', (v) => v.setFloat32(12, 100, true)],
  ];
  it.each(broken)('is refused with %s', (_, damage) => {
    const file = packed();
    damage(new DataView(file.buffer));
    expect(() => readRecorded(file.buffer)).toThrow('Not a file of recorded notes');
  });

  it('is refused when it is cut off, too long or something else', () => {
    const file = packed();
    for (const length of [0, 3, 11, 12, 40, file.length - 1])
      expect(() => readRecorded(file.slice(0, length).buffer)).toThrow('Not a file');
    const longer = new Uint8Array(file.length + 1);
    longer.set(file);
    expect(() => readRecorded(longer.buffer)).toThrow('Not a file');
    const page = new TextEncoder().encode('<!doctype html><title>Not found</title>');
    expect(() => readRecorded(page.slice().buffer)).toThrow('Not a file');
  });
});

const names = Object.keys(RECORDED_RANGE) as Recorded[];
const fileOf = (name: SoundFile) =>
  Uint8Array.from(readFileSync(new URL(`../sounds/${name}.bin`, import.meta.url)));
/** As the app prepares it. */
const bankOf = (name: Recorded) =>
  prepareMusic({ make: 'recorded', file: fileOf(fileFor(name)).buffer, felt: name === 'felt' }) as RecordedBank; // prettier-ignore

describe('the recorded instruments', () => {
  const together = (files: SoundFile[]) => files.reduce((sum, f) => sum + fileOf(f).length, 0);
  it('fit into 4 MB together', () => {
    expect(together(['grand', 'harp', 'contrabass', 'cellos', 'flute'])).toBeLessThan(4_000_000);
  });
  it('and those of the café with its drums into 0.5 MB', () => {
    expect(together(['vibraphone', 'cafeKit'])).toBeLessThan(500_000);
  });
  it('and the chimes and violins of the library into 0.9 MB', () => {
    expect(together(['chimes', 'violins'])).toBeLessThan(900_000);
  });

  describe.each(names)('%s', (name) => {
    const { sounds, pitches, rate } = bankOf(name);
    const { low, high } = RECORDED_RANGE[name];
    const { touches, seconds } = INSTRUMENTS[name];

    it('holds what the app says about it', () => {
      expect(sounds).toHaveLength(touches);
      const longest = Math.max(...sounds.flat().map((s) => s.length / rate));
      expect(Math.abs(longest - seconds)).toBeLessThan(0.05);
    });

    it('plays its whole range without moving a note by more than 3.5 half tones', () => {
      for (const touch of [0, 0.4, 1])
        for (let midi = low; midi <= high; midi++) {
          const found = soundFor({ instrument: name, midi, touch }, pitches);
          expect(Math.abs(12 * Math.log2(found.rate))).toBeLessThanOrEqual(3.5);
          expect(sounds[found.touch]?.[found.index]).toBeDefined();
          // The sound really runs at the pitch that was asked for.
          const own = pitches[found.touch]?.[found.index] as number;
          expect(own + 12 * Math.log2(found.rate)).toBeCloseTo(midi, 6);
        }
    });

    it('is equally loud on every note, and starts and ends in silence', () => {
      for (const samples of sounds.flat()) {
        const start = samples.subarray(0, 1.5 * rate);
        expect(Math.abs(loudness([start], rate) - TARGET_LUFS - 3)).toBeLessThan(0.5);
        const peak = samples.reduce((most, v) => Math.max(most, Math.abs(v)), 0);
        expect(peak).toBeLessThan(1.1);
        expect(Math.abs(samples[0] as number)).toBeLessThan(peak / 100);
        expect(Math.abs(samples.at(-1) as number)).toBeLessThan(peak / 100);
      }
    });
  });

  it('the felt piano is much duller than the grand it is made from', () => {
    const [grand, felt] = [bankOf('grand'), bankOf('felt')];
    expect(felt.pitches).toEqual(grand.pitches);
    // Up to C5, where the tone itself lies far below what is measured.
    const above = ({ sounds, pitches, rate }: RecordedBank) => {
      const high = highpass(2500, rate);
      const low = sounds.flatMap((row, t) =>
        row.filter((_, i) => (pitches[t]?.[i] as number) < 73),
      );
      return low.map((s) => power(applyBiquad(applyBiquad(s, high), high)) / power(s));
    };
    const bright = above(grand);
    above(felt).forEach((share, i) => expect(share).toBeLessThan((bright[i] as number) / 3));
  });

  it.each(['cellos', 'flute'] as const)('%s can be held for five seconds', (name) => {
    const { sounds, pitches, rate } = readRecorded(fileOf(name).buffer);
    const { low, high } = RECORDED_RANGE[name];
    for (let midi = low; midi <= high; midi++) {
      const { index, rate: speed } = soundFor({ instrument: name, midi, touch: 0.5 }, pitches);
      const samples = sounds[0]?.[index] as Samples;
      expect(samples.length / rate / speed).toBeGreaterThan(5);
      // No second of it falls or swells by more than a player's breath.
      const seconds = [1, 2, 3, 4].map((t) => 10 * Math.log10(power(samples.subarray(t * rate, (t + 1) * rate)))); // prettier-ignore
      expect(Math.max(...seconds) - Math.min(...seconds)).toBeLessThan(5);
    }
  });
});

describe('the recorded drums', () => {
  const { rate, kit } = cafeKit(readRecorded(fileOf('cafeKit').buffer));
  /** Without the gates of the usual measure, which let some short strokes through and stop others. */
  const loudnessOf = (samples: Samples, at: number) => {
    const heard = applyBiquad(applyBiquad(samples, headShelf(at)), rumbleCut(at));
    return 10 * Math.log10(power(heard) / at);
  };
  const takesOf = (stroke: (typeof CAFE)[number]) => kit[stroke] ?? [];

  it.each(CAFE)('hold several takes of %s, all as loud and none like another', (stroke) => {
    const takes = takesOf(stroke);
    // There are only two recordings of the rim.
    expect(takes.length).toBeGreaterThanOrEqual(stroke === 'rim' ? 2 : 4);
    const louds = takes.map((take) => loudnessOf(take, rate));
    expect(Math.max(...louds) - Math.min(...louds)).toBeLessThan(0.5);
    for (const take of takes) {
      const peak = take.reduce((most, v) => Math.max(most, Math.abs(v)), 0);
      expect(peak).toBeLessThan(1.25);
      expect(Math.abs(take[0] as number)).toBeLessThan(peak / 100);
      expect(Math.abs(take.at(-1) as number)).toBeLessThan(peak / 100);
      expect(take.length / rate).toBeLessThan(0.7);
      const others = takes.filter((other) => other !== take);
      for (const other of others) expect(errorDb(take, other)).toBeGreaterThan(-20);
    }
  });

  it('are about as loud as the calculated strokes that stand in for them', () => {
    const sticks = drumKit(INSTRUMENT_RATE);
    const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;
    for (const stroke of CAFE) {
      const recorded = mean(takesOf(stroke).map((take) => loudnessOf(take, rate)));
      const calculated = mean((sticks[CAFE_STAND_IN[stroke]] ?? []).map((take) => loudnessOf(take, INSTRUMENT_RATE))); // prettier-ignore
      expect(calculated - recorded).toBeGreaterThan(-0.5);
      expect(calculated - recorded).toBeLessThan(4.5);
    }
  });
});
