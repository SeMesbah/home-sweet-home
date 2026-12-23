import { layerGains, type Mix, type Mood } from './mix';
import { createMixer } from './mixer';

export type Cue = Mood;

const LIMIT_DB = -3;
const LIMIT_RATIO = 20;

/** Volume control and safety limiter. Returns the point where sounds should be connected. */
export function connectOutput(context: BaseAudioContext, volume: number): GainNode {
  const master = new GainNode(context, { gain: volume ** 2 });
  const limiter = new DynamicsCompressorNode(context, {
    threshold: LIMIT_DB,
    knee: 0,
    ratio: LIMIT_RATIO,
    attack: 0.003,
    release: 0.25,
  });
  // The browser's compressor always adds make-up gain. This takes it off again, so loudness stays matched.
  const makeUpDb = -LIMIT_DB * (1 - 1 / LIMIT_RATIO) * 0.6;
  master
    .connect(limiter)
    .connect(new GainNode(context, { gain: 10 ** (-makeUpDb / 20) }))
    .connect(context.destination);
  return master;
}

/** A soft two-note bell in D: falling for rest, rising for focus. */
export function ringBell(context: BaseAudioContext, output: AudioNode, cue: Cue, at: number): void {
  const [d4, a4] = [293.66, 440];
  const notes = cue === 'rest' ? [a4, d4] : [d4, a4];
  notes.forEach((frequency, n) => {
    const begin = at + n * 0.9;
    for (const [multiple, level, seconds] of [
      [1, 0.1, 3.5],
      [2, 0.03, 2],
      [3, 0.008, 1],
    ] as const) {
      const tone = new OscillatorNode(context, { frequency: frequency * multiple });
      const envelope = new GainNode(context, { gain: 0 });
      envelope.gain.setValueAtTime(0, begin);
      envelope.gain.linearRampToValueAtTime(level, begin + 0.06);
      envelope.gain.setTargetAtTime(0, begin + 0.06, seconds / 5);
      tone.connect(envelope).connect(output);
      tone.start(begin);
      tone.stop(begin + seconds + 0.5);
    }
  });
}

export function createAudioEngine(seed: number) {
  let context: AudioContext | undefined;
  let master: GainNode | undefined;
  let mixer: ReturnType<typeof createMixer> | undefined;
  let volume = 0.5;

  return {
    /** Must be called from a click: browsers keep sound off until then. */
    unlock(): void {
      if (!context) {
        context = new AudioContext({ latencyHint: 'playback' });
        master = connectOutput(context, volume);
        mixer = createMixer(context, master, { seed });
      }
      void context.resume();
    },

    /** `null` is silence. Does nothing until sound has been unlocked. */
    async play(mix: Mix | null, mood: Mood, fadeSeconds: number): Promise<void> {
      await mixer?.set(layerGains(mix, mood), mix?.pulse ?? false, fadeSeconds);
    },

    /** Call on every metronome beat, which keeps coming when the page is hidden. */
    tick(): void {
      mixer?.tick();
    },

    setVolume(next: number): void {
      volume = next;
      if (context && master) master.gain.setTargetAtTime(next ** 2, context.currentTime, 0.05);
    },

    ring(cue: Cue): void {
      if (context && master) ringBell(context, master, cue, context.currentTime + 0.05);
    },
  };
}
