/** A fast, gentle throb of the middle of the music only, locked to the focus grid. */
import { FOCUS_BPM } from './focus';

/** 32nd notes at 120 BPM: 16 times a second. */
export const PULSE_HZ = (FOCUS_BPM / 60) * 8;
export const PULSE_DEPTH = 0.3;
export const PULSE_BAND = [200, 1000] as const;

/** Gain = base + swing × cos. The average power stays the same as without the pulse. */
export function pulseShape(depth: number): { base: number; swing: number } {
  const base = 1 - depth / 2;
  const swing = depth / 2;
  const level = 1 / Math.sqrt(base ** 2 + swing ** 2 / 2);
  return { base: base * level, swing: swing * level };
}

/** Web Audio gives the Q of these two filter types in decibels; this is a Butterworth response. */
const FLAT_Q = -3.0103;

function cross(context: BaseAudioContext, type: 'lowpass' | 'highpass', frequency: number) {
  const first = new BiquadFilterNode(context, { type, frequency, Q: FLAT_Q });
  const second = new BiquadFilterNode(context, { type, frequency, Q: FLAT_Q });
  first.connect(second);
  return { input: first, output: second, nodes: [first, second] };
}

/** Splits the music into three bands and puts the throb on the middle one. */
export function createPulse(context: BaseAudioContext, output: AudioNode) {
  const input = new GainNode(context);
  const [bottom, top] = PULSE_BAND;
  const low = cross(context, 'lowpass', bottom);
  const above = cross(context, 'highpass', bottom);
  const mid = cross(context, 'lowpass', top);
  const high = cross(context, 'highpass', top);
  const throb = new GainNode(context);
  input.connect(low.input);
  input.connect(above.input);
  above.output.connect(mid.input);
  above.output.connect(high.input);
  low.output.connect(output);
  mid.output.connect(throb).connect(output);
  high.output.connect(output);

  const cosine = context.createPeriodicWave([0, 1], [0, 0]);
  const wave = new OscillatorNode(context, { frequency: PULSE_HZ, periodicWave: cosine });
  const swing = new GainNode(context, { gain: 0 });
  wave.connect(swing).connect(throb.gain);
  // Starting on a whole cycle of the clock keeps each peak on the music's grid.
  wave.start(Math.ceil(context.currentTime * PULSE_HZ) / PULSE_HZ);

  return {
    input,
    set(on: boolean, fadeSeconds: number): void {
      const shape = on ? pulseShape(PULSE_DEPTH) : { base: 1, swing: 0 };
      const now = context.currentTime;
      throb.gain.setTargetAtTime(shape.base, now, fadeSeconds / 4);
      swing.gain.setTargetAtTime(shape.swing, now, fadeSeconds / 4);
    },
    stop: (at: number) => wave.stop(at),
    disconnect(): void {
      const bands = [low, above, mid, high].flatMap((band) => band.nodes);
      for (const node of [input, ...bands, throb, wave, swing]) node.disconnect();
    },
  };
}
