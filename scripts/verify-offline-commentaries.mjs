import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const commDir = path.join("data", "commentaries");
fs.mkdirSync(commDir, { recursive: true });

// 1. Inspect existing commentary bundles on disk
const files = fs.readdirSync(commDir).filter(f => f.endsWith(".json"));
console.log("=== Existing Offline Commentary Bundles ===");
if (!files.length) {
  console.log("(none found in data/commentaries/)");
} else {
  for (const f of files) {
    const full = path.join(commDir, f);
    const data = JSON.parse(fs.readFileSync(full, "utf8"));
    const books = Object.keys(data);
    const chapters = books.reduce((sum, b) => sum + Object.keys(data[b] || {}).length, 0);
    console.log(`✓ ${f}: ${books.length} books, ${chapters} chapters (${(fs.statSync(full).size / 1024 / 1024).toFixed(2)} MB)`);
  }
}

// 2. Ensure Matthew Poole (mpc) is registered in js/commentary.js alongside Matthew Henry (mhm)
const commJsPath = "js/commentary.js";
if (fs.existsSync(commJsPath)) {
  let commJs = fs.readFileSync(commJsPath, "utf8");
  if (!commJs.includes('"mpc"') && commJs.includes('"mhm"')) {
    commJs = commJs.replace(
      /(\{\s*id:\s*"mhm"[^}]+\},)/,
      `$1\n  { id: "mpc", name: "Matthew Poole", work: "English Annotations on the Holy Bible", books: ALL_66 },`
    );
    fs.writeFileSync(commJsPath, commJs);
    console.log("✓ Registered Matthew Poole (mpc) in js/commentary.js");
  }
}

// 3. Ensure scripts/build-commentaries.mjs also includes Matthew Poole (mpc)
const buildScriptPath = "scripts/build-commentaries.mjs";
if (fs.existsSync(buildScriptPath)) {
  let buildJs = fs.readFileSync(buildScriptPath, "utf8");
  if (!buildJs.includes('"mpc"') && buildJs.includes('"mhm"')) {
    buildJs = buildJs.replace(
      /(\{\s*id:\s*"mhm"[^}]+\},)/,
      `$1\n  { id: "mpc", name: "Matthew Poole", books: ALL_IDS },`
    );
    fs.writeFileSync(buildScriptPath, buildJs);
    console.log("✓ Added Matthew Poole (mpc) to scripts/build-commentaries.mjs");
  }
}

// 4. Precache all existing data/commentaries/*.json files in sw.js so they are ALWAYS available in Flight Mode
const swPath = "sw.js";
if (fs.existsSync(swPath)) {
  let sw = fs.readFileSync(swPath, "utf8");
  for (const f of files) {
    const asset = `./data/commentaries/${f}`;
    if (!sw.includes(asset)) {
      sw = sw.replace(/(['"]\.\/index\.html['"],?)/, `$1\n  "${asset}",`);
      console.log(`✓ Added ${asset} to sw.js precache list`);
    }
  }
  sw = sw.replace(/const CACHE_NAME\s*=\s*['"][^'"]+['"];/, `const CACHE_NAME = "preachers-bible-sa-comm-lock-${Date.now()}";`);
  fs.writeFileSync(swPath, sw);
  console.log("✓ Bumped sw.js cache version");
}

for (const f of ["js/commentary.js", "sw.js"]) {
  if (fs.existsSync(f)) execSync(`node --check ${f}`);
}
