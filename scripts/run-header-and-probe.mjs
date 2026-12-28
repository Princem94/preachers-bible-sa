import fs from "node:fs";
import { execSync } from "node:child_process";

// 1. Inspect pages/commentary.html and place "+ Add to Sermon" right beside "Open in Study"
let commHtml = fs.readFileSync("pages/commentary.html", "utf8");
if (!commHtml.includes("btnHeaderAddToSermon")) {
  if (commHtml.includes("btnCommJumpToBible")) {
    commHtml = commHtml.replace(
      /(<button[^>]*id="btnCommJumpToBible"[^>]*>[\s\S]*?<\/button>)/,
      `<div style="display:flex; gap:6px; align-items:center; flex-shrink:0;">
        <button type="button" id="btnHeaderAddToSermon" style="background:var(--accent, #2c1e38); color:#fff; border:1.5px solid var(--accent-gold, #c9a24b); font-weight:700; padding:6px 10px; border-radius:8px; font-size:0.78rem; white-space:nowrap; cursor:pointer;">+ Add to Sermon</button>
        $1
      </div>`
    );
  } else {
    commHtml = commHtml.replace(
      /(Open in Study<\/button>)/,
      `<button type="button" id="btnHeaderAddToSermon" style="background:var(--accent, #2c1e38); color:#fff; border:1.5px solid var(--accent-gold, #c9a24b); font-weight:700; padding:6px 10px; border-radius:8px; font-size:0.78rem; white-space:nowrap; cursor:pointer; margin-right:6px;">+ Add to Sermon</button><button id="btnCommJumpToBible"$1`
    );
  }
  fs.writeFileSync("pages/commentary.html", commHtml);
  console.log("✓ Updated pages/commentary.html with + Add to Sermon");
} else {
  console.log("✓ pages/commentary.html already has + Add to Sermon");
}

// 2. Bump sw.js cache
let sw = fs.readFileSync("sw.js", "utf8");
sw = sw.replace(/const CACHE_NAME\s*=\s*['"][^'"]+['"];/, `const CACHE_NAME = "preachers-bible-sa-comm-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);

// 3. Verify all pages & JS files
for (const f of ["index.html", "pages/study.html", "pages/commentary.html", "pages/sermons.html", "css/layout.css", "sw.js"]) {
  if (!fs.existsSync(f)) throw new Error("Missing file: " + f);
}
for (const jsFile of fs.readdirSync("js").filter(f => f.endsWith(".js")).map(f => "js/" + f).concat(["sw.js"])) {
  execSync(`node --check ${jsFile}`);
}
console.log("✅ ALL PAGES & JS VERIFIED!\n");

// 4. Probe the 5 empty commentaries on StudyLight with full /commentaries/eng/ path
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
    const classes = [...new Set([...html.matchAll(/class="([^"]+)"/g)].map(m => m[1]).filter(c => /comm|entry|verse|text|content|body/i.test(c)))].slice(0, 8);
    console.log(`${id} (${res.status}, ${html.length}B) ->`, classes.join(" | "));
  } catch (e) {
    console.log(`${id} ERROR:`, e.message);
  }
}
