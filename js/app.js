import { renderYearPlanPage, initSixPmReadingReminder } from "./yearplan.js";
import { bookmarkCurrentVerse, toggleAudioBibleBar, renderExplorePage } from "./explore.js";
import { initVerseHighlighter } from "./highlights.js";
import { initBibleAiDrawer } from "./ai-study.js";
import { getCommentatorsForBook, CommentaryService } from "./commentary.js";
import { MOCK_BIBLES, BIBLE_BOOKS, BOOK_METADATA } from "./config.js";
import { BibleService, initBiblePane } from "./bible.js";
import { loadSermons, createNewSermon, initEditorPane, exportSermon, parseScriptureReferences, autoFillSermonDetails } from "./editor.js";

const state = {
  bibleId: "ASV", compareBibleId: "KJV", compareMode: false,
  ...(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("preacher_last_passage") || "null");
      if (saved && saved.bookId && saved.chapter) {
        return { bookId: saved.bookId, chapter: Number(saved.chapter), selectedVerse: saved.verse || null, commentaryId: saved.commentaryId || "mhm" };
      }
    } catch (e) {}
    return { bookId: "JHN", chapter: 3, selectedVerse: null };
  })(),
  preachingMode: false, wakeLock: null, sermons: [], activeSermonId: null,
  currentPage: "study", bibleControls: null
};
const $ = (id) => document.getElementById(id);

function syncNavState() {
  $("btnNavStudy").classList.toggle("active", state.currentPage === "study" && !state.compareMode);
  $("btnNavCompare").classList.toggle("active", state.currentPage === "study" && state.compareMode);
  if ($("btnNavExplore")) $("btnNavExplore").classList.toggle("active", ["sermons","theology","quotes","yearplan"].includes(state.currentPage));
  if ($("btnNavCommentary")) $("btnNavCommentary").classList.toggle("active", state.currentPage === "commentary");
}

