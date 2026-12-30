import fs from "node:fs";
import { execSync } from "node:child_process";

const exploreJs = `import { BOOK_METADATA } from "./config.js";
const QUOTES_KEY = "preachers_bible_quotes_v1";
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
  saveQuotes(list);
  alert(\`Saved \${ref} to Bible Quotes 🔖\`);
}

export function toggleAudioBibleBar(state) {
  let bar = document.getElementById("audioBibleBar");
  if (bar) { bar.remove(); return; }
  const book = BOOK_METADATA[state.bookId]?.name || state.bookId;
  const slug = book.replace(/\\s+/g, "");
  const chPad = String(state.chapter).padStart(state.bookId === "PSA" ? 3 : 2, "0");
  const src = \`https://openbible.com{slug}_\${chPad}.mp3\`;
  bar = document.createElement("div");
  bar.id = "audioBibleBar";
  bar.style.cssText = "position:fixed;left:10px;right:10px;bottom:62px;z-index:975;background:var(--bg-header);color:#f7f4f0;border:1.5px solid var(--accent-gold);border-radius:14px;padding:8px 12px;display:flex;align-items:center;gap:8px;box-shadow:0 8px 22px rgba(0,0,0,.4);";
  bar.innerHTML = \`<span style="font-size:.8rem;font-weight:700;color:var(--accent-gold);white-space:nowrap;">🎧 \${book} \${state.chapter}</span><audio id="bibleAudioEl" controls autoplay src="\${src}" style="height:30px;flex:1;min-width:0;"></audio><button type="button" id="btnCloseAudio" style="padding:3px 8px;font-size:.78rem;">✕</button>\`;
  document.body.appendChild(bar);
  const audio = document.getElementById("bibleAudioEl");
  audio.ontimeupdate = () => {
    const scroller = document.getElementById("bibleScroll");
    if (scroller && audio.duration > 0) scroller.scrollTop = (audio.currentTime / audio.duration) * (scroller.scrollHeight - scroller.clientHeight);
  };
  document.getElementById("btnCloseAudio").onclick = () => bar.remove();
}

export function openExploreModal(mode, state, navigateFn) {
  let modal = document.getElementById("exploreDrawerModal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "exploreDrawerModal";
    modal.className = "ai-drawer open";
    document.body.appendChild(modal);
  }
  modal.classList.add("open");
  if (mode === "theology") {
    modal.innerHTML = \`<div class="ai-drawer-header"><strong style="color:var(--accent-gold);">🏛️ Theology Library</strong><button type="button" id="btnCloseExploreModal" class="icon-mini">✕</button></div><div class="ai-messages">\${THEOLOGY_DOCS.map((d, i) => \`<div class="ai-msg ai-msg-bot" style="max-width:100%;"><div style="font-size:.72rem;color:var(--accent);font-weight:700;">\${d.era} • \${d.author}</div><strong>\${d.title}</strong><p style="margin-top:6px;">\${d.text}</p><button type="button" class="ai-insert-btn" data-th="\${i}">+ Insert into Sermon</button></div>\`).join("")}</div>\`;
    modal.querySelectorAll("[data-th]").forEach(b => b.onclick = () => {
      const d = THEOLOGY_DOCS[Number(b.dataset.th)], ed = document.getElementById("sermonEditor");
      if (ed) { ed.focus(); document.execCommand("insertHTML", false, \`<blockquote><strong>\${d.author} (\${d.title}):</strong> “\${d.text}”</blockquote><p><br></p>\`); }
      modal.classList.remove("open");
    });
  } else {
    const list = getQuotes();
    modal.innerHTML = \`<div class="ai-drawer-header"><strong style="color:var(--accent-gold);">🔖 Saved Bible Quotes (\${list.length})</strong><button type="button" id="btnCloseExploreModal" class="icon-mini">✕</button></div><div class="ai-messages">\${list.length ? list.map((q, i) => \`<div class="ai-msg ai-msg-bot" style="max-width:100%;"><strong style="color:var(--accent);">\${q.ref}</strong><p style="margin:4px 0;">“\${q.text}”</p><div style="display:flex;gap:6px;"><button type="button" class="ai-insert-btn" data-qjump="\${i}">📖 Open</button><button type="button" class="ai-insert-btn" data-qins="\${i}">+ Sermon</button><button type="button" class="ai-insert-btn" data-qdel="\${i}">🗑</button></div></div>\`).join("") : '<div class="ai-msg ai-msg-bot">Tap any verse in Study and press <strong>🔖 Quote</strong> to save it here.</div>'}</div>\`;
    modal.querySelectorAll("[data-qjump]").forEach(b => b.onclick = async () => {
      const q = list[Number(b.dataset.qjump)]; modal.classList.remove("open");
      state.bookId = q.bookId; state.chapter = q.chapter; state.selectedVerse = q.verse; await navigateFn("study");
    });
    modal.querySelectorAll("[data-qins]").forEach(b => b.onclick = () => {
      const q = list[Number(b.dataset.qins)], ed = document.getElementById("sermonEditor");
      if (ed) { ed.focus(); document.execCommand("insertHTML", false, \`<blockquote><strong>\${q.ref}:</strong> “\${q.text}”</blockquote><p><br></p>\`); }
      modal.classList.remove("open");
    });
    modal.querySelectorAll("[data-qdel]").forEach(b => b.onclick = () => {
      list.splice(Number(b.dataset.qdel), 1); saveQuotes(list); openExploreModal("quotes", state, navigateFn);
    });
  }
  document.getElementById("btnCloseExploreModal").onclick = () => modal.classList.remove("open");
}
`;
fs.writeFileSync("js/explore.js", exploreJs);

