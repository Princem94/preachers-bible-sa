const CACHE_NAME = "preachers-bible-sa-offline-v7";

const CORE_SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png",
  "./icon.svg",
  "./css/theme.css",
  "./css/layout.css",
  "./pages/study.html",
  "./pages/sermons.html",
  "./pages/commentary.html",
  "./js/app.js",
  "./js/highlights.js",
  "./js/ai-study.js",
  "./js/bible.js",
  "./js/commentary.js",
  "./js/config.js",
  "./js/editor.js",
  "./js/fast-cache.js",
  "./js/hebrew.js",
  "./js/lexicon.js",
  "./js/lxx.js"
];

const DATA_ASSETS = [
  "./data/czb24.json",
  "./data/xrefs.json",
  "./data/bibles/asv.json",
  "./data/bibles/kjv.json",
  "./data/bibles/ognt.json",
  "./data/bibles/ohb.json",
  "./data/bibles/lxx.json",
  "./data/lexicon/greek.json",
  "./data/lexicon/hebrew.json",
  "./data/commentaries/mhm.json",
  "./data/commentaries/mpc.json",
  "./data/commentaries/joc.json",
  "./data/commentaries/mlg-1.json",
  "./data/commentaries/mlg-2.json",
  "./data/commentaries/mlg-3.json",
  "./data/commentaries/mlg-4.json"
];
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.allSettled(CORE_SHELL.map((u) => cache.add(u).catch(() => null)));
      Promise.allSettled(DATA_ASSETS.map((u) => cache.add(u).catch(() => null)));
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (!url.origin.startsWith(self.location.origin)) return;

  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put("./index.html", copy));
          }
          return res;
        })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((cached) => {
      const netFetch = fetch(event.request)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(event.request, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || netFetch;
    })
  );
});
