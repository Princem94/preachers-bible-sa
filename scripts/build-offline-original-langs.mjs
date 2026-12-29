import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const DATA_DIR = path.join("data", "bibles");
fs.mkdirSync(DATA_DIR, { recursive: true });

const HOST = ["raw", "githubusercontent", "com"].join(".");

function fetchText(url) {
  const tmp = path.join(DATA_DIR, `.tmp_${Date.now()}_${Math.random().toString(36).slice(2)}`);
  try {
    execSync(`curl -fsSL --retry 2 "${url}" -o "${tmp}"`, { stdio: "pipe" });
    let txt = fs.readFileSync(tmp, "utf8");
    if (txt.charCodeAt(0) === 0xFEFF) txt = txt.slice(1);
    return txt;
  } finally {
    if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
  }
}

// 1. Build OGNT (MorphGNT SBLGNT — all 27 NT books with word-by-word surface, lemma & morphology)
const NT_MORPH_FILES = {
  MAT:"61-Mt",MRK:"62-Mk",LUK:"63-Lk",JHN:"64-Jn",ACT:"65-Ac",ROM:"66-Ro",
  "1CO":"67-1Co","2CO":"68-2Co",GAL:"69-Ga",EPH:"70-Eph",PHP:"71-Php",COL:"72-Col",
  "1TH":"73-1Th","2TH":"74-2Th","1TI":"75-1Ti","2TI":"76-2Ti",TIT:"77-Tit",PHM:"78-Phm",
  HEB:"79-Heb",JAS:"80-Jas","1PE":"81-1Pe","2PE":"82-2Pe","1JN":"83-1Jn","2JN":"84-2Jn",
  "3JN":"85-3Jn",JUD:"86-Jud",REV:"87-Re"
};

function decodeMorph(pos, p) {
  const posMap = { "A-":"Adj", "C-":"Conj", "D-":"Adv", "I-":"Interj", "N-":"Noun", "P-":"Prep", "RA":"Article", "RD":"Dem Pron", "RI":"Interrog/Indef", "RP":"Pers Pron", "RR":"Rel Pron", "V-":"Verb", "X-":"Particle" };
  const tMap = { P:"Pres", I:"Imperf", F:"Fut", A:"Aor", X:"Perf", Y:"Plup" };
  const vMap = { A:"Act", M:"Mid", P:"Pass" };
  const mMap = { I:"Ind", D:"Impv", S:"Subj", O:"Opt", N:"Inf", P:"Ptcp" };
  const cMap = { N:"Nom", G:"Gen", D:"Dat", A:"Acc" };
  const nMap = { S:"Sg", P:"Pl" };
  const gMap = { M:"Masc", F:"Fem", N:"Neut" };
  let parts = [posMap[pos] || pos];
  if (p && p.length >= 8) {
    if (p[0] !== "-") parts.push(p[0] + "p");
    if (tMap[p[1]]) parts.push(tMap[p[1]]);
    if (vMap[p[2]]) parts.push(vMap[p[2]]);
    if (mMap[p[3]]) parts.push(mMap[p[3]]);
    if (cMap[p[4]]) parts.push(cMap[p[4]]);
    if (nMap[p[5]]) parts.push(nMap[p[5]]);
    if (gMap[p[6]]) parts.push(gMap[p[6]]);
  }
  return parts.join(" • ");
}

process.stdout.write("Building offline OGNT (27 NT books with morphology)... ");
const ogntData = {};
for (const [bookId, code] of Object.entries(NT_MORPH_FILES)) {
  const raw = fetchText(`https://${HOST}/morphgnt/sblgnt/master/${code}-morphgnt.txt`);
  ogntData[bookId] = {};
  for (const line of raw.split("\n")) {
    const cols = line.trim().split(/\s+/);
    if (cols.length < 7) continue;
    const ch = String(parseInt(cols[0].slice(2, 4), 10));
    const vs = String(parseInt(cols[0].slice(4, 6), 10));
    if (!ogntData[bookId][ch]) ogntData[bookId][ch] = {};
    if (!ogntData[bookId][ch][vs]) ogntData[bookId][ch][vs] = [];
    ogntData[bookId][ch][vs].push({
      t: cols[3],
      l: cols[6],
      m: decodeMorph(cols[1], cols[2])
    });
  }
}
const ogntPath = path.join(DATA_DIR, "ognt.json");
fs.writeFileSync(ogntPath, JSON.stringify(ogntData));
console.log(`✓ Saved ${Object.keys(ogntData).length} books (${(fs.statSync(ogntPath).size / 1024 / 1024).toFixed(2)} MB)`);

// 2. Build OHB (Open Scriptures Hebrew Bible — all 39 OT books with word-by-word surface, Strong's lemma & morphology)
const OT_BOOKS = [
  ["GEN","Gen"],["EXO","Exod"],["LEV","Lev"],["NUM","Num"],["DEU","Deut"],
  ["JOS","Josh"],["JDG","Judg"],["RUT","Ruth"],["1SA","1Sam"],["2SA","2Sam"],
  ["1KI","1Kgs"],["2KI","2Kgs"],["1CH","1Chr"],["2CH","2Chr"],["EZR","Ezra"],
  ["NEH","Neh"],["EST","Esth"],["JOB","Job"],["PSA","Ps"],["PRO","Prov"],
  ["ECC","Eccl"],["SNG","Song"],["ISA","Isa"],["JER","Jer"],["LAM","Lam"],
  ["EZK","Ezek"],["DAN","Dan"],["HOS","Hos"],["JOL","Joel"],["AMO","Amos"],
  ["OBA","Obad"],["JON","Jonah"],["MIC","Mic"],["NAM","Nah"],["HAB","Hab"],
  ["ZEP","Zeph"],["HAG","Hag"],["ZEC","Zech"],["MAL","Mal"]
];

