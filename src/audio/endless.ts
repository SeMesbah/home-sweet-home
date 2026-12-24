/**
 * Plays a sound that never ends and never comes back. It is a row of pieces, each lying a little
 * over the one before. The fades are already in the pieces, so they only have to start on time.
 */
import type { StereoLoops } from './noise';

export interface EndlessOptions {
  /** Seconds from one piece to the next, and how long two of them overlap. */
  hop: number;
  overlap: number;
  rate: number;
  make: (piece: number) => Promise<StereoLoops>;
}

export interface EndlessVoice {
  /** Call often: keeps two pieces ahead and frees what has been heard. */
  tick: () => void;
  stop: (at: number) => void;
  disconnect: () => void;
}

/** Pieces kept ready beyond the one that plays. Two of them last longer than a minute. */
const AHEAD = 2;
/** Level of the last piece when it has to go on because the next one is late. */
const SOFTER = 0.6;
const RETRY_SECONDS = 2;

interface Playing {
  /** Missing for a stretch that only fills a gap. */
  piece?: number;
  buffer: AudioBuffer;
  source: AudioBufferSourceNode;
  gain: GainNode;
  begin: number;
  end: number;
}

export function createEndless(context: BaseAudioContext, options: EndlessOptions) {
  const { hop, overlap, rate, make } = options;
  /** The next piece nobody has heard. Goes on counting when the sound is switched off and on. */
  let next = 0;
  let spare: { piece: number; buffer: AudioBuffer } | undefined;

  async function load(piece: number): Promise<AudioBuffer> {
    if (spare?.piece === piece) {
      const { buffer } = spare;
      spare = undefined;
      return buffer;
    }
    const { left, right } = await make(piece);
    const buffer = context.createBuffer(2, left.length, rate);
    // Handed over from the worker, so nobody else holds this memory.
    buffer.copyToChannel(left, 0);
    buffer.copyToChannel(right, 1);
    return buffer;
  }

  async function play(output: AudioNode): Promise<EndlessVoice> {
    let playing: Playing[] = [];
    /** When the piece after the last planned one is due. */
    let due = 0;
    let loading: number | null = null;
    let retryAt = 0;
    let stopped = false;

    function start(
      buffer: AudioBuffer,
      begin: number,
      offset: number,
      seconds: number,
      piece?: number,
    ): Playing {
      const gain = new GainNode(context, { gain: 1 });
      const source = new AudioBufferSourceNode(context, { buffer });
      source.connect(gain).connect(output);
      source.start(begin, offset);
      const end = begin + seconds;
      source.stop(end);
      const entry = { piece, buffer, source, gain, begin, end };
      playing.push(entry);
      return entry;
    }

    function remove(entry: Playing) {
      entry.source.disconnect();
      entry.gain.disconnect();
      playing = playing.filter((p) => p !== entry);
    }

    function plan(piece: number, buffer: AudioBuffer) {
      const now = context.currentTime;
      const filler = playing.find((p) => p.piece === undefined && p.end > now);
      if (filler && filler.begin > now) {
        // The piece came just in time after all.
        due = filler.begin;
        remove(filler);
      } else if (filler) {
        due = now + 0.05;
        const level = filler.gain.gain.value;
        filler.gain.gain.cancelScheduledValues(now);
        filler.gain.gain.setValueAtTime(level, now);
        filler.gain.gain.linearRampToValueAtTime(0, due + overlap);
        filler.end = Math.min(filler.end, due + overlap + 0.05);
        filler.source.stop(filler.end);
      } else if (due <= now) {
        // Nothing is sounding, so there is nothing to fade from: skip the fade in the piece.
        const { gain } = start(buffer, now, overlap, hop, piece).gain;
        gain.setValueAtTime(0, now);
        gain.linearRampToValueAtTime(1, now + 0.3);
        due = now + hop - overlap;
        return;
      }
      start(buffer, due, 0, hop + overlap, piece);
      due += hop;
    }

    /** The next piece is late: the middle of the last one goes on, softly. */
    function fill() {
      const last = playing.at(-1);
      if (!last) return;
      const begin = Math.max(due, context.currentTime);
      const seconds = hop - overlap;
      const { gain } = start(last.buffer, begin, overlap, seconds).gain;
      gain.setValueAtTime(0, begin);
      gain.linearRampToValueAtTime(SOFTER, begin + overlap);
      gain.setValueAtTime(SOFTER, begin + seconds - overlap);
      gain.linearRampToValueAtTime(0, begin + seconds);
      due = begin + seconds - overlap;
    }

    async function more(): Promise<void> {
      const piece = next++;
      loading = piece;
      try {
        const buffer = await load(piece);
        if (stopped) {
          if (piece === next) spare = { piece, buffer };
        } else plan(piece, buffer);
      } catch (error) {
        if (!stopped) next = piece;
        retryAt = context.currentTime + RETRY_SECONDS;
        throw error;
      } finally {
        loading = null;
      }
    }

    function tick() {
      if (stopped) return;
      const now = context.currentTime;
      for (const old of playing.filter((p) => p.end < now)) {
        // The very last one is kept in case it has to go on.
        if (playing.length > 1) remove(old);
      }
      const ahead = playing.filter((p) => p.piece !== undefined && p.begin > now).length;
      if (ahead < AHEAD && loading === null && now >= retryAt)
        more().then(tick, () => console.warn('A piece of sound could not be made. Trying again.'));
      if (ahead === 0 && now > due - 1) fill();
    }

    await more();
    // Without a running clock nothing can be added later, so all of it is planned now.
    if ('length' in context)
      while (due < (context.length as number) / context.sampleRate) await more();

    return {
      tick,
      stop(at) {
        stopped = true;
        for (const p of playing) p.source.stop(Math.min(at, p.end));
        // What was planned but will not be heard comes first the next time.
        const unheard = playing.filter((p) => p.piece !== undefined && p.begin >= at);
        const first = unheard[0];
        if (first?.piece !== undefined) spare = { piece: first.piece, buffer: first.buffer };
        next = first?.piece ?? loading ?? next;
      },
      disconnect() {
        stopped = true;
        for (const entry of [...playing]) remove(entry);
      },
    };
  }

  return { play };
}
