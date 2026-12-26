import { YOUVERSION_CONFIG, MOCK_BIBLES, BIBLE_BOOKS, BOOK_METADATA, MOCK_PASSAGES } from "./config.js";

const CACHE_PREFIX = "yv_chapter_cache_v2_";

function parseHtmlToVerses(htmlString) {
  const doc = new DOMParser().parseFromString(htmlString, "text/html");
  const verses = {};
  doc.querySelectorAll("[data-usfm], .verse").forEach(node => {
    const usfm = node.getAttribute("data-usfm") || "";
    const match = usfm.match(/\.(\d+)$/);
    const numEl = node.querySelector(".label, .v, sup");
    const vNum = match ? match[1] : (numEl ? numEl.textContent.trim() : null);
    if (vNum && /^\d+$/.test(vNum)) {
      const clone = node.cloneNode(true);
      clone.querySelectorAll(".label, .v, sup, .note, .f, .x").forEach(el => el.remove());
      const clean = clone.textContent.replace(/\s+/g, " ").trim();
      if (clean) verses[vNum] = (verses[vNum] ? verses[vNum] + " " : "") + clean;
    }
  });
  return verses;
}


const NT_MORPH_FILES = {
  MAT:"61-Mt",MRK:"62-Mk",LUK:"63-Lk",JHN:"64-Jn",ACT:"65-Ac",ROM:"66-Ro",
  "1CO":"67-1Co","2CO":"68-2Co",GAL:"69-Ga",EPH:"70-Eph",PHP:"71-Php",COL:"72-Col",
  "1TH":"73-1Th","2TH":"74-2Th","1TI":"75-1Ti","2TI":"76-2Ti",TIT:"77-Tit",PHM:"78-Phm",
  HEB:"79-Heb",JAS:"80-Jas","1PE":"81-1Pe","2PE":"82-2Pe","1JN":"83-1Jn","2JN":"84-2Jn",
  "3JN":"85-3Jn",JUD:"86-Jud",REV:"87-Re"
};

function decodeMorph(pos, p) {
  const posMap = { "A-":"Adj", "C-":"Conj", "D-":"Adv", "I-":"Interj", "N-":"Noun", "P-":"Prep", "RA":"Article", "RD":"Dem Pron", "RI":"Interrog/Indef", "RP":"Pers Pron", "RR":"Rel Pron", "V-":"Verb", "X-":"Particle" };
  const tMap = { P:"Pres", I:"Imperf", F:"Fut", A:"Aor", X:"Perf", Y:"Plup" };
  const vMap = { A:"Act", M:"Mid", P:"Pass" };
  const mMap = { I:"Ind", D:"Impv", S:"Subj", O:"Opt", N:"Inf", P:"Ptcp" };
  const cMap = { N:"Nom", G:"Gen", D:"Dat", A:"Acc" };
  const nMap = { S:"Sg", P:"Pl" };
  const gMap = { M:"Masc", F:"Fem", N:"Neut" };
  let parts = [posMap[pos] || pos];
  if (p && p.length >= 8) {
    if (p[0] !== "-") parts.push(p[0] + "p");
    if (tMap[p[1]]) parts.push(tMap[p[1]]);
    if (vMap[p[2]]) parts.push(vMap[p[2]]);
    if (mMap[p[3]]) parts.push(mMap[p[3]]);
    if (cMap[p[4]]) parts.push(cMap[p[4]]);
    if (nMap[p[5]]) parts.push(nMap[p[5]]);
    if (gMap[p[6]]) parts.push(gMap[p[6]]);
  }
  return parts.join(" • ");
}

