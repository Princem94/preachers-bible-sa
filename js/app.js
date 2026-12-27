import { getCommentatorsForBook, CommentaryService } from "./commentary.js";
import { MOCK_BIBLES, BIBLE_BOOKS, BOOK_METADATA } from "./config.js";
import { BibleService, initBiblePane } from "./bible.js";
import { loadSermons, createNewSermon, initEditorPane, exportSermon, parseScriptureReferences } from "./editor.js";

const state = {
  bibleId: 59, compareBibleId: "CZB24", compareMode: false,
  ...(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("preacher_last_passage") || "null");
      if (saved && saved.bookId && saved.chapter) {
        return { bookId: saved.bookId, chapter: Number(saved.chapter), selectedVerse: saved.verse || null };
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
  $("btnNavSermons").classList.toggle("active", state.currentPage === "sermons");
  if ($("btnNavCommentary")) $("btnNavCommentary").classList.toggle("active", state.currentPage === "commentary");
}

async function navigate(page) {
  state.currentPage = page;
  window.location.hash = page;
  syncNavState();

  const res = await fetch(`./pages/${page}.html`);
  $("pageContainer").innerHTML = await res.text();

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
      if (editorControls) editorControls.saveCurrentSermon();
    });
    editorControls = initEditorPane(state, state.bibleControls, () => navigate("sermons"));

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
      localStorage.setItem("preacher_last_passage", JSON.stringify({ bookId: state.bookId, chapter: state.chapter, verse: state.selectedVerse || null }));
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
            <button class="btn-comm-copy" data-key="${k}" style="font-size:0.75rem;padding:2px 8px;">+ Send to Sermon</button>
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

  } else if (page === "sermons") {
    renderSermonList();
    $("sermonSearch").oninput = (e) => renderSermonList(e.target.value);
    $("btnNewSermon").onclick = () => { createNewSermon(state, false); navigate("study"); };
    $("btnExportMd").onclick = () => exportSermon(state, "md");
    $("btnExportJson").onclick = () => exportSermon(state, "json");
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
  if (document.body.classList.contains("preach-mode")) {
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
  }
}

$("btnNavStudy").onclick = () => handleNavClick("study");
$("btnNavCompare").onclick = () => handleNavClick("parallel");
$("btnNavCommentary").onclick = () => handleNavClick("commentary");
$("btnNavSermons").onclick = () => handleNavClick("sermons");

$("btnTheme").onclick = () => {
  document.documentElement.dataset.theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
};
$("btnPreachMode").onclick = togglePreachingMode;
$("btnClosePopover").onclick = () => $("versePopover").classList.remove("visible");

loadSermons(state);
const initHash = window.location.hash.replace("#", "");
navigate(["sermons", "commentary"].includes(initHash) ? initHash : "study");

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


function initSelectionToSermon() {
  const bar = $("selectionSermonBar");
  const preview = $("selectionPreviewText");
  const btn = $("btnSelectionToSermon");
  if (!bar || !btn) return;

  let cachedText = "";
  let cachedSource = "";

  function getSelectionContext(node) {
    const el = node && node.nodeType === 3 ? node.parentElement : node;
    if (!el) return null;
    if (el.closest("#sermonEditor, .sermon-meta-panel, input, textarea, select")) return null;

    if (el.closest("#fullCommContent, .comm-page")) {
      const selComm = $("fullCommSelect");
      const author = selComm && selComm.selectedOptions[0] ? selComm.selectedOptions[0].textContent.split("—")[0].trim() : "Commentary";
      const book = $("fullCommBook")?.value || state.book || "";
      const ch = $("fullCommChapter")?.value || state.chapter || "";
      return `${author} • ${book} ${ch}`.trim();
    }

    if (el.closest("#commentaryDrawer")) {
      const selComm = $("commentarySelect");
      const author = selComm && selComm.selectedOptions[0] ? selComm.selectedOptions[0].textContent.split("—")[0].trim() : "Commentary";
      return `${author} • ${state.book} ${state.chapter}`.trim();
    }

    if (el.closest("#bibleReader, .bible-pane, .verse-item")) {
      return `${state.book} ${state.chapter} (${state.version || "ESV"})`.trim();
    }

    return null;
  }

  function checkSelection() {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) {
      bar.style.display = "none";
      return;
    }
    const text = sel.toString().replace(/\s+/g, " ").trim();
    if (text.length < 3) {
      bar.style.display = "none";
      return;
    }
    const source = getSelectionContext(sel.anchorNode) || getSelectionContext(sel.focusNode);
    if (!source) {
      bar.style.display = "none";
      return;
    }
    cachedText = text;
    cachedSource = source;
    if (preview) preview.textContent = `"${text.slice(0, 36)}${text.length > 36 ? "…" : ""}"`;
    bar.style.display = "flex";
  }

  document.addEventListener("selectionchange", () => {
    clearTimeout(window._selTimer);
    window._selTimer = setTimeout(checkSelection, 140);
  });

  btn.onmousedown = e => e.preventDefault();
  btn.onclick = async () => {
    if (!cachedText) return;
    const quote = cachedText;
    const src = cachedSource;
    bar.style.display = "none";
    window.getSelection()?.removeAllRanges();

    if (state.currentPage !== "study") {
      await navigate("study");
    }
    setTimeout(() => {
      const editor = $("sermonEditor");
      if (!editor) return;
      editor.focus();
      const bq = document.createElement("blockquote");
      bq.innerHTML = `"${quote}" — <strong>${src}</strong>`;
      const p = document.createElement("p");
      p.innerHTML = "<br>";
      editor.appendChild(bq);
      editor.appendChild(p);
      editor.dispatchEvent(new Event("input", { bubbles: true }));
      p.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 80);
  };
}
initSelectionToSermon();
