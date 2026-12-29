import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const TSV_BOOK_TO_ID = {
  Gen:"GEN",Exod:"EXO",Lev:"LEV",Num:"NUM",Deut:"DEU",Josh:"JOS",Judg:"JDG",Ruth:"RUT","1Sam":"1SA","2Sam":"2SA",
  "1Kgs":"1KI","2Kgs":"2KI","1Chr":"1CH","2Chr":"2CH",Ezra:"EZR",Neh:"NEH",Esth:"EST",Job:"JOB",Ps:"PSA",Prov:"PRO",
  Eccl:"ECC",Song:"SNG",Isa:"ISA",Jer:"JER",Lam:"LAM",Ezek:"EZK",Dan:"DAN",Hos:"HOS",Joel:"JOL",Amos:"AMO",
  Obad:"OBA",Jonah:"JON",Mic:"MIC",Nah:"NAM",Hab:"HAB",Zeph:"ZEP",Hag:"HAG",Zech:"ZEC",Mal:"MAL",
  Matt:"MAT",Mark:"MRK",Luke:"LUK",John:"JHN",Acts:"ACT",Rom:"ROM","1Cor":"1CO","2Cor":"2CO",Gal:"GAL",Eph:"EPH",
  Phil:"PHP",Col:"COL","1Thess":"1TH","2Thess":"2TH","1Tim":"1TI","2Tim":"2TI",Titus:"TIT",Phlm:"PHM",Heb:"HEB",
  Jas:"JAS","1Pet":"1PE","2Pet":"2PE","1John":"1JN","2John":"2JN","3John":"3JN",Jude:"JUD",Rev:"REV"
};

const host = ["raw", "githubusercontent", "com"].join(".");
const url = `https://${host}/CrossReferences-org/bible-cross-references/main/tsv/crossreferences_bsb.tsv`;
const tmp = path.join("data", ".tmp_xrefs.tsv");

console.log("Downloading complete 66-book Bible cross-references TSV...");
const code = execSync(`curl -sL -w "%{http_code}" "${url}" -o "${tmp}"`, { encoding: "utf8" }).trim();
if (Number(code) !== 200) throw new Error(`HTTP ${code} downloading cross-references`);

const txt = fs.readFileSync(tmp, "utf8");
fs.unlinkSync(tmp);

const xrefs = {};
let verseCount = 0;

for (const line of txt.split("\n")) {
  const cols = line.split("\t");
  if (cols.length < 5) continue;
  const bookId = TSV_BOOK_TO_ID[cols[0].trim()];
  if (!bookId) continue;
  const key = `${cols[1].trim()}:${cols[2].trim()}`;
  if (!xrefs[bookId]) xrefs[bookId] = {};
  if (!xrefs[bookId][key]) {
    xrefs[bookId][key] = [];
    verseCount++;
  }
  for (const ref of cols[4].split("|")) {
    const clean = ref.trim();
    if (clean && !xrefs[bookId][key].includes(clean) && xrefs[bookId][key].length < 10) {
      xrefs[bookId][key].push(clean);
    }
  }
}

const outPath = path.join("data", "xrefs.json");
fs.writeFileSync(outPath, JSON.stringify(xrefs));
const mb = (fs.statSync(outPath).size / 1024 / 1024).toFixed(2);
console.log(`✓ Saved ${outPath} (${Object.keys(xrefs).length} books, ${verseCount} verses, ${mb} MB)`);

// Wire offline data/xrefs.json into js/bible.js
let bibleJs = fs.readFileSync("js/bible.js", "utf8");
const offlineXrefFn = `let xrefsCache = null;
async function getCrossReferences(bookId, chapter, verse) {
  if (!xrefsCache) {
    const res = await fetch("./data/xrefs.json");
    if (res.ok) xrefsCache = await res.json();
  }
  return xrefsCache?.[bookId]?.[\`\${chapter}:\${verse}\`] || [];
}`;

bibleJs = bibleJs.replace(/async function getCrossReferences\(bookId, chapter, verse\)\s*\{[\s\S]*?return bookMap\[[^\]]+\]\s*\|\|\s*\[\];\s*\}/, offlineXrefFn);
fs.writeFileSync("js/bible.js", bibleJs);
execSync("node --check js/bible.js");
console.log("✓ Wired offline data/xrefs.json into js/bible.js");