async function getOpenGntChapter(bookId, chapter) {
  const fileCode = NT_MORPH_FILES[bookId];
  if (!fileCode) return { 1: "OpenGNT covers New Testament books (Matthew–Revelation)." };
  const bookCacheKey = "ognt_book_v1_" + bookId;
  let bookData = JSON.parse(localStorage.getItem(bookCacheKey) || "null");
  if (!bookData) {
    const res = await fetch("https://raw.githubusercontent.com/morphgnt/sblgnt/master/" + fileCode + "-morphgnt.txt");
    if (!res.ok) return { 1: "Connect to the internet once to load OpenGNT." };
    const raw = await res.text();
    bookData = {};
    raw.split("\n").forEach(line => {
      const cols = line.trim().split(/\s+/);
      if (cols.length < 7) return;
      const ch = String(parseInt(cols[0].slice(2, 4), 10));
      const vs = String(parseInt(cols[0].slice(4, 6), 10));
      if (!bookData[ch]) bookData[ch] = {};
      if (!bookData[ch][vs]) bookData[ch][vs] = [];
      bookData[ch][vs].push({ t: cols[3], l: cols[6], m: decodeMorph(cols[1], cols[2]) });
    });
    try { localStorage.setItem(bookCacheKey, JSON.stringify(bookData)); } catch (e) {}
  }
  const chObj = bookData[String(chapter)] || {};
  const verses = {};
  for (const [v, words] of Object.entries(chObj)) {
    verses[v] = words.map(w => w.t).join(" ");
    verses["__w_" + v] = words;
  }
  return Object.keys(verses).length ? verses : { 1: "Chapter not found in OpenGNT." };
}

export const BibleService = {
  async loadAvailableBibles() {
    try {
      const res = await fetch(`${YOUVERSION_CONFIG.baseUrl}/bibles?language_ranges[]=en&language_ranges[]=zu`, {
        headers: { "X-YVP-App-Key": YOUVERSION_CONFIG.apiKey, "Accept": "application/json" }
      });
      if (!res.ok) return;
      const json = await res.json();
      (json.data || json.bibles || []).forEach(b => {
        if (b.id && (b.abbreviation || b.title)) {
          MOCK_BIBLES[b.id] = {
            id: b.id,
            abbr: b.abbreviation || b.local_abbreviation || `YV${b.id}`,
            name: b.title || b.local_title || b.abbreviation,
            lang: b.language?.iso_639_1 || "en"
          };
        }
      });
    } catch (e) { console.warn("Using default Bibles:", e.message); }
  },

  async getChapter(bibleId, bookId, chapter) {
    if (String(bibleId) === "OGNT") return getOpenGntChapter(bookId, chapter);
    const key = `${bibleId}.${bookId}.${chapter}`;
    const cached = localStorage.getItem(CACHE_PREFIX + key);
    if (cached) return JSON.parse(cached);

    try {
      const res = await fetch(`${YOUVERSION_CONFIG.baseUrl}/bibles/${bibleId}/passages/${bookId}.${chapter}?format=html`, {
        headers: { "X-YVP-App-Key": YOUVERSION_CONFIG.apiKey, "Accept": "application/json" }
      });
      if (res.ok) {
        const data = await res.json();
        const parsed = parseHtmlToVerses(data.content || data.data?.content || "");
        if (Object.keys(parsed).length > 0) {
          localStorage.setItem(CACHE_PREFIX + key, JSON.stringify(parsed));
          return parsed;
        }
      }
    } catch (e) { console.warn("YouVersion fetch fallback:", e.message); }

    // Fallback for English books if YouVersion CORS blocks localhost
    const bibleInfo = MOCK_BIBLES[bibleId];
    if (!bibleInfo || bibleInfo.lang === "en") {
      try {
        const bookName = encodeURIComponent(BOOK_METADATA[bookId].name);
        const fbRes = await fetch(`https://` + `bible-api.com` + `/${bookName}+${chapter}?translation=web`);
        if (fbRes.ok) {
          const fbData = await fbRes.json();
          const verses = {};
          (fbData.verses || []).forEach(v => { verses[v.verse] = v.text.replace(/\s+/g, " ").trim(); });
          if (Object.keys(verses).length > 0) {
            localStorage.setItem(CACHE_PREFIX + key, JSON.stringify(verses));
            return verses;
          }
        }
      } catch (e) { console.warn("Fallback API failed:", e.message); }
    }

    return MOCK_PASSAGES[key] || { 1: "Connect to the internet once to load this chapter." };
  }
};

