import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const commDir = path.join("data", "commentaries");
fs.mkdirSync(commDir, { recursive: true });

// 1. Inspect which books Martin Luther actually covers across mlg.json / mlg-1.json / mlg-2.json / mlg-3.json
const mlgFiles = ["mlg.json", "mlg-1.json", "mlg-2.json", "mlg-3.json"].filter(f => fs.existsSync(path.join(commDir, f)));
const lutherBooksSet = new Set();

for (const f of mlgFiles) {
  const data = JSON.parse(fs.readFileSync(path.join(commDir, f), "utf8"));
  for (const [bk, chs] of Object.entries(data)) {
    if (chs && Object.keys(chs).length > 0) {
      lutherBooksSet.add(bk);
    }
  }
}

// Fallback to Luther's covered books if files are in cache/split
const lutherBooks = lutherBooksSet.size > 0
  ? [...lutherBooksSet]
  : ["GEN","DEU","PSA","GAL","1TI","HEB","1PE","2PE","JUD"];

console.log(`✓ Detected ${lutherBooks.length} books covered by Martin Luther: ${lutherBooks.join(", ")}`);

// 2. If mlg-1/2/3 exist and mlg.json doesn't yet, merge them cleanly so CommentaryService finds ./data/commentaries/mlg.json
const splitParts = ["mlg-1.json", "mlg-2.json", "mlg-3.json"].filter(f => fs.existsSync(path.join(commDir, f)));
if (splitParts.length > 0 && !fs.existsSync(path.join(commDir, "mlg.json"))) {
  const merged = {};
  for (const part of splitParts) {
    const d = JSON.parse(fs.readFileSync(path.join(commDir, part), "utf8"));
    for (const [bk, chs] of Object.entries(d)) {
      if (!merged[bk]) merged[bk] = {};
      Object.assign(merged[bk], chs);
    }
  }
  fs.writeFileSync(path.join(commDir, "mlg.json"), JSON.stringify(merged));
  console.log("✓ Merged mlg-1/2/3 into data/commentaries/mlg.json");
}

// 3. Remove unused commentary JSON stubs (keeping only mhm, mpc, mlg, mlg-*, joc)
const KEEP_FILES = new Set(["mhm.json", "mpc.json", "mlg.json", "mlg-1.json", "mlg-2.json", "mlg-3.json", "joc.json"]);
for (const f of fs.readdirSync(commDir).filter(x => x.endsWith(".json"))) {
  if (!KEEP_FILES.has(f)) {
    fs.unlinkSync(path.join(commDir, f));
    console.log(`✓ Removed unused commentary file: ${f}`);
  }
}

// 4. Update js/commentary.js so ONLY Matthew Henry, Matthew Poole, Martin Luther (exact books), and John Owen (Hebrews) appear
const cleanCommentaryJs = `import { BOOK_METADATA } from "./config.js";

const ALL_66 = Object.keys(BOOK_METADATA);
const LUTHER_BOOKS = ${JSON.stringify(lutherBooks)};

export const COMMENTARIES = [
  { id: "mhm", name: "Matthew Henry", work: "Complete Commentary on the Whole Bible", books: ALL_66 },
  { id: "mpc", name: "Matthew Poole", work: "English Annotations on the Holy Bible", books: ALL_66 },
  { id: "mlg", name: "Martin Luther", work: "Commentary on Selected Bible Passages", books: LUTHER_BOOKS },
  { id: "joc", name: "John Owen", work: "Exposition of the Epistle to the Hebrews", books: ["HEB"] }
];

export function getCommentatorsForBook(bookId) {
  return COMMENTARIES.filter(c => c.books.includes(bookId));
}

const memoryCache = {};
export const CommentaryService = {
  async getChapter(commId, bookId, chapter) {
    try {
      if (!memoryCache[commId]) {
        const res = await fetch(\`./data/commentaries/\${commId}.json\`);
        if (!res.ok) return null;
        memoryCache[commId] = await res.json();
      }
      return memoryCache[commId]?.[bookId]?.[String(chapter)] || null;
    } catch {
      return null;
    }
  }
};
`;

fs.writeFileSync("js/commentary.js", cleanCommentaryJs);
console.log("✓ Updated js/commentary.js with Matthew Henry, Matthew Poole, Martin Luther, and John Owen");

// 5. Update sw.js so core offline bundles (mhm.json, mpc.json, joc.json) are precached and cache version is bumped
const swPath = "sw.js";
if (fs.existsSync(swPath)) {
  let sw = fs.readFileSync(swPath, "utf8");
  for (const coreComm of ["./data/commentaries/mhm.json", "./data/commentaries/mpc.json", "./data/commentaries/joc.json"]) {
    if (fs.existsSync(coreComm.replace("./", "")) && !sw.includes(coreComm)) {
      sw = sw.replace(/(['"]\.\/index\.html['"],?)/, `$1\n  "${coreComm}",`);
    }
  }
  sw = sw.replace(/const CACHE_NAME\s*=\s*['"][^'"]+['"];/, `const CACHE_NAME = "preachers-bible-sa-4comms-${Date.now()}";`);
  fs.writeFileSync(swPath, sw);
  console.log("✓ Updated sw.js cache version");
}

for (const f of ["js/commentary.js", "sw.js"]) {
  if (fs.existsSync(f)) execSync(`node --check ${f}`);
}
console.log("\n✅ All 4 offline commentators configured cleanly!");
