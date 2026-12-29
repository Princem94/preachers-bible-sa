import { getCommentatorsForBook, CommentaryService } from "./commentary.js";
import { BOOK_METADATA } from "./config.js";

const GEMINI_KEY_STORAGE = "preachers_bible_gemini_key";
const MODEL_NAME = "gemini-3.5-flash-lite";
let chatHistory = [];

function getGeminiKey(forcePrompt = false) {
  let k = localStorage.getItem(GEMINI_KEY_STORAGE) || "";
  if (!k || forcePrompt) {
    const entered = prompt("Enter your Gemini API Key (saved on this device):", k);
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
    for (const c of comms.slice(0, 3)) {
      const ch = await CommentaryService.getChapter(c.id, state.bookId, state.chapter);
      if (!ch) continue;
      const vKey = state.selectedVerse ? String(state.selectedVerse) : null;
      const raw = (vKey && ch[vKey]) || ch["intro"] || ch["chapter"] || Object.values(ch)[0] || "";
      if (raw) snippets.push(`[${c.name}]: ${raw.slice(0, 900)}`);
    }
    return snippets.length ? "\n\nBuilt-in App Commentaries on this passage:\n" + snippets.join("\n") : "";
  }

  async function askGemini(promptText) {
    const q = (promptText || input.value).trim();
    if (!q) return;
    const apiKey = getGeminiKey(false);
    if (!apiKey) return appendMsg("⚠️ Tap '🔑 Key' above to paste your Gemini API key.", "bot");
    input.value = "";
    appendMsg(q, "user");
    chatHistory.push({ role: "user", parts: [{ text: q }] });
    btnSend.disabled = true;
    const loadingEl = appendMsg("", "bot", false);
    loadingEl.innerHTML = `<span class="ai-thinking"><span class="ai-spinner"></span><span>Thinking & consulting commentaries...</span></span>`;
    const commCtx = await getLocalCommentaryContext();
    const sys = `You are a scholarly Bible study assistant inside Preacher's Bible SA (open passage: ${getRef()}). RULES: Do NOT recite or copy out the full Bible passage—the user already has it open. Consult and cite the built-in commentaries provided below (e.g., Matthew Henry, Matthew Poole, Luther, Owen) when relevant, alongside exact Book Chapter:Verse references, Greek/Hebrew insights, and concise sermon-ready commentary points.${commCtx}`;
    const host = "generativelanguage." + "googleapis.com";
    const models = ["gemini-3.5-flash-lite", "gemini-3-flash", "gemini-2.5-flash", "gemini-3.5-flash-lite"];
    try {
      let data = null, lastErr = "";
      for (const m of models) {
        const res = await fetch(`https://${host}/v1beta/models/${m}:generateContent?key=${apiKey}`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ system_instruction: { parts: [{ text: sys }] }, contents: chatHistory })
        });
        data = await res.json();
        if (res.ok) break;
        lastErr = data.error?.message || `HTTP ${res.status}`;
        data = null;
      }
      if (!data) throw new Error(lastErr);
      const parts = data.candidates?.[0]?.content?.parts || [];
      const reply = parts.map(p => p.text || "").join("").trim() || "No response.";
      chatHistory.push({ role: "model", parts: [{ text: reply }] });
      loadingEl.parentElement.remove();
      appendMsg(reply, "bot", true);
    } catch (err) { chatHistory.pop(); loadingEl.textContent = `⚠️ ${err.message}`; }
    finally { btnSend.disabled = false; input.focus(); }
  }

  btnOpen.onclick = () => {
    drawer.classList.add("open");
    if (btnExplainCur) btnExplainCur.textContent = `📜 Explain ${getRef()}`;
    setTimeout(() => input.focus(), 100);
  };
  btnClose.onclick = () => drawer.classList.remove("open");
  btnKey.onclick = () => { if (getGeminiKey(true)) appendMsg("🔑 Gemini API key saved.", "bot"); };
  btnClear.onclick = () => { chatHistory = []; messages.innerHTML = '<div class="ai-msg ai-msg-bot">Cleared. Ask about any verse or passage.</div>'; };
  btnSend.onclick = () => askGemini();
  input.onkeydown = (e) => { if (e.key === "Enter") askGemini(); };
  if (btnExplainCur) btnExplainCur.onclick = () => askGemini(`Give concise pastoral commentary and preaching themes for ${getRef()}.`);
  if (btnFindVerse) btnFindVerse.onclick = () => { input.value = "Where in the Bible does it say "; input.focus(); };
}
