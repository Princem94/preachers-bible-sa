import fs from "node:fs";
import { execSync } from "node:child_process";

let idx = fs.readFileSync("index.html", "utf8");
// Strip any duplicate or broken exploreMenuPopover blocks
idx = idx.replace(/<div id="exploreMenuPopover"[\s\S]*?(?=<nav class="bottom-nav")/g, "");
// Guarantee #exploreMenuPopover sits immediately before <nav class="bottom-nav"
idx = idx.replace(/(<nav class="bottom-nav")/, `<div id="exploreMenuPopover" class="explore-pill-menu hide-in-preach" hidden>
    <div class="explore-sheet-head"><span>EXPLORE</span></div>
    <div class="explore-sheet-grid">
      <button type="button" data-explore="sermons">📑 Sermons</button>
      <button type="button" data-explore="audio">🎧 Audio Bible</button>
      <button type="button" data-explore="theology">🏛️ Theology</button>
      <button type="button" data-explore="quotes">🔖 Bible Quotes</button>
    </div>
  </div>\n  $1`);

// Guarantee the 4th nav item is a <button> with onclick="window._toggleExploreMenu(event)"
idx = idx.replace(/<a[^>]*id="btnNav(?:Explore|Sermons)"[^>]*>[\s\S]*?<\/a>|<button[^>]*id="btnNav(?:Explore|Sermons)"[^>]*>[\s\S]*?<\/button>/,
  `<button type="button" id="btnNavExplore" class="nav-item" onclick="window._toggleExploreMenu(event)"><span class="nav-icon" style="pointer-events:none;">🧭</span><span style="pointer-events:none;">Explore</span></button>`);

// Toggle the HTML `hidden` attribute (cannot be overridden by CSS display rules!)
idx = idx.replace(/window\._toggleExploreMenu\s*=\s*function[\s\S]*?<\/script>/, `window._toggleExploreMenu = function(e) {
  if (e) { e.preventDefault(); e.stopPropagation(); }
  var pop = document.getElementById("exploreMenuPopover");
  if (!pop) return;
  pop.hidden = !pop.hidden;
};
document.addEventListener("click", function(e) {
  var pop = document.getElementById("exploreMenuPopover");
  if (pop && !pop.hidden && !e.target.closest("#exploreMenuPopover") && !e.target.closest("#btnNavExplore")) pop.hidden = true;
});
</script>`);
fs.writeFileSync("index.html", idx);

let css = fs.readFileSync("css/layout.css", "utf8");
css += `
#exploreMenuPopover[hidden] { display: none !important; }
#exploreMenuPopover:not([hidden]) { display: block !important; z-index: 2147483647 !important; }
#btnPreachMode { background: #153451 !important; color: #ffffff !important; border: 1.5px solid #d41a1a !important; font-weight: 700 !important; box-shadow: 0 2px 8px rgba(21,52,81,0.35); }
body.preaching-mode #btnPreachMode { background: #d41a1a !important; border-color: #ffffff !important; }
`;
fs.writeFileSync("css/layout.css", css);

console.log("--- Bottom Nav Snippet ---");
console.log(idx.slice(idx.indexOf("exploreMenuPopover") - 20, idx.indexOf("</nav>") + 6));
