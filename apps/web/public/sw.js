// Registered only by the Android app. With no connection it shows a page of ours that says so,
// instead of the browser's error. It keeps nothing else, so a deploy is always seen at once.
const PAGE = '/app/sin-conexion.html';
const CACHE = 'menduch-app-1';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.add(PAGE)));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(() => caches.match(PAGE)));
});
