import { describe, expect, it } from 'vitest';
import {
  EXTENSION_MS,
  IDLE,
  PRESETS,
  STALE_AFTER_MS,
  canExtend,
  extend,
  pause,
  remainingMs,
  reset,
  resume,
  skip,
  start,
  tick,
  type RunningState,
} from './timer';

const c = PRESETS.classic;
const T0 = 1_000_000;
const begin = () => start(c, T0).state as RunningState;

describe('timer', () => {
  it('runs four rounds, takes a long break, then starts a new set', () => {
    let state = start(c, T0).state;
    const phases: string[] = [state.phase];
    for (let i = 0; i < 8; i++) {
      state = tick(state, c, (state as RunningState).phaseEndsAt).state;
      phases.push(state.phase);
    }
    expect(phases).toEqual([
      'focus',
      'break',
      'focus',
      'break',
      'focus',
      'break',
      'focus',
      'longBreak',
      'focus',
    ]);
    expect((state as RunningState).round).toBe(1);
  });

  it('changes nothing before the end time', () => {
    const s = begin();
    expect(tick(s, c, s.phaseEndsAt - 1)).toEqual({ state: s, events: [] });
  });

  it('gives a full break when the end is noticed late', () => {
    const now = begin().phaseEndsAt + 60_000;
    const r = tick(begin(), c, now);
    expect(r.state).toMatchObject({ phase: 'break', phaseEndsAt: now + c.breakMs });
    expect(r.events).toEqual([{ type: 'phaseStarted', phase: 'break', at: now }]);
  });

  it('returns to idle after a long sleep, but not at exactly ten minutes', () => {
    const end = begin().phaseEndsAt;
    expect(tick(begin(), c, end + STALE_AFTER_MS).state.phase).toBe('break');
    const r = tick(begin(), c, end + STALE_AFTER_MS + 1);
    expect(r.state).toBe(IDLE);
    expect(r.events[0]?.type).toBe('interrupted');
  });

  it('keeps the remaining time through a pause of any length', () => {
    const paused = pause(begin(), T0 + 60_000).state;
    const later = T0 + 5 * 3_600_000;
    expect(tick(paused, c, later).state).toBe(paused);
    expect(remainingMs(resume(paused, later).state, later)).toBe(c.focusMs - 60_000);
  });

  it('allows two extensions across focus and break, then no more', () => {
    const s = begin();
    const once = extend(s, T0).state as RunningState;
    expect(once.phaseEndsAt).toBe(s.phaseEndsAt + EXTENSION_MS);
    const onBreak = tick(once, c, once.phaseEndsAt).state as RunningState;
    const twice = extend(onBreak, once.phaseEndsAt).state as RunningState;
    expect(twice).toMatchObject({ phase: 'focus', round: 1, extensionsUsed: 2 });
    const rest = tick(twice, c, twice.phaseEndsAt).state;
    expect(rest.phase).toBe('break');
    expect(canExtend(rest)).toBe(false);
    expect(extend(rest, twice.phaseEndsAt).state).toBe(rest);
  });

  it('resets the phase to its full length, paused or running', () => {
    const later = T0 + 20 * 60_000;
    const extended = extend(begin(), T0).state;
    const again = reset(extended, c, later);
    expect(again.events).toEqual([]);
    expect(again.state).toEqual({ ...begin(), phaseEndsAt: later + c.focusMs });
    const paused = reset(pause(begin(), T0 + 60_000).state, c, later).state;
    expect(remainingMs(paused, later + 3_600_000)).toBe(c.focusMs);
    expect(reset(IDLE, c, later).state).toBe(IDLE);
    // in a break the two "5 more minutes" do not come back
    const rest = skip(extended, c, T0).state;
    expect(reset(rest, c, later).state).toMatchObject({ phase: 'break', extensionsUsed: 1 });
    expect(remainingMs(reset(rest, c, later).state, later)).toBe(c.breakMs);
  });

  it('restores both extensions in the following focus round', () => {
    const rest = skip(extend(begin(), T0).state, c, T0).state;
    expect(skip(rest, c, T0).state).toMatchObject({ phase: 'focus', round: 2, extensionsUsed: 0 });
  });
});
