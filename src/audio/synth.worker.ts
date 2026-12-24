import { synthesize, type Answer, type Job } from './synth';

/** All samples in a result, however it is put together. They are handed over, not copied. */
const samplesIn = (part: object): Float32Array<ArrayBuffer>[] =>
  part instanceof Float32Array
    ? [part as Float32Array<ArrayBuffer>]
    : Object.values(part).flatMap((inner) => (typeof inner === 'object' ? samplesIn(inner as object) : [])); // prettier-ignore

onmessage = ({ data: { id, request } }: MessageEvent<Job>) => {
  try {
    const result = synthesize(request);
    const buffers = samplesIn(result).map((samples) => samples.buffer);
    postMessage({ id, result } satisfies Answer, { transfer: buffers });
  } catch (error) {
    postMessage({ id, error: String(error) } satisfies Answer);
  }
};
