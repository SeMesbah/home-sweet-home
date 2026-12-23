import { describe, expect, it } from 'vitest';
import { breathAt, breathingDone, BREATHING_MINUTES, ROUND_MS } from './breathing';
import { answer, followUpDraft, newDraft, toEntry } from './draft';
import { CHECKINS_PER_DAY, planCheckIn } from './schedule';

describe('which breaks get a check-in', () => {
  const seeds = Array.from({ length: 10_000 }, (_, seed) => seed);

  it('picks about half of the breaks, short and long', () => {
    for (const phase of ['break', 'longBreak'] as const) {
      const picked = seeds.filter((seed) => planCheckIn(phase, 1, seed) !== null).length;
      expect(picked / seeds.length).toBeGreaterThan(0.47);
      expect(picked / seeds.length).toBeLessThan(0.53);
    }
  });

  it('never asks during focus or without a session', () => {
    for (const seed of seeds) {
      expect(planCheckIn('focus', 0, seed)).toBeNull();
      expect(planCheckIn('idle', 0, seed)).toBeNull();
    }
  });

  it('stops after four in a day and asks about sleep only in the first', () => {
    let shown = 0;
    const questions = [];
    for (const seed of seeds.slice(0, 200)) {
      const question = planCheckIn('break', shown, seed);
      if (question === null) continue;
      questions.push(question);
      shown++;
    }
    expect(shown).toBe(CHECKINS_PER_DAY);
    expect(questions.filter((q) => q === 'sleep')).toEqual(['sleep']);
    expect(questions[0]).toBe('sleep');
  });

  it('rotates through the other questions', () => {
    const asked = new Set(seeds.map((seed) => planCheckIn('break', 2, seed)));
    expect(asked).toEqual(new Set([null, 'focus', 'tension', 'caffeine', 'topic']));
  });
});

describe('answering', () => {
  it('goes one question at a time and stores nothing before anxiety', () => {
    let draft = newDraft('topic');
    expect(toEntry(draft)).toBeNull();
    draft = answer(draft, 6);
    expect(toEntry(draft)).toMatchObject({ anxiety: 6, energy: null, extra: null });
    draft = answer(answer(draft, 2), 'money');
    expect(draft.step).toBe('note');
    expect(toEntry({ ...draft, note: 'x' })).toEqual({
      moment: 'breakStart',
      pairId: null,
      anxiety: 6,
      energy: 2,
      extra: { kind: 'topic', value: 'money' },
      note: 'x',
    });
    expect(followUpDraft('a').pairId).toBe('a');
  });
});

describe('breathing pace', () => {
  it('breathes in, sips, then breathes out longer, about every 12 seconds', () => {
    expect(ROUND_MS).toBeGreaterThanOrEqual(10_000);
    expect(ROUND_MS).toBeLessThanOrEqual(12_000);
    expect(breathAt(0)).toMatchObject({ stage: 'in', level: 0 });
    expect(breathAt(2000).level).toBeCloseTo(0.4);
    expect(breathAt(4000)).toMatchObject({ stage: 'sip', level: 0.8 });
    expect(breathAt(5500)).toMatchObject({ stage: 'out', level: 1 });
    expect(breathAt(ROUND_MS - 1).level).toBeLessThan(0.01);
    expect(breathAt(ROUND_MS * 3 + 4000).stage).toBe('sip');
  });

  it('never jumps', () => {
    for (let ms = 0; ms < ROUND_MS * 2; ms += 100) {
      expect(Math.abs(breathAt(ms + 100).level - breathAt(ms).level)).toBeLessThan(0.11);
    }
  });

  it('ends after 1, 3 or 5 minutes on a full round', () => {
    for (const minutes of BREATHING_MINUTES) {
      expect((minutes * 60_000) % ROUND_MS).toBe(0);
      expect(breathingDone(minutes * 60_000 - 1, minutes)).toBe(false);
      expect(breathingDone(minutes * 60_000, minutes)).toBe(true);
    }
    expect(breathAt(1000, 3).secondsLeft).toBe(179);
  });
});
