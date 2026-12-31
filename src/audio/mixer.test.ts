import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { FOCUS_PRESETS, layerGains, mixOf, REST_PRESETS, type Mix, type Mood } from './mix';
import { createMixer, MUSIC } from './mixer';
import { BRUSHES, DRUMS, TAKES } from './music/drums';
import { MOST_SWAY, swayAt, swayShape } from './music/sway';
import { INSTRUMENT_RATE, INSTRUMENTS } from './music/instruments';
import { PIECE, rateOf } from './nature';
import { NOISE_PIECE } from './noise';
import type { SynthRequest, SynthResult } from './synth';

/** A stand-in for Web Audio that only keeps track of which nodes are still in use. */
const live = new Set<FakeNode>();
const sources = new Set<FakeSource>();
/** How often each kind of sound was started, by the length of its buffer. */
const started = new Map<number, number>();
const startsOf = (seconds: number) => started.get(seconds) ?? 0;

const param = () => ({
  value: 0,
  setValueAtTime: () => undefined,
  linearRampToValueAtTime: () => undefined,
  setTargetAtTime: () => undefined,
  cancelScheduledValues: () => undefined,
});

class FakeNode {
  gain = param();
  delayTime = param();
  constructor() {
    live.add(this);
  }
  connect<T>(next: T): T {
    return next;
  }
  disconnect() {
    live.delete(this);
    sources.delete(this as unknown as FakeSource);
  }
}

class FakeSource extends FakeNode {
  onended: (() => void) | null = null;
  stopAt = Infinity;
  constructor(
    _context: unknown,
    readonly options?: { buffer?: { duration: number } },
  ) {
    super();
  }
  start() {
    const seconds = this.options?.buffer?.duration ?? 0;
    started.set(seconds, startsOf(seconds) + 1);
    sources.add(this);
  }
  stop(at: number) {
    this.stopAt = at;
  }
}

const context = {
  currentTime: 0,
  sampleRate: 48_000,
  createPeriodicWave: () => ({}),
  createBuffer: (_: number, length: number, rate: number) => ({
    duration: length / rate,
    copyToChannel: () => undefined,
    getChannelData: () => new Float32Array(8),
  }),
};

const make = <T extends SynthResult>(request: SynthRequest): Promise<T> => {
  // Only the lengths matter here, and they tell the sounds apart.
  const silent = (seconds: number, rate: number) => {
    const samples = { length: seconds * rate } as Float32Array<ArrayBuffer>;
    return { left: samples, right: samples };
  };
  const answer = (): unknown => {
    if (request.make === 'noise')
      return [silent(NOISE_PIECE.hop + NOISE_PIECE.overlap, request.sampleRate)];
    if (request.make === 'nature') return [silent(PIECE.hop + PIECE.overlap, rateOf(request.kind))];
    if (request.make === 'room') return silent(2.6, request.sampleRate);
    if (request.make === 'drums')
      return Object.fromEntries(
        (request.kit === 'brushes' ? BRUSHES : DRUMS).map((d) => [
          d,
          Array(TAKES).fill(new Float32Array(8)),
        ]),
      );
    if (request.make === 'recorded' || request.make === 'cafeKit')
      throw new Error('No music here plays recorded notes.');
    const { low, high, every, touches, seconds } = INSTRUMENTS[request.instrument];
    const note = silent(seconds, INSTRUMENT_RATE).left;
    return Array.from({ length: touches }, () => Array((high - low) / every + 1).fill(note));
  };
  return Promise.resolve(answer() as T);
};

beforeAll(() => {
  for (const name of [
    'Gain',
    'ChannelMerger',
    'BiquadFilter',
    'Convolver',
    'StereoPanner',
    'Delay',
  ])
    vi.stubGlobal(`${name}Node`, FakeNode);
  vi.stubGlobal('AudioBufferSourceNode', FakeSource);
  vi.stubGlobal('OscillatorNode', FakeSource);
});
afterAll(() => vi.unstubAllGlobals());

function advance(seconds: number) {
  context.currentTime += seconds;
  for (const source of sources) {
    if (source.stopAt > context.currentTime) continue;
    sources.delete(source);
    source.onended?.();
  }
}

