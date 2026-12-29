import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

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

function stripTags(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/’|‘/g, "'")
    .replace(/”|“/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function parseChapterHtml(html) {
  const entries = {};
  const blockRegex = /<div[^>]*class="[^"]*(?:commentaries-entry|entry)[^"]*"[^>]*>([\s\S]*?)<\/div>\s*(?=<div[^>]*class="[^"]*(?:commentaries-entry|entry)|<\/article|<\/main)/gi;
  let m;
  while ((m = blockRegex.exec(html)) !== null) {
    const chunk = m[1];
    const hMatch = chunk.match(/<(?:h[2-4]|strong)[^>]*>([\s\S]*?)<\/(?:h[2-4]|strong)>/i);
    const title = hMatch ? stripTags(hMatch[1]) : "";
    const vMatch = title.match(/(?:verse|v\.?|:)\s*(\d+)/i) || title.match(/\b(\d+)\b/);
    const key = vMatch ? vMatch[1] : "intro";
    const text = stripTags(chunk);
    if (text.length > 15) {
      entries[key] = entries[key] ? `${entries[key]}\n\n${text}` : text;
    }
  }
  if (Object.keys(entries).length === 0) {
    const pMatches = [...html.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
      .map(x => stripTags(x[1]))
      .filter(t => t.length > 45 && !t.includes("StudyLight.org"));
    if (pMatches.length) entries["chapter"] = pMatches.join("\n\n");
  }
  return entries;
}

function fetchPage(url) {
  const tmp = path.join("data", "commentaries", `.tmp_${Date.now()}_${Math.random().toString(36).slice(2)}.html`);
  try {
    const code = execSync(`curl -sL -w "%{http_code}" -A "Mozilla/5.0" "${url}" -o "${tmp}"`, { encoding: "utf8" }).trim();
    const html = fs.existsSync(tmp) ? fs.readFileSync(tmp, "utf8") : "";
    return { status: Number(code), html };
  } finally {
    if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
  }
}

const arg1 = process.argv[2];
const arg2 = process.argv[3];
const targetComms = arg1 && COMMENTATORS.some(c => c.id === arg1.toLowerCase())
  ? COMMENTATORS.filter(c => c.id === arg1.toLowerCase())
  : COMMENTATORS;
const filterBook = arg1 && ALL_IDS.includes(arg1.toUpperCase())
  ? arg1.toUpperCase()
  : (arg2 && ALL_IDS.includes(arg2.toUpperCase()) ? arg2.toUpperCase() : null);

fs.mkdirSync(path.join("data", "commentaries"), { recursive: true });

for (const comm of targetComms) {
  const outPath = path.join("data", "commentaries", `${comm.id}.json`);
  const existing = fs.existsSync(outPath) ? JSON.parse(fs.readFileSync(outPath, "utf8")) : {};
  const booksToFetch = BOOKS.filter(([id]) => comm.books.includes(id) && (!filterBook || id === filterBook));
  if (!booksToFetch.length) continue;

  console.log(`\n=== ${comm.name} (${comm.id}) ===`);
  for (const [bookId, slug, chapters] of booksToFetch) {
    if (!existing[bookId]) existing[bookId] = {};
    for (let ch = 1; ch <= chapters; ch++) {
      if (existing[bookId][ch] && Object.keys(existing[bookId][ch]).length > 0) continue;
      const url = new URL(["", "commentaries", "eng", comm.id, `${slug}-${ch}.html`].join("/"), "https://www.studylight.org").href;
      const { status, html } = fetchPage(url);
      if (status === 429) {
        process.stdout.write("[429 pause]");
        await new Promise(r => setTimeout(r, 12000));
        ch--;
        continue;
      }
      if (status !== 200) {
        process.stdout.write(`x${status}`);
        continue;
      }
      const parsed = parseChapterHtml(html);
      if (Object.keys(parsed).length > 0) {
        existing[bookId][ch] = parsed;
        process.stdout.write(".");
      }
      await new Promise(r => setTimeout(r, 450));
    }
    fs.writeFileSync(outPath, JSON.stringify(existing));
    console.log(` ${bookId} done`);
  }
}

// Auto-register built commentary JSON files in sw.js precache
const swPath = "sw.js";
if (fs.existsSync(swPath)) {
  let sw = fs.readFileSync(swPath, "utf8");
  const builtFiles = fs.readdirSync(path.join("data", "commentaries")).filter(f => f.endsWith(".json"));
  for (const file of builtFiles) {
    const asset = `./data/commentaries/${file}`;
    if (!sw.includes(asset)) {
      sw = sw.replace(/(['"]\.\/index\.html['"],?)/, `$1\n  "${asset}",`);
    }
  }
  sw = sw.replace(/const CACHE_NAME\s*=\s*['"][^'"]+['"];/, `const CACHE_NAME = "preachers-bible-sa-comm-${Date.now()}";`);
  fs.writeFileSync(swPath, sw);
}
console.log("\n✅ Commentary build & sw.js precache complete!");
