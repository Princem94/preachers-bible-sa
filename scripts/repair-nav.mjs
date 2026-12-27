import fs from "node:fs";

// 1. Ensure pages/sermons.html exists
if (!fs.existsSync("pages/sermons.html") && fs.existsSync("pages/sermoms.html")) {
  fs.copyFileSync("pages/sermoms.html", "pages/sermons.html");
}

// 2. Make bottom-nav items in index.html rock-solid with explicit hash links + IDs
let idx = fs.readFileSync("index.html", "utf8");
idx = idx.replace(
  /<nav class="bottom-nav"[\s\S]*?<\/nav>/,
  `<nav class="bottom-nav">
    <a href="./index.html#study" id="btnNavStudy" class="nav-item active" style="text-decoration:none;">
      <span class="nav-icon" style="pointer-events:none;">📖</span><span style="pointer-events:none;">Study</span>
    </a>
    <a href="./index.html#parallel" id="btnNavCompare" class="nav-item" style="text-decoration:none;">
      <span class="nav-icon" style="pointer-events:none;">⇄</span><span style="pointer-events:none;">Parallel</span>
    </a>
    <a href="./index.html#commentary" id="btnNavCommentary" class="nav-item" style="text-decoration:none;">
      <span class="nav-icon" style="pointer-events:none;">📜</span><span style="pointer-events:none;">Commentary</span>
    </a>
    <a href="./index.html#sermons" id="btnNavSermons" class="nav-item" style="text-decoration:none;">
      <span class="nav-icon" style="pointer-events:none;">📑</span><span style="pointer-events:none;">Sermons</span>
    </a>
  </nav>`
);
fs.writeFileSync("index.html", idx);
console.log("✓ Updated bottom-nav links in index.html");

// 3. Cleanly bind Study, Parallel, Commentary, and Sermons handlers + hash routing in js/app.js
let app = fs.readFileSync("js/app.js", "utf8");

// Remove old nav bindings & hashchange listener to replace cleanly
app = app.replace(/\$\("btnNavStudy"\)\.onclick[\s\S]*?navigate\(\["#sermons"[^\n]+\);/, "");
app = app.replace(/\$\("btnNavStudy"\)\.onclick[\s\S]*?navigate\(window\.location\.hash[^\n]+\);/, "");

const cleanNavBlock = `
$("btnNavStudy").onclick = async (e) => {
  e.preventDefault();
  state.compareMode = false;
  if (state.currentPage !== "study") await navigate("study");
  else if (state.bibleControls) state.bibleControls.renderBible();
  syncNavState();
};

$("btnNavCompare").onclick = async (e) => {
  e.preventDefault();
  state.compareMode = !state.compareMode;
  if (state.currentPage !== "study") await navigate("study");
  else if (state.bibleControls) state.bibleControls.renderBible();
  if (state.compareMode && $("pickerDrawer")) $("pickerDrawer").classList.remove("collapsed");
  syncNavState();
};

$("btnNavCommentary").onclick = (e) => {
  e.preventDefault();
  navigate("commentary");
};

$("btnNavSermons").onclick = (e) => {
  e.preventDefault();
  navigate("sermons");
};

$("btnTheme").onclick = () => {
  document.documentElement.dataset.theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
};
$("btnPreachMode").onclick = togglePreachingMode;
$("btnClosePopover").onclick = () => $("versePopover").classList.remove("visible");

window.addEventListener("hashchange", () => {
  const target = window.location.hash.replace("#", "");
  if (target === "parallel") {
    state.compareMode = true;
    navigate("study");
  } else if ((target === "study" || target === "sermons" || target === "commentary") && target !== state.currentPage) {
    navigate(target);
  }
});

loadSermons(state);
const initHash = window.location.hash.replace("#", "");
navigate(["sermons", "commentary"].includes(initHash) ? initHash : "study");
`;

// Insert cleanNavBlock right before `let preachFontRem`
app = app.replace(/(let preachFontRem\s*=)/, `${cleanNavBlock}\n\n$1`);

// Ensure navigate() has explicit ./pages/${page}.html fetch and commentary branch
app = app.replace(/fetch\([`'"]\.\/pages\/\$\{page\}\.html[`'"]\)/g, 'fetch(`./pages/${page}.html`)');

fs.writeFileSync("js/app.js", app);
console.log("✓ Rewired navigation & hash routing in js/app.js");

// 4. Bump sw.js cache so browser loads updated index.html & js/app.js immediately
let sw = fs.readFileSync("sw.js", "utf8");
sw = sw.replace(/const CACHE_NAME\s*=\s*['"][^'"]+['"];/, `const CACHE_NAME = "preachers-bible-sa-nav-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);
console.log("✓ Bumped sw.js cache version");
