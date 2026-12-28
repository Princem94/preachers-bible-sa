export const LXX_BIBLE_META = {
  id: "LXX",
  abbr: "LXX",
  name: "Swete's Septuagint (LXX)",
  lang: "el"
};

const OT_BOOKS = new Set([
  "GEN","EXO","LEV","NUM","DEU","JOS","JDG","RUT","1SA","2SA",
  "1KI","2KI","1CH","2CH","EZR","NEH","EST","JOB","PSA","PRO",
  "ECC","SNG","ISA","JER","LAM","EZK","DAN","HOS","JOL","AMO",
  "OBA","JON","MIC","NAM","HAB","ZEP","HAG","ZEC","MAL"
]);

const bookCache = {};

export async function getSweteLxxChapter(bookId, chapter) {
  if (!OT_BOOKS.has(bookId)) {
    return { 1: "Swete's Septuagint (LXX) covers the 39 canonical Old Testament books (Genesis–Malachi). Select an Old Testament book or switch to OGNT for Greek New Testament." };
  }
  if (!bookCache[bookId]) {
    const res = await fetch(`./data/lxx/${bookId}.json`);
    if (!res.ok) return { 1: `Missing data/lxx/${bookId}.json` };
    bookCache[bookId] = await res.json();
  }
  const chData = bookCache[bookId][String(chapter)] || {};
  const verses = {};
  for (const [vNum, text] of Object.entries(chData)) {
    verses[vNum] = text.split(/\s+/).map(tok =>
      `<span class="lxx-word" style="cursor:pointer;border-bottom:1px dotted rgba(185,163,139,0.5);">${tok}</span>`
    ).join(" ");
  }
  return Object.keys(verses).length ? verses : { 1: "Chapter not found in Swete's Septuagint." };
}

export function bindLxxWordPopovers(container, lookupGreekDef) {
  if (!container || container.dataset.lxxBound === "1") return;
  container.dataset.lxxBound = "1";
  container.addEventListener("click", async e => {
    const wEl = e.target.closest(".lxx-word");
    if (!wEl) return;
    e.stopPropagation();
    const raw = wEl.textContent.replace(/[.,;··’'"()\[\]—–-]/g, "").trim();
    if (!raw) return;
    const pop = document.getElementById("versePopover");
    const refEl = document.getElementById("popoverRef");
    const txtEl = document.getElementById("popoverText");
    if (!pop || !refEl || !txtEl) return;
    refEl.textContent = `${raw}  •  Swete LXX`;
    txtEl.innerHTML = `<div id="lxxLexBody">Looking up Greek lexicon...</div>`;
    pop.classList.add("visible");
    const def = typeof lookupGreekDef === "function" ? await lookupGreekDef(raw) : "";
    const bodyEl = document.getElementById("lxxLexBody");
    if (bodyEl) bodyEl.textContent = def || "Inflected Septuagint form (see Greek Lexicon for root entry).";
  });
}
