import fs from "node:fs";
import { execSync } from "node:child_process";

let app = fs.readFileSync("js/app.js", "utf8");
const marker = 'else if (state.wakeLock) {';
const mIdx = app.indexOf(marker);
if (mIdx === -1) throw new Error("togglePreachingMode end marker not found");
const closeBrace = app.indexOf("}\n", app.indexOf("}", mIdx) + 1);
app = app.slice(0, closeBrace + 2);

const cleanTail = `
function handleNavClick(target) {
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
  } else if (target === "commentary") navigate("commentary");
  else if (target === "sermons") navigate("sermons");
}

$("btnNavStudy").onclick = () => handleNavClick("study");
$("btnNavCompare").onclick = () => handleNavClick("parallel");
$("btnNavCommentary").onclick = () => handleNavClick("commentary");

const navExp = $("btnNavExplore"), expPop = $("exploreMenuPopover");
if (navExp && expPop) {
  navExp.onclick = (e) => {
    e.preventDefault(); e.stopPropagation();
    expPop.style.display = (expPop.style.display === "none" || !expPop.style.display) ? "grid" : "none";
  };
  expPop.querySelectorAll("[data-explore]").forEach(btn => {
    btn.onclick = async (e) => {
      e.stopPropagation(); expPop.style.display = "none";
      const act = btn.dataset.explore;
      if (act === "sermons") handleNavClick("sermons");
      else if (act === "audio") { if (state.currentPage !== "study") await navigate("study"); toggleAudioBibleBar(state); }
      else openExploreModal(act, state, navigate);
    };
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest("#exploreMenuPopover, #btnNavExplore")) expPop.style.display = "none";
  });
}

$("btnTheme").onclick = () => { document.documentElement.dataset.theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; };
$("btnClosePopover").onclick = () => $("versePopover").classList.remove("visible");

let preachFontRem = 1.45, timerTargetSec = 1800, timerSeconds = 1800, timerInterval = null;
const renderTimer = () => { const d = $("timerDisplay"); if (!d) return; const abs = Math.abs(timerSeconds); d.textContent = \`\${timerSeconds < 0 ? "-" : ""}\${String(Math.floor(abs/60)).padStart(2,"0")}:\${String(abs%60).padStart(2,"0")}\`; };
const stopTimer = () => { if (timerInterval) { clearInterval(timerInterval); timerInterval = null; } if ($("btnTimerToggle")) $("btnTimerToggle").textContent = "▶ Start"; };
$("btnPreachMode").onclick = async () => { await togglePreachingMode(); document.querySelectorAll(".preach-only").forEach(el => el.style.display = state.preachingMode ? (el.classList.contains("pulpit-timer-bar") ? "flex" : "inline-block") : "none"); renderTimer(); if (!state.preachingMode) stopTimer(); };
$("btnFontDown").onclick = () => { preachFontRem = Math.max(1.0, +(preachFontRem - 0.15).toFixed(2)); if ($("sermonEditor")) $("sermonEditor").style.fontSize = \`\${preachFontRem}rem\`; };
$("btnFontUp").onclick = () => { preachFontRem = Math.min(2.6, +(preachFontRem + 0.15).toFixed(2)); if ($("sermonEditor")) $("sermonEditor").style.fontSize = \`\${preachFontRem}rem\`; };
$("selTimerPreset").onchange = (e) => { stopTimer(); timerTargetSec = timerSeconds = Number(e.target.value); renderTimer(); };
$("btnTimerToggle").onclick = () => { if (timerInterval) stopTimer(); else { $("btnTimerToggle").textContent = "⏸ Pause"; timerInterval = setInterval(() => { timerSeconds += timerTargetSec === 0 ? 1 : -1; renderTimer(); }, 1000); } };
$("btnTimerReset").onclick = () => { stopTimer(); timerSeconds = timerTargetSec; renderTimer(); };

window.openCommentaryFor = (commId) => { if (commId) state.commentaryId = commId; navigate("commentary"); };
if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
loadSermons(state);
const initHash = window.location.hash.replace("#", "");
navigate(["sermons", "commentary"].includes(initHash) ? initHash : "study");
initBibleAiDrawer(state, () => document.getElementById("sermonEditor"));
initVerseHighlighter(state);
`;

fs.writeFileSync("js/app.js", app + cleanTail);
let sw = fs.readFileSync("sw.js", "utf8");
sw = sw.replace(/const CACHE_NAME\s*=\s*["'][^"']+["'];/, `const CACHE_NAME = "preachers-bible-sa-v150-s5e-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);

["js/app.js", "js/explore.js", "sw.js"].forEach(f => execSync(`node --check ${f}`));
console.log("✓ Step 5E complete & verified: js/app.js cleanly rebuilt!");
