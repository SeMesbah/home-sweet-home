import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { FOCUS_PRESETS, layerGains, mixOf, REST_PRESETS, type Mix, type Mood } from './mix';
import { createMixer } from './mixer';
import { bankKeys, INSTRUMENT_RATE } from './music/instruments';
import type { SynthRequest, SynthResult } from './synth';

/** A stand-in for Web Audio that only keeps track of which nodes are still in use. */
const live = new Set<FakeNode>();
const sources = new Set<FakeSource>();
let started = 0;

const param = () => ({
  value: 0,
  setValueAtTime: () => undefined,
  linearRampToValueAtTime: () => undefined,
  setTargetAtTime: () => undefined,
  cancelScheduledValues: () => undefined,
});

class FakeNode {
  gain = param();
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
  start() {
    started++;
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
  }),
};

const make = async <T extends SynthResult>(request: SynthRequest): Promise<T> => {
  const tiny = { left: new Float32Array(8), right: new Float32Array(8) };
  if (request.make !== 'music') return [tiny, tiny] as SynthResult as T;
  const note = new Float32Array(INSTRUMENT_RATE * 4);
  const bank = Object.fromEntries(bankKeys().map((key) => [key, note]));
  return { bank, impulse: tiny } as SynthResult as T;
};

beforeAll(() => {
  for (const name of ['Gain', 'ChannelMerger', 'BiquadFilter', 'Convolver', 'StereoPanner'])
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
    const busy: Mix = {
      ...mixOf({ noise: 0.5, rain: 0.5, fire: 0.5, music: 1 }),
      pulse: true,
    };
    const rounds: [Mood, Mix, number][] = [
      ['focus', busy, 25],
      ['rest', REST_PRESETS.firesideMusic, 5],
      ['focus', FOCUS_PRESETS.rainyLibrary, 25],
      ['rest', REST_PRESETS.birdsStream, 5],
    ];
    const most: number[] = [];
    for (let hour = 0; hour < 4; hour++) {
      let peak = 0;
      for (const [mood, mix, minutes] of rounds) {
        await mixer.set(layerGains(mix, mood), mix.pulse, 10);
        for (let beat = 0; beat < minutes * 60 * 4; beat++) {
          advance(0.25);
          mixer.tick();
          peak = Math.max(peak, live.size);
        }
      }
      most.push(peak);
    }
    expect(context.currentTime).toBe(4 * HOUR);
    expect(started).toBeGreaterThan(5000);
    expect(Math.max(...most)).toBeLessThan(250);
    expect(most[3]).toBeLessThanOrEqual((most[0] ?? 0) * 1.3);

    await mixer.set(layerGains(null, 'focus'), false, 1);
    for (let beat = 0; beat < 100; beat++) {
      advance(0.25);
      mixer.tick();
    }
    // Only the output that was handed in is left.
    expect(live.size).toBe(1);
    expect(mixer.active()).toBe(0);
  });
});

const HOUR = 3600;
