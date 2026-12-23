/** Turns planned notes into sound, a little ahead of time. */
import { PAD_LOOP_SECONDS, type BankKey } from './instruments';
import type { Composer, Note } from './note';

/** How far ahead notes are handed to the sound card, so a slowed-down page never stutters. */
export const LOOKAHEAD_SECONDS = 10;

export interface MusicSounds {
  notes: Partial<Record<BankKey, AudioBuffer>>;
}

export function createPlayer(
  context: BaseAudioContext,
  sounds: MusicSounds,
  compose: Composer,
  output: AudioNode,
) {
  const playing = new Set<AudioBufferSourceNode>();
  let planned = context.currentTime;
  let endsAt = Infinity;

  function play(note: Note) {
    const buffer = sounds.notes[`${note.instrument}:${note.midi}`];
    if (!buffer) return;
    const held = note.instrument === 'pad';
    const source = new AudioBufferSourceNode(context, { buffer, loop: held });
    const gain = new GainNode(context, { gain: 0 });
    const pan = new StereoPannerNode(context, { pan: note.pan });
    const stopAt = note.time + (held ? note.duration : Math.min(note.duration, buffer.duration));
    gain.gain.setValueAtTime(0, note.time);
    gain.gain.linearRampToValueAtTime(note.velocity, note.time + note.attack);
    if (held) {
      const release = Math.min(3, note.duration - note.attack);
      gain.gain.setValueAtTime(note.velocity, stopAt - release);
      gain.gain.linearRampToValueAtTime(0, stopAt);
    }
    source.connect(gain).connect(pan).connect(output);
    source.onended = () => {
      pan.disconnect();
      gain.disconnect();
      source.disconnect();
      playing.delete(source);
    };
    playing.add(source);
    // Notes of the same pitch start at different places in the pad loop.
    source.start(note.time, held ? note.time % PAD_LOOP_SECONDS : 0);
    source.stop(Math.min(stopAt, endsAt));
  }

  return {
    /** Call often: schedules whatever has come within reach. */
    tick(ahead = LOOKAHEAD_SECONDS): void {
      const until = Math.min(context.currentTime + ahead, endsAt);
      // After a long pause the missed notes are left out rather than played all at once.
      const from = Math.max(planned, context.currentTime);
      if (until <= from) return;
      for (const note of compose(from, until)) play(note);
      planned = until;
    },
    /** No sound after this moment. */
    end(at: number): void {
      endsAt = at;
      for (const source of playing) source.stop(at);
    },
    playing: () => playing.size,
  };
}
