import fs from "node:fs";
import { execSync } from "node:child_process";

// 1. Clean up temporary selectionSermonBar from index.html
let idx = fs.readFileSync("index.html", "utf8");
idx = idx.replace(/<div id="selectionSermonBar"[\s\S]*?<\/div>\s*/g, "");
fs.writeFileSync("index.html", idx);
console.log("✓ Removed temporary selection bar from index.html");

// 2. Add sticky/fixed floating style for + Send to Sermon on Commentary page in css/layout.css
let css = fs.readFileSync("css/layout.css", "utf8");
css = css.replace(/\/\* Floating Commentary Send-to-Sermon button \*\/[\s\S]*$/, "");
css += `
/* Floating Commentary Send-to-Sermon button */
.comm-floating-send {
  position: fixed !important;
  right: 16px !important;
  bottom: 72px !important;
  z-index: 940 !important;
  background: var(--accent, #2c1e38) !important;
  color: #fff !important;
  border: 1.5px solid var(--accent-gold, #c9a24b) !important;
  border-radius: 999px !important;
  padding: 10px 18px !important;
  font-size: 0.85rem !important;
  font-weight: 700 !important;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.35) !important;
  cursor: pointer !important;
}
.comm-floating-send:active {
  transform: scale(0.97);
}
`;
fs.writeFileSync("css/layout.css", css);
console.log("✓ Added fixed floating button style to css/layout.css");

// 3. Update js/app.js: remove old initSelectionToSermon and make the existing + Send to Sermon button float & capture any highlighted text
let app = fs.readFileSync("js/app.js", "utf8");
app = app.replace(/function initSelectionToSermon\(\)[\s\S]*?initSelectionToSermon\(\);\s*/g, "");

// Upgrade the existing btnSendCommToSermon / "+ Send to Sermon" handler in renderFullComm()
if (app.includes("btnSendCommToSermon")) {
  app = app.replace(
    /(\$\("btnSendCommToSermon"\)\.onclick\s*=\s*async\s*\(\)\s*=>\s*\{)/,
    `const sendBtn = $("btnSendCommToSermon");
    sendBtn.classList.add("comm-floating-send");
    sendBtn.onclick = async () => {
      const selObj = window.getSelection();
      const highlighted = selObj ? selObj.toString().replace(/\\s+/g, " ").trim() : "";`
  );
  // If highlighted text exists, insert that excerpt instead of full text
  app = app.replace(
    /(const textToSend\s*=\s*)([^;]+);/,
    `$1highlighted.length >= 3 ? highlighted : ($2);`
  );
} else {
  // Fallback: attach floating class & smart selection-aware click to any "+ Send to Sermon" button inside #fullCommContent
  app = app.replace(
    /(renderFullComm[\s\S]*?)(\n\s*\})/,
    `$1
    const existingSend = document.querySelector("#fullCommContent button");
    if (existingSend && existingSend.textContent.includes("Send to Sermon")) {
      existingSend.classList.add("comm-floating-send");
      const origClick = existingSend.onclick;
      existingSend.onclick = async (e) => {
        const selObj = window.getSelection();
        const highlighted = selObj ? selObj.toString().replace(/\\s+/g, " ").trim() : "";
        if (highlighted.length >= 3) {
          selObj.removeAllRanges();
          const author = $("fullCommSelect")?.selectedOptions[0]?.textContent.split("—")[0].trim() || "Commentary";
          const book = $("fullCommBook")?.value || state.book || "";
          const ch = $("fullCommChapter")?.value || state.chapter || "";
          if (state.currentPage !== "study") await navigate("study");
          setTimeout(() => {
            const editor = $("sermonEditor");
            if (!editor) return;
            editor.focus();
            const bq = document.createElement("blockquote");
            bq.innerHTML = \`"\${highlighted}" — <strong>\${author} • \${book} \${ch}</strong>\`;
            const p = document.createElement("p");
            p.innerHTML = "<br>";
            editor.appendChild(bq);
            editor.appendChild(p);
            editor.dispatchEvent(new Event("input", { bubbles: true }));
            p.scrollIntoView({ behavior: "smooth", block: "nearest" });
          }, 80);
          return;
        }
        if (origClick) origClick.call(existingSend, e);
      };
    }$2`
  );
}

// Also track active selection before Android clears it on button tap
if (!app.includes("window._lastCommHighlight")) {
  app += `
window._lastCommHighlight = "";
document.addEventListener("selectionchange", () => {
  const s = window.getSelection();
  const txt = s && !s.isCollapsed ? s.toString().replace(/\\s+/g, " ").trim() : "";
  if (txt.length >= 3) window._lastCommHighlight = txt;
});
`;
}
app = app.replace(/highlighted\.length >= 3/g, "(highlighted || window._lastCommHighlight).length >= 3");
app = app.replace(/highlighted\s*:/g, "(highlighted || window._lastCommHighlight) :");
app = app.replace(/\$\{highlighted\}/g, "${highlighted || window._lastCommHighlight}");

fs.writeFileSync("js/app.js", app);
console.log("✓ Upgraded + Send to Sermon to a fixed floater with highlight support in js/app.js");

// 4. Bump sw.js cache
let sw = fs.readFileSync("sw.js", "utf8");
sw = sw.replace(/const CACHE_NAME\s*=\s*['"][^'"]+['"];/, `const CACHE_NAME = "preachers-bible-sa-float-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);
console.log("✓ Bumped sw.js cache");

// 5. Verify all pages & JS syntax before commit/push
console.log("\n--- Verifying All Pages & JS Files ---");
for (const f of ["index.html", "pages/study.html", "pages/commentary.html", "pages/sermons.html", "css/layout.css", "sw.js"]) {
  if (!fs.existsSync(f)) throw new Error("Missing file: " + f);
  console.log("✓ Exists:", f);
}
for (const jsFile of fs.readdirSync("js").filter(f => f.endsWith(".js")).map(f => "js/" + f).concat(["sw.js"])) {
  execSync(`node --check ${jsFile}`);
  console.log("✓ Valid JS:", jsFile);
}
console.log("\n✅ ALL PAGES & SCRIPTS VERIFIED!");
