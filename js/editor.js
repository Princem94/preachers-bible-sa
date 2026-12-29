import { MOCK_BIBLES, BIBLE_BOOKS, BOOK_METADATA } from "./config.js";
import { BibleService } from "./bible.js";

const STORAGE_KEY = "preachers_bible_sa_sermons_v1";
const ALL_ALIASES = BIBLE_BOOKS.flatMap(b => b.aliases).sort((a, b) => b.length - a.length).map(a => a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
const REF_PATTERN = new RegExp(`\\b(${ALL_ALIASES.join("|")})\\s+(\\d+):(\\d+)\\b`, "gi");

export function loadSermons(state) {
  const raw = localStorage.getItem(STORAGE_KEY);
  state.sermons = raw ? JSON.parse(raw) : [];
  if (state.sermons.length === 0) {
    createNewSermon(state, true);
  } else if (!state.activeSermonId) {
    state.activeSermonId = state.sermons[0].id;
  }
}

export function createNewSermon(state, isInitial = false) {
  const s = {
    id: "sermon_" + Date.now(),
    title: isInitial ? "The New Birth & God's Love" : "",
    series: isInitial ? "Gospel of John" : "",
    date: new Date().toISOString().split("T")[0],
    passage: isInitial ? "John 3:1-17" : "",
    tags: isInitial ? "grace, salvation" : "",
    content: isInitial ? `<h2>Introduction</h2><p>Read John 3:16 and compare with Rom 8:28 or Hebrews 13:23.</p><ul><li>Point 1: Spiritual rebirth (John 3:3)</li><li>Point 2: No condemnation (Rom 8:1)</li></ul>` : ""
  };
  state.sermons.unshift(s);
  state.activeSermonId = s.id;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.sermons));
}

export function parseScriptureReferences() {
  const editor = document.getElementById("sermonEditor");
  if (!editor) return;
  const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT, null);
  const nodes = [];
  let n;
  while ((n = walker.nextNode())) {
    if (n.parentElement && n.parentElement.classList.contains("scripture-pill")) continue;
    REF_PATTERN.lastIndex = 0;
    if (REF_PATTERN.test(n.nodeValue)) nodes.push(n);
  }
  nodes.forEach(node => {
    const span = document.createElement("span");
    REF_PATTERN.lastIndex = 0;
    span.innerHTML = node.nodeValue.replace(REF_PATTERN, m => `<span class="scripture-pill" data-ref="${m}" contenteditable="false">${m}</span>`);
    node.replaceWith(...span.childNodes);
  });
}