process.stdout.write("Building offline OHB (39 OT books with Hebrew morphology)... ");
const ohbData = {};
for (const [bookId, osisName] of OT_BOOKS) {
  const xml = fetchText(`https://${HOST}/openscriptures/morphhb/master/wlc/${osisName}.xml`);
  ohbData[bookId] = {};
  const verseRegex = /<verse\s+osisID="[^."]+\.(\d+)\.(\d+)">([\s\S]*?)<\/verse>/g;
  let vMatch;
  while ((vMatch = verseRegex.exec(xml)) !== null) {
    const ch = String(parseInt(vMatch[1], 10));
    const vs = String(parseInt(vMatch[2], 10));
    const inner = vMatch[3];
    if (!ohbData[bookId][ch]) ohbData[bookId][ch] = {};
    const words = [];
    const wRegex = /<w([^>]*)>([\s\S]*?)<\/w>/g;
    let wMatch;
    while ((wMatch = wRegex.exec(inner)) !== null) {
      const attrs = wMatch[1];
      const text = wMatch[2].replace(/<[^>]+>/g, "").replace(/\//g, "").trim();
      const lemmaM = attrs.match(/lemma="([^"]+)"/);
      const morphM = attrs.match(/morph="([^"]+)"/);
      if (text) {
        words.push({
          t: text,
          l: lemmaM ? lemmaM[1] : "",
          m: morphM ? morphM[1] : ""
        });
      }
    }
    ohbData[bookId][ch][vs] = words;
  }
}
const ohbPath = path.join(DATA_DIR, "ohb.json");
fs.writeFileSync(ohbPath, JSON.stringify(ohbData));
console.log(`✓ Saved ${Object.keys(ohbData).length} books (${(fs.statSync(ohbPath).size / 1024 / 1024).toFixed(2)} MB)`);

// 3. Patch js/bible.js so OGNT and OHB load directly from data/bibles/ognt.json and data/bibles/ohb.json offline
const biblePath = "js/bible.js";
if (fs.existsSync(biblePath)) {
  let bibleJs = fs.readFileSync(biblePath, "utf8");

  // Detect the exact word-array prefix key used in js/bible.js (e.g. "_w_" or "_ *w* ")
  const wKeyMatch = bibleJs.match(/verses\[(["']_[^"']+["'])\s*\+\s*v\]/);
  const wPrefix = wKeyMatch ? wKeyMatch[1] : '"_w_"';

  const origLangLoader = `
let offlineOgntCache = null;
let offlineOhbCache = null;
async function getOfflineOriginalChapter(langId, bookId, chapter) {
  const isGreek = langId === "OGNT";
  const file = isGreek ? "./data/bibles/ognt.json" : "./data/bibles/ohb.json";
  try {
    if (isGreek && !offlineOgntCache) {
      const r = await fetch(file);
      if (r.ok) offlineOgntCache = await r.json();
    } else if (!isGreek && !offlineOhbCache) {
      const r = await fetch(file);
      if (r.ok) offlineOhbCache = await r.json();
    }
    const cache = isGreek ? offlineOgntCache : offlineOhbCache;
    const chObj = cache?.[bookId]?.[String(chapter)];
    if (!chObj) {
      return { 1: isGreek ? "OGNT covers New Testament books (Matthew–Revelation)." : "OHB covers Old Testament books (Genesis–Malachi)." };
    }
    const verses = {};
    for (const [v, words] of Object.entries(chObj)) {
      verses[v] = words.map(w => w.t).join(" ");
      verses[${wPrefix} + v] = words;
    }
    return verses;
  } catch (e) {
    return null;
  }
}
`;

  if (!bibleJs.includes("getOfflineOriginalChapter")) {
    bibleJs = origLangLoader + "\n" + bibleJs;
    bibleJs = bibleJs.replace(
      /(async getChapter\(bibleId, bookId, chapter\)\s*\{)/,
      `$1\n    if (String(bibleId) === "OGNT" || String(bibleId) === "OHB") {\n      const origCh = await getOfflineOriginalChapter(String(bibleId), bookId, chapter);\n      if (origCh) return origCh;\n    }`
    );
    fs.writeFileSync(biblePath, bibleJs);
    console.log("✓ Wired offline OGNT & OHB word-by-word loaders into js/bible.js");
  }
}

// 4. Add data/bibles/ognt.json & data/bibles/ohb.json to sw.js precache and bump version
const swPath = "sw.js";
if (fs.existsSync(swPath)) {
  let sw = fs.readFileSync(swPath, "utf8");
  for (const asset of ["./data/bibles/ognt.json", "./data/bibles/ohb.json"]) {
    if (!sw.includes(asset)) {
      sw = sw.replace(/(['"]\.\/index\.html['"],?)/, `$1\n  "${asset}",`);
    }
  }
  sw = sw.replace(/const CACHE_NAME\s*=\s*['"][^'"]+['"];/, `const CACHE_NAME = "preachers-bible-sa-orig-langs-${Date.now()}";`);
  fs.writeFileSync(swPath, sw);
  console.log("✓ Precached ognt.json and ohb.json in sw.js");
}

for (const f of ["js/bible.js", "sw.js"]) {
  if (fs.existsSync(f)) execSync(`node --check ${f}`);
}
console.log("\n✅ Offline OGNT (Greek NT) & OHB (Hebrew OT) with lexical morphology ready!");
