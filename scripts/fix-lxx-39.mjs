import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const DATA_DIR = path.join("data", "bibles");
const HOST = ["raw", "githubusercontent", "com"].join(".");
const tmpFile = path.join(DATA_DIR, ".tmp_lxx_39.json");
const url = `https://${HOST}/thiagobodruk/bible/master/json/grc_grcbrent.json`;

execSync(`curl -fsSL --retry 2 "${url}" -o "${tmpFile}"`, { stdio: "pipe" });
let txt = fs.readFileSync(tmpFile, "utf8");
fs.unlinkSync(tmpFile);
if (txt.charCodeAt(0) === 0xFEFF) txt = txt.slice(1);
const parsed = JSON.parse(txt);

// Complete abbrev map (including Portuguese/Spanish-derived codes in thiagobodruk/bible)
const ABBREV_TO_ID = {
  gn:"GEN", ex:"EXO", lv:"LEV", nm:"NUM", dt:"DEU",
  js:"JOS", jud:"JDG", jz:"JDG", rt:"RUT",
  "1sm":"1SA", "1ba":"1SA", "2sm":"2SA", "2ba":"2SA",
  "1kgs":"1KI", "3ba":"1KI", "1rs":"1KI",
  "2kgs":"2KI", "4ba":"2KI", "2rs":"2KI",
  "1ch":"1CH", "1pa":"1CH", "1cr":"1CH",
  "2ch":"2CH", "2pa":"2CH", "2cr":"2CH",
  ezr:"EZR", ed:"EZR", ne:"NEH", et:"EST",
  jb:"JOB", "jó":"JOB", ps:"PSA", sl:"PSA",
  prv:"PRO", pv:"PRO", ec:"ECC", so:"SNG", ct:"SNG",
  is:"ISA", jr:"JER", lm:"LAM", ez:"EZK", dn:"DAN",
  ho:"HOS", os:"HOS", jl:"JOL", am:"AMO", ob:"OBA",
  jn:"JON", mi:"MIC", mq:"MIC", na:"NAM",
  hk:"HAB", hc:"HAB", zp:"ZEP", sf:"ZEP",
  hg:"HAG", ag:"HAG", zc:"ZEC", za:"ZEC", ml:"MAL", ma:"MAL"
};

const lxxData = {};
for (const bookObj of parsed) {
  const ab = String(bookObj.abbrev || "").trim().toLowerCase();
  const bkId = ABBREV_TO_ID[ab];
  if (!bkId || lxxData[bkId]) continue;
  lxxData[bkId] = {};
  (bookObj.chapters || []).forEach((chArr, cIdx) => {
    const chNum = String(cIdx + 1);
    lxxData[bkId][chNum] = {};
    chArr.forEach((verseText, vIdx) => {
      lxxData[bkId][chNum][String(vIdx + 1)] = String(verseText).trim();
    });
  });
}

const lxxPath = path.join(DATA_DIR, "lxx.json");
fs.writeFileSync(lxxPath, JSON.stringify(lxxData));
console.log(`✓ Saved ${Object.keys(lxxData).length} canonical OT books to ${lxxPath} (${(fs.statSync(lxxPath).size / 1024 / 1024).toFixed(2)} MB)`);
console.log("First/Last books:", Object.keys(lxxData)[0], "->", Object.keys(lxxData).slice(-1)[0]);
