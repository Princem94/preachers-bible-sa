import fs from "node:fs";
import { execSync } from "node:child_process";

let app = fs.readFileSync("js/app.js", "utf8");

// Replace broken section from handleNavClick / btnNavStudy down to `let preachFontRem`
const navAndBoot = `function handleNavClick(target) {
  if (document.body.classList.contains("preaching-mode")) togglePreachingMode();
  if (target === "study") {
    state.compareMode = false;
    if (state.currentPage !== "study") navigate("study");
    else if (state.bibleControls) state.bibleControls.renderBible();
    syncNavState();
  } else if (target === "parallel") {
    state.compareMode = !state.compareMode;
    if (state.currentPage !== "study") navigate("study");
    else if (state.bibleControls) state.bibleControls.renderBible();
    if (state.compareMode && $("pickerDrawer")) $("pickerDrawer").classList.remove("collapsed");
    syncNavState();
  } else if (target === "commentary") {
    navigate("commentary");
  } else if (target === "sermons") {
    navigate("sermons");
  }
}

$("btnNavStudy").onclick = () => handleNavClick("study");
$("btnNavCompare").onclick = () => handleNavClick("parallel");
$("btnNavCommentary").onclick = () => handleNavClick("commentary");

const navExp = document.getElementById("btnNavExplore");
const expPop = document.getElementById("exploreMenuPopover");
if (navExp && expPop) {
  navExp.onclick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    expPop.style.display = (expPop.style.display === "none" || !expPop.style.display) ? "grid" : "none";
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

$("btnTheme").onclick = () => {
  document.documentElement.dataset.theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
};
$("btnPreachMode").onclick = togglePreachingMode;
$("btnClosePopover").onclick = () => $("versePopover").classList.remove("visible");

loadSermons(state);
const initHash = window.location.hash.replace("#", "");
navigate(["sermons", "commentary"].includes(initHash) ? initHash : "study");

`;

app = app.replace(/function handleNavClick[\s\S]*?(?=let preachFontRem\s*=)/, navAndBoot);
fs.writeFileSync("js/app.js", app);

let sw = fs.readFileSync("sw.js", "utf8");
sw = sw.replace(/const CACHE_NAME\s*=\s*["'][^"']+["'];/, `const CACHE_NAME = "preachers-bible-sa-v150-s5d-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);

["js/app.js", "js/explore.js", "sw.js"].forEach(f => execSync(`node --check ${f}`));
if (!app.includes('navigate(["sermons", "commentary"]')) throw new Error("Boot navigate missing!");
console.log("✓ Step 5D complete & verified: Study, Parallel, Commentary, Explore & boot navigate restored!");
