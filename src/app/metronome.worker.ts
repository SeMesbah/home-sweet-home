/**
 * Beats four times a second from a worker, because browsers slow down timers in hidden pages.
 * It knows nothing about the session: the page reads the clock on every beat.
 */
setInterval(() => postMessage(0), 250);
