/** The sound graph: one fader per layer, each made when first needed and dropped when silent. */
import { createPlayer } from './music/player';
import { focusComposer, MUSIC_SEEDS } from './music/focus';
import { INSTRUMENT_RATE, type BankKey } from './music/instruments';
import { createPulse } from './music/pulse';
import { restComposer } from './music/rest';
import { NATURE_RATE } from './nature';
import { LAYERS, type LayerGains, type LayerId } from './mix';
import type { StereoLoops } from './noise';
import {
  synthesizeInWorker,
  type MusicSamples,
  type SynthRequest,
  type SynthResult,
} from './synth';

/** Brings each music up or down to the loudness of the other layers. Set by measurement. */
const MUSIC_TRIM = { focusMusic: 0.192, restMusic: 0.181 };
const REVERB_LEVEL = 0.5;
/** Focus music is kept dull, so that nothing in it calls for attention. */
const MUSIC_CEILING = { focusMusic: 3200, restMusic: 5000 };

interface Voice {
  fader: GainNode;
  tick?: (ahead?: number) => void;
  setPulse?: (on: boolean, fadeSeconds: number) => void;
  /** Falls silent at the given time, on the sound card's clock. */
  stop: (at: number) => void;
  disconnect: () => void;
}

export interface MixerOptions {
  seed: number;
  make?: <T extends SynthResult>(request: SynthRequest) => Promise<T>;
}

function toBuffer(context: BaseAudioContext, channels: Float32Array<ArrayBuffer>[], rate: number) {
  const buffer = context.createBuffer(channels.length, channels[0]?.length ?? 1, rate);
  channels.forEach((samples, i) => buffer.copyToChannel(samples, i));
  return buffer;
}

export function startLoops(
  context: BaseAudioContext,
  loops: StereoLoops,
  output: AudioNode,
  rate = context.sampleRate,
) {
  const merger = new ChannelMergerNode(context, { numberOfInputs: 2 });
  const sources = [loops.left, loops.right].map((samples, side) => {
    const buffer = toBuffer(context, [samples], rate);
    const source = new AudioBufferSourceNode(context, { buffer, loop: true });
    source.connect(merger, 0, side);
    source.start();
    return source;
  });
  merger.connect(output);
  return { sources, merger };
}

