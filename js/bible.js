import { bookmarkCurrentVerse } from "./explore.js";
import { listAvailableAudioBibles, getPreferredAudioStableId, setPreferredAudioStableId, fetchYouVersionChapterAudio, isChapterAudioCached, saveChapterAudioOffline, removeChapterAudioOffline, resolvePlaybackSrc } from "./audio.js";
import { FastCache } from "./fast-cache.js";
import { LexiconService } from "./lexicon.js";

let offlineLxxCache = null;
async function getOfflineLxxChapter(bookId, chapter) {
  try {
    if (!offlineLxxCache) {
      const r = await fetch("./data/bibles/lxx.json");
      if (r.ok) offlineLxxCache = await r.json();
    }
    const chObj = offlineLxxCache?.[bookId]?.[String(chapter)];
    if (!chObj || Object.keys(chObj).length === 0) {
      return { 1: "Swete's Septuagint (LXX) covers Old Testament books (Genesis–Malachi)." };
    }
    return chObj;
  } catch {
    return null;
  }
}


let offlineOgntCache = null;
let offlineOhbCache = null;
async function getOfflineOriginalChapter(langId, bookId, chapter) {
  const isGreek = langId === "OGNT";
  const file = isGreek ? "./data/bibles/ognt.json" : "./data/bibles/ohb.json";
  try {
    if (isGreek && !offlineOgntCache) {
      const r = await fetch(file);
      if (r.ok) offlineOgntCache = await r.json();
    } else if (!isGreek && !offlineOhbCache) {
      const r = await fetch(file);
      if (r.ok) offlineOhbCache = await r.json();
    }
    const cache = isGreek ? offlineOgntCache : offlineOhbCache;
    const chObj = cache?.[bookId]?.[String(chapter)];
    if (!chObj) {
      return { 1: isGreek ? "OGNT covers New Testament books (Matthew–Revelation)." : "OHB covers Old Testament books (Genesis–Malachi)." };
    }
    const verses = {};
    for (const [v, words] of Object.entries(chObj)) {
      verses[v] = words.map(w => w.t).join(" ");
      verses["__w_" + v] = words;
    }
    return verses;
  } catch (e) {
    return null;
  }
}


const OFFLINE_BIBLE_FILES = {
  "1": "./data/bibles/kjv.json",
  "KJV": "./data/bibles/kjv.json",
  "ASV": "./data/bibles/asv.json",
  "OGNT": "./data/bibles/ognt.json",
  "OHB": "./data/bibles/ohb.json",
  "LXX": "./data/bibles/lxx.json"
};
const offlineBundleCache = {};
const offlineBundlePromises = {};
async function loadOfflineBundleChapter(bibleId, bookId, chapter) {
  const file = OFFLINE_BIBLE_FILES[String(bibleId)] || OFFLINE_BIBLE_FILES[String(bibleId).toUpperCase()];
  if (!file) return null;
  try {
    if (!offlineBundleCache[file]) {
      if (!offlineBundlePromises[file]) {
        offlineBundlePromises[file] = fetch(file).then(r => r.ok ? r.json() : null).catch(() => null);
      }
      offlineBundleCache[file] = await offlineBundlePromises[file];
      if (!offlineBundleCache[file]) return null;
    }
    const chData = offlineBundleCache[file]?.[bookId]?.[String(chapter)];
    return (chData && Object.keys(chData).length > 0) ? chData : null;
  } catch {
    return null;
  }
}

import { LXX_BIBLE_META, getSweteLxxChapter, bindLxxWordPopovers } from "./lxx.js";
import { HEBREW_BIBLE_META, getOpenHebrewChapter, bindHebrewWordPopovers } from "./hebrew.js";
import { getCommentatorsForBook, CommentaryService } from "./commentary.js";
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


const TSV_BOOK_TO_ID = {
  Gen:"GEN",Exod:"EXO",Lev:"LEV",Num:"NUM",Deut:"DEU",Josh:"JOS",Judg:"JDG",Ruth:"RUT","1Sam":"1SA","2Sam":"2SA",
  "1Kgs":"1KI","2Kgs":"2KI","1Chr":"1CH","2Chr":"2CH",Ezra:"EZR",Neh:"NEH",Esth:"EST",Job:"JOB",Ps:"PSA",Prov:"PRO",
  Eccl:"ECC",Song:"SNG",Isa:"ISA",Jer:"JER",Lam:"LAM",Ezek:"EZK",Dan:"DAN",Hos:"HOS",Joel:"JOL",Amos:"AMO",
  Obad:"OBA",Jonah:"JON",Mic:"MIC",Nah:"NAM",Hab:"HAB",Zeph:"ZEP",Hag:"HAG",Zech:"ZEC",Mal:"MAL",
  Matt:"MAT",Mark:"MRK",Luke:"LUK",John:"JHN",Acts:"ACT",Rom:"ROM","1Cor":"1CO","2Cor":"2CO",Gal:"GAL",Eph:"EPH",
  Phil:"PHP",Col:"COL","1Thess":"1TH","2Thess":"2TH","1Tim":"1TI","2Tim":"2TI",Titus:"TIT",Phlm:"PHM",Heb:"HEB",
  Jas:"JAS","1Pet":"1PE","2Pet":"2PE","1John":"1JN","2John":"2JN","3John":"3JN",Jude:"JUD",Rev:"REV"
};
const ID_TO_TSV_BOOK = Object.fromEntries(Object.entries(TSV_BOOK_TO_ID).map(([k, v]) => [v, k]));

