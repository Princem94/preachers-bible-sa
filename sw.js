const CACHE_NAME = "preachers-bible-sa-v1.4.0-final-1798522908382";

const ASSETS_TO_CACHE = [
  './',
  './index.html',
  "./data/xrefs.json",
  "./js/fast-cache.js",
  "./data/lexicon/hebrew.json",
  "./data/lexicon/greek.json",
  "./js/lexicon.js",
  "./data/commentaries/wen.json",
  "./data/commentaries/spe.json",
  "./data/commentaries/nlp.json",
  "./data/commentaries/mpc.json",
  "./data/commentaries/mlg-3.json",
  "./data/commentaries/mlg-2.json",
  "./data/commentaries/mlg-1.json",
  "./data/commentaries/mhm.json",
  "./data/commentaries/jtc.json",
  "./data/commentaries/joc.json",
  "./data/commentaries/jbp.json",
  "./data/commentaries/gcc.json",
  "./data/commentaries/dav.json",
  "./data/commentaries/cfc.json",
  "./data/commentaries/cat.json",
  "./data/commentaries/cal.json",
  "./data/bibles/lxx.json",
  "./data/bibles/ohb.json",
  "./data/bibles/ognt.json",
  "./data/bibles/kjv.json",
  "./data/bibles/asv.json",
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
  "./data/czb24.json"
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
