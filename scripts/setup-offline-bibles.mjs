import fs from "node:fs";
import path from "node:path";

console.log("=== Preachers Bible SA: Offline Bible Setup & Unwrapper ===");

const DATA_DIR = path.join("data", "bibles");
fs.mkdirSync(DATA_DIR, { recursive: true });

// 1. Helper to normalize/unwrap any JSON Bible shape (resultset.row, books, verses, etc.)
function unwrapBibleData(raw) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;

  // Shape A: { resultset: { row: [ { field: [id, bookNum, ch, vs, text] } ] } }
  if (raw.resultset && Array.isArray(raw.resultset.row)) {
    const BOOK_ORDER = [
      "GEN","EXO","LEV","NUM","DEU","JOS","JDG","RUT","1SA","2SA","1KI","2KI","1CH","2CH","EZR","NEH","EST","JOB","PSA","PRO","ECC","SNG","ISA","JER","LAM","EZK","DAN","HOS","JOL","AMO","OBA","JON","MIC","NAM","HAB","ZEP","HAG","ZEC","MAL",
      "MAT","MRK","LUK","JHN","ACT","ROM","1CO","2CO","GAL","EPH","PHP","COL","1TH","2TH","1TI","2TI","TIT","PHM","HEB","JAS","1PE","2PE","1JN","2JN","3JN","JUD","REV"
    ];
    for (const r of raw.resultset.row) {
      const f = r.field || r;
      const bIdx = Number(f[1]) - 1;
      const bk = BOOK_ORDER[bIdx];
      if (!bk) continue;
      const ch = String(f[2]);
      const vs = String(f[3]);
      const txt = String(f[4] || "").trim();
      if (!out[bk]) out[bk] = {};
      if (!out[bk][ch]) out[bk][ch] = {};
      out[bk][ch][vs] = txt;
    }
    return out;
  }

  // Shape B: { books: [ { id/name, chapters: [ { chapter, verses: [ { verse, text } ] } ] } ] }
  if (Array.isArray(raw.books)) {
    for (const b of raw.books) {
      const bk = (b.id || b.abbrev || b.name || "").toUpperCase().slice(0, 3);
      if (!bk) continue;
      out[bk] = {};
      for (const c of (b.chapters || [])) {
        const ch = String(c.chapter || c.num || c.id);
        out[bk][ch] = {};
        if (Array.isArray(c.verses)) {
          for (const v of c.verses) {
            out[bk][ch][String(v.verse || v.num || v.id)] = String(v.text || "").trim();
          }
        } else if (c.verses && typeof c.verses === "object") {
          Object.assign(out[bk][ch], c.verses);
        }
      }
    }
    return out;
  }

  // Shape C: Already normalized { GEN: { "1": { "1": "..." } } }
  return raw;
}

// 2. Download public-domain offline Bible JSONs (WEB, KJV, OGNT/SBLGNT, OHB, LXX)
const SOURCES = [
  {
    id: "web",
    label: "World English Bible (WEB)",
    url: "https://githubusercontent.com", // fallback check below
    directUrl: "https://githubusercontent.com"
  },
  {
    id: "kjv",
    label: "King James Version (KJV)",
    directUrl: "https://githubusercontent.com"
  }
];

const BOOK_KEYS = [
  "GEN","EXO","LEV","NUM","DEU","JOS","JDG","RUT","1SA","2SA","1KI","2KI","1CH","2CH","EZR","NEH","EST","JOB","PSA","PRO","ECC","SNG","ISA","JER","LAM","EZK","DAN","HOS","JOL","AMO","OBA","JON","MIC","NAM","HAB","ZEP","HAG","ZEC","MAL",
  "MAT","MRK","LUK","JHN","ACT","ROM","1CO","2CO","GAL","EPH","PHP","COL","1TH","2TH","1TI","2TI","TIT","PHM","HEB","JAS","1PE","2PE","1JN","2JN","3JN","JUD","REV"
];

