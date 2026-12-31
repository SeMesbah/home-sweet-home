import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CAFE, CAFE_STAND_IN, drumBar, drumKit, type DrumBar, type Hit } from './drums';
import type { Samples } from './grain';
import type { Instrument, Note } from './note';
import { createPlayer } from './player';
import { isRecorded, RECORDED_RANGE } from './recorded';
import { prepareMusic, type MusicRequest, type MusicResult } from './samples';
import { drumLoader, fetchRecorded, soundLoader } from './sounds';

const RECORDED = Object.keys(RECORDED_RANGE).filter(isRecorded);

const bufferOf = (samples: Samples, sampleRate: number) =>
  ({ duration: samples.length / sampleRate, sampleRate, getChannelData: () => samples }) as unknown as AudioBuffer; // prettier-ignore

/** Remembers like the mixer does: what has failed is forgotten. */
function memory() {
  const cache = new Map<string, Promise<unknown>>();
  return <T>(key: string, create: () => Promise<T>): Promise<T> => {
    const ready = (cache.get(key) as Promise<T> | undefined) ?? create();
    cache.set(key, ready);
    ready.catch(() => cache.delete(key));
    return ready;
  };
}
const make = async <T extends MusicResult>(request: MusicRequest) => prepareMusic(request) as T;
const real = async (name: string) =>
  Uint8Array.from(readFileSync(new URL(`../sounds/${name}.bin`, import.meta.url))).buffer;
const loader = (load: (name: string) => Promise<ArrayBuffer>) =>
  soundLoader<AudioBuffer>({ once: memory(), make, load, keep: bufferOf });

/** Plays notes in a stand-in for Web Audio, and returns when each sound begins and how fast it runs. */
function started(sounds: Parameters<typeof createPlayer>[1], notes: Note[], bars: DrumBar[] = []) {
  const found: { at: number; speed: number; rate: number }[] = [];
  class Node {
    gain = { setValueAtTime: () => undefined, linearRampToValueAtTime: () => undefined };
    constructor(
      _context: unknown,
      readonly options?: { buffer?: AudioBuffer; playbackRate?: number },
    ) {}
    connect = <T>(next: T) => next;
    disconnect = () => undefined;
    stop = () => undefined;
    start = (at: number) =>
      found.push({ at, speed: this.options?.playbackRate ?? 1, rate: this.options?.buffer?.sampleRate ?? 0 }); // prettier-ignore
  }
  for (const name of ['Gain', 'StereoPanner', 'AudioBufferSource'])
    vi.stubGlobal(`${name}Node`, Node);
  const context = {
    currentTime: 0,
    createBuffer: (_: number, length: number, sampleRate: number) => ({
      duration: length / sampleRate,
      sampleRate,
      copyToChannel: () => undefined,
    }),
  };
  const within =
    <T extends { time: number }>(all: T[]) =>
    (from: number, to: number) =>
      all.filter((one) => one.time >= from && one.time < to);
  const score = { notes: within(notes), bars: within(bars) };
  createPlayer(context as unknown as BaseAudioContext, sounds, score, new Node(0) as unknown as AudioNode).tick(10); // prettier-ignore
  return found;
}
afterEach(() => vi.unstubAllGlobals());

const NOTES = RECORDED.map((instrument, i): Note => {
  const { low } = RECORDED_RANGE[instrument];
  return { instrument, time: i, midi: low + 5.5, velocity: 0.5, touch: 0.5, attack: 0, duration: 3, release: 0.3, pan: 0 }; // prettier-ignore
});
const together = async (loadOne: (name: Instrument) => Promise<unknown>) =>
  Object.fromEntries(await Promise.all(RECORDED.map(async (n) => [n, await loadOne(n)])));

