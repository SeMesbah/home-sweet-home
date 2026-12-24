/** Weighted choice of what comes next, preferring what has not been seen for a while. */

import { PLACES } from '../house/map';
import type { Mood, Outside } from '../mood';
import { ACTIVITIES, allows, type Activity, type DayPart } from './activities';
import { placeName, type Agent } from './agents';

/** This many activities pass before one comes round again, if there is a choice. */
const MEMORY = 8;
/** Two who do different things keep this far apart. */
const ELBOW = 14;

export class Chooser {
  private readonly recent: string[] = [];

  constructor(private readonly random: () => number) {}

  pick(list: readonly Activity[], weight: (a: Activity) => number): Activity | undefined {
    const seen = (a: Activity) => this.recent.lastIndexOf(a.theme ?? a.name);
    const fresh = list.filter((a) => seen(a) < 0);
    // Everything seen lately: then one of those seen longest ago.
    const older = [...list].sort((a, b) => seen(a) - seen(b)).slice(0, Math.ceil(list.length / 2));
    const from = fresh.length ? fresh : older;
    let left = this.random() * from.reduce((sum, a) => sum + weight(a), 0);
    const found = from.find((a) => (left -= weight(a)) <= 0) ?? from[from.length - 1];
    if (found) this.note(found);
    return found;
  }

  /** Remembers what was chosen, also when it was not chosen here. */
  note(activity: Activity): void {
    this.recent.push(activity.theme ?? activity.name);
    if (this.recent.length > MEMORY) this.recent.shift();
  }
}

export const fitting = (
  mode: Mood,
  part: DayPart,
  who: Activity['who'],
  outside: Outside,
  lateNight = false,
): Activity[] =>
  ACTIVITIES.filter(
    (a) =>
      a.who === who &&
      a.modes.includes(mode) &&
      (a.parts?.includes(part) ?? true) &&
      allows(outside, a, lateNight),
  );

/** Whether the activity would put someone where `other` is or is going. The sofa has two seats. */
export function crowds(activity: Activity, other: Agent<unknown>): boolean {
  const theirs = other.plan.steps
    .slice(other.plan.index)
    .filter((s) => s.at !== 'sofa')
    .map((s) => PLACES[placeName(s, other.id)]);
  return activity.roles.flat().some((step) => {
    if (step.at === 'sofa') return false;
    const mine = PLACES[step.at];
    return theirs.some((p) => p.floor === mine.floor && Math.abs(p.x - mine.x) < ELBOW);
  });
}

export const uses = (steps: readonly { at: string }[], ...places: readonly string[]): boolean =>
  steps.some((s) => places.includes(s.at));