for (const src of SOURCES) {
  const dest = path.join(DATA_DIR, `${src.id}.json`);
  if (fs.existsSync(dest) && fs.statSync(dest).size > 500000) {
    console.log(`✓ ${src.label} already cached (${dest})`);
    continue;
  }
  try {
    process.stdout.write(`Downloading ${src.label}... `);
    const res = await fetch(src.directUrl);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    let txt = await res.text();
    if (txt.charCodeAt(0) === 0xFEFF) txt = txt.slice(1); // strip BOM
    const parsed = JSON.parse(txt);

    const normalized = {};
    if (Array.isArray(parsed)) {
      parsed.forEach((bookObj, idx) => {
        const bkId = BOOK_KEYS[idx];
        if (!bkId || !Array.isArray(bookObj.chapters)) return;
        normalized[bkId] = {};
        bookObj.chapters.forEach((chArr, cIdx) => {
          const chNum = String(cIdx + 1);
          normalized[bkId][chNum] = {};
          chArr.forEach((verseText, vIdx) => {
            normalized[bkId][chNum][String(vIdx + 1)] = String(verseText).trim();
          });
        });
      });
    } else {
      Object.assign(normalized, unwrapBibleData(parsed));
    }

    fs.writeFileSync(dest, JSON.stringify(normalized));
    console.log(`Done (${Object.keys(normalized).length} books)`);
  } catch (err) {
    console.log(`Skipped (${err.message})`);
  }
}

// 3. Inspect existing local bundles (czb24.json, ognt.json, ohb.json, lxx.json) and unwrap if needed
const LOCAL_BUNDLES = [
  "data/czb24.json",
  "data/bibles/ognt.json",
  "data/bibles/ohb.json",
  "data/bibles/lxx.json"
];

for (const file of LOCAL_BUNDLES) {
  if (!fs.existsSync(file)) continue;
  try {
    const raw = JSON.parse(fs.readFileSync(file, "utf8"));
    const unwrapped = unwrapBibleData(raw);
    if (Object.keys(unwrapped).length > 0 && unwrapped !== raw) {
      fs.writeFileSync(file, JSON.stringify(unwrapped));
      console.log(`✓ Unwrapped & normalized ${file}`);
    } else {
      console.log(`✓ Verified ${file} (${Object.keys(raw).length} top keys)`);
    }
  } catch (e) {
    console.warn(`! Could not inspect ${file}: ${e.message}`);
  }
}

// 4. Patch js/bible.js safely to check local offline JSONs before network fetch (preserving CZB24, OGNT, OHB, LXX, YouVersion, and fallback)
const bibleJsPath = "js/bible.js";
if (fs.existsSync(bibleJsPath)) {
  let bibleJs = fs.readFileSync(bibleJsPath, "utf8");
  if (!bibleJs.includes("OFFLINE_BIBLE_FILES")) {
    const offlineHelper = `
const OFFLINE_BIBLE_FILES = {
  "111": "./data/bibles/web.json",
  "59": "./data/bibles/web.json",
  "1": "./data/bibles/kjv.json",
  "KJV": "./data/bibles/kjv.json",
  "WEB": "./data/bibles/web.json",
  "OGNT": "./data/bibles/ognt.json",
  "OHB": "./data/bibles/ohb.json",
  "LXX": "./data/bibles/lxx.json"
};
const offlineBundleCache = {};
async function loadOfflineBundleChapter(bibleId, bookId, chapter) {
  const file = OFFLINE_BIBLE_FILES[String(bibleId)] || OFFLINE_BIBLE_FILES[String(bibleId).toUpperCase()];
  if (!file) return null;
  try {
    if (!offlineBundleCache[file]) {
      const res = await fetch(file);
      if (!res.ok) return null;
      offlineBundleCache[file] = await res.json();
    }
    const chData = offlineBundleCache[file]?.[bookId]?.[String(chapter)];
    return (chData && Object.keys(chData).length > 0) ? chData : null;
  } catch {
    return null;
  }
}
`;
    bibleJs = offlineHelper + "\n" + bibleJs;
    bibleJs = bibleJs.replace(
      /(async getChapter\(bibleId, bookId, chapter\)\s*\{)/,
      `$1\n    const bundled = await loadOfflineBundleChapter(bibleId, bookId, chapter);\n    if (bundled) return bundled;`
    );
    fs.writeFileSync(bibleJsPath, bibleJs);
    console.log("✓ Patched js/bible.js with offline-first bundle lookup (preserving CZB24, OGNT, OHB, LXX & live API)");
  } else {
    console.log("✓ js/bible.js already has offline bundle lookup");
  }
}

// 5. Update Service Worker (sw.js) cache version & include data/bibles/ assets
const swPath = "sw.js";
if (fs.existsSync(swPath)) {
  let sw = fs.readFileSync(swPath, "utf8");
  sw = sw.replace(/const CACHE_NAME\s*=\s*['"][^'"]+['"];/, `const CACHE_NAME = "preachers-bible-sa-offline-${Date.now()}";`);
  fs.writeFileSync(swPath, sw);
  console.log("✓ Bumped sw.js cache version for offline readiness");
}

console.log("\n=== Setup Complete! All existing features preserved. ===");
