import { getAiTheologyDocs, harvestEraQuotes } from "./theology-ai.js";
import { BOOK_METADATA } from "./config.js";
const QUOTES_KEY = "preachers_bible_quotes_v1", CUSTOM_TH_KEY = "preachers_custom_theology_v1";
const SVG_F = (d) => `<svg viewBox="0 0 64 64" width="100%" height="100%"><rect width="64" height="64" fill="#141824"/><rect x="6" y="6" width="52" height="52" rx="8" fill="none" stroke="#c9a24b" stroke-width="2"/><path d="${d}" fill="none" stroke="#c9a24b" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const ERA_CARDS = [
  { id: "Apostolic & Creeds", label: "Apostolic", img: "./assets/eras/era-apostolic.jpg" },
  { id: "Church Fathers", label: "Church Fathers", img: "./assets/eras/church-fathers.jpg" },
  { id: "Medieval", label: "Medieval", img: "./assets/eras/era-medieval.jpg" },
  { id: "Reformers", label: "Reformers", img: "./assets/eras/era-reformers.jpg" },
  { id: "Post-Reformation", label: "Post-Reform.", img: "./assets/eras/era-post-reformation.jpg" },
  { id: "Puritans", label: "Puritans", img: "./assets/eras/era-puritans.jpg" },
  { id: "18th–19th c.", label: "18th–19th c.", img: "./assets/eras/era-revival.jpg" },
  { id: "20th Century", label: "20th Century", img: "./assets/eras/era-20th-century.jpg" },
  { id: "Contemporary", label: "Contemporary", img: "./assets/eras/era-contemporary.jpg" }
];
const BASE_DOCS = [
  { era: "Apostolic & Creeds", author: "The Didache (Ch. 1)", title: "Teaching of the Twelve Apostles", text: "There are two ways, one of life and one of death; and between the two ways there is a great difference." },
  { era: "Church Fathers", author: "Athanasius of Alexandria", title: "On the Incarnation (§8–9)", text: "The Word of God came in His own Person, because it was He alone, the Image of the Father, Who could recreate man made after the Image." },
  { era: "Church Fathers", author: "Augustine of Hippo", title: "Confessions (Book I.1)", text: "Thou hast made us for Thyself, O Lord, and our heart is restless until it finds its rest in Thee." },
  { era: "Medieval", author: "Anselm of Canterbury", title: "Cur Deus Homo (Book I.11)", text: "Every inclination of a rational creature ought to be subject to the will of God." },
  { era: "Reformers", author: "Martin Luther", title: "The Freedom of a Christian", text: "A Christian is a perfectly free lord of all, subject to none. A Christian is a perfectly dutiful servant of all, subject to all." },
  { era: "Reformers", author: "John Calvin", title: "Institutes (Book III.2 — Faith)", text: "Faith is a firm and certain knowledge of God's benevolence toward us, founded upon the truth of the freely given promise in Christ." },
  { era: "Post-Reformation", author: "Westminster Assembly", title: "Shorter Catechism Q.1", text: "Man's chief end is to glorify God, and to enjoy Him forever." },
  { era: "Puritans", author: "John Owen", title: "The Mortification of Sin (Ch. 1)", text: "Be killing sin or it will be killing you. The vigor, power, and comfort of our spiritual life depends on the mortification of the deeds of the flesh." },
  { era: "Puritans", author: "Thomas Watson", title: "A Body of Divinity", text: "The two great pillars of a Christian's comfort are the love of God and the blood of Christ." },
  { era: "18th–19th c.", author: "D.L. Moody", title: "The Way to God", text: "The Bible was not given for our information, but for our transformation." },
  { era: "18th–19th c.", author: "Charles Spurgeon", title: "Morning and Evening", text: "There is no attribute of God more comforting to His children than the doctrine of Divine Sovereignty." },
  { era: "20th Century", author: "R.C. Sproul", title: "The Holiness of God", text: "God is holy, and we are not. There is nothing in the universe more terrifying than a holy God to unholy people—apart from the cross of Christ." },
  { era: "20th Century", author: "C.S. Lewis", title: "Mere Christianity (Book II)", text: "A man who was merely a man and said the sort of things Jesus said would not be a great moral teacher. Either this man was, and is, the Son of God, or else a madman or something worse." },
  { era: "20th Century", author: "D. Martyn Lloyd-Jones", title: "Preaching and Preachers", text: "The primary task of the Church and of the Christian minister is the preaching of the Word of God." },
  { era: "Contemporary", author: "Voddie Baucham", title: "Expository Apologetics", text: "The Scripture is not merely a book to be defended; it is the very sword of the Spirit that defends itself when faithfully proclaimed." },
  { era: "Contemporary", author: "John MacArthur", title: "The Gospel According to Jesus", text: "Salvation is not merely an addition to your life; it is a transformation of your life under the lordship of Christ." },
  { era: "Contemporary", author: "John Piper", title: "Desiring God", text: "God is most glorified in us when we are most satisfied in Him." }
];
const getCustomTh = () => { try { return JSON.parse(localStorage.getItem(CUSTOM_TH_KEY) || "[]"); } catch { return []; } };
const saveCustomTh = (l) => localStorage.setItem(CUSTOM_TH_KEY, JSON.stringify(l));
const allDocs = () => [...getCustomTh().map((d, idx) => ({ ...d, _cIdx: idx })), ...BASE_DOCS];
const getQuotes = () => { try { return JSON.parse(localStorage.getItem(QUOTES_KEY) || "[]"); } catch { return []; } };
const saveQuotes = (list) => localStorage.setItem(QUOTES_KEY, JSON.stringify(list));
export function bookmarkCurrentVerse(state, verseText) {
  if (!state.selectedVerse) return;
  const book = BOOK_METADATA[state.bookId]?.name || state.bookId;
  const ref = `${book} ${state.chapter}:${state.selectedVerse}`;
  const list = getQuotes().filter(q => q.ref !== ref);
  list.unshift({ ref, bookId: state.bookId, chapter: state.chapter, verse: state.selectedVerse, text: String(verseText || "").replace(/<[^>]+>/g, " ").trim() });
  saveQuotes(list); alert(`Saved ${ref} to Bookmarks 🔖`);
}
export function toggleAudioBibleBar() {}
let _theologyDocsCache = null;
async function loadTheologyDocs() {
  if (_theologyDocsCache) return _theologyDocsCache;
  try {
    const res = await fetch("./data/theology-quotes.json");
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    _theologyDocsCache = Array.isArray(data) && data.length ? data : BASE_DOCS;
  } catch (err) {
    console.warn("theology-quotes.json load failed, using built-in docs:", err);
    _theologyDocsCache = BASE_DOCS;
  }
  return _theologyDocsCache;
}

export async function renderExplorePage(mode, state, navigateFn) {
  if (mode === "theology") {
    let activeEra = null;
    const baseLoaded = await loadTheologyDocs();
    const getAllDocs = () => [...getAiTheologyDocs(), ...baseLoaded];
    const draw = () => {
      const docs = getAllDocs(), grid = document.getElementById("theologyEraGrid"), listEl = document.getElementById("theologyList");
      if (!activeEra) {
        grid.style.display = "grid"; listEl.innerHTML = "";
        grid.innerHTML = ERA_CARDS.map(c => `<div class="era-tile" data-era="${c.id}"><div class="era-hero-box"><img src="${c.img}" alt="${c.label}" loading="lazy" onerror="this.onerror=null;this.src='./icon.svg';" /></div><div class="era-tile-title">${c.label}</div><div class="era-tile-count">${docs.filter(d => d.era === c.id).length}</div></div>`).join("");
        grid.querySelectorAll(".era-tile").forEach(t => t.onclick = () => { activeEra = t.dataset.era; draw(); });
      } else {
        grid.style.display = "none";
        const rows = docs.filter(d => d.era === activeEra).map((d, i) => `<div class="sermon-card" style="flex-direction:column;align-items:stretch;gap:6px;"><div style="font-size:0.75rem;font-weight:700;color:var(--accent-gold);">${d.era} • ${d.author}</div><strong>${d.title}</strong><p style="margin:0;line-height:1.55;">“${d.text}”</p><div style="display:flex;gap:8px;align-items:center;"><button type="button" class="primary" data-ins-th="${docs.indexOf(d)}">+ Add to Sermon</button><a href="${d.url || "https://monergism.com"}" target="_blank" rel="noopener" class="icon-mini" style="text-decoration:none;display:inline-flex;align-items:center;">🌐 Source ↗</a></div></div>`).join("");
        listEl.innerHTML = `<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px;"><button type="button" id="btnBackTheologyEras" class="icon-mini">← Eras</button><strong style="color:var(--accent);">${activeEra}</strong><button type="button" id="btnAiHarvestEra" class="primary" style="font-size:0.75rem;padding:4px 9px;">✨ AI Find Quotes</button></div>${rows}`;
        document.getElementById("btnBackTheologyEras").onclick = () => { activeEra = null; draw(); };
        document.getElementById("btnAiHarvestEra").onclick = async () => { const btn = document.getElementById("btnAiHarvestEra"); btn.disabled = true; btn.textContent = "⏳ Searching..."; try { await harvestEraQuotes(activeEra); draw(); } catch (e) { alert(e.message); btn.disabled = false; btn.textContent = "✨ AI Find Quotes"; } };
        listEl.querySelectorAll("[data-ins-th]").forEach(b => b.onclick = async () => { const d = docs[Number(b.dataset.insTh)]; await navigateFn("study"); const ed = document.getElementById("sermonEditor"); if (ed) { ed.focus(); document.execCommand("insertHTML", false, `<blockquote><strong>${d.author} (${d.title}):</strong> “${d.text}”</blockquote><p><br></p>`); } });
      }
    };
    draw();
  } else {
    const list = getQuotes();
    if (document.getElementById("quotesCountBadge")) document.getElementById("quotesCountBadge").textContent = `${list.length} saved`;
    document.getElementById("quotesList").innerHTML = list.length ? list.map((q, i) => `<div class="sermon-card" style="flex-direction:column;align-items:stretch;gap:6px;"><strong style="color:var(--accent);">${q.ref}</strong><p style="margin:0;line-height:1.5;">“${q.text}”</p><div style="display:flex;gap:8px;"><button type="button" data-qj="${i}">📖 Open</button><button type="button" class="primary" data-qi="${i}">+ Sermon</button><button type="button" data-qd="${i}" style="color:#b91c1c;">🗑</button></div></div>`).join("") : '<div style="padding:18px;text-align:center;color:var(--text-muted);">Tap any verse in Study and press <strong>🔖 Quote</strong> to save it here.</div>';
    document.querySelectorAll("[data-qj]").forEach(b => b.onclick = async () => { const q = list[Number(b.dataset.qj)]; state.bookId = q.bookId; state.chapter = q.chapter; state.selectedVerse = q.verse; await navigateFn("study"); });
    document.querySelectorAll("[data-qi]").forEach(b => b.onclick = async () => { const q = list[Number(b.dataset.qi)]; await navigateFn("study"); const ed = document.getElementById("sermonEditor"); if (ed) { ed.focus(); document.execCommand("insertHTML", false, `<blockquote><strong>${q.ref}:</strong> “${q.text}”</blockquote><p><br></p>`); } });
    document.querySelectorAll("[data-qd]").forEach(b => b.onclick = () => { list.splice(Number(b.dataset.qd), 1); saveQuotes(list); renderExplorePage("quotes", state, navigateFn); });
  }
}