const pageHtmlCache = {};
async function fetchPageHtml(page) {
  if (pageHtmlCache[page]) return pageHtmlCache[page];
  let html = null;
  try {
    const res = await fetch(`./pages/${page}.html?v=1.6.0`);
    if (!res.ok) throw new Error("HTTP " + res.status);
    html = await res.text();
  } catch (err) {
    console.warn("Page fetch failed, retrying without cache:", page, err);
    const res = await fetch(`./pages/${page}.html`, { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    html = await res.text();
  }
  pageHtmlCache[page] = html;
  return html;
}

async function navigate(page) {
  const expStack = document.getElementById("exploreStack");
  if (expStack) expStack.hidden = true;
  try {
  if (document.body.classList.contains("preaching-mode") && page !== "study") {
    state.preachingMode = false;
    document.body.classList.remove("preaching-mode");
    if ($("btnPreachMode")) $("btnPreachMode").textContent = "📖 Preach";
  }
  if (state.activeEditorControls && typeof state.activeEditorControls.saveCurrentSermon === "function") {
    state.activeEditorControls.saveCurrentSermon();
  }
  state.currentPage = page;
  if (window.location.hash !== "#" + page) window.location.hash = page;
  syncNavState();

  if ($("versePopover")) $("versePopover").classList.remove("visible");
  if (page !== "study" && $("verseActionBar")) $("verseActionBar").classList.remove("visible");
  const html = await fetchPageHtml(page);
  const container = $("pageContainer");
  if (!container) return;
  container.innerHTML = html;
  if (page !== "study" && document.getElementById("sermonEditor")) {
    state.activeEditorControls = initEditorPane(state, state.bibleControls, () => navigate("sermons"));
    if ($("biblePane")) $("biblePane").style.height = page === "commentary" ? "58%" : "52%";
    let dragSplit = false;
    if ($("splitResizer")) $("splitResizer").addEventListener("pointerdown", () => dragSplit = true);
    window.addEventListener("pointermove", e => {
      if (!dragSplit || !$("workspace") || !$("biblePane")) return;
      const r = $("workspace").getBoundingClientRect();
      const pct = ((e.clientY - r.top) / r.height) * 100;
      if (pct > 18 && pct < 85) $("biblePane").style.height = `${pct}%`;
    });
    window.addEventListener("pointerup", () => dragSplit = false);
  }

  if (page === "study") {
    let editorControls = null;
    state.bibleControls = initBiblePane(state, async (includeText) => {
      if (!state.selectedVerse) return;
      const verses = await BibleService.getChapter(state.bibleId, state.bookId, state.chapter);
      const ref = `${BOOK_METADATA[state.bookId].name} ${state.chapter}:${state.selectedVerse}`;
      const abbr = MOCK_BIBLES[state.bibleId].abbr;
      const editor = $("sermonEditor");
      editor.focus();
      const snippet = includeText
        ? `<blockquote><strong>${ref} (${abbr}):</strong> “${verses[state.selectedVerse]}”</blockquote><p><br></p>`
        : `<span class="scripture-pill" data-ref="${ref}" contenteditable="false">${ref}</span>&nbsp;`;
      document.execCommand("insertHTML", false, snippet);
      autoFillSermonDetails(state, BOOK_METADATA[state.bookId].name, state.chapter, state.selectedVerse, verses[state.selectedVerse]);
      if (editorControls) editorControls.saveCurrentSermon();
    });
    editorControls = initEditorPane(state, state.bibleControls, () => navigate("sermons"));
    state.activeEditorControls = editorControls;

    let dragging = false;
    $("splitResizer").addEventListener("pointerdown", () => dragging = true);
    window.addEventListener("pointermove", e => {
      if (!dragging || !$("workspace")) return;
      const r = $("workspace").getBoundingClientRect();
      const p = ((e.clientY - r.top) / r.height) * 100;
      if (p > 20 && p < 80) $("biblePane").style.height = `${p}%`;
    });
    window.addEventListener("pointerup", () => dragging = false);
    } else if (page === "commentary") {
    const selBk = $("commPageBook");
    const selCh = $("commPageChapter");
    const selAu = $("commPageAuthor");

    BIBLE_BOOKS.forEach(b => selBk.add(new Option(b.name, b.id)));
    selBk.value = state.bookId;

    const fillChapters = () => {
      selCh.innerHTML = "";
      const total = BOOK_METADATA[state.bookId]?.chapters || 1;
      for (let c = 1; c <= total; c++) selCh.add(new Option(`Ch ${c}`, c));
      if (state.chapter > total) state.chapter = 1;
      selCh.value = state.chapter;
    };

    const fillAuthors = () => {
      const list = getCommentatorsForBook(state.bookId);
      selAu.innerHTML = "";
      list.forEach(c => selAu.add(new Option(`${c.name} — ${c.work}`, c.id)));
      if (!list.some(c => c.id === state.commentaryId)) {
        state.commentaryId = list[0]?.id || "mhm";
      }
      selAu.value = state.commentaryId;
    };

    const renderFullComm = async () => {
      localStorage.setItem("preacher_last_passage", JSON.stringify({ bookId: state.bookId, chapter: state.chapter, verse: state.selectedVerse || null, commentaryId: state.commentaryId || "mhm" }));
      const list = getCommentatorsForBook(state.bookId);
      const comm = list.find(c => c.id === state.commentaryId) || list[0];
      const bookName = BOOK_METADATA[state.bookId].name;
      $("commPageSubtitle").textContent = `${comm.name} • ${bookName} ${state.chapter} (${list.length} available on ${bookName})`;

      const reader = $("commPageReader");
      reader.innerHTML = `<div style="opacity:0.7;">Loading ${comm.name} on ${bookName} ${state.chapter}...</div>`;
      const data = await CommentaryService.getChapter(comm.id, state.bookId, state.chapter);
      if (!data) {
        reader.innerHTML = `<div style="padding:12px 0;color:var(--text-muted);">Offline bundle <code>data/commentaries/${comm.id}.json</code> not generated for <strong>${bookName} ${state.chapter}</strong> yet.<br><br>Run in Acode terminal:<br><code>node scripts/build-commentaries.mjs ${comm.id} ${state.bookId}</code></div>`;
        return;
    
      }

      let html = `<h2 style="margin:0 0 12px;font-size:1.25rem;color:var(--accent-gold);">${comm.name} — ${bookName} ${state.chapter}</h2>`;
      Object.entries(data).forEach(([k, text]) => {
        const heading = k === "intro" ? "Chapter Overview" : k === "chapter" ? "Exposition" : `Verse ${k}`;
        const isTarget = state.selectedVerse && String(state.selectedVerse) === k;
        html += `<article style="margin-bottom:18px;padding:${isTarget ? "10px 12px" : "0"};${isTarget ? "border-left:3px solid var(--accent-gold);background:rgba(185,163,139,0.08);" : ""}">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
            <strong style="color:var(--accent-gold);font-family:var(--font-sans);font-size:0.9rem;">${heading}</strong>
            
          </div>
          <div style="white-space:pre-line;">${text}</div>
        </article>`;
      });
      reader.innerHTML = html;

      reader.querySelectorAll(".btn-comm-copy").forEach(btn => {
        btn.onclick = async () => {
          const k = btn.dataset.key;
          const raw = data[k] || "";
          const excerpt = raw.slice(0, 650) + (raw.length > 650 ? "..." : "");
          const label = k === "intro" || k === "chapter" ? `${bookName} ${state.chapter}` : `${bookName} ${state.chapter}:${k}`;
          await navigate("study");
          const ed = $("sermonEditor");
          if (ed) {
            ed.focus();
            document.execCommand("insertHTML", false, `<blockquote><strong>${comm.name} on ${label}:</strong> “${excerpt}”</blockquote><p><br></p>`);
          }
        };
      });
    };

    fillChapters();
    fillAuthors();
    renderFullComm();

    selBk.onchange = () => { state.bookId = selBk.value; state.chapter = 1; state.selectedVerse = null; fillChapters(); fillAuthors(); renderFullComm(); };
    selCh.onchange = () => { state.chapter = Number(selCh.value); state.selectedVerse = null; renderFullComm(); };
    selAu.onchange = () => { state.commentaryId = selAu.value; renderFullComm(); };
    $("btnCommJumpToBible").onclick = () => navigate("study");
  if ($("btnHeaderAddToSermon")) {
    $("btnHeaderAddToSermon").onmousedown = e => e.preventDefault();
    $("btnHeaderAddToSermon").onclick = async () => {
      const selObj = window.getSelection();
      const liveSel = selObj && !selObj.isCollapsed ? selObj.toString().replace(/\s+/g, " ").trim() : "";
      const chosenText = (liveSel.length >= 3 ? liveSel : (window._lastCommHighlight || "")).trim();

      const list = getCommentatorsForBook(state.bookId);
      const comm = list.find(c => c.id === state.commentaryId) || list[0];
      const bookName = BOOK_METADATA[state.bookId]?.name || state.bookId;
      const citation = `${comm?.name || "Commentary"} • ${bookName} ${state.chapter}${state.selectedVerse ? ":" + state.selectedVerse : ""}`;

      let quote = chosenText;
      if (!quote) {
        const firstArt = document.querySelector("#commPageReader article div:last-child");
        const raw = firstArt ? firstArt.textContent.replace(/\s+/g, " ").trim() : "";
        quote = raw.slice(0, 650) + (raw.length > 650 ? "..." : "");
      }
      if (!quote) return;

      window._lastCommHighlight = "";
      if (selObj) selObj.removeAllRanges();

      setTimeout(() => {
        const editor = $("sermonEditor");
        if (!editor) return;
        editor.focus();
        const bq = document.createElement("blockquote");
        bq.innerHTML = `“${quote}” — <strong>${citation}</strong>`;
        const p = document.createElement("p");
        p.innerHTML = "<br>";
        editor.appendChild(bq);
        editor.appendChild(p);
        editor.dispatchEvent(new Event("input", { bubbles: true }));
        p.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }, 80);
    };
  }

  } else if (page === "yearplan") {
    if ($("btnBackFromYearPlan")) $("btnBackFromYearPlan").onclick = () => handleNavClick("study");
    await renderYearPlanPage(state, navigate);
  } else if (page === "theology" || page === "quotes") {
    if ($("btnBackFromTheology")) $("btnBackFromTheology").onclick = () => handleNavClick("study");
    if ($("btnBackFromQuotes")) $("btnBackFromQuotes").onclick = () => handleNavClick("study");
    try {
      await renderExplorePage(page, state, navigate);
    } catch (err) {
      console.error("Explore render failed:", err);
    }
  } else if (page === "sermons") {
    if ($("btnBackFromSermons")) $("btnBackFromSermons").onclick = () => handleNavClick("study");
    renderSermonList();
    if ($("sermonEditor")) {
      $("sermonEditor").addEventListener("input", () => renderSermonList($("sermonSearch")?.value || ""));
    }
    ["metaTitle", "metaSeries", "metaDate", "metaPassage"].forEach(id => {
      if ($(id)) $(id).addEventListener("input", () => renderSermonList($("sermonSearch")?.value || ""));
    });
    $("sermonSearch").oninput = (e) => renderSermonList(e.target.value);
    $("btnNewSermon").onclick = () => { createNewSermon(state, false); navigate("study"); };
    $("btnExportMd").onclick = () => exportSermon(state, "md");
    $("btnExportJson").onclick = () => exportSermon(state, "json");
    if ($("btnExportPdf")) $("btnExportPdf").onclick = () => exportSermon(state, "pdf");
  }
  } catch (err) {
    console.error("Navigation failed for page:", page, err);
  }
}

function renderSermonList(query = "") {
  const list = $("sermonList");
  list.innerHTML = "";
  const q = query.trim().toLowerCase();
  const filtered = q ? state.sermons.filter(s => [s.title, s.series, s.passage, s.tags, (s.content || "").replace(/<[^>]+>/g, " ")].join(" ").toLowerCase().includes(q)) : state.sermons;
  if (filtered.length === 0) {
    list.innerHTML = `<div style="padding:18px;text-align:center;color:var(--text-muted);">No sermons matching "${query}"</div>`;
    return;
  }
  filtered.forEach(s => {
    const div = document.createElement("div");
    div.className = "sermon-card" + (s.id === state.activeSermonId ? " active" : "");
    div.innerHTML = `<div style="flex:1;min-width:0;padding-right:8px;"><strong>${s.title || "Untitled Sermon"}</strong><div style="font-size:0.8rem;color:var(--text-muted);margin-top:4px;">${s.series || "No Series"} • ${s.date || ""} • ${s.passage || ""}</div></div><div style="display:flex;align-items:center;gap:8px;"><span style="color:var(--accent);font-weight:600;">Edit →</span><button class="btn-del-sermon" title="Delete Sermon" style="padding:4px 8px;color:#b91c1c;border-color:rgba(185,28,28,0.3);">🗑</button></div>`;
    div.onclick = () => { state.activeSermonId = s.id; navigate("study"); };
    div.querySelector(".btn-del-sermon").onclick = (e) => {
      e.stopPropagation();
      if (!confirm(`Delete "${s.title || "Untitled Sermon"}"?`)) return;
      state.sermons = state.sermons.filter(x => x.id !== s.id);
      if (state.sermons.length === 0) createNewSermon(state, false);
      else if (state.activeSermonId === s.id) state.activeSermonId = state.sermons[0].id;
      localStorage.setItem("preachers_bible_sa_sermons_v1", JSON.stringify(state.sermons));
      renderSermonList();
    };
    list.appendChild(div);
  });
}

async function togglePreachingMode() {
  if (state.currentPage !== "study") await navigate("study");
  state.preachingMode = !state.preachingMode;
  document.body.classList.toggle("preaching-mode", state.preachingMode);
  $("btnPreachMode").textContent = state.preachingMode ? "✕ Exit" : "📖 Preach";
  $("versePopover").classList.remove("visible");
  const editor = $("sermonEditor");
  if (editor) editor.setAttribute("contenteditable", String(!state.preachingMode));

  if (state.preachingMode) {
    parseScriptureReferences();
    try {
      if ("wakeLock" in navigator) {
        state.wakeLock = await navigator.wakeLock.request("screen");
        $("wakeLockBadge").style.display = "inline-block";
        state.wakeLock.addEventListener("release", () => { $("wakeLockBadge").style.display = "none"; });
      }
    } catch (e) { console.warn("WakeLock:", e.message); }
  } else if (state.wakeLock) {
    state.wakeLock.release(); state.wakeLock = null; $("wakeLockBadge").style.display = "none";
  }
}




function handleNavClick(target) {
  const expStackEl = document.getElementById("exploreStack");
  if (expStackEl) expStackEl.hidden = true;
  document.getElementById("exploreMenuPopover")?.hidePopover?.();
  if (document.body.classList.contains("preaching-mode")) {
    togglePreachingMode();
  }
  if (target === "study") {
    state.compareMode = false;
    if (state.currentPage !== "study") navigate("study");
    else if (state.bibleControls) state.bibleControls.renderBible();
    syncNavState();
  } else if (target === "parallel") {
    state.compareMode = !state.compareMode;
    if (state.currentPage !== "study") navigate("study");
    else if (state.bibleControls) state.bibleControls.renderBible();
    if (state.compareMode && $("pickerDrawer")) $("pickerDrawer").classList.remove("collapsed");
    syncNavState();
  } else if (target === "commentary") {
    navigate("commentary");
  } else if (target === "sermons") {
    navigate("sermons");
  } else if (["theology","quotes","yearplan"].includes(target)) {
    navigate(target);
  }
}

$("btnNavStudy").onclick = () => handleNavClick("study");
$("btnNavCompare").onclick = () => handleNavClick("parallel");
$("btnNavCommentary").onclick = () => handleNavClick("commentary");
const navExp = $("btnNavExplore"), expStack = $("exploreStack");
if (navExp && expStack && !navExp.dataset.exploreWired) {
  navExp.dataset.exploreWired = "1";
  navExp.onclick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    expStack.hidden = !expStack.hidden;
  };
  expStack.querySelectorAll("[data-page]").forEach(btn => {
    btn.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      expStack.hidden = true;
      navigate(btn.dataset.page);
    };
  });
  document.addEventListener("click", (e) => {
    if (!expStack.hidden && !e.target.closest("#exploreStack, #btnNavExplore")) {
      expStack.hidden = true;
    }
  });
}
window.openCommentaryFor = (commId) => { if (commId) state.commentaryId = commId; navigate("commentary"); };

