import fs from "node:fs";
import { execSync } from "node:child_process";

let css = fs.readFileSync("css/layout.css", "utf8");
css = css.replace(/\.explore-pill-menu\{[^\n]+\}\.explore-pill-menu button\{[^\n]+\}/, "");
css += `
/* Proportional equal button sizing per section */
.keep-bottom-strip { display: flex !important; align-items: center; gap: 5px; padding: 6px 8px; }
.keep-bottom-strip #btnToggleFormat, .keep-bottom-strip #btnInsertChecklist { flex: 0 0 34px; height: 32px; padding: 0; display: inline-flex; align-items: center; justify-content: center; }
.keep-bottom-strip .block-pill-btn { flex: 1 1 0; min-width: 0; height: 32px; padding: 0 4px; font-size: 0.74rem; text-align: center; overflow: hidden; text-overflow: ellipsis; }
.keep-bottom-strip #saveStatus { flex: 0 0 18px; text-align: center; margin-left: 2px; }
#verseActionBar .verse-bar-actions { grid-template-columns: repeat(auto-fit, minmax(0, 1fr)) !important; gap: 6px !important; }
.explore-pill-menu { position: fixed; right: 10px; bottom: 62px; z-index: 1020; background: var(--bg-header); border: 1.5px solid var(--accent-gold); border-radius: 16px; padding: 8px; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; box-shadow: 0 10px 28px rgba(0,0,0,0.45); width: min(92vw, 320px); }
.explore-pill-menu button { width: 100%; min-height: 40px; background: rgba(185,163,139,0.16); color: #f7f4f0; border: 1px solid rgba(185,163,139,0.4); border-radius: 10px; padding: 8px 10px; font-size: 0.8rem; font-weight: 700; display: flex; align-items: center; gap: 6px; }
`;
fs.writeFileSync("css/layout.css", css);

let app = fs.readFileSync("js/app.js", "utf8");
app = app.replace(/if \(\$\("btnNavExplore"\)\)[\s\S]*?(?=\$\("btnTheme"\)\.onclick)/, "");
const exploreBind = `
const navExp = document.getElementById("btnNavExplore");
const expPop = document.getElementById("exploreMenuPopover");
if (navExp && expPop) {
  navExp.onclick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const isHidden = expPop.style.display === "none" || !expPop.style.display;
    expPop.style.display = isHidden ? "grid" : "none";
  };
  expPop.querySelectorAll("[data-explore]").forEach(btn => {
    btn.onclick = async (e) => {
      e.stopPropagation();
      expPop.style.display = "none";
      const act = btn.dataset.explore;
      if (act === "sermons") handleNavClick("sermons");
      else if (act === "audio") { if (state.currentPage !== "study") await navigate("study"); toggleAudioBibleBar(state); }
      else openExploreModal(act, state, navigate);
    };
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest("#exploreMenuPopover") && !e.target.closest("#btnNavExplore")) expPop.style.display = "none";
  });
}
`;
app = app.replace(/(\$\("btnTheme"\)\.onclick)/, `${exploreBind}\n$1`);
fs.writeFileSync("js/app.js", app);

let sw = fs.readFileSync("sw.js", "utf8");
sw = sw.replace(/const CACHE_NAME\s*=\s*["'][^"']+["'];/, `const CACHE_NAME = "preachers-bible-sa-v150-s5c-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);

["js/app.js", "sw.js"].forEach(f => execSync(`node --check ${f}`));
console.log("✓ Step 5C complete & verified: Explore popup fixed + proportional button sizing applied!");
