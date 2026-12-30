import fs from "node:fs";
import { execSync } from "node:child_process";

for (const p of ["pages/study.html", "pages/commentary.html", "pages/sermons.html"]) {
  let html = fs.readFileSync(p, "utf8");
  html = html.replace(/<span class="save-status" id="saveStatus">Saved<\/span>/, `<span class="save-status" id="saveStatus" title="Saved" style="color:#22c55e;font-weight:800;font-size:1rem;">✓</span>`);
  fs.writeFileSync(p, html);
}

let study = fs.readFileSync("pages/study.html", "utf8");
if (!study.includes("btnBookmarkVerse")) {
  study = study.replace(/(<button type="button" id="btnCrossRefs"[^>]*>[^<]*<\/button>)/, `$1\n      <button type="button" id="btnBookmarkVerse" title="Bookmark Quote">🔖 Quote</button>`);
  fs.writeFileSync("pages/study.html", study);
}

let ed = fs.readFileSync("js/editor.js", "utf8");
ed = ed.replace(
  /\$\("saveStatus"\)\.textContent = "Saved ✓";\s*setTimeout\(\(\) => \{ if \(\$\("saveStatus"\)\) \$\("saveStatus"\)\.textContent = "Saved"; \}, 1200\);/,
  `const st = $("saveStatus"); if (st) { st.textContent = "✓"; st.style.color = "#22c55e"; st.style.transform = "scale(1.25)"; setTimeout(() => { if ($("saveStatus")) $("saveStatus").style.transform = "scale(1)"; }, 350); }`
);
fs.writeFileSync("js/editor.js", ed);

let idx = fs.readFileSync("index.html", "utf8");
idx = idx.replace(
  /<button id="btnNavSermons" class="nav-item">[\s\S]*?<\/button>/,
  `<button id="btnNavExplore" class="nav-item"><span class="nav-icon">🧭</span><span>Explore</span></button>`
);
if (!idx.includes("exploreMenuPopover")) {
  idx = idx.replace(/(<nav class="bottom-nav")/, `<div id="exploreMenuPopover" class="explore-pill-menu hide-in-preach" style="display:none;">
    <button type="button" data-explore="sermons">📑 Sermons</button>
    <button type="button" data-explore="audio">🎧 Audio Bible</button>
    <button type="button" data-explore="theology">🏛️ Theology</button>
    <button type="button" data-explore="quotes">🔖 Bible Quotes</button>
  </div>\n  $1`);
}
fs.writeFileSync("index.html", idx);

let css = fs.readFileSync("css/layout.css", "utf8");
if (!css.includes(".explore-pill-menu")) {
  css += `\n.explore-pill-menu{position:fixed;right:12px;bottom:62px;z-index:990;background:var(--bg-header);border:1.5px solid var(--accent-gold);border-radius:16px;padding:8px;display:grid;grid-template-columns:1fr 1fr;gap:6px;box-shadow:0 10px 28px rgba(0,0,0,.42);width:min(90vw,310px)}.explore-pill-menu button{background:rgba(185,163,139,.14);color:#f7f4f0;border:1px solid rgba(185,163,139,.35);border-radius:10px;padding:10px 8px;font-size:.82rem;font-weight:700;text-align:left}\n`;
  fs.writeFileSync("css/layout.css", css);
}

execSync("node --check js/editor.js");
console.log("✓ Step 5A complete: green ✓ indicator + Explore pill menu UI ready.");
