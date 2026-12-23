/** What a mix is made of, the ready-made presets, and how slider levels become gains. */
import type { NoiseKind } from './noise';

export const CHANNELS = ['noise', 'rain', 'fire', 'stream', 'birds', 'music'] as const;
export type Channel = (typeof CHANNELS)[number];

export interface Mix {
  noise: NoiseKind;
  /** Slider positions from 0 to 1. */
  levels: Record<Channel, number>;
  pulse: boolean;
}

export type Mood = 'focus' | 'rest';

export const FOCUS_PRESET_IDS = [
  'rainyLibrary',
  'fireside',
  'quietHum',
  'musicOnly',
  'silence',
] as const;
export const REST_PRESET_IDS = ['birdsStream', 'firesideMusic', 'silence'] as const;
export type FocusPreset = (typeof FOCUS_PRESET_IDS)[number];
export type RestPreset = (typeof REST_PRESET_IDS)[number];

export type MixChoice<P extends string = string> = Mix & { preset: P | 'custom' };

export function mixOf(levels: Partial<Record<Channel, number>>, noise: NoiseKind = 'brown'): Mix {
  return {
    noise,
    levels: { noise: 0, rain: 0, fire: 0, stream: 0, birds: 0, music: 0, ...levels },
    pulse: false,
  };
}

export const FOCUS_PRESETS: Record<FocusPreset, Mix> = {
  rainyLibrary: mixOf({ rain: 0.9, fire: 0.45, music: 0.75 }),
  fireside: mixOf({ fire: 1, music: 0.65 }),
  quietHum: mixOf({ noise: 1 }),
  musicOnly: mixOf({ music: 1 }),
  silence: mixOf({}),
};

export const REST_PRESETS: Record<RestPreset, Mix> = {
  birdsStream: mixOf({ stream: 1, birds: 0.65 }),
  firesideMusic: mixOf({ fire: 0.75, music: 0.92 }),
  silence: mixOf({}),
};

export const LAYERS = [
  'white',
  'pink',
  'brown',
  'rain',
  'fire',
  'stream',
  'birds',
  'focusMusic',
  'restMusic',
] as const;
export type LayerId = (typeof LAYERS)[number];
export type LayerGains = Record<LayerId, number>;

/**
 * Every layer is made at the same loudness, so their powers add. Slider positions are squared to
 * feel even, and a full mix is scaled back so that adding layers never makes it louder than one.
 */
export function layerGains(mix: Mix | null, mood: Mood): LayerGains {
  const gains = Object.fromEntries(LAYERS.map((id) => [id, 0])) as LayerGains;
  if (!mix) return gains;
  const { levels } = mix;
  gains[mix.noise] = levels.noise ** 2;
  gains.rain = levels.rain ** 2;
  gains.fire = levels.fire ** 2;
  gains.stream = levels.stream ** 2;
  gains.birds = levels.birds ** 2;
  gains[mood === 'focus' ? 'focusMusic' : 'restMusic'] = levels.music ** 2;
  const power = LAYERS.reduce((sum, id) => sum + gains[id] ** 2, 0);
  if (power > 1) for (const id of LAYERS) gains[id] /= Math.sqrt(power);
  return gains;
}
