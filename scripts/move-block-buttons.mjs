import fs from "node:fs";

// 1. Move Title, Subtitle, Paragraph to .keep-bottom-strip next to ☑ in pages/study.html
let study = fs.readFileSync("pages/study.html", "utf8");

study = study.replace(
  /<div class="keep-format-bar collapsed" id="keepFormatBar">[\s\S]*?<\/div>\s*<div class="keep-bottom-strip">[\s\S]*?<\/div>/,
  `<div class="keep-format-bar collapsed" id="keepFormatBar">
      <button data-cmd="bold"><b>B</b></button>
      <button data-cmd="italic"><i>I</i></button>
      <button data-cmd="underline"><u>U</u></button>
      <button data-cmd="insertUnorderedList">•</button>
      <button data-cmd="formatBlock" data-val="BLOCKQUOTE">❝</button>
      <button id="btnScanRefs" title="Link Scripture References">🔍</button>
    </div>

    <div class="keep-bottom-strip" style="gap:5px; overflow-x:auto;">
      <button id="btnToggleFormat" class="keep-aa-btn" title="Text Formatting"><u>A</u>a</button>
      <button id="btnInsertChecklist" class="keep-aa-btn" title="Add Bullet Point">☑</button>
      <button data-block="TITLE" class="keep-aa-btn block-pill-btn" title="Title (Bold H1)">Title</button>
      <button data-block="SUBTITLE" class="keep-aa-btn block-pill-btn" title="Subtitle (Bold Italic H2)">Subtitle</button>
      <button data-block="PARAGRAPH" class="keep-aa-btn block-pill-btn" title="Paragraph (Normal Text)">Paragraph</button>
      <span class="save-status" id="saveStatus">Saved</span>
    </div>`
);
fs.writeFileSync("pages/study.html", study);
console.log("✓ Moved Title, Subtitle, Paragraph onto bottom strip in pages/study.html");

// 2. Update js/editor.js selector so active highlights work on the bottom strip buttons
let editor = fs.readFileSync("js/editor.js", "utf8");
editor = editor.replace(/\.keep-format-bar button\[data-block\]/g, 'button[data-block]');
fs.writeFileSync("js/editor.js", editor);
console.log("✓ Updated data-block selectors in js/editor.js");

// 3. Refine Title/Subtitle/Paragraph spacing & active state to match Google Keep reference
let css = fs.readFileSync("css/layout.css", "utf8");
css = css.replace(
  /\/\* Sermon structured blocks \*\/[\s\S]*$/,
  `/* Sermon structured blocks */
.editor-surface h1 {
  display: block;
  margin: 14px 0 2px;
  font-size: 1.48em;
  font-weight: 800;
  font-style: normal;
  color: var(--text-main);
  border-bottom: none;
  padding-bottom: 0;
  line-height: 1.25;
}
.editor-surface h2 {
  display: block;
  margin: 0 0 12px;
  font-size: 1.12em;
  font-weight: 700;
  font-style: italic;
  color: var(--text-main);
  opacity: 0.9;
  line-height: 1.3;
}
.editor-surface p {
  display: block;
  margin: 0 0 10px;
  font-weight: 400;
  font-style: normal;
  line-height: 1.65;
}
.editor-surface p.section-break {
  margin-top: 20px;
  padding-top: 8px;
  border-top: 1px dashed var(--border-color);
}
.block-pill-btn {
  font-size: 0.78rem;
  font-weight: 600;
  padding: 4px 8px;
  white-space: nowrap;
}
`
);
fs.writeFileSync("css/layout.css", css);
console.log("✓ Refined Title/Subtitle/Paragraph typography in css/layout.css");

// 4. Bump sw.js cache
let sw = fs.readFileSync("sw.js", "utf8");
sw = sw.replace(/const CACHE_NAME\s*=\s*['"][^'"]+['"];/, `const CACHE_NAME = "preachers-bible-sa-strip-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);
console.log("✓ Bumped sw.js cache");
