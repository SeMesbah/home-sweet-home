/** Turns planned notes into sound, a little ahead of time. */
import { drumBar, type DrumBar, type DrumKit } from './drums';
import { INSTRUMENT_RATE } from './instruments';
import type { StereoLoops } from '../noise';
import type { Composer, Instrument, Note } from './note';
import { choose, easedIn, mixStrike, type Sounds } from './strike';

export interface MusicSounds {
  notes: Partial<Record<Instrument, Sounds<AudioBuffer>>>;
  drums?: DrumKit;
}

export interface Score {
  notes: Composer;
  bars?: (from: number, to: number) => DrumBar[];
}

const GRID = 1 / 16;

/** Places between left and right. Notes share them, so that a note costs only two audio nodes. */
const PLACES = 0.2;

export function createPlayer(
  context: BaseAudioContext,
  sounds: MusicSounds,
  score: Score,
  output: AudioNode,
  /** Whole seconds of the piece that were heard before. It goes on from there. */
  heard = 0,
) {
  const playing = new Set<AudioBufferSourceNode>();
  const places = new Map<number, StereoPannerNode>();
  let planned = context.currentTime;
  let endsAt = Infinity;
  // The piece starts on the grid of the focus pulse.
  const offset = Math.ceil(context.currentTime / GRID) * GRID - heard;

  function placeFor(pan: number): StereoPannerNode {
    const at = Math.round(pan / PLACES);
    let place = places.get(at);
    if (!place) {
      place = new StereoPannerNode(context, { pan: at * PLACES });
      place.connect(output);
      places.set(at, place);
    }
    return place;
  }

  function start(
    source: AudioBufferSourceNode,
    gain: GainNode,
    at: number,
    from: number,
    stopAt: number,
  ) {
    // prettier-ignore
    source.connect(gain);
    source.onended = () => {
      gain.disconnect();
      source.disconnect();
      playing.delete(source);
    };
    playing.add(source);
    source.start(at, from);
    source.stop(Math.min(stopAt, endsAt));
  }

  function play(planned: Note) {
    const bank = sounds.notes[planned.instrument];
    const found = choose(planned, bank);
    if (!bank || !found) return;
    const { sound: buffer, rate, held } = found;
    const note = easedIn(planned, bank);
    const source = new AudioBufferSourceNode(context, { buffer, loop: held, playbackRate: rate });
    const gain = new GainNode(context, { gain: 0 });
    const rings = held ? Infinity : buffer.duration / rate;
    const stopAt = note.time + Math.min(note.duration, rings);
    gain.gain.setValueAtTime(0, note.time);
    gain.gain.linearRampToValueAtTime(note.velocity, note.time + note.attack);
    // What rings out by itself needs no hand to stop it.
    if (note.duration < rings) {
      gain.gain.setValueAtTime(note.velocity, stopAt - note.release);
      gain.gain.linearRampToValueAtTime(0, stopAt);
    }
    gain.connect(placeFor(note.pan));
    // Held notes of the same pitch start at different places in their loop.
    start(source, gain, note.time, held ? (note.time * rate) % buffer.duration : 0, stopAt);
  }

  /** A whole chord as one sound: it costs two audio nodes instead of ten. */
  function playStrike(chord: Note[]) {
    // A loop that stands in for a recorded string cannot be mixed in, it is played by itself.
    const bankOf = (instrument: Instrument) => sounds.notes[instrument];
    const alone = chord.filter((note) => choose(note, bankOf(note.instrument))?.held);
    alone.forEach(play);
    if (alone.length === chord.length) return;
    const { begin, rate, ...both } = mixStrike(chord, bankOf, (buffer) => buffer.getChannelData(0));
    playStereo(both, begin, rate);
  }

  function playBar(kit: DrumKit, bar: DrumBar) {
    playStereo(drumBar(kit, bar, INSTRUMENT_RATE), bar.time, INSTRUMENT_RATE);
  }

  function playStereo({ left, right }: StereoLoops, at: number, rate: number) {
    const buffer = context.createBuffer(2, left.length, rate);
    buffer.copyToChannel(left, 0);
    buffer.copyToChannel(right, 1);
    const gain = new GainNode(context);
    gain.connect(output);
    start(new AudioBufferSourceNode(context, { buffer }), gain, at, 0, at + buffer.duration); // prettier-ignore
  }

  return {
    /** Call often: hands the sound card all that begins within `ahead` seconds, so a slow page never stutters. */
    tick(ahead: number): void {
      const until = Math.min(context.currentTime + ahead, endsAt);
      // After a long pause the missed notes are left out rather than played all at once.
      const from = Math.max(planned, context.currentTime);
      if (until <= from) return;
      const [first, last] = [from - offset, until - offset];
      const strikes = new Map<number, Note[]>();
      for (const early of score.notes(first, last)) {
        const note = { ...early, time: early.time + offset };
        if (note.strike === undefined) play(note);
        else strikes.set(note.strike, [...(strikes.get(note.strike) ?? []), note]);
      }
      for (const notes of strikes.values()) playStrike(notes);
      if (sounds.drums && score.bars)
        for (const bar of score.bars(first, last))
          playBar(sounds.drums, { ...bar, time: bar.time + offset });
      planned = until;
    },
    /** No sound after this moment. */
    end(at: number): void {
      endsAt = at;
      for (const source of playing) source.stop(at);
    },
    /** Whole seconds of the piece that will have been heard at that time. */
    heardAt: (at: number) => Math.max(heard, Math.ceil(at - offset)),
    disconnect(): void {
      for (const place of places.values()) place.disconnect();
      places.clear();
    },
    playing: () => playing.size,
  };
}