let xrefsCache = null;
async function getCrossReferences(bookId, chapter, verse) {
  if (!xrefsCache) {
    const res = await fetch("./data/xrefs.json");
    if (res.ok) xrefsCache = await res.json();
  }
  return xrefsCache?.[bookId]?.[`${chapter}:${verse}`] || [];
}


let czb24Cache = null;
async function getCzb24Chapter(bookId, chapter) {
  if (!czb24Cache) {
    const res = await fetch("./data/czb24.json?v=66complete");
    if (!res.ok) return { 1: "Could not load data/czb24.json." };
    czb24Cache = await res.json();
  }
  const altIds = {
    JAM:"JAS", JAS:"JAM",
    "1JO":"1JN", "1JN":"1JO", "1John":"1JN",
    "2JO":"2JN", "2JN":"2JO", "2John":"2JN",
    "3JO":"3JN", "3JN":"3JO", "3John":"3JN",
    JDE:"JUD", JUD:"JDE", Jude:"JUD"
  };
  const metaName = BOOK_METADATA[bookId]?.name;
  const bkData =
    czb24Cache[bookId] ||
    czb24Cache[altIds[bookId]] ||
    (metaName && czb24Cache[metaName]) ||
    (metaName && czb24Cache[metaName.replace(/\s+/g, "")]);
  if (bkData && bkData[String(chapter)]) return bkData[String(chapter)];
  const zuFallback = await BibleService.getChapter(1174, bookId, chapter);
  if (zuFallback && Object.keys(zuFallback).length > 0 && !String(zuFallback[1] || "").startsWith("Could not load")) {
    return zuFallback;
  }
  return { 1: `${metaName || bookId} ${chapter} is not yet included in czb24.json.` };
}

Object.keys(localStorage).filter(k => k.startsWith(CACHE_PREFIX + "CZB24.")).forEach(k => localStorage.removeItem(k));

let greekLexCache = null;
const normGreekKey = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ς/g, "σ").replace(/[^α-ω]/gi, "").toLowerCase();
async function lookupGreekDef(lemma) {
  if (!greekLexCache) {
    try {
      const r = await fetch("./data/greek-lexicon.json");
      if (r.ok) greekLexCache = await r.json();
    } catch (e) {}
  }
  if (!greekLexCache) return "";
  const entry = greekLexCache[normGreekKey(lemma)];
  return entry ? entry.d : "";
}

export const BibleService = {
  async loadAvailableBibles() { return; },
  async getChapter(bibleId, bookId, chapter) {
    if (String(bibleId) === "LXX") {
      const lxxCh = await getOfflineLxxChapter(bookId, chapter);
      if (lxxCh) return lxxCh;
    }
    if (String(bibleId) === "OGNT" || String(bibleId) === "OHB") {
      const origCh = await getOfflineOriginalChapter(String(bibleId), bookId, chapter);
      if (origCh) return origCh;
    }
    const bundled = await loadOfflineBundleChapter(bibleId, bookId, chapter);
    if (bundled) return bundled;
    if (String(bibleId) === "OGNT") return getOpenGntChapter(bookId, chapter);
    if (String(bibleId) === "OHB") return getOpenHebrewChapter(bookId, chapter);
    if (String(bibleId) === "LXX") return (async () => {
    const raw = await getSweteLxxChapter(bookId, chapter);
    if (!raw || typeof raw !== "object") return raw;
    const wrapped = {};
    for (const [v, val] of Object.entries(raw)) {
      wrapped[v] = String(val).includes("greek-word") ? val : wrapGreekTokens(val);
    }
    return wrapped;
  })();
    
    if (String(bibleId) === "CZB24") return getCzb24Chapter(bookId, chapter);
    const key = `${bibleId}.${bookId}.${chapter}`;
    const fastCached = await FastCache.get(CACHE_PREFIX + key);
    if (fastCached) return fastCached;
    const cached = localStorage.getItem(CACHE_PREFIX + key);
    if (cached) { const parsed = JSON.parse(cached); FastCache.set(CACHE_PREFIX + key, parsed); return parsed; }

    try {
      const actualId = MOCK_BIBLES[bibleId]?.id || bibleId;
      const res = await fetch(`${YOUVERSION_CONFIG.baseUrl}/bibles/${actualId}/passages/${bookId}.${chapter}?format=html`, {
        headers: { "X-YVP-App-Key": YOUVERSION_CONFIG.apiKey, "Accept": "application/json" }
      });
      if (res.ok) {
        const data = await res.json();
        const parsed = parseHtmlToVerses(data.content || data.data?.content || "");
        if (Object.keys(parsed).length > 0) {
          FastCache.set(CACHE_PREFIX + key, parsed);
          return parsed;
        }
      }
    } catch (e) { console.warn("YouVersion fetch fallback:", e.message); }

    // Fallback for English books if YouVersion CORS blocks localhost
    const bibleInfo = MOCK_BIBLES[bibleId];
    if (bibleInfo && bibleInfo.lang === "en") {
      try {
        const bookName = encodeURIComponent(BOOK_METADATA[bookId].name);
        const fbRes = await fetch(`https://` + `bible-api.com` + `/${bookName}+${chapter}?translation=web`);
        if (fbRes.ok) {
          const fbData = await fbRes.json();
          const verses = {};
          (fbData.verses || []).forEach(v => { verses[v.verse] = v.text.replace(/\s+/g, " ").trim(); });
          if (Object.keys(verses).length > 0) {
            FastCache.set(CACHE_PREFIX + key, verses);
            return verses;
          }
        }
      } catch (e) { console.warn("Fallback API failed:", e.message); }
    }

    return MOCK_PASSAGES[key] || { 1: !YOUVERSION_CONFIG.apiKey ? "Tap to enter YouVersion API key to load " + (bibleInfo?.abbr || bibleId) + "." : "Could not load " + (bibleInfo?.abbr || bibleId) + " (check YouVersion API key or translation availability)." };
  }
};


