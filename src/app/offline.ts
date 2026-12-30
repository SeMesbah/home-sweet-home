/**
 * Registers the service worker (src/offline/sw.js) and moves on to a new version at a quiet moment.
 * A failure changes nothing: the app then works as it does without one.
 */
import type { Nook, NookState } from './nook';
import { someTabRuns } from './singleTab';

/** How often a waiting version looks for a quiet moment. Several quiet looks in a row are needed. */
const LOOK_MS = 1000;
/** A tab that only waits lets the one that runs the app reload first, or it would take its place. */
const LOOKS = { running: 2, waiting: 6 };

/** No session, no breathing, no question, no sound being tried and no window that would close. */
export function isQuiet(state: NookState): boolean {
  // Another tab runs the app, so this one has nothing to lose.
  if (state.status === 'otherTab') return true;
  return (
    state.status === 'ready' &&
    state.view.timer.phase === 'idle' &&
    state.breather === null &&
    state.checkIn === null &&
    !state.askFocus &&
    state.listening === null &&
    state.floating === null
  );
}

export function startOffline(nook: Nook) {
  if (!('serviceWorker' in navigator)) return;
  const workers = navigator.serviceWorker;

  function whenQuiet(act: () => void) {
    let quiet = 0;
    const look = setInterval(() => {
      // An open panel may hold something half done, such as an import.
      const still = isQuiet(nook.getState()) && !document.querySelector('[role="dialog"]');
      quiet = still ? quiet + 1 : 0;
      if (quiet < (nook.getState().status === 'otherTab' ? LOOKS.waiting : LOOKS.running)) return;
      clearInterval(look);
      act();
    }, LOOK_MS);
  }

  async function moveOn() {
    // The tab that runs the app is just reloading, or was closed: this one must not jump in.
    if (nook.getState().status === 'otherTab' && !(await someTabRuns()))
      whenQuiet(() => void moveOn());
    else location.reload();
  }

  // The first worker takes over a page that had none: that is no update.
  let served = workers.controller !== null;
  let reloading = false;
  workers.addEventListener('controllerchange', () => {
    if (served && !reloading) {
      reloading = true;
      whenQuiet(() => void moveOn());
    }
    served = true;
  });

  async function register() {
    const registration = await workers.register('/sw.js', { updateViaCache: 'none' });
    const asked = new WeakSet<ServiceWorker>();

    function offer(worker: ServiceWorker | null) {
      if (!worker || asked.has(worker) || !workers.controller) return;
      asked.add(worker);
      whenQuiet(() => {
        // Only the tab that runs the app may decide: another tab cannot see its session.
        if (nook.getState().status === 'ready') worker.postMessage('take-over');
        else asked.delete(worker);
      });
    }

    function follow(worker: ServiceWorker | null) {
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed') offer(worker);
      });
    }

    registration.addEventListener('updatefound', () => follow(registration.installing));
    follow(registration.installing);
    offer(registration.waiting);
    // A tab that was taken over can become the one that runs the app, and then it has to ask.
    nook.subscribe(() => {
      if (nook.getState().status === 'ready') offer(registration.waiting);
    });
  }

  const start = () => {
    void register().catch(() => undefined);
    // The worker stores the sound files after the page, and tries again what failed before.
    void workers.ready.then(({ active }) => active?.postMessage('keep-sounds'));
  };
  // After loading, so that the first visit is not slowed down.
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
}
