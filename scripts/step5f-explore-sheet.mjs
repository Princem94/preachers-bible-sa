import fs from "node:fs";
import { execSync } from "node:child_process";

let idx = fs.readFileSync("index.html", "utf8");
idx = idx.replace(/id="btnNavSermons"/g, `id="btnNavExplore"`);
idx = idx.replace(/<div id="exploreMenuPopover"[\s\S]*?<\/div>\s*(?=<nav class="bottom-nav")/, "");
idx = idx.replace(/(<nav class="bottom-nav")/, `<div id="exploreMenuPopover" class="explore-pill-menu hide-in-preach" style="display:none;">
    <div class="explore-sheet-head"><span>EXPLORE</span></div>
    <div class="explore-sheet-grid">
      <button type="button" data-explore="sermons">📑 Sermons</button>
      <button type="button" data-explore="audio">🎧 Audio Bible</button>
      <button type="button" data-explore="theology">🏛️ Theology</button>
      <button type="button" data-explore="quotes">🔖 Bible Quotes</button>
    </div>
  </div>\n  $1`);
fs.writeFileSync("index.html", idx);

let css = fs.readFileSync("css/layout.css", "utf8");
css += `
.keep-bottom-strip .block-pill-btn[data-block="PARAGRAPH"] { flex: 1.35 1 0; }
.explore-pill-menu { position: fixed; left: 10px; right: 10px; bottom: 60px; z-index: 1050; background: var(--bg-pane); color: var(--text-main); border: 1.5px solid var(--accent-gold); border-radius: 18px 18px 14px 14px; padding: 10px 12px 12px; box-shadow: 0 -6px 28px rgba(0,0,0,0.32); }
.explore-sheet-head { text-align: center; font-size: 0.72rem; font-weight: 800; letter-spacing: 0.14em; color: var(--accent-gold); padding-bottom: 8px; margin-bottom: 8px; border-bottom: 1px solid var(--border-color); }
.explore-sheet-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.explore-sheet-grid button { width: 100%; min-height: 44px; background: var(--bg-app); color: var(--text-main); border: 1px solid var(--border-color); border-radius: 10px; padding: 9px 10px; font-size: 0.84rem; font-weight: 700; display: flex; align-items: center; gap: 8px; }
`;
fs.writeFileSync("css/layout.css", css);

let app = fs.readFileSync("js/app.js", "utf8");
if (!app.includes("document._exploreDelegated")) {
  app += `\nif (!document._exploreDelegated) { document._exploreDelegated = true; document.addEventListener("click", async (e) => { const pop = document.getElementById("exploreMenuPopover"); if (!pop) return; if (e.target.closest("#btnNavExplore, [data-nav='sermons']")) { e.preventDefault(); e.stopPropagation(); pop.style.display = pop.style.display === "block" ? "none" : "block"; return; } const item = e.target.closest("#exploreMenuPopover [data-explore]"); if (item) { e.stopPropagation(); pop.style.display = "none"; const act = item.dataset.explore; if (act === "sermons") handleNavClick("sermons"); else if (act === "audio") { if (state.currentPage !== "study") await navigate("study"); toggleAudioBibleBar(state); } else openExploreModal(act, state, navigate); return; } if (!e.target.closest("#exploreMenuPopover")) pop.style.display = "none"; }, true); }\n`;
  fs.writeFileSync("js/app.js", app);
}

let sw = fs.readFileSync("sw.js", "utf8");
sw = sw.replace(/const CACHE_NAME\s*=\s*["'][^"']+["'];/, `const CACHE_NAME = "preachers-bible-sa-v150-s5f-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);

["js/app.js", "sw.js"].forEach(f => execSync(`node --check ${f}`));
console.log("✓ Step 5F complete & verified: Explore sheet + full Paragraph label ready!");
