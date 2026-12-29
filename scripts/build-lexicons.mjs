import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const lexDir = path.join("data", "lexicon");
fs.mkdirSync(lexDir, { recursive: true });

function fetchWithFallback(urls, mustContain = "") {
  for (const url of urls) {
    const tmp = path.join(lexDir, `.tmp_${Date.now()}_${Math.random().toString(36).slice(2)}.txt`);
    try {
      const code = execSync(
        `curl -sL --connect-timeout 15 -w "%{http_code}" -A "Mozilla/5.0" "${url}" -o "${tmp}"`,
        { encoding: "utf8" }
      ).trim();
      if (Number(code) === 200 && fs.existsSync(tmp)) {
        const text = fs.readFileSync(tmp, "utf8");
        if (text.length > 5000 && !text.trimStart().startsWith("<") && (!mustContain || text.includes(mustContain))) {
          return text;
        }
      }
      console.log(`  (mirror ${url} returned invalid/HTML response HTTP ${code}, trying next...)`);
    } catch (e) {
      console.log(`  (mirror ${url} failed: ${e.message.split("\n")[0]}, trying next...)`);
    } finally {
      if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
    }
  }
  throw new Error("All download mirrors failed — verify internet access.");
}

const normGreek = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ς/g, "σ")
    .replace(/[^α-ω]/gi, "")
    .toLowerCase();

const normHebrew = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[\u0591-\u05C7]/g, "")
    .replace(/[^\u05D0-\u05EA]/g, "");

const GH = "https://github.com";
const JSD = "https://jsdelivr.net";
const RAW = "https://githubusercontent.com";

// 1. Download Open Scriptures Strong's Greek dictionary
console.log("Downloading Strong's Greek dictionary...");
const grkRaw = fetchWithFallback([
  `${GH}/openscriptures/strongs/raw/master/greek/strongs-greek-dictionary.js`,
  `${JSD}/openscriptures/strongs@master/greek/strongs-greek-dictionary.js`,
  `${RAW}/openscriptures/strongs/master/greek/strongs-greek-dictionary.js`
], '"G1"');
const grkJsonStr = grkRaw.slice(grkRaw.indexOf("{"), grkRaw.lastIndexOf("}") + 1);
const strongsGreek = JSON.parse(grkJsonStr);

// 2. Download Dodson Greek Lexicon (concise glosses)
console.log("Downloading Dodson Greek Lexicon...");
let dodsonMap = {};
try {
  const dodsonCsv = fetchWithFallback([
    `${GH}/biblicalhumanities/Dodson-Greek-Lexicon/raw/master/dodson.csv`,
    `${JSD}/biblicalhumanities/Dodson-Greek-Lexicon@master/dodson.csv`,
    `${RAW}/biblicalhumanities/Dodson-Greek-Lexicon/master/dodson.csv`
  ], "\t");
  for (const line of dodsonCsv.split("\n")) {
    const cols = line.split("\t");
    if (cols.length >= 6) {
      const num = "G" + String(cols[0]).replace(/^0+/, "");
      dodsonMap[num] = {
        pos: cols[2]?.trim() || "",
        short: cols[4]?.trim() || "",
        long: cols[5]?.trim() || ""
      };
    }
  }
  console.log(`✓ Loaded ${Object.keys(dodsonMap).length} Dodson Greek glosses`);
} catch (e) {
  console.warn("! Dodson glosses skipped:", e.message);
}

const greekOut = { byStrong: {}, byLemma: {} };
for (const [strongId, entry] of Object.entries(strongsGreek)) {
  const dod = dodsonMap[strongId];
  const defParts = [];
  if (dod?.short) defParts.push(`Gloss: ${dod.short}`);
  if (entry.strongs_def) defParts.push(entry.strongs_def.trim());
  if (dod?.long && dod.long !== dod.short) defParts.push(`Lexicon: ${dod.long}`);
  if (entry.kjv_def) defParts.push(`KJV: ${entry.kjv_def.trim()}`);

  const record = {
    s: strongId,
    l: entry.lemma || "",
    t: entry.translit || "",
    p: dod?.pos || "",
    d: defParts.join(" • ").replace(/\s+/g, " ").trim()
  };
  greekOut.byStrong[strongId] = record;
  const k = normGreek(entry.lemma);
  if (k && !greekOut.byLemma[k]) greekOut.byLemma[k] = strongId;
}

fs.writeFileSync(path.join(lexDir, "greek.json"), JSON.stringify(greekOut));
console.log(`✓ Saved data/lexicon/greek.json (${Object.keys(greekOut.byStrong).length} entries, ${(fs.statSync(path.join(lexDir, "greek.json")).size / 1024 / 1024).toFixed(2)} MB)`);

// 3. Download Open Scriptures Strong's Hebrew dictionary
console.log("Downloading Strong's Hebrew dictionary...");
const hebRaw = fetchWithFallback([
  `${GH}/openscriptures/strongs/raw/master/hebrew/strongs-hebrew-dictionary.js`,
  `${JSD}/openscriptures/strongs@master/hebrew/strongs-hebrew-dictionary.js`,
  `${RAW}/openscriptures/strongs/master/hebrew/strongs-hebrew-dictionary.js`
], '"H1"');
const hebJsonStr = hebRaw.slice(hebRaw.indexOf("{"), hebRaw.lastIndexOf("}") + 1);
const strongsHebrew = JSON.parse(hebJsonStr);

const hebrewOut = { byStrong: {}, byLemma: {} };
for (const [strongId, entry] of Object.entries(strongsHebrew)) {
  const defParts = [];
  if (entry.strongs_def) defParts.push(entry.strongs_def.trim());
  if (entry.kjv_def) defParts.push(`KJV: ${entry.kjv_def.trim()}`);
  if (entry.derivation) defParts.push(`Root: ${entry.derivation.trim()}`);

  const record = {
    s: strongId,
    l: entry.lemma || "",
    t: entry.xlit || "",
    pr: entry.pron || "",
    d: defParts.join(" • ").replace(/\s+/g, " ").trim()
  };
  hebrewOut.byStrong[strongId] = record;
  const k = normHebrew(entry.lemma);
  if (k && !hebrewOut.byLemma[k]) hebrewOut.byLemma[k] = strongId;
}

fs.writeFileSync(path.join(lexDir, "hebrew.json"), JSON.stringify(hebrewOut));
console.log(`✓ Saved data/lexicon/hebrew.json (${Object.keys(hebrewOut.byStrong).length} entries, ${(fs.statSync(path.join(lexDir, "hebrew.json")).size / 1024 / 1024).toFixed(2)} MB)`);
