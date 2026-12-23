/** Everything that takes long to calculate, and the worker that does it away from the page. */
import { instrumentBank, INSTRUMENT_RATE, reverbImpulse, type Bank } from './music/instruments';
import { NATURE, NATURE_RATE, type NatureKind } from './nature';
import { stereoNoise, type NoiseKind, type StereoLoops } from './noise';

export type SynthRequest =
  | { make: 'noise'; kind: NoiseKind; sampleRate: number; seed: number }
  | { make: 'nature'; kind: NatureKind; seed: number }
  | { make: 'music'; sampleRate: number };

export interface MusicSamples {
  bank: Bank;
  impulse: StereoLoops;
}

export type SynthResult = StereoLoops[] | MusicSamples;

/** One fixed room: another one would colour held notes differently and shift the loudness. */
const ROOM_SEED = 4;

export function synthesize(request: SynthRequest): SynthResult {
  if (request.make === 'noise')
    return [stereoNoise(request.kind, request.sampleRate, request.seed)];
  if (request.make === 'nature') return NATURE[request.kind](NATURE_RATE, request.seed);
  return {
    bank: instrumentBank(INSTRUMENT_RATE),
    // A convolver only takes a room at the rate of its own context.
    impulse: reverbImpulse(request.sampleRate, ROOM_SEED),
  };
}

export function synthesizeInWorker<T extends SynthResult>(request: SynthRequest): Promise<T> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./synth.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }: MessageEvent<T>) => {
      resolve(data);
      worker.terminate();
    };
    worker.onerror = (e) => {
      reject(new Error(e.message));
      worker.terminate();
    };
    worker.postMessage(request);
  });
}
