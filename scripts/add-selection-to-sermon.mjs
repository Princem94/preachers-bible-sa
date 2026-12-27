import fs from "node:fs";
import { execSync } from "node:child_process";

// 1. Add floating selection action pill to index.html
let idx = fs.readFileSync("index.html", "utf8");
if (!idx.includes("selectionSermonBar")) {
  idx = idx.replace(
    /(<nav class="bottom-nav")/,
    `<div id="selectionSermonBar" style="display:none; position:fixed; bottom:68px; left:50%; transform:translateX(-50%); z-index:980; background:var(--accent, #2c1e38); color:#fff; padding:8px 16px; border-radius:999px; box-shadow:0 6px 20px rgba(0,0,0,0.35); border:1.5px solid var(--accent-gold, #c9a24b); align-items:center; gap:10px; max-width:92vw;">
    <span id="selectionPreviewText" style="font-size:0.78rem; opacity:0.9; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:48vw;"></span>
    <button type="button" id="btnSelectionToSermon" style="background:var(--accent-gold, #c9a24b); color:#1a1220; border:none; border-radius:999px; padding:5px 12px; font-weight:700; font-size:0.8rem; white-space:nowrap; cursor:pointer;">+ Add to Sermon</button>
  </div>\n  $1`
  );
  fs.writeFileSync("index.html", idx);
  console.log("✓ Added floating #selectionSermonBar to index.html");
}

// 2. Wire selection detection & insertion into js/app.js
let app = fs.readFileSync("js/app.js", "utf8");
if (!app.includes("initSelectionToSermon")) {
  const selectionLogic = `
function initSelectionToSermon() {
  const bar = $("selectionSermonBar");
  const preview = $("selectionPreviewText");
  const btn = $("btnSelectionToSermon");
  if (!bar || !btn) return;

  let cachedText = "";
  let cachedSource = "";

  function getSelectionContext(node) {
    const el = node && node.nodeType === 3 ? node.parentElement : node;
    if (!el) return null;
    if (el.closest("#sermonEditor, .sermon-meta-panel, input, textarea, select")) return null;

    if (el.closest("#fullCommContent, .comm-page")) {
      const selComm = $("fullCommSelect");
      const author = selComm && selComm.selectedOptions[0] ? selComm.selectedOptions[0].textContent.split("—")[0].trim() : "Commentary";
      const book = $("fullCommBook")?.value || state.book || "";
      const ch = $("fullCommChapter")?.value || state.chapter || "";
      return \`\${author} • \${book} \${ch}\`.trim();
    }

    if (el.closest("#commentaryDrawer")) {
      const selComm = $("commentarySelect");
      const author = selComm && selComm.selectedOptions[0] ? selComm.selectedOptions[0].textContent.split("—")[0].trim() : "Commentary";
      return \`\${author} • \${state.book} \${state.chapter}\`.trim();
    }

    if (el.closest("#bibleReader, .bible-pane, .verse-item")) {
      return \`\${state.book} \${state.chapter} (\${state.version || "ESV"})\`.trim();
    }

    return null;
  }

  function checkSelection() {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) {
      bar.style.display = "none";
      return;
    }
    const text = sel.toString().replace(/\\s+/g, " ").trim();
    if (text.length < 3) {
      bar.style.display = "none";
      return;
    }
    const source = getSelectionContext(sel.anchorNode) || getSelectionContext(sel.focusNode);
    if (!source) {
      bar.style.display = "none";
      return;
    }
    cachedText = text;
    cachedSource = source;
    if (preview) preview.textContent = \`"\${text.slice(0, 36)}\${text.length > 36 ? "…" : ""}"\`;
    bar.style.display = "flex";
  }

  document.addEventListener("selectionchange", () => {
    clearTimeout(window._selTimer);
    window._selTimer = setTimeout(checkSelection, 140);
  });

  btn.onmousedown = e => e.preventDefault();
  btn.onclick = async () => {
    if (!cachedText) return;
    const quote = cachedText;
    const src = cachedSource;
    bar.style.display = "none";
    window.getSelection()?.removeAllRanges();

    if (state.currentPage !== "study") {
      await navigate("study");
    }
    setTimeout(() => {
      const editor = $("sermonEditor");
      if (!editor) return;
      editor.focus();
      const bq = document.createElement("blockquote");
      bq.innerHTML = \`"\${quote}" — <strong>\${src}</strong>\`;
      const p = document.createElement("p");
      p.innerHTML = "<br>";
      editor.appendChild(bq);
      editor.appendChild(p);
      editor.dispatchEvent(new Event("input", { bubbles: true }));
      p.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 80);
  };
}
initSelectionToSermon();
`;
  app = app + "\n" + selectionLogic;
  fs.writeFileSync("js/app.js", app);
  console.log("✓ Wired highlight-to-sermon handler in js/app.js");
}

// 3. Bump sw.js cache
let sw = fs.readFileSync("sw.js", "utf8");
sw = sw.replace(/const CACHE_NAME\s*=\s*['"][^'"]+['"];/, `const CACHE_NAME = "preachers-bible-sa-sel-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);
console.log("✓ Bumped sw.js cache");

// 4. Verify all pages & JS files before commit
console.log("\n--- Verifying All Pages & JS Files ---");
for (const f of ["index.html", "pages/study.html", "pages/commentary.html", "pages/sermons.html", "css/layout.css", "sw.js"]) {
  if (!fs.existsSync(f)) throw new Error("Missing file: " + f);
  console.log("✓ Exists:", f);
}
for (const jsFile of fs.readdirSync("js").filter(f => f.endsWith(".js")).map(f => "js/" + f).concat(["sw.js"])) {
  execSync(`node --check ${jsFile}`);
  console.log("✓ Valid JS:", jsFile);
}
console.log("\n✅ ALL CHECKS PASSED!");