export function createMixer(context: BaseAudioContext, output: AudioNode, options: MixerOptions) {
  const { seed, make = synthesizeInWorker } = options;
  const cache = new Map<string, Promise<unknown>>();
  const voices = new Map<LayerId, Voice>();
  const pending = new Set<LayerId>();
  let leaving: { voice: Voice; at: number }[] = [];
  let wanted: LayerGains | undefined;
  let pulse = false;
  let fade = 0;

  function once<T>(key: string, create: () => Promise<T>): Promise<T> {
    const ready = (cache.get(key) as Promise<T> | undefined) ?? create();
    cache.set(key, ready);
    ready.catch(() => cache.delete(key));
    return ready;
  }

  const musicSamples = () =>
    once('music', async () => {
      const { bank, impulse } = await make<MusicSamples>({
        make: 'music',
        sampleRate: context.sampleRate,
      });
      const notes: Partial<Record<BankKey, AudioBuffer>> = {};
      for (const [key, samples] of Object.entries(bank) as [BankKey, Float32Array<ArrayBuffer>][])
        notes[key] = toBuffer(context, [samples], INSTRUMENT_RATE);
      const room = toBuffer(context, [impulse.left, impulse.right], context.sampleRate);
      return { notes, room };
    });

  async function music(id: 'focusMusic' | 'restMusic'): Promise<Voice> {
    const sounds = await musicSamples();
    const fader = new GainNode(context, { gain: 0 });
    const input = new GainNode(context, { gain: MUSIC_TRIM[id] });
    const soften = new BiquadFilterNode(context, {
      type: 'lowpass',
      frequency: MUSIC_CEILING[id],
      Q: -3,
    });
    const soften2 = new BiquadFilterNode(context, {
      type: 'lowpass',
      frequency: MUSIC_CEILING[id],
      Q: -3,
    });
    const throb = createPulse(context, fader);
    const room = new ConvolverNode(context, { disableNormalization: true });
    room.buffer = sounds.room;
    const wet = new GainNode(context, { gain: REVERB_LEVEL });
    input.connect(soften).connect(soften2).connect(throb.input);
    soften2.connect(room).connect(wet).connect(fader);
    const piece = MUSIC_SEEDS[seed % MUSIC_SEEDS.length] as number;
    const compose = id === 'focusMusic' ? focusComposer(piece) : restComposer(piece);
    const player = createPlayer(context, sounds, compose, input);
    const nodes = [fader, input, soften, soften2, room, wet];
    return {
      fader,
      tick: player.tick,
      // The pulse belongs to work time only.
      setPulse: id === 'focusMusic' ? throb.set : undefined,
      stop(at) {
        player.end(at);
        throb.stop(at);
      },
      disconnect() {
        throb.disconnect();
        for (const node of nodes) node.disconnect();
      },
    };
  }

  async function loops(id: Exclude<LayerId, 'focusMusic' | 'restMusic'>): Promise<Voice> {
    const noise = id === 'white' || id === 'pink' || id === 'brown';
    const rate = noise ? context.sampleRate : NATURE_RATE;
    const parts = await once(id, () =>
      make<StereoLoops[]>(
        noise
          ? { make: 'noise', kind: id, sampleRate: rate, seed }
          : { make: 'nature', kind: id, seed },
      ),
    );
    const fader = new GainNode(context, { gain: 0 });
    const running = parts.map((part) => startLoops(context, part, fader, rate));
    const sources = running.flatMap((r) => r.sources);
    return {
      fader,
      stop: (at) => sources.forEach((s) => s.stop(at)),
      disconnect() {
        for (const node of [...sources, ...running.map((r) => r.merger), fader]) node.disconnect();
      },
    };
  }

  const build = (id: LayerId) =>
    id === 'focusMusic' || id === 'restMusic' ? music(id) : loops(id);

  function ramp(voice: Voice, level: number, seconds: number) {
    const now = context.currentTime;
    const { gain } = voice.fader;
    const from = gain.value;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(from, now);
    gain.linearRampToValueAtTime(level, now + seconds);
  }

  async function add(id: LayerId) {
    pending.add(id);
    try {
      const voice = await build(id);
      const level = wanted?.[id] ?? 0;
      // Another choice may have been made while this sound was being prepared.
      if (level === 0) {
        voice.stop(context.currentTime);
        voice.disconnect();
        return;
      }
      voice.fader.connect(output);
      voice.setPulse?.(pulse, 0.05);
      voices.set(id, voice);
      ramp(voice, level, fade);
      voice.tick?.();
    } finally {
      pending.delete(id);
    }
  }

  return {
    /** Fades to the new mix. Resolves when every sound in it is ready. */
    async set(gains: LayerGains, withPulse: boolean, fadeSeconds: number): Promise<void> {
      wanted = gains;
      pulse = withPulse;
      fade = fadeSeconds;
      const added: Promise<void>[] = [];
      for (const id of LAYERS) {
        const voice = voices.get(id);
        const level = gains[id];
        if (voice && level > 0) {
          voice.setPulse?.(withPulse, fadeSeconds);
          ramp(voice, level, fadeSeconds);
        } else if (voice) {
          ramp(voice, 0, fadeSeconds);
          const at = context.currentTime + fadeSeconds + 0.05;
          voice.stop(at);
          voices.delete(id);
          leaving.push({ voice, at });
        } else if (level > 0 && !pending.has(id)) {
          added.push(add(id));
        }
      }
      await Promise.all(added);
    },

    /** Call on every beat: keeps the music planned and clears away what has faded out. */
    tick(ahead?: number): void {
      for (const voice of voices.values()) voice.tick?.(ahead);
      // Music that is fading out keeps playing until it is gone.
      for (const { voice } of leaving) voice.tick?.(ahead);
      const now = context.currentTime;
      for (const old of leaving) if (now > old.at) old.voice.disconnect();
      leaving = leaving.filter((old) => now <= old.at);
    },

    active: () => voices.size + leaving.length,
  };
}
