import fs from "node:fs";
import { execSync } from "node:child_process";

const builderCode = `import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const BOOKS = [
  ["GEN","genesis",50],["EXO","exodus",40],["LEV","leviticus",27],["NUM","numbers",36],
  ["DEU","deuteronomy",34],["JOS","joshua",24],["JDG","judges",21],["RUT","ruth",4],
  ["1SA","1-samuel",31],["2SA","2-samuel",24],["1KI","1-kings",22],["2KI","2-kings",25],
  ["1CH","1-chronicles",29],["2CH","2-chronicles",36],["EZR","ezra",10],["NEH","nehemiah",13],
  ["EST","esther",10],["JOB","job",42],["PSA","psalms",150],["PRO","proverbs",31],
  ["ECC","ecclesiastes",12],["SNG","song-of-solomon",8],["ISA","isaiah",66],["JER","jeremiah",52],
  ["LAM","lamentations",5],["EZK","ezekiel",48],["DAN","daniel",12],["HOS","hosea",14],
  ["JOL","joel",3],["AMO","amos",9],["OBA","obadiah",1],["JON","jonah",4],
  ["MIC","micah",7],["NAM","nahum",3],["HAB","habakkuk",3],["ZEP","zephaniah",3],
  ["HAG","haggai",2],["ZEC","zechariah",14],["MAL","malachi",4],
  ["MAT","matthew",28],["MRK","mark",16],["LUK","luke",24],["JHN","john",21],
  ["ACT","acts",28],["ROM","romans",16],["1CO","1-corinthians",16],["2CO","2-corinthians",13],
  ["GAL","galatians",6],["EPH","ephesians",6],["PHP","philippians",4],["COL","colossians",4],
  ["1TH","1-thessalonians",5],["2TH","2-thessalonians",3],["1TI","1-timothy",6],["2TI","2-timothy",4],
  ["TIT","titus",3],["PHM","philemon",1],["HEB","hebrews",13],["JAS","james",5],
  ["1PE","1-peter",5],["2PE","2-peter",3],["1JN","1-john",5],["2JN","2-john",1],
  ["3JN","3-john",1],["JUD","jude",1],["REV","revelation",22]
];

const ALL_IDS = BOOKS.map(b => b[0]);

const COMMENTATORS = [
  { id: "mhm", name: "Matthew Henry", books: ALL_IDS },
  { id: "mpc", name: "Matthew Poole", books: ALL_IDS },
  { id: "gcc", name: "John Gill", books: ALL_IDS },
  { id: "cal", name: "John Calvin", books: ALL_IDS.filter(b => !["JDG","RUT","1SA","2SA","1KI","2KI","1CH","2CH","EZR","NEH","EST","JOB","PRO","ECC","SNG","2JN","3JN","REV"].includes(b)) },
  { id: "spe", name: "Charles Spurgeon", books: ALL_IDS },
  { id: "wen", name: "John Wesley", books: ALL_IDS },
  { id: "jtc", name: "John Trapp", books: ALL_IDS },
  { id: "joc", name: "John Owen", books: ["HEB"] },
  { id: "ryl", name: "J.C. Ryle", books: ["MAT","MRK","LUK","JHN"] },
  { id: "cat", name: "Thomas Aquinas", books: ["MAT","MRK","LUK","JHN"] },
  { id: "mlg", name: "Martin Luther", books: ["GEN","DEU","PSA","GAL","1PE","2PE","JUD"] },
  { id: "jbp", name: "John Brown", books: ["ROM","GAL","HEB","1PE"] },
  { id: "dav", name: "John Davenant", books: ["COL"] },
  { id: "nlp", name: "J.M. Neale", books: ["PSA"] },
  { id: "cfc", name: "The Church Fathers", books: ALL_IDS.filter(b => b !== "REV") }
];

function cleanText(html) {
  return html
    .replace(/<script[\\s\\S]*?<\\/script>/gi, "")
    .replace(/<style[\\s\\S]*?<\\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x200[B-D];|&#x2060;|&nbsp;/gi, " ")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&mdash;/g, "—")
    .replace(/&ndash;/g, "–")
    .replace(/Back to top/gi, "")
    .replace(/\\s+/g, " ")
    .trim();
}

function parseChapterHtml(html) {
  const entries = {};
  const blockRegex = /<(?:div|section)[^>]*class="[^"]*(?:commentaries-entry|commentary-entry|entry|verse-block)[^"]*"[^>]*>([\\s\\S]*?)<\\/(?:div|section)>/gi;
  let m;
  while ((m = blockRegex.exec(html)) !== null) {
    const chunk = m[1];
    const hMatch = chunk.match(/<(?:h[2-4]|strong|span)[^>]*>([\\s\\S]*?)<\\/(?:h[2-4]|strong|span)>/i);
    const title = hMatch ? cleanText(hMatch[1]) : "";
    const vMatch = title.match(/(?:verse|v\\.?|:)\\s*(\\d+)/i) || title.match(/^(\\d+)\\b/);
    const key = vMatch ? vMatch[1] : "intro";
    const text = cleanText(chunk);
    if (text.length > 20) {
      entries[key] = entries[key] ? entries[key] + "\\n\\n" + text : text;
    }
  }
  if (Object.keys(entries).length === 0) {
    const mainArea = (html.match(/<(?:main|article)[^>]*>([\\s\\S]*?)<\\/(?:main|article)>/i) || ["", html])[1];
    const pMatches = [...mainArea.matchAll(/<(?:p|blockquote)[^>]*>([\\s\\S]*?)<\\/(?:p|blockquote)>/gi)]
      .map(x => cleanText(x[1]))
      .filter(t => t.length > 40 && !/StudyLight\\.org|Privacy Policy|Terms of Use|Cookie/i.test(t));
    if (pMatches.length) entries["chapter"] = pMatches.join("\\n\\n");
  }
  return entries;
}

function fetchUrlCurl(url) {
  return execFileSync("curl", ["-sL", "-A", "Mozilla/5.0", "--max-time", "20", url], {
    encoding: "utf8",
    maxBuffer: 15 * 1024 * 1024
  });
}

const arg1 = process.argv[2]?.toLowerCase();
const arg2 = process.argv[3]?.toUpperCase();
const targetComms = arg1 && COMMENTATORS.some(c => c.id === arg1)
  ? COMMENTATORS.filter(c => c.id === arg1)
  : COMMENTATORS;
const filterBook = arg1 && ALL_IDS.includes(arg1.toUpperCase())
  ? arg1.toUpperCase()
  : (arg2 && ALL_IDS.includes(arg2) ? arg2 : null);

fs.mkdirSync(path.join("data", "commentaries"), { recursive: true });

for (const comm of targetComms) {
  const outPath = path.join("data", "commentaries", comm.id + ".json");
  const existing = fs.existsSync(outPath) ? JSON.parse(fs.readFileSync(outPath, "utf8")) : {};
  const booksToFetch = BOOKS.filter(([id]) => comm.books.includes(id) && (!filterBook || id === filterBook));
  if (!booksToFetch.length) continue;

  console.log("\\n=== " + comm.name + " (" + comm.id + ") ===");
  for (const [bookId, slug, chapters] of booksToFetch) {
    if (!existing[bookId]) existing[bookId] = {};
    for (let ch = 1; ch <= chapters; ch++) {
      if (existing[bookId][ch] && Object.keys(existing[bookId][ch]).length > 0) continue;
      const url = "https://studylight.org" + comm.id + "/" + slug + "-" + ch + ".html";
      try {
        const html = fetchUrlCurl(url);
        if (!html || html.includes("404 Not Found") || html.includes("Page Not Found")) {
          process.stdout.write("x");
          continue;
        }
        const parsed = parseChapterHtml(html);
        if (Object.keys(parsed).length > 0) {
          existing[bookId][ch] = parsed;
          process.stdout.write(".");
        } else {
          process.stdout.write("?");
        }
        await new Promise(r => setTimeout(r, 350));
      } catch {
        process.stdout.write("!");
      }
    }
    fs.writeFileSync(outPath, JSON.stringify(existing));
    console.log(" " + bookId + " done");
  }
}
console.log("\\nDone!");
`;

