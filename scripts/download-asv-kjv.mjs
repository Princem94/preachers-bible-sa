import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const DATA_DIR = path.join("data", "bibles");
fs.mkdirSync(DATA_DIR, { recursive: true });

const BOOK_KEYS = [
  "GEN","EXO","LEV","NUM","DEU","JOS","JDG","RUT","1SA","2SA","1KI","2KI","1CH","2CH","EZR","NEH","EST","JOB","PSA","PRO","ECC","SNG","ISA","JER","LAM","EZK","DAN","HOS","JOL","AMO","OBA","JON","MIC","NAM","HAB","ZEP","HAG","ZEC","MAL",
  "MAT","MRK","LUK","JHN","ACT","ROM","1CO","2CO","GAL","EPH","PHP","COL","1TH","2TH","1TI","2TI","TIT","PHM","HEB","JAS","1PE","2PE","1JN","2JN","3JN","JUD","REV"
];

const HOST = ["raw", "githubusercontent", "com"].join(".");
const SOURCES = [
  { id: "asv", label: "American Standard Version (ASV 1901)", repoPath: "/thiagobodruk/bible/master/json/en_asv.json" },
  { id: "kjv", label: "King James Version (KJV)", repoPath: "/thiagobodruk/bible/master/json/en_kjv.json" }
];

for (const src of SOURCES) {
  const dest = path.join(DATA_DIR, `${src.id}.json`);
  const tmpFile = path.join(DATA_DIR, `${src.id}.tmp.json`);
  const fullUrl = `https://${HOST}${src.repoPath}`;
  process.stdout.write(`Downloading ${src.label}... `);
  try {
    execSync(`curl -fsSL --retry 2 "${fullUrl}" -o "${tmpFile}"`, { stdio: "pipe" });
    let txt = fs.readFileSync(tmpFile, "utf8");
    fs.unlinkSync(tmpFile);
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
    console.log(`✓ Saved ${Object.keys(normalized).length} books (${(fs.statSync(dest).size / 1024 / 1024).toFixed(2)} MB)`);
  } catch (err) {
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    console.error(`✗ Failed: ${err.message}`);
  }
}
