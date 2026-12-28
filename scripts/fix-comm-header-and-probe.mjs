import fs from "node:fs";
import { execSync } from "node:child_process";

// 1. Add "+ Add to Sermon" right next to static "Open in Study" (#btnCommJumpToBible) in pages/commentary.html
let commHtml = fs.readFileSync("pages/commentary.html", "utf8");
if (!commHtml.includes("btnHeaderAddToSermon")) {
  commHtml = commHtml.replace(
    /(<button[^>]*id="btnCommJumpToBible"[^>]*>[\s\S]*?<\/button>)/,
    `<div style="display:flex; gap:6px; align-items:center; flex-shrink:0;">
      <button type="button" id="btnHeaderAddToSermon" style="background:var(--accent, #2c1e38); color:#fff; border:1.5px solid var(--accent-gold, #c9a24b); font-weight:700; padding:6px 10px; border-radius:8px; font-size:0.78rem; white-space:nowrap; cursor:pointer;">+ Add to Sermon</button>
      $1
    </div>`
  );
  fs.writeFileSync("pages/commentary.html", commHtml);
  console.log("✓ Added + Add to Sermon next to Open in Study in pages/commentary.html");
}

// 2. Clean broken duplicate block in js/app.js & wire #btnHeaderAddToSermon cleanly
let app = fs.readFileSync("js/app.js", "utf8");

// Remove the broken #fullCommContent snippet inside renderFullComm()
app = app.replace(
  /const existingSend = document\.querySelector\("#fullCommContent button"\);[\s\S]*?if \(origClick\) origClick\.call\(existingSend, e\);\s*\};\s*\}/g,
  ""
);

if (!app.includes("btnHeaderAddToSermon")) {
  app = app.replace(
    /(\$\("btnCommJumpToBible"\)\.onclick\s*=\s*\(\)\s*=>\s*navigate\("study"\);)/,
    `$1
  if ($("btnHeaderAddToSermon")) {
    $("btnHeaderAddToSermon").onmousedown = e => e.preventDefault();
    $("btnHeaderAddToSermon").onclick = async () => {
      const selObj = window.getSelection();
      const liveSel = selObj && !selObj.isCollapsed ? selObj.toString().replace(/\\s+/g, " ").trim() : "";
      const chosenText = (liveSel.length >= 3 ? liveSel : (window._lastCommHighlight || "")).trim();

      const list = getCommentatorsForBook(state.bookId);
      const comm = list.find(c => c.id === state.commentaryId) || list[0];
      const bookName = BOOK_METADATA[state.bookId]?.name || state.bookId;
      const citation = \`\${comm?.name || "Commentary"} • \${bookName} \${state.chapter}\${state.selectedVerse ? ":" + state.selectedVerse : ""}\`;

      let quote = chosenText;
      if (!quote) {
        const firstArt = document.querySelector("#commPageReader article div:last-child");
        const raw = firstArt ? firstArt.textContent.replace(/\\s+/g, " ").trim() : "";
        quote = raw.slice(0, 650) + (raw.length > 650 ? "..." : "");
      }
      if (!quote) return;

      window._lastCommHighlight = "";
      if (selObj) selObj.removeAllRanges();

      await navigate("study");
      setTimeout(() => {
        const editor = $("sermonEditor");
        if (!editor) return;
        editor.focus();
        const bq = document.createElement("blockquote");
        bq.innerHTML = \`“\${quote}” — <strong>\${citation}</strong>\`;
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
  console.log("✓ Wired #btnHeaderAddToSermon in js/app.js");
}

// 3. Bump sw.js cache
let sw = fs.readFileSync("sw.js", "utf8");
sw = sw.replace(/const CACHE_NAME\s*=\s*['"][^'"]+['"];/, `const CACHE_NAME = "preachers-bible-sa-commhdr-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);

// 4. Verify all pages & JS files before commit/push
for (const f of ["index.html", "pages/study.html", "pages/commentary.html", "pages/sermons.html", "css/layout.css", "sw.js"]) {
  if (!fs.existsSync(f)) throw new Error("Missing file: " + f);
}
for (const jsFile of fs.readdirSync("js").filter(f => f.endsWith(".js")).map(f => "js/" + f).concat(["sw.js"])) {
  execSync(`node --check ${jsFile}`);
}
console.log("✅ ALL PAGES & JS VERIFIED!\n");

// 5. Probe the 5 empty commentaries (ryl, cat, mlg, dav, nlp)
console.log("--- Probing 5 Empty Commentaries on StudyLight ---");
const samples = [
  ["ryl", "matthew-1"],
  ["cat", "matthew-1"],
  ["mlg", "galatians-1"],
  ["dav", "colossians-1"],
  ["nlp", "psalms-1"]
];
for (const [id, slug] of samples) {
  const url = `https://studylight.org{id}/${slug}.html`;
  try {
    const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
    const html = await res.text();
    const classes = [...new Set([...html.matchAll(/class="([^"]+)"/g)].map(m => m[1]).filter(c => /comm|entry|verse|text|content|body/i.test(c)))].slice(0, 10);
    console.log(`${id} (${res.status}, ${html.length}B) ->`, classes.join(" | "));
  } catch (e) {
    console.log(`${id} ERROR:`, e.message);
  }
}
