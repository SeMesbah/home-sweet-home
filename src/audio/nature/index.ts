import type { StereoLoops } from '../noise';
import { birds } from './birds';
import { hearth } from './fire';
import { rain } from './rain';
import { stream } from './stream';

export { PIECE } from './dsp';

/** Nothing here goes above 5 kHz on purpose, so this is enough, and it keeps the memory small. */
export const NATURE_RATE = 24_000;

export type NatureKind = 'rain' | 'fire' | 'fireBig' | 'embers' | 'stream' | 'birds';

/** Makes one piece of a sound. Pieces are heard in a row, each lying a little over the one before. */
export type Nature = (sampleRate: number, seed: number, piece: number) => StereoLoops;

export const NATURE: Record<NatureKind, Nature> = {
  rain,
  fire: hearth('fire'),
  fireBig: hearth('fireBig'),
  embers: hearth('embers'),
  stream,
  birds,
};
