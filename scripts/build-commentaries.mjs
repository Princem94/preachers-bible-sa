import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const BOOKS = [
  ["GEN","genesis","Genesis",50],["EXO","exodus","Exodus",40],["LEV","leviticus","Leviticus",27],["NUM","numbers","Numbers",36],
  ["DEU","deuteronomy","Deuteronomy",34],["JOS","joshua","Joshua",24],["JDG","judges","Judges",21],["RUT","ruth","Ruth",4],
  ["1SA","1-samuel","1-Samuel",31],["2SA","2-samuel","2-Samuel",24],["1KI","1-kings","1-Kings",22],["2KI","2-kings","2-Kings",25],
  ["1CH","1-chronicles","1-Chronicles",29],["2CH","2-chronicles","2-Chronicles",36],["EZR","ezra","Ezra",10],["NEH","nehemiah","Nehemiah",13],
  ["EST","esther","Esther",10],["JOB","job","Job",42],["PSA","psalms","Psalms",150],["PRO","proverbs","Proverbs",31],
  ["ECC","ecclesiastes","Ecclesiastes",12],["SNG","song-of-solomon","Song-of-Solomon",8],["ISA","isaiah","Isaiah",66],["JER","jeremiah","Jeremiah",52],
  ["LAM","lamentations","Lamentations",5],["EZK","ezekiel","Ezekiel",48],["DAN","daniel","Daniel",12],["HOS","hosea","Hosea",14],
  ["JOL","joel","Joel",3],["AMO","amos","Amos",9],["OBA","obadiah","Obadiah",1],["JON","jonah","Jonah",4],
  ["MIC","micah","Micah",7],["NAM","nahum","Nahum",3],["HAB","habakkuk","Habakkuk",3],["ZEP","zephaniah","Zephaniah",3],
  ["HAG","haggai","Haggai",2],["ZEC","zechariah","Zechariah",14],["MAL","malachi","Malachi",4],
  ["MAT","matthew","Matthew",28],["MRK","mark","Mark",16],["LUK","luke","Luke",24],["JHN","john","John",21],
  ["ACT","acts","Acts",28],["ROM","romans","Romans",16],["1CO","1-corinthians","1-Corinthians",16],["2CO","2-corinthians","2-Corinthians",13],
  ["GAL","galatians","Galatians",6],["EPH","ephesians","Ephesians",6],["PHP","philippians","Philippians",4],["COL","colossians","Colossians",4],
  ["1TH","1-thessalonians","1-Thessalonians",5],["2TH","2-thessalonians","2-Thessalonians",3],["1TI","1-timothy","1-Timothy",6],["2TI","2-timothy","2-Timothy",4],
  ["TIT","titus","Titus",3],["PHM","philemon","Philemon",1],["HEB","hebrews","Hebrews",13],["JAS","james","James",5],
  ["1PE","1-peter","1-Peter",5],["2PE","2-peter","2-Peter",3],["1JN","1-john","1-John",5],["2JN","2-john","2-John",1],
  ["3JN","3-john","3-John",1],["JUD","jude","Jude",1],["REV","revelation","Revelation",22]
];
const ALL_IDS = BOOKS.map(b => b[0]);
const COMMENTATORS = [
  { id: "mhm", name: "Matthew Henry", books: ALL_IDS },
  { id: "mpc", name: "Matthew Poole", books: ALL_IDS },
  { id: "ryl", name: "J.C. Ryle", books: ["MAT","MRK","LUK","JHN"] }
];
const clean = h => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/gi, " ").replace(/&nbsp;|&#x200[B-D];/gi, " ").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&#039;|&apos;/g, "'").replace(/\s+/g, " ").trim();
const getHtml = u => { try { return execFileSync("curl", ["-sL", "-A", "Mozilla/5.0", "--max-time", "20", u], { encoding: "utf8", maxBuffer: 15e6 }); } catch { return ""; } };

function parsePoole(html) {
  const out = {};
  const main = (html.match(/<div[^>]*class="[^"]*chap[^"]*"[^>]*>([\s\S]*?)<div[^>]*class="[^"]*(?:padbot|vheading|bottom)[^"]*"/i) || ["", html])[1];
  const parts = main.split(/<(?:p|span)[^>]*class="[^"]*versenum[^"]*"[^>]*>/i);
  if (parts.length > 1) {
    if (clean(parts[0]).length > 40) out.intro = clean(parts[0]);
    for (let i = 1; i < parts.length; i++) {
      const m = parts[i].match(/^\s*(\d+)[\s\S]*?<\/(?:span|p)>([\s\S]*)/i);
      if (m && clean(m[2]).length > 15) out[m[1]] = clean(m[2]);
    }
  }
  if (!Object.keys(out).length) {
    const ps = [...main.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)].map(x => clean(x[1])).filter(t => t.length > 40 && !/Bible Hub|Privacy/i.test(t));
    if (ps.length) out.chapter = ps.join("\n\n");
  }
  return out;
}

