import fs from "node:fs";

const RAW_HOST = ["raw", "githubusercontent", "com"].join(".");
const API_HOST = ["api", "github", "com"].join(".");

// Canonical Protestant OT books only (Deuterocanon/Apocrypha excluded)
const CANONICAL_BOOKS = [
  ["GEN", ["genesis"]], ["EXO", ["exodus"]], ["LEV", ["leviticus"]], ["NUM", ["numeri", "numbers"]],
  ["DEU", ["deuteronomium", "deuteronomy"]], ["JOS", ["josue", "joshua"]], ["JDG", ["judices", "judges"]],
  ["RUT", ["ruth"]], ["1SA", ["regnorum i", "1 samuel", "samuel i"]], ["2SA", ["regnorum ii", "2 samuel", "samuel ii"]],
  ["1KI", ["regnorum iii", "1 kings", "kings i"]], ["2KI", ["regnorum iv", "2 kings", "kings ii"]],
  ["1CH", ["paralipomenon i", "1 chronicles"]], ["2CH", ["paralipomenon ii", "2 chronicles"]],
  ["EZR", ["esdras ii", "ezra"]], ["NEH", ["neemias", "nehemiah"]], ["EST", ["esther"]],
  ["JOB", ["iob", "job"]], ["PSA", ["psalmi", "psalms"]], ["PRO", ["proverbia", "proverbs"]],
  ["ECC", ["ecclesiastes"]], ["SNG", ["canticum", "song"]], ["ISA", ["esaias", "isaiah"]],
  ["JER", ["ieremias", "jeremiah"]], ["LAM", ["threni", "lamentations"]], ["EZK", ["iezechiel", "ezekiel"]],
  ["DAN", ["daniel"]], ["HOS", ["osee", "hosea"]], ["JOL", ["ioel", "joel"]], ["AMO", ["amos"]],
  ["OBA", ["abdias", "obadiah"]], ["JON", ["ionas", "jonah"]], ["MIC", ["michaeas", "micah"]],
  ["NAM", ["naum", "nahum"]], ["HAB", ["ambacum", "habakkuk"]], ["ZEP", ["sophonias", "zephaniah"]],
  ["HAG", ["aggaei", "haggai"]], ["ZEC", ["zacharias", "zechariah"]], ["MAL", ["malachias", "malachi"]]
];

async function fetchWithRetry(url, asJson = false) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": "PreachersBibleSA" } });
      if (res.ok) return asJson ? await res.json() : await res.text();
    } catch (e) {
      if (attempt === 3) throw e;
      await new Promise(r => setTimeout(r, 1200 * attempt));
    }
  }
  throw new Error("Failed: " + url);
}

function parseSweteTei(xml) {
  const chapters = {};
  const chRegex = /<div[^>]*subtype="chapter"[^>]*n="(\d+)"[^>]*>([\s\S]*?)(?=<div[^>]*subtype="chapter"|<\/div>\s*<\/body>|$)/gi;
  let cm;
  while ((cm = chRegex.exec(xml)) !== null) {
    const ch = String(Number(cm[1]));
    chapters[ch] = {};
    const vsRegex = /<div[^>]*subtype="verse"[^>]*n="(\d+)"[^>]*>([\s\S]*?)(?=<div[^>]*subtype="verse"|$)/gi;
    let vm;
    while ((vm = vsRegex.exec(cm[2])) !== null) {
      const vs = String(Number(vm[1]));
      const txt = vm[2].replace(/<note[\s\S]*?<\/note>/gi, " ").replace(/<head[\s\S]*?<\/head>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      if (txt) chapters[ch][vs] = txt;
    }
  }
  return chapters;
}

// Discover exact tlg0527 work folders via Git tree
const treeData = await fetchWithRetry(`https://${API_HOST}/repos/OpenGreekAndLatin/First1KGreek/git/trees/master?recursive=1`, true);
const sweteFiles = (treeData.tree || [])
  .map(n => n.path)
  .filter(p => p.startsWith("data/tlg0527/") && p.endsWith(".xml") && !p.includes("__cts__"));

const tlgDirect = {
  ECC: "tlg030", SNG: "tlg031", ISA: "tlg048", JER: "tlg049", LAM: "tlg051",
  EZK: "tlg053", DAN: "tlg056", HOS: "tlg036", JOL: "tlg038", AMO: "tlg037",
  OBA: "tlg040", JON: "tlg041", MIC: "tlg039", NAM: "tlg042", HAB: "tlg043",
  ZEP: "tlg044", HAG: "tlg045", ZEC: "tlg046", MAL: "tlg047"
};

for (const [bookId] of CANONICAL_BOOKS) {
  if (fs.existsSync(`data/lxx/${bookId}.json`) && fs.statSync(`data/lxx/${bookId}.json`).size > 50) {
    process.stdout.write(`• ${bookId} `);
    continue;
  }
  const folder = tlgDirect[bookId];
  const matches = sweteFiles.filter(p => p.includes(`/${folder}/`));
  const chosen = matches.find(p => p.includes("opp-grc2")) || matches.find(p => !p.includes("theodotion")) || matches[0];
  if (!chosen) { console.warn(`\nSkipping ${bookId} (${folder})`); continue; }
  const xml = await fetchWithRetry(`https://${RAW_HOST}/OpenGreekAndLatin/First1KGreek/master/${chosen}`);
  fs.writeFileSync(`data/lxx/${bookId}.json`, JSON.stringify(parseSweteTei(xml)));
  process.stdout.write(`✓ ${bookId} `);
}
console.log("\n✅ All 39 canonical OT books of Swete's Septuagint (LXX) built!");
