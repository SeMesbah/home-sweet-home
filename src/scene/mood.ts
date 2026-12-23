export type Mood = 'idle' | 'focus' | 'rest';

/** What the picture has to show. */
export interface SceneState {
  mood: Mood;
  /** Reduced motion: still figures and lights. */
  calm: boolean;
  /** The last minute of focus. */
  endingSoon: boolean;
  raining: boolean;
  /** Sound is playing, so the jukebox is lit. */
  music: boolean;
  /** How full the lungs are during guided breathing, from 0 to 1. The fire follows it. */
  breath?: number | undefined;
}

/** Size of the picture in real pixels. It is enlarged without smoothing, which gives the chunky look. */
export const SCENE = { width: 320, height: 180 };
