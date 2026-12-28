import fs from "node:fs";

const RAW_HOST = ["raw", "githubusercontent", "com"].join(".");
const OT_BOOKS = [
  ["GEN","Gen"],["EXO","Exod"],["LEV","Lev"],["NUM","Num"],["DEU","Deut"],
  ["JOS","Josh"],["JDG","Judg"],["RUT","Ruth"],["1SA","1Sam"],["2SA","2Sam"],
  ["1KI","1Kgs"],["2KI","2Kgs"],["1CH","1Chr"],["2CH","2Chr"],["EZR","Ezra"],
  ["NEH","Neh"],["EST","Esth"],["JOB","Job"],["PSA","Ps"],["PRO","Prov"],
  ["ECC","Eccl"],["SNG","Song"],["ISA","Isa"],["JER","Jer"],["LAM","Lam"],
  ["EZK","Ezek"],["DAN","Dan"],["HOS","Hos"],["JOL","Joel"],["AMO","Amos"],
  ["OBA","Obad"],["JON","Jonah"],["MIC","Mic"],["NAM","Nah"],["HAB","Hab"],
  ["ZEP","Zeph"],["HAG","Hag"],["ZEC","Zech"],["MAL","Mal"]
];

function stripEntities(s) {
  return s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/\s+/g, " ").trim();
}

async function fetchText(url) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.text();
    } catch (e) {
      if (attempt === 3) throw e;
      await new Promise(r => setTimeout(r, 1200 * attempt));
    }
  }
  throw new Error("Failed to fetch " + url);
}

console.log("Downloading Strong's Hebrew Lexicon...");
const strongXml = await fetchText(`https://${RAW_HOST}/openscriptures/HebrewLexicon/master/HebrewStrong.xml`);
const strongMap = {};
for (const m of strongXml.matchAll(/<entry id="H(\d+)">([\s\S]*?)<\/entry>/g)) {
  const num = m[1];
  const body = m[2];
  const wMatch = body.match(/<w[^>]*xlit="([^"]*)"[^>]*>([^<]+)<\/w>/);
  const word = wMatch ? wMatch[2].trim() : "";
  const xlit = wMatch ? wMatch[1].trim() : "";
  const textOnly = stripEntities(body.replace(/<w[^>]*>[\s\S]*?<\/w>/g, "").replace(/<[^>]+>/g, " "));
  strongMap[num] = { w: word, t: xlit, d: textOnly.slice(0, 380) };
}
fs.writeFileSync("data/hebrew/strongs.json", JSON.stringify(strongMap));
console.log("✓ Saved data/hebrew/strongs.json (" + Object.keys(strongMap).length + " entries)");

for (const [id, file] of OT_BOOKS) {
  const xml = await fetchText(`https://${RAW_HOST}/openscriptures/morphhb/master/wlc/${file}.xml`);
  const chapters = {};
  for (const vm of xml.matchAll(/<verse osisID="[^."]+\.(\d+)\.(\d+)">([\s\S]*?)<\/verse>/g)) {
    const ch = vm[1], vs = vm[2], inner = vm[3];
    if (!chapters[ch]) chapters[ch] = {};
    const words = [];
    for (const wm of inner.matchAll(/<w\b([^>]*)>([\s\S]*?)<\/w>/g)) {
      const attrs = wm[1];
      const rawWord = wm[2].replace(/<[^>]+>/g, "").replace(/\//g, "").trim();
      if (!rawWord) continue;
      const lemmaM = attrs.match(/\blemma="([^"]+)"/);
      const morphM = attrs.match(/\bmorph="([^"]+)"/);
      const strongNum = lemmaM ? (lemmaM[1].match(/(\d+)/)?.[1] || "") : "";
      const morph = morphM ? morphM[1] : "";
      words.push([rawWord, strongNum, morph]);
    }
    chapters[ch][vs] = words;
  }
  fs.writeFileSync(`data/hebrew/${id}.json`, JSON.stringify(chapters));
  process.stdout.write(`✓ ${id} `);
}
console.log("\n✅ All 39 OT books + Strong's Hebrew Lexicon built!");
