const LOCK = 'nook-active-tab';

/** Whether some tab runs the app right now. */
export const someTabRuns = async (): Promise<boolean> =>
  ((await navigator.locks.query()).held ?? []).some((lock) => lock.name === LOCK);

/** Only one open tab may run the timer and sound. The browser frees the lock when that tab closes. */
export function claimTab(onChange: (isActiveTab: boolean) => void): { takeOver: () => void } {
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
