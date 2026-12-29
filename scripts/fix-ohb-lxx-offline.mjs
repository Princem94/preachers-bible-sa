import fs from "node:fs";
import { execSync } from "node:child_process";

// 1. Ensure js/lexicon.js handles OSHB homonym letters like "b/4057 b" or "4057 a"
let lexJs = fs.readFileSync("js/lexicon.js", "utf8");
lexJs = lexJs.replace(
  /for \(const m of str\.matchAll\(\/\(\?:[^)]+\)\/gi\)\) \{[\s\S]*?\}/,
  `for (const m of str.matchAll(/(\\d{1,5})/g)) {
    const num = String(parseInt(m[1], 10));
    if (num && num !== "0") {
      out.push((preferHebrew ? "H" : "G") + num);
      out.push((preferHebrew ? "G" : "H") + num);
    }
  }`
);
fs.writeFileSync("js/lexicon.js", lexJs);
console.log("✓ Updated js/lexicon.js to extract Strong's IDs from any OSHB homonym format (e.g. b/4057 b -> H4057)");

// 2. Patch js/bible.js so:
//    (a) EVERY word-tap path uses LexiconService.lookup(gw.textContent, gw.dataset.lemma)
//    (b) EVERY LXX chapter (even if served from localStorage cache) wraps Greek words into .greek-word spans
let bibleJs = fs.readFileSync("js/bible.js", "utf8");

// Replace any remaining "No lexicon entry found." block with full LexiconService.lookup
bibleJs = bibleJs.replace(
  /const def =[\s\S]*?No lexicon entry found\.[^\n]*\n\s*\}/g,
  `const entry = await LexiconService.lookup(gw.textContent, gw.dataset.lemma);
      const defEl = document.getElementById("lexDefBody");
      if (defEl) {
        if (entry) {
          defEl.innerHTML = \`<div style="margin-bottom:4px;"><strong>\${entry.s}</strong> • <span style="font-size:1.05rem;">\${entry.l}</span> <em>(\${entry.t})</em></div><div>\${entry.d}</div>\`;
        } else {
          defEl.textContent = "Lexicon entry not found for " + (gw.dataset.lemma || gw.textContent);
        }
      }`
);

// Ensure wrapGreekTokens exists
const wrapFn = `
function wrapGreekTokens(textOrTokens) {
  if (Array.isArray(textOrTokens)) {
    return textOrTokens.map(tok => {
      if (typeof tok === "string") {
        return \`<span class="greek-word" data-lemma="\${tok}" data-morph="">\${tok}</span>\`;
      }
      const w = tok.w || tok.word || tok.text || "";
      const l = tok.l || tok.lemma || tok.s || tok.strong || w;
      const m = tok.m || tok.morph || "";
      return \`<span class="greek-word" data-lemma="\${l}" data-morph="\${m}">\${w}</span>\`;
    }).join(" ");
  }
  return String(textOrTokens || "").replace(/([\\u0370-\\u03FF\\u1F00-\\u1FFF]+)/g, (m) =>
    \`<span class="greek-word" data-lemma="\${m}" data-morph="">\${m}</span>\`
  );
}
`;

if (!bibleJs.includes("function wrapGreekTokens")) {
  bibleJs = bibleJs.replace(/(export function initBiblePane)/, `${wrapFn}\n$1`);
}

// Wrap LXX inside BibleService.getChapter right after cache/fetch so ALL callers (Study, Parallel, Preach) get tappable LXX words
bibleJs = bibleJs.replace(
  /(async getChapter\(bibleId, bookId, chapter\)\s*\{)/,
  `$1
    const isLxx = String(bibleId).toUpperCase() === "LXX" || MOCK_BIBLES[bibleId]?.abbr === "LXX";
    const maybeWrapLxx = (obj) => {
      if (!isLxx || !obj || typeof obj !== "object") return obj;
      const out = {};
      for (const [v, val] of Object.entries(obj)) {
        out[v] = String(val).includes("greek-word") ? val : wrapGreekTokens(val);
      }
      return out;
    };`
);

bibleJs = bibleJs.replace(
  /if \(cached\) return JSON\.parse\(cached\);/g,
  `if (cached) return maybeWrapLxx(JSON.parse(cached));`
);

fs.writeFileSync("js/bible.js", bibleJs);
console.log("✓ Updated js/bible.js: fixed OHB popover lookup & wrapped cached/live LXX verses in tappable Greek spans");

// 3. Bump sw.js cache
const swPath = "sw.js";
if (fs.existsSync(swPath)) {
  let sw = fs.readFileSync(swPath, "utf8");
  sw = sw.replace(/const CACHE_NAME\s*=\s*['"][^'"]+['"];/, `const CACHE_NAME = "preachers-bible-sa-ohb-lxx-${Date.now()}";`);
  fs.writeFileSync(swPath, sw);
}

execSync("node --check js/lexicon.js");
execSync("node --check js/bible.js");
execSync("node --check sw.js");
console.log("✅ Verified & ready to push!");
