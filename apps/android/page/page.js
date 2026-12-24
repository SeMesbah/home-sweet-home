/**
 * Runs in the page before the page's own files. The page does not know that a phone call, unplugged
 * headphones or another app can take its sound away, so its AudioContext is watched and held here.
 * And it keeps its running session only as long as a browser tab lives, while Android may close the
 * app at any time, so a copy of that waits here.
 */
{
  /** Written by the page (src/data/db.ts): the running session and the open question. */
  const OPEN = ['nook-running', 'nook-checkin'];
  const COPY = 'nook-app-open';
  const COPY_LASTS_MS = 12 * 60 * 60_000;

  const openNow = () => Object.fromEntries(OPEN.map((key) => [key, sessionStorage.getItem(key)]));

  function bringBack() {
    if (OPEN.some((key) => sessionStorage.getItem(key) !== null)) return;
    try {
      const { at, open } = JSON.parse(localStorage.getItem(COPY) ?? '{}');
      if (!open || Date.now() - at > COPY_LASTS_MS) return;
      for (const key of OPEN) {
        if (typeof open[key] === 'string') sessionStorage.setItem(key, open[key]);
      }
    } catch {
      localStorage.removeItem(COPY);
    }
  }

  let copied = null;
  function copy() {
    const open = openNow();
    const now = JSON.stringify(open);
    if (now === copied) return;
    if (OPEN.every((key) => open[key] === null)) localStorage.removeItem(COPY);
    else localStorage.setItem(COPY, JSON.stringify({ at: Date.now(), open }));
    copied = now;
  }

  bringBack();
  setInterval(copy, 1000);
  document.addEventListener('visibilitychange', copy);

  const QUIET_MS = 30_000;
  /** Longer than the bell, which must not stop the music of another app when Silence is chosen. */
  const LASTING_S = 8;
  const HEARD = 1e-4;

  const tell = (message) => window.sweetHome?.post(JSON.stringify(message));
  const contexts = [];
  let held = false;
  /** What the app was last told. Unknown after a hold, so that it is told again. */
  let audible = null;
  let lastHeard = Date.now();
  let heardSeconds = 0;

  window.AudioContext = class AudioContext extends window.AudioContext {
    #out = new GainNode(this);
    #tap = new AnalyserNode(this, { fftSize: 2048 });
    #wave = new Float32Array(2048);

    constructor(options) {
      super(options);
      this.#out.connect(super.destination);
      this.#out.connect(this.#tap);
      contexts.push(this);
      if (held) void super.suspend();
    }

    /** Everything the page plays goes through one more knob. */
    get destination() {
      return this.#out;
    }

    /** The page calls this whenever the user pressed something that brings sound. */
    resume() {
      if (!held) return super.resume();
      tell({ type: 'soundWanted' });
      return Promise.resolve();
    }

    hold(on) {
      this.#out.gain.setTargetAtTime(on ? 0 : 1, this.currentTime, on ? 0.005 : 0.1);
      if (!on) void super.resume();
      else setTimeout(() => held && void super.suspend(), 60);
    }

    isHeard() {
      this.#tap.getFloatTimeDomainData(this.#wave);
      return this.#wave.some((value) => Math.abs(value) > HEARD);
    }
  };

  const say = (now) => {
    if (now === audible) return;
    audible = now;
    tell({ type: 'audible', on: now });
  };

  setInterval(() => {
    if (held || contexts.length === 0) return;
    const now = Date.now();
    if (contexts.some((context) => context.isHeard())) {
      lastHeard = now;
      heardSeconds += 1;
      if (heardSeconds >= LASTING_S) say(true);
    } else if (now - lastHeard > QUIET_MS) {
      heardSeconds = 0;
      say(false);
    }
  }, 1000);

  window.sweetHomeApp = {
    hold(on) {
      if (on === held) return;
      held = on;
      audible = null;
      lastHeard = Date.now();
      for (const context of contexts) context.hold(on);
    },
    /** Closes the open panel as the Escape key does. False when there was none. */
    back: () =>
      !document.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      ),
  };
}
