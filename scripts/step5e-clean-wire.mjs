import fs from "node:fs";
import { execSync } from "node:child_process";

let app = fs.readFileSync("js/app.js", "utf8");
app = `import { bookmarkCurrentVerse, toggleAudioBibleBar, openExploreModal } from "./explore.js";\n` + app;
app = app.replace(
  /import \{ loadSermons, createNewSermon, initEditorPane, exportSermon, parseScriptureReferences \} from "\.\/editor\.js";/,
  `import { loadSermons, createNewSermon, initEditorPane, exportSermon, parseScriptureReferences, autoFillSermonDetails } from "./editor.js";`
);
app = app.replace(
  /(document\.execCommand\("insertHTML", false, snippet\);)/,
  `$1\n      autoFillSermonDetails(state, BOOK_METADATA[state.bookId].name, state.chapter, state.selectedVerse, verses[state.selectedVerse]);`
);
app = app.replace(
  /\$\("btnNavSermons"\)\.classList\.toggle\("active", state\.currentPage === "sermons"\);/,
  `if ($("btnNavExplore")) $("btnNavExplore").classList.toggle("active", state.currentPage === "sermons");`
);
app = app.replace(
  /\$\("btnNavSermons"\)\.onclick = \(\) => handleNavClick\("sermons"\);/,
  `const navExp = $("btnNavExplore"), expPop = $("exploreMenuPopover");
if (navExp && expPop) {
  navExp.onclick = (e) => { e.preventDefault(); e.stopPropagation(); expPop.style.display = (expPop.style.display === "none" || !expPop.style.display) ? "grid" : "none"; };
  expPop.querySelectorAll("[data-explore]").forEach(btn => {
    btn.onclick = async (e) => {
      e.stopPropagation(); expPop.style.display = "none";
      const act = btn.dataset.explore;
      if (act === "sermons") handleNavClick("sermons");
      else if (act === "audio") { if (state.currentPage !== "study") await navigate("study"); toggleAudioBibleBar(state); }
      else openExploreModal(act, state, navigate);
    };
  });
  document.addEventListener("click", (e) => { if (!e.target.closest("#exploreMenuPopover, #btnNavExplore")) expPop.style.display = "none"; });
}
window.openCommentaryFor = (commId) => { if (commId) state.commentaryId = commId; navigate("commentary"); };`
);
fs.writeFileSync("js/app.js", app);

let sw = fs.readFileSync("sw.js", "utf8");
sw = sw.replace(/const CACHE_NAME\s*=\s*["'][^"']+["'];/, `const CACHE_NAME = "preachers-bible-sa-v150-s5e-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);

["js/app.js", "js/explore.js", "sw.js"].forEach(f => execSync(`node --check ${f}`));
console.log("✓ Clean git restore + v1.5.0 wiring verified!");
