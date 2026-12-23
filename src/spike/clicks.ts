/**
 * A click is one step between samples far larger than the steps around it. Steady noise and soft
 * onsets stay well under the factor used here.
 */
export function clicks(channel: Float32Array): number {
  const half = 480;
  const step = (i: number) => (channel[i] ?? 0) - (channel[i - 1] ?? 0);
  let sum = 0;
  for (let i = 1; i <= half; i++) sum += step(i) ** 2;
  let found = 0;
  for (let i = 1; i < channel.length; i++) {
    if (i + half < channel.length) sum += step(i + half) ** 2;
    if (i - half - 1 > 0) sum -= step(i - half - 1) ** 2;
    const size = Math.abs(step(i));
    const around = Math.sqrt(Math.max(0, sum - size ** 2) / (2 * half));
    if (size > 0.02 && size > 9 * around) found++;
  }
  return found;
}
