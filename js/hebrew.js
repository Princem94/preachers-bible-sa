export const HEBREW_BIBLE_META = {
  id: "OHB",
  abbr: "OHB",
  name: "Open Scriptures Hebrew Bible (WLC)",
  lang: "he"
};

const HEB_BOOKS = new Set([
  "GEN","EXO","LEV","NUM","DEU","JOS","JDG","RUT","1SA","2SA",
  "1KI","2KI","1CH","2CH","EZR","NEH","EST","JOB","PSA","PRO",
  "ECC","SNG","ISA","JER","LAM","EZK","DAN","HOS","JOL","AMO",
  "OBA","JON","MIC","NAM","HAB","ZEP","HAG","ZEC","MAL"
]);

const bookCache = {};
let strongsCache = null;

async function loadStrongs() {
  if (strongsCache) return strongsCache;
  try {
    const r = await fetch("./data/hebrew/strongs.json");
    if (r.ok) strongsCache = await r.json();
  } catch (e) {}
  return strongsCache || {};
}

export function decodeHebMorph(code) {
  if (!code) return "";
  const parts = code.replace(/^H/, "").split("/");
  const posMap = { A: "Adj", C: "Conj", D: "Adv", N: "Noun", P: "Pron", R: "Prep", S: "Suffix", T: "Particle", V: "Verb" };
  const genMap = { m: "Masc", f: "Fem", c: "Common", b: "Both" };
  const numMap = { s: "Sg", p: "Pl", d: "Dual" };
  const stateMap = { a: "Abs", c: "Const", d: "Det" };
  return parts.map(p => {
    const pos = posMap[p[0]] || p[0];
    if (p[0] === "V") {
      const stem = { q: "Qal", N: "Niphal", p: "Piel", P: "Pual", h: "Hiphil", H: "Hophal", t: "Hithpael" }[p[1]] || "";
      const conj = { p: "Perf", q: "Seq Perf", i: "Impf", w: "Wayyiqtol", v: "Impv", a: "Inf Abs", c: "Inf Const", r: "Participle", s: "Passive Part" }[p[2]] || "";
      const per = p[3] && p[3] !== "x" ? p[3] + "p" : "";
      const gen = genMap[p[4]] || "";
      const num = numMap[p[5]] || "";
      return [pos, stem, conj, per, gen, num].filter(Boolean).join(" • ");
    }
    if (p[0] === "N" || p[0] === "A") {
      const gen = genMap[p[2]] || "";
      const num = numMap[p[3]] || "";
      const st = stateMap[p[4]] || "";
      return [pos, gen, num, st].filter(Boolean).join(" • ");
    }
    return pos;
  }).join(" + ");
}

export async function getOpenHebrewChapter(bookId, chapter) {
  if (!HEB_BOOKS.has(bookId)) {
    return { 1: "Open Scriptures Hebrew Bible (OHB) covers the 39 Old Testament books (Genesis–Malachi). Select an Old Testament book or switch to OGNT for Greek New Testament." };
  }
  if (!bookCache[bookId]) {
    const res = await fetch(`./data/hebrew/${bookId}.json`);
    if (!res.ok) return { 1: `Missing data/hebrew/${bookId}.json — run: node scripts/build-hebrew.mjs` };
    bookCache[bookId] = await res.json();
  }
  const chData = bookCache[bookId][String(chapter)] || {};
  const verses = {};
  for (const [vNum, words] of Object.entries(chData)) {
    verses[vNum] = words.map(([w, s, m]) =>
      `<span class="heb-word" data-strong="${s}" data-morph="${m}">${w}</span>`
    ).join(" ");
  }
  return Object.keys(verses).length ? verses : { 1: "Chapter not found in OHB." };
}

export function bindHebrewWordPopovers(container, selectVerse) {
  if (!container || container.dataset.hebBound === "1") return;
  container.dataset.hebBound = "1";
  container.addEventListener("click", async e => {
    const wEl = e.target.closest(".heb-word");
    if (!wEl) return;
    e.stopPropagation();
    const verseEl = wEl.closest(".verse-item");
    if (verseEl && typeof selectVerse === "function") {
      selectVerse(verseEl.dataset.verse, false);
    }
    const strong = wEl.dataset.strong || "";
    const morph = wEl.dataset.morph || "";
    const dict = await loadStrongs();
    const entry = strong ? dict[strong] : null;
    const pop = document.getElementById("versePopover");
    const refEl = document.getElementById("popoverRef");
    const txtEl = document.getElementById("popoverText");
    if (!pop || !refEl || !txtEl) return;

    const lemmaPart = entry?.w ? ` • Lemma: <span dir="rtl" lang="he">${entry.w}</span>` : "";
    refEl.innerHTML = `<span dir="rtl" lang="he" style="font-size:1.25rem;font-family:'SBL Hebrew','Ezra SIL',serif;">${wEl.textContent}</span>${lemmaPart}${strong ? ` <span style="opacity:0.8;font-size:0.85em;">(H${strong})</span>` : ""}`;

    const morphDecoded = decodeHebMorph(morph);
    const morphLine = morphDecoded
      ? `<div style="font-size:0.82rem;color:var(--accent-gold);margin-bottom:6px;font-weight:600;">${morphDecoded}</div>`
      : "";
    const lexLine = entry
      ? `<div><em>(${entry.t})</em> — ${entry.d}</div>`
      : `<div>Strong's H${strong || "N/A"}</div>`;

    txtEl.innerHTML = morphLine + lexLine;
    pop.classList.add("visible");
  });
}