describe('the drums of the café', () => {
  const hit = (drum: Hit['drum'], offset: number, take = 0): Hit => ({ drum, take, offset, velocity: 0.5, pan: 0 }); // prettier-ignore
  const BAR: DrumBar = {
    time: 1,
    hits: [...CAFE.map((drum, i) => hit(drum, i / 2, i)), hit('tick', 2.6, 7)],
  };
  const drums = (load: (name: string) => Promise<ArrayBuffer>) => drumLoader({ once: memory(), make, load }); // prettier-ignore
  const missing = () => Promise.reject(new Error('status 404'));

  it('are the recorded ones, played at their own rate, with the dust of the record', async () => {
    const cafe = await drums(real)('cafe');
    expect(cafe.rate).toBe(32_000);
    expect(Object.keys(cafe.kit).sort()).toEqual([...CAFE, 'tick'].sort());
    expect(started({ notes: {}, drums: cafe }, [], [BAR])).toEqual([{ at: 1, speed: 1, rate: 32_000 }]); // prettier-ignore
    // Every stroke is heard at its moment.
    const { left } = drumBar(cafe.kit, BAR, cafe.rate);
    for (const { offset } of BAR.hits) {
      const from = Math.round(offset * cafe.rate);
      const heard = left.subarray(from, from + 0.03 * cafe.rate);
      expect(Math.max(...heard.map(Math.abs))).toBeGreaterThan(0.05);
    }
  });

  it('begin again with the first take where a stroke has fewer', async () => {
    const { kit, rate } = await drums(real)('cafe');
    const count = kit.rim?.length ?? 0;
    const bar = (take: number) => drumBar(kit, { time: 0, hits: [hit('rim', 0, take)] }, rate);
    expect(bar(count + 1)).toEqual(bar(1));
    expect(bar(1)).not.toEqual(bar(0));
  });

  it.each([
    ['is missing', missing],
    // A file of another instrument has other strokes.
    ['holds something else', () => real('harp')],
  ])('are the calculated sticks when the file %s', async (_, load) => {
    const { rate, kit } = await drums(load)('cafe');
    const sticks = drumKit(24_000);
    expect(rate).toBe(24_000);
    for (const stroke of CAFE) expect(kit[stroke]).toEqual(sticks[CAFE_STAND_IN[stroke]]);
    expect(kit.tick).toEqual(sticks.tick);
    expect(started({ notes: {}, drums: { rate, kit } }, [], [BAR])).toEqual([{ at: 1, speed: 1, rate: 24_000 }]); // prettier-ignore
  });

  it('are asked for again after a failure, and leave the other kits alone', async () => {
    const load = vi.fn(real).mockRejectedValueOnce(new Error('no net'));
    const kit = drums(load);
    expect((await kit('cafe')).rate).toBe(24_000);
    expect((await kit('cafe')).rate).toBe(32_000);
    expect((await kit('cafe')).rate).toBe(32_000);
    expect(load).toHaveBeenCalledTimes(2);
    expect(await kit('sticks')).toEqual({ rate: 24_000, kit: drumKit(24_000) });
    expect(load).toHaveBeenCalledTimes(2);
  });
});

describe('the sounds of the instruments', () => {
  it('are the recorded ones when their files are there', async () => {
    const instrument = loader(real);
    const sounds = await together(instrument);
    for (const name of RECORDED) expect(sounds[name].plays).toBe(name);
    const heard = started({ notes: sounds }, NOTES);
    expect(heard.map((h) => h.at)).toEqual(NOTES.map((n) => n.time));
    // Each buffer keeps its own rate, and the pitches between the recordings are reached.
    expect(heard.every((h) => h.rate === 32_000 && Math.abs(12 * Math.log2(h.speed)) < 3.6)).toBe(true); // prettier-ignore
    expect((await instrument('piano')).rate).toBe(24_000);
  });

  it.each([
    ['cannot be loaded', () => Promise.reject(new Error('status 404'))],
    ['is another version', async (name: string) => {
      const file = await real(name);
      new DataView(file).setUint16(4, 99, true);
      return file;
    }],
  ])('are calculated when a file %s, and the music is still played', async (_, load) => {
    const sounds = await together(loader(load));
    expect(RECORDED.map((name) => [name, sounds[name].plays])).toEqual([
      ['grand', 'piano'],
      ['harp', 'vibes'],
      ['contrabass', 'upright'],
      ['cellos', 'strings'],
      ['flute', 'vibes'],
      ['felt', 'piano'],
      ['vibraphone', 'vibes'],
      ['chimes', 'vibes'],
      ['violins', 'strings'],
    ]);
    expect(started({ notes: sounds }, NOTES)).toHaveLength(NOTES.length);
    // As one chord: the loops of cellos and violins are played by themselves, all others as one sound.
    const chord = NOTES.map((n) => ({ ...n, strike: 1 }));
    expect(started({ notes: sounds }, chord)).toHaveLength(3);
  }); // prettier-ignore

  it('are asked for again after a failure, and only once after that', async () => {
    const load = vi.fn(real).mockRejectedValueOnce(new Error('no net'));
    const instrument = loader(load);
    expect((await instrument('harp')).plays).toBe('vibes');
    expect((await instrument('harp')).plays).toBe('harp');
    expect((await instrument('harp')).plays).toBe('harp');
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('do not take an error page for a file', async () => {
    vi.stubGlobal('fetch', async () => new Response('Not found', { status: 404 }));
    await expect(fetchRecorded('flute')).rejects.toThrow('flute: status 404');
  });
});
