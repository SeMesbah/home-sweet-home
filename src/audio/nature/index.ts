import type { StereoLoops } from '../noise';
import { birds } from './birds';
import { fire } from './fire';
import { rain } from './rain';
import { stream } from './stream';

/** Enough for every sound here, and two thirds of the memory of the output rate. */
export const NATURE_RATE = 32_000;

/** Each layer is a few loops of unequal length, so that together they do not audibly repeat. */
export const NATURE: Record<
  'rain' | 'fire' | 'stream' | 'birds',
  (sampleRate: number, seed: number) => StereoLoops[]
> = { rain, fire, stream, birds };

export type NatureKind = keyof typeof NATURE;