const savedTheme = localStorage.getItem("preachers_theme_pref");
if (savedTheme) document.documentElement.dataset.theme = savedTheme;
$("btnTheme").onclick = () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  localStorage.setItem("preachers_theme_pref", next);
};
$("btnPreachMode").onclick = togglePreachingMode;
$("btnClosePopover").onclick = () => $("versePopover").classList.remove("visible");

loadSermons(state);
const initHash = window.location.hash.replace("#", "");
navigate(["sermons", "commentary", "yearplan", "theology", "quotes"].includes(initHash) ? initHash : "study");

let preachFontRem = 1.45;
let timerTargetSec = 1800;
let timerSeconds = 1800;
let timerInterval = null;

function formatClock(totalSec) {
  const neg = totalSec < 0;
  const abs = Math.abs(totalSec);
  const m = String(Math.floor(abs / 60)).padStart(2, "0");
  const s = String(abs % 60).padStart(2, "0");
  return `${neg ? "-" : ""}${m}:${s}`;
}

function renderTimer() {
  const disp = $("timerDisplay");
  if (!disp) return;
  disp.textContent = formatClock(timerSeconds);
  disp.classList.toggle("warning", timerTargetSec > 0 && timerSeconds <= 300 && timerSeconds > 0);
  disp.classList.toggle("overtime", timerTargetSec > 0 && timerSeconds <= 0);
}

