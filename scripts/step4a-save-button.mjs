import fs from "node:fs";
import { execSync } from "node:child_process";

const pages = ["pages/study.html", "pages/commentary.html", "pages/sermons.html"];
for (const p of pages) {
  let html = fs.readFileSync(p, "utf8");
  if (!html.includes('id="btnManualSave"')) {
    html = html.replace(
      /(<button data-block="PARAGRAPH"[^>]*>Paragraph<\/button>)/,
      `$1\n      <button type="button" id="btnManualSave" class="keep-aa-btn block-pill-btn primary" title="Save Sermon Now">💾 Save</button>`
    );
    fs.writeFileSync(p, html);
  }
}

let ed = fs.readFileSync("js/editor.js", "utf8");
if (!ed.includes('btnManualSave')) {
  ed = ed.replace(
    /(\$\("btnScanRefs"\)\.onclick\s*=\s*\(\)\s*=>\s*\{\s*parseScriptureReferences\(\);\s*saveCurrentSermon\(\);\s*\};)/,
    `$1\n  if ($("btnManualSave")) { $("btnManualSave").onmousedown = e => e.preventDefault(); $("btnManualSave").onclick = () => { parseScriptureReferences(); saveCurrentSermon(); }; }`
  );
  fs.writeFileSync("js/editor.js", ed);
}

let sw = fs.readFileSync("sw.js", "utf8");
sw = sw.replace(/const CACHE_NAME\s*=\s*["'][^"']+["'];/, `const CACHE_NAME = "preachers-bible-sa-v150-s4a-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);

["js/editor.js", "sw.js"].forEach(f => execSync(`node --check ${f}`));
console.log("✓ Step 4A complete & syntax verified: Save button added next to Paragraph.");
