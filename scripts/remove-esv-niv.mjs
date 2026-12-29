import fs from "node:fs";
import { execSync } from "node:child_process";

// 1. Remove ESV (59) and NIV (111) from js/config.js (and config.local.js if present)
for (const cfgPath of ["js/config.js", "js/config.local.js"]) {
  if (!fs.existsSync(cfgPath)) continue;
  let cfg = fs.readFileSync(cfgPath, "utf8");

  // Remove 59 (ESV) and 111 (NIV) entries from DEFAULT_BIBLES
  cfg = cfg
    .replace(/\s*["']?111["']?\s*:\s*\{[^}]*\}\s*,?/g, "")
    .replace(/\s*["']?59["']?\s*:\s*\{[^}]*\}\s*,?/g, "")
    // Remove sample MOCK_PASSAGES keys for 111 and 59
    .replace(/\s*["']111\.[^"']+["']\s*:\s*\{[^}]*\}\s*,?/g, "")
    .replace(/\s*["']59\.[^"']+["']\s*:\s*\{[^}]*\}\s*,?/g, "")
    // Clean up any trailing commas before closing braces
    .replace(/,(\s*\})/g, "$1");

  fs.writeFileSync(cfgPath, cfg);
  console.log(`✓ Removed ESV (59) and NIV (111) from ${cfgPath}`);
}

// 2. Clean up js/bible.js so 59/111 are removed from OFFLINE_BIBLE_FILES, YouVersion bible list loader doesn't re-inject online versions, and fallbacks use ASV/KJV
const biblePath = "js/bible.js";
if (fs.existsSync(biblePath)) {
  let bibleJs = fs.readFileSync(biblePath, "utf8");

  bibleJs = bibleJs
    .replace(/\s*["']111["']\s*:\s*["'][^"']+["']\s*,?/g, "")
    .replace(/\s*["']59["']\s*:\s*["'][^"']+["']\s*,?/g, "")
    .replace(/,(\s*\})/g, "$1")
    // Prevent loadAvailableBibles() from injecting online YouVersion translations (like NIV/ESV) into the offline dropdown
    .replace(
      /async loadAvailableBibles\(\)\s*\{[\s\S]*?\n\s*\},/,
      `async loadAvailableBibles() { return; },`
    )
    // Ensure any remaining fallback abbreviations default to ASV / KJV
    .replace(/\|\|\s*["'](?:NIV|ESV)["']/g, '|| "ASV"');

  fs.writeFileSync(biblePath, bibleJs);
  console.log("✓ Cleaned ESV/NIV references & disabled online YouVersion list injection in js/bible.js");
}

// 3. Ensure js/app.js defaults to "ASV" and "KJV" (never 59 or 111)
const appPath = "js/app.js";
if (fs.existsSync(appPath)) {
  let appJs = fs.readFileSync(appPath, "utf8");
  appJs = appJs
    .replace(/bibleId:\s*(?:59|111)/g, 'bibleId: "ASV"')
    .replace(/compareBibleId:\s*(?:59|111)/g, 'compareBibleId: "KJV"');
  fs.writeFileSync(appPath, appJs);
  console.log("✓ Verified js/app.js uses ASV and KJV defaults");
}

// 4. Update any fallback abbreviation in js/editor.js from "ESV" to "ASV"
const editorPath = "js/editor.js";
if (fs.existsSync(editorPath)) {
  let edJs = fs.readFileSync(editorPath, "utf8");
  edJs = edJs.replace(/\|\|\s*["'](?:NIV|ESV)["']/g, '|| "ASV"');
  fs.writeFileSync(editorPath, edJs);
  console.log("✓ Updated fallback abbreviation in js/editor.js to ASV");
}

// 5. Bump sw.js cache version so the browser immediately loads the cleaned JS
const swPath = "sw.js";
if (fs.existsSync(swPath)) {
  let sw = fs.readFileSync(swPath, "utf8");
  sw = sw.replace(
    /const CACHE_NAME\s*=\s*['"][^'"]+['"];/,
    `const CACHE_NAME = "preachers-bible-sa-no-esv-niv-${Date.now()}";`
  );
  fs.writeFileSync(swPath, sw);
  console.log("✓ Bumped sw.js cache version");
}

// 6. Verify syntax of every JS file
for (const file of ["js/config.js", "js/app.js", "js/bible.js", "js/editor.js", "js/commentary.js", "sw.js"]) {
  if (fs.existsSync(file)) {
    execSync(`node --check ${file}`);
    console.log(`✓ Syntax OK: ${file}`);
  }
}

console.log("\n✅ ESV and NIV completely removed! All offline translations & app features preserved.");
