const CACHE_NAME = "preachers-bible-sa-yp-link-1798818626043";

const CORE_SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  './sw.js',
  './pages/theology.html',
  './pages/quotes.html',
  './js/theology-ai.js',
  './js/liturgical.js',
  './data/reading-plan-2027.json',
  './js/yearplan.js',
  './pages/yearplan.html',
  './js/explore.js',
  './data/theology-quotes.json',
  './data/lxx/ZEP.json',
  './data/lxx/ZEC.json',
  './data/lxx/SNG.json',
  './data/lxx/RUT.json',
  './data/lxx/PSA.json',
  './data/lxx/PRO.json',
  './data/lxx/OBA.json',
  './data/lxx/NUM.json',
  './data/lxx/NEH.json',
  './data/lxx/NAM.json',
  './data/lxx/MIC.json',
  './data/lxx/MAL.json',
  './data/lxx/LEV.json',
  './data/lxx/LAM.json',
  './data/lxx/JOS.json',
  './data/lxx/JON.json',
  './data/lxx/JOL.json',
  './data/lxx/JOB.json',
  './data/lxx/JER.json',
  './data/lxx/JDG.json',
  './data/lxx/ISA.json',
  './data/lxx/HOS.json',
  './data/lxx/HAG.json',
  './data/lxx/HAB.json',
  './data/lxx/GEN.json',
  './data/lxx/EZR.json',
  './data/lxx/EZK.json',
  './data/lxx/EXO.json',
  './data/lxx/EST.json',
  './data/lxx/ECC.json',
  './data/lxx/DEU.json',
  './data/lxx/DAN.json',
  './data/lxx/AMO.json',
  './data/lxx/2SA.json',
  './data/lxx/2KI.json',
  './data/lxx/2CH.json',
  './data/lxx/1SA.json',
  './data/lxx/1KI.json',
  './data/lxx/1CH.json',
  './data/hebrew/strongs.json',
  './data/hebrew/ZEP.json',
  './data/hebrew/ZEC.json',
  './data/hebrew/SNG.json',
  './data/hebrew/RUT.json',
  './data/hebrew/PSA.json',
  './data/hebrew/PRO.json',
  './data/hebrew/OBA.json',
  './data/hebrew/NUM.json',
  './data/hebrew/NEH.json',
  './data/hebrew/NAM.json',
  './data/hebrew/MIC.json',
  './data/hebrew/MAL.json',
  './data/hebrew/LEV.json',
  './data/hebrew/LAM.json',
  './data/hebrew/JOS.json',
  './data/hebrew/JON.json',
  './data/hebrew/JOL.json',
  './data/hebrew/JOB.json',
  './data/hebrew/JER.json',
  './data/hebrew/JDG.json',
  './data/hebrew/ISA.json',
  './data/hebrew/HOS.json',
  './data/hebrew/HAG.json',
  './data/hebrew/HAB.json',
  './data/hebrew/GEN.json',
  './data/hebrew/EZR.json',
  './data/hebrew/EZK.json',
  './data/hebrew/EXO.json',
  './data/hebrew/EST.json',
  './data/hebrew/ECC.json',
  './data/hebrew/DEU.json',
  './data/hebrew/DAN.json',
  './data/hebrew/AMO.json',
  './data/hebrew/2SA.json',
  './data/hebrew/2KI.json',
  './data/hebrew/2CH.json',
  './data/hebrew/1SA.json',
  './data/hebrew/1KI.json',
  './data/hebrew/1CH.json',
  './data/greek-lexicon.json',
  './data/commentaries/mlg-5.json',
  './icons/apple-touch-icon.png',
  './icons/icon-maskable-512.png',
  './icons/icon-512.png',
  './icons/icon-192.png',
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
  './js/audio.js',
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