let app = fs.readFileSync("js/app.js", "utf8");
if (!app.includes("./explore.js")) {
  app = `import { bookmarkCurrentVerse, toggleAudioBibleBar, openExploreModal } from "./explore.js";\n` + app;
}
app = app.replace(
  /\$\("btnNavSermons"\)\.classList\.toggle\("active", state\.currentPage === "sermons"\);/,
  `if ($("btnNavExplore")) $("btnNavExplore").classList.toggle("active", state.currentPage === "sermons");`
);
app = app.replace(
  /\$\("btnNavSermons"\)\.onclick = \(\) => handleNavClick\("sermons"\);/,
  `if ($("btnNavExplore")) $("btnNavExplore").onclick = (e) => {
  e.stopPropagation();
  const pop = $("exploreMenuPopover");
  if (pop) pop.style.display = pop.style.display === "none" ? "grid" : "none";
};
document.querySelectorAll("#exploreMenuPopover [data-explore]").forEach(btn => {
  btn.onclick = async () => {
    $("exploreMenuPopover").style.display = "none";
    const act = btn.dataset.explore;
    if (act === "sermons") handleNavClick("sermons");
    else if (act === "audio") { if (state.currentPage !== "study") await navigate("study"); toggleAudioBibleBar(state); }
    else openExploreModal(act, state, navigate);
  };
});
document.addEventListener("click", (e) => {
  const pop = $("exploreMenuPopover");
  if (pop && !e.target.closest("#exploreMenuPopover, #btnNavExplore")) pop.style.display = "none";
});`
);
fs.writeFileSync("js/app.js", app);

let bible = fs.readFileSync("js/bible.js", "utf8");
if (!bible.includes("bookmarkCurrentVerse")) {
  bible = `import { bookmarkCurrentVerse } from "./explore.js";\n` + bible;
  bible = bible.replace(
    /(\$\("btnInsertRef"\)\.onclick = \(\) => onInsertVerse\(false\);)/,
    `$1\n  if ($("btnBookmarkVerse")) $("btnBookmarkVerse").onclick = async () => { const vs = await BibleService.getChapter(state.bibleId, state.bookId, state.chapter); bookmarkCurrentVerse(state, vs[state.selectedVerse]); };`
  );
  fs.writeFileSync("js/bible.js", bible);
}

let sw = fs.readFileSync("sw.js", "utf8");
if (!sw.includes("./js/explore.js")) sw = sw.replace(/("\.\/js\/editor\.js",)/, `$1\n  "./js/explore.js",`);
sw = sw.replace(/const CACHE_NAME\s*=\s*["'][^"']+["'];/, `const CACHE_NAME = "preachers-bible-sa-v150-s5b-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);

["js/explore.js", "js/app.js", "js/bible.js", "sw.js"].forEach(f => execSync(`node --check ${f}`));
console.log("✓ Step 5B complete & syntax verified: Explore menu + Audio Bible + Theology + Quotes live!");
