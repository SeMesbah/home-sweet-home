import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEndless } from './endless';

const HOP = 35;
const OVERLAP = 4;

class FakeSource {
  static all: FakeSource[] = [];
  buffer: { piece: number };
  begin = 0;
  offset = 0;
  end = Infinity;
  connected = true;
  constructor(_: unknown, options: { buffer: { piece: number } }) {
    this.buffer = options.buffer;
    FakeSource.all.push(this);
  }
  connect<T>(next: T) {
    return next;
  }
  start(at: number, offset: number) {
    this.begin = at;
    this.offset = offset;
  }
  stop(at: number) {
    this.end = at;
  }
  disconnect() {
    this.connected = false;
  }
}

const param = () => ({
  value: 1,
  setValueAtTime: () => undefined,
  linearRampToValueAtTime: () => undefined,
  cancelScheduledValues: () => undefined,
});
class FakeGain {
  gain = param();
  connect<T>(next: T) {
    return next;
  }
  disconnect() {}
}

let context: { currentTime: number; length?: number; sampleRate: number };
let made: number[];
/** How a piece is made. Tests replace it to be late or to fail. */
let deliver: (piece: number) => Promise<void>;

beforeAll(() => {
  vi.stubGlobal('AudioBufferSourceNode', FakeSource);
  vi.stubGlobal('GainNode', FakeGain);
});
afterAll(() => vi.unstubAllGlobals());
beforeEach(() => {
  FakeSource.all = [];
  made = [];
  deliver = () => Promise.resolve();
  context = { currentTime: 5, sampleRate: 48_000 };
});

function open() {
  const audio = {
    ...context,
    get currentTime() {
      return context.currentTime;
    },
    createBuffer: () => {
      const buffer = { piece: made.at(-1) };
      return { ...buffer, copyToChannel: () => undefined };
    },
  };
  return createEndless(audio as unknown as BaseAudioContext, {
    hop: HOP,
    overlap: OVERLAP,
    rate: 24_000,
    async make(piece) {
      await deliver(piece);
      made.push(piece);
      return { left: new Float32Array(4), right: new Float32Array(4) };
    },
  });
}

async function settle() {
  for (let n = 0; n < 30; n++) await Promise.resolve();
}
const output = {} as AudioNode;
/** Lets time pass, with a beat every `beat` seconds. */
async function pass(voice: { tick: () => void }, seconds: number, beat = 1) {
  for (let t = 0; t < seconds; t += beat) {
    context.currentTime += beat;
    voice.tick();
    await settle();
  }
}
const pieces = () => FakeSource.all.map((s) => s.buffer.piece);

describe('endless sound', () => {
  it('plays piece after piece, each on time over the end of the one before', async () => {
    const voice = await open().play(output);
    voice.tick();
    await settle();
    await pass(voice, 1200);
    expect(pieces()).toEqual(FakeSource.all.map((_, n) => n));
    const [first, second] = FakeSource.all;
    expect(second?.begin).toBeCloseTo((first?.begin ?? 0) + HOP - OVERLAP, 6);
    for (let n = 2; n < FakeSource.all.length; n++)
      expect(FakeSource.all[n]?.begin).toBeCloseTo((FakeSource.all[n - 1]?.begin ?? 0) + HOP, 6);
  });

  it('keeps two pieces ahead, also with one beat a minute, and frees the old ones', async () => {
    const voice = await open().play(output);
    voice.tick();
    await settle();
    // What browsers do to timers of a page that has been hidden for long.
    for (let minute = 0; minute < 30; minute++) {
      await pass(voice, 60, 60);
      const now = context.currentTime;
      expect(FakeSource.all.filter((s) => s.connected && s.begin > now)).toHaveLength(2);
      expect(FakeSource.all.some((s) => s.connected && s.begin <= now && s.end > now)).toBe(true);
      expect(FakeSource.all.filter((s) => s.connected).length).toBeLessThanOrEqual(4);
    }
    // Every piece is heard once.
    const planned = FakeSource.all.filter((s) => s.offset === 0).map((s) => s.buffer.piece);
    expect(planned).toEqual(planned.map((_, n) => n + 1));
  });

  it('lets the last piece go on when the next one is late, and then returns to the row', async () => {
    let release = () => {};
    deliver = (piece) =>
      piece < 2 ? Promise.resolve() : new Promise((done) => (release = () => done()));
    const voice = await open().play(output);
    voice.tick();
    await settle();
    for (let beat = 0; beat < 300; beat++) {
      await pass(voice, 1);
      const now = context.currentTime;
      expect(FakeSource.all.some((s) => s.connected && s.begin <= now && s.end > now)).toBe(true);
    }
    const now = context.currentTime;
    deliver = () => Promise.resolve();
    release();
    await settle();
    await pass(voice, 120);
    const back = FakeSource.all.find((s) => s.buffer.piece === 2);
    expect(back?.begin).toBeLessThan(now + 1);
    expect(FakeSource.all.filter((s) => s.connected).length).toBeLessThanOrEqual(5);
  });

  it('tries again when a piece could not be made', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    let failures = 2;
    deliver = (piece) =>
      piece === 1 && failures-- > 0 ? Promise.reject(new Error('no')) : Promise.resolve();
    const voice = await open().play(output);
    voice.tick();
    await settle();
    await pass(voice, 20);
    expect(warn).toHaveBeenCalledTimes(2);
    expect(pieces()).toEqual([0, 1, 2]);
    warn.mockRestore();
  });

  it('goes on after a break instead of starting over', async () => {
    const sound = open();
    const voice = await sound.play(output);
    voice.tick();
    await settle();
    await pass(voice, 100);
    voice.stop(context.currentTime + 1);
    await pass(voice, 3);
    voice.disconnect();
    expect(FakeSource.all.every((s) => !s.connected)).toBe(true);
    const heard = FakeSource.all.filter((s) => s.begin < s.end).map((s) => s.buffer.piece);
    const count = made.length;
    await sound.play(output);
    expect(FakeSource.all.at(-1)?.buffer.piece).toBe(Math.max(...heard) + 1);
    // That piece had been made already.
    expect(made).toHaveLength(count);
  });

  it('plans everything at once when sound is rendered without a clock', async () => {
    context = { currentTime: 0, length: 150 * 48_000, sampleRate: 48_000 };
    await open().play(output);
    expect(FakeSource.all.at(-1)?.end).toBeGreaterThan(150);
  });
});
