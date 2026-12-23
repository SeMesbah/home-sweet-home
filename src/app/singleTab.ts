/** Only one open tab may run the timer and sound. The browser frees the lock when that tab closes. */
export function claimTab(onChange: (isActiveTab: boolean) => void): { takeOver: () => void } {
  const request = (options: LockOptions) => {
    navigator.locks
      .request('nook-active-tab', options, (lock) => {
        onChange(lock !== null);
        return lock ? new Promise<void>(() => undefined) : undefined;
      })
      // Rejected when another tab takes over.
      .catch(() => onChange(false));
  };
  request({ ifAvailable: true });
  return { takeOver: () => request({ steal: true }) };
}
