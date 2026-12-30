/* The service worker: the app works without internet. The build writes VERSION, FILES and SOUNDS
   above this text (config/offline.ts) and publishes the result as /sw.js. */
/* global VERSION, FILES, SOUNDS */

const PREFIX = 'home-sweet-home-';
const CACHE = PREFIX + VERSION;
/** Remembers which version was active last. Pages that are still open may run on that one. */
const MEMORY = PREFIX + 'active';
/** After this long the stored page is shown instead of waiting for the network. */
const PATIENCE_MS = 3000;

const storable = (response) => response.status === 200 && response.type === 'basic';

/** Files under /assets/ have a hash in the name, so a copy of the same name is the same file. */
async function fetchFile(url) {
  const hashed = url.startsWith('/assets/');
  const kept = hashed ? await caches.match(url, { ignoreVary: true }) : undefined;
  if (kept) return kept;
  const response = await fetch(url, { cache: hashed ? 'default' : 'no-cache' });
  if (!storable(response)) throw new Error(`${url}: ${response.status}`);
  return response;
}

async function install() {
  const cache = await caches.open(CACHE);
  // All or nothing: a version that is not complete is never used.
  await Promise.all(FILES.map(async (url) => cache.put(url, await fetchFile(url))));
}

/* The sound files are large. They are stored after the page, one by one, and a version is used
   also while some are missing. */

/** Sounds that are being loaded right now, so that none is loaded twice at the same time. */
const loading = new Map();

/** From this store, an older one or the network. What is new here is stored. */
async function findSound(url) {
  const cache = await caches.open(CACHE);
  const here = await cache.match(url, { ignoreVary: true });
  if (here) return here;
  const response = await fetchFile(url);
  // Some servers answer a missing file with a page and status 200.
  if (response.headers.get('content-type')?.startsWith('text/html'))
    throw new Error(`${url}: not a sound file`);
  // A full disk must not keep the sound from the page.
  await cache.put(url, response.clone()).catch((error) => console.warn(url, error));
  return response;
}

async function loadSound(url) {
  let running = loading.get(url);
  if (!running) {
    running = findSound(url).finally(() => loading.delete(url));
    loading.set(url, running);
  }
  return (await running).clone();
}

/** Stores what is still missing. A file that fails is tried again at the next call. */
async function keepSounds() {
  for (const url of SOUNDS) {
    // A newer version waits for this work to end before it can take over. It stores its own.
    if (self.registration.installing || self.registration.waiting) return;
    await loadSound(url).catch((error) => console.warn(url, error));
  }
}

/** Copies what any store holds into this one, without the network. */
async function copySounds() {
  const cache = await caches.open(CACHE);
  for (const url of SOUNDS) {
    if (await cache.match(url, { ignoreVary: true })) continue;
    const kept = await caches.match(url, { ignoreVary: true });
    if (kept) await cache.put(url, kept);
  }
}

/** Keeps this version and the one before it, for the files an open page has not loaded yet. */
async function activate() {
  const memory = await caches.open(MEMORY);
  const before = await (await memory.match('/version'))?.text();
  const names = await caches.keys();
  // Later caches belong to a version that is being installed right now.
  const older = names.slice(0, names.indexOf(CACHE));
  const old = older.filter((name) => name.startsWith(PREFIX) && name !== MEMORY && name !== before);
  // The old stores may hold sounds that this version still needs. A failed copy is loaded later.
  await copySounds().catch((error) => console.warn(error));
  await Promise.all(old.map((name) => caches.delete(name)));
  await memory.put('/version', new Response(CACHE));
  await self.clients.claim();
}

self.addEventListener('install', (event) => event.waitUntil(install()));
self.addEventListener('activate', (event) => event.waitUntil(activate()));
// The open app sends both (src/app/offline.ts).
self.addEventListener('message', (event) => {
  // Asked when nothing is running.
  if (event.data === 'take-over') void self.skipWaiting();
  // Asked at every start. waitUntil keeps the browser from stopping the worker in the middle, and
  // install and activation do not wait for it.
  if (event.data === 'keep-sounds') event.waitUntil(keepSounds());
});

const stored = async (url) =>
  (await (await caches.open(CACHE)).match(url, { ignoreVary: true })) ?? undefined;

/** The network first, but not for long: then the stored copy. */
async function networkFirst(request, url) {
  const network = fetch(request);
  const late = new Promise((done) => setTimeout(done, PATIENCE_MS));
  try {
    const answer = await Promise.race([network, late]);
    if (answer && answer.status < 500) return answer;
    return (await stored(url)) ?? (await network);
  } catch (error) {
    const copy = await stored(url);
    if (copy) return copy;
    throw error;
  }
}

/** A stored file of any kept version, else the network. Nothing is stored here. */
const cacheFirst = async (request) =>
  (await caches.match(request, { ignoreVary: true })) ?? fetch(request);

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    if (url.pathname === '/' || url.pathname === '/index.html')
      event.respondWith(networkFirst(request, '/'));
  } else if (url.pathname.startsWith('/assets/')) {
    // Also a sound of a newer version, which that version then finds here.
    event.respondWith(
      url.pathname.endsWith('.bin')
        ? loadSound(url.pathname).catch(() => fetch(request))
        : cacheFirst(request),
    );
  } else if (FILES.includes(url.pathname)) {
    event.respondWith(networkFirst(request, url.pathname));
  }
});
