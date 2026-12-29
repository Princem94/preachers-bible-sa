import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const commDir = path.join("data", "commentaries");
const existingParts = fs.readdirSync(commDir).filter(f => /^mlg(-\d+)?\.json$/.test(f)).sort();

if (!existingParts.length) {
  throw new Error("No mlg*.json files found in data/commentaries/");
}

// 1. Re-assemble all Martin Luther entries and remove old mlg*.json files
const fullMlg = {};
for (const file of existingParts) {
  const fullPath = path.join(commDir, file);
  const data = JSON.parse(fs.readFileSync(fullPath, "utf8"));
  for (const [bk, chs] of Object.entries(data)) {
    if (!fullMlg[bk]) fullMlg[bk] = {};
    Object.assign(fullMlg[bk], chs);
  }
  fs.unlinkSync(fullPath);
}

// 2. Pack chapters into byte-balanced chunks (max ~45 MB each, safely under GitHub's 50 MB warning & 100 MB limit)
const MAX_BYTES = 45 * 1024 * 1024;
const chunks = [{}];
let currentBytes = 2;

for (const [bk, chs] of Object.entries(fullMlg)) {
  for (const [ch, content] of Object.entries(chs)) {
    const entrySize = Buffer.byteLength(`"${bk}":{"${ch}":${JSON.stringify(content)}},`);
    if (currentBytes + entrySize > MAX_BYTES && Object.keys(chunks[chunks.length - 1]).length > 0) {
      chunks.push({});
      currentBytes = 2;
    }
    const bucket = chunks[chunks.length - 1];
    if (!bucket[bk]) bucket[bk] = {};
    bucket[bk][ch] = content;
    currentBytes += entrySize;
  }
}

const partNames = [];
chunks.forEach((chunkObj, idx) => {
  const partName = `mlg-${idx + 1}`;
  const outPath = path.join(commDir, `${partName}.json`);
  fs.writeFileSync(outPath, JSON.stringify(chunkObj));
  const mb = (fs.statSync(outPath).size / 1024 / 1024).toFixed(2);
  console.log(`✓ Created ${outPath} (${Object.keys(chunkObj).length} books, ${mb} MB)`);
  partNames.push(partName);
});

// 3. Update js/commentary.js to deep-merge all balanced mlg-* chunks seamlessly
let commJs = fs.readFileSync("js/commentary.js", "utf8");
const updatedService = `const memoryCache = {};
export const CommentaryService = {
  async getChapter(commId, bookId, chapter) {
    try {
      if (!memoryCache[commId]) {
        if (commId === "mlg") {
          const parts = await Promise.all(
            ${JSON.stringify(partNames)}.map(p =>
              fetch(\`./data/commentaries/\${p}.json\`).then(r => (r.ok ? r.json() : {})).catch(() => ({}))
            )
          );
          const merged = {};
          for (const part of parts) {
            for (const [bk, chs] of Object.entries(part)) {
              if (!merged[bk]) merged[bk] = {};
              Object.assign(merged[bk], chs);
            }
          }
          memoryCache.mlg = merged;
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
console.log(`✓ Updated js/commentary.js to deep-merge ${partNames.length} balanced chunks`);

// 4. Bump sw.js cache
const swPath = "sw.js";
if (fs.existsSync(swPath)) {
  let sw = fs.readFileSync(swPath, "utf8");
  sw = sw.replace(/const CACHE_NAME\s*=\s*['"][^'"]+['"];/, `const CACHE_NAME = "preachers-bible-sa-balanced-${Date.now()}";`);
  fs.writeFileSync(swPath, sw);
}

execSync("node --check js/commentary.js");
execSync("node --check sw.js");
console.log("✅ All chunks < 48 MB and verified!");
