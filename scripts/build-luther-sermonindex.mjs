import fs from "node:fs";
import { execFileSync, execSync } from "node:child_process";

const LUTHER_BOOKS = [
  ["GEN", 50], ["JOB", 42], ["PSA", 150], ["PRO", 31], ["ECC", 12], ["SNG", 8],
  ["ISA", 66], ["JER", 52], ["LAM", 5], ["EZK", 48], ["DAN", 12], ["HOS", 14],
  ["JOL", 3], ["AMO", 9], ["OBA", 1], ["JON", 4], ["MIC", 7], ["NAM", 3],
  ["HAB", 3], ["ZEP", 3], ["HAG", 2], ["ZEC", 14], ["MAL", 4],
  ["MAT", 28], ["MRK", 16], ["LUK", 24], ["JHN", 21], ["ACT", 28], ["ROM", 16],
  ["1CO", 16], ["2CO", 13], ["GAL", 6], ["EPH", 6], ["PHP", 4], ["COL", 4],
  ["1TH", 5], ["2TH", 3], ["1TI", 6], ["2TI", 4], ["TIT", 3], ["PHM", 1],
  ["HEB", 13], ["JAS", 5], ["1PE", 5], ["2PE", 3], ["1JN", 5], ["2JN", 1],
  ["3JN", 1], ["JUD", 1], ["REV", 22]
];

function cleanText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#x200[B-D];|&#x2060;/gi, " ")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&mdash;/g, "—")
    .replace(/&ndash;/g, "–")
    .replace(/\s+/g, " ")
    .trim();
}

function fetchPage(url) {
  return execFileSync("curl", ["-sL", "-A", "Mozilla/5.0", "--max-time", "20", url], {
    encoding: "utf8",
    maxBuffer: 15 * 1024 * 1024
  });
}

function parseSermonIndexChapter(html) {
  if (!html || /Page Not Found|404/i.test(html.slice(0, 2000))) return null;
  const main = (html.match(/<main[^>]*>([\s\S]*?)<\/main>/i) || ["", html])[1];
  const paras = [...main.matchAll(/<(?:p|blockquote)[^>]*>([\s\S]*?)<\/(?:p|blockquote)>/gi)]
    .map(m => cleanText(m[1]))
    .filter(t => t.length > 40 && !/SermonIndex exists to freely preserve|Copying Permissions|Privacy Policy|Donate/i.test(t));
  if (!paras.length) return null;
  return { chapter: paras.join("\n\n") };
}

const outPath = "data/commentaries/mlg.json";
const result = fs.existsSync(outPath) ? JSON.parse(fs.readFileSync(outPath, "utf8")) : {};

console.log("=== Building Martin Luther (50 Books) from SermonIndex ===");
for (const [bookId, maxCh] of LUTHER_BOOKS) {
  if (!result[bookId]) result[bookId] = {};
  let added = 0;
  for (let ch = 1; ch <= maxCh; ch++) {
    if (result[bookId][ch] && Object.keys(result[bookId][ch]).length > 0) continue;
    const url = "https://sermonindex.net/commentary/luthercmt/" + bookId + "/" + ch + "/";
    try {
      const html = fetchPage(url);
      const parsed = parseSermonIndexChapter(html);
      if (parsed) {
        result[bookId][ch] = parsed;
        added++;
        process.stdout.write(".");
      }
      await new Promise(r => setTimeout(r, 200));
    } catch {
      process.stdout.write("!");
    }
  }
  fs.writeFileSync(outPath, JSON.stringify(result));
  console.log(` ${bookId} done (+${added})`);
}

// Update mlg books list in js/commentary.js to cover all 50 books
const fiftyIds = JSON.stringify(LUTHER_BOOKS.map(b => b[0]));
let commJs = fs.readFileSync("js/commentary.js", "utf8");
commJs = commJs.replace(
  /(\{\s*id:\s*"mlg"[^}]*books:\s*)\[[^\]]+\]/,
  `$1${fiftyIds}`
);
fs.writeFileSync("js/commentary.js", commJs);
execSync("node --check js/commentary.js");
console.log("\n✅ Martin Luther (mlg.json) & js/commentary.js updated with all 50 books!");
