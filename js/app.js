import { MOCK_BIBLES, BOOK_METADATA } from "./config.js";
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

$("btnNavStudy").onclick = async () => {
  state.compareMode = false;
  if (state.currentPage !== "study") await navigate("study");
  else if (state.bibleControls) state.bibleControls.renderBible();
  syncNavState();
};

$("btnNavCompare").onclick = async () => {
  state.compareMode = !state.compareMode;
  if (state.currentPage !== "study") await navigate("study");
  else if (state.bibleControls) state.bibleControls.renderBible();
  if (state.compareMode && $("pickerDrawer")) $("pickerDrawer").classList.remove("collapsed");
  syncNavState();
};

$("btnNavSermons").onclick = () => navigate("sermons");
$("btnTheme").onclick = () => { document.documentElement.dataset.theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; };
$("btnPreachMode").onclick = togglePreachingMode;
$("btnClosePopover").onclick = () => $("versePopover").classList.remove("visible");

window.addEventListener("hashchange", () => {
  const target = window.location.hash.replace("#", "");
  if ((target === "study" || target === "sermons") && target !== state.currentPage) navigate(target);
});

loadSermons(state);
navigate(window.location.hash === "#sermons" ? "sermons" : "study");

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
