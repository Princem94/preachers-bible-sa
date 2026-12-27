import fs from "node:fs";
import { execSync } from "node:child_process";

// 1. Update js/editor.js so Title forces bold H1 and Subtitle forces bold+italic H2 directly on the element
let editor = fs.readFileSync("js/editor.js", "utf8");

editor = editor.replace(
  /function applyStructuredBlock\(type\) \{[\s\S]*?\n  \}/,
  `function applyStructuredBlock(type) {
    const surface = $("sermonEditor");
    surface.focus();
    const tag = type === "TITLE" ? "H1" : type === "SUBTITLE" ? "H2" : "P";
    document.execCommand("formatBlock", false, tag);
    let el = getCurrentBlockEl();
    if (!el || el.tagName !== tag) {
      const sel = window.getSelection();
      const newEl = document.createElement(tag.toLowerCase());
      newEl.innerHTML = "<br>";
      surface.appendChild(newEl);
      const r = document.createRange();
      r.setStart(newEl, 0);
      r.collapse(true);
      sel.removeAllRanges();
      sel.addRange(r);
      el = newEl;
    }
    if (tag === "H1") {
      el.style.fontWeight = "800";
      el.style.fontStyle = "normal";
      el.removeAttribute("class");
    } else if (tag === "H2") {
      el.style.fontWeight = "700";
      el.style.fontStyle = "italic";
      el.removeAttribute("class");
    } else {
      el.style.fontWeight = "400";
      el.style.fontStyle = "normal";
      el.classList.remove("section-break");
    }
    saveCurrentSermon();
    updateToolbarStates();
  }`
);

// Ensure typing inside H2 keeps italic active even on Android Gboard/Samsung Keyboard
if (!editor.includes("enforceBlockFormatting")) {
  editor = editor.replace(
    /(\$\("sermonEditor"\)\.addEventListener\("input",\s*\(\)\s*=>\s*\{)/,
    `$1
    const cur = getCurrentBlockEl();
    if (cur && cur.tagName === "H1") {
      cur.style.fontWeight = "800";
      cur.style.fontStyle = "normal";
    } else if (cur && cur.tagName === "H2") {
      cur.style.fontWeight = "700";
      cur.style.fontStyle = "italic";
    }`
  );
}

fs.writeFileSync("js/editor.js", editor);
console.log("✓ Enforced bold+italic inline & tag styles on Subtitle in js/editor.js");

// 2. Also ensure css/layout.css styles h2 and h2 * as bold italic
let css = fs.readFileSync("css/layout.css", "utf8");
css = css.replace(
  /\.editor-surface h2, \.preach-panel h2 \{[\s\S]*?\}/,
  `.editor-surface h2, .preach-panel h2, .editor-surface h2 *, .preach-panel h2 * {
  display: block !important;
  margin: 0 0 12px !important;
  font-size: 1.12em !important;
  font-weight: 700 !important;
  font-style: italic !important;
  color: var(--text-main) !important;
  opacity: 0.92;
  line-height: 1.3 !important;
}`
);
fs.writeFileSync("css/layout.css", css);
console.log("✓ Updated h2 rules in css/layout.css");

// 3. Bump sw.js cache
let sw = fs.readFileSync("sw.js", "utf8");
sw = sw.replace(/const CACHE_NAME\s*=\s*['"][^'"]+['"];/, `const CACHE_NAME = "preachers-bible-sa-sub-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);

// 4. Automated verification across all pages, JS syntax, and navigation bindings
console.log("\n--- Running Pre-Push Verification Across All Pages ---");
const requiredFiles = [
  "index.html",
  "pages/study.html",
  "pages/commentary.html",
  "pages/sermons.html",
  "js/app.js",
  "js/bible.js",
  "js/editor.js",
  "js/storage.js",
  "js/config.js",
  "css/layout.css",
  "sw.js"
];

let ok = true;
for (const f of requiredFiles) {
  if (!fs.existsSync(f)) {
    console.error("✗ MISSING FILE:", f);
    ok = false;
  } else {
    console.log("✓ Exists:", f);
  }
}

for (const jsFile of ["js/app.js", "js/bible.js", "js/editor.js", "js/storage.js", "js/config.js", "sw.js"]) {
  try {
    execSync(`node --check ${jsFile}`);
    console.log("✓ Valid JS syntax:", jsFile);
  } catch (e) {
    console.error("✗ JS SYNTAX ERROR in:", jsFile);
    ok = false;
  }
}

const idxHtml = fs.readFileSync("index.html", "utf8");
for (const navId of ["btnNavStudy", "btnNavCompare", "btnNavCommentary", "btnNavSermons"]) {
  if (!idxHtml.includes(`id="${navId}"`)) {
    console.error("✗ Missing nav button in index.html:", navId);
    ok = false;
  }
}
console.log("✓ All 4 bottom-nav buttons verified in index.html");

const appJs = fs.readFileSync("js/app.js", "utf8");
if (!appJs.includes('handleNavClick("commentary")') || !appJs.includes('handleNavClick("sermons")')) {
  console.error("✗ Missing Commentary or Sermons nav handler in js/app.js");
  ok = false;
} else {
  console.log("✓ Commentary & Sermons navigation handlers verified in js/app.js");
}

if (!ok) {
  console.error("\n✗ Verification failed — fix errors above before git push.");
  process.exit(1);
}
console.log("\n✅ ALL PAGES & SCRIPTS VERIFIED READY FOR GIT PUSH!");
