import fs from "node:fs";
import { execSync } from "node:child_process";

fs.writeFileSync("pages/theology.html", `<section class="sermons-page">
  <div class="sermons-header">
    <h2 style="margin:0;color:var(--accent);">🏛️ Theology Library</h2>
  </div>
  <div id="theologyEraGrid" class="theology-era-grid"></div>
  <div id="theologyList" class="sermon-list" style="margin-top:14px;"></div>
</section>\n`);

let css = fs.readFileSync("css/layout.css", "utf8");
css = css.replace(/\.theology-era-grid[\s\S]*$/, "");
css += `.theology-era-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.era-tile { background: #24293d; border: 1.5px solid rgba(185,163,139,0.22); border-radius: 14px; padding: 14px 6px; display: flex; flex-direction: column; align-items: center; gap: 7px; cursor: pointer; text-align: center; }
.era-tile.active { border-color: #eab308; box-shadow: 0 0 0 1.5px #eab308; }
.era-hero-box { width: 52px; height: 52px; border-radius: 11px; background: #141824; display: flex; align-items: center; justify-content: center; overflow: hidden; }
.era-hero-box img { width: 100%; height: 100%; object-fit: cover; display: block; }
.era-tile-title { color: #f8fafc; font-size: 0.8rem; font-weight: 700; line-height: 1.2; }
.era-tile-count { color: #eab308; font-size: 0.82rem; font-weight: 800; }\n`;
fs.writeFileSync("css/layout.css", css);

let exp = fs.readFileSync("js/explore.js", "utf8");
exp = exp.replace(/const ERA_CARDS = \[[\s\S]*?\];/, `const ERA_CARDS = [
  { id: "Church Fathers", label: "Church Fathers", img: "./church-fathers.jpg" },
  { id: "Reformers", label: "Reformers", img: "./era-reformers.jpg" },
  { id: "Puritans", label: "Puritans", img: "./era-puritans.jpg" }
];`);
exp = exp.replace(/let activeEra = "ALL";/, `let activeEra = "Church Fathers";`);
exp = exp.replace(/const cnt = c\.id === "ALL" \? THEOLOGY_DOCS\.length : THEOLOGY_DOCS\.filter\(d => d\.era === c\.id\)\.length;/, `const cnt = THEOLOGY_DOCS.filter(d => d.era === c.id).length;`);
exp = exp.replace(/const art =[\s\S]*?;/, `const art = \`<img src="\${c.img}" alt="\${c.label}" />\`;`);
exp = exp.replace(/activeEra === "ALL" \|\| /g, "");
fs.writeFileSync("js/explore.js", exp);

let sw = fs.readFileSync("sw.js", "utf8");
sw = sw.replace(/const CACHE_NAME\s*=\s*["'][^"']+["'];/, `const CACHE_NAME = "preachers-bible-sa-v150-eras-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);

["js/explore.js", "sw.js"].forEach(f => execSync(`node --check ${f}`));
console.log("✓ Updated Theology Library to 3-column dark hero grid without All Eras!");
