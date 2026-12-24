/* Emergency brake, for when a published service worker is broken. Not part of a normal build.
   Use: copy this file over sw.js in the published folder and publish again. Browsers then delete
   every stored copy, remove the service worker and load from the network. Entries are not touched. */

self.addEventListener('install', () => void self.skipWaiting());

self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.map((name) => caches.delete(name)));
      await self.registration.unregister();
    })(),
  ),
);
