import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const BOOKS = [
  ["GEN","genesis",50],["EXO","exodus",40],["LEV","leviticus",27],["NUM","numbers",36],
  ["DEU","deuteronomy",34],["JOS","joshua",24],["JDG","judges",21],["RUT","ruth",4],
  ["1SA","1_samuel",31],["2SA","2_samuel",24],["1KI","1_kings",22],["2KI","2_kings",25],
  ["1CH","1_chronicles",29],["2CH","2_chronicles",36],["EZR","ezra",10],["NEH","nehemiah",13],
  ["EST","esther",10],["JOB","job",42],["PSA","psalms",150],["PRO","proverbs",31],
  ["ECC","ecclesiastes",12],["SNG","songs",8],["ISA","isaiah",66],["JER","jeremiah",52],
  ["LAM","lamentations",5],["EZK","ezekiel",48],["DAN","daniel",12],["HOS","hosea",14],
  ["JOL","joel",3],["AMO","amos",9],["OBA","obadiah",1],["JON","jonah",4],
  ["MIC","micah",7],["NAM","nahum",3],["HAB","habakkuk",3],["ZEP","zephaniah",3],
  ["HAG","haggai",2],["ZEC","zechariah",14],["MAL","malachi",4],
  ["MAT","matthew",28],["MRK","mark",16],["LUK","luke",24],["JHN","john",21],
  ["ACT","acts",28],["ROM","romans",16],["1CO","1_corinthians",16],["2CO","2_corinthians",13],
  ["GAL","galatians",6],["EPH","ephesians",6],["PHP","philippians",4],["COL","colossians",4],
  ["1TH","1_thessalonians",5],["2TH","2_thessalonians",3],["1TI","1_timothy",6],["2TI","2_timothy",4],
  ["TIT","titus",3],["PHM","philemon",1],["HEB","hebrews",13],["JAS","james",5],
  ["1PE","1_peter",5],["2PE","2_peter",3],["1JN","1_john",5],["2JN","2_john",1],
  ["3JN","3_john",1],["JUD","jude",1],["REV","revelation",22]
];
const ALL_IDS = BOOKS.map(b => b[0]);
const COMMENTATORS = [
  { id: "mhm", folder: "mhcw", name: "Matthew Henry", books: ALL_IDS },
  { id: "mpc", folder: "poole", name: "Matthew Poole", books: ALL_IDS }
];
const clean = h => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/gi, " ").replace(/&nbsp;|&#x200[B-D];/gi, " ").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&#039;|&apos;/g, "'").replace(/\s+/g, " ").trim();
const getHtml = u => { try { return execFileSync("curl", ["-sL", "-A", "Mozilla/5.0", "--max-time", "20", u], { encoding: "utf8", maxBuffer: 15e6 }); } catch { return ""; } };

function parseBibleHub(html) {
  const out = {};
  const parts = html.split(/class="versenum">/i);
  for (let i = 1; i < parts.length; i++) {
    const end = parts[i].search(/class="(?:padbot|vheading|bottom)"|<\/td>/i);
    const blk = end > -1 ? parts[i].slice(0, end) : parts[i];
    const vm = blk.match(/:(\d+)<\/a>/i);
    const key = vm ? vm[1] : String(i);
    const txt = clean(blk.replace(/<div class="verse">[\s\S]*?<\/div>/i, ""));
    if (txt.length > 20) out[key] = txt;
  }
  return out;
}

const a1 = process.argv[2]?.toLowerCase(), a2 = process.argv[3]?.toUpperCase();
const comms = a1 && COMMENTATORS.some(c => c.id === a1) ? COMMENTATORS.filter(c => c.id === a1) : COMMENTATORS;
const fBook = a1 && ALL_IDS.includes(a1.toUpperCase()) ? a1.toUpperCase() : (a2 && ALL_IDS.includes(a2) ? a2 : null);

for (const c of comms) {
  const out = path.join("data", "commentaries", c.id + ".json");
  const data = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, "utf8")) : {};
  const list = BOOKS.filter(([id]) => c.books.includes(id) && (!fBook || id === fBook));
  if (!list.length) continue;
  console.log("\n=== " + c.name + " (" + c.id + ") ===");
  for (const [id, slug, chs] of list) {
    if (!data[id]) data[id] = {};
    for (let ch = 1; ch <= chs; ch++) {
      if (data[id][ch] && Object.keys(data[id][ch]).length) continue;
      const url = new URL(["", "commentaries", c.folder, slug, ch + ".htm"].join("/"), "https://biblehub.com").href;
      const h = getHtml(url);
      const p = h && !/404 Not Found/i.test(h) ? parseBibleHub(h) : {};
      if (Object.keys(p).length) { data[id][ch] = p; process.stdout.write("."); }
      else process.stdout.write("?");
      await new Promise(r => setTimeout(r, 250));
    }
    fs.writeFileSync(out, JSON.stringify(data));
    console.log(" " + id + " done");
  }
}
console.log("\nDone!");
