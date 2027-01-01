import fs from "node:fs";
import { getLiturgicalContext } from "../js/liturgical.js";
import { buildDailyBriefPrompt } from "../js/theology-ai.js";
const key = process.env.GEMINI_API_KEY;
if (!key) { console.log("No GEMINI_API_KEY secret set; skipping."); process.exit(0); }
const lit = getLiturgicalContext(new Date(Date.now() + 2 * 3600 * 1000));
const prompt = buildDailyBriefPrompt("", lit);
const url = "https://googleapis.com" + encodeURIComponent(key);
const res = await fetch(url, {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }] })
});
const j = await res.json();
const text = (j?.candidates?.[0]?.content?.parts || []).map(p => p.text || "").join("").trim();
if (text) {
  fs.writeFileSync("data/daily-brief.json", JSON.stringify({ dayKey: lit.dayKey, generatedAt: new Date().toISOString(), text }, null, 2));
  console.log("Saved data/daily-brief.json for", lit.dayKey);
} else {
  console.error("Empty response:", JSON.stringify(j));
  process.exit(1);
}
