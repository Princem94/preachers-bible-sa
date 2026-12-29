import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const DATA_DIR = path.join("data", "bibles");
const HOST = ["raw", "githubusercontent", "com"].join(".");
const lxxPath = path.join(DATA_DIR, "lxx.json");
const lxxData = fs.existsSync(lxxPath) ? JSON.parse(fs.readFileSync(lxxPath, "utf8")) : {};

function fetchXml(file) {
  const tmp = path.join(DATA_DIR, `.tmp_${file}`);
  const url = `https://${HOST}/OpenGreekAndLatin/septuagint-dev/master/${file}`;
  execSync(`curl -fsSL --retry 2 "${url}" -o "${tmp}"`, { stdio: "pipe" });
  const xml = fs.readFileSync(tmp, "utf8");
  fs.unlinkSync(tmp);
  return xml;
}

function parseBookDiv(bookXml) {
  const out = {};
  const chMatches = [...bookXml.matchAll(/<div\b[^>]*subtype="chapter"[^>]*n="(\d+)"[^>]*>/gi)];
  if (chMatches.length > 0) {
    for (let i = 0; i < chMatches.length; i++) {
      const ch = String(parseInt(chMatches[i][1], 10));
      const start = chMatches[i].index + chMatches[i][0].length;
      const end = i + 1 < chMatches.length ? chMatches[i + 1].index : bookXml.length;
      const chunk = bookXml.slice(start, end);
      out[ch] = {};
      const vMatches = [...chunk.matchAll(/<(?:div|milestone|seg)\b[^>]*\b(?:subtype|unit|type)="verse"[^>]*\bn="(\d+)"[^>]*\/?>/gi)];
      if (vMatches.length > 0) {
        for (let j = 0; j < vMatches.length; j++) {
          const vs = String(parseInt(vMatches[j][1], 10));
          const vStart = vMatches[j].index + vMatches[j][0].length;
          const vEnd = j + 1 < vMatches.length ? vMatches[j + 1].index : chunk.length;
          const clean = chunk.slice(vStart, vEnd)
            .replace(/<note[\s\S]*?<\/note>/gi, "")
            .replace(/<head[\s\S]*?<\/head>/gi, "")
            .replace(/<[^>]+>/g, " ")
            .replace(/\s+/g, " ")
            .trim();
          if (clean) out[ch][vs] = clean;
        }
      } else {
        const clean = chunk
          .replace(/<note[\s\S]*?<\/note>/gi, "")
          .replace(/<head[\s\S]*?<\/head>/gi, "")
          .replace(/<[^>]+>/g, " ")
          .replace(/\s+/g, " ")
          .trim();
        if (clean) out[ch]["1"] = clean;
      }
    }
  }
  return Object.keys(out).length ? out : null;
}

function findBookInVol(xml, headRegex) {
  // Top-level book divs are <div type="textpart" subtype="chapter" n="..."> containing <head>...</head>
  const topDivs = [...xml.matchAll(/<div\b[^>]*type="textpart"[^>]*subtype="chapter"[^>]*n="(\d+)"[^>]*>/gi)];
  for (let i = 0; i < topDivs.length; i++) {
    const start = topDivs[i].index;
    const end = i + 1 < topDivs.length ? topDivs[i + 1].index : xml.length;
    const block = xml.slice(start, end);
    const headM = block.match(/<head[^>]*>([\s\S]*?)<\/head>/i);
    const headTxt = headM ? headM[1].replace(/<[^>]+>/g, "").trim() : "";
    if (headRegex.test(headTxt)) {
      return parseBookDiv(block);
    }
  }
  return null;
}

process.stdout.write("Extracting Nehemiah, Esther & Daniel from Swete Vol 2 & Vol 3... ");
const vol2 = fetchXml("old_testament_1891_vol2.xml");
const vol3 = fetchXml("old_testament_1930_vol3.xml");

const est = findBookInVol(vol2, /ΕΣΘΗΡ|Εσθηρ|Esther/i);
let neh = findBookInVol(vol2, /ΝΕΕΜΙΑΣ|Νεεμιας|Nehemiah/i);
if (!neh) {
  const esdrasB = findBookInVol(vol2, /ΕΣΔΡΑΣ\s*Β|Εσδρας\s*Β|Esdras\s*B/i);
  if (esdrasB) {
    neh = {};
    for (let c = 11; c <= 23; c++) {
      if (esdrasB[String(c)]) neh[String(c - 10)] = esdrasB[String(c)];
    }
  }
}
const dan = findBookInVol(vol3, /ΔΑΝΙΗΛ|Δανιηλ|Daniel/i);

if (neh && Object.keys(neh).length) lxxData["NEH"] = neh;
if (est && Object.keys(est).length) lxxData["EST"] = est;
if (dan && Object.keys(dan).length) lxxData["DAN"] = dan;

const OT = ["GEN","EXO","LEV","NUM","DEU","JOS","JDG","RUT","1SA","2SA","1KI","2KI","1CH","2CH","EZR","NEH","EST","JOB","PSA","PRO","ECC","SNG","ISA","JER","LAM","EZK","DAN","HOS","JOL","AMO","OBA","JON","MIC","NAM","HAB","ZEP","HAG","ZEC","MAL"];
const ordered = {};
for (const id of OT) {
  if (lxxData[id]) ordered[id] = lxxData[id];
}

fs.writeFileSync(lxxPath, JSON.stringify(ordered));
console.log(`\n✓ Saved ${Object.keys(ordered).length}/39 canonical OT books (${(fs.statSync(lxxPath).size / 1024 / 1024).toFixed(2)} MB)`);
console.log("Remaining missing:", OT.filter(id => !ordered[id]));
