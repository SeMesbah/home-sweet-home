/** The pitch of a worn tape: it wavers slowly and by so little that it is felt more than heard. */

/** No music sways further than this, in hundredths of a half tone. */
export const MOST_SWAY = 6;

/** Two slow waves that never meet in the same way. The shares add up to the whole sway. */
const WAVES = [
  { hertz: 0.35, share: 0.75 },
  { hertz: 0.9, share: 0.25 },
] as const;

/**
 * The delay whose changes move the pitch by at most so many cents, up or down: its middle, and how
 * far each wave carries it, in seconds.
 */
export function swayShape(cents: number) {
  if (!(cents > 0 && cents <= MOST_SWAY)) throw new Error(`A sway of ${cents} cents`);
  // Sound that comes through a delay growing by `speed` seconds each second is lower by just that.
  const speed = 1 - 2 ** (-cents / 1200);
  const waves = WAVES.map(({ hertz, share }) => ({
    hertz,
    depth: (speed * share) / (2 * Math.PI * hertz),
  }));
  // Never down to nothing, or the delay would hit its end.
  return { middle: 0.001 + waves.reduce((sum, { depth }) => sum + depth, 0), waves };
}

/** Seconds of delay at a moment after the start. For scripts, which have no audio nodes. */
export function swayAt(shape: ReturnType<typeof swayShape>, time: number): number {
  return shape.waves.reduce(
    (sum, { hertz, depth }) => sum + depth * Math.sin(2 * Math.PI * hertz * time),
    shape.middle,
  );
}

/** Lets everything that goes in sway. Both waves begin at zero, so there is no jump. */
export function createSway(context: BaseAudioContext, cents: number) {
  const { middle, waves } = swayShape(cents);
  const delay = new DelayNode(context, { delayTime: middle, maxDelayTime: 2 * middle });
  const turning = waves.map(({ hertz, depth }) => {
    const wave = new OscillatorNode(context, { frequency: hertz });
    const swing = new GainNode(context, { gain: depth });
    wave.connect(swing).connect(delay.delayTime);
    wave.start();
    return { wave, swing };
  });
  return {
    node: delay,
    /** The delay jumps back to its middle here, so the music must be silent by then. */
    stop(at: number): void {
      for (const { wave } of turning) wave.stop(at);
    },
    disconnect(): void {
      for (const { wave, swing } of turning) {
        wave.disconnect();
        swing.disconnect();
      }
      delay.disconnect();
    },
  };
}