function wrapGreekTokens(textOrTokens) {
  if (Array.isArray(textOrTokens)) {
    return textOrTokens.map(tok => {
      if (typeof tok === "string") {
        return `<span class="greek-word" data-lemma="${tok}" data-morph="">${tok}</span>`;
      }
      const w = tok.w || tok.word || tok.text || "";
      const l = tok.l || tok.lemma || tok.s || tok.strong || w;
      const m = tok.m || tok.morph || "";
      return `<span class="greek-word" data-lemma="${l}" data-morph="${m}">${w}</span>`;
    }).join(" ");
  }
  return String(textOrTokens || "").replace(/([\u0370-\u03FF\u1F00-\u1FFF]+)/g, (m) =>
    `<span class="greek-word" data-lemma="${m}" data-morph="">${m}</span>`
  );
}

export function initBiblePane(state, onInsertVerse) {
  const $ = (id) => document.getElementById(id);
  document.querySelectorAll("body > #verseActionBar").forEach(el => el.remove());
  bindHebrewWordPopovers($("bibleContent"), (v, s) => selectVerse(v, s));

  function rebuildTranslationSelects() {
    delete MOCK_BIBLES[1174];
    MOCK_BIBLES["OHB"] = HEBREW_BIBLE_META;
    MOCK_BIBLES["LXX"] = LXX_BIBLE_META;
    const cur1 = state.bibleId, cur2 = state.compareBibleId;
    $("selTranslation").innerHTML = "";
    $("selCompareTranslation").innerHTML = "";
    Object.values(MOCK_BIBLES).forEach(b => {
      $("selTranslation").add(new Option(`${b.abbr} — ${b.name}`, b.id));
      $("selCompareTranslation").add(new Option(b.abbr, b.id));
    });
    $("selTranslation").value = MOCK_BIBLES[cur1] ? cur1 : "ASV";
    $("selCompareTranslation").value = MOCK_BIBLES[cur2] ? cur2 : "KJV";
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
    const primaryAbbr = MOCK_BIBLES[state.bibleId]?.abbr || "ASV";
    const secAbbr = MOCK_BIBLES[state.compareBibleId]?.abbr || "KJV";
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
      const barEl = $("verseActionBar");
      if (barEl && barEl.parentElement !== document.body) document.body.appendChild(barEl);
      $("selectedVerseLabel").textContent = `${BOOK_METADATA[state.bookId].name} ${state.chapter}:${state.selectedVerse}`;
      const bmBtn = $("btnBookmarkVerse");
      if (bmBtn) {
        const refNow = `${BOOK_METADATA[state.bookId].name} ${state.chapter}:${state.selectedVerse}`;
        const savedList = JSON.parse(localStorage.getItem("preachers_bible_quotes_v1") || "[]");
        bmBtn.classList.toggle("bookmarked", savedList.some(q => q.ref === refNow));
      }
      barEl.classList.add("visible");
      if (scroll) {
        const target = document.querySelector(`.verse-item[data-verse="${state.selectedVerse}"]`);
        if (target) target.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    } else {
      const b = document.getElementById("verseActionBar");
      if (b) b.classList.remove("visible");
    }
  }

  function saveLastPassage() {
    try {
      localStorage.setItem("preacher_last_passage", JSON.stringify({
        bookId: state.bookId,
        chapter: state.chapter,
        verse: state.selectedVerse || null, commentaryId: state.commentaryId || "mhm" }));
    } catch (e) {}
  }

  async function renderBible() {
    saveLastPassage();
    updatePillLabel();
    if ($("selCompareTranslation")) {
      $("selCompareTranslation").style.display = state.compareMode ? "inline-block" : "none";
    }
    const container = $("bibleContent");
    container.innerHTML = `<div style="padding:20px;color:var(--text-muted);font-family:var(--font-sans);">Loading ${BOOK_METADATA[state.bookId].name} ${state.chapter}...</div>`;
    state.selectedVerse = null;
    $("verseActionBar").classList.remove("visible");

    const primaryVerses = await BibleService.getChapter(state.bibleId, state.bookId, state.chapter);
  if (String(state.bibleId) === "LXX") {
    for (const [v, val] of Object.entries(primaryVerses)) {
      if (!String(val).includes("greek-word")) primaryVerses[v] = wrapGreekTokens(val);
    }
  }
    populateVerses(primaryVerses);
    const bookName = BOOK_METADATA[state.bookId].name;
    const primaryAbbr = MOCK_BIBLES[state.bibleId]?.abbr || "ASV";

    if (!state.compareMode) {
      let html = `<div class="chapter-heading">${bookName} ${state.chapter} <span style="font-size:0.8rem;opacity:0.75;">(${primaryAbbr})</span></div><div>`;
      const formatVerse = (vNum, text, vObj) => {
        const words = vObj["__w_" + vNum];
        if (!words) return text;
        return words.map(w => `<span class="greek-word" data-lemma="${w.l}" data-morph="${w.m}" style="cursor:pointer;border-bottom:1px dotted rgba(185,163,139,0.5);">${w.t}</span>`).join(" ");
      };
      for (const [vNum, text] of Object.entries(primaryVerses)) {
        if (vNum.startsWith("__w_")) continue;
        html += `<span class="verse-item${String(state.bibleId) === "OHB" ? " hebrew-verse" : ""}" data-verse="${vNum}"><sup class="verse-num">${vNum}</sup>${formatVerse(vNum, text, primaryVerses)} </span>`;
      }
      container.innerHTML = html + `</div>`;
    } else {
      const secVerses = await BibleService.getChapter(state.compareBibleId, state.bookId, state.chapter);
    if (String(state.compareBibleId) === "LXX") {
      for (const [v, val] of Object.entries(secVerses)) {
        if (!String(val).includes("greek-word")) secVerses[v] = wrapGreekTokens(val);
      }
    }
      const secAbbr = MOCK_BIBLES[state.compareBibleId]?.abbr || "KJV";
      let html = `<div class="compare-grid"><div class="compare-col-header">${primaryAbbr}</div><div class="compare-col-header">${secAbbr}</div></div>`;
      const formatVerseCmp = (vNum, text, vObj) => {
        const words = vObj["__w_" + vNum];
        if (!words) return text;
        return words.map(w => `<span class="greek-word" data-lemma="${w.l}" data-morph="${w.m}" style="cursor:pointer;border-bottom:1px dotted rgba(185,163,139,0.5);">${w.t}</span>`).join(" ");
      };
      for (const [vNum, text] of Object.entries(primaryVerses)) {
        if (vNum.startsWith("__w_")) continue;
        html += `<div class="compare-row"><div class="verse-item${String(state.bibleId) === "OHB" ? " hebrew-verse" : ""}" data-verse="${vNum}"><sup class="verse-num">${vNum}</sup>${formatVerseCmp(vNum, text, primaryVerses)}</div><div class="verse-item${String(state.compareBibleId) === "OHB" ? " hebrew-verse" : ""}" data-verse="${vNum}"><sup class="verse-num">${vNum}</sup>${secVerses[vNum] ? formatVerseCmp(vNum, secVerses[vNum], secVerses) : "—"}</div></div>`;
      }
      container.innerHTML = html;
    }
    container.querySelectorAll(".verse-item").forEach(el => {
      el.addEventListener("click", () => selectVerse(el.dataset.verse, false));
    });
  syncChapterAudio(false);
    container.querySelectorAll(".greek-word").forEach(gw => {
      gw.addEventListener("click", async (e) => {
        e.stopPropagation();
        const pop = $("versePopover");
        if (pop && $("popoverRef") && $("popoverText")) {
          $("popoverRef").textContent = `${gw.textContent}  •  Lemma: ${gw.dataset.lemma}`;
          $("popoverText").innerHTML = `<div style="font-size:0.8rem;color:var(--accent-gold);margin-bottom:4px;">${gw.dataset.morph}</div><div id="lexDefBody">Loading definition...</div>`;
          pop.classList.add("visible");
          const def = (await LexiconService.lookup(gw.dataset.lemma))?.d;
          const defEl = document.getElementById("lexDefBody");
          if (defEl) defEl.textContent = def || "Lexicon entry loading or root form not indexed.";
        }
      });
    });
  }

  $("btnPassagePill").onclick = () => $("pickerDrawer").classList.toggle("collapsed");
  $("selTranslation").onchange = e => { state.bibleId = isNaN(e.target.value) ? e.target.value : Number(e.target.value); renderBible(); };
  $("selCompareTranslation").onchange = e => { state.compareBibleId = isNaN(e.target.value) ? e.target.value : Number(e.target.value); renderBible(); };
  
  let commDrawerOpen = false;

  function syncBookCommentators() {
    const available = getCommentatorsForBook(state.bookId);
    const bookName = BOOK_METADATA[state.bookId].name;
    if ($("commPillText")) $("commPillText").textContent = `${bookName} Notes (${available.length})`;
    const sel = $("selCommentary");
    if (!sel) return;
    sel.innerHTML = "";
    available.forEach(c => sel.add(new Option(`${c.name} — ${c.work}`, c.id)));
    if (!available.some(c => c.id === state.commentaryId)) {
      state.commentaryId = available[0]?.id || "mhm";
    }
    sel.value = state.commentaryId;
  }

  async function renderCommentaryDrawer(targetVerse = null) {
    const available = getCommentatorsForBook(state.bookId);
    const comm = available.find(c => c.id === state.commentaryId) || available[0];
    if (!comm) return;
    const bookName = BOOK_METADATA[state.bookId].name;
    if ($("commAuthorSubtitle")) {
      $("commAuthorSubtitle").textContent = `${comm.name} • ${comm.work} • ${bookName} ${state.chapter}${targetVerse ? ":" + targetVerse : ""}`;
    }
    const bodyEl = $("commBody");
    if (!bodyEl) return;
    const data = await CommentaryService.getChapter(comm.id, state.bookId, state.chapter);
    if (!data) {
      bodyEl.innerHTML = `<div style="font-size:0.85rem;color:var(--text-muted);">Commentary notes for ${bookName} ${state.chapter} are not available yet.</div>`;
      return;
    }
    let html = "";
    if (targetVerse && data[String(targetVerse)]) {
      html += `<div style="padding:8px;border-left:3px solid var(--accent-gold);background:rgba(185,163,139,0.08);margin-bottom:10px;"><strong>Verse ${targetVerse}:</strong><br/>${data[String(targetVerse)]}</div>`;
    }
    Object.keys(data).forEach(k => {
      if (targetVerse && k === String(targetVerse)) return;
      const label = k === "intro" ? "Chapter Overview" : k === "chapter" ? `${bookName} ${state.chapter}` : `Verse ${k}`;
      html += `<div style="margin-bottom:10px;"><strong style="color:var(--accent-gold);">${label}:</strong> ${data[k]}</div>`;
    });
    html += `<button id="btnInsertCommToSermon" class="primary" style="margin-top:6px;font-size:0.8rem;padding:5px 10px;">+ Insert Quote into Sermon</button>`;
    bodyEl.innerHTML = html;

    const btnInsert = document.getElementById("btnInsertCommToSermon");
    if (btnInsert) {
      btnInsert.onclick = () => {
        const rawText = (targetVerse && data[String(targetVerse)]) || data["intro"] || data["chapter"] || Object.values(data)[0] || "";
        const excerpt = rawText.slice(0, 550) + (rawText.length > 550 ? "..." : "");
        const editor = $("sermonEditor");
        if (!editor) return;
        editor.focus();
        const ref = `${comm.name} on ${bookName} ${state.chapter}${targetVerse ? ":" + targetVerse : ""}`;
        document.execCommand("insertHTML", false, `<blockquote><strong>${ref}:</strong> “${excerpt}”</blockquote><p><br></p>`);
      };
    }
  }

  function setCommDrawer(open, targetVerse = null) {
    commDrawerOpen = open;
    if ($("commentaryDrawer")) $("commentaryDrawer").style.display = open ? "block" : "none";
    if (open) renderCommentaryDrawer(targetVerse);
  }

  syncBookCommentators();
  if ($("btnToggleCommPane")) $("btnToggleCommPane").onclick = () => setCommDrawer(!commDrawerOpen, state.selectedVerse);
  if ($("btnCloseCommDrawer")) $("btnCloseCommDrawer").onclick = () => setCommDrawer(false);
  if ($("selCommentary")) $("selCommentary").onchange = e => { state.commentaryId = e.target.value; saveLastPassage(); renderCommentaryDrawer(state.selectedVerse); };
  if ($("btnVerseComm")) $("btnVerseComm").onclick = () => setCommDrawer(true, state.selectedVerse);

  
  function stepChapter(delta) {
    const idx = BIBLE_BOOKS.findIndex(b => b.id === state.bookId);
    const total = BOOK_METADATA[state.bookId]?.chapters || 1;
    let nextCh = state.chapter + delta;
    if (nextCh < 1) {
      const prevIdx = (idx - 1 + BIBLE_BOOKS.length) % BIBLE_BOOKS.length;
      state.bookId = BIBLE_BOOKS[prevIdx].id;
      state.chapter = BOOK_METADATA[state.bookId]?.chapters || 1;
    } else if (nextCh > total) {
      const nextIdx = (idx + 1) % BIBLE_BOOKS.length;
      state.bookId = BIBLE_BOOKS[nextIdx].id;
      state.chapter = 1;
    } else {
      state.chapter = nextCh;
    }
    if ($("selBook")) $("selBook").value = state.bookId;
    populateChapters();
    syncBookCommentators();
    renderBible();
    if (commDrawerOpen) renderCommentaryDrawer(null);
  }
  if ($("btnPrevChapter")) $("btnPrevChapter").onclick = () => stepChapter(-1);
  if ($("btnNextChapter")) $("btnNextChapter").onclick = () => stepChapter(1);

  let touchStartX = 0, touchStartY = 0;
  const scrollEl = $("bibleContent");
  if (scrollEl) {
    scrollEl.addEventListener("touchstart", e => { touchStartX = e.changedTouches[0].clientX; touchStartY = e.changedTouches[0].clientY; }, { passive: true });
    scrollEl.addEventListener("touchend", e => {
      const dx = e.changedTouches[0].clientX - touchStartX, dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) > 75 && Math.abs(dx) > Math.abs(dy) * 1.8) stepChapter(dx < 0 ? 1 : -1);
    }, { passive: true });
  }


  $("selBook").onchange = e => { state.bookId = e.target.value; state.chapter = 1; populateChapters(); syncBookCommentators(); renderBible(); if (commDrawerOpen) renderCommentaryDrawer(null); };
  $("selChapter").onchange = e => { state.chapter = Number(e.target.value); renderBible(); if (commDrawerOpen) renderCommentaryDrawer(null); };
  $("selVerse").onchange = e => { selectVerse(e.target.value, true); };

  if ($("btnCrossRefs")) $("btnCrossRefs").onclick = async () => {
    if (!state.selectedVerse) return;
    const pop = $("versePopover");
    const refTitle = `${BOOK_METADATA[state.bookId].name} ${state.chapter}:${state.selectedVerse} • Cross-Refs`;
    $("popoverRef").textContent = refTitle;
    $("popoverText").style.maxHeight = "220px";
    $("popoverText").style.overflowY = "auto";
    $("popoverText").innerHTML = "Loading cross-references...";
    pop.classList.add("visible");
    try {
      const refs = await getCrossReferences(state.bookId, state.chapter, state.selectedVerse);
      if (!refs.length) {
        $("popoverText").textContent = "No cross-references found for this verse.";
        return;
      }
      const items = await Promise.all(refs.slice(0, 6).map(async r => {
        const m = r.match(/^(.+?)\s+(\d+):(\d+)/);
        if (!m) return `<div style="margin-top:6px;"><strong>${r}</strong></div>`;
        const bKey = m[1].replace(/\s+/g, "");
        const targetId = TSV_BOOK_TO_ID[bKey] || TSV_BOOK_TO_ID[m[1]];
        const targetBook = targetId ? BIBLE_BOOKS.find(b => b.id === targetId) : BIBLE_BOOKS.find(b => b.name.toLowerCase() === m[1].toLowerCase() || b.aliases.includes(m[1].toLowerCase()));
        if (!targetBook) return `<div style="margin-top:6px;"><strong>${r}</strong></div>`;
        const chVerses = await BibleService.getChapter(state.bibleId === "OGNT" ? 111 : state.bibleId, targetBook.id, Number(m[2]));
        const preview = chVerses[m[3]] || "";
        return `<div class="xref-jump" data-book="${targetBook.id}" data-ch="${m[2]}" data-vs="${m[3]}" style="margin-top:8px;padding-top:6px;border-top:1px solid rgba(185,163,139,0.25);cursor:pointer;"><strong style="color:var(--accent-gold);">${r} →</strong><div style="font-size:0.82rem;opacity:0.92;margin-top:2px;">${preview}</div></div>`;
      }));
      $("popoverText").innerHTML = items.join("");
      $("popoverText").querySelectorAll(".xref-jump").forEach(el => {
        el.onclick = async () => {
          pop.classList.remove("visible");
          state.bookId = el.dataset.book;
          state.chapter = Number(el.dataset.ch);
          $("selBook").value = state.bookId;
          populateChapters();
          await renderBible();
          selectVerse(el.dataset.vs, true);
        };
      });
    } catch (e) {
      $("popoverText").textContent = "Connect to the internet once to load cross-references.";
    }
  };

  if ($("btnBookmarkVerse")) {
    $("btnBookmarkVerse").onclick = async () => {
      if (!state.selectedVerse) return;
      const verses = await BibleService.getChapter(state.bibleId, state.bookId, state.chapter);
      const txt = verses[state.selectedVerse] || "";
      bookmarkCurrentVerse(state, txt);
      $("btnBookmarkVerse").classList.add("bookmarked");
    };
  }
  $("btnInsertRef").onclick = () => onInsertVerse(false);
    if ($("btnCloseVerseBar")) $("btnCloseVerseBar").onclick = () => selectVerse(null);
  initDraggableVerseBar();
  $("btnInsertFull").onclick = () => onInsertVerse(true);

  populateChapters();
  renderBible().then(() => {
    if (state.selectedVerse) selectVerse(state.selectedVerse, true);
  });
  function makeDockDraggable(dock, handle) {
    let dragging = false, startX = 0, startY = 0, origLeft = 0, origTop = 0;
    handle.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button, select, option, audio")) return;
      dragging = true;
      const rect = dock.getBoundingClientRect();
      dock.style.left = rect.left + "px";
      dock.style.top = rect.top + "px";
      dock.style.right = "auto";
      dock.style.bottom = "auto";
      dock.style.margin = "0";
      startX = e.clientX;
      startY = e.clientY;
      origLeft = rect.left;
      origTop = rect.top;
      handle.setPointerCapture(e.pointerId);
    });
    handle.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const maxX = Math.max(8, window.innerWidth - dock.offsetWidth - 8);
      const maxY = Math.max(8, window.innerHeight - dock.offsetHeight - 8);
      const nextX = Math.min(maxX, Math.max(8, origLeft + (e.clientX - startX)));
      const nextY = Math.min(maxY, Math.max(8, origTop + (e.clientY - startY)));
      dock.style.left = nextX + "px";
      dock.style.top = nextY + "px";
    });
    const stopDrag = () => { dragging = false; };
    handle.addEventListener("pointerup", stopDrag);
    handle.addEventListener("pointercancel", stopDrag);
  }

  function ensureFloatingAudioDock() {
    let dock = $("floatingAudioDock");
    if (dock) return dock;
    dock = document.createElement("div");
    dock.id = "floatingAudioDock";
    dock.style.display = "none";
    dock.innerHTML = `
      <div class="audio-drag-header" id="audioDragHandle" title="Drag to move player">
        <div style="display:flex; gap:5px; align-items:center; min-width:0; flex:1; overflow:hidden;">
          <span class="audio-grip">⠿</span>
          <span id="audioChapterLabel">John 3</span>
          <select id="selAudioVersion" title="Choose Audio Version"></select>
        </div>
        <div style="display:flex; gap:4px; align-items:center; flex-shrink:0;">
          <button type="button" id="btnSaveAudioOffline" class="audio-btn">📥 Save</button>
          <button type="button" id="btnMinimizeAudioDock" class="audio-btn" title="Minimize / Expand">▾</button>
          <button type="button" id="btnCloseAudioDrawer" class="audio-btn" title="Stop & Close">✕</button>
        </div>
      </div>
      <audio id="bsbAudioPlayer" controls preload="none"></audio>
    `;
    document.body.appendChild(dock);
    makeDockDraggable(dock, dock.querySelector("#audioDragHandle"));
    return dock;
  }

  let activeObjectUrl = null;
  let currentAudioMeta = null;

  async function populateAudioVersionSelect() {
    const sel = $("selAudioVersion");
    if (!sel) return;
    const list = await listAvailableAudioBibles(state.bibleId);
    const saved = getPreferredAudioStableId();
    sel.innerHTML = "";
    if (!list.length) {
      sel.add(new Option("Default Audio", ""));
      return;
    }
    list.forEach(item => {
      let cleanTitle = item.title.replace(/Berean Standard Audio Bible\s*-?\s*\(Non-drama\)/i, "Berean (No Drama)").replace(/New Testament Audio Bible/i, "NT Audio");
      const label = item.dramatized && !/drama/i.test(cleanTitle) ? `${cleanTitle} (Drama)` : cleanTitle;
      sel.add(new Option(label, item.stableId));
    });
    if (saved && list.some(x => x.stableId === saved)) {
      sel.value = saved;
    }
  }

  async function syncChapterAudio(autoPlay = false) {
    const dock = ensureFloatingAudioDock();
    const player = $("bsbAudioPlayer");
    const label = $("audioChapterLabel");
    const saveBtn = $("btnSaveAudioOffline");
    const pillTxt = $("audioPillText");
    const sel = $("selAudioVersion");
    if (!player) return;

    const dockVisible = dock.style.display !== "none";
    const bookName = BOOK_METADATA[state.bookId]?.name || state.bookId;
    if (label) label.textContent = `🎧 ${bookName} ${state.chapter}`;

    if (!dockVisible && !autoPlay) return;

    await populateAudioVersionSelect();
    const chosenStableId = sel?.value || getPreferredAudioStableId();

    try {
      const meta = await fetchYouVersionChapterAudio(state.bibleId, state.bookId, state.chapter, chosenStableId);
      currentAudioMeta = meta;
      const cached = await isChapterAudioCached(meta.stableKey);

      if (pillTxt) pillTxt.textContent = cached ? "Listen ✓" : "Listen";
      if (saveBtn) {
        saveBtn.textContent = cached ? "✓ Saved" : "📥 Save";
        saveBtn.classList.toggle("saved", cached);
        saveBtn.dataset.cached = cached ? "1" : "0";
      }

      if (activeObjectUrl) { URL.revokeObjectURL(activeObjectUrl); activeObjectUrl = null; }
      const { src, offline } = await resolvePlaybackSrc(meta.stableKey, meta.mp3Url);
      if (offline) activeObjectUrl = src;

      if (player.dataset.stableKey !== meta.stableKey || !player.src) {
        player.src = src;
        player.dataset.stableKey = meta.stableKey;
      }
      if (autoPlay) player.play().catch(() => {});
    } catch (e) {
      if (label) label.textContent = `⚠ Audio unavailable: ${bookName} ${state.chapter}`;
    }
  }

  ensureFloatingAudioDock();

  if ($("selAudioVersion")) {
    $("selAudioVersion").onchange = async (e) => {
      setPreferredAudioStableId(e.target.value);
      const wasPlaying = $("bsbAudioPlayer") && !$("bsbAudioPlayer").paused;
      await syncChapterAudio(wasPlaying);
    };
  }

  if ($("btnMinimizeAudioDock")) {
    $("btnMinimizeAudioDock").onclick = () => {
      const player = $("bsbAudioPlayer");
      const btn = $("btnMinimizeAudioDock");
      if (!player) return;
      const hidden = player.style.display === "none";
      player.style.display = hidden ? "block" : "none";
      btn.textContent = hidden ? "▾" : "▴";
    };
  }

  if ($("btnToggleAudioPane")) {
    $("btnToggleAudioPane").onclick = async () => {
      const dock = ensureFloatingAudioDock();
      const willOpen = dock.style.display === "none";
      dock.style.display = willOpen ? "block" : "none";
      if (willOpen) await syncChapterAudio(true);
    };
  }

  if ($("btnCloseAudioDrawer")) {
    $("btnCloseAudioDrawer").onclick = () => {
      const dock = $("floatingAudioDock");
      if (dock) dock.style.display = "none";
      if ($("bsbAudioPlayer")) $("bsbAudioPlayer").pause();
    };
  }

  if ($("btnSaveAudioOffline")) {
    $("btnSaveAudioOffline").onclick = async () => {
      const btn = $("btnSaveAudioOffline");
      const sel = $("selAudioVersion");
      const chosenStableId = sel?.value || getPreferredAudioStableId();
      btn.disabled = true;
      btn.textContent = "⏳ Saving...";
      try {
        const meta = currentAudioMeta || await fetchYouVersionChapterAudio(state.bibleId, state.bookId, state.chapter, chosenStableId);
        if (btn.dataset.cached === "1") {
          await removeChapterAudioOffline(meta.stableKey);
        } else {
          await saveChapterAudioOffline(meta.stableKey, meta.mp3Url);
        }
        await syncChapterAudio(false);
      } catch (e) {
        btn.textContent = "⚠ Failed";
        setTimeout(() => syncChapterAudio(false), 2000);
      } finally {
        btn.disabled = false;
      }
    };
  }

  return { populateChapters, renderBible, selectVerse };
}


