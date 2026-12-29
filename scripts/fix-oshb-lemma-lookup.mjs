import fs from "node:fs";
import { execSync } from "node:child_process";

const fixedLexiconJs = `let greekCache = null;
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

// Extract Strong's IDs from OSHB codes like "c/7121", "b/776", "H7121", "G3056", "7121 a"
function extractStrongCandidates(input, preferHebrew = false) {
  const str = String(input || "").trim();
  const out = [];
  // Explicit H123 or G123
  for (const m of str.matchAll(/\\b([GH])0*(\\d{1,5})\\b/gi)) {
    out.push(m[1].toUpperCase() + m[2]);
  }
  // Bare numbers inside OSHB slash codes like "c/7121" or "l/4872"
  for (const m of str.matchAll(/(?:^|[\\/\\s])0*(\\d{1,5})(?:[a-z\\s\\/]|$)/gi)) {
    const num = m[1];
    out.push((preferHebrew ? "H" : "G") + num);
    out.push((preferHebrew ? "G" : "H") + num);
  }
  return [...new Set(out)];
}

export const LexiconService = {
  async lookup(wordOrLemma, strongHint = "") {
    const combined = \`\${wordOrLemma || ""} \${strongHint || ""}\`;
    const hasHebrewChars = /[\\u0590-\\u05FF]/.test(combined);
    const hasOshbCode = /(?:^|\\s|\\/)[a-z]?\\/?\\d{1,5}(?:\\s*[a-z])?(?:$|\\s)/i.test(String(strongHint || wordOrLemma || ""));
    const isHebrew = hasHebrewChars || String(strongHint || "").toUpperCase().includes("H") || (hasOshbCode && !/[α-ωΑ-Ω]/.test(combined));

    const candidates = extractStrongCandidates(combined, isHebrew);

    if (isHebrew) {
      if (!hebrewCache) {
        const res = await fetch("./data/lexicon/hebrew.json");
        if (res.ok) hebrewCache = await res.json();
      }
      if (!hebrewCache) return null;

      for (const sid of candidates) {
        if (sid.startsWith("H") && hebrewCache.byStrong[sid]) return hebrewCache.byStrong[sid];
      }

      const raw = normHebrew(wordOrLemma);
      if (raw) {
        const forms = [raw];
        if (raw.length > 2 && "בהוכלמש".includes(raw[0])) forms.push(raw.slice(1));
        if (raw.length > 3 && "בהוכלמש".includes(raw[0]) && "בהוכלמש".includes(raw[1])) forms.push(raw.slice(2));
        for (const f of forms) {
          const sid = hebrewCache.byLemma[f];
          if (sid && hebrewCache.byStrong[sid]) return hebrewCache.byStrong[sid];
        }
      }
      return null;
    } else {
      if (!greekCache) {
        const res = await fetch("./data/lexicon/greek.json");
        if (res.ok) greekCache = await res.json();
      }
      if (!greekCache) return null;

      for (const sid of candidates) {
        if (sid.startsWith("G") && greekCache.byStrong[sid]) return greekCache.byStrong[sid];
      }

      const k = normGreek(strongHint || wordOrLemma);
      const sid = greekCache.byLemma[k];
      return (sid && greekCache.byStrong[sid]) || null;
    }
  }
};
`;

fs.writeFileSync("js/lexicon.js", fixedLexiconJs);
console.log("✓ Updated js/lexicon.js to parse OSHB lemma codes (c/7121 -> H7121)");

// Update js/bible.js word-tap handler to pass both word text and lemma code, and render Strong's + translit + definition
let bibleJs = fs.readFileSync("js/bible.js", "utf8");
bibleJs = bibleJs.replace(
  /const def = await[\s\S]*?if \(defEl\) defEl\.textContent =[^\n]+;/,
  `const entry = await LexiconService.lookup(gw.textContent, gw.dataset.lemma);
      const defEl = document.getElementById("lexDefBody");
      if (defEl) {
        if (entry) {
          defEl.innerHTML = \`<div style="margin-bottom:4px;"><strong>\${entry.s}</strong> • <span style="font-size:1.05rem;">\${entry.l}</span> <em>(\${entry.t})</em></div><div>\${entry.d}</div>\`;
        } else {
          defEl.textContent = "Lexicon entry not found for " + gw.dataset.lemma;
        }
      }`
);

fs.writeFileSync("js/bible.js", bibleJs);
console.log("✓ Updated js/bible.js popover to show Strong's ID, root lemma, transliteration & definition");

const swPath = "sw.js";
if (fs.existsSync(swPath)) {
  let sw = fs.readFileSync(swPath, "utf8");
  sw = sw.replace(/const CACHE_NAME\s*=\s*['"][^'"]+['"];/, `const CACHE_NAME = "preachers-bible-sa-oshb-${Date.now()}";`);
  fs.writeFileSync(swPath, sw);
}

execSync("node --check js/lexicon.js");
execSync("node --check js/bible.js");
execSync("node --check sw.js");
console.log("✅ Verified & ready to push!");
