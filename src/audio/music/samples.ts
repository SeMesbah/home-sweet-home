/** What the music needs prepared before it can play, one request for each part of it. */
import { INSTRUMENT_RATE, instrumentBank, reverbImpulse, type Bank } from './instruments';
import { felted } from './felt';
import { brushKit, cafeKit, drumKit, type DrumKit, type Drums } from './drums';
import type { StereoLoops } from '../noise';
import type { Calculated } from './note';
import { readRecorded, type RecordedBank } from './recorded';

export type MusicRequest =
  | { make: 'instrument'; instrument: Calculated }
  /** Unpacks a file of recorded notes, and puts felt before the strings if asked to. */
  | { make: 'recorded'; file: ArrayBuffer; felt?: boolean }
  | { make: 'drums'; kit: 'sticks' | 'brushes' }
  /** Unpacks the file of the café's drums. */
  | { make: 'cafeKit'; file: ArrayBuffer }
  // A convolver only takes a room at the rate of its own context.
  | { make: 'room'; sampleRate: number };

export type MusicResult = Bank | RecordedBank | DrumKit | Drums | StereoLoops;

/** One fixed room: another one would colour held notes differently and shift the loudness. */
const ROOM_SEED = 4;

export function prepareMusic(request: MusicRequest): MusicResult {
  if (request.make === 'instrument') return instrumentBank(request.instrument, INSTRUMENT_RATE);
  if (request.make === 'recorded') {
    const bank = readRecorded(request.file);
    return request.felt ? felted(bank) : bank;
  }
  if (request.make === 'cafeKit') return cafeKit(readRecorded(request.file));
  if (request.make === 'drums')
    return request.kit === 'brushes' ? brushKit(INSTRUMENT_RATE) : drumKit(INSTRUMENT_RATE);
  return reverbImpulse(request.sampleRate, ROOM_SEED);
}
