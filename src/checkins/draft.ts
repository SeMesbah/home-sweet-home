/** A check-in while it is being answered, one question at a time. */
import type { CheckInRecord, NewCheckIn } from '../data/db';
import type { Question } from './schedule';

export const TOPICS = ['work', 'people', 'health', 'money', 'nothing'] as const;
export type Topic = (typeof TOPICS)[number];
export const NOTE_LIMIT = 2000;
/** From this rating on, support is offered. */
export const HIGH_ANXIETY = 9;

export interface Draft {
  step: 'anxiety' | 'energy' | 'extra' | 'note' | 'followUp';
  question: Question;
  anxiety: number | null;
  energy: number | null;
  extra: CheckInRecord['extra'];
  note: string;
  /** Set for the follow-up only. */
  pairId: string | null;
}

export const newDraft = (question: Question): Draft => ({
  step: 'anxiety',
  question,
  anxiety: null,
  energy: null,
  extra: null,
  note: '',
  pairId: null,
});

export const followUpDraft = (pairId: string): Draft => ({
  ...newDraft('focus'),
  step: 'followUp',
  pairId,
});

/** Takes the tapped answer and moves on to the next question. */
export function answer(draft: Draft, value: number | Topic): Draft {
  if (draft.step === 'note' || draft.step === 'followUp') return draft;
  if (draft.step === 'extra') {
    const { question } = draft;
    const extra =
      question === 'topic'
        ? { kind: question, value: value as Topic }
        : { kind: question, value: value as number };
    return { ...draft, extra, step: 'note' };
  }
  if (draft.step === 'energy') return { ...draft, energy: value as number, step: 'extra' };
  return { ...draft, anxiety: value as number, step: 'energy' };
}

/** What gets stored. Nothing without an anxiety rating. */
export function toEntry({ anxiety, energy, extra, note }: Draft): NewCheckIn | null {
  if (anxiety === null) return null;
  return { moment: 'breakStart', pairId: null, anxiety, energy, extra, note };
}