function stopTimer() {
  if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
  if ($("btnTimerToggle")) $("btnTimerToggle").textContent = "▶ Start";
}

function applyPreachFont() {
  const val = state.preachingMode ? `${preachFontRem}rem` : "";
  document.body.style.setProperty("--editor-size", val);
  const ed = document.getElementById("sermonEditor");
  if (ed) ed.style.fontSize = val;
}

function updatePreachButtons() {
  document.querySelectorAll(".preach-only").forEach(el => {
    const isFlex = el.classList.contains("pulpit-timer-bar");
    el.style.display = state.preachingMode ? (isFlex ? "flex" : "inline-block") : "none";
  });
}

const origTogglePreach = $("btnPreachMode").onclick;
$("btnPreachMode").onclick = async () => {
  await origTogglePreach();
  updatePreachButtons();
  applyPreachFont();
  renderTimer();
  if (!state.preachingMode) stopTimer();
};

$("btnFontDown").onclick = () => {
  preachFontRem = Math.max(1.0, +(preachFontRem - 0.15).toFixed(2));
  applyPreachFont();
};

$("btnFontUp").onclick = () => {
  preachFontRem = Math.min(2.6, +(preachFontRem + 0.15).toFixed(2));
  applyPreachFont();
};

$("selTimerPreset").onchange = (e) => {
  stopTimer();
  timerTargetSec = Number(e.target.value);
  timerSeconds = timerTargetSec;
  renderTimer();
};

