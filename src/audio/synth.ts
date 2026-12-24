/** Everything that takes long to calculate, and the workers that do it away from the page. */
import { prepareMusic, type MusicRequest, type MusicResult } from './music/samples';
import { NATURE, rateOf, type NatureKind } from './nature';
import { noisePiece, type NoiseKind, type StereoLoops } from './noise';

export type SynthRequest =
  | { make: 'noise'; kind: NoiseKind; sampleRate: number; seed: number; piece: number }
  | { make: 'nature'; kind: NatureKind; seed: number; piece: number }
  | MusicRequest;

export type SynthResult = StereoLoops[] | MusicResult;

export function synthesize(request: SynthRequest): SynthResult {
  if (request.make === 'noise')
    return [noisePiece(request.kind, request.sampleRate, request.seed, request.piece)];
  if (request.make === 'nature')
    return [NATURE[request.kind](rateOf(request.kind), request.seed, request.piece)];
  return prepareMusic(request);
}

export interface Job {
  id: number;
  request: SynthRequest;
}
export type Answer = { id: number; result: SynthResult } | { id: number; error: string };

function openWorkshop() {
  const worker = new Worker(new URL('./synth.worker.ts', import.meta.url), { type: 'module' });
  const waiting = new Map<number, { done: (r: SynthResult) => void; fail: (e: Error) => void }>();
  let count = 0;
  let open = true;
  worker.onmessage = ({ data }: MessageEvent<Answer>) => {
    const job = waiting.get(data.id);
    waiting.delete(data.id);
    if ('error' in data) job?.fail(new Error(data.error));
    else job?.done(data.result);
  };
  function close(reason = 'closed') {
    open = false;
    worker.terminate();
    for (const { fail } of waiting.values()) fail(new Error(reason));
    waiting.clear();
  }
  worker.onerror = (e) => close(e.message);
  return {
    isOpen: () => open,
    close,
    make: (request: SynthRequest) =>
      new Promise<SynthResult>((done, fail) => {
        const id = count++;
        waiting.set(id, { done, fail });
        worker.postMessage({ id, request } satisfies Job);
      }),
  };
}

/** Pieces of endless sound are needed again and again, so their worker stays. */
let pieces: ReturnType<typeof openWorkshop> | undefined;

export async function synthesizeInWorker<T extends SynthResult>(request: SynthRequest): Promise<T> {
  if (request.make === 'noise' || request.make === 'nature') {
    if (!pieces?.isOpen()) pieces = openWorkshop();
    return (await pieces.make(request)) as T;
  }
  const once = openWorkshop();
  try {
    return (await once.make(request)) as T;
  } finally {
    once.close();
  }
}
