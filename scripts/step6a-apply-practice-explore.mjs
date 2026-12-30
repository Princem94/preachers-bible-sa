import fs from "node:fs";
import { execSync } from "node:child_process";

// 1. Clean index.html: exact #exploreStack + clean #btnNavExplore (no popover attrs or inline scripts)
let idx = fs.readFileSync("index.html", "utf8");
idx = idx.replace(/<div id="(?:exploreMenuPopover|exploreStack)"[\s\S]*?(?=<nav)/g, "");
idx = idx.replace(/<script>\s*window\._toggleExploreMenu[\s\S]*?<\/script>/g, "");
idx = idx.replace(/<button[^>]*id="btnNavExplore"[^>]*>[\s\S]*?<\/button>/,
  `<button type="button" id="btnNavExplore" class="nav-item"><span class="nav-icon" style="pointer-events:none;">🧭</span><span style="pointer-events:none;">Explore</span></button>`);
const navPos = idx.lastIndexOf("<nav", idx.indexOf("bottomNav"));
idx = idx.slice(0, navPos) + `<div id="exploreStack" class="explore-stack hide-in-preach" hidden>
    <button type="button" data-page="sermons">📑 Sermons</button>
    <button type="button" data-page="theology">🏛️ Theology</button>
    <button type="button" data-page="quotes">🔖 Bookmarks</button>
  </div>\n  ` + idx.slice(navPos);
fs.writeFileSync("index.html", idx);

// 2. Clean css/layout.css: exact .explore-stack styles from practice/css/practice.css
let css = fs.readFileSync("css/layout.css", "utf8");
css = css.replace(/#exploreMenuPopover[\s\S]*$/m, "");
css = css.replace(/\.explore-top-popover[\s\S]*$/m, "");
css = css.replace(/\.explore-pill-strip[\s\S]*$/m, "");
css += `
.explore-stack { position: fixed; right: 0; bottom: 54px; width: 25vw; min-width: 118px; background: var(--bg-header); border: 1.5px solid var(--accent-gold); border-bottom: none; border-radius: 10px 10px 0 0; z-index: 40; display: flex; flex-direction: column; box-shadow: 0 -6px 18px rgba(0,0,0,0.38); }
.explore-stack[hidden] { display: none !important; }
.explore-stack button { width: 100%; background: transparent; border: none; border-bottom: 1px solid rgba(185,163,139,0.28); border-radius: 0; color: #f7f4f0; padding: 11px 8px; font-size: 0.82rem; font-weight: 700; text-align: center; }
.explore-stack button:last-child { border-bottom: none; }
`;
fs.writeFileSync("css/layout.css", css);

// 3. Clean js/app.js: strip old explore listeners & bind exact practice.js logic
let app = fs.readFileSync("js/app.js", "utf8");
app = app.replace(/document\.querySelectorAll\("#exploreMenuPopover[\s\S]*$/m, "");
app = app.replace(/const expEl = document\.getElementById\("exploreMenuPopover"\)[\s\S]*$/m, "");
app += `\nconst expStack = document.getElementById("exploreStack"), btnExp = document.getElementById("btnNavExplore");
if (expStack && btnExp) {
  btnExp.addEventListener("click", (e) => { e.stopPropagation(); expStack.hidden = !expStack.hidden; });
  expStack.querySelectorAll("[data-page]").forEach(b => b.addEventListener("click", (e) => {
    e.stopPropagation(); expStack.hidden = true; navigate(b.dataset.page);
  }));
  document.addEventListener("click", (e) => {
    if (!expStack.hidden && !e.target.closest("#exploreStack") && !e.target.closest("#btnNavExplore")) expStack.hidden = true;
  });
}\n`;
fs.writeFileSync("js/app.js", app);

let sw = fs.readFileSync("sw.js", "utf8");
sw = sw.replace(/const CACHE_NAME\s*=\s*["'][^"']+["'];/, `const CACHE_NAME = "preachers-bible-sa-v150-s6a-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);

["js/app.js", "sw.js"].forEach(f => execSync(`node --check ${f}`));
console.log("✓ Step 6A complete: practice Explore stack applied to main app!");