$("btnTimerToggle").onclick = () => {
  if (timerInterval) {
    stopTimer();
  } else {
    $("btnTimerToggle").textContent = "⏸ Pause";
    timerInterval = setInterval(() => {
      timerSeconds += timerTargetSec === 0 ? 1 : -1;
      renderTimer();
    }, 1000);
  }
};

$("btnTimerReset").onclick = () => {
  stopTimer();
  timerSeconds = timerTargetSec;
  renderTimer();
};

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(e => console.warn("SW:", e.message));
}

const titleLink = document.querySelector(".app-title");
if (titleLink) titleLink.onclick = (e) => { e.preventDefault(); state.compareMode = false; navigate("study"); };



window._lastCommHighlight = "";
document.addEventListener("selectionchange", () => {
  const s = window.getSelection();
  const txt = s && !s.isCollapsed ? s.toString().replace(/\s+/g, " ").trim() : "";
  if (txt.length >= 3) window._lastCommHighlight = txt;
});

function initPopoverDrag() {
  const pop = document.getElementById("versePopover");
  if (!pop || pop.dataset.dragReady) return;
  pop.dataset.dragReady = "1";
  let sx = 0, sy = 0, sl = 0, st = 0, active = false;
  pop.addEventListener("pointerdown", e => {
    if (e.target.closest("button, a, input, select")) return;
    const r = pop.getBoundingClientRect();
    if (e.clientY - r.top > 44) return;
    active = true; sx = e.clientX; sy = e.clientY; sl = r.left; st = r.top;
    pop.style.right = "auto"; pop.style.bottom = "auto";
    pop.style.left = sl + "px"; pop.style.top = st + "px";
  });
  window.addEventListener("pointermove", e => {
    if (!active) return;
    pop.style.left = Math.max(8, Math.min(window.innerWidth - pop.offsetWidth - 8, sl + e.clientX - sx)) + "px";
    pop.style.top = Math.max(8, Math.min(window.innerHeight - 60, st + e.clientY - sy)) + "px";
  });
  window.addEventListener("pointerup", () => active = false);
}
initPopoverDrag();

initBibleAiDrawer(state, () => document.getElementById("sermonEditor"));

initVerseHighlighter(state);




window.appNavigate = (p) => navigate(p);
