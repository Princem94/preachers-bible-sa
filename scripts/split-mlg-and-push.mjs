import fs from "node:fs";
import { execSync } from "node:child_process";

const srcPath = "data/commentaries/mlg.json";
if (!fs.existsSync(srcPath)) {
  console.error("✗ data/commentaries/mlg.json not found");
  process.exit(1);
}

const mlg = JSON.parse(fs.readFileSync(srcPath, "utf8"));
const books = Object.keys(mlg);
const MAX_BYTES = 85 * 1024 * 1024; // stay safely under GitHub's 100MB limit

// Split into balanced <85MB JSON shards
const shards = [];
let current = {};
let currentSize = 2;

for (const bk of books) {
  const entryStr = JSON.stringify(bk) + ":" + JSON.stringify(mlg[bk]);
  if (currentSize + entryStr.length > MAX_BYTES && Object.keys(current).length > 0) {
    shards.push(current);
    current = {};
    currentSize = 2;
  }
  current[bk] = mlg[bk];
  currentSize += entryStr.length + 1;
}
if (Object.keys(current).length > 0) shards.push(current);

shards.forEach((shardData, i) => {
  const out = `data/commentaries/mlg-${i + 1}.json`;
  fs.writeFileSync(out, JSON.stringify(shardData));
  const mb = (fs.statSync(out).size / (1024 * 1024)).toFixed(1);
  console.log(`✓ Wrote ${out} (${mb} MB, ${Object.keys(shardData).length} books)`);
});

// Delete the >100MB monolithic mlg.json so git push succeeds
fs.unlinkSync(srcPath);
console.log("✓ Removed oversized data/commentaries/mlg.json");

// Update js/commentary.js to merge mlg shards automatically
let commJs = fs.readFileSync("js/commentary.js", "utf8");
const shardList = JSON.stringify(shards.map((_, i) => `mlg-${i + 1}`));
const loaderReplacement = `export const CommentaryService = {
  async getChapter(commId, bookId, chapter) {
    try {
      if (!memoryCache[commId]) {
        if (commId === "mlg") {
          const parts = await Promise.all(${shardList}.map(id => fetch(\`./data/commentaries/\${id}.json\`).then(r => r.ok ? r.json() : {})));
          memoryCache[commId] = Object.assign({}, ...parts);
        } else {
          const res = await fetch(\`./data/commentaries/\${commId}.json\`);
          if (!res.ok) return null;
          memoryCache[commId] = await res.json();
        }
      }
      return memoryCache[commId]?.[bookId]?.[String(chapter)] || null;
    } catch { return null; }
  }
};`;

commJs = commJs.replace(/export const CommentaryService\s*=\s*\{[\s\S]*?\};/, loaderReplacement);
fs.writeFileSync("js/commentary.js", commJs);
console.log("✓ Updated js/commentary.js to load sharded Luther files seamlessly");

// Bump sw.js cache
let sw = fs.readFileSync("sw.js", "utf8");
sw = sw.replace(/const CACHE_NAME\s*=\s*['"][^'"]+['"];/, `const CACHE_NAME = "preachers-bible-sa-mlg-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);

execSync("node --check js/commentary.js && node --check sw.js");
console.log("✅ Verified JS syntax — ready to commit and push!");
