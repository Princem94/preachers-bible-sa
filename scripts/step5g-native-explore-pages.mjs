import fs from "node:fs";
import { execSync } from "node:child_process";

fs.writeFileSync("pages/theology.html", `<section class="sermons-page">
  <div class="sermons-header">
    <h2 style="margin:0;color:var(--accent);">🏛️ Theology Library</h2>
    <select id="selTheologyEra" style="max-width:175px;"><option value="ALL">All Eras</option><option value="Church Fathers">Church Fathers</option><option value="Reformers">Reformers</option><option value="Puritans">Puritans</option></select>
  </div>
  <div id="theologyList" class="sermon-list"></div>
</section>\n`);

fs.writeFileSync("pages/quotes.html", `<section class="sermons-page">
  <div class="sermons-header">
    <h2 style="margin:0;color:var(--accent);">🔖 Saved Bible Quotes</h2>
    <span id="quotesCountBadge" style="font-size:0.82rem;color:var(--text-muted);"></span>
  </div>
  <div id="quotesList" class="sermon-list"></div>
</section>\n`);

let idx = fs.readFileSync("index.html", "utf8");
idx = idx.replace(/<a[^>]*id="btnNav(?:Sermons|Explore)"[^>]*>[\s\S]*?<\/a>|<button[^>]*id="btnNav(?:Sermons|Explore)"[^>]*>[\s\S]*?<\/button>/,
  `<button type="button" id="btnNavExplore" class="nav-item" onclick="window._toggleExploreMenu && window._toggleExploreMenu(event)"><span class="nav-icon" style="pointer-events:none;">🧭</span><span style="pointer-events:none;">Explore</span></button>`);
fs.writeFileSync("index.html", idx);

let app = fs.readFileSync("js/app.js", "utf8");
if (!app.includes("renderExplorePage")) {
  app = app.replace(/import \{ bookmarkCurrentVerse, toggleAudioBibleBar, openExploreModal \} from "\.\/explore\.js";/,
    `import { bookmarkCurrentVerse, toggleAudioBibleBar, renderExplorePage } from "./explore.js";`);
  app = app.replace(/if \(\$\("btnNavExplore"\)\) \$\("btnNavExplore"\)\.classList\.toggle\("active", state\.currentPage === "sermons"\);/,
    `if ($("btnNavExplore")) $("btnNavExplore").classList.toggle("active", ["sermons","theology","quotes"].includes(state.currentPage));`);
  app = app.replace(/(\} else if \(page === "sermons"\) \{)/,
    `} else if (page === "theology" || page === "quotes") { renderExplorePage(page, state, navigate); $1`);
  app += `\nwindow._toggleExploreMenu = (e) => { if (e) { e.preventDefault(); e.stopPropagation(); } const p = document.getElementById("exploreMenuPopover"); if (p) p.style.display = p.style.display === "block" ? "none" : "block"; };
document.querySelectorAll("#exploreMenuPopover [data-explore]").forEach(btn => {
  btn.onclick = async (e) => {
    e.stopPropagation(); document.getElementById("exploreMenuPopover").style.display = "none";
    const act = btn.dataset.explore;
    if (act === "audio") { if (state.currentPage !== "study") await navigate("study"); toggleAudioBibleBar(state); }
    else navigate(act);
  };
});\n`;
  fs.writeFileSync("js/app.js", app);
}

let exp = fs.readFileSync("js/explore.js", "utf8");
exp += `\nexport function renderExplorePage(mode, state, navigateFn) {
  if (mode === "theology") {
    const draw = () => {
      const era = document.getElementById("selTheologyEra")?.value || "ALL";
      const items = THEOLOGY_DOCS.filter(d => era === "ALL" || d.era === era);
      document.getElementById("theologyList").innerHTML = items.map((d, i) => \`<div class="sermon-card" style="flex-direction:column;align-items:stretch;gap:6px;"><div style="font-size:0.75rem;font-weight:700;color:var(--accent-gold);">\${d.era} • \${d.author}</div><strong>\${d.title}</strong><p style="margin:0;line-height:1.55;">“\${d.text}”</p><button type="button" class="primary" data-ins-th="\${THEOLOGY_DOCS.indexOf(d)}" style="align-self:flex-start;">+ Add to Sermon</button></div>\`).join("");
      document.querySelectorAll("[data-ins-th]").forEach(b => b.onclick = async () => { const d = THEOLOGY_DOCS[Number(b.dataset.insTh)]; await navigateFn("study"); const ed = document.getElementById("sermonEditor"); if (ed) { ed.focus(); document.execCommand("insertHTML", false, \`<blockquote><strong>\${d.author} (\${d.title}):</strong> “\${d.text}”</blockquote><p><br></p>\`); } });
    };
    draw(); if (document.getElementById("selTheologyEra")) document.getElementById("selTheologyEra").onchange = draw;
  } else {
    const list = getQuotes();
    if (document.getElementById("quotesCountBadge")) document.getElementById("quotesCountBadge").textContent = \`\${list.length} saved\`;
    document.getElementById("quotesList").innerHTML = list.length ? list.map((q, i) => \`<div class="sermon-card" style="flex-direction:column;align-items:stretch;gap:6px;"><strong style="color:var(--accent);">\${q.ref}</strong><p style="margin:0;line-height:1.5;">“\${q.text}”</p><div style="display:flex;gap:8px;"><button type="button" data-qj="\${i}">📖 Open</button><button type="button" class="primary" data-qi="\${i}">+ Sermon</button><button type="button" data-qd="\${i}" style="color:#b91c1c;">🗑</button></div></div>\`).join("") : '<div style="padding:18px;text-align:center;color:var(--text-muted);">Tap any verse in Study and press <strong>🔖 Quote</strong> to save it here.</div>';
    document.querySelectorAll("[data-qj]").forEach(b => b.onclick = async () => { const q = list[Number(b.dataset.qj)]; state.bookId = q.bookId; state.chapter = q.chapter; state.selectedVerse = q.verse; await navigateFn("study"); });
    document.querySelectorAll("[data-qi]").forEach(b => b.onclick = async () => { const q = list[Number(b.dataset.qi)]; await navigateFn("study"); const ed = document.getElementById("sermonEditor"); if (ed) { ed.focus(); document.execCommand("insertHTML", false, \`<blockquote><strong>\${q.ref}:</strong> “\${q.text}”</blockquote><p><br></p>\`); } });
    document.querySelectorAll("[data-qd]").forEach(b => b.onclick = () => { list.splice(Number(b.dataset.qd), 1); saveQuotes(list); renderExplorePage("quotes", state, navigateFn); });
  }
}\n`;
fs.writeFileSync("js/explore.js", exp);

let sw = fs.readFileSync("sw.js", "utf8");
sw = sw.replace(/("\.\/pages\/sermons\.html",)/, `$1\n  "./pages/theology.html",\n  "./pages/quotes.html",`);
sw = sw.replace(/const CACHE_NAME\s*=\s*["'][^"']+["'];/, `const CACHE_NAME = "preachers-bible-sa-v150-s5g-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);

["js/app.js", "js/explore.js", "sw.js"].forEach(f => execSync(`node --check ${f}`));
console.log("✓ Step 5G complete: theology.html, quotes.html & native Explore sheet wired!");
