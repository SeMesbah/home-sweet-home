/** How many check-ins were shown today, including skipped ones, so that a reload cannot add more. */
const KEY = 'nook-checkins';

const dayOf = (now: number) => new Date(now).toDateString();

export function shownToday(now: number): number {
  try {
    const [day, count] = (localStorage.getItem(KEY) ?? '').split('|');
    return day === dayOf(now) ? Number(count) || 0 : 0;
  } catch {
    return 0;
  }
}

export function countShown(now: number): void {
  try {
    localStorage.setItem(KEY, `${dayOf(now)}|${shownToday(now) + 1}`);
  } catch {
    // Without storage the limit cannot be kept across reloads, which is all that is lost.
  }
}
