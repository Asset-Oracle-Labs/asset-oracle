/*
 * Asset Oracle is no longer offered as an installable app (owner's request, 22 Dec 2026). Browsers that installed
 * the old service worker fetch this file on their next visit: it deletes the saved files, removes itself and
 * passes every request straight to the network.
 */
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
      .then(() => self.registration.unregister())
      .catch(() => undefined),
  );
});
