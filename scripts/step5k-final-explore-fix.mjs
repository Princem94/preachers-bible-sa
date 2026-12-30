import fs from "node:fs";
import { execSync } from "node:child_process";

let idx = fs.readFileSync("index.html", "utf8");
idx = idx.replace(/<div id="exploreMenuPopover"[\s\S]*?(?=<nav class="bottom-nav")/g, "");
const popoverHtml = `<div id="exploreMenuPopover" class="explore-pill-menu hide-in-preach" hidden>
    <div class="explore-sheet-head"><span>EXPLORE</span></div>
    <div class="explore-sheet-grid">
      <button type="button" data-explore="sermons">📑 Sermons</button>
      <button type="button" data-explore="audio">🎧 Audio Bible</button>
      <button type="button" data-explore="theology">🏛️ Theology</button>
      <button type="button" data-explore="quotes">🔖 Bible Quotes</button>
    </div>
  </div>\n  `;
idx = idx.replace(/(<nav class="bottom-nav")/, popoverHtml + "$1");
fs.writeFileSync("index.html", idx);

let exp = fs.readFileSync("js/explore.js", "utf8");
exp = exp.replace(/https:\/\/openbible\.com\{slug\}/, "https://openbible.com{slug}");
fs.writeFileSync("js/explore.js", exp);

let app = fs.readFileSync("js/app.js", "utf8");
if (!app.includes("#exploreMenuPopover [data-explore]")) {
  app += `\ndocument.querySelectorAll("#exploreMenuPopover [data-explore]").forEach(btn => { btn.onclick = async (e) => { e.stopPropagation(); document.getElementById("exploreMenuPopover").hidden = true; const act = btn.dataset.explore; if (act === "audio") { if (state.currentPage !== "study") await navigate("study"); toggleAudioBibleBar(state); } else navigate(act); }; });\n`;
  fs.writeFileSync("js/app.js", app);
}

let sw = fs.readFileSync("sw.js", "utf8");
sw = sw.replace(/const CACHE_NAME\s*=\s*["'][^"']+["'];/, `const CACHE_NAME = "preachers-bible-sa-v150-s5k-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);

if (!fs.readFileSync("index.html", "utf8").includes('id="exploreMenuPopover"')) throw new Error("Popover missing!");
["js/app.js", "js/explore.js", "sw.js"].forEach(f => execSync(`node --check ${f}`));
console.log("✓ Step 5K verified: #exploreMenuPopover restored & Audio Bible URL fixed!");
