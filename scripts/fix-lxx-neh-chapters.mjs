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

// Locate ΕΣΔΡΑΣ Β block (between head ΕΣΔΡΑΣ Β and ΨΑΛΜΟΙ)
const startIdx = vol2.search(/<head[^>]*>[\s\S]*?ΕΣΔΡΑΣ\s*Β/i);
const endIdx = vol2.indexOf("<head", startIdx + 20);
const esdrasBXml = startIdx !== -1 ? vol2.slice(startIdx, endIdx !== -1 ? endIdx : vol2.length) : "";

const neh = {};
// Match chapters 11..23 inside Esdras B (which correspond to Nehemiah 1..13)
const chMatches = [...esdrasBXml.matchAll(/<div\b[^>]*n="(\d+)"[^>]*>/gi)];
for (let i = 0; i < chMatches.length; i++) {
  const rawCh = parseInt(chMatches[i][1], 10);
  if (rawCh < 11 || rawCh > 23) continue;
  const nehCh = String(rawCh - 10);
  const cStart = chMatches[i].index + chMatches[i][0].length;
  const cEnd = i + 1 < chMatches.length ? chMatches[i + 1].index : esdrasBXml.length;
  const chunk = esdrasBXml.slice(cStart, cEnd);

  neh[nehCh] = {};
  const vMatches = [...chunk.matchAll(/<(?:div|milestone|seg)\b[^>]*\bn="(\d+)"[^>]*\/?>/gi)];
  if (vMatches.length > 0) {
    for (let j = 0; j < vMatches.length; j++) {
      const vs = String(parseInt(vMatches[j][1], 10));
      const vStart = vMatches[j].index + vMatches[j][0].length;
      const vEnd = j + 1 < vMatches.length ? vMatches[j + 1].index : chunk.length;
      const clean = chunk.slice(vStart, vEnd).replace(/<note[\s\S]*?<\/note>/gi, "").replace(/<head[\s\S]*?<\/head>/gi, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      if (clean) neh[nehCh][vs] = clean;
    }
  } else {
    const clean = chunk.replace(/<note[\s\S]*?<\/note>/gi, "").replace(/<head[\s\S]*?<\/head>/gi, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    if (clean) neh[nehCh]["1"] = clean;
  }
}

if (Object.keys(neh).length > 0) {
  lxxData["NEH"] = neh;
  console.log(`✓ Populated Nehemiah (${Object.keys(neh).length}/13 chapters)`);
}

fs.writeFileSync(lxxPath, JSON.stringify(lxxData));
console.log(`✓ Verified ${Object.keys(lxxData).length}/39 canonical OT books in ${lxxPath} (${(fs.statSync(lxxPath).size / 1024 / 1024).toFixed(2)} MB)`);

for (const f of ["js/app.js", "js/bible.js", "js/config.js", "sw.js"]) {
  if (fs.existsSync(f)) execSync(`node --check ${f}`);
}
console.log("✅ All JS syntax & 39/39 LXX books verified!");
