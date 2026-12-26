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
  },

  async getChapterAudio(bibleId, bookId, chapter) {
    try {
      const listRes = await fetch(`${YOUVERSION_CONFIG.baseUrl}/audio-bibles?bible_id=${bibleId}`, {
        headers: { "X-YVP-App-Key": YOUVERSION_CONFIG.apiKey, "Accept": "application/json" }
      });
      if (!listRes.ok || listRes.status === 204) return null;
      const listJson = await listRes.json();
      const recording = (listJson.data || [])[0];
      if (!recording?.id) return null;

      const chapRes = await fetch(`${YOUVERSION_CONFIG.baseUrl}/audio-bibles/${recording.id}/books/${bookId}/chapters/${chapter}`, {
        headers: { "X-YVP-App-Key": YOUVERSION_CONFIG.apiKey, "Accept": "application/json" }
      });
      if (!chapRes.ok) return null;
      const chapJson = await chapRes.json();
      const mp3 = (chapJson.playback_sources || []).find(s => s.format === "mp3") || (chapJson.playback_sources || [])[0];
      return mp3 ? { url: mp3.url, title: recording.title, timings: chapJson.timings || null } : null;
    } catch (e) {
      console.warn("Audio Bible error:", e.message);
      return null;
    }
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
    Object.keys(versesObj).forEach(v => selVerse.add(new Option(`v.${v}`, v)));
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

  function resetAudioPlayer() {
    const audio = $("bibleAudio");
    const bar = $("audioPlayerBar");
    if (audio) { audio.pause(); audio.removeAttribute("src"); audio.load(); }
    if (bar) bar.style.display = "none";
  }

  if ($("btnAudioToggle")) {
    $("btnAudioToggle").onclick = async () => {
      const bar = $("audioPlayerBar");
      const audio = $("bibleAudio");
      if (bar.style.display === "flex") { resetAudioPlayer(); return; }
      $("btnAudioToggle").textContent = "⏳";
      const track = await BibleService.getChapterAudio(state.bibleId, state.bookId, state.chapter);
      $("btnAudioToggle").textContent = "🔊";
      if (!track) {
        alert("No audio recording available for this translation/chapter.");
        return;
      }
      audio.src = track.url;
      bar.style.display = "flex";
      audio.play().catch(() => {});
    };
  }
  if ($("btnCloseAudio")) $("btnCloseAudio").onclick = resetAudioPlayer;

  async function renderBible() {
    resetAudioPlayer();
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
      for (const [vNum, text] of Object.entries(primaryVerses)) {
        html += `<span class="verse-item" data-verse="${vNum}"><sup class="verse-num">${vNum}</sup>${text} </span>`;
      }
      container.innerHTML = html + `</div>`;
    } else {
      const secVerses = await BibleService.getChapter(state.compareBibleId, state.bookId, state.chapter);
      const secAbbr = MOCK_BIBLES[state.compareBibleId]?.abbr || "ZUL59";
      let html = `<div class="compare-grid"><div class="compare-col-header">${primaryAbbr}</div><div class="compare-col-header">${secAbbr}</div></div>`;
      for (const [vNum, text] of Object.entries(primaryVerses)) {
        html += `<div class="compare-row"><div class="verse-item" data-verse="${vNum}"><sup class="verse-num">${vNum}</sup>${text}</div><div class="verse-item" data-verse="${vNum}"><sup class="verse-num">${vNum}</sup>${secVerses[vNum] || "—"}</div></div>`;
      }
      container.innerHTML = html;
    }
    container.querySelectorAll(".verse-item").forEach(el => {
      el.addEventListener("click", () => selectVerse(el.dataset.verse, false));
    });
  }

  $("btnPassagePill").onclick = () => $("pickerDrawer").classList.toggle("collapsed");
  $("selTranslation").onchange = e => { state.bibleId = Number(e.target.value); renderBible(); };
  $("selCompareTranslation").onchange = e => { state.compareBibleId = Number(e.target.value); renderBible(); };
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
