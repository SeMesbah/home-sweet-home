/** What a mix is made of, the ready-made presets, and how slider levels become gains. */
import type { NoiseKind } from './noise';

export const CHANNELS = [
  'noise',
  'rain',
  'snow',
  'fire',
  'stream',
  'birds',
  'music',
  'beats',
  'jazz',
  'songs',
] as const;
export type Channel = (typeof CHANNELS)[number];

/** The kinds of rain. Each is a layer of its own, like the kinds of noise. */
export const RAINS = ['rainRoof', 'rainGarden', 'rainSteady'] as const;
export type RainKind = (typeof RAINS)[number];

/** The kinds of fire. Each is a layer of its own, like the kinds of noise. */
export const FIRES = ['fire', 'fireBig', 'embers'] as const;
export type FireKind = (typeof FIRES)[number];

/** The kinds of songs, played on recorded instruments. Each is a layer of its own. */
export const SONGS = ['steadyCalm', 'lofiCafe', 'magicLibrary'] as const;
export type SongKind = (typeof SONGS)[number];

/**
 * Goes up when presets sound different from before. A sound test compares two sounds, so one that
 * began with an older version is ended instead of mixing its ratings with new ones.
 */
export const SOUND_VERSION = 3;

export interface Mix {
  noise: NoiseKind;
  rainKind: RainKind;
  fireKind: FireKind;
  songKind: SongKind;
  /** Slider positions from 0 to 1. */
  levels: Record<Channel, number>;
  pulse: boolean;
}

export type Mood = 'focus' | 'rest';

export const FOCUS_PRESET_IDS = [
  'rainyLibrary',
  'steadyCalm',
  'lofiCafe',
  'magicLibrary',
  'fireside',
  'quietHum',
  'lightJazz',
  'musicOnly',
  'lofiBeats',
  'lateNight',
  'quietSnow',
  'silence',
] as const;
export const REST_PRESET_IDS = [
  'birdsStream',
  'steadyCalm',
  'lofiCafe',
  'magicLibrary',
  'firesideMusic',
  'lofiBeats',
  'lightJazz',
  'lateNight',
  'quietSnow',
  'silence',
] as const;
export type FocusPreset = (typeof FOCUS_PRESET_IDS)[number];
export type RestPreset = (typeof REST_PRESET_IDS)[number];

type Kinds = Pick<Mix, 'noise' | 'rainKind' | 'fireKind' | 'songKind'>;

export type MixChoice<P extends string = string> = Mix & { preset: P | 'custom' };

/** A mix with these levels. Whatever kind is not named is the usual one. */
export function mixOf(
  levels: Partial<Record<Channel, number>>,
  {
    noise = 'brown',
    rainKind = 'rainRoof',
    fireKind = 'fire',
    songKind = 'steadyCalm',
  }: Partial<Kinds> = {},
): Mix {
  return {
    noise,
    rainKind,
    fireKind,
    songKind,
    levels: {
      noise: 0,
      rain: 0,
      snow: 0,
      fire: 0,
      stream: 0,
      birds: 0,
      music: 0,
      beats: 0,
      jazz: 0,
      songs: 0,
      ...levels,
    },
    pulse: false,
  };
}

/** Quieter than every other preset, because stillness is what falling snow sounds like. */
const QUIET_SNOW = mixOf({ snow: 0.75 });

/** The water goes on while the songs rest for two minutes. */
const STEADY_CALM = mixOf({ songs: 1, stream: 0.45 });

/** Nothing under it: the crackle of the record belongs to the music. */
const LOFI_CAFE = mixOf({ songs: 1 }, { songKind: 'lofiCafe' });

const MAGIC_LIBRARY = mixOf({ songs: 1 }, { songKind: 'magicLibrary' });

export const FOCUS_PRESETS: Record<FocusPreset, Mix> = {
  rainyLibrary: mixOf({ rain: 0.9, fire: 0.45, music: 0.75 }),
  steadyCalm: STEADY_CALM,
  lofiCafe: LOFI_CAFE,
  magicLibrary: MAGIC_LIBRARY,
  fireside: mixOf({ fire: 1, music: 0.65 }),
  quietHum: mixOf({ noise: 1 }),
  musicOnly: mixOf({ music: 1 }),
  lofiBeats: mixOf({ beats: 1 }),
  lightJazz: mixOf({ jazz: 1 }),
  // Beats in front, soft rain and embers behind them.
  lateNight: mixOf(
    { beats: 1, rain: 0.5, fire: 0.6 },
    { rainKind: 'rainSteady', fireKind: 'embers' },
  ),
  quietSnow: QUIET_SNOW,
  silence: mixOf({}),
};

export const REST_PRESETS: Record<RestPreset, Mix> = {
  birdsStream: mixOf({ stream: 1, birds: 0.65 }),
  steadyCalm: STEADY_CALM,
  lofiCafe: LOFI_CAFE,
  magicLibrary: MAGIC_LIBRARY,
  firesideMusic: mixOf({ fire: 0.75, music: 0.92 }),
  lofiBeats: mixOf({ beats: 1 }),
  lightJazz: mixOf({ jazz: 1 }),
  lateNight: mixOf(
    { beats: 0.95, rain: 0.5, fire: 0.75 },
    { rainKind: 'rainSteady', fireKind: 'embers' },
  ),
  quietSnow: QUIET_SNOW,
  silence: mixOf({}),
};

export const LAYERS = [
  'white',
  'pink',
  'brown',
  'rainRoof',
  'rainGarden',
  'rainSteady',
  'snow',
  'fire',
  'fireBig',
  'embers',
  'stream',
  'birds',
  'focusMusic',
  'restMusic',
  'beats',
  'jazz',
  ...SONGS,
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
  gains[mix.rainKind] = levels.rain ** 2;
  gains.snow = levels.snow ** 2;
  gains[mix.fireKind] = levels.fire ** 2;
  gains.stream = levels.stream ** 2;
  gains.birds = levels.birds ** 2;
  gains[mood === 'focus' ? 'focusMusic' : 'restMusic'] = levels.music ** 2;
  gains.beats = levels.beats ** 2;
  gains.jazz = levels.jazz ** 2;
  gains[mix.songKind] = levels.songs ** 2;
  const power = LAYERS.reduce((sum, id) => sum + gains[id] ** 2, 0);
  if (power > 1) for (const id of LAYERS) gains[id] /= Math.sqrt(power);
  return gains;
}
