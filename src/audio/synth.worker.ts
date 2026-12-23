import { synthesize, type SynthRequest } from './synth';

onmessage = ({ data }: MessageEvent<SynthRequest>) => {
  const result = synthesize(data);
  const loops = Array.isArray(result) ? result : [result.impulse];
  const buffers = loops.flatMap((l) => [l.left.buffer, l.right.buffer]);
  if (!Array.isArray(result))
    buffers.push(...Object.values(result.bank).flatMap((s) => s?.buffer ?? []));
  postMessage(result, { transfer: buffers });
};
