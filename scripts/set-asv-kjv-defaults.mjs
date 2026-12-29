import fs from "node:fs";
import { execSync } from "node:child_process";

// 1. Update js/app.js so primary default is "ASV" and parallel default is "KJV"
const appPath = "js/app.js";
if (fs.existsSync(appPath)) {
  let appJs = fs.readFileSync(appPath, "utf8");

  appJs = appJs
    .replace(/bibleId:\s*(?:59|111|"ESV"|'ESV'|"ASV"|'ASV')/, 'bibleId: "ASV"')
    .replace(/compareBibleId:\s*(?:"CZB24"|'CZB24'|59|111|"KJV"|'KJV'|1)/, 'compareBibleId: "KJV"');

  fs.writeFileSync(appPath, appJs);
  console.log('✓ Set default primary translation to "ASV" and parallel translation to "KJV" in js/app.js');
}

// 2. Update js/bible.js fallbacks & dropdown selection handlers so string IDs ("ASV", "KJV", "CZB24") work seamlessly
const biblePath = "js/bible.js";
if (fs.existsSync(biblePath)) {
  let bibleJs = fs.readFileSync(biblePath, "utf8");

  // Fix fallback selection in rebuildTranslationSelects
  bibleJs = bibleJs
    .replace(/\$\("selTranslation"\)\.value\s*=\s*[^;]+;/g, '$("selTranslation").value = MOCK_BIBLES[cur1] ? cur1 : "ASV";')
    .replace(/\$\("selCompareTranslation"\)\.value\s*=\s*[^;]+;/g, '$("selCompareTranslation").value = MOCK_BIBLES[cur2] ? cur2 : "KJV";')
    // Ensure changing dropdowns preserves string IDs ("ASV", "KJV", "CZB24") instead of coercing them to NaN via Number()
    .replace(
      /\$\("selTranslation"\)\.onchange\s*=\s*e\s*=>\s*\{\s*state\.bibleId\s*=\s*Number\(e\.target\.value\);/g,
      '$("selTranslation").onchange = e => { const v = e.target.value; state.bibleId = /^\\d+$/.test(v) ? Number(v) : v;'
    )
    .replace(
      /\$\("selCompareTranslation"\)\.onchange\s*=\s*e\s*=>\s*\{\s*state\.compareBibleId\s*=\s*Number\(e\.target\.value\);/g,
      '$("selCompareTranslation").onchange = e => { const v = e.target.value; state.compareBibleId = /^\\d+$/.test(v) ? Number(v) : v;'
    )
    // Update default pill fallback abbreviations to ASV and KJV
    .replace(/const primaryAbbr = MOCK_BIBLES\[state\.bibleId\]\?\.abbr \|\| ["'][^"']+["'];/g, 'const primaryAbbr = MOCK_BIBLES[state.bibleId]?.abbr || "ASV";')
    .replace(/const secAbbr = MOCK_BIBLES\[state\.compareBibleId\]\?\.abbr \|\| ["'][^"']+["'];/g, 'const secAbbr = MOCK_BIBLES[state.compareBibleId]?.abbr || "KJV";');

  fs.writeFileSync(biblePath, bibleJs);
  console.log('✓ Updated js/bible.js dropdown selection, string ID handling, and ASV vs KJV pill labels');
}

// 3. Bump sw.js cache version so the browser immediately loads the updated JS
const swPath = "sw.js";
if (fs.existsSync(swPath)) {
  let sw = fs.readFileSync(swPath, "utf8");
  sw = sw.replace(
    /const CACHE_NAME\s*=\s*['"][^'"]+['"];/,
    `const CACHE_NAME = "preachers-bible-sa-asv-kjv-default-${Date.now()}";`
  );
  fs.writeFileSync(swPath, sw);
  console.log("✓ Bumped sw.js cache version");
}

// 4. Verify syntax of all modified files
for (const file of ["js/app.js", "js/bible.js", "js/config.js", "sw.js"]) {
  if (fs.existsSync(file)) {
    execSync(`node --check ${file}`);
    console.log(`✓ Syntax OK: ${file}`);
  }
}

console.log("\n✅ ASV set as default version & ASV vs KJV set as default Parallel mode!");