function parseHenry(html) {
  const out = {};
  const area = (html.match(/<div[^>]*class="[^"]*(?:commentary-content|resources-content)[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/i) || ["", html])[1];
  const ps = [...area.matchAll(/<(?:p|div)[^>]*>([\s\S]*?)<\/(?:p|div)>/gi)].map(x => clean(x[1])).filter(t => t.length > 50 && !/Bible Gateway|Zondervan|Privacy/i.test(t));
  if (ps.length) out.chapter = [...new Set(ps)].join("\n\n");
  return out;
}

function parseStudyLight(html) {
  const out = {};
  const ps = [...html.matchAll(/<(?:p|blockquote)[^>]*>([\s\S]*?)<\/(?:p|blockquote)>/gi)].map(x => clean(x[1])).filter(t => t.length > 40 && !/StudyLight\.org|Privacy Policy/i.test(t));
  if (ps.length) out.chapter = ps.join("\n\n");
  return out;
}

const a1 = process.argv[2]?.toLowerCase(), a2 = process.argv[3]?.toUpperCase();
const comms = a1 && COMMENTATORS.some(c => c.id === a1) ? COMMENTATORS.filter(c => c.id === a1) : COMMENTATORS;
const fBook = a1 && ALL_IDS.includes(a1.toUpperCase()) ? a1.toUpperCase() : (a2 && ALL_IDS.includes(a2) ? a2 : null);
fs.mkdirSync(path.join("data", "commentaries"), { recursive: true });

for (const c of comms) {
  const out = path.join("data", "commentaries", c.id + ".json");
  const data = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, "utf8")) : {};
  const list = BOOKS.filter(([id]) => c.books.includes(id) && (!fBook || id === fBook));
  if (!list.length) continue;
  console.log("\n=== " + c.name + " (" + c.id + ") ===");
  for (const [id, slug, bg, chs] of list) {
    if (!data[id]) data[id] = {};
    for (let ch = 1; ch <= chs; ch++) {
      if (data[id][ch] && Object.keys(data[id][ch]).length) continue;
      let p = {};
      if (c.id === "mpc") {
        const h = getHtml("https://biblehub.com" + slug.replace(/-/g, "_") + "/" + ch + ".htm");
        if (h && !/404 Not Found/i.test(h)) p = parsePoole(h);
      } else if (c.id === "mhm") {
        const h1 = getHtml("https://biblegateway.com" + bg + "-" + ch);
        if (h1 && !/404|Not Found/i.test(h1)) p = parseHenry(h1);
        if (!Object.keys(p).length) {
          const h2 = getHtml("https://studylight.org" + slug + "-" + ch + ".html");
          if (h2 && !/404 Not Found/i.test(h2)) p = parseStudyLight(h2);
        }
      } else {
        const h = getHtml("https://studylight.org" + c.id + "/" + slug + "-" + ch + ".html");
        if (h && !/404 Not Found/i.test(h)) p = parseStudyLight(h);
      }
      if (Object.keys(p).length) { data[id][ch] = p; process.stdout.write("."); }
      else process.stdout.write("?");
      await new Promise(r => setTimeout(r, 300));
    }
    fs.writeFileSync(out, JSON.stringify(data));
    console.log(" " + id + " done");
  }
}
console.log("\nDone!");
