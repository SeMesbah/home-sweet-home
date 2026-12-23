import {
  IDLE,
  canExtend,
  extend,
  pause,
  remainingMs,
  resume,
  skip,
  start,
  stop,
  tick,
  type RunningPhase,
  type TimerConfig,
  type TimerResult,
  type TimerState,
} from '../core/timer/timer';

export type Outcome = 'completed' | 'skipped' | 'postponed' | 'stopped' | 'interrupted';

/** One finished phase, with planned and actual length. */
export interface PhaseLog {
  type: RunningPhase;
  round: number;
  startedAt: number;
  endedAt: number;
  plannedMs: number;
  /** Time spent in the phase, without pauses. */
  actualMs: number;
  outcome: Outcome;
}

export interface OpenPhase {
  startedAt: number;
  plannedMs: number;
  pausedAt: number | null;
  pausedMs: number;
}

export interface SavedSession {
  timer: TimerState;
  open: OpenPhase | null;
}

export interface SessionView {
  timer: TimerState;
  remainingSeconds: number;
  canExtend: boolean;
  /** Full length of the open phase, with any minutes added to it. Missing while no session runs. */
  lengthMs?: number;
}

export interface SessionOptions {
  now: () => number;
  config: () => TimerConfig;
  saved?: SavedSession | undefined;
  onChange: (view: SessionView, saved: SavedSession) => void;
  /** `automatic` is false when the change came from a button. */
  onPhase: (phase: RunningPhase, automatic: boolean) => void;
  onInterrupted: () => void;
  onLog: (log: PhaseLog) => void;
}

/** Runs the pure timer against a clock and keeps a log of what really happened. */
export function createSession(options: SessionOptions) {
  const { now, config } = options;
  let timer: TimerState = options.saved?.timer ?? IDLE;
  let open: OpenPhase | null = options.saved?.open ?? null;
  let shownSeconds = -1;

  function view(): SessionView {
    const at = now();
    const left = remainingMs(timer, at);
    const shown = { timer, remainingSeconds: Math.ceil(left / 1000), canExtend: canExtend(timer) };
    if (!open) return shown;
    // Time spent plus time left, so that added minutes count and a changed rhythm does not.
    return { ...shown, lengthMs: (open.pausedAt ?? at) - open.startedAt - open.pausedMs + left };
  }

  function publish() {
    const current = view();
    shownSeconds = current.remainingSeconds;
    options.onChange(current, { timer, open });
  }

  function apply(result: TimerResult, outcome: Outcome, automatic = false) {
    if (result.state === timer) return;
    const before = timer;
    const at = now();
    timer = result.state;
    const started = result.events.find((e) => e.type === 'phaseStarted');
    if (before.phase !== 'idle' && open && (started || timer.phase === 'idle')) {
      // A phase that ran out ended when it was due, even if the computer noticed later.
      const endedAt = automatic ? before.phaseEndsAt : at;
      const pausedMs = open.pausedMs + (open.pausedAt === null ? 0 : endedAt - open.pausedAt);
      options.onLog({
        type: before.phase,
        round: before.round,
        startedAt: open.startedAt,
        endedAt,
        plannedMs: open.plannedMs,
        actualMs: Math.max(0, endedAt - open.startedAt - pausedMs),
        outcome,
      });
      open = null;
    }
    if (started && timer.phase !== 'idle') {
      open = { startedAt: at, plannedMs: timer.phaseEndsAt - at, pausedAt: null, pausedMs: 0 };
    }
    publish();
    if (started) options.onPhase(started.phase, automatic);
  }

  return {
    view,
    start: () => apply(start(config(), now()), 'stopped'),
    stop: () => apply(stop(), 'stopped'),
    skip: () => apply(skip(timer, config(), now()), 'skipped'),
    extend: () => apply(extend(timer, now()), 'postponed'),
    pause() {
      const at = now();
      if (open && open.pausedAt === null) open = { ...open, pausedAt: at };
      apply(pause(timer, at), 'stopped');
    },
    resume() {
      const at = now();
      if (open && open.pausedAt !== null) {
        open = { ...open, pausedMs: open.pausedMs + at - open.pausedAt, pausedAt: null };
      }
      apply(resume(timer, at), 'stopped');
    },
    /** Call on every metronome beat. */
    beat() {
      const result = tick(timer, config(), now());
      const interrupted = result.events.some((e) => e.type === 'interrupted');
      apply(result, interrupted ? 'interrupted' : 'completed', true);
      if (interrupted) options.onInterrupted();
      else if (view().remainingSeconds !== shownSeconds) publish();
    },
  };
}
