const LOCK = 'nook-active-tab';

/** Missing in an app whose page has an address of its own (apps/mac). Its window is the only one. */
const canLock = (): boolean => navigator.locks !== undefined;

/** Whether some tab runs the app right now. */
export const someTabRuns = async (): Promise<boolean> =>
  canLock() && ((await navigator.locks.query()).held ?? []).some((lock) => lock.name === LOCK);

/** Only one open tab may run the timer and sound. The browser frees the lock when that tab closes. */
export function claimTab(onChange: (isActiveTab: boolean) => void): { takeOver: () => void } {
  if (!canLock()) {
    queueMicrotask(() => onChange(true));
    return { takeOver: () => undefined };
  }
  const request = (options: LockOptions) => {
    navigator.locks
      .request(LOCK, options, (lock) => {
        onChange(lock !== null);
        return lock ? new Promise<void>(() => undefined) : undefined;
      })
      // Rejected when another tab takes over.
      .catch(() => onChange(false));
  };
  request({ ifAvailable: true });
  return { takeOver: () => request({ steal: true }) };
}
