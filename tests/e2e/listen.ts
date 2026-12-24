/** Listens in on what the app sends to the speakers. */
import type { Page } from '@playwright/test';

/** Listens in on whatever the app sends to the speakers. */
export async function listenIn(page: Page) {
  await page.addInitScript(() => {
    const connect = AudioNode.prototype.connect as (this: AudioNode, ...args: unknown[]) => unknown;
    AudioNode.prototype.connect = function (this: AudioNode, ...args: unknown[]) {
      if (args[0] instanceof AudioDestinationNode) {
        const tap = new AnalyserNode(this.context, { fftSize: 8192 });
        connect.call(this, tap);
        Object.assign(window, { tap });
      }
      return connect.apply(this, args);
    } as typeof AudioNode.prototype.connect;
  });
}

export const level = (page: Page) =>
  page.evaluate(() => {
    const { tap } = window as unknown as { tap?: AnalyserNode };
    if (!tap) return -Infinity;
    const wave = new Float32Array(tap.fftSize);
    tap.getFloatTimeDomainData(wave);
    return 10 * Math.log10(wave.reduce((sum, v) => sum + v * v, 0) / wave.length);
  });
