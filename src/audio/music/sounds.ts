/** Gets the sounds of an instrument ready: calculated, or read from a file of recorded notes. */
import cafeKit from '../sounds/cafeKit.bin?url';
import cellos from '../sounds/cellos.bin?url';
import chimes from '../sounds/chimes.bin?url';
import contrabass from '../sounds/contrabass.bin?url';
import flute from '../sounds/flute.bin?url';
import grand from '../sounds/grand.bin?url';
import harp from '../sounds/harp.bin?url';
import vibraphone from '../sounds/vibraphone.bin?url';
import violins from '../sounds/violins.bin?url';
import { cafeStandIn, type DrumKit, type Drums, type KitName } from './drums';
import { INSTRUMENT_RATE, type Bank } from './instruments';
import type { Calculated, Instrument, Recorded } from './note';
import { isRecorded, type RecordedBank } from './recorded';
import type { MusicRequest, MusicResult } from './samples';
import type { Sounds } from './strike';
import type { Samples } from './grain';

/** A file holds one instrument, or the strokes of a drum kit. */
export type SoundFile = Exclude<Recorded, 'felt'> | 'cafeKit';

/** The felt piano has no file of its own. */
export const fileFor = (name: Recorded): SoundFile => (name === 'felt' ? 'grand' : name);

/** They come from the app itself, never from elsewhere. */
const FILES: Record<SoundFile, string> = {
  grand,
  harp,
  contrabass,
  cellos,
  flute,
  vibraphone,
  chimes,
  violins,
  cafeKit,
};

/** Who plays when a file is missing or broken: the music must not fall silent. */
export const STAND_IN: Record<Recorded, Calculated> = {
  grand: 'piano',
  harp: 'vibes',
  contrabass: 'upright',
  cellos: 'strings',
  flute: 'vibes',
  felt: 'piano',
  vibraphone: 'vibes',
  chimes: 'vibes',
  violins: 'strings',
};

/** After this the music starts without the file. */
const PATIENCE_MS = 20_000;

export async function fetchRecorded(name: SoundFile): Promise<ArrayBuffer> {
  const answer = await fetch(FILES[name], { signal: AbortSignal.timeout(PATIENCE_MS) });
  if (!answer.ok) throw new Error(`${name}: status ${answer.status}`);
  return answer.arrayBuffer();
}

interface Workshop<Sound> {
  /** Does a thing only once, unless it has failed. */
  once: <T>(key: string, create: () => Promise<T>) => Promise<T>;
  make: <T extends MusicResult>(request: MusicRequest) => Promise<T>;
  load: (name: SoundFile) => Promise<ArrayBuffer>;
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
      const file = await load(fileFor(name));
      const { rate, sounds, pitches } = await make<RecordedBank>({ make: 'recorded', file, felt: name === 'felt' }); // prettier-ignore
      return { plays: name, rate, touches: kept(sounds, rate), pitches };
    });

  // A file that has failed is not remembered, so it is tried again when the music is next started.
  return (name: Instrument): Promise<Sounds<Sound>> =>
    isRecorded(name) ? recorded(name).catch(() => calculated(STAND_IN[name])) : calculated(name);
}

/** The drums as plain samples, because every bar is mixed anew. */
export function drumLoader({ once, make, load }: Pick<Workshop<never>, 'once' | 'make' | 'load'>) {
  const calculated = (kit: 'sticks' | 'brushes') =>
    once(kit, async (): Promise<Drums> => {
      return { rate: INSTRUMENT_RATE, kit: await make<DrumKit>({ make: 'drums', kit }) };
    });
  const cafe = () =>
    once('cafe', async () => make<Drums>({ make: 'cafeKit', file: await load('cafeKit') }));

  return (kit: KitName): Promise<Drums> =>
    kit === 'cafe'
      ? cafe().catch(async () => cafeStandIn(await calculated('sticks')))
      : calculated(kit);
}
