/** The sound graph: one fader per layer, each made when first needed and dropped when silent. */
import { createPlayer } from './music/player';
import { cafeComposer } from './music/cafe';
import { focusComposer } from './music/focus';
import type { KitName } from './music/drums';
import { jazzComposer } from './music/jazz';
import { libraryComposer } from './music/library';
import { beatComposer } from './music/lofi';
import type { Instrument } from './music/note';
import type { Score } from './music/player';
import { createPulse } from './music/pulse';
import { restComposer } from './music/rest';
import { drumLoader, fetchRecorded, soundLoader, type SoundFile } from './music/sounds';
import { steadyComposer } from './music/steady';
import { createSway } from './music/sway';
import { createEndless } from './endless';
import { PIECE, rateOf } from './nature';
import { LAYERS, type LayerGains, type LayerId, type SongKind } from './mix';
import { NOISE_PIECE, type StereoLoops } from './noise';
import { synthesizeInWorker, type SynthRequest, type SynthResult } from './synth';

type MusicId = 'focusMusic' | 'restMusic' | 'beats' | 'jazz' | SongKind;

interface Music {
  score: (seed: number) => Score;
  instruments: readonly Instrument[];
  drums?: KitName;
  /** Brings it up or down to the loudness of the other layers. Set by measurement. */
  trim: number;
  /** Focus music is kept dullest, so that nothing in it calls for attention. */
  ceiling: number;
  room: number;
  /** Seconds planned ahead: less where many notes would add up to too many audio nodes. */
  ahead: number;
  /** The pitch of all of it wavers slowly like on a worn tape, by at most so many cents (up to 6). */
  sway?: number;
}

export const MUSIC: Record<MusicId, Music> = {
  focusMusic: {
    score: (seed) => ({ notes: focusComposer(seed) }),
    instruments: ['piano', 'vibes', 'pad', 'strings'],
    trim: 0.77,
    ceiling: 3200,
    room: 0.5,
    ahead: 4,
  },
  restMusic: {
    score: (seed) => ({ notes: restComposer(seed) }),
    instruments: ['piano', 'guitar', 'vibes', 'pad', 'strings'],
    trim: 0.75,
    ceiling: 5000,
    room: 0.5,
    ahead: 4,
  },
  beats: {
    score: beatComposer,
    instruments: ['keys', 'guitar', 'vibes', 'bass', 'pad'],
    drums: 'sticks',
    trim: 0.935,
    ceiling: 4500,
    room: 0.22,
    ahead: 3,
  },
  jazz: {
    score: jazzComposer,
    instruments: ['piano', 'vibes', 'guitar', 'upright'],
    drums: 'brushes',
    trim: 0.967,
    ceiling: 4800,
    room: 0.28,
    ahead: 3,
  },
  steadyCalm: {
    score: steadyComposer,
    instruments: ['grand', 'harp', 'contrabass', 'cellos', 'flute'],
    trim: 1.11,
    ceiling: 4000,
    room: 0.3,
    ahead: 4,
  },
  lofiCafe: {
    score: cafeComposer,
    instruments: ['felt', 'vibraphone', 'contrabass'],
    drums: 'cafe',
    trim: 1.29,
    ceiling: 3300,
    room: 0.3,
    ahead: 3,
    sway: 5,
  },
  magicLibrary: {
    score: libraryComposer,
    instruments: ['chimes', 'harp', 'flute', 'violins', 'cellos', 'felt', 'contrabass'],
    trim: 1.29,
    ceiling: 4500,
    room: 0.38,
    ahead: 4,
  },
};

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
  load?: (name: SoundFile) => Promise<ArrayBuffer>;
}

function toBuffer(context: BaseAudioContext, channels: Float32Array<ArrayBuffer>[], rate: number) {
  const buffer = context.createBuffer(channels.length, channels[0]?.length ?? 1, rate);
  channels.forEach((samples, i) => buffer.copyToChannel(samples, i));
  return buffer;
}

