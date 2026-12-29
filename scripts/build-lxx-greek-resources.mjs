import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const resDir = "/tmp/greek-res";
if (!fs.existsSync(resDir)) {
  throw new Error("/tmp/greek-res not found — run the git clone command first.");
}

const normGreek = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ς/g, "σ")
    .replace(/[^α-ωΑ-Ω]/g, "")
    .toLowerCase();

function loadJsGlobal(filePath) {
  const code = fs.readFileSync(filePath, "utf8");
  const sandbox = {};
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);
  return sandbox;
}

// 1. Load GreekWordList.js & gwl2AsLookups.js from openscriptures/GreekResources
const gwlSandbox = loadJsGlobal(path.join(resDir, "GreekWordList.js"));
const gwl = gwlSandbox.greekWordList || Object.values(gwlSandbox)[0] || {};
console.log(`✓ Loaded GreekWordList (${Object.keys(gwl).length} LXX + NT headwords)`);

let asLookups = {};
const gwl2AsPath = path.join(resDir, "gwl2AsLookups.js");
if (fs.existsSync(gwl2AsPath)) {
  const asSandbox = loadJsGlobal(gwl2AsPath);
  asLookups = asSandbox.gwl2AsLookups || Object.values(asSandbox)[0] || {};
  console.log(`✓ Loaded gwl2AsLookups (${Object.keys(asLookups).length} Abbott-Smith cross-links)`);
}

// 2. Load existing data/lexicon/greek.json (Strong's G1-G5523)
const greekLexPath = path.join("data", "lexicon", "greek.json");
const greekLex = fs.existsSync(greekLexPath)
  ? JSON.parse(fs.readFileSync(greekLexPath, "utf8"))
  : { byStrong: {}, byLemma: {} };
if (!greekLex.bySurface) greekLex.bySurface = {};

// 3. Merge all GreekWordList headwords & LXX lemma mappings into data/lexicon/greek.json
let addedLxxEntries = 0;
for (const [key, item] of Object.entries(gwl)) {
  const headword = item.lemma || item.word || key;
  const norm = normGreek(headword);
  if (!norm) continue;

  // Check if Strong's already covers this lemma
  const strongNum = item.strongs || item.strong || (Array.isArray(item.strongs) ? item.strongs[0] : "");
  const cleanStrong = strongNum ? "G" + String(strongNum).replace(/^G/i, "") : "";

  if (cleanStrong && greekLex.byStrong[cleanStrong]) {
    if (!greekLex.byLemma[norm]) {
      greekLex.byLemma[norm] = cleanStrong;
      addedLxxEntries++;
    }
    continue;
  }

  // Otherwise create a dedicated LXX entry (LXX_<key>) using gloss/notes/Abbott-Smith key
  if (!greekLex.byLemma[norm]) {
    const lxxId = `LXX_${key}`;
    const asKeys = asLookups[key] ? (Array.isArray(asLookups[key]) ? asLookups[key].join(", ") : String(asLookups[key])) : "";
    const gloss = item.gloss || item.def || item.definition || (asKeys ? `Septuagint / Classical Greek lemma (Abbott-Smith: ${asKeys})` : "Septuagint (LXX) Greek headword");
    greekLex.byStrong[lxxId] = {
      s: cleanStrong || "LXX",
      l: headword,
      t: item.translit || item.beta || key,
      p: item.pos || "LXX",
      d: gloss
    };
    greekLex.byLemma[norm] = lxxId;
    addedLxxEntries++;
  }
}

// 4. Parse all LxxLemmas/* files to map Septuagint variant/surface lemmas -> canonical headword
const lxxLemDir = path.join(resDir, "LxxLemmas");
if (fs.existsSync(lxxLemDir)) {
  const files = fs.readdirSync(lxxLemDir).filter(f => f.endsWith(".txt") || f.endsWith(".tsv") || f.endsWith(".csv"));
  let mappedVariants = 0;
  for (const f of files) {
    const lines = fs.readFileSync(path.join(lxxLemDir, f), "utf8").split("\n");
    for (const line of lines) {
      const cols = line.trim().split(/[\t,]+/);
      if (cols.length >= 2) {
        const a = normGreek(cols[0]);
        const b = normGreek(cols[1]);
        if (a && b) {
          if (greekLex.byLemma[b] && !greekLex.byLemma[a]) {
            greekLex.byLemma[a] = greekLex.byLemma[b];
            mappedVariants++;
          } else if (greekLex.byLemma[a] && !greekLex.byLemma[b]) {
            greekLex.byLemma[b] = greekLex.byLemma[a];
            mappedVariants++;
          }
        }
      }
    }
  }
  console.log(`✓ Indexed ${mappedVariants} Septuagint lemma variants from LxxLemmas/ (${files.length} files)`);
}

fs.writeFileSync(greekLexPath, JSON.stringify(greekLex));
const mb = (fs.statSync(greekLexPath).size / 1024 / 1024).toFixed(2);
console.log(`✅ Updated data/lexicon/greek.json (+${addedLxxEntries} LXX entries, ${Object.keys(greekLex.byLemma).length} total indexed lemmas, ${mb} MB)`);
