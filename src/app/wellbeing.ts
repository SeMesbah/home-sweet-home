/** Check-ins and the breathing flow. Both windows show what is held here, so they stay in step. */
import { breathingDone, type BreathingMinutes } from '../checkins/breathing';
import {
  answer,
  followUpDraft,
  HIGH_ANXIETY,
  newDraft,
  toEntry,
  type Draft,
  type Topic,
} from '../checkins/draft';
import { FOLLOW_UP_SECONDS, planCheckIn } from '../checkins/schedule';
import type { TimerState } from '../core/timer/timer';
import type { NewCheckIn, NookDatabase } from '../data/db';
import { countShown, shownToday } from './checkInCount';

export type Breather =
  | {
      step: 'breathing';
      /** `break` is the calm offer in a long break: no pause and no log. */
      from: 'anxious' | 'break';
      minutes: BreathingMinutes;
      startedAt: number;
      /** The log that a rating after this breathing follows up. */
      pairId: string | null;
    }
  | { step: 'log'; anxiety: number | null; note: string }
  | { step: 'offer'; logId: string | null; note: string }
  | { step: 'rerate'; pairId: string };

export interface WellbeingState {
  checkIn: Draft | null;
  breather: Breather | null;
  offerSupport: boolean;
}

export const NO_WELLBEING: WellbeingState = { checkIn: null, breather: null, offerSupport: false };

interface Options {
  db: NookDatabase;
  get: () => WellbeingState & {
    view: { timer: TimerState; remainingSeconds: number };
    settings: { checkIns: boolean };
  };
  set: (change: Partial<WellbeingState>) => void;
  notSaved: () => void;
  pause: () => void;
}

const bare = { energy: null, extra: null, note: '' };

export function createWellbeing({ db, get, set, notSaved, pause }: Options) {
  let phaseNumber = 0;
  /** The finished check-in of this break that still gets its "And now?". */
  let toFollowUp: string | null = null;

  async function save(entry: NewCheckIn) {
    try {
      return (await db.addCheckIn(entry, Date.now())).id;
    } catch {
      notSaved();
      return null;
    }
  }

  /** `finished` means the last question was reached. */
  function closeCheckIn(finished: boolean) {
    const { checkIn, view } = get();
    if (!checkIn) return;
    set({ checkIn: null });
    const entry = checkIn.step === 'followUp' ? null : toEntry(checkIn);
    if (!entry) return;
    const phase = phaseNumber;
    const early = view.remainingSeconds > FOLLOW_UP_SECONDS;
    void save(entry).then((id) => {
      if (finished && early && phase === phaseNumber) toFollowUp = id;
    });
  }

  function breathe(
    from: 'anxious' | 'break',
    minutes: BreathingMinutes,
    pairId: string | null = null,
  ) {
    set({ breather: { step: 'breathing', from, minutes, startedAt: Date.now(), pairId } });
  }

  const offer = (logId: string | null, note = '') =>
    set({ breather: { step: 'offer', logId, note } });

  function finishBreathing() {
    const { breather } = get();
    if (breather?.step !== 'breathing') return;
    if (breather.from === 'break') set({ breather: null });
    else if (breather.pairId) set({ breather: { step: 'rerate', pairId: breather.pairId } });
    else set({ breather: { step: 'log', anxiety: null, note: '' } });
  }

  const support = (anxiety: number) => {
    if (anxiety >= HIGH_ANXIETY) set({ offerSupport: true });
  };

  return {
    closeCheckIn,

    /** After a reload: the question that was open, with the support its rating had called for. */
    restore(draft: Draft) {
      set({ checkIn: draft });
      if (draft.anxiety !== null) support(draft.anxiety);
    },

    /** `quiet` breaks, such as those that ask about a sound test, get no check-in. */
    phaseStarted(phase: TimerState['phase'], quiet: boolean) {
      phaseNumber++;
      toFollowUp = null;
      if (phase === 'focus') {
        closeCheckIn(false);
        set({ breather: null, offerSupport: false });
        return;
      }
      if (quiet || !get().settings.checkIns || get().breather) return;
      const now = Date.now();
      const [seed = 0] = crypto.getRandomValues(new Uint32Array(1));
      const question = planCheckIn(phase, shownToday(now), seed);
      if (!question) return;
      countShown(now);
      set({ checkIn: newDraft(question) });
    },

    ended() {
      closeCheckIn(false);
      phaseNumber++;
      toFollowUp = null;
      set({ breather: null, offerSupport: false });
    },

    beat() {
      const { breather, checkIn, settings, view } = get();
      if (breather?.step === 'breathing') {
        if (breathingDone(Date.now() - breather.startedAt, breather.minutes)) finishBreathing();
        return;
      }
      const { timer, remainingSeconds } = view;
      const resting = timer.phase === 'break' || timer.phase === 'longBreak';
      if (!toFollowUp || checkIn || breather || !settings.checkIns || !resting) return;
      if (timer.pausedRemainingMs !== null || remainingSeconds > FOLLOW_UP_SECONDS) return;
      set({ checkIn: followUpDraft(toFollowUp) });
      toFollowUp = null;
    },

    answer(value: number | Topic) {
      const { checkIn } = get();
      if (!checkIn) return;
      if (checkIn.step === 'anxiety' || checkIn.step === 'followUp') support(value as number);
      if (checkIn.step !== 'followUp') {
        set({ checkIn: answer(checkIn, value) });
        return;
      }
      set({ checkIn: null });
      void save({
        ...bare,
        moment: 'breakEnd',
        pairId: checkIn.pairId,
        anxiety: value as number,
      });
    },
    typeNote(note: string) {
      const { checkIn, breather } = get();
      if (checkIn) set({ checkIn: { ...checkIn, note } });
      else if (breather?.step === 'log') set({ breather: { ...breather, note } });
    },
    /** "Done" and "Skip" both keep what was answered. */
    finishCheckIn: () => closeCheckIn(get().checkIn?.step === 'note'),

    anxious() {
      closeCheckIn(false);
      pause();
      set({ offerSupport: false });
      breathe('anxious', 1);
    },
    breatheInBreak() {
      closeCheckIn(false);
      breathe('break', 1);
    },
    breathingMinutes(minutes: BreathingMinutes) {
      const { breather } = get();
      if (breather?.step === 'breathing') breathe(breather.from, minutes, breather.pairId);
    },
    finishBreathing,
    pickAnxiety(anxiety: number) {
      const { breather } = get();
      if (breather?.step !== 'log') return;
      support(anxiety);
      set({ breather: { ...breather, anxiety } });
    },
    saveLog() {
      const { breather } = get();
      if (breather?.step !== 'log' || breather.anxiety === null) return;
      const { anxiety, note } = breather;
      offer(null, note);
      void save({ ...bare, moment: 'anxious', pairId: null, anxiety, note }).then((id) => {
        if (get().breather?.step === 'offer') offer(id, note);
      });
    },
    skipLog: () => offer(null),
    breatheAgain() {
      const { breather } = get();
      if (breather?.step === 'offer') breathe('anxious', 1, breather.logId);
    },
    rateAgain() {
      const { breather } = get();
      if (breather?.step === 'offer' && breather.logId) {
        set({ breather: { step: 'rerate', pairId: breather.logId } });
      }
    },
    rerate(anxiety: number) {
      const { breather } = get();
      if (breather?.step !== 'rerate') return;
      support(anxiety);
      offer(null);
      void save({ ...bare, moment: 'afterBreathing', pairId: breather.pairId, anxiety });
    },
    leaveBreather: () => set({ breather: null }),
  };
}

export type Wellbeing = ReturnType<typeof createWellbeing>;
