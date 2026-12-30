import fs from "node:fs";
import { execSync } from "node:child_process";

// 1. Ensure sw.js claims clients immediately on update
let sw = fs.readFileSync("sw.js", "utf8");
sw = sw.replace(/const CACHE_NAME\s*=\s*["'][^"']+["'];/, `const CACHE_NAME = "preachers-bible-sa-v150-live-${Date.now()}";`);
if (!sw.includes("self.skipWaiting()")) {
  sw = sw.replace(/self\.addEventListener\("install",\s*e\s*=>\s*\{/, `self.addEventListener("install", e => { self.skipWaiting();`);
  sw = sw.replace(/self\.addEventListener\("activate",\s*e\s*=>\s*\{/, `self.addEventListener("activate", e => { self.clients.claim();`);
}
fs.writeFileSync("sw.js", sw);

// 2. Ensure index.html has #exploreMenuPopover at z-index:9999 and unregisters stale SW on localhost
let idx = fs.readFileSync("index.html", "utf8");
idx = idx.replace(/<div id="exploreMenuPopover"[\s\S]*?<\/div>\s*<\/div>/, "");
idx = idx.replace(/(<nav class="bottom-nav")/, `<div id="exploreMenuPopover" class="explore-pill-menu hide-in-preach" style="display:none;z-index:9999;">
    <div class="explore-sheet-head"><span>EXPLORE</span></div>
    <div class="explore-sheet-grid">
      <button type="button" data-explore="sermons">📑 Sermons</button>
      <button type="button" data-explore="audio">🎧 Audio Bible</button>
      <button type="button" data-explore="theology">🏛️ Theology</button>
      <button type="button" data-explore="quotes">🔖 Bible Quotes</button>
    </div>
  </div>\n  $1`);
idx = idx.replace(/<script>\s*window\._toggleExploreMenu[\s\S]*?<\/script>/, `<script>
if ("serviceWorker" in navigator && location.hostname === "127.0.0.1") {
  navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister()));
}
window._toggleExploreMenu = function(e) {
  if (e) { e.preventDefault(); e.stopPropagation(); }
  var pop = document.getElementById("exploreMenuPopover");
  if (pop) pop.style.display = (pop.style.display === "block") ? "none" : "block";
};
document.addEventListener("click", function(e) {
  var pop = document.getElementById("exploreMenuPopover");
  if (pop && pop.style.display === "block" && !e.target.closest("#exploreMenuPopover") && !e.target.closest("#btnNavExplore")) pop.style.display = "none";
});
</script>`);
fs.writeFileSync("index.html", idx);

// 3. Remove legacy prefilled starter sermon if still in localStorage load
let ed = fs.readFileSync("js/editor.js", "utf8");
ed = ed.replace(/state\.sermons = JSON\.parse\(raw\);/, `state.sermons = JSON.parse(raw).filter(s => s.title !== "The New Birth & God's Love");`);
fs.writeFileSync("js/editor.js", ed);

["sw.js", "js/editor.js"].forEach(f => execSync(`node --check ${f}`));
console.log("✓ Step 5I complete: localhost SW cleared, Explore sheet elevated to z-index:9999!");
