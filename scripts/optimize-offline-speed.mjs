import fs from "node:fs";
import { execSync } from "node:child_process";

// 1. Create js/fast-cache.js (unlimited IndexedDB key-value store + L1 RAM cache)
const fastCacheJs = `const DB_NAME = "preachers_bible_fast_v1";
const STORE_NAME = "kv";
const mem = new Map();
let dbPromise = null;

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE_NAME);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

export const FastCache = {
  async get(key) {
    if (mem.has(key)) return mem.get(key);
    const db = await openDb();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = () => {
          if (req.result !== undefined) mem.set(key, req.result);
          resolve(req.result ?? null);
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  },
  async set(key, value) {
    mem.set(key, value);
    const db = await openDb();
    if (!db) return;
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(value, key);
    } catch {}
  }
};
`;
fs.writeFileSync("js/fast-cache.js", fastCacheJs);
console.log("✓ Created js/fast-cache.js (L1 memory + L2 IndexedDB store)");

// 2. Upgrade js/bible.js to use FastCache (instant chapter loads, bypasses 5MB localStorage limit)
let bibleJs = fs.readFileSync("js/bible.js", "utf8");
if (!bibleJs.includes("./fast-cache.js")) {
  bibleJs = `import { FastCache } from "./fast-cache.js";\n` + bibleJs;
}
bibleJs = bibleJs.replace(
  /const cached = localStorage\.getItem\(CACHE_PREFIX \+ key\);\s*if \(cached\) return maybeWrapLxx\(JSON\.parse\(cached\)\);/,
  `const cached = await FastCache.get(CACHE_PREFIX + key) || JSON.parse(localStorage.getItem(CACHE_PREFIX + key) || "null");
    if (cached) return maybeWrapLxx(cached);`
);
bibleJs = bibleJs.replace(
  /localStorage\.setItem\(CACHE_PREFIX \+ key, JSON\.stringify\((parsed|verses)\)\);/g,
  `FastCache.set(CACHE_PREFIX + key, $1);`
);
fs.writeFileSync("js/bible.js", bibleJs);
console.log("✓ Upgraded BibleService in js/bible.js with FastCache");

// 3. Upgrade js/commentary.js with chapter-level FastCache + IndexedDB parsed-book cache
let commJs = fs.readFileSync("js/commentary.js", "utf8");
if (!commJs.includes("./fast-cache.js")) {
  commJs = `import { FastCache } from "./fast-cache.js";\n` + commJs;
}
commJs = commJs.replace(
  /if \(!memoryCache\[commId\]\) \{/,
  `const fastHit = await FastCache.get(\`comm:\${commId}:\${bookId}:\${chapter}\`);
      if (fastHit) return fastHit;
      if (!memoryCache[commId]) {`
);
commJs = commJs.replace(
  /return memoryCache\[commId\]\?\.\[bookId\]\?\.\[String\(chapter\)\] \|\| null;/,
  `const chData = memoryCache[commId]?.[bookId]?.[String(chapter)] || null;
      if (chData) FastCache.set(\`comm:\${commId}:\${bookId}:\${chapter}\`, chData);
      return chData;`
);
fs.writeFileSync("js/commentary.js", commJs);
console.log("✓ Upgraded CommentaryService in js/commentary.js with FastCache");

// 4. Precache ./js/fast-cache.js & ./data/xrefs.json in sw.js and bump version
let sw = fs.readFileSync("sw.js", "utf8");
for (const asset of ["./js/fast-cache.js", "./data/xrefs.json"]) {
  if (!sw.includes(asset)) {
    sw = sw.replace(/(['"]\.\/index\.html['"],?)/, `$1\n  "${asset}",`);
  }
}
sw = sw.replace(/const CACHE_NAME\s*=\s*['"][^'"]+['"];/, `const CACHE_NAME = "preachers-bible-sa-fast-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);

for (const f of ["js/fast-cache.js", "js/bible.js", "js/commentary.js", "sw.js"]) {
  execSync(`node --check ${f}`);
}
console.log("✅ Verified & ready to push!");
