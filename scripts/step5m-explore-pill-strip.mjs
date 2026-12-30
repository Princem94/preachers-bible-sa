import fs from "node:fs";
import { execSync } from "node:child_process";

let idx = fs.readFileSync("index.html", "utf8");
idx = idx.replace(/<div id="exploreMenuPopover"[\s\S]*?(?=<nav)/g, "");
idx = idx.replace(/<script>\s*if \("serviceWorker"[\s\S]*?<\/script>/g, "");

const stripHtml = `<div id="exploreMenuPopover" class="explore-pill-strip hide-in-preach" hidden>
    <button type="button" data-explore="sermons">📑 Sermons</button>
    <span class="explore-sep">|</span>
    <button type="button" data-explore="theology">🏛️ Theology</button>
    <span class="explore-sep">|</span>
    <button type="button" data-explore="quotes">🔖 Bookmarks</button>
  </div>\n  `;
const navPos = idx.lastIndexOf("<nav", idx.indexOf("bottomNav"));
idx = idx.slice(0, navPos) + stripHtml + idx.slice(navPos);

idx = idx.replace(/<\/body>/, `<script>
window._toggleExploreMenu = function(e) {
  if (e) { e.preventDefault(); e.stopPropagation(); }
  var pop = document.getElementById("exploreMenuPopover");
  if (pop) pop.hidden = !pop.hidden;
};
document.addEventListener("click", function(e) {
  var pop = document.getElementById("exploreMenuPopover");
  if (pop && !pop.hidden && !e.target.closest("#exploreMenuPopover") && !e.target.closest("#btnNavExplore")) pop.hidden = true;
});
</script>\n</body>`);
fs.writeFileSync("index.html", idx);

let css = fs.readFileSync("css/layout.css", "utf8");
css += `
.explore-pill-strip { position: fixed; left: 10px; right: 10px; bottom: 60px; z-index: 2147483647; background: var(--bg-header); border: 1.5px solid var(--accent-gold); border-radius: 999px; padding: 6px 10px; display: flex; align-items: center; justify-content: space-around; gap: 4px; box-shadow: 0 8px 24px rgba(0,0,0,0.42); }
.explore-pill-strip[hidden] { display: none !important; }
.explore-pill-strip button { flex: 1; background: transparent; border: none; color: #f7f4f0; font-size: 0.82rem; font-weight: 700; padding: 6px 4px; border-radius: 999px; text-align: center; white-space: nowrap; }
.explore-pill-strip button:active { background: rgba(185,163,139,0.22); color: var(--accent-gold); }
.explore-sep { color: var(--accent-gold); opacity: 0.55; font-weight: 400; user-select: none; }
`;
fs.writeFileSync("css/layout.css", css);

let app = fs.readFileSync("js/app.js", "utf8");
app += `\ndocument.querySelectorAll("#exploreMenuPopover [data-explore]").forEach(b => { b.onclick = (e) => { e.stopPropagation(); document.getElementById("exploreMenuPopover").hidden = true; navigate(b.dataset.explore); }; });\n`;
fs.writeFileSync("js/app.js", app);

let ed = fs.readFileSync("js/editor.js", "utf8");
ed = ed.replace(/const STORAGE_KEY = "preachers_bible_sa_sermons_v1";/, `const STORAGE_KEY = "preachers_bible_sa_sermons_v2";`);
fs.writeFileSync("js/editor.js", ed);

let sw = fs.readFileSync("sw.js", "utf8");
sw = sw.replace(/const CACHE_NAME\s*=\s*["'][^"']+["'];/, `const CACHE_NAME = "preachers-bible-sa-v150-s5m-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);

if (!fs.readFileSync("index.html", "utf8").includes("explore-pill-strip")) throw new Error("Strip missing!");
["js/app.js", "js/editor.js", "sw.js"].forEach(f => execSync(`node --check ${f}`));
console.log("✓ Step 5M complete: Explore -> Sermons | Theology | Bookmarks strip + clean sermon slate!");
