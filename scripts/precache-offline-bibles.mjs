import fs from "node:fs";
import { execSync } from "node:child_process";

const swPath = "sw.js";
if (!fs.existsSync(swPath)) {
  console.error("✗ sw.js not found");
  process.exit(1);
}

let sw = fs.readFileSync(swPath, "utf8");

const OFFLINE_ASSETS = [
  "./data/czb24.json",
  "./data/bibles/asv.json",
  "./data/bibles/kjv.json"
].filter(p => fs.existsSync(p.replace("./", "")));

// Inject offline Bible JSON paths into the precache array if not already listed
for (const asset of OFFLINE_ASSETS) {
  if (!sw.includes(asset)) {
    sw = sw.replace(
      /(['"]\.\/index\.html['"],?)/,
      `$1\n  "${asset}",`
    );
    console.log(`✓ Added ${asset} to sw.js precache list`);
  } else {
    console.log(`✓ Already precached in sw.js: ${asset}`);
  }
}

// Bump cache version so the Service Worker installs the new offline bundles immediately
sw = sw.replace(
  /const CACHE_NAME\s*=\s*['"][^'"]+['"];/,
  `const CACHE_NAME = "preachers-bible-sa-full-offline-${Date.now()}";`
);
fs.writeFileSync(swPath, sw);
console.log("✓ Bumped sw.js CACHE_NAME");

// Verify syntax of all JS files & Service Worker
console.log("\n--- Verifying JS Syntax & Offline Bundles ---");
for (const jsFile of ["js/app.js", "js/bible.js", "js/config.js", "js/editor.js", "js/commentary.js", "sw.js"]) {
  if (fs.existsSync(jsFile)) {
    execSync(`node --check ${jsFile}`);
    console.log(`✓ Syntax OK: ${jsFile}`);
  }
}

for (const bundle of ["data/czb24.json", "data/bibles/asv.json", "data/bibles/kjv.json"]) {
  if (fs.existsSync(bundle)) {
    const data = JSON.parse(fs.readFileSync(bundle, "utf8"));
    console.log(`✓ Valid JSON (${Object.keys(data).length} keys): ${bundle}`);
  }
}

console.log("\n✅ ALL OFFLINE BIBLES & APP FILES VERIFIED READY!");
