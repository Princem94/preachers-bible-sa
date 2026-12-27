import fs from "node:fs";
import { execSync } from "node:child_process";

// 1. Place "+ Add to Sermon" right beside static "Open in Study" in pages/commentary.html
let commHtml = fs.readFileSync("pages/commentary.html", "utf8");
if (!commHtml.includes("btnHeaderAddToSermon")) {
  commHtml = commHtml.replace(
    /(<button[^>]*id="btnCommOpenInStudy"[^>]*>[\s\S]*?<\/button>)/,
    `<div style="display:flex; gap:6px; align-items:center; flex-shrink:0;">
      <button type="button" id="btnHeaderAddToSermon" class="pill-btn" style="background:var(--accent, #2c1e38); color:#fff; border:1.5px solid var(--accent-gold, #c9a24b); font-weight:700; padding:6px 10px; border-radius:8px; font-size:0.78rem; white-space:nowrap; cursor:pointer;">+ Add to Sermon</button>
      $1
    </div>`
  );
  fs.writeFileSync("pages/commentary.html", commHtml);
  console.log("✓ Added + Add to Sermon next to Open in Study in pages/commentary.html");
}

// 2. Wire btnHeaderAddToSermon in js/app.js (and remove redundant scrolling + Send to Sermon button inside cards)
let app = fs.readFileSync("js/app.js", "utf8");

// Remove the scrolling + Send to Sermon button markup inside renderFullComm()
app = app.replace(/<button[^>]*class="[^"]*send-comm-btn[^"]*"[^>]*>[\s\S]*?<\/button>/g, "");
app = app.replace(/<button[^>]*>\s*\+\s*Send to Sermon\s*<\/button>/g, "");

if (!app.includes("btnHeaderAddToSermon")) {
  app = app.replace(
    /(\$\("btnCommOpenInStudy"\)\.onclick\s*=\s*[^;]+;)/,
    `$1
  if ($("btnHeaderAddToSermon")) {
    $("btnHeaderAddToSermon").onmousedown = e => e.preventDefault();
    $("btnHeaderAddToSermon").onclick = async () => {
      const selObj = window.getSelection();
      const liveSel = selObj && !selObj.isCollapsed ? selObj.toString().replace(/\\s+/g, " ").trim() : "";
      const chosenText = (liveSel.length >= 3 ? liveSel : (window._lastCommHighlight || "")).trim();

      const author = $("fullCommSelect")?.selectedOptions[0]?.textContent.split("—")[0].trim() || "Commentary";
      const book = $("fullCommBook")?.value || state.book || "";
      const ch = $("fullCommChapter")?.value || state.chapter || "";

      let quote = chosenText;
      if (!quote) {
        const firstBlock = document.querySelector("#fullCommContent .comm-verse-body, #fullCommContent p");
        quote = firstBlock ? firstBlock.textContent.replace(/\\s+/g, " ").trim() : "";
      }
      if (!quote) return;

      window._lastCommHighlight = "";
      if (selObj) selObj.removeAllRanges();

      if (state.currentPage !== "study") await navigate("study");
      setTimeout(() => {
        const editor = $("sermonEditor");
        if (!editor) return;
        editor.focus();
        const bq = document.createElement("blockquote");
        bq.innerHTML = \`"\${quote}" — <strong>\${author} • \${book} \${ch}</strong>\`;
        const p = document.createElement("p");
        p.innerHTML = "<br>";
        editor.appendChild(bq);
        editor.appendChild(p);
        editor.dispatchEvent(new Event("input", { bubbles: true }));
        p.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }, 80);
    };
  }`
  );
  fs.writeFileSync("js/app.js", app);
  console.log("✓ Wired static header + Add to Sermon button in js/app.js");
}

// 3. Bump sw.js cache
let sw = fs.readFileSync("sw.js", "utf8");
sw = sw.replace(/const CACHE_NAME\s*=\s*['"][^'"]+['"];/, `const CACHE_NAME = "preachers-bible-sa-hdr-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);
console.log("✓ Bumped sw.js cache");

// 4. Verify all pages & JS files before commit/push
for (const f of ["index.html", "pages/study.html", "pages/commentary.html", "pages/sermons.html", "css/layout.css", "sw.js"]) {
  if (!fs.existsSync(f)) throw new Error("Missing file: " + f);
}
for (const jsFile of fs.readdirSync("js").filter(f => f.endsWith(".js")).map(f => "js/" + f).concat(["sw.js"])) {
  execSync(`node --check ${jsFile}`);
}
console.log("✅ ALL PAGES & JS VERIFIED!");
