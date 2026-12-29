import fs from "node:fs";
import { execSync } from "node:child_process";

// 1. Safely update js/lexicon.js:
//    - Preserve uppercase Greek letters before lowercasing (fixes Μωυσῆς)
//    - Extract Strong's numbers from ANY OSHB homonym format (e.g. "b/4057 b" -> "H4057")
let lexJs = fs.readFileSync("js/lexicon.js", "utf8");
lexJs = lexJs.replace(/\.replace\(\/\[\^α-ω\]\/gi,\s*""\)/g, `.replace(/[^α-ωΑ-Ω]/g, "")`);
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
console.log("✓ Safely updated js/lexicon.js");

// 2. Safely update js/bible.js without touching event listener braces:
let bibleJs = fs.readFileSync("js/bible.js", "utf8");

// Replace any "No lexicon entry found." string with a full LexiconService.lookup() call
bibleJs = bibleJs.replace(
  /const def = await[\s\S]*?if \(defEl\) defEl\.textContent =[^\n]+;/g,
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

// Replace any remaining "Loading definition..." + lookupGreekDef block safely via exact regex
bibleJs = bibleJs.replace(
  /if \(defEl\) defEl\.textContent = ["']Loading definition\.\.\.["'];\s*const def = await[\s\S]*?if \(defEl\) defEl\.textContent =[^\n]+;/g,
  `if (defEl) defEl.textContent = "Loading definition...";
      const entry = await LexiconService.lookup(gw.textContent, gw.dataset.lemma);
      if (defEl) {
        if (entry) {
          defEl.innerHTML = \`<div style="margin-bottom:4px;"><strong>\${entry.s}</strong> • <span style="font-size:1.05rem;">\${entry.l}</span> <em>(\${entry.t})</em></div><div>\${entry.d}</div>\`;
        } else {
          defEl.textContent = "Lexicon entry not found for " + (gw.dataset.lemma || gw.textContent);
        }
      }`
);

fs.writeFileSync("js/bible.js", bibleJs);
console.log("✓ Safely updated js/bible.js");

// 3. Bump sw.js cache
let sw = fs.readFileSync("sw.js", "utf8");
sw = sw.replace(/const CACHE_NAME\s*=\s*['"][^'"]+['"];/, `const CACHE_NAME = "preachers-bible-sa-restored-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);

for (const f of ["js/lexicon.js", "js/bible.js", "sw.js"]) {
  execSync(`node --check ${f}`);
}
console.log("✅ Syntax verified across all files!");