export function createMixer(context: BaseAudioContext, output: AudioNode, options: MixerOptions) {
  const { seed, make = synthesizeInWorker, load = fetchRecorded } = options;
  const cache = new Map<string, Promise<unknown>>();
  const voices = new Map<LayerId, Voice>();
  const pending = new Set<LayerId>();
  /** Music goes on where it stopped: after a break it neither starts again nor skips ahead. */
  const heard = new Map<MusicId, number>();
  const scores = new Map<MusicId, Score>();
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

  const instrument = soundLoader<AudioBuffer>({
    once,
    make,
    load,
    keep: (samples, rate) => toBuffer(context, [samples], rate),
  });
  const drums = drumLoader({ once, make, load });
  const roomSound = () =>
    once('room', async () => {
      const { sampleRate } = context;
      const { left, right } = await make<StereoLoops>({ make: 'room', sampleRate });
      return toBuffer(context, [left, right], sampleRate);
    });

  async function music(id: MusicId): Promise<Voice> {
    const { score, instruments, trim, ceiling, room: roomLevel, drums: drummed, ahead, sway } = MUSIC[id]; // prettier-ignore
    const [echo, kit, ...banks] = await Promise.all([
      roomSound(),
      drummed && drums(drummed),
      ...instruments.map(instrument),
    ]);
    const notes = Object.fromEntries(instruments.map((name, i) => [name, banks[i]]));
    const fader = new GainNode(context, { gain: 0 });
    const input = new GainNode(context, { gain: trim });
    const filter = { type: 'lowpass', frequency: ceiling, Q: -3 } as const;
    const soften = new BiquadFilterNode(context, filter);
    const soften2 = new BiquadFilterNode(context, filter);
    const room = new ConvolverNode(context, { disableNormalization: true });
    room.buffer = echo;
    const wet = new GainNode(context, { gain: roomLevel });
    // The pulse belongs to the work music only.
    const throb = id === 'focusMusic' ? createPulse(context, fader) : undefined;
    const tape = sway ? createSway(context, sway) : undefined;
    (tape ? input.connect(tape.node) : input)
      .connect(soften)
      .connect(soften2)
      .connect(throb?.input ?? fader);
    soften2.connect(room).connect(wet).connect(fader);
    const piece = scores.get(id) ?? score(seed);
    scores.set(id, piece);
    const player = createPlayer(context, { notes, drums: kit }, piece, input, heard.get(id));
    const nodes = [fader, input, soften, soften2, room, wet];
    return {
      fader,
      tick: (seconds = ahead) => player.tick(seconds),
      setPulse: throb?.set,
      stop(at) {
        player.end(at);
        heard.set(id, player.heardAt(at));
        throb?.stop(at);
        tape?.stop(at);
      },
      disconnect() {
        throb?.disconnect();
        tape?.disconnect();
        player.disconnect();
        for (const node of nodes) node.disconnect();
      },
    };
  }

  async function loops(id: Exclude<LayerId, MusicId>): Promise<Voice> {
    // One row of pieces per sound for the whole visit: after a break it goes on, it does not restart.
    const sound = await once(`row of ${id}`, async () => {
      const noise = id === 'white' || id === 'pink' || id === 'brown';
      const rate = noise ? context.sampleRate : rateOf(id);
      return createEndless(context, {
        ...(noise ? NOISE_PIECE : PIECE),
        rate,
        async make(piece) {
          const [loops] = await make<StereoLoops[]>(
            noise
              ? { make: 'noise', kind: id, sampleRate: rate, seed, piece }
              : { make: 'nature', kind: id, seed, piece },
          );
          if (!loops) throw new Error(`No sound was made for ${id}`);
          return loops;
        },
      });
    });
    const fader = new GainNode(context, { gain: 0 });
    const voice = await sound.play(fader);
    return {
      fader,
      tick: voice.tick,
      stop: voice.stop,
      disconnect() {
        voice.disconnect();
        fader.disconnect();
      },
    };
  }

  const build = (id: LayerId) =>
    id in MUSIC ? music(id as MusicId) : loops(id as Exclude<LayerId, MusicId>);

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