function initDraggableVerseBar() {
  const bar = document.getElementById("verseActionBar");
  const handle = document.getElementById("verseBarDragHandle") || bar;
  const closeBtn = document.getElementById("btnCloseVerseBar");
  if (!bar || !handle || bar.dataset.dragInit === "1") return;
  bar.dataset.dragInit = "1";

  const dismissBar = (e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    bar.classList.remove("visible");
    document.querySelectorAll(".verse-item.selected").forEach(el => el.classList.remove("selected"));
    const selV = document.getElementById("selVerse");
    if (selV) selV.value = "";
  };

  if (closeBtn) {
    closeBtn.style.pointerEvents = "auto";
    closeBtn.style.touchAction = "manipulation";
    closeBtn.addEventListener("pointerdown", (e) => e.stopPropagation());
    closeBtn.addEventListener("click", dismissBar);
  }

  let dragging = false, startX = 0, startY = 0, origLeft = 0, origTop = 0;
  handle.addEventListener("pointerdown", e => {
    if (e.target.closest("button, #btnCloseVerseBar")) return;
    e.preventDefault();
    e.stopPropagation();
    dragging = true;
    const rect = bar.getBoundingClientRect();
    bar.style.position = "fixed";
    bar.style.left = rect.left + "px";
    bar.style.top = rect.top + "px";
    bar.style.bottom = "auto";
    bar.style.right = "auto";
    bar.style.transform = "none";
    startX = e.clientX;
    startY = e.clientY;
    origLeft = rect.left;
    origTop = rect.top;
    try { handle.setPointerCapture(e.pointerId); } catch (_) {}
  });
  handle.addEventListener("pointermove", e => {
    if (!dragging) return;
    e.preventDefault();
    const maxX = Math.max(8, window.innerWidth - bar.offsetWidth - 8);
    const maxY = Math.max(8, window.innerHeight - bar.offsetHeight - 8);
    const nx = Math.min(maxX, Math.max(8, origLeft + (e.clientX - startX)));
    const ny = Math.min(maxY, Math.max(8, origTop + (e.clientY - startY)));
    bar.style.left = nx + "px";
    bar.style.top = ny + "px";
  });
  const stopDrag = e => {
    if (!dragging) return;
    dragging = false;
    try { handle.releasePointerCapture(e.pointerId); } catch (_) {}
  };
  handle.addEventListener("pointerup", stopDrag);
  handle.addEventListener("pointercancel", stopDrag);
}
