import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const DATA_DIR = path.join("data", "bibles");
fs.mkdirSync(DATA_DIR, { recursive: true });
const HOST = ["raw", "githubusercontent", "com"].join(".");

const OT_KEYS = [
  "GEN","EXO","LEV","NUM","DEU","JOS","JDG","RUT","1SA","2SA","1KI","2KI","1CH","2CH","EZR","NEH","EST","JOB","PSA","PRO","ECC","SNG","ISA","JER","LAM","EZK","DAN","HOS","JOL","AMO","OBA","JON","MIC","NAM","HAB","ZEP","HAG","ZEC","MAL"
];

const tmpFile = path.join(DATA_DIR, ".tmp_lxx_full.json");
const url = `https://${HOST}/thiagobodruk/bible/master/json/grc_grcbrent.json`;

process.stdout.write("Downloading complete 39-book Greek Septuagint (LXX)... ");
try {
  execSync(`curl -fsSL --retry 2 "${url}" -o "${tmpFile}"`, { stdio: "pipe" });
  let txt = fs.readFileSync(tmpFile, "utf8");
  fs.unlinkSync(tmpFile);
  if (txt.charCodeAt(0) === 0xFEFF) txt = txt.slice(1);
  const parsed = JSON.parse(txt);

  const lxxData = {};
  parsed.slice(0, 39).forEach((bookObj, idx) => {
    const bkId = OT_KEYS[idx];
    if (!bkId || !Array.isArray(bookObj.chapters)) return;
    lxxData[bkId] = {};
    bookObj.chapters.forEach((chArr, cIdx) => {
      const chNum = String(cIdx + 1);
      lxxData[bkId][chNum] = {};
      chArr.forEach((verseText, vIdx) => {
        lxxData[bkId][chNum][String(vIdx + 1)] = String(verseText).trim();
      });
    });
  });

  const lxxPath = path.join(DATA_DIR, "lxx.json");
  fs.writeFileSync(lxxPath, JSON.stringify(lxxData));
  console.log(`✓ Saved ${Object.keys(lxxData).length} books (${(fs.statSync(lxxPath).size / 1024 / 1024).toFixed(2)} MB)`);
} catch (err) {
  if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  console.error(`✗ Failed: ${err.message}`);
}
