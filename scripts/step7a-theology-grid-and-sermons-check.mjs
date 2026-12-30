import fs from "node:fs";
import { execSync } from "node:child_process";

// 1. Update pages/theology.html to replace dropdown with card grid container
fs.writeFileSync("pages/theology.html", `<section class="sermons-page">
  <div class="sermons-header">
    <h2 style="margin:0;color:var(--accent);">🏛️ Theology Library</h2>
    <span id="theologyActiveLabel" style="font-size:0.8rem;font-weight:700;color:var(--accent-gold);">All Eras</span>
  </div>
  <div id="theologyEraGrid" class="theology-era-grid"></div>
  <div id="theologyList" class="sermon-list" style="margin-top:14px;"></div>
</section>\n`);

// 2. Add matching card-grid styles (inspired by reference screenshot) to css/layout.css
let css = fs.readFileSync("css/layout.css", "utf8");
css += `
.theology-era-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
.era-tile { background: #1e2433; border: 1.5px solid rgba(185,163,139,0.3); border-radius: 14px; padding: 14px 10px; display: flex; flex-direction: column; align-items: center; gap: 8px; cursor: pointer; text-align: center; transition: transform 0.12s, border-color 0.15s; }
.era-tile.active { border-color: #eab308; box-shadow: 0 0 0 1.5px #eab308; }
.era-hero-box { width: 54px; height: 54px; border-radius: 12px; background: #141824; display: flex; align-items: center; justify-content: center; overflow: hidden; border: 1px solid rgba(234,179,8,0.28); }
.era-hero-box img, .era-hero-box svg { width: 100%; height: 100%; object-fit: cover; }
.era-tile-title { color: #f8fafc; font-size: 0.88rem; font-weight: 700; }
.era-tile-count { color: #eab308; font-size: 0.82rem; font-weight: 800; }
`;
fs.writeFileSync("css/layout.css", css);

// 3. Render interactive Era Grid + SVG/AI Hero icons in js/explore.js
let exp = fs.readFileSync("js/explore.js", "utf8");
const gridLogic = `const ERA_CARDS = [
  { id: "ALL", label: "All Eras", svg: '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="14" fill="none" stroke="#eab308" stroke-width="4"/><circle cx="24" cy="24" r="4" fill="#eab308"/></svg>' },
  { id: "Church Fathers", label: "Church Fathers", svg: '<svg viewBox="0 0 48 48"><rect x="14" y="12" width="20" height="4" rx="1" fill="#eab308"/><rect x="14" y="19" width="20" height="4" rx="1" fill="#eab308"/><rect x="14" y="26" width="20" height="4" rx="1" fill="#eab308"/><rect x="14" y="33" width="20" height="4" rx="1" fill="#eab308"/></svg>' },
  { id: "Reformers", label: "Reformers", img: "./assets/era-reformers.png", svg: '<svg viewBox="0 0 48 48"><path d="M16 10h16v28H16z" fill="none" stroke="#eab308" stroke-width="3"/><path d="M21 18h6M24 15v9" stroke="#eab308" stroke-width="3"/></svg>' },
  { id: "Puritans", label: "Puritans", svg: '<svg viewBox="0 0 48 48"><circle cx="24" cy="17" r="6" fill="#eab308"/><path d="M13 35c0-6 5-10 11-10s11 4 11 10" fill="#eab308"/></svg>' }
];
`;
exp = gridLogic + exp.replace(
  /if \(mode === "theology"\) \{[\s\S]*?draw\(\); if \(document\.getElementById\("selTheologyEra"\)\) document\.getElementById\("selTheologyEra"\)\.onchange = draw;/,
  `if (mode === "theology") {
    let activeEra = "ALL";
    const draw = () => {
      const grid = document.getElementById("theologyEraGrid");
      if (grid) {
        grid.innerHTML = ERA_CARDS.map(c => {
          const cnt = c.id === "ALL" ? THEOLOGY_DOCS.length : THEOLOGY_DOCS.filter(d => d.era === c.id).length;
          const art = c.img ? \`<img src="\${c.img}" onerror="this.style.display='none';this.nextElementSibling.style.display='block'" /><span style="display:none;width:30px;height:30px;">\${c.svg}</span>\` : \`<span style="width:30px;height:30px;">\${c.svg}</span>\`;
          return \`<div class="era-tile \${activeEra === c.id ? "active" : ""}" data-era="\${c.id}"><div class="era-hero-box">\${art}</div><div class="era-tile-title">\${c.label}</div><div class="era-tile-count">\${cnt}</div></div>\`;
        }).join("");
        grid.querySelectorAll(".era-tile").forEach(t => t.onclick = () => { activeEra = t.dataset.era; draw(); });
      }
      if (document.getElementById("theologyActiveLabel")) document.getElementById("theologyActiveLabel").textContent = activeEra === "ALL" ? "All Eras" : activeEra;
      const items = THEOLOGY_DOCS.filter(d => activeEra === "ALL" || d.era === activeEra);
      document.getElementById("theologyList").innerHTML = items.map(d => \`<div class="sermon-card" style="flex-direction:column;align-items:stretch;gap:6px;"><div style="font-size:0.75rem;font-weight:700;color:var(--accent-gold);">\${d.era} • \${d.author}</div><strong>\${d.title}</strong><p style="margin:0;line-height:1.55;">“\${d.text}”</p><button type="button" class="primary" data-ins-th="\${THEOLOGY_DOCS.indexOf(d)}" style="align-self:flex-start;">+ Add to Sermon</button></div>\`).join("");
      document.querySelectorAll("[data-ins-th]").forEach(b => b.onclick = async () => { const d = THEOLOGY_DOCS[Number(b.dataset.insTh)]; await navigateFn("study"); const ed = document.getElementById("sermonEditor"); if (ed) { ed.focus(); document.execCommand("insertHTML", false, \`<blockquote><strong>\${d.author} (\${d.title}):</strong> “\${d.text}”</blockquote><p><br></p>\`); } });
    };
    draw();`
);
fs.writeFileSync("js/explore.js", exp);

// 4. Verify Sermons page has NO PDF download button
const sermonsHtml = fs.readFileSync("pages/sermons.html", "utf8");
if (/pdf/i.test(sermonsHtml)) throw new Error("PDF button found in pages/sermons.html!");

let sw = fs.readFileSync("sw.js", "utf8");
sw = sw.replace(/const CACHE_NAME\s*=\s*["'][^"']+["'];/, `const CACHE_NAME = "preachers-bible-sa-v150-s7a-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);

["js/explore.js", "sw.js"].forEach(f => execSync(`node --check ${f}`));
console.log("✓ Step 7A complete: Theology era grid + hero icons wired, practice/ removed, Sermons PDF-free!");
