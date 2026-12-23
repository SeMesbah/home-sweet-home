import { describe, expect, it } from 'vitest';
import { PRESETS } from '../core/timer/timer';
import { createSession, type PhaseLog, type SavedSession } from './session';

const MIN = 60_000;

function setup(saved?: SavedSession) {
  const seen = {
    logs: [] as PhaseLog[],
    phases: [] as string[],
    changes: 0,
    interrupted: 0,
    saved: undefined as SavedSession | undefined,
  };
  const clock = { t: 1_000_000 };
  const session = createSession({
    now: () => clock.t,
    config: () => PRESETS.classic,
    saved,
    onChange: (_, s) => {
      seen.changes++;
      seen.saved = s;
    },
    onPhase: (phase, automatic) => seen.phases.push(`${phase}:${automatic ? 'auto' : 'button'}`),
    onInterrupted: () => seen.interrupted++,
    onLog: (log) => seen.logs.push(log),
  });
  const wait = (ms: number) => {
    clock.t += ms;
    session.beat();
  };
  return { session, seen, clock, wait };
}

describe('session', () => {
  it('logs finished phases with planned and actual time', () => {
    const { session, seen, wait } = setup();
    session.start();
    wait(25 * MIN + 400);
    wait(5 * MIN);
    expect(seen.phases).toEqual(['focus:button', 'break:auto', 'focus:auto']);
    expect(seen.logs).toMatchObject([
      { type: 'focus', round: 1, plannedMs: 25 * MIN, actualMs: 25 * MIN, outcome: 'completed' },
      { type: 'break', round: 1, plannedMs: 5 * MIN, actualMs: 5 * MIN, outcome: 'completed' },
    ]);
  });

  it('leaves pauses out of the actual time, including stopping while paused', () => {
    const { session, seen, clock, wait } = setup();
    session.start();
    wait(10 * MIN);
    session.pause();
    wait(60 * MIN);
    session.resume();
    wait(2 * MIN);
    session.pause();
    clock.t += 30 * MIN;
    session.stop();
    expect(seen.logs).toMatchObject([{ actualMs: 12 * MIN, outcome: 'stopped' }]);
  });

  it('separates skipped and postponed breaks', () => {
    const { session, seen, wait } = setup();
    session.start();
    wait(25 * MIN);
    session.extend();
    wait(5 * MIN);
    session.skip();
    expect(seen.logs.map((l) => `${l.type}:${l.outcome}`)).toEqual([
      'focus:completed',
      'break:postponed',
      'focus:completed',
      'break:skipped',
    ]);
  });

  it('ends an interrupted phase at its due time', () => {
    const { session, seen, wait } = setup();
    session.start();
    wait(3 * 60 * MIN);
    expect(session.view().timer.phase).toBe('idle');
    expect(seen.interrupted).toBe(1);
    expect(seen.logs).toMatchObject([{ actualMs: 25 * MIN, outcome: 'interrupted' }]);
  });

  it('publishes once per second, not on every beat', () => {
    const { session, seen, wait } = setup();
    session.start();
    const before = seen.changes;
    for (let i = 0; i < 8; i++) wait(250);
    expect(seen.changes - before).toBe(2);
  });

  it('knows the full length of a phase, also after "5 more minutes"', () => {
    const { session, wait } = setup();
    expect(session.view().lengthMs).toBeUndefined();
    session.start();
    wait(22 * MIN);
    expect(session.view().lengthMs).toBe(25 * MIN);
    session.extend();
    expect(session.view().lengthMs).toBe(30 * MIN);
    session.pause();
    wait(10 * MIN);
    session.resume();
    wait(MIN);
    expect(session.view()).toMatchObject({ lengthMs: 30 * MIN, remainingSeconds: 7 * 60 });
  });

  it('keeps the full length of the phase over a reload', () => {
    const first = setup();
    first.session.start();
    first.wait(22 * MIN);
    first.session.extend();
    const second = setup(first.seen.saved);
    second.clock.t = first.clock.t + MIN;
    expect(second.session.view()).toMatchObject({ lengthMs: 30 * MIN, remainingSeconds: 7 * 60 });
  });

  it('continues after a page reload', () => {
    const first = setup();
    first.session.start();
    first.wait(10 * MIN);
    const second = setup(first.seen.saved);
    second.clock.t = first.clock.t;
    second.wait(15 * MIN);
    expect(second.seen.logs).toMatchObject([
      { type: 'focus', actualMs: 25 * MIN, outcome: 'completed' },
    ]);
  });
});
