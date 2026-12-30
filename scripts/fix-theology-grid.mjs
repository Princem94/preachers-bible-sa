import fs from "node:fs";
import { execSync } from "node:child_process";

fs.writeFileSync("pages/theology.html", `<section class="sermons-page">
  <div class="sermons-header"><h2 style="margin:0;color:var(--accent);">🏛️ Theology Library</h2></div>
  <div id="theologyEraGrid" class="theology-era-grid"></div>
  <div id="theologyList" class="sermon-list" style="margin-top:14px;"></div>
</section>\n`);

let css = fs.readFileSync("css/layout.css", "utf8").replace(/\.theology-era-grid[\s\S]*$/, "");
css += `.theology-era-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.era-tile { background: #262b3d; border: 1.5px solid rgba(185,163,139,0.2); border-radius: 14px; padding: 14px 6px; display: flex; flex-direction: column; align-items: center; gap: 7px; cursor: pointer; text-align: center; }
.era-tile.active { border-color: #eab308; box-shadow: 0 0 0 1.5px #eab308; }
.era-hero-box { width: 52px; height: 52px; border-radius: 12px; background: #141824; display: flex; align-items: center; justify-content: center; overflow: hidden; }
.era-hero-box img { width: 100%; height: 100%; object-fit: cover; display: block; }
.era-tile-title { color: #f8fafc; font-size: 0.78rem; font-weight: 700; line-height: 1.2; }
.era-tile-count { color: #eab308; font-size: 0.85rem; font-weight: 800; }\n`;
fs.writeFileSync("css/layout.css", css);

