import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const outDir = path.join("data", "lxx-morph");
fs.mkdirSync(outDir, { recursive: true });

function fetchText(urls) {
  for (const url of urls) {
    const tmp = path.join(outDir, `.tmp_${Date.now()}_${Math.random().toString(36).slice(2)}.txt`);
    try {
      const code = execSync(
        `curl -sL --connect-timeout 15 -w "%{http_code}" -A "Mozilla/5.0" "${url}" -o "${tmp}"`,
        { encoding: "utf8" }
      ).trim();
      if (Number(code) === 200 && fs.existsSync(tmp) && fs.statSync(tmp).size > 200) {
        return fs.readFileSync(tmp, "utf8");
      }
    } catch {} finally {
      if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
    }
  }
  return null;
}

const normGreek = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ς/g, "σ")
    .replace(/[^α-ωΑ-Ω]/g, "")
    .toLowerCase();

// 39 OT books mapped to OpenScriptorium/lxx-morph & QuantForgeSoftware/lxx book slugs
const OT_BOOKS = [
  ["GEN", "genesis", "Gen"], ["EXO", "exodus", "Exod"], ["LEV", "leviticus", "Lev"],
  ["NUM", "numbers", "Num"], ["DEU", "deuteronomy", "Deut"], ["JOS", "joshua", "Josh"],
  ["JDG", "judges", "Judg"], ["RUT", "ruth", "Ruth"], ["1SA", "1_samuel", "1Sam"],
  ["2SA", "2_samuel", "2Sam"], ["1KI", "1_kings", "1Kgs"], ["2KI", "2_kings", "2Kgs"],
  ["1CH", "1_chronicles", "1Chr"], ["2CH", "2_chronicles", "2Chr"], ["EZR", "ezra", "Ezra"],
  ["NEH", "nehemiah", "Neh"], ["EST", "esther", "Esth"], ["JOB", "job", "Job"],
  ["PSA", "psalms", "Ps"], ["PRO", "proverbs", "Prov"], ["ECC", "ecclesiastes", "Eccl"],
  ["SNG", "song_of_solomon", "Song"], ["ISA", "isaiah", "Isa"], ["JER", "jeremiah", "Jer"],
  ["LAM", "lamentations", "Lam"], ["EZK", "ezekiel", "Ezek"], ["DAN", "daniel", "Dan"],
  ["HOS", "hosea", "Hos"], ["JOL", "joel", "Joel"], ["AMO", "amos", "Amos"],
  ["OBA", "obadiah", "Obad"], ["JON", "jonah", "Jonah"], ["MIC", "micah", "Mic"],
  ["NAM", "nahum", "Nah"], ["HAB", "habakkuk", "Hab"], ["ZEP", "zephaniah", "Zeph"],
  ["HAG", "haggai", "Hag"], ["ZEC", "zechariah", "Zech"], ["MAL", "malachi", "Mal"]
];

const greekLexPath = path.join("data", "lexicon", "greek.json");
const greekLex = fs.existsSync(greekLexPath)
  ? JSON.parse(fs.readFileSync(greekLexPath, "utf8"))
  : { byStrong: {}, byLemma: {} };
if (!greekLex.bySurface) greekLex.bySurface = {};

const GH = "https://github.com";
const JSD = "https://jsdelivr.net";
const RAW = "https://githubusercontent.com";

let downloadedBooks = 0;

for (const [bookId, slug, osis] of OT_BOOKS) {
  const raw = fetchText([
    `${GH}/OpenScriptorium/lxx-morph/raw/main/db/seeds/lxx_morph/${slug}.json`,
    `${JSD}/OpenScriptorium/lxx-morph@main/db/seeds/lxx_morph/${slug}.json`,
    `${RAW}/OpenScriptorium/lxx-morph/main/db/seeds/lxx_morph/${slug}.json`
  ]);
  if (!raw) {
    console.log(`! Skipped ${bookId} (${slug}) — mirror unavailable`);
    continue;
  }

  const parsed = JSON.parse(raw);
  const tokens = Array.isArray(parsed) ? parsed : (parsed.tokens || parsed.words || []);
  const bookChapters = {};

  for (const tok of tokens) {
    const ch = String(tok.chapter || tok.ch || tok.c || "");
    const vs = String(tok.verse || tok.vs || tok.v || "");
    const w = tok.surface || tok.word || tok.text || "";
    const l = tok.lemma || w;
    const m = [tok.pos, tok.parsing || tok.morph].filter(Boolean).join(" • ");
    if (!ch || !vs || !w) continue;

    if (!bookChapters[ch]) bookChapters[ch] = {};
    if (!bookChapters[ch][vs]) bookChapters[ch][vs] = [];
    bookChapters[ch][vs].push({ w, l, m });

    // Index surface form -> dictionary lemma so even unannotated LXX verses resolve
    const surfKey = normGreek(w);
    const lemKey = normGreek(l);
    if (surfKey && lemKey && surfKey !== lemKey && !greekLex.bySurface[surfKey]) {
      greekLex.bySurface[surfKey] = l;
    }
  }

  fs.writeFileSync(path.join(outDir, `${bookId}.json`), JSON.stringify(bookChapters));
  downloadedBooks++;
  console.log(`✓ Built data/lxx-morph/${bookId}.json (${Object.keys(bookChapters).length} ch, ${tokens.length} tagged words)`);
}

// Also enrich greekLex.byLemma with Open Scriptures LxxLemmas if available
const lxxLemRaw = fetchText([
  `${GH}/openscriptures/GreekResources/raw/master/LxxLemmas/LxxLemmas.txt`,
  `${JSD}/openscriptures/GreekResources@master/LxxLemmas/LxxLemmas.txt`,
  `${RAW}/openscriptures/GreekResources/master/LxxLemmas/LxxLemmas.txt`
]);
if (lxxLemRaw) {
  let mapped = 0;
  for (const line of lxxLemRaw.split("\n")) {
    const parts = line.split(/\t+/);
    if (parts.length >= 2) {
      const lxxNorm = normGreek(parts[0]);
      const gntNorm = normGreek(parts[1]);
      if (lxxNorm && gntNorm && greekLex.byLemma[gntNorm] && !greekLex.byLemma[lxxNorm]) {
        greekLex.byLemma[lxxNorm] = greekLex.byLemma[gntNorm];
        mapped++;
      }
    }
  }
  console.log(`✓ Mapped ${mapped} Septuagint-specific lemmas to Strong's Greek definitions`);
}

fs.writeFileSync(greekLexPath, JSON.stringify(greekLex));
console.log(`✅ Completed ${downloadedBooks}/39 OT books in data/lxx-morph/ & updated data/lexicon/greek.json (${(fs.statSync(greekLexPath).size / 1024 / 1024).toFixed(2)} MB)`);