describe('a long day', () => {
  it('keeps the number of audio nodes bounded over four hours', async () => {
    const audio = context as unknown as BaseAudioContext;
    const mixer = createMixer(audio, new FakeNode() as unknown as AudioNode, { seed: 1, make });
    // Everything at once, which only a mix of one's own can ask for.
    const busy: Mix = {
      ...mixOf({
        noise: 0.5,
        rain: 0.5,
        fire: 0.5,
        stream: 0.5,
        birds: 0.5,
        music: 1,
        beats: 1,
        jazz: 1,
      }),
      pulse: true,
    };
    const rounds: [Mood, Mix, number][] = [
      ['focus', busy, 25],
      ['rest', REST_PRESETS.firesideMusic, 5],
      ['focus', FOCUS_PRESETS.lateNight, 25],
      ['rest', REST_PRESETS.lateNight, 5],
    ];
    const bassNotes: number[] = [];
    const most: number[] = [];
    for (let hour = 0; hour < 4; hour++) {
      let peak = 0;
      for (const [mood, mix, minutes] of rounds) {
        await mixer.set(layerGains(mix, mood), mix.pulse, 10);
        for (let beat = 0; beat < minutes * 60 * 4; beat++) {
          advance(0.25);
          mixer.tick();
          // Answers from the worker arrive between two beats.
          await Promise.resolve();
          peak = Math.max(peak, live.size);
        }
        bassNotes.push(startsOf(INSTRUMENTS.bass.seconds));
      }
      most.push(peak);
    }
    expect(context.currentTime).toBe(4 * HOUR);
    // The beats were really played, in both kinds of Late night and never without them.
    bassNotes.forEach((sofar, i) => {
      const played = sofar - (bassNotes[i - 1] ?? 0);
      // A few still fall into the ten seconds in which the beats fade out.
      if (i % 4 === 1) expect(played).toBeLessThan(20);
      else expect(played).toBeGreaterThan(i % 4 === 3 ? 100 : 500);
    });
    expect(startsOf(INSTRUMENTS.piano.seconds)).toBeGreaterThan(2000);
    expect(startsOf(PIECE.hop + PIECE.overlap)).toBeGreaterThan(500);
    // Music, beats and jazz all at once, which no preset does.
    expect(Math.max(...most)).toBeLessThan(300);
    expect(most[3]).toBeLessThanOrEqual((most[0] ?? 0) * 1.3);

    await mixer.set(layerGains(null, 'focus'), false, 1);
    for (let beat = 0; beat < 100; beat++) {
      advance(0.25);
      mixer.tick();
    }
    // Only the output that was handed in is left.
    expect(live.size).toBe(1);
    expect(mixer.active()).toBe(0);
  }, 30_000);
});

describe('songs on recorded instruments', () => {
  it.each(['steadyCalm', 'lofiCafe', 'magicLibrary'] as const)(
    'keep the number of audio nodes low for two hours of %s',
    async (preset) => {
      const audio = context as unknown as BaseAudioContext;
      const load = vi.fn(() => Promise.reject(new Error('no files here')));
      const output = new FakeNode() as unknown as AudioNode;
      const mixer = createMixer(audio, output, { seed: 1, make, load });
      const before = live.size;
      await mixer.set(layerGains(FOCUS_PRESETS[preset], 'focus'), false, 10);
      expect(load).toHaveBeenCalled();
      let peak = 0;
      for (let beat = 0; beat < 2 * HOUR * 4; beat++) {
        advance(0.25);
        mixer.tick();
        await Promise.resolve();
        peak = Math.max(peak, live.size - before);
      }
      // Without the files the calculated instruments play the same notes.
      expect(peak).toBeGreaterThan(20);
      expect(peak).toBeLessThan(150);
    },
    30_000,
  );
});

describe('the sway of a worn tape', () => {
  it.each([1, 3.5, MOST_SWAY])('of %f cents never moves the pitch further', (cents) => {
    const shape = swayShape(cents);
    const step = 0.001;
    let most = 0;
    for (let time = 0; time < 120; time += step) {
      const speed = (swayAt(shape, time + step) - swayAt(shape, time)) / step;
      most = Math.max(most, Math.abs(1200 * Math.log2(1 - speed)));
      expect(swayAt(shape, time)).toBeGreaterThan(0);
    }
    expect(most).toBeLessThan(cents + 0.02);
    expect(most).toBeGreaterThan(cents * 0.9);
    // It begins in the middle, where the delay stands before the waves turn.
    expect(swayAt(shape, 0)).toBe(shape.middle);
  });

  it('is refused when it would be heard as out of tune', () => {
    for (const cents of [0, -1, MOST_SWAY + 1, NaN]) expect(() => swayShape(cents)).toThrow();
  });

  it('costs five nodes, which are gone with the music, and only the café has it', async () => {
    expect(Object.values(MUSIC).filter((music) => music.sway)).toEqual([MUSIC.lofiCafe]);
    // The music of the test before still plays.
    live.clear();
    sources.clear();
    const audio = context as unknown as BaseAudioContext;
    const load = () => Promise.reject(new Error('no files here'));
    const waves = () =>
      [...sources].filter((s) => s.constructor === FakeSource && !s.options?.buffer);
    const play = async () => {
      const mixer = createMixer(audio, new FakeNode() as unknown as AudioNode, { seed: 1, make, load }); // prettier-ignore
      const before = live.size;
      const wavesBefore = waves().length;
      await mixer.set(layerGains(FOCUS_PRESETS.steadyCalm, 'focus'), false, 1);
      const used = live.size - before;
      const turning = waves().length - wavesBefore;
      await mixer.set(layerGains(null, 'focus'), false, 1);
      // It still sways while the music fades out.
      advance(0.9);
      mixer.tick();
      expect(waves().length - wavesBefore).toBe(turning);
      for (let beat = 0; beat < 100; beat++) {
        advance(0.25);
        mixer.tick();
      }
      expect(live.size).toBe(before);
      return { used, turning };
    };
    const { steadyCalm } = MUSIC;
    const start = context.currentTime;
    const plain = await play();
    try {
      MUSIC.steadyCalm = { ...steadyCalm, sway: 5 };
      context.currentTime = start;
      const swaying = await play();
      expect(swaying.turning).toBe(plain.turning + 2);
      expect(swaying.used).toBe(plain.used + 5);
    } finally {
      MUSIC.steadyCalm = steadyCalm;
    }
  });
});

const HOUR = 3600;
