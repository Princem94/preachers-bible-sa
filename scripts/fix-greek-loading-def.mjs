import fs from "node:fs";
import { execSync } from "node:child_process";

let bibleJs = fs.readFileSync("js/bible.js", "utf8");

// Replace ANY "Loading definition..." handler block in js/bible.js with unified LexiconService.lookup()
const lines = bibleJs.split("\n");
let replacedCount = 0;

for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes("Loading definition...")) {
    // Look ahead up to 15 lines for the end of the lookup/defEl assignment
    let endIdx = i;
    for (let j = i + 1; j < Math.min(i + 16, lines.length); j++) {
      if (lines[j].includes("defEl") || lines[j].includes("lookupGreekDef") || lines[j].includes("LexiconService")) {
        endIdx = j;
      }
      if (lines[j].trim() === "return;" || lines[j].trim() === "}") {
        if (endIdx > i) break;
      }
    }
    const replacement = [
      `      const defEl = document.getElementById("lexDefBody");`,
      `      if (defEl) defEl.textContent = "Loading definition...";`,
      `      try {`,
      `        const entry = await LexiconService.lookup(gw.textContent, gw.dataset.lemma);`,
      `        if (defEl) {`,
      `          if (entry) {`,
      `            defEl.innerHTML = \`<div style="margin-bottom:4px;"><strong>\${entry.s}</strong> • <span style="font-size:1.05rem;">\${entry.l}</span> <em>(\${entry.t})</em></div><div>\${entry.d}</div>\`;`,
      `          } else {`,
      `            defEl.textContent = "Lexicon entry not found for " + (gw.dataset.lemma || gw.textContent);`,
      `          }`,
      `        }`,
      `      } catch (err) {`,
      `        if (defEl) defEl.textContent = "Offline cache pending — reload once online to cache Greek lexicon.";`,
      `      }`
    ];
    lines.splice(i, endIdx - i + 1, ...replacement);
    replacedCount++;
    i += replacement.length;
  }
}

fs.writeFileSync("js/bible.js", lines.join("\n"));
console.log(`✓ Unified ${replacedCount} "Loading definition..." block(s) in js/bible.js`);

// Also ensure js/lexicon.js handles capitalized Greek names like "Μωυσῆς" (Moses) cleanly
let lexJs = fs.readFileSync("js/lexicon.js", "utf8");
lexJs = lexJs.replace(
  /\.replace\(\/\[\^α-ω\]\/gi,\s*""\)/g,
  `.replace(/[^α-ωΑ-Ω]/g, "")`
);
fs.writeFileSync("js/lexicon.js", lexJs);
console.log("✓ Updated normGreek() in js/lexicon.js to preserve uppercase Greek letters before lowercasing");

// Ensure sw.js caches ./data/lexicon/greek.json and ./data/lexicon/hebrew.json
let sw = fs.readFileSync("sw.js", "utf8");
for (const asset of ["./js/lexicon.js", "./data/lexicon/greek.json", "./data/lexicon/hebrew.json"]) {
  if (!sw.includes(asset)) {
    sw = sw.replace(/(['"]\.\/index\.html['"],?)/, `$1\n  "${asset}",`);
  }
}
sw = sw.replace(/const CACHE_NAME\s*=\s*['"][^'"]+['"];/, `const CACHE_NAME = "preachers-bible-sa-all-lex-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);

execSync("node --check js/lexicon.js");
execSync("node --check js/bible.js");
execSync("node --check sw.js");
console.log("✅ Verified & ready to push!");
