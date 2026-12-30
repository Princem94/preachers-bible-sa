import fs from "node:fs";
import { execSync } from "node:child_process";

for (const p of ["pages/study.html", "pages/commentary.html", "pages/sermons.html"]) {
  let html = fs.readFileSync(p, "utf8");
  html = html.replace(/>💾\s*Save<\/button>/g, `>Save</button>`);
  fs.writeFileSync(p, html);
}

let css = fs.readFileSync("css/layout.css", "utf8");
css += `
/* Compact equal-height editor strip pills */
.keep-bottom-strip { display: flex !important; align-items: center; justify-content: space-between; gap: 4px !important; padding: 4px 6px !important; }
.keep-bottom-strip #btnToggleFormat, .keep-bottom-strip #btnInsertChecklist { flex: 0 0 26px !important; width: 26px !important; height: 26px !important; padding: 0 !important; font-size: 0.78rem !important; border-radius: 5px !important; }
.keep-bottom-strip .block-pill-btn { flex: 1 1 auto !important; width: auto !important; min-width: 0 !important; height: 26px !important; line-height: 24px !important; padding: 0 6px !important; font-size: 0.72rem !important; font-weight: 700 !important; border-radius: 5px !important; white-space: nowrap !important; overflow: visible !important; text-overflow: clip !important; }
.keep-bottom-strip #saveStatus { flex: 0 0 14px !important; font-size: 0.85rem !important; margin-left: 1px !important; }
`;
fs.writeFileSync("css/layout.css", css);

let idx = fs.readFileSync("index.html", "utf8");
if (!idx.includes("window._toggleExploreMenu = function")) {
  idx = idx.replace(/<\/body>/, `<script>
window._toggleExploreMenu = function(e) {
  if (e) { e.preventDefault(); e.stopPropagation(); }
  var pop = document.getElementById("exploreMenuPopover");
  if (!pop) return;
  pop.style.display = (pop.style.display === "block") ? "none" : "block";
};
document.addEventListener("click", function(e) {
  var pop = document.getElementById("exploreMenuPopover");
  if (pop && pop.style.display === "block" && !e.target.closest("#exploreMenuPopover") && !e.target.closest("#btnNavExplore")) {
    pop.style.display = "none";
  }
});
</script>\n</body>`);
  fs.writeFileSync("index.html", idx);
}

let sw = fs.readFileSync("sw.js", "utf8");
sw = sw.replace(/const CACHE_NAME\s*=\s*["'][^"']+["'];/, `const CACHE_NAME = "preachers-bible-sa-v150-s5h-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);

execSync("node --check sw.js");
console.log("✓ Step 5H complete: compact equal-height Save/Title/Subtitle/Paragraph pills + inline Explore handler!");