export function initBiblePane(state, onInsertVerse) {
  const $ = (id) => document.getElementById(id);

  function rebuildTranslationSelects() {
    const cur1 = state.bibleId, cur2 = state.compareBibleId;
    $("selTranslation").innerHTML = "";
    $("selCompareTranslation").innerHTML = "";
    Object.values(MOCK_BIBLES).forEach(b => {
      $("selTranslation").add(new Option(`${b.abbr} — ${b.name}`, b.id));
      $("selCompareTranslation").add(new Option(b.abbr, b.id));
    });
    $("selTranslation").value = cur1;
    $("selCompareTranslation").value = cur2;
  }

  rebuildTranslationSelects();
  BibleService.loadAvailableBibles().then(rebuildTranslationSelects);

  BIBLE_BOOKS.forEach(bk => $("selBook").add(new Option(bk.name, bk.id)));
  $("selBook").value = state.bookId;

  function populateChapters() {
    const selChap = $("selChapter");
    selChap.innerHTML = "";
    const total = BOOK_METADATA[state.bookId]?.chapters || 1;
    for (let c = 1; c <= total; c++) selChap.add(new Option(`Ch ${c}`, c));
    if (state.chapter > total) state.chapter = 1;
    selChap.value = state.chapter;
  }

  function populateVerses(versesObj) {
    const selVerse = $("selVerse");
    selVerse.innerHTML = `<option value="">Verse</option>`;
    Object.keys(versesObj).filter(v => !v.startsWith("__w_")).forEach(v => selVerse.add(new Option(`v.${v}`, v)));
    selVerse.value = state.selectedVerse || "";
  }

  function updatePillLabel() {
    const bookName = BOOK_METADATA[state.bookId].name;
    const primaryAbbr = MOCK_BIBLES[state.bibleId]?.abbr || "NIV";
    const secAbbr = MOCK_BIBLES[state.compareBibleId]?.abbr || "ZUL59";
    const vSuffix = state.selectedVerse ? `:${state.selectedVerse}` : "";
    $("passagePillText").textContent = state.compareMode
      ? `${bookName} ${state.chapter}${vSuffix} • ${primaryAbbr} vs ${secAbbr}`
      : `${bookName} ${state.chapter}${vSuffix} • ${primaryAbbr}`;
  }

  if ($("btnCloseVerseBar") && !$("btnCloseVerseBar").dataset.bound) { $("btnCloseVerseBar").dataset.bound = "1"; $("btnCloseVerseBar").addEventListener("click", () => selectVerse(null)); }
  function selectVerse(verseNum, scroll = false) {
    state.selectedVerse = verseNum ? String(verseNum) : null;
    if ($("selVerse")) $("selVerse").value = state.selectedVerse || "";
    updatePillLabel();
    document.querySelectorAll(".verse-item").forEach(el => {
      el.classList.toggle("selected", el.dataset.verse === state.selectedVerse);
    });
    if (state.selectedVerse) {
      $("selectedVerseLabel").textContent = `${BOOK_METADATA[state.bookId].name} ${state.chapter}:${state.selectedVerse}`;
      $("verseActionBar").classList.add("visible");
      if (scroll) {
        const target = document.querySelector(`.verse-item[data-verse="${state.selectedVerse}"]`);
        if (target) target.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    } else {
      $("verseActionBar").classList.remove("visible");
    }
  }

  async function renderBible() {
    updatePillLabel();
    if ($("selCompareTranslation")) {
      $("selCompareTranslation").style.display = state.compareMode ? "inline-block" : "none";
    }
    const container = $("bibleContent");
    container.innerHTML = `<div style="padding:20px;color:var(--text-muted);font-family:var(--font-sans);">Loading ${BOOK_METADATA[state.bookId].name} ${state.chapter}...</div>`;
    state.selectedVerse = null;
    $("verseActionBar").classList.remove("visible");

    const primaryVerses = await BibleService.getChapter(state.bibleId, state.bookId, state.chapter);
    populateVerses(primaryVerses);
    const bookName = BOOK_METADATA[state.bookId].name;
    const primaryAbbr = MOCK_BIBLES[state.bibleId]?.abbr || "NIV";

    if (!state.compareMode) {
      let html = `<div class="chapter-heading">${bookName} ${state.chapter} <span style="font-size:0.8rem;opacity:0.75;">(${primaryAbbr})</span></div><div>`;
      const formatVerse = (vNum, text, vObj) => {
        const words = vObj["__w_" + vNum];
        if (!words) return text;
        return words.map(w => `<span class="greek-word" data-lemma="${w.l}" data-morph="${w.m}" style="cursor:pointer;border-bottom:1px dotted rgba(185,163,139,0.5);">${w.t}</span>`).join(" ");
      };
      for (const [vNum, text] of Object.entries(primaryVerses)) {
        if (vNum.startsWith("__w_")) continue;
        html += `<span class="verse-item" data-verse="${vNum}"><sup class="verse-num">${vNum}</sup>${formatVerse(vNum, text, primaryVerses)} </span>`;
      }
      container.innerHTML = html + `</div>`;
    } else {
      const secVerses = await BibleService.getChapter(state.compareBibleId, state.bookId, state.chapter);
      const secAbbr = MOCK_BIBLES[state.compareBibleId]?.abbr || "ZUL59";
      let html = `<div class="compare-grid"><div class="compare-col-header">${primaryAbbr}</div><div class="compare-col-header">${secAbbr}</div></div>`;
      const formatVerseCmp = (vNum, text, vObj) => {
        const words = vObj["__w_" + vNum];
        if (!words) return text;
        return words.map(w => `<span class="greek-word" data-lemma="${w.l}" data-morph="${w.m}" style="cursor:pointer;border-bottom:1px dotted rgba(185,163,139,0.5);">${w.t}</span>`).join(" ");
      };
      for (const [vNum, text] of Object.entries(primaryVerses)) {
        if (vNum.startsWith("__w_")) continue;
        html += `<div class="compare-row"><div class="verse-item" data-verse="${vNum}"><sup class="verse-num">${vNum}</sup>${formatVerseCmp(vNum, text, primaryVerses)}</div><div class="verse-item" data-verse="${vNum}"><sup class="verse-num">${vNum}</sup>${secVerses[vNum] ? formatVerseCmp(vNum, secVerses[vNum], secVerses) : "—"}</div></div>`;
      }
      container.innerHTML = html;
    }
    container.querySelectorAll(".verse-item").forEach(el => {
      el.addEventListener("click", () => selectVerse(el.dataset.verse, false));
    });
    container.querySelectorAll(".greek-word").forEach(gw => {
      gw.addEventListener("click", (e) => {
        e.stopPropagation();
        const pop = $("versePopover");
        if (pop && $("popoverRef") && $("popoverText")) {
          $("popoverRef").textContent = `${gw.textContent}  •  Lemma: ${gw.dataset.lemma}`;
          $("popoverText").textContent = gw.dataset.morph;
          pop.classList.add("visible");
        }
      });
    });
  }

  $("btnPassagePill").onclick = () => $("pickerDrawer").classList.toggle("collapsed");
  $("selTranslation").onchange = e => { state.bibleId = isNaN(e.target.value) ? e.target.value : Number(e.target.value); renderBible(); };
  $("selCompareTranslation").onchange = e => { state.compareBibleId = isNaN(e.target.value) ? e.target.value : Number(e.target.value); renderBible(); };
  $("selBook").onchange = e => { state.bookId = e.target.value; state.chapter = 1; populateChapters(); renderBible(); };
  $("selChapter").onchange = e => { state.chapter = Number(e.target.value); renderBible(); };
  $("selVerse").onchange = e => { selectVerse(e.target.value, true); };
  $("btnInsertRef").onclick = () => onInsertVerse(false);
    if ($("btnCloseVerseBar")) $("btnCloseVerseBar").onclick = () => selectVerse(null);
  $("btnInsertFull").onclick = () => onInsertVerse(true);

  populateChapters();
  renderBible();
  return { populateChapters, renderBible, selectVerse };
}
