import { summarize, type CheckInRecord, type SessionRecord } from '../data/db';
import { mean } from './stats';

const DAY = 86_400_000;

/** Today and the six days before it, from midnight. */
export function weekStart(now: number): number {
  const date = new Date(now);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - 6);
  return date.getTime();
}

/** Counts weeks from a Monday, so that the question changes once a week. */
export function weekNumber(now: number): number {
  const local = now - new Date(now).getTimezoneOffset() * 60_000;
  return Math.floor((local / DAY + 3) / 7);
}

export interface WeekFacts {
  focusMinutes: number;
  focusDays: number;
  breaksTaken: number;
  breaksOffered: number;
  checkIns: number;
  /** Average of the anxiety answers, or null without check-ins. */
  anxiety: number | null;
  /** Focus minutes of each of the seven days, oldest first. */
  days: { date: number; minutes: number }[];
}

export function weekFacts(
  sessions: SessionRecord[],
  checkIns: CheckInRecord[],
  now: number,
): WeekFacts {
  const from = weekStart(now);
  const week = sessions.filter((s) => s.createdAt >= from && s.createdAt <= now);
  const answers = checkIns.filter((c) => c.createdAt >= from && c.createdAt <= now);
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(from);
    date.setDate(date.getDate() + i);
    const own = week.filter((s) => new Date(s.createdAt).toDateString() === date.toDateString());
    return { date: date.getTime(), minutes: summarize(own).focusMinutes };
  });
  const { focusMinutes, breaksTaken, breaksOffered } = summarize(week);
  return {
    focusMinutes,
    focusDays: days.filter((d) => d.minutes > 0).length,
    breaksTaken,
    breaksOffered,
    checkIns: answers.length,
    anxiety: answers.length ? mean(answers.map((c) => c.anxiety)) : null,
    days,
  };
}
