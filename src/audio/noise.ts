import { seededRandom } from '../core/random';
import { applyBiquad, lowpass } from './filters';
import { loudness } from './loudness';

export type NoiseKind = 'white' | 'pink' | 'brown';

export interface StereoLoops {
  left: Float32Array<ArrayBuffer>;
  right: Float32Array<ArrayBuffer>;
}

export const TARGET_LUFS = -23;
const SOFT_CUT_HZ = 8000;
const SEAM_SECONDS = 0.5;
const SETTLE_SECONDS = 0.5;

function rawNoise(kind: NoiseKind, length: number, sampleRate: number, random: () => number) {
  const out = new Float32Array(length);
  if (kind === 'white') {
    for (let i = 0; i < length; i++) out[i] = random() * 2 - 1;
  } else if (kind === 'brown') {
    // Running sum of white noise. The small leak keeps it centred below about 20 Hz.
    const keep = 1 - (2 * Math.PI * 20) / sampleRate;
    let y = 0;
    for (let i = 0; i < length; i++) {
      y = y * keep + (random() * 2 - 1) * 0.02;
      out[i] = y;
    }
  } else {
    // Paul Kellet's pink noise filter.
    let b0 = 0,
      b1 = 0,
      b2 = 0,
      b3 = 0,
      b4 = 0,
      b5 = 0,
      b6 = 0;
    for (let i = 0; i < length; i++) {
      const w = random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.016898;
      out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
  }
  return out;
}

/** Noise whose end flows into its start, so it can loop without a click. */
export function noiseLoop(kind: NoiseKind, seconds: number, sampleRate: number, seed: number) {
  const length = Math.round(seconds * sampleRate);
  const seam = Math.round(SEAM_SECONDS * sampleRate);
  const settle = Math.round(SETTLE_SECONDS * sampleRate);
  const raw = rawNoise(kind, settle + length + seam, sampleRate, seededRandom(seed));
  const source = applyBiquad(raw, lowpass(SOFT_CUT_HZ, sampleRate)).subarray(settle);
  const loop = source.slice(0, length);
  for (let i = 0; i < seam; i++) {
    const angle = ((i / seam) * Math.PI) / 2;
    loop[i] = (source[i] ?? 0) * Math.sin(angle) + (source[length + i] ?? 0) * Math.cos(angle);
  }
  return loop;
}

/** Seconds from one piece of noise to the next, and how long each lies over the one after it. */
export const NOISE_PIECE = { hop: 18, overlap: 2 };

const gains = new Map<string, number>();

/** The gain that brings a kind of noise to the common loudness. It is the same for every piece. */
function matchedGain(kind: NoiseKind, sampleRate: number): number {
  const key = `${kind} ${sampleRate}`;
  let gain = gains.get(key);
  if (gain === undefined) {
    const sides = [1, 2].map((seed) => noiseLoop(kind, 20, sampleRate, seed));
    gain = 10 ** ((TARGET_LUFS - loudness(sides, sampleRate)) / 20);
    gains.set(key, gain);
  }
  return gain;
}

/** One piece of endless noise. Its edges fade so that two pieces over each other keep the power. */
export function noisePiece(
  kind: NoiseKind,
  sampleRate: number,
  seed: number,
  piece: number,
): StereoLoops {
  const { hop, overlap } = NOISE_PIECE;
  const gain = matchedGain(kind, sampleRate);
  const fade = Math.round(overlap * sampleRate);
  const [left, right] = [0, 1].map((side) => {
    const out = noiseLoop(kind, hop + overlap, sampleRate, 2 * seed + side + piece * 200_003);
    for (let i = 0; i < out.length; i++) {
      const edge = Math.min(1, i / fade, (out.length - i) / fade);
      out[i] = (out[i] as number) * gain * (edge < 1 ? Math.sin((edge * Math.PI) / 2) : 1);
    }
    return out;
  }) as [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>];
  return { left, right };
}
