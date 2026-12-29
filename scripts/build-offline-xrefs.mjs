import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const NORM_BOOK_TO_ID = {
  gen:"GEN",genesis:"GEN",exod:"EXO",exo:"EXO",exodus:"EXO",lev:"LEV",leviticus:"LEV",num:"NUM",numbers:"NUM",
  deut:"DEU",deu:"DEU",deuteronomy:"DEU",josh:"JOS",jos:"JOS",joshua:"JOS",judg:"JDG",jdg:"JDG",judges:"JDG",
  ruth:"RUT",rut:"RUT","1sam":"1SA","1sa":"1SA","1samuel":"1SA","2sam":"2SA","2sa":"2SA","2samuel":"2SA",
  "1kgs":"1KI","1ki":"1KI","1kings":"1KI","2kgs":"2KI","2ki":"2KI","2kings":"2KI",
  "1chr":"1CH","1ch":"1CH","1chronicles":"1CH","2chr":"2CH","2ch":"2CH","2chronicles":"2CH",
  ezra:"EZR",ezr:"EZR",neh:"NEH",nehemiah:"NEH",esth:"EST",est:"EST",esther:"EST",job:"JOB",
  ps:"PSA",psa:"PSA",psalm:"PSA",psalms:"PSA",prov:"PRO",pro:"PRO",proverbs:"PRO",
  eccl:"ECC",ecc:"ECC",ecclesiastes:"ECC",song:"SNG",sng:"SNG",songofsolomon:"SNG",songofsongs:"SNG",
  isa:"ISA",isaiah:"ISA",jer:"JER",jeremiah:"JER",lam:"LAM",lamentations:"LAM",ezek:"EZK",ezk:"EZK",ezekiel:"EZK",
  dan:"DAN",daniel:"DAN",hos:"HOS",hosea:"HOS",joel:"JOL",jol:"JOL",amos:"AMO",amo:"AMO",
  obad:"OBA",oba:"OBA",obadiah:"OBA",jonah:"JON",jon:"JON",mic:"MIC",micah:"MIC",nah:"NAM",nam:"NAM",nahum:"NAM",
  hab:"HAB",habakkuk:"HAB",zeph:"ZEP",zep:"ZEP",zephaniah:"ZEP",hag:"HAG",haggai:"HAG",
  zech:"ZEC",zec:"ZEC",zechariah:"ZEC",mal:"MAL",malachi:"MAL",
  matt:"MAT",mat:"MAT",matthew:"MAT",mark:"MRK",mrk:"MRK",mk:"MRK",luke:"LUK",luk:"LUK",lk:"LUK",
  john:"JHN",jhn:"JHN",jn:"JHN",acts:"ACT",act:"ACT",rom:"ROM",romans:"ROM",
  "1cor":"1CO","1co":"1CO","1corinthians":"1CO","2cor":"2CO","2co":"2CO","2corinthians":"2CO",
  gal:"GAL",galatians:"GAL",eph:"EPH",ephesians:"EPH",phil:"PHP",php:"PHP",philippians:"PHP",
  col:"COL",colossians:"COL","1thess":"1TH","1th":"1TH","1thessalonians":"1TH",
  "2thess":"2TH","2th":"2TH","2thessalonians":"2TH","1tim":"1TI","1ti":"1TI","1timothy":"1TI",
  "2tim":"2TI","2ti":"2TI","2timothy":"2TI",titus:"TIT",tit:"TIT",phlm:"PHM",phm:"PHM",philemon:"PHM",
  heb:"HEB",hebrews:"HEB",jas:"JAS",jam:"JAS",james:"JAS",
  "1pet":"1PE","1pe":"1PE","1peter":"1PE","2pet":"2PE","2pe":"2PE","2peter":"2PE",
  "1john":"1JN","1jn":"1JN","1jo":"1JN","2john":"2JN","2jn":"2JN","2jo":"2JN",
  "3john":"3JN","3jn":"3JN","3jo":"3JN",jude:"JUD",jud:"JUD",rev:"REV",revelation:"REV"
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
const unmapped = new Set();
let verseCount = 0;

for (const line of txt.split("\n")) {
  const cols = line.split("\t");
  if (cols.length < 5) continue;
  const rawBook = cols[0].trim();
  if (!rawBook || rawBook.toLowerCase() === "book") continue;
  const norm = rawBook.toLowerCase().replace(/[^a-z0-9]/g, "");
  const bookId = NORM_BOOK_TO_ID[norm];
  if (!bookId) {
    unmapped.add(rawBook);
    continue;
  }
  const ch = cols[1].trim();
  const vs = cols[2].trim();
  if (!ch || !vs) continue;

  const key = `${ch}:${vs}`;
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

if (unmapped.size) console.log("Unmapped labels:", [...unmapped]);
const outPath = path.join("data", "xrefs.json");
fs.writeFileSync(outPath, JSON.stringify(xrefs));
const mb = (fs.statSync(outPath).size / 1024 / 1024).toFixed(2);
console.log(`✓ Saved ${outPath} (${Object.keys(xrefs).length} books, ${verseCount} verses, ${mb} MB)`);
console.log("✓ Sample 2 John 1:1:", xrefs["2JN"]?.["1:1"]);
console.log("✓ Sample 2 John 1:3:", xrefs["2JN"]?.["1:3"]);

let sw = fs.readFileSync("sw.js", "utf8");
sw = sw.replace(/const CACHE_NAME\s*=\s*['"][^'"]+['"];/, `const CACHE_NAME = "preachers-bible-sa-xrefs66-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);
execSync("node --check sw.js");
