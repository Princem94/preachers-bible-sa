import { callGeminiCascade, buildDailyBriefPrompt } from "./theology-ai.js";
import { getCommentatorsForBook, CommentaryService } from "./commentary.js";
import { BOOK_METADATA } from "./config.js";

const GEMINI_KEY_STORAGE = "preachers_bible_gemini_key";
let chatHistory = [];

function getGeminiKey(forcePrompt = false) {
  let k = (localStorage.getItem(GEMINI_KEY_STORAGE) || "").trim();
  if (!k || forcePrompt) {
    const entered = prompt("Enter your Gemini API Key (AI Studio \"AIza...\" or Express Mode \"AQ....\") — saved on this device:", k);
    if (entered !== null && entered.trim()) {
      k = entered.trim();
      localStorage.setItem(GEMINI_KEY_STORAGE, k);
    }
  }
  return k;
}

export function initBibleAiDrawer(state, getEditorFn) {
  const drawer = document.getElementById("aiStudyDrawer");
  const btnOpen = document.getElementById("btnOpenAiStudy");
  const btnClose = document.getElementById("btnCloseAiDrawer");
  const btnKey = document.getElementById("btnAiSetKey");
  const btnClear = document.getElementById("btnAiClear");
  const btnSend = document.getElementById("btnAiSend");
  const input = document.getElementById("aiUserInput");
  const messages = document.getElementById("aiMessages");
  const btnExplainCur = document.getElementById("btnAiExplainCurrent");
  const btnFindVerse = document.getElementById("btnAiFindVerse");
  if (!drawer || !btnOpen) return;

  const getRef = () => {
    const b = BOOK_METADATA[state.bookId]?.name || state.bookId;
    return `${b} ${state.chapter}${state.selectedVerse ? ":" + state.selectedVerse : ""}`;
  };
  const appendMsg = (text, role, showInsert = false) => {
    const wrap = document.createElement("div");
    wrap.className = "ai-msg " + (role === "user" ? "ai-msg-user" : "ai-msg-bot");
    const body = document.createElement("div");
    body.style.whiteSpace = "pre-wrap";
    const esc = s => s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
    body.innerHTML = esc(text)
      .replace(/^###\s*(.+)$/gm, "<strong style=\"color:var(--accent);font-size:1rem;display:block;margin:6px 0 2px;\">$1</strong>")
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/^>\s*(.+)$/gm, "<div style=\"border-left:2px solid var(--accent-gold);padding-left:8px;opacity:0.9;margin:4px 0;\">$1</div>");
    wrap.appendChild(body);
    if (showInsert) {
      const ins = document.createElement("button");
      ins.type = "button";
      ins.className = "ai-insert-btn";
      ins.textContent = "+ Insert into Sermon";
      ins.onclick = () => {
        const ed = typeof getEditorFn === "function" ? getEditorFn() : document.getElementById("sermonEditor");
        if (!ed) return alert("Open Study or Sermons tab first.");
        ed.focus();
        const bq = document.createElement("blockquote");
        bq.innerHTML = `<strong>AI Study Note:</strong> ${body.textContent.replace(/\n/g, "<br>")}`;
        const p = document.createElement("p");
        p.innerHTML = "<br>";
        ed.appendChild(bq);
        ed.appendChild(p);
        ed.dispatchEvent(new Event("input", { bubbles: true }));
        drawer.classList.remove("open");
      };
      wrap.appendChild(ins);
    }
    if (showInsert) {
      const refNow = getRef();
      const isOT = new Set(["GEN","EXO","LEV","NUM","DEU","JOS","JDG","RUT","1SA","2SA","1KI","2KI","1CH","2CH","EZR","NEH","EST","JOB","PSA","PRO","ECC","SNG","ISA","JER","LAM","EZK","DAN","HOS","JOL","AMO","OBA","JON","MIC","NAM","HAB","ZEP","HAG","ZEC","MAL"]).has(state.bookId);
      const availComms = getCommentatorsForBook(state.bookId);
      const pickedComm = availComms[Math.floor(Math.random() * availComms.length)] || availComms[0];
      const sugBox = document.createElement("div");
      sugBox.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;padding-top:8px;border-top:1px dashed var(--border-color);";
      const addChip = (label, fn) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "ai-chip";
        b.style.cssText = "font-size:0.74rem;padding:4px 9px;white-space:normal;text-align:left;";
        b.textContent = label;
        b.onclick = fn;
        sugBox.appendChild(b);
      };
      addChip(isOT ? `🔍 Key Hebrew word in ${refNow}` : `🔍 Key Greek word in ${refNow}`, () => {
        askGemini(`Identify the most significant original ${isOT ? "Hebrew" : "Greek"} word(s) in ${refNow}, including Strong's number, lemma, transliteration, and theological nuance in context.`);
      });
      if (pickedComm) {
        addChip(`📜 Read ${pickedComm.name} on ${refNow}`, () => {
          drawer.classList.remove("open");
          if (typeof window.openCommentaryFor === "function") window.openCommentaryFor(pickedComm.id);
        });
      }
      addChip(`🏛️ Historical & cultural context of ${refNow}`, () => {
        askGemini(`Explain the relevant ancient historical, geographical, and cultural background behind the key terms and setting of ${refNow}.`);
      });
      wrap.appendChild(sugBox);
    }

    messages.appendChild(wrap);
    messages.scrollTop = messages.scrollHeight;
    return body;
  };
  
  async function getLocalCommentaryContext() {
    const comms = getCommentatorsForBook(state.bookId);
    const snippets = [];
    for (const [label, path] of [["KJV","data/bibles/kjv.json"],["ASV","data/bibles/asv.json"],["CZB24","data/czb24.json"],["Greek","data/bibles/ognt.json"]]) {
      const bData = await fetch(path).then(r => r.ok ? r.json() : null).catch(() => null);
      const chData = bData?.[state.bookId]?.[String(state.chapter)];
      if (!chData) continue;
      const v = state.selectedVerse ? String(state.selectedVerse) : "1";
      const txt = chData[v] || Object.entries(chData).slice(0, 3).map(([k, val]) => k + ":" + val).join(" ");
      if (txt) snippets.push(`[${label}]: ${txt.slice(0, 400)}`);
    }
    for (const c of comms) {
      const ch = await CommentaryService.getChapter(c.id, state.bookId, state.chapter);
      if (!ch) continue;
      const vKey = state.selectedVerse ? String(state.selectedVerse) : null;
      const raw = (vKey && ch[vKey]) || ch["intro"] || ch["chapter"] || Object.values(ch)[0] || "";
      if (raw) snippets.push(`[${c.name}]: ${raw.slice(0, 900)}`);
    }
    try {
      const customTh = await fetch("./data/theology-quotes.json").then(r => r.ok ? r.json() : []).catch(() => []);
      customTh.forEach(d => snippets.push(`[Theology Library • ${d.era} — ${d.author} (${d.title})]: ${d.text}`));
    } catch {}
    return snippets.length ? "\n\nBuilt-in App Commentaries on this passage:\n" + snippets.join("\n") : "";
  }

  async function askGemini(promptText, displayLabel = null) {
    const q = (promptText || input.value).trim(); if (!q) return;
    const apiKey = getGeminiKey(false); if (!apiKey) return appendMsg("⚠️ Tap '🔑 Key' above to paste your Gemini API key.", "bot");
    input.value = ""; appendMsg(displayLabel || q, "user"); chatHistory.push({ role: "user", parts: [{ text: q }] }); btnSend.disabled = true;
    const loadingEl = appendMsg("", "bot", false); loadingEl.innerHTML = '<span class="ai-thinking"><span class="ai-spinner"></span><span>Thinking & consulting...</span></span>';
    const commCtx = await getLocalCommentaryContext();
    const sys = "You are a scholarly Bible study assistant inside Preacher's Bible SA (open passage: " + getRef() + "). RULES: Do NOT recite the full Bible passage. Cite built-in commentaries below when relevant, with exact Book Chapter:Verse refs and concise sermon-ready points." + commCtx;
    try { const reply = await callGeminiCascade(sys, chatHistory, apiKey); chatHistory.push({ role: "model", parts: [{ text: reply }] }); loadingEl.parentElement.remove(); appendMsg(reply, "bot", true); }
    catch (err) { chatHistory.pop(); loadingEl.textContent = "⚠️ " + err.message; } finally { btnSend.disabled = false; input.focus(); }
  }
  btnOpen.onclick = () => { drawer.classList.add("open"); if (btnExplainCur) btnExplainCur.textContent = "📜 Explain " + getRef(); setTimeout(() => input.focus(), 100); };
  btnClose.onclick = () => drawer.classList.remove("open");
  btnKey.onclick = () => { if (getGeminiKey(true)) appendMsg("🔑 Gemini API key saved.", "bot"); };
  btnClear.onclick = () => { chatHistory = []; messages.innerHTML = '<div class="ai-msg ai-msg-bot">Cleared. Ask about any verse or passage.</div>'; };
  btnSend.onclick = () => askGemini(); input.onkeydown = (e) => { if (e.key === "Enter") askGemini(); };
  if (btnExplainCur) btnExplainCur.onclick = () => askGemini("Give concise pastoral commentary and preaching themes for " + getRef() + ".");
  if (btnFindVerse) { const briefBtn = document.createElement("button"); briefBtn.type = "button"; briefBtn.className = "ai-chip"; briefBtn.textContent = "📰 Daily Brief"; btnFindVerse.parentElement?.appendChild(briefBtn); briefBtn.onclick = async () => askGemini(buildDailyBriefPrompt(await getLocalCommentaryContext()), "📰 Daily Reformed Briefing (200 words)"); btnFindVerse.onclick = () => { input.value = "Where in the Bible does it say "; input.focus(); }; }
}