export function initEditorPane(state, bibleControls, onNavigateSermons) {
  const $ = (id) => document.getElementById(id);
  const s = state.sermons.find(x => x.id === state.activeSermonId);
  if (s) {
    $("metaTitle").value = s.title; $("metaSeries").value = s.series; $("metaDate").value = s.date;
    $("metaPassage").value = s.passage; $("metaTags").value = s.tags;
    $("metaSummaryTitle").textContent = s.title || "Untitled Sermon";
    $("sermonEditor").innerHTML = s.content;
    parseScriptureReferences();
    if (!s.title) {
      $("metadataGrid").classList.remove("collapsed");
      setTimeout(() => $("metaTitle").focus(), 60);
    }
  }

  function saveCurrentSermon() {
    const active = state.sermons.find(x => x.id === state.activeSermonId);
    if (!active) return;
    active.title = $("metaTitle").value.trim() || "Untitled Sermon";
    active.series = $("metaSeries").value.trim(); active.date = $("metaDate").value;
    active.passage = $("metaPassage").value.trim(); active.tags = $("metaTags").value.trim();
    active.content = $("sermonEditor").innerHTML;
    $("metaSummaryTitle").textContent = active.title;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.sermons));
    $("saveStatus").textContent = "Saved ✓";
    setTimeout(() => { if ($("saveStatus")) $("saveStatus").textContent = "Saved"; }, 1200);
  }

  
  function getCurrentBlockEl() {
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return null;
    let node = sel.anchorNode;
    const surface = $("sermonEditor");
    while (node && node !== surface) {
      if (node.nodeType === 1 && ["H1", "H2", "P", "DIV", "BLOCKQUOTE", "LI"].includes(node.tagName)) {
        return node;
      }
      node = node.parentNode;
    }
    return null;
  }

  function clearInlineStyles() {
    if (document.queryCommandState("bold")) document.execCommand("bold", false, null);
    if (document.queryCommandState("italic")) document.execCommand("italic", false, null);
  }

  function applyStructuredBlock(type) {
    const surface = $("sermonEditor");
    surface.focus();
    const tag = type === "TITLE" ? "H1" : type === "SUBTITLE" ? "H2" : "P";
    document.execCommand("formatBlock", false, tag);
    let el = getCurrentBlockEl();
    if (!el || el.tagName !== tag) {
      const sel = window.getSelection();
      const newEl = document.createElement(tag.toLowerCase());
      newEl.innerHTML = "<br>";
      surface.appendChild(newEl);
      const r = document.createRange();
      r.setStart(newEl, 0);
      r.collapse(true);
      sel.removeAllRanges();
      sel.addRange(r);
      el = newEl;
    }
    if (tag === "H1") {
      el.style.fontWeight = "800";
      el.style.fontStyle = "normal";
      el.removeAttribute("class");
    } else if (tag === "H2") {
      el.style.fontWeight = "700";
      el.style.fontStyle = "italic";
      el.removeAttribute("class");
    } else {
      el.style.fontWeight = "400";
      el.style.fontStyle = "normal";
      el.classList.remove("section-break");
    }
    saveCurrentSermon();
    updateToolbarStates();
  }

  function updateToolbarStates() {
    const block = getCurrentBlockEl();
    const tag = block ? block.tagName : "P";
    document.querySelectorAll("button[data-block]").forEach(btn => {
      const b = btn.dataset.block;
      const active = (b === "TITLE" && tag === "H1") || (b === "SUBTITLE" && tag === "H2") || (b === "PARAGRAPH" && (tag === "P" || tag === "DIV"));
      btn.classList.toggle("active", active);
    });
    document.querySelectorAll("button[data-block]").forEach(btn => {
    btn.onmousedown = e => e.preventDefault();
    btn.onclick = () => applyStructuredBlock(btn.dataset.block);
  });
  document.querySelectorAll(".keep-format-bar button[data-cmd]").forEach(btn => {
      const cmd = btn.dataset.cmd;
      if (cmd === "formatBlock") {
        btn.classList.toggle("active", tag === btn.dataset.val);
      } else {
        btn.classList.toggle("active", document.queryCommandState(cmd));
      }
    });
  }

  $("btnBackToSermons").onclick = () => { saveCurrentSermon(); onNavigateSermons(); };
  $("btnToggleMeta").onclick = () => {
    const c = $("metadataGrid").classList.toggle("collapsed");
    $("btnToggleMeta").textContent = c ? "▼ Details" : "▲ Details";
  };
  $("btnToggleFormat").onclick = () => {
    const isCollapsed = $("keepFormatBar").classList.toggle("collapsed");
    $("btnToggleFormat").classList.toggle("active", !isCollapsed);
    $("sermonEditor").focus();
    updateToolbarStates();
  };
  $("btnInsertChecklist").onclick = () => {
    $("sermonEditor").focus();
    document.execCommand("insertUnorderedList", false, null);
    saveCurrentSermon();
    updateToolbarStates();
  };

  ["metaTitle", "metaSeries", "metaDate", "metaPassage", "metaTags"].forEach(id => $(id).addEventListener("input", saveCurrentSermon));
  document.querySelectorAll(".keep-format-bar button[data-cmd]").forEach(btn => {
    btn.onmousedown = e => e.preventDefault();
    btn.onclick = () => {
      $("sermonEditor").focus();
      let val = btn.dataset.val || null;
      if (btn.dataset.cmd === "formatBlock" && (document.queryCommandValue("formatBlock") || "").toUpperCase() === val) {
        val = "P";
      }
      document.execCommand(btn.dataset.cmd, false, val);
      saveCurrentSermon();
      updateToolbarStates();
    };
  });

  $("btnScanRefs").onclick = () => { parseScriptureReferences(); saveCurrentSermon(); };
  $("sermonEditor").addEventListener("focus", () => {
    const grid = $("metadataGrid");
    const btn = $("btnToggleMeta");
    if (grid && !grid.classList.contains("collapsed")) {
      grid.classList.add("collapsed");
      if (btn) btn.textContent = "▼ Details";
    }
  });

  $("sermonEditor").addEventListener("input", () => {
    const cur = getCurrentBlockEl();
    if (cur && cur.tagName === "H1") {
      cur.style.fontWeight = "800";
      cur.style.fontStyle = "normal";
    } else if (cur && cur.tagName === "H2") {
      cur.style.fontWeight = "700";
      cur.style.fontStyle = "italic";
    } saveCurrentSermon(); updateToolbarStates(); });
  $("sermonEditor").addEventListener("keydown", e => {
    if (e.key !== "Enter" || e.shiftKey) return;
    const block = getCurrentBlockEl();
    if (!block || !["H1", "H2", "P", "DIV"].includes(block.tagName)) return;

    const text = block.textContent.replace(/\u200B/g, "").trim();

    // Pressing Enter on an empty line (2nd Enter) exits current block into a fresh section
    if (text === "") {
      e.preventDefault();
      const newSec = document.createElement("p");
      newSec.className = "section-break";
      newSec.innerHTML = "<br>";
      block.replaceWith(newSec);
      const range = document.createRange();
      range.setStart(newSec, 0);
      range.collapse(true);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      clearInlineStyles();
      saveCurrentSermon();
      updateToolbarStates();
      return;
    }

    // Pressing Enter once at the end of a non-empty Title or Subtitle moves cleanly to a new row
    if (block.tagName === "H1" || block.tagName === "H2") {
      e.preventDefault();
      const nextEl = document.createElement("p");
      nextEl.innerHTML = "<br>";
      block.insertAdjacentElement("afterend", nextEl);
      const range = document.createRange();
      range.setStart(nextEl, 0);
      range.collapse(true);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      clearInlineStyles();
      saveCurrentSermon();
      updateToolbarStates();
    }
  });
  $("sermonEditor").addEventListener("keyup", e => { if (e.key === " " || e.key === "Enter") parseScriptureReferences(); updateToolbarStates(); });
  $("sermonEditor").addEventListener("mouseup", updateToolbarStates);
  document.addEventListener("selectionchange", () => {
    const sel = window.getSelection();
    if (sel && sel.toString().trim().length > 0) {
      const pop = $("versePopover");
      if (pop) pop.classList.remove("visible");
    }
  });

  $("sermonEditor").addEventListener("click", async e => {
    const sel = window.getSelection();
    if (sel && sel.toString().trim().length > 0) return;
    if (!e.target.classList.contains("scripture-pill")) return;
    const m = e.target.dataset.ref.match(/^(.+?)\s+(\d+):(\d+)$/);
    if (!m) return;
    const rawBook = m[1].trim().toLowerCase(), chapter = parseInt(m[2], 10), verse = parseInt(m[3], 10);
    const bookObj = BIBLE_BOOKS.find(b => b.aliases.includes(rawBook));
    if (!bookObj) return;

    if (state.preachingMode) {
      let popBibleId = state.bibleId;
      const renderPop = async () => {
        const verses = await BibleService.getChapter(popBibleId, bookObj.id, chapter);
        const abbr = MOCK_BIBLES[popBibleId]?.abbr || "ASV";
        const altId = popBibleId === "CZB24" ? state.bibleId : "CZB24";
        const altAbbr = MOCK_BIBLES[altId]?.abbr || "CZB24";
        $("popoverRef").innerHTML = `${bookObj.name} ${chapter}:${verse} (${abbr}) <button id="btnPopLangToggle" style="margin-left:8px;padding:2px 8px;font-size:0.75rem;border-radius:999px;border:1px solid var(--accent-gold);background:transparent;color:var(--accent-gold);cursor:pointer;">⇄ ${altAbbr}</button>`;
        $("popoverText").textContent = verses[verse] || "Verse text not available offline.";
        $("versePopover").classList.add("visible");
        const toggleBtn = document.getElementById("btnPopLangToggle");
        if (toggleBtn) toggleBtn.onclick = () => { popBibleId = altId; renderPop(); };
      };
      await renderPop();
      return;
    }
    state.bookId = bookObj.id; state.chapter = chapter; $("selBook").value = bookObj.id;
    bibleControls.populateChapters(); await bibleControls.renderBible(); bibleControls.selectVerse(verse);
  });

  return { saveCurrentSermon };
}

export function exportSermon(state, fmt) {
  const s = state.sermons.find(x => x.id === state.activeSermonId);
  if (!s) return;
  const slug = (s.title || "sermon").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const tmp = document.createElement("div"); tmp.innerHTML = s.content;
  const content = fmt === "json" ? JSON.stringify(s, null, 2) : `# ${s.title || "Untitled Sermon"}\n- Series: ${s.series}\n- Date: ${s.date}\n- Passage: ${s.passage}\n\n${tmp.innerText}`;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type: fmt === "json" ? "application/json" : "text/markdown" }));
  a.download = `${slug}.${fmt}`; a.click();
}
