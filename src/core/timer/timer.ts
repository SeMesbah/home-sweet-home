/** Pure focus/break timer. It stores when a phase ends and never counts ticks. */

export type RunningPhase = 'focus' | 'break' | 'longBreak';

export interface TimerConfig {
  focusMs: number;
  breakMs: number;
  longBreakMs: number;
  roundsBeforeLongBreak: number;
}

export interface IdleState {
  phase: 'idle';
}

export interface RunningState {
  phase: RunningPhase;
  /** Focus round in the current set, starting at 1. */
  round: number;
  phaseEndsAt: number;
  /** Time left when paused, or null while running. */
  pausedRemainingMs: number | null;
  /** "5 more minutes" uses since the last completed break. */
  extensionsUsed: number;
}

export type TimerState = IdleState | RunningState;

export type TimerEvent =
  | { type: 'phaseStarted'; phase: RunningPhase; at: number }
  | { type: 'interrupted'; phase: RunningPhase; at: number };

export interface TimerResult {
  state: TimerState;
  events: TimerEvent[];
}

const MINUTE = 60_000;
export const EXTENSION_MS = 5 * MINUTE;
export const MAX_EXTENSIONS = 2;
export const STALE_AFTER_MS = 10 * MINUTE;

export const PRESETS = {
  classic: {
    focusMs: 25 * MINUTE,
    breakMs: 5 * MINUTE,
    longBreakMs: 15 * MINUTE,
    roundsBeforeLongBreak: 4,
  },
  deep: {
    focusMs: 50 * MINUTE,
    breakMs: 10 * MINUTE,
    longBreakMs: 20 * MINUTE,
    roundsBeforeLongBreak: 4,
  },
} as const satisfies Record<string, TimerConfig>;

export const IDLE: IdleState = { phase: 'idle' };

const same = (state: TimerState): TimerResult => ({ state, events: [] });

function durationOf(phase: RunningPhase, config: TimerConfig): number {
  if (phase === 'focus') return config.focusMs;
  return phase === 'break' ? config.breakMs : config.longBreakMs;
}

function enter(phase: RunningPhase, round: number, config: TimerConfig, now: number): TimerResult {
  return {
    state: {
      phase,
      round,
      phaseEndsAt: now + durationOf(phase, config),
      pausedRemainingMs: null,
      extensionsUsed: 0,
    },
    events: [{ type: 'phaseStarted', phase, at: now }],
  };
}

function next(state: RunningState, config: TimerConfig, now: number): TimerResult {
  if (state.phase === 'break') return enter('focus', state.round + 1, config, now);
  if (state.phase === 'longBreak') return enter('focus', 1, config, now);
  const phase = state.round >= config.roundsBeforeLongBreak ? 'longBreak' : 'break';
  const result = enter(phase, state.round, config, now);
  // Carried into the break so that extending from there still counts toward the limit.
  return {
    ...result,
    state: { ...(result.state as RunningState), extensionsUsed: state.extensionsUsed },
  };
}

export function start(config: TimerConfig, now: number): TimerResult {
  return enter('focus', 1, config, now);
}

export function stop(): TimerResult {
  return same(IDLE);
}

/** Call often. Late calls are safe: the following phase always gets its full length. */
export function tick(state: TimerState, config: TimerConfig, now: number): TimerResult {
  if (state.phase === 'idle' || state.pausedRemainingMs !== null || now < state.phaseEndsAt) {
    return same(state);
  }
  if (now - state.phaseEndsAt > STALE_AFTER_MS) {
    return { state: IDLE, events: [{ type: 'interrupted', phase: state.phase, at: now }] };
  }
  return next(state, config, now);
}

export function skip(state: TimerState, config: TimerConfig, now: number): TimerResult {
  return state.phase === 'idle' ? same(state) : next(state, config, now);
}

export function remainingMs(state: TimerState, now: number): number {
  if (state.phase === 'idle') return 0;
  return state.pausedRemainingMs ?? Math.max(0, state.phaseEndsAt - now);
}

export function pause(state: TimerState, now: number): TimerResult {
  if (state.phase === 'idle' || state.pausedRemainingMs !== null) return same(state);
  return same({ ...state, pausedRemainingMs: remainingMs(state, now) });
}

export function resume(state: TimerState, now: number): TimerResult {
  if (state.phase === 'idle' || state.pausedRemainingMs === null) return same(state);
  return same({ ...state, phaseEndsAt: now + state.pausedRemainingMs, pausedRemainingMs: null });
}

/**
 * The same phase of the same round from its beginning. It goes on running, or stays paused. Nothing
 * starts, so there is no event. A break keeps its uses of "5 more minutes", or the limit would be lost.
 */
export function reset(state: TimerState, config: TimerConfig, now: number): TimerResult {
  if (state.phase === 'idle') return same(state);
  const length = durationOf(state.phase, config);
  return same({
    ...state,
    phaseEndsAt: now + length,
    pausedRemainingMs: state.pausedRemainingMs === null ? null : length,
    extensionsUsed: state.phase === 'focus' ? 0 : state.extensionsUsed,
  });
}

export function canExtend(state: TimerState): boolean {
  return (
    state.phase !== 'idle' &&
    state.pausedRemainingMs === null &&
    state.extensionsUsed < MAX_EXTENSIONS
  );
}

/** "5 more minutes": lengthens focus, or returns from a break that just began. */
export function extend(state: TimerState, now: number): TimerResult {
  if (state.phase === 'idle' || !canExtend(state)) return same(state);
  const extensionsUsed = state.extensionsUsed + 1;
  if (state.phase === 'focus') {
    return same({ ...state, phaseEndsAt: state.phaseEndsAt + EXTENSION_MS, extensionsUsed });
  }
  return {
    state: { ...state, phase: 'focus', phaseEndsAt: now + EXTENSION_MS, extensionsUsed },
    events: [{ type: 'phaseStarted', phase: 'focus', at: now }],
  };
}
