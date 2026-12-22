// Network first (so updates show up), with the cache as an offline fallback.
// Bump CACHE when the list of files below changes.
const CACHE = 'pitstop-v13';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest',
  'css/app.css', 'fonts/inter-latin.woff2', 'fonts/jetbrains-mono-latin.woff2',
  'js/app.js', 'js/art.js', 'js/catalog.js', 'js/context.js', 'js/files.js', 'js/fuelprices.js', 'js/icons.js', 'js/merge.js',
  'js/forms.js', 'js/morph.js', 'js/predict.js', 'js/receipt.js', 'js/store.js', 'js/sync.js', 'js/util.js', 'js/visits.js',
  'js/views/costs.js', 'js/views/fixes.js', 'js/views/home.js', 'js/views/modals.js', 'js/views/parts.js',
  'js/views/overlays.js', 'js/views/reminders.js', 'js/views/settings.js', 'js/views/sheets.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return; // GitHub API calls go straight through
  e.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      try {
        const res = await Promise.race([
          fetch(req, { cache: 'no-cache' }), // always revalidate: GitHub Pages caches files for 10 minutes
          new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), 3000)),
        ]);
        if (res.ok) cache.put(req, res.clone());
        return res;
      } catch {
        return (await cache.match(req, { ignoreSearch: true })) || (await cache.match('index.html')) || Response.error();
      }
    })(),
  );
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const open = e.notification.data?.open;
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      if (!list.length) return self.clients.openWindow(open ? `./?open=${open}` : './');
      if (open) list[0].postMessage({ open });
      return list[0].focus();
    }),
  );
});
