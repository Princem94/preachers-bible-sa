import { callGeminiCascade, buildDailyBriefPrompt } from "./theology-ai.js";
import { getCommentatorsForBook, CommentaryService } from "./commentary.js";
import { BOOK_METADATA } from "./config.js";
import { searchTheologyBooks } from "./theology-rag.js";

const GEMINI_KEY_STORAGE = "preachers_bible_gemini_key";
let chatHistory = [], aiScope = "All";

function getGeminiKey(forcePrompt = false) {
  let k = (localStorage.getItem(GEMINI_KEY_STORAGE) || "").trim();
  if (!k || forcePrompt) {
    const entered = prompt("Enter your Gemini API Key (AI Studio \"AIza...\" or Express Mode \"AQ....\"):", k);
    if (entered !== null && entered.trim()) { k = entered.trim(); localStorage.setItem(GEMINI_KEY_STORAGE, k); }
  }
  return k;
}

export function initBibleAiDrawer(state, getEditorFn) {
  const drawer = document.getElementById("aiStudyDrawer"), btnOpen = document.getElementById("btnOpenAiStudy");
  const btnClose = document.getElementById("btnCloseAiDrawer"), btnKey = document.getElementById("btnAiSetKey");
  const btnClear = document.getElementById("btnAiClear"), btnSend = document.getElementById("btnAiSend");
  const input = document.getElementById("aiUserInput"), messages = document.getElementById("aiMessages");
  const btnExplainCur = document.getElementById("btnAiExplainCurrent"), btnFindVerse = document.getElementById("btnAiFindVerse");
  if (!drawer || !btnOpen) return;

  if (btnExplainCur && !document.getElementById("aiScopeBar")) {
    const scopeBar = document.createElement("div");
    scopeBar.id = "aiScopeBar";
    scopeBar.style.cssText = "display:flex;gap:6px;padding:6px 12px;border-bottom:1px solid var(--border-color);align-items:center;font-size:0.78rem;";
    scopeBar.innerHTML = `<span style="opacity:0.7;">Scope:</span>` + ["All", "Bible", "Theology Books"].map(sc =>
      `<button type="button" class="ai-chip ai-scope-pill" data-scope="${sc}" style="padding:3px 9px;font-size:0.75rem;${sc === aiScope ? "background:var(--accent);color:#fff;" : ""}">${sc}</button>`
    ).join("");
    btnExplainCur.parentElement.parentElement.insertBefore(scopeBar, btnExplainCur.parentElement);
    scopeBar.querySelectorAll(".ai-scope-pill").forEach(b => b.onclick = () => {
      aiScope = b.dataset.scope;
      scopeBar.querySelectorAll(".ai-scope-pill").forEach(x => { x.style.background = x.dataset.scope === aiScope ? "var(--accent)" : ""; x.style.color = x.dataset.scope === aiScope ? "#fff" : ""; });
    });
  }

  const getRef = () => `${BOOK_METADATA[state.bookId]?.name || state.bookId} ${state.chapter}${state.selectedVerse ? ":" + state.selectedVerse : ""}`;
  const appendMsg = (text, role, showInsert = false) => {
    const wrap = document.createElement("div");
    wrap.className = "ai-msg " + (role === "user" ? "ai-msg-user" : "ai-msg-bot");
    const body = document.createElement("div"); body.style.whiteSpace = "pre-wrap";
    const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    body.innerHTML = esc(text).replace(/^###\s*(.+)$/gm, "<strong style=\"color:var(--accent);font-size:1rem;display:block;margin:6px 0 2px;\">$1</strong>").replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/^>\s*(.+)$/gm, "<div style=\"border-left:2px solid var(--accent-gold);padding-left:8px;opacity:0.9;margin:4px 0;\">$1</div>");
    wrap.appendChild(body);
    if (showInsert) {
      const ins = document.createElement("button"); ins.type = "button"; ins.className = "ai-insert-btn"; ins.textContent = "+ Insert into Sermon";
      ins.onclick = () => {
        const ed = typeof getEditorFn === "function" ? getEditorFn() : document.getElementById("sermonEditor");
        if (!ed) return alert("Open Study or Sermons tab first.");
        ed.focus();
        const bq = document.createElement("blockquote"); bq.innerHTML = `<strong>AI Study Note:</strong> ${body.textContent.replace(/\n/g, "<br>")}`;
        const p = document.createElement("p"); p.innerHTML = "<br>"; ed.appendChild(bq); ed.appendChild(p);
        ed.dispatchEvent(new Event("input", { bubbles: true })); drawer.classList.remove("open");
      };
      wrap.appendChild(ins);
      const refNow = getRef(), sugBox = document.createElement("div");
      sugBox.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;padding-top:8px;border-top:1px dashed var(--border-color);";
      [
        [`⚖️ Compare Reformed theologians on ${refNow}`, () => askGemini(`Compare and contrast how different Reformed theologians in our library treat ${refNow}, noting agreements, distinct emphases, and exact [Author, Work, Page] citations.`)],
        [`🔍 Original language & exegesis of ${refNow}`, () => askGemini(`Examine the key original Hebrew/Greek terms, grammar, and historical context of ${refNow} for sermon preparation.`)],
        [`🏛️ Doctrinal & Christological synthesis`, () => askGemini(`Synthesize the core doctrine of ${refNow} across redemptive history with citations from our theology books.`)]
      ].forEach(([lbl, fn]) => { const b = document.createElement("button"); b.type = "button"; b.className = "ai-chip"; b.style.cssText = "font-size:0.74rem;padding:4px 9px;white-space:normal;text-align:left;"; b.textContent = lbl; b.onclick = fn; sugBox.appendChild(b); });
      wrap.appendChild(sugBox);
    }
    messages.appendChild(wrap); messages.scrollTop = messages.scrollHeight; return body;
  };

  async function buildStudyContext(userQuery) {
    const snippets = [], bookName = BOOK_METADATA[state.bookId]?.name || state.bookId;
    if (aiScope !== "Theology Books") {
      for (const [lbl, p] of [["KJV", "data/bibles/kjv.json"], ["ASV", "data/bibles/asv.json"], ["CZB24", "data/czb24.json"]]) {
        const ch = (await fetch(p).then(r => r.ok ? r.json() : null).catch(() => null))?.[state.bookId]?.[String(state.chapter)];
        if (ch) snippets.push(`[${lbl}]: ${(ch[String(state.selectedVerse || 1)] || Object.values(ch).slice(0, 2).join(" ")).slice(0, 400)}`);
      }
      for (const c of getCommentatorsForBook(state.bookId).slice(0, 3)) {
        const ch = await CommentaryService.getChapter(c.id, state.bookId, state.chapter);
        const raw = ch && ((state.selectedVerse && ch[String(state.selectedVerse)]) || ch.intro || ch.chapter || Object.values(ch)[0]);
        if (raw) snippets.push(`[${c.name}]: ${raw.slice(0, 750)}`);
      }
    }
    if (aiScope !== "Bible") {
      const hits = await searchTheologyBooks({ query: userQuery, bookName, chapter: state.chapter, verse: state.selectedVerse, maxChunks: 6 });
      hits.forEach(h => snippets.push(`[${h.meta.author}, "${h.meta.title}", p. ${h.chunk.page} (${h.meta.era}, ${h.meta.year})]: ${h.chunk.text}`));
    }
    return snippets.length ? `\n\nRetrieved Library & Commentary Context (Scope: ${aiScope}):\n` + snippets.join("\n") : "";
  }

  async function askGemini(promptText, displayLabel = null) {
    const q = (promptText || input.value).trim(); if (!q) return;
    const apiKey = getGeminiKey(false); if (!apiKey) return appendMsg("⚠️ Tap '🔑 Key' above to paste your Gemini API key.", "bot");
    input.value = ""; appendMsg(displayLabel || q, "user"); chatHistory.push({ role: "user", parts: [{ text: q }] }); btnSend.disabled = true;
    const loadingEl = appendMsg("", "bot", false); loadingEl.innerHTML = '<span class="ai-thinking"><span class="ai-spinner"></span><span>Searching library & analyzing...</span></span>';
    const ctx = await buildStudyContext(q);
    const sys = `You are a Logos-style Reformed Study Assistant inside Preacher's Bible SA (open passage: ${getRef()}, search scope: ${aiScope}). RULES: 1) Do NOT recite the full Bible passage. 2) Cite retrieved theology books strictly as [Author, Work, Page] and Scripture as Book Chapter:Verse. 3) Provide critical comparative theological analysis—highlight agreements, distinct emphases, and nuances between authors rather than superficial summaries.${ctx}`;
    try { const reply = await callGeminiCascade(sys, chatHistory, apiKey); chatHistory.push({ role: "model", parts: [{ text: reply }] }); loadingEl.parentElement.remove(); appendMsg(reply, "bot", true); }
    catch (err) { chatHistory.pop(); loadingEl.textContent = "⚠️ " + err.message; } finally { btnSend.disabled = false; input.focus(); }
  }

  btnOpen.onclick = () => { drawer.classList.add("open"); if (btnExplainCur) btnExplainCur.textContent = "📜 Explain " + getRef(); setTimeout(() => input.focus(), 100); };
  btnClose.onclick = () => drawer.classList.remove("open");
  btnKey.onclick = () => { if (getGeminiKey(true)) appendMsg("🔑 Gemini API key saved.", "bot"); };
  btnClear.onclick = () => { chatHistory = []; messages.innerHTML = '<div class="ai-msg ai-msg-bot">Cleared. Ask about any passage or theology book.</div>'; };
  btnSend.onclick = () => askGemini(); input.onkeydown = (e) => { if (e.key === "Enter") askGemini(); };
  if (btnExplainCur) btnExplainCur.onclick = () => askGemini("Give concise pastoral commentary, comparative Reformed insights, and preaching themes for " + getRef() + ".");
  if (btnFindVerse) {
    if (!btnFindVerse.parentElement?.querySelector(".btn-daily-brief")) {
      const briefBtn = document.createElement("button"); briefBtn.type = "button"; briefBtn.className = "ai-chip btn-daily-brief"; briefBtn.textContent = "📰 Daily Brief";
      btnFindVerse.parentElement?.appendChild(briefBtn);
      briefBtn.onclick = async () => askGemini(buildDailyBriefPrompt(await buildStudyContext("justification providence Christ")), "📰 Daily Reformed Briefing (200 words)");
    }
    btnFindVerse.onclick = () => { input.value = "Where in the Bible does it say "; input.focus(); };
  }
}