fs.writeFileSync("js/explore.js", `import { BOOK_METADATA } from "./config.js";
const QUOTES_KEY = "preachers_bible_quotes_v1";
const ERA_CARDS = [
  { id: "Church Fathers", label: "Church Fathers", img: "./church-fathers.jpg" },
  { id: "Reformers", label: "Reformers", img: "./era-reformers.jpg" },
  { id: "Puritans", label: "Puritans", img: "./era-puritans.jpg" }
];
const THEOLOGY_DOCS = [
  { era: "Church Fathers", author: "Athanasius of Alexandria", title: "On the Incarnation (§8–9)", text: "The Word of God came in His own Person, because it was He alone, the Image of the Father, Who could recreate man made after the Image." },
  { era: "Church Fathers", author: "Augustine of Hippo", title: "Confessions (Book I.1)", text: "Thou hast made us for Thyself, O Lord, and our heart is restless until it finds its rest in Thee." },
  { era: "Reformers", author: "Martin Luther", title: "The Freedom of a Christian", text: "A Christian is a perfectly free lord of all, subject to none. A Christian is a perfectly dutiful servant of all, subject to all." },
  { era: "Reformers", author: "John Calvin", title: "Institutes (Book III.2 — Faith)", text: "Faith is a firm and certain knowledge of God's benevolence toward us, founded upon the truth of the freely given promise in Christ." },
  { era: "Puritans", author: "John Owen", title: "The Mortification of Sin (Ch. 1)", text: "Be killing sin or it will be killing you. The vigor, power, and comfort of our spiritual life depends on the mortification of the deeds of the flesh." },
  { era: "Puritans", author: "Thomas Watson", title: "A Body of Divinity", text: "The two great pillars of a Christian's comfort are the love of God and the blood of Christ." }
];
const getQuotes = () => { try { return JSON.parse(localStorage.getItem(QUOTES_KEY) || "[]"); } catch { return []; } };
const saveQuotes = (list) => localStorage.setItem(QUOTES_KEY, JSON.stringify(list));
export function bookmarkCurrentVerse(state, verseText) {
  if (!state.selectedVerse) return;
  const book = BOOK_METADATA[state.bookId]?.name || state.bookId;
  const ref = \`\${book} \${state.chapter}:\${state.selectedVerse}\`;
  const list = getQuotes().filter(q => q.ref !== ref);
  list.unshift({ ref, bookId: state.bookId, chapter: state.chapter, verse: state.selectedVerse, text: String(verseText || "").replace(/<[^>]+>/g, " ").trim() });
  saveQuotes(list); alert(\`Saved \${ref} to Bookmarks 🔖\`);
}
export function toggleAudioBibleBar() {}
export function renderExplorePage(mode, state, navigateFn) {
  if (mode === "theology") {
    let activeEra = "Church Fathers";
    const draw = () => {
      const grid = document.getElementById("theologyEraGrid");
      if (!grid) return;
      grid.innerHTML = ERA_CARDS.map(c => \`<div class="era-tile \${activeEra === c.id ? "active" : ""}" data-era="\${c.id}"><div class="era-hero-box"><img src="\${c.img}" alt="\${c.label}" /></div><div class="era-tile-title">\${c.label}</div><div class="era-tile-count">\${THEOLOGY_DOCS.filter(d => d.era === c.id).length}</div></div>\`).join("");
      grid.querySelectorAll(".era-tile").forEach(t => t.onclick = () => { activeEra = t.dataset.era; draw(); });
      document.getElementById("theologyList").innerHTML = THEOLOGY_DOCS.filter(d => d.era === activeEra).map(d => \`<div class="sermon-card" style="flex-direction:column;align-items:stretch;gap:6px;"><div style="font-size:0.75rem;font-weight:700;color:var(--accent-gold);">\${d.era} • \${d.author}</div><strong>\${d.title}</strong><p style="margin:0;line-height:1.55;">“\${d.text}”</p><button type="button" class="primary" data-ins-th="\${THEOLOGY_DOCS.indexOf(d)}" style="align-self:flex-start;">+ Add to Sermon</button></div>\`).join("");
      document.querySelectorAll("[data-ins-th]").forEach(b => b.onclick = async () => { const d = THEOLOGY_DOCS[Number(b.dataset.insTh)]; await navigateFn("study"); const ed = document.getElementById("sermonEditor"); if (ed) { ed.focus(); document.execCommand("insertHTML", false, \`<blockquote><strong>\${d.author} (\${d.title}):</strong> “\${d.text}”</blockquote><p><br></p>\`); } });
    };
    draw();
  } else {
    const list = getQuotes();
    if (document.getElementById("quotesCountBadge")) document.getElementById("quotesCountBadge").textContent = \`\${list.length} saved\`;
    document.getElementById("quotesList").innerHTML = list.length ? list.map((q, i) => \`<div class="sermon-card" style="flex-direction:column;align-items:stretch;gap:6px;"><strong style="color:var(--accent);">\${q.ref}</strong><p style="margin:0;line-height:1.5;">“\${q.text}”</p><div style="display:flex;gap:8px;"><button type="button" data-qj="\${i}">📖 Open</button><button type="button" class="primary" data-qi="\${i}">+ Sermon</button><button type="button" data-qd="\${i}" style="color:#b91c1c;">🗑</button></div></div>\`).join("") : '<div style="padding:18px;text-align:center;color:var(--text-muted);">Tap any verse in Study and press <strong>🔖 Quote</strong> to save it here.</div>';
    document.querySelectorAll("[data-qj]").forEach(b => b.onclick = async () => { const q = list[Number(b.dataset.qj)]; state.bookId = q.bookId; state.chapter = q.chapter; state.selectedVerse = q.verse; await navigateFn("study"); });
    document.querySelectorAll("[data-qi]").forEach(b => b.onclick = async () => { const q = list[Number(b.dataset.qi)]; await navigateFn("study"); const ed = document.getElementById("sermonEditor"); if (ed) { ed.focus(); document.execCommand("insertHTML", false, \`<blockquote><strong>\${q.ref}:</strong> “\${q.text}”</blockquote><p><br></p>\`); } });
    document.querySelectorAll("[data-qd]").forEach(b => b.onclick = () => { list.splice(Number(b.dataset.qd), 1); saveQuotes(list); renderExplorePage("quotes", state, navigateFn); });
  }
}\n`);

let app = fs.readFileSync("js/app.js", "utf8")
  .replace(`if (page !== "study") {`, `if (page !== "study" && document.getElementById("sermonEditor")) {`)
  .replace(`const res = await fetch(\`./pages/\${page}.html\`);`, `const res = await fetch(\`./pages/\${page}.html?v=\${Date.now()}\`);`);
fs.writeFileSync("js/app.js", app);

let sw = fs.readFileSync("sw.js", "utf8").replace(/const CACHE_NAME\s*=\s*["'][^"']+["'];/, `const CACHE_NAME = "preachers-bible-sa-v150-eras-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);

["js/app.js", "js/explore.js", "sw.js"].forEach(f => execSync(`node --check ${f}`));
console.log("✓ Updated Theology Library to 3-column dark hero grid!");
