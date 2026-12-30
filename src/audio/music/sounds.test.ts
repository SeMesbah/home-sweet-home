import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Samples } from './grain';
import type { Instrument, Note } from './note';
import { createPlayer } from './player';
import { isRecorded, RECORDED_RANGE } from './recorded';
import { prepareMusic, type MusicRequest, type MusicResult } from './samples';
import { fetchRecorded, soundLoader } from './sounds';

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
function started(sounds: Parameters<typeof createPlayer>[1], notes: Note[]) {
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
  const score = { notes: (from: number, to: number) => notes.filter((n) => n.time >= from && n.time < to) }; // prettier-ignore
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

describe('the sounds of the instruments', () => {
  it('are the recorded ones when their files are there', async () => {
    const instrument = loader(real);
    const sounds = await together(instrument);
    for (const name of RECORDED) expect(sounds[name].plays).toBe(name);
    const heard = started({ notes: sounds }, NOTES);
    expect(heard.map((h) => h.at)).toEqual([0, 1, 2, 3, 4]);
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
    ]);
    expect(started({ notes: sounds }, NOTES)).toHaveLength(NOTES.length);
    // As one chord: the loop of the strings is played by itself, all others as one sound.
    const chord = NOTES.map((n) => ({ ...n, strike: 1 }));
    expect(started({ notes: sounds }, chord)).toHaveLength(2);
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
