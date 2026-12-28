/* Service Worker — IronPace PWA
 * Cache-first app shell + runtime caching for Chart.js CDN.
 * Bump CACHE_VERSION when deploying updates so iPhone gets the latest files cleanly.
 */

const CACHE_VERSION = 'ironpace-v1.3.2';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/styles.css',
  './assets/icon.svg',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/apple-touch-icon.png',
  './js/app.js',
  './js/db.js',
  './js/seed.js',
  './js/calc.js',
  './js/timer.js',
  './js/export.js',
  './js/ui/icons.js',
  './js/ui/toast.js',
  './js/ui/timerBar.js',
  './js/ui/workoutView.js',
  './js/ui/weekView.js',
  './js/ui/prView.js',
  './js/ui/statsView.js',
  './js/ui/settingsView.js'
];

const CHART_JS_URL = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.7/dist/chart.umd.min.js';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then(async (cache) => {
      // cache: 'reload' force le contournement du cache HTTP (ex: GitHub Pages max-age=600)
      const freshRequests = APP_SHELL.map((url) => new Request(url, { cache: 'reload' }));
      await cache.addAll(freshRequests);
      // Try pre-caching Chart.js for offline charts (non-blocking if offline at install)
      try {
        const res = await fetch(CHART_JS_URL, { mode: 'cors' });
        if (res.ok) await cache.put(CHART_JS_URL, res);
      } catch {
        // Ignore; will cache on first online load.
      }
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key !== CACHE_VERSION).map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Runtime cache for Chart.js CDN
  if (url.href === CHART_JS_URL) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
          }
          return response;
        });
      })
    );
    return;
  }

  // Same-origin: network-first for code/HTML (instant updates), cache fallback offline
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request).then(
          (cached) => cached || (request.mode === 'navigate' ? caches.match('./index.html') : undefined)
        ))
    );
  }
});
