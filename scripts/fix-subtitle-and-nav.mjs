import fs from "node:fs";

// 1. Force Title (Bold H1) & Subtitle (Bold + Italic H2) in both Study Editor & Preach Mode
let css = fs.readFileSync("css/layout.css", "utf8");
css = css.replace(/\/\* Sermon structured blocks \*\/[\s\S]*$/, "");
css += `
/* Sermon structured blocks */
.editor-surface h1, .preach-panel h1 {
  display: block !important;
  margin: 14px 0 2px !important;
  font-size: 1.48em !important;
  font-weight: 800 !important;
  font-style: normal !important;
  color: var(--text-main) !important;
  border-bottom: none !important;
  padding-bottom: 0 !important;
  line-height: 1.25 !important;
}
.editor-surface h2, .preach-panel h2 {
  display: block !important;
  margin: 0 0 12px !important;
  font-size: 1.12em !important;
  font-weight: 700 !important;
  font-style: italic !important;
  color: var(--text-main) !important;
  opacity: 0.92;
  line-height: 1.3 !important;
}
.editor-surface p, .preach-panel p {
  display: block !important;
  margin: 0 0 10px !important;
  font-weight: 400 !important;
  font-style: normal !important;
  line-height: 1.65 !important;
}
.editor-surface p.section-break, .preach-panel p.section-break {
  margin-top: 20px !important;
  padding-top: 8px !important;
  border-top: 1px dashed var(--border-color) !important;
}
.block-pill-btn {
  font-size: 0.78rem;
  font-weight: 600;
  padding: 4px 8px;
  white-space: nowrap;
}
.bottom-nav {
  z-index: 950 !important;
}
`;
fs.writeFileSync("css/layout.css", css);
console.log("✓ Enforced bold-italic Subtitle & bottom-nav z-index in css/layout.css");

// 2. Ensure bottom-nav in index.html uses clean buttons with explicit data-nav & high z-index
let idx = fs.readFileSync("index.html", "utf8");
idx = idx.replace(
  /<nav class="bottom-nav"[\s\S]*?<\/nav>/,
  `<nav class="bottom-nav" style="z-index:950;">
    <button type="button" id="btnNavStudy" data-nav="study" class="nav-item active">
      <span class="nav-icon" style="pointer-events:none;">📖</span><span style="pointer-events:none;">Study</span>
    </button>
    <button type="button" id="btnNavCompare" data-nav="parallel" class="nav-item">
      <span class="nav-icon" style="pointer-events:none;">⇄</span><span style="pointer-events:none;">Parallel</span>
    </button>
    <button type="button" id="btnNavCommentary" data-nav="commentary" class="nav-item">
      <span class="nav-icon" style="pointer-events:none;">📜</span><span style="pointer-events:none;">Commentary</span>
    </button>
    <button type="button" id="btnNavSermons" data-nav="sermons" class="nav-item">
      <span class="nav-icon" style="pointer-events:none;">📑</span><span style="pointer-events:none;">Sermons</span>
    </button>
  </nav>`
);
fs.writeFileSync("index.html", idx);
console.log("✓ Standardized bottom-nav buttons in index.html");

// 3. Clean up any duplicate nav/init code in js/app.js and bind reliably
let app = fs.readFileSync("js/app.js", "utf8");

// Strip everything from the first `$("btnNavStudy").onclick` up to `let preachFontRem`
app = app.replace(
  /\$\("btnNavStudy"\)\.onclick[\s\S]*?(?=let preachFontRem\s*=)/,
  `function handleNavClick(target) {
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

`
);

// Also remove any trailing duplicate `loadSermons(state)` or `navigate(...)` at the very end of js/app.js
app = app.replace(/\nloadSermons\(state\);\s*navigate\([^\)]+\);\s*$/g, "\n");
fs.writeFileSync("js/app.js", app);
console.log("✓ Cleaned & rewired bottom navigation in js/app.js");

// 4. Bump sw.js cache
let sw = fs.readFileSync("sw.js", "utf8");
sw = sw.replace(/const CACHE_NAME\s*=\s*['"][^'"]+['"];/, `const CACHE_NAME = "preachers-bible-sa-v-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);
console.log("✓ Bumped sw.js cache");
