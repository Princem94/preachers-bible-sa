const CACHE_NAME = "preachers-bible-sa-commhdr-1798442907217";

const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon.svg',
  './css/theme.css',
  './css/layout.css',
  './pages/study.html',
  './pages/sermons.html',
  './pages/commentary.html',
  './js/app.js',
  './js/bible.js',
  './js/commentary.js',
  './js/config.js',
  './js/editor.js'
,
  "./data/greek-lexicon.json"
,
  "./data/czb24.json",
  "./data/commentaries/cal.json",
  "./data/commentaries/cat.json",
  "./data/commentaries/cfc.json",
  "./data/commentaries/dav.json",
  "./data/commentaries/jbp.json",
  "./data/commentaries/joc.json",
  "./data/commentaries/jtc.json",
  "./data/commentaries/mhm.json",
  "./data/commentaries/mlg.json",
  "./data/commentaries/nlp.json",
  "./data/commentaries/ryl.json",
  "./data/commentaries/spe.json",
  "./data/commentaries/wen.json"
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS_TO_CACHE))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (!url.origin.startsWith(self.location.origin)) return;

  const isCodeFile =
    event.request.mode === 'navigate' ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('.css') ||
    url.pathname.endsWith('.js');

  if (isCodeFile) {
    event.respondWith(
      fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseClone));
          }
          return networkResponse;
        })
        .catch(() =>
          caches.match(event.request, { ignoreSearch: true }).then(
            (cachedResponse) => cachedResponse || caches.match('./index.html')
          )
        )
    );
    return;
  }

  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((cachedResponse) => {
      if (cachedResponse) return cachedResponse;
      return fetch(event.request).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseClone));
        }
        return networkResponse;
      });
    })
  );
});
