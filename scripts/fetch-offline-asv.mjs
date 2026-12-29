import fs from "node:fs";
import path from "node:path";

const DATA_DIR = path.join("data", "bibles");
fs.mkdirSync(DATA_DIR, { recursive: true });

const BOOK_KEYS = [
  "GEN","EXO","LEV","NUM","DEU","JOS","JDG","RUT","1SA","2SA","1KI","2KI","1CH","2CH","EZR","NEH","EST","JOB","PSA","PRO","ECC","SNG","ISA","JER","LAM","EZK","DAN","HOS","JOL","AMO","OBA","JON","MIC","NAM","HAB","ZEP","HAG","ZEC","MAL",
  "MAT","MRK","LUK","JHN","ACT","ROM","1CO","2CO","GAL","EPH","PHP","COL","1TH","2TH","1TI","2TI","TIT","PHM","HEB","JAS","1PE","2PE","1JN","2JN","3JN","JUD","REV"
];

const SOURCES = [
  {
    id: "asv",
    label: "American Standard Version (ASV 1901)",
    url: "https://githubusercontent.com"
  },
  {
    id: "kjv",
    label: "King James Version (KJV)",
    url: "https://githubusercontent.com"
  }
];

for (const src of SOURCES) {
  const dest = path.join(DATA_DIR, `${src.id}.json`);
  process.stdout.write(`Downloading ${src.label}... `);
  try {
    const res = await fetch(src.url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    let txt = await res.text();
    if (txt.charCodeAt(0) === 0xFEFF) txt = txt.slice(1);
    const parsed = JSON.parse(txt);

    const normalized = {};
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

    fs.writeFileSync(dest, JSON.stringify(normalized));
    console.log(`✓ Saved ${Object.keys(normalized).length} books to ${dest}`);
  } catch (err) {
    console.error(`✗ Failed: ${err.message}`);
  }
}

// Replace web.json references with asv.json in js/bible.js and register ASV in translation dropdowns
const bibleJsPath = "js/bible.js";
if (fs.existsSync(bibleJsPath)) {
  let bibleJs = fs.readFileSync(bibleJsPath, "utf8");
  bibleJs = bibleJs
    .replace(/\.\/data\/bibles\/web\.json/g, "./data/bibles/asv.json")
    .replace(/"WEB":\s*"\.\/data\/bibles\/asv\.json"/g, '"ASV": "./data/bibles/asv.json"');

  if (!bibleJs.includes('"ASV"') && bibleJs.includes("OFFLINE_BIBLE_FILES")) {
    bibleJs = bibleJs.replace(
      /(const OFFLINE_BIBLE_FILES\s*=\s*\{)/,
      `$1\n  "ASV": "./data/bibles/asv.json",`
    );
  }
  fs.writeFileSync(bibleJsPath, bibleJs);
  console.log("✓ Updated js/bible.js to map offline English bundles to data/bibles/asv.json");
}

// Update js/config.js so ASV appears cleanly in the translation selector if not already present
const configJsPath = "js/config.js";
if (fs.existsSync(configJsPath)) {
  let cfg = fs.readFileSync(configJsPath, "utf8");
  if (!cfg.includes('"ASV"') && cfg.includes("DEFAULT_BIBLES")) {
    cfg = cfg.replace(
      /(export const DEFAULT_BIBLES\s*=\s*\{)/,
      `$1\n  "ASV":   { id: "ASV",   abbr: "ASV",   name: "American Standard Version", lang: "en" },`
    );
    fs.writeFileSync(configJsPath, cfg);
    console.log("✓ Added ASV (American Standard Version) to js/config.js");
  }
}

// Bump sw.js cache version so the browser immediately loads the updated JS & ASV JSON
const swPath = "sw.js";
if (fs.existsSync(swPath)) {
  let sw = fs.readFileSync(swPath, "utf8");
  sw = sw.replace(/const CACHE_NAME\s*=\s*['"][^'"]+['"];/, `const CACHE_NAME = "preachers-bible-sa-asv-${Date.now()}";`);
  fs.writeFileSync(swPath, sw);
  console.log("✓ Bumped sw.js cache version");
}
