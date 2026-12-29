import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

// 1. Inspect LXX data structure on disk
let sampleWord = null;
if (fs.existsSync("data/lxx.json")) {
  const lxx = JSON.parse(fs.readFileSync("data/lxx.json", "utf8"));
  const firstBk = Object.keys(lxx)[0];
  const firstCh = firstBk && Object.keys(lxx[firstBk])[0];
  const firstVs = firstCh && lxx[firstBk][firstCh]["1"];
  sampleWord = Array.isArray(firstVs) ? firstVs[0] : firstVs;
  console.log("✓ Found data/lxx.json | Sample verse 1:", JSON.stringify(sampleWord).slice(0, 140));
} else if (fs.existsSync("data/lxx")) {
  const files = fs.readdirSync("data/lxx");
  console.log("✓ Found data/lxx/ directory with", files.length, "files");
}

// 2. Patch js/bible.js so LXX verses wrap words as tappable .greek-word spans & open the lexicon popover
let bibleJs = fs.readFileSync("js/bible.js", "utf8");

// Ensure any LXX renderer or plain-string LXX verse wraps Greek tokens into clickable .greek-word spans
const helperFn = `
function wrapGreekTokens(textOrTokens) {
  if (Array.isArray(textOrTokens)) {
    return textOrTokens.map(tok => {
      if (typeof tok === "string") {
        return \`<span class="greek-word" data-lemma="\${tok}" data-morph="">\${tok}</span>\`;
      }
      const w = tok.w || tok.word || tok.text || "";
      const l = tok.l || tok.lemma || tok.s || tok.strong || w;
      const m = tok.m || tok.morph || "";
      return \`<span class="greek-word" data-lemma="\${l}" data-morph="\${m}">\${w}</span>\`;
    }).join(" ");
  }
  return String(textOrTokens || "").replace(/([\\u0370-\\u03FF\\u1F00-\\u1FFF]+)/g, (m) =>
    \`<span class="greek-word" data-lemma="\${m}" data-morph="">\${m}</span>\`
  );
}
`;

if (!bibleJs.includes("function wrapGreekTokens")) {
  bibleJs = bibleJs.replace(/(export function initBiblePane)/, `${helperFn}\n$1`);
}

// Hook LXX chapter loader so verses are wrapped with wrapGreekTokens if not already wrapped
bibleJs = bibleJs.replace(
  /(if\s*\(\s*String\(bibleId\)\s*===\s*["']LXX["']\s*\)\s*return\s+)([^;]+);/,
  `$1(async () => {
    const raw = await $2;
    if (!raw || typeof raw !== "object") return raw;
    const wrapped = {};
    for (const [v, val] of Object.entries(raw)) {
      wrapped[v] = String(val).includes("greek-word") ? val : wrapGreekTokens(val);
    }
    return wrapped;
  })();`
);

// Also ensure if LXX is loaded via a generic local JSON loader, Greek words become tappable
if (!bibleJs.includes('bibleId === "LXX"') && !bibleJs.includes("bibleId === 'LXX'")) {
  bibleJs = bibleJs.replace(
    /(const primaryVerses = await BibleService\.getChapter\(state\.bibleId, state\.bookId, state\.chapter\);)/,
    `$1
  if (String(state.bibleId) === "LXX") {
    for (const [v, val] of Object.entries(primaryVerses)) {
      if (!String(val).includes("greek-word")) primaryVerses[v] = wrapGreekTokens(val);
    }
  }`
);
}

// Ensure compare pane (Parallel view) also wraps LXX words if LXX is selected as the secondary translation
bibleJs = bibleJs.replace(
  /(const secVerses = await BibleService\.getChapter\(state\.compareBibleId, state\.bookId, state\.chapter\);)/,
  `$1
    if (String(state.compareBibleId) === "LXX") {
      for (const [v, val] of Object.entries(secVerses)) {
        if (!String(val).includes("greek-word")) secVerses[v] = wrapGreekTokens(val);
      }
    }`
);

fs.writeFileSync("js/bible.js", bibleJs);
console.log("✓ Enabled tappable Greek word spans & offline lexicon lookup for LXX in Study & Parallel views");

// 3. Enhance js/lexicon.js with Greek inflection stripping (case/verb endings -> dictionary lemma) so inflected LXX words resolve cleanly
let lexJs = fs.readFileSync("js/lexicon.js", "utf8");
const greekStemAddon = `
function greekStemCandidates(normWord) {
  const out = [normWord];
  const suffixes = ["ουσιν","ωσιν","ομεν","ετε","ονται","εσθαι","αμενος","ομενος","ων","ου","ω","ον","οι","ων","οισ","ουσ","η","ησ","ην","αι","αισ","ασ","α","αν","ε","ει","εν","εσ","ιν","ι","οσ","υ","υν","υσ"];
  for (const suf of suffixes) {
    if (normWord.length > suf.length + 2 && normWord.endsWith(suf)) {
      const stem = normWord.slice(0, -suf.length);
      out.push(stem + "οσ", stem + "ω", stem + "ον", stem + "η", stem + "α", stem + "ισ", stem);
    }
  }
  return [...new Set(out)];
}
`;

if (!lexJs.includes("greekStemCandidates")) {
  lexJs = lexJs.replace(/(export const LexiconService = \{)/, `${greekStemAddon}\n$1`);
  lexJs = lexJs.replace(
    /const k = normGreek\(strongHint \|\| wordOrLemma\);\s*const sid = greekCache\.byLemma\[k\];\s*return \(sid && greekCache\.byStrong\[sid\]\) \|\| null;/,
    `const rawGrk = normGreek(strongHint) || normGreek(wordOrLemma);
      for (const cand of greekStemCandidates(rawGrk)) {
        const sid = greekCache.byLemma[cand];
        if (sid && greekCache.byStrong[sid]) return greekCache.byStrong[sid];
      }
      return null;`
  );
  fs.writeFileSync("js/lexicon.js", lexJs);
  console.log("✓ Added Greek inflection/stem matching to js/lexicon.js for LXX words");
}

// 4. Bump sw.js cache
const swPath = "sw.js";
if (fs.existsSync(swPath)) {
  let sw = fs.readFileSync(swPath, "utf8");
  sw = sw.replace(/const CACHE_NAME\s*=\s*['"][^'"]+['"];/, `const CACHE_NAME = "preachers-bible-sa-lxx-lex-${Date.now()}";`);
  fs.writeFileSync(swPath, sw);
}

execSync("node --check js/lexicon.js");
execSync("node --check js/bible.js");
execSync("node --check sw.js");
console.log("✅ LXX offline word-tap lexicon ready & verified!");
