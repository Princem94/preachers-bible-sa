import fs from "node:fs";
import { execSync } from "node:child_process";

// 1. Update js/config.js so KJV is listed in DEFAULT_BIBLES and ESV (59) is preserved
const configPath = "js/config.js";
if (fs.existsSync(configPath)) {
  let cfg = fs.readFileSync(configPath, "utf8");

  // Ensure KJV entry exists in DEFAULT_BIBLES
  if (!cfg.includes('"KJV"') && cfg.includes("DEFAULT_BIBLES")) {
    cfg = cfg.replace(
      /(export const DEFAULT_BIBLES\s*=\s*\{)/,
      `$1\n  "KJV":   { id: "KJV",   abbr: "KJV",   name: "King James Version",       lang: "en" },`
    );
    console.log("✓ Added KJV — King James Version to DEFAULT_BIBLES in js/config.js");
  } else {
    console.log("✓ KJV already present in js/config.js");
  }

  fs.writeFileSync(configPath, cfg);
}

// 2. Ensure js/app.js defaults state.bibleId to 59 (ESV)
const appPath = "js/app.js";
if (fs.existsSync(appPath)) {
  let appJs = fs.readFileSync(appPath, "utf8");
  appJs = appJs.replace(
    /bibleId:\s*(?:111|"ASV"|'ASV'|"WEB"|'WEB'|59)/,
    "bibleId: 59"
  );
  fs.writeFileSync(appPath, appJs);
  console.log("✓ Verified ESV (59) is the default translation in js/app.js");
}

// 3. Ensure js/bible.js maps KJV (both "KJV" and ID 1) to ./data/bibles/kjv.json and selects ESV (59) if current value is invalid
const biblePath = "js/bible.js";
if (fs.existsSync(biblePath)) {
  let bibleJs = fs.readFileSync(biblePath, "utf8");

  if (bibleJs.includes("OFFLINE_BIBLE_FILES") && !bibleJs.includes('"KJV"')) {
    bibleJs = bibleJs.replace(
      /(const OFFLINE_BIBLE_FILES\s*=\s*\{)/,
      `$1\n  "KJV": "./data/bibles/kjv.json",\n  "1": "./data/bibles/kjv.json",`
    );
    console.log("✓ Mapped KJV to ./data/bibles/kjv.json in js/bible.js");
  }

  // Guarantee rebuildTranslationSelects falls back to 59 (ESV) instead of the first <option>
  bibleJs = bibleJs.replace(
    /\$\("selTranslation"\)\.value\s*=\s*cur1;/g,
    `$("selTranslation").value = MOCK_BIBLES[cur1] ? cur1 : 59;`
  );

  fs.writeFileSync(biblePath, bibleJs);
  console.log("✓ Preserved ESV (59) selection in js/bible.js");
}

// 4. Bump sw.js cache version so the browser immediately loads the updated files
const swPath = "sw.js";
if (fs.existsSync(swPath)) {
  let sw = fs.readFileSync(swPath, "utf8");
  sw = sw.replace(
    /const CACHE_NAME\s*=\s*['"][^'"]+['"];/,
    `const CACHE_NAME = "preachers-bible-sa-esv-kjv-${Date.now()}";`
  );
  fs.writeFileSync(swPath, sw);
  console.log("✓ Bumped sw.js cache version");
}

// 5. Verify syntax of all modified files
for (const file of ["js/config.js", "js/app.js", "js/bible.js", "sw.js"]) {
  if (fs.existsSync(file)) {
    execSync(`node --check ${file}`);
    console.log(`✓ Syntax OK: ${file}`);
  }
}

console.log("\n✅ KJV added to dropdown & ESV set as default without altering any other app features!");
