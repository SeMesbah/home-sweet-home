/** Gets the sounds of an instrument ready: calculated, or read from a file of recorded notes. */
import cellos from '../sounds/cellos.bin?url';
import contrabass from '../sounds/contrabass.bin?url';
import flute from '../sounds/flute.bin?url';
import grand from '../sounds/grand.bin?url';
import harp from '../sounds/harp.bin?url';
import { INSTRUMENT_RATE, type Bank } from './instruments';
import type { Calculated, Instrument, Recorded } from './note';
import { isRecorded, type RecordedBank } from './recorded';
import type { MusicRequest, MusicResult } from './samples';
import type { Sounds } from './strike';
import type { Samples } from './grain';

/** They come from the app itself, never from elsewhere. */
const FILES: Record<Recorded, string> = { grand, harp, contrabass, cellos, flute };

/** Who plays when a file is missing or broken: the music must not fall silent. */
export const STAND_IN: Record<Recorded, Calculated> = {
  grand: 'piano',
  harp: 'vibes',
  contrabass: 'upright',
  cellos: 'strings',
  flute: 'vibes',
};

/** After this the music starts without the file. */
const PATIENCE_MS = 20_000;

export async function fetchRecorded(instrument: Recorded): Promise<ArrayBuffer> {
  const answer = await fetch(FILES[instrument], { signal: AbortSignal.timeout(PATIENCE_MS) });
  if (!answer.ok) throw new Error(`${instrument}: status ${answer.status}`);
  return answer.arrayBuffer();
}

interface Workshop<Sound> {
  /** Does a thing only once, unless it has failed. */
  once: <T>(key: string, create: () => Promise<T>) => Promise<T>;
  make: <T extends MusicResult>(request: MusicRequest) => Promise<T>;
  load: (instrument: Recorded) => Promise<ArrayBuffer>;
  /** Turns samples into what the player needs. */
  keep: (samples: Samples, rate: number) => Sound;
}

export function soundLoader<Sound>({ once, make, load, keep }: Workshop<Sound>) {
  const kept = (bank: Bank, rate: number) =>
    bank.map((pitches) => pitches.map((samples) => keep(samples, rate)));

  const calculated = (name: Calculated) =>
    once(`instrument ${name}`, async (): Promise<Sounds<Sound>> => {
      const bank = await make<Bank>({ make: 'instrument', instrument: name });
      return { plays: name, rate: INSTRUMENT_RATE, touches: kept(bank, INSTRUMENT_RATE) };
    });

  const recorded = (name: Recorded) =>
    once(`instrument ${name}`, async (): Promise<Sounds<Sound>> => {
      const file = await load(name);
      const { rate, sounds, pitches } = await make<RecordedBank>({ make: 'recorded', file });
      return { plays: name, rate, touches: kept(sounds, rate), pitches };
    });

  // A file that has failed is not remembered, so it is tried again when the music is next started.
  return (name: Instrument): Promise<Sounds<Sound>> =>
    isRecorded(name) ? recorded(name).catch(() => calculated(STAND_IN[name])) : calculated(name);
}
