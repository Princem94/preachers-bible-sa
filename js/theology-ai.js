export const AI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-flash-latest",
  "gemini-2.5-flash-lite",
  "gemini-2.5-flash",
  "gemma-3-27b-it",
  "gemma-3-12b-it"
];
const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const VERTEX_EXPRESS_BASE = "https://aiplatform.googleapis.com/v1/publishers/google/models";

// AI Studio keys ("AIza...") use the Generative Language REST API.
// Express Mode keys ("AQ....") work on the Generative Language API and can also
// be used against the Vertex AI Express Mode endpoint, so try both.
export function isSupportedGeminiKey(k) {
  return typeof k === "string" && (k.startsWith("AIza") || k.startsWith("AQ."));
}
function endpointsForKey(key) {
  if (key.startsWith("AIza")) return [{ id: "gemini", base: GEMINI_BASE, systemField: "system_instruction" }];
  if (key.startsWith("AQ.")) return [
    { id: "gemini", base: GEMINI_BASE, systemField: "system_instruction" },
    { id: "vertex", base: VERTEX_EXPRESS_BASE, systemField: "systemInstruction" }
  ];
  return [];
}
const WL = "reformed.org, answersingenesis.org, gotquestions.org, mljtrust.org, biblesprout.com, monergism.com, apuritansmind.com, reformedsynod.com, foundationrt.org, desiringgod.org, ligonier.org, gty.org, ccel.org, banneroftruth.org, 9marks.org";
export async function callGeminiCascade(sys, contents, apiKey) {
  const key = (apiKey || "").trim();
  let lastErr = "";
  let netErr = false;
  const lastMsg = contents[contents.length - 1];
  const userTxt = lastMsg?.parts?.[0]?.text || "";

  if (!key) throw new Error("No API key set. Tap 🔑 Key and paste your Gemini API key.");

  const endpoints = endpointsForKey(key);
  if (endpoints.length) {
    let badKey = false;
    for (const m of AI_MODELS) {
      const payload = m.startsWith("gemma")
        ? { contents: [{ role: "user", parts: [{ text: sys + "\n\n" + userTxt }] }] }
        : { contents };
      for (const ep of endpoints) {
        if (!m.startsWith("gemma")) payload[ep.systemField] = { parts: [{ text: sys }] };
        // Exact endpoints:
        // Generative Language: https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${apiKey}
        // Vertex Express:     https://aiplatform.googleapis.com/v1/publishers/google/models/${m}:generateContent?key=${apiKey}
        const endpoint = `${ep.base}/${m}:generateContent?key=${key}`;
        try {
          const r = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
          });
          let j = null;
          try { j = await r.json(); } catch { j = null; }
          const txt = (j?.candidates?.[0]?.content?.parts || []).map(p => p.text || "").join("").trim();
          if (r.ok && txt) return txt;
          const msg = j?.error?.message || ("HTTP " + r.status);
          lastErr = msg;
          // A bad/invalid key will fail identically for every model/endpoint - stop early.
          if (/API key not valid|API_KEY_INVALID|API key expired|permission denied/i.test(msg)) { badKey = true; break; }
        } catch (e) {
          netErr = true;
          lastErr = "Could not reach the Gemini API (" + (e?.message || e) + "). Check your internet connection and that no blocker is blocking generativelanguage.googleapis.com or aiplatform.googleapis.com.";
        }
      }
      if (badKey) break;
    }
  } else {
    lastErr = "That API key does not look like a Gemini key. Paste a Google AI Studio key (starts with \"AIza\") or a Vertex Express Mode key (starts with \"AQ.\").";
  }

  const freeKey = localStorage.getItem("preachers_freeai_key") || (key && !isSupportedGeminiKey(key) ? key : "");
  if (freeKey) {
    try {
      const r = await fetch("https://free.ai/api/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + freeKey },
        body: JSON.stringify({ model: "qwen7b", messages: [{ role: "system", content: sys }, { role: "user", content: userTxt }] })
      });
      let j = null;
      try { j = await r.json(); } catch { j = null; }
      const txt = j?.choices?.[0]?.message?.content?.trim();
      if (r.ok && txt) return txt;
      // Never let a broken fallback mask a clear Gemini error.
      if (!lastErr) lastErr = j?.error?.message || ("Fallback AI HTTP " + r.status);
    } catch (e) {
      if (!lastErr) lastErr = "Could not reach any AI service (" + (e?.message || e) + ").";
    }
  }

  if (netErr && !lastErr) lastErr = "Network error contacting the Gemini API.";
  throw new Error(lastErr || "All AI models busy. Try again shortly.");
}
export const getAiTheologyDocs = () => { try { return JSON.parse(localStorage.getItem("preachers_ai_theology_v1") || "[]"); } catch { return []; } };
export async function harvestEraQuotes(era) {
  const k = localStorage.getItem("preachers_bible_gemini_key") || localStorage.getItem("preachers_freeai_key");
  if (!k) throw new Error("Set your API key in ✨ AI first.");
  const raw = await callGeminiCascade("Return ONLY valid JSON.", [{ role: "user", parts: [{ text: "Return ONLY a valid JSON array of 5 authentic theological quotes from \"" + era + "\" theologians sourced from " + WL + ". Format: [{\"era\":\"" + era + "\",\"author\":\"Name\",\"title\":\"Work\",\"url\":\"https://...\",\"text\":\"Exact quote\"}]" }] }], k);
  const parsed = JSON.parse(raw.replace(/```json|```/g, "").trim());
  if (Array.isArray(parsed)) localStorage.setItem("preachers_ai_theology_v1", JSON.stringify([...parsed, ...getAiTheologyDocs()]));
}
export function buildDailyBriefPrompt(ctx, lit) {
  const d = new Date().toLocaleDateString("en-ZA", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  const cal = lit ? `Season: ${lit.season} (${lit.observance}). Scheduled 2027 Daily Readings: ${lit.reading.ot} & ${lit.reading.nt} (Theme: ${lit.reading.theme}).` : "";
  return `Write a rich, cohesive 350-word Daily Reformed Theological & Pastoral Briefing for ${d}. ${cal} RULES: 1) Base your Scripture exposition strictly on today's liturgical season and scheduled daily readings above—do NOT depend on any open UI tab. 2) Synthesize insights from our offline Reformed theology books, commentaries, and Scripture with exact [Author, Work, Page] or [Commentator, Passage] citations, plus trusted Reformed anchors (${WL}). 3) End with a brief pastoral application for prayer and preaching today.${ctx}`;
}
