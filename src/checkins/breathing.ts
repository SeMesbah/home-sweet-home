/** Pacing for cyclic sighing: in through the nose, a short second sip, then a long breath out. */

export const BREATHING_MINUTES = [1, 3, 5] as const;
export type BreathingMinutes = (typeof BREATHING_MINUTES)[number];

export type Stage = 'in' | 'sip' | 'out';

/** `from` and `to` are how full the lungs are, from 0 to 1. */
const STAGES = [
  { stage: 'in', ms: 4000, from: 0, to: 0.8 },
  { stage: 'sip', ms: 1500, from: 0.8, to: 1 },
  { stage: 'out', ms: 6500, from: 1, to: 0 },
] as const;
export const ROUND_MS = STAGES.reduce((sum, s) => sum + s.ms, 0);

export interface Breath {
  stage: Stage;
  /** Changes smoothly. */
  level: number;
  /** Where this stage ends up, for a picture that should not move smoothly. */
  target: number;
  secondsLeft: number;
}

export const breathingDone = (elapsedMs: number, minutes: BreathingMinutes) =>
  elapsedMs >= minutes * 60_000;

/** Depends only on the time since the start, so a slow or sleeping page cannot drift. */
export function breathAt(elapsedMs: number): Omit<Breath, 'secondsLeft'>;
export function breathAt(elapsedMs: number, minutes: BreathingMinutes): Breath;
export function breathAt(elapsedMs: number, minutes: BreathingMinutes = 1): Breath {
  let at = Math.max(0, elapsedMs) % ROUND_MS;
  let current: (typeof STAGES)[number] = STAGES[0];
  for (const stage of STAGES) {
    current = stage;
    if (at < stage.ms) break;
    at -= stage.ms;
  }
  const { stage, ms, from, to } = current;
  const eased = (1 - Math.cos((Math.PI * at) / ms)) / 2;
  return {
    stage,
    level: from + (to - from) * eased,
    target: to,
    secondsLeft: Math.max(0, Math.ceil((minutes * 60_000 - elapsedMs) / 1000)),
  };
}
