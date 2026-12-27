import fs from "node:fs";

// 1. Update keepFormatBar buttons in pages/study.html
let study = fs.readFileSync("pages/study.html", "utf8");
study = study.replace(
  /<div class="keep-format-bar collapsed" id="keepFormatBar">[\s\S]*?<\/div>/,
  `<div class="keep-format-bar collapsed" id="keepFormatBar">
      <button data-block="TITLE" title="Section Title (Bold H1)">Title</button>
      <button data-block="SUBTITLE" title="Subtitle (Bold Italic H2)">Subtitle</button>
      <button data-block="PARAGRAPH" title="Body Paragraph">Paragraph</button>
      <button data-cmd="bold"><b>B</b></button>
      <button data-cmd="italic"><i>I</i></button>
      <button data-cmd="underline"><u>U</u></button>
      <button data-cmd="insertUnorderedList">•</button>
      <button data-cmd="formatBlock" data-val="BLOCKQUOTE">❝</button>
      <button id="btnScanRefs" title="Link Scripture References">🔍</button>
    </div>`
);
fs.writeFileSync("pages/study.html", study);
console.log("✓ Updated Title / Subtitle / Paragraph buttons in pages/study.html");

// 2. Style H1 (Title), H2 (Subtitle), P (Paragraph), and section breaks in css/layout.css
let css = fs.readFileSync("css/layout.css", "utf8");
if (!css.includes("/* Sermon structured blocks */")) {
  css += `
/* Sermon structured blocks */
.editor-surface h1 {
  display: block;
  margin: 18px 0 4px;
  font-size: 1.5em;
  font-weight: 800;
  font-style: normal;
  color: var(--accent);
  border-bottom: 1.5px solid var(--accent-gold);
  padding-bottom: 4px;
}
.editor-surface h2 {
  display: block;
  margin: 4px 0 10px;
  font-size: 1.18em;
  font-weight: 700;
  font-style: italic;
  color: var(--text-muted);
}
.editor-surface p {
  display: block;
  margin: 0 0 10px;
  font-weight: 400;
  font-style: normal;
}
.editor-surface p.section-break {
  margin-top: 22px;
  padding-top: 10px;
  border-top: 1px dashed var(--border-color);
}
`;
  fs.writeFileSync("css/layout.css", css);
  console.log("✓ Added Title, Subtitle, Paragraph & section-break styles to css/layout.css");
}

// 3. Wire structured block switching & double-Enter exit in js/editor.js
let editor = fs.readFileSync("js/editor.js", "utf8");

if (!editor.includes("applyStructuredBlock")) {
  const blockHelpers = `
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
    clearInlineStyles();
    const el = getCurrentBlockEl();
    if (el && el.tagName === "P") el.classList.remove("section-break");
    saveCurrentSermon();
    updateToolbarStates();
  }
`;

  editor = editor.replace(
    /(function updateToolbarStates\(\) \{[\s\S]*?\n  \})/,
    `${blockHelpers}\n  function updateToolbarStates() {
    const block = getCurrentBlockEl();
    const tag = block ? block.tagName : "P";
    document.querySelectorAll(".keep-format-bar button[data-block]").forEach(btn => {
      const b = btn.dataset.block;
      const active = (b === "TITLE" && tag === "H1") || (b === "SUBTITLE" && tag === "H2") || (b === "PARAGRAPH" && (tag === "P" || tag === "DIV"));
      btn.classList.toggle("active", active);
    });
    document.querySelectorAll(".keep-format-bar button[data-cmd]").forEach(btn => {
      const cmd = btn.dataset.cmd;
      if (cmd === "formatBlock") {
        btn.classList.toggle("active", tag === btn.dataset.val);
      } else {
        btn.classList.toggle("active", document.queryCommandState(cmd));
      }
    });
  }`
  );

  // Bind data-block buttons
  editor = editor.replace(
    /(document\.querySelectorAll\("\.keep-format-bar button\[data-cmd\]"\)\.forEach)/,
    `document.querySelectorAll(".keep-format-bar button[data-block]").forEach(btn => {
    btn.onmousedown = e => e.preventDefault();
    btn.onclick = () => applyStructuredBlock(btn.dataset.block);
  });\n  $1`
  );

  // Handle Enter & Double-Enter exit out of Title, Subtitle, or Paragraph into a new section
  editor = editor.replace(
    /(\$\("sermonEditor"\)\.addEventListener\("keyup")/,
    `$("sermonEditor").addEventListener("keydown", e => {
    if (e.key !== "Enter" || e.shiftKey) return;
    const block = getCurrentBlockEl();
    if (!block || !["H1", "H2", "P", "DIV"].includes(block.tagName)) return;

    const text = block.textContent.replace(/\\u200B/g, "").trim();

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
  });\n  $1`
  );

  fs.writeFileSync("js/editor.js", editor);
  console.log("✓ Wired Title/Subtitle/Paragraph & double-Enter section exit in js/editor.js");
}

// 4. Bump sw.js cache
let sw = fs.readFileSync("sw.js", "utf8");
sw = sw.replace(/const CACHE_NAME\s*=\s*['"][^'"]+['"];/, `const CACHE_NAME = "preachers-bible-sa-editor-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);
console.log("✓ Bumped sw.js cache");