fs.writeFileSync("scripts/build-commentaries.mjs", builderCode);
console.log("✓ Upgraded scripts/build-commentaries.mjs");

let commJs = fs.readFileSync("js/commentary.js", "utf8");
if (!commJs.includes('"mpc"')) {
  commJs = commJs.replace(
    /(\{\s*id:\s*"mhm"[^\n]+\n)/,
    '$1  { id: "mpc", name: "Matthew Poole", work: "English Annotations on the Holy Bible", books: ALL_66 },\n  { id: "gcc", name: "John Gill", work: "Exposition of the Entire Bible", books: ALL_66 },\n'
  );
  fs.writeFileSync("js/commentary.js", commJs);
  console.log("✓ Registered Matthew Poole (mpc) & John Gill (gcc) in js/commentary.js");
}

let sw = fs.readFileSync("sw.js", "utf8");
sw = sw.replace(/const CACHE_NAME\s*=\s*['"][^'"]+['"];/, 'const CACHE_NAME = "preachers-bible-sa-v3-' + Date.now() + '";');
sw = sw.replace(/,\s*"\.\/data\/commentaries\/[\s\S]*?(?=\n\];)/, "");
fs.writeFileSync("sw.js", sw);
console.log("✓ Updated sw.js for lightweight app-shell install + on-demand commentary caching");

execSync("node --check scripts/build-commentaries.mjs && node --check js/commentary.js && node --check sw.js");
console.log("✅ STEP 1 COMPLETE!");
