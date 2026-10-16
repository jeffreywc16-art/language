// Minimal service worker, for PWA installability only. It does not cache or
// intercept requests: a conversation partner is useless offline, and a stale cached page is
// worse than an honest network error.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
