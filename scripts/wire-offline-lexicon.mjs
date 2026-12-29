import fs from "node:fs";
import { execSync } from "node:child_process";

const lexiconServiceJs = `let greekCache = null;
let hebrewCache = null;

const normGreek = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[\\u0300-\\u036f]/g, "")
    .replace(/ς/g, "σ")
    .replace(/[^α-ω]/gi, "")
    .toLowerCase();

const normHebrew = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[\\u0591-\\u05C7]/g, "")
    .replace(/[^\\u05D0-\\u05EA]/g, "");

export const LexiconService = {
  async lookup(wordOrLemma, strongHint = "") {
    const cleanHint = String(strongHint || "").toUpperCase().replace(/[^GH0-9]/g, "");
    const isHebrew = cleanHint.startsWith("H") || /[\\u0590-\\u05FF]/.test(String(wordOrLemma || ""));

    if (isHebrew) {
      if (!hebrewCache) {
        const res = await fetch("./data/lexicon/hebrew.json");
        if (res.ok) hebrewCache = await res.json();
      }
      if (!hebrewCache) return null;
      if (cleanHint && hebrewCache.byStrong[cleanHint]) return hebrewCache.byStrong[cleanHint];

      const raw = normHebrew(wordOrLemma);
      if (!raw) return null;
      const candidates = [raw];
      if (raw.length > 2 && "בהוכלמש".includes(raw[0])) candidates.push(raw.slice(1));
      if (raw.length > 3 && "בהוכלמש".includes(raw[0]) && "בהוכלמש".includes(raw[1])) candidates.push(raw.slice(2));

      for (const c of candidates) {
        const sid = hebrewCache.byLemma[c];
        if (sid && hebrewCache.byStrong[sid]) return hebrewCache.byStrong[sid];
      }
      return null;
    } else {
      if (!greekCache) {
        const res = await fetch("./data/lexicon/greek.json");
        if (res.ok) greekCache = await res.json();
      }
      if (!greekCache) return null;
      if (cleanHint && greekCache.byStrong[cleanHint]) return greekCache.byStrong[cleanHint];

      const k = normGreek(wordOrLemma);
      const sid = greekCache.byLemma[k];
      return (sid && greekCache.byStrong[sid]) || null;
    }
  }
};
`;

fs.writeFileSync("js/lexicon.js", lexiconServiceJs);
console.log("✓ Created js/lexicon.js");

let bibleJs = fs.readFileSync("js/bible.js", "utf8");
if (!bibleJs.includes("./lexicon.js")) {
  bibleJs = `import { LexiconService } from "./lexicon.js";\n` + bibleJs;
}

if (bibleJs.includes("lookupGreekDef")) {
  bibleJs = bibleJs.replace(
    /await lookupGreekDef\(([^)]+)\)/g,
    `(await LexiconService.lookup($1))?.d`
  );
}

bibleJs = bibleJs.replace(
  /["']No lexicon entry found[^"']*["']/g,
  `"Lexicon entry loading or root form not indexed."`
);

fs.writeFileSync("js/bible.js", bibleJs);
console.log("✓ Wired LexiconService into js/bible.js");

const swPath = "sw.js";
if (fs.existsSync(swPath)) {
  let sw = fs.readFileSync(swPath, "utf8");
  for (const asset of ["./js/lexicon.js", "./data/lexicon/greek.json", "./data/lexicon/hebrew.json"]) {
    if (!sw.includes(asset)) {
      sw = sw.replace(/(['"]\.\/index\.html['"],?)/, `$1\n  "${asset}",`);
    }
  }
  sw = sw.replace(/const CACHE_NAME\s*=\s*['"][^'"]+['"];/, `const CACHE_NAME = "preachers-bible-sa-lexicon-${Date.now()}";`);
  fs.writeFileSync(swPath, sw);
  console.log("✓ Precached Greek & Hebrew lexicons in sw.js");
}

for (const f of ["js/lexicon.js", "js/bible.js", "sw.js"]) {
  execSync(`node --check ${f}`);
}
console.log("✅ Verified & ready to push!");
