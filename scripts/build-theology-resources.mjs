import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const SRC = "Theology Resources", OUT = "data/theology";
fs.mkdirSync(OUT, { recursive: true });

const BOOKS_RX = /\b(Gen(?:esis)?|Exod(?:us)?|Lev(?:iticus)?|Num(?:bers)?|Deut(?:eronomy)?|Josh(?:ua)?|Judg(?:es)?|Ruth|[12]\s?Sam(?:uel)?|[12]\s?Kings|[12]\s?Chron(?:icles)?|Ezra|Neh(?:emiah)?|Esth(?:er)?|Job|Ps(?:alm|alms)?|Prov(?:erbs)?|Eccl(?:esiastes)?|Song|Isa(?:iah)?|Jer(?:emiah)?|Lam(?:entations)?|Ezek(?:iel)?|Dan(?:iel)?|Hos(?:ea)?|Joel|Amos|Obad(?:iah)?|Jonah|Mic(?:ah)?|Nah(?:um)?|Hab(?:akkuk)?|Zeph(?:aniah)?|Hag(?:gai)?|Zech(?:ariah)?|Mal(?:achi)?|Matt(?:hew)?|Mark|Luke|John|Acts|Rom(?:ans)?|[12]\s?Cor(?:inthians)?|Gal(?:atians)?|Eph(?:esians)?|Phil(?:ippians)?|Col(?:ossians)?|[12]\s?Thess(?:alonians)?|[12]\s?Tim(?:othy)?|Titus|Phlm|Heb(?:rews)?|James|[12]\s?Pet(?:er)?|[123]\s?John|Jude|Rev(?:elation)?)\.?\s+(\d+)(?::(\d+))?/gi;

function classify(name) {
  const s = name.toLowerCase();
  const era = /augustine|athanasius|chrysostom|ignatius|polycarp|irenaeus|tertullian|cyr|basil|gregory|ambrose|jerome|didache|apostolic/.test(s) ? "Church Fathers"
    : /luther|calvin|zwingli|melanchthon|bucer|bullinger|knox|beza|ursinus|olevianus|tyndale|cranmer/.test(s) ? "Reformers"
    : /owen|bunyan|watson|manton|charnock|sibbes|goodwin|flavel|baxter|brooks|boston|burroughs|gurnall|perkins|ames|westminster|catechism/.test(s) ? "Puritans"
    : /turretin|witsius|pictet|brakel|voetius|gomarus|bavinck|kuyper|vos|warfield|hodge|shedd|dabney|cunningham|brown|buchanan|macartney/.test(s) ? "Post-Reformation & 19th C."
    : /edwards|whitefield|spurgeon|ryle|bonar|murray|lloyd-jones|piper|sproul|packer|macarthur|riddlebarger|duncan|martin|boice/.test(s) ? "18th–21st C. Pastoral & Reformed"
    : "Reformed Classics";
  const year = /catechism|pilgrim|morning|evening|basics|doctrines of grace|finally alive|all things for good|ryle|spurgeon/.test(s) ? "Year 1"
    : /whitefield|bonar|lloyd-jones|precious|bruised|mystery of providence|repentance|faith|assurance/.test(s) ? "Year 2"
    : /pink|attributes|sovereignty|warfield|inspiration|martin|holiness|sanctification|prayer/.test(s) ? "Year 3"
    : /westminster|covenant|systematic|institutes|calvin|edwards|boston|fourfold|hodge|outlines|pictet|cunningham|body of divinity/.test(s) ? "Year 4"
    : "Year 5";
  return { era, year };
}

function parseMeta(file) {
  const base = file.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ").replace(/\s*\(\d+\)\s*$/, "").trim();
  const parts = base.split(/\s+-\s+/);
  return parts.length >= 2 ? { title: parts[0].trim(), author: parts[parts.length - 1].trim() } : { title: base, author: "Classic Reformed" };
}

const files = fs.readdirSync(SRC).filter(f => f.toLowerCase().endsWith(".pdf") && fs.statSync(path.join(SRC, f)).size < 6 * 1048576).sort().slice(0, 150);
const catalog = [], shards = {};

for (let i = 0; i < files.length; i++) {
  const file = files[i], id = "bk_" + String(i + 1).padStart(3, "0");
  const { title, author } = parseMeta(file);
  const { era, year } = classify(file);
  let raw = "";
  try { raw = execFileSync("pdftotext", [path.join(SRC, file), "-"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }); } catch { continue; }
  const pages = raw.split("\f").map(p => p.replace(/\s+/g, " ").trim());
  const chunks = [];
  pages.forEach((txt, idx) => {
    if (txt.length < 120) return;
    const refs = [...new Set([...txt.matchAll(BOOKS_RX)].map(m => `${m[1]} ${m[2]}${m[3] ? ":" + m[3] : ""}`))].slice(0, 12);
    for (let pos = 0; pos < txt.length && chunks.length < 180; pos += 1100) {
      const slice = txt.slice(pos, pos + 1200).trim();
      if (slice.length >= 120) chunks.push({ id: `${id}_p${idx + 1}_${chunks.length}`, bookId: id, page: idx + 1, refs, text: slice });
    }
  });
  const shardKey = era.toLowerCase().replace(/[^a-z0-9]+/g, "_");
  (shards[shardKey] ||= []).push(...chunks);
  catalog.push({ id, file, title, author, era, year, pages: pages.length, chunks: chunks.length, shard: shardKey });
  if ((i + 1) % 25 === 0 || i === files.length - 1) {
    for (const [k, list] of Object.entries(shards)) fs.writeFileSync(`${OUT}/${k}.json`, JSON.stringify(list));
    fs.writeFileSync(`${OUT}/catalog.json`, JSON.stringify({ version: "1.6.0", totalBooks: catalog.length, books: catalog }, null, 2));
    console.log(`Saved ${i + 1}/${files.length}: ${title}`);
  }
}

catalog.push({ id: "bk_manual_01", file: "manual-web", title: "Sola Fide: The Reformed Doctrine of Justification", author: "Monergism Collection", era: "Reformers", year: "Year 3", pages: 1, chunks: 1, shard: "reformers", url: "https://monergism.com" });
(shards["reformers"] ||= []).push({ id: "bk_manual_01_p1", bookId: "bk_manual_01", page: 1, refs: ["Rom 3:24", "Rom 5:1", "Gal 2:16", "Eph 2:8"], text: "Sola Fide (Justification by Faith Alone): Sinners are declared righteous before God solely on the ground of Christ's imputed righteousness received through faith alone, apart from works of the law." });

for (const [k, list] of Object.entries(shards)) fs.writeFileSync(`${OUT}/${k}.json`, JSON.stringify(list));
fs.writeFileSync(`${OUT}/catalog.json`, JSON.stringify({ version: "1.6.0", totalBooks: catalog.length, books: catalog }, null, 2));
console.log(`\nDone! Indexed ${catalog.length} resources into ${Object.keys(shards).length} shards.`);
