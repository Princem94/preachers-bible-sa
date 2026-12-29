import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const commDir = path.join("data", "commentaries");
const mlgPath = path.join(commDir, "mlg.json");

if (!fs.existsSync(mlgPath)) {
  throw new Error("data/commentaries/mlg.json not found!");
}

// 1. Split mlg.json into 3 chunks (~60 MB each, safely under GitHub's 100 MB limit)
const fullMlg = JSON.parse(fs.readFileSync(mlgPath, "utf8"));
const entries = Object.entries(fullMlg);
const chunkSize = Math.ceil(entries.length / 3);

for (let i = 0; i < 3; i++) {
  const slice = Object.fromEntries(entries.slice(i * chunkSize, (i + 1) * chunkSize));
  const out = path.join(commDir, `mlg-${i + 1}.json`);
  fs.writeFileSync(out, JSON.stringify(slice));
  const mb = (fs.statSync(out).size / 1024 / 1024).toFixed(2);
  console.log(`✓ Created ${out} (${Object.keys(slice).length} books, ${mb} MB)`);
}

// 2. Remove the 183 MB mlg.json so Git never tries to push a >100 MB file
fs.unlinkSync(mlgPath);
console.log("✓ Deleted 183 MB data/commentaries/mlg.json");

// 3. Update js/commentary.js so CommentaryService loads & merges mlg-1/2/3.json seamlessly
let commJs = fs.readFileSync("js/commentary.js", "utf8");
const updatedService = `const memoryCache = {};
export const CommentaryService = {
  async getChapter(commId, bookId, chapter) {
    try {
      if (!memoryCache[commId]) {
        if (commId === "mlg") {
          const parts = await Promise.all(
            ["mlg-1", "mlg-2", "mlg-3"].map(p =>
              fetch(\`./data/commentaries/\${p}.json\`).then(r => (r.ok ? r.json() : {})).catch(() => ({}))
            )
          );
          memoryCache.mlg = Object.assign({}, ...parts);
        } else {
          const res = await fetch(\`./data/commentaries/\${commId}.json\`);
          if (!res.ok) return null;
          memoryCache[commId] = await res.json();
        }
      }
      return memoryCache[commId]?.[bookId]?.[String(chapter)] || null;
    } catch {
      return null;
    }
  }
};`;

commJs = commJs.replace(/const memoryCache\s*=\s*\{\};[\s\S]*$/, updatedService + "\n");
fs.writeFileSync("js/commentary.js", commJs);
console.log("✓ Updated js/commentary.js to merge mlg-1/2/3.json automatically");

// 4. Bump sw.js cache
const swPath = "sw.js";
if (fs.existsSync(swPath)) {
  let sw = fs.readFileSync(swPath, "utf8");
  sw = sw.replace(/const CACHE_NAME\s*=\s*['"][^'"]+['"];/, `const CACHE_NAME = "preachers-bible-sa-split-${Date.now()}";`);
  fs.writeFileSync(swPath, sw);
}

execSync("node --check js/commentary.js");
execSync("node --check sw.js");
console.log("✅ Ready to amend commit and push!");
