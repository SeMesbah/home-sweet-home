export type Mood = 'idle' | 'focus' | 'rest';

export const TIMES = ['dawn', 'day', 'sunset', 'night'] as const;
export type TimeOfDay = (typeof TIMES)[number];

export const WEATHERS = ['clear', 'rain', 'snow'] as const;
export type Weather = (typeof WEATHERS)[number];

/** What it is like around the house. The page decides it, the scene only draws it. */
export interface Outside {
  time: TimeOfDay;
  weather: Weather;
}

/** What the picture has to show. */
export interface SceneState {
  mood: Mood;
  /** Reduced motion: still figures and lights. */
  calm: boolean;
  /** The last minute of focus. */
  endingSoon: boolean;
  outside: Outside;
  /** Sound is playing, so the jukebox is lit. */
  music: boolean;
  /** The sounds for a late night are playing: the house is darker and they are sleepy. */
  lateNight: boolean;
  /** How full the lungs are during guided breathing, from 0 to 1. The fire follows it. */
  breath?: number | undefined;
}
