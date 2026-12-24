/* The service worker: the app works without internet. The build writes VERSION and FILES above
   this text (config/offline.ts) and publishes the result as /sw.js. */
/* global VERSION, FILES */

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

/** Keeps this version and the one before it, for the files an open page has not loaded yet. */
async function activate() {
  const memory = await caches.open(MEMORY);
  const before = await (await memory.match('/version'))?.text();
  const names = await caches.keys();
  // Later caches belong to a version that is being installed right now.
  const older = names.slice(0, names.indexOf(CACHE));
  const old = older.filter((name) => name.startsWith(PREFIX) && name !== MEMORY && name !== before);
  await Promise.all(old.map((name) => caches.delete(name)));
  await memory.put('/version', new Response(CACHE));
  await self.clients.claim();
}

self.addEventListener('install', (event) => event.waitUntil(install()));
self.addEventListener('activate', (event) => event.waitUntil(activate()));
// The open app asks for this when nothing is running (src/app/offline.ts).
self.addEventListener('message', (event) => {
  if (event.data === 'take-over') void self.skipWaiting();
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
    event.respondWith(cacheFirst(request));
  } else if (FILES.includes(url.pathname)) {
    event.respondWith(networkFirst(request, url.pathname));
  }
});
