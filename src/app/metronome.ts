export function startMetronome(onBeat: () => void): () => void {
  const worker = new Worker(new URL('./metronome.worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = onBeat;
  return () => worker.terminate();
}
