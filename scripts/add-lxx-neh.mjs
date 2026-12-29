import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const DATA_DIR = path.join("data", "bibles");
const HOST = ["raw", "githubusercontent", "com"].join(".");
const lxxPath = path.join(DATA_DIR, "lxx.json");
const lxxData = JSON.parse(fs.readFileSync(lxxPath, "utf8"));

const tmp = path.join(DATA_DIR, ".tmp_vol2.xml");
execSync(`curl -fsSL --retry 2 "https://${HOST}/OpenGreekAndLatin/septuagint-dev/master/old_testament_1891_vol2.xml" -o "${tmp}"`, { stdio: "pipe" });
const vol2 = fs.readFileSync(tmp, "utf8");
fs.unlinkSync(tmp);

const stripAccents = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();

const topDivs = [...vol2.matchAll(/<div\b[^>]*type="textpart"[^>]*subtype="chapter"[^>]*n="(\d+)"[^>]*>/gi)];
const heads = [];
let nehBlock = null;

for (let i = 0; i < topDivs.length; i++) {
  const start = topDivs[i].index;
  const end = i + 1 < topDivs.length ? topDivs[i + 1].index : vol2.length;
  const block = vol2.slice(start, end);
  const headM = block.match(/<head[^>]*>([\s\S]*?)<\/head>/i);
  const rawHead = headM ? headM[1].replace(/<[^>]+>/g, "").trim() : "";
  const normHead = stripAccents(rawHead);
  heads.push(`${topDivs[i][1]}:${rawHead}`);
  if (/ΝΕΕΜΙΑΣ|NEHEMIAH|ΕΣΔΡΑΣ\s*Β|ESDRAS\s*B/.test(normHead)) {
    nehBlock = block;
  }
}

console.log("Vol 2 book heads:", heads.join(" | "));

if (nehBlock) {
  const parsed = {};
  const chMatches = [...nehBlock.matchAll(/<div\b[^>]*subtype="chapter"[^>]*n="(\d+)"[^>]*>/gi)];
  for (let i = 0; i < chMatches.length; i++) {
    const ch = String(parseInt(chMatches[i][1], 10));
    const start = chMatches[i].index + chMatches[i][0].length;
    const end = i + 1 < chMatches.length ? chMatches[i + 1].index : nehBlock.length;
    const chunk = nehBlock.slice(start, end);
    parsed[ch] = {};
    const vMatches = [...chunk.matchAll(/<(?:div|milestone|seg)\b[^>]*\b(?:subtype|unit|type)="verse"[^>]*\bn="(\d+)"[^>]*\/?>/gi)];
    if (vMatches.length > 0) {
      for (let j = 0; j < vMatches.length; j++) {
        const vs = String(parseInt(vMatches[j][1], 10));
        const vStart = vMatches[j].index + vMatches[j][0].length;
        const vEnd = j + 1 < vMatches.length ? vMatches[j + 1].index : chunk.length;
        const clean = chunk.slice(vStart, vEnd).replace(/<note[\s\S]*?<\/note>/gi, "").replace(/<head[\s\S]*?<\/head>/gi, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
        if (clean) parsed[ch][vs] = clean;
      }
    } else {
      const clean = chunk.replace(/<note[\s\S]*?<\/note>/gi, "").replace(/<head[\s\S]*?<\/head>/gi, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      if (clean) parsed[ch]["1"] = clean;
    }
  }

  // If combined Esdras B (23 chapters), chapters 11-23 are Nehemiah 1-13
  let neh = {};
  if (Object.keys(parsed).length >= 20) {
    for (let c = 11; c <= 23; c++) {
      if (parsed[String(c)]) neh[String(c - 10)] = parsed[String(c)];
    }
  } else {
    neh = parsed;
  }

  if (Object.keys(neh).length > 0) {
    lxxData["NEH"] = neh;
    console.log(`✓ Extracted Nehemiah (${Object.keys(neh).length} chapters)`);
  }
}

const OT = ["GEN","EXO","LEV","NUM","DEU","JOS","JDG","RUT","1SA","2SA","1KI","2KI","1CH","2CH","EZR","NEH","EST","JOB","PSA","PRO","ECC","SNG","ISA","JER","LAM","EZK","DAN","HOS","JOL","AMO","OBA","JON","MIC","NAM","HAB","ZEP","HAG","ZEC","MAL"];
const ordered = {};
for (const id of OT) {
  if (lxxData[id]) ordered[id] = lxxData[id];
}

fs.writeFileSync(lxxPath, JSON.stringify(ordered));
console.log(`✓ Saved ${Object.keys(ordered).length}/39 canonical OT books (${(fs.statSync(lxxPath).size / 1024 / 1024).toFixed(2)} MB)`);
console.log("Remaining missing:", OT.filter(id => !ordered[id]));
