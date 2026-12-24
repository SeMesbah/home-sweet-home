/** What the music needs prepared before it can play, one request for each part of it. */
import { INSTRUMENT_RATE, instrumentBank, reverbImpulse, type Bank } from './instruments';
import { drumKit, type DrumKit } from './drums';
import type { StereoLoops } from '../noise';
import type { Instrument } from './note';

export type MusicRequest =
  | { make: 'instrument'; instrument: Instrument }
  | { make: 'drums' }
  // A convolver only takes a room at the rate of its own context.
  | { make: 'room'; sampleRate: number };

export type MusicResult = Bank | DrumKit | StereoLoops;

/** One fixed room: another one would colour held notes differently and shift the loudness. */
const ROOM_SEED = 4;

export function prepareMusic(request: MusicRequest): MusicResult {
  if (request.make === 'instrument') return instrumentBank(request.instrument, INSTRUMENT_RATE);
  if (request.make === 'drums') return drumKit(INSTRUMENT_RATE);
  return reverbImpulse(request.sampleRate, ROOM_SEED);
}
