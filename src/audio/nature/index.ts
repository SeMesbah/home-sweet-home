import type { StereoLoops } from '../noise';
import { birds } from './birds';
import { hearth } from './fire';
import { rainGarden, rainRoof, rainSteady } from './rain';
import { snow } from './snow';
import { stream } from './stream';

export { PIECE } from './dsp';

/** Fire, water and birds stay well below half of this, and it keeps the memory small. */
export const NATURE_RATE = 24_000;
/** Drops of rain are brighter and shorter. They sound as approved only at this rate. */
const RAIN_RATE = 48_000;

export type NatureKind =
  | 'rainRoof'
  | 'rainGarden'
  | 'rainSteady'
  | 'snow'
  | 'fire'
  | 'fireBig'
  | 'embers'
  | 'stream'
  | 'birds';

/** Samples per second at which a sound is made and played. */
export const rateOf = (kind: NatureKind) => (kind.startsWith('rain') ? RAIN_RATE : NATURE_RATE);

/** Makes one piece of a sound. Pieces are heard in a row, each lying a little over the one before. */
export type Nature = (sampleRate: number, seed: number, piece: number) => StereoLoops;

export const NATURE: Record<NatureKind, Nature> = {
  rainRoof,
  rainGarden,
  rainSteady,
  snow,
  fire: hearth('fire'),
  fireBig: hearth('fireBig'),
  embers: hearth('embers'),
  stream,
  birds,
};
