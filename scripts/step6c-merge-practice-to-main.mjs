import fs from "node:fs";
import { execSync } from "node:child_process";

// 1. Ensure index.html has exact #exploreStack + clean #btnNavExplore + single clean inline listener
let idx = fs.readFileSync("index.html", "utf8");
idx = idx.replace(/<div id="exploreStack"[\s\S]*?(?=<nav)/g, "");
idx = idx.replace(/<script>\s*const _expStack[\s\S]*?<\/script>/g, "");
idx = idx.replace(/<button[^>]*id="btnNavExplore"[^>]*>[\s\S]*?<\/button>/,
  `<button type="button" id="btnNavExplore" class="nav-item"><span class="nav-icon" style="pointer-events:none;">🧭</span><span style="pointer-events:none;">Explore</span></button>`);
const navPos = idx.lastIndexOf("<nav", idx.indexOf("bottomNav"));
idx = idx.slice(0, navPos) + `<div id="exploreStack" class="explore-stack hide-in-preach" hidden>
    <button type="button" data-page="sermons">📑 Sermons</button>
    <button type="button" data-page="theology">🏛️ Theology</button>
    <button type="button" data-page="quotes">🔖 Bookmarks</button>
  </div>\n  ` + idx.slice(navPos);
idx = idx.replace(/<\/body>/, `<script>
(function(){
  const s = document.getElementById("exploreStack"), b = document.getElementById("btnNavExplore");
  if (!s || !b) return;
  b.addEventListener("click", (e) => { e.stopPropagation(); s.hidden = !s.hidden; });
  s.querySelectorAll("[data-page]").forEach(btn => btn.addEventListener("click", (e) => {
    e.stopPropagation(); s.hidden = true; if (window.appNavigate) window.appNavigate(btn.dataset.page);
  }));
  document.addEventListener("click", (e) => {
    if (!s.hidden && !e.target.closest("#exploreStack") && !e.target.closest("#btnNavExplore")) s.hidden = true;
  });
})();
</script>\n</body>`);
fs.writeFileSync("index.html", idx);

// 2. Enforce exact .explore-stack & .bottom-nav z-index in css/layout.css
let css = fs.readFileSync("css/layout.css", "utf8");
css = css.replace(/\.explore-stack[\s\S]*$/m, "");
css += `
.bottom-nav { z-index: 30 !important; }
.explore-stack { position: fixed !important; right: 0 !important; bottom: 54px !important; width: 25vw !important; min-width: 118px !important; background: var(--bg-header) !important; border: 1.5px solid var(--accent-gold) !important; border-bottom: none !important; border-radius: 10px 10px 0 0 !important; z-index: 40 !important; display: flex !important; flex-direction: column !important; box-shadow: 0 -6px 18px rgba(0,0,0,0.38) !important; }
.explore-stack[hidden] { display: none !important; }
.explore-stack button { width: 100% !important; background: transparent !important; border: none !important; border-bottom: 1px solid rgba(185,163,139,0.28) !important; border-radius: 0 !important; color: #f7f4f0 !important; padding: 11px 8px !important; font-size: 0.82rem !important; font-weight: 700 !important; text-align: center !important; }
.explore-stack button:last-child { border-bottom: none !important; }
`;
fs.writeFileSync("css/layout.css", css);

// 3. Bump sw.js cache & verify
let sw = fs.readFileSync("sw.js", "utf8");
sw = sw.replace(/const CACHE_NAME\s*=\s*["'][^"']+["'];/, `const CACHE_NAME = "preachers-bible-sa-v150-merged-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);

["js/app.js", "js/explore.js", "sw.js"].forEach(f => execSync(`node --check ${f}`));
console.log("✓ Step 6C complete: practice Explore stack merged into main app!");
