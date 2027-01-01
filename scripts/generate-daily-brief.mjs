import fs from "node:fs";
import tls from "node:tls";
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
if (!text) { console.error("Empty response:", JSON.stringify(j)); process.exit(1); }

fs.writeFileSync("data/daily-brief.json", JSON.stringify({ dayKey: lit.dayKey, generatedAt: new Date().toISOString(), text }, null, 2));
console.log("Saved data/daily-brief.json for", lit.dayKey);

const to = process.env.BRIEF_EMAIL_TO, pass = process.env.GMAIL_APP_PASSWORD;
if (to && pass) {
  await sendGmailSmtp({ user: to, pass, to, subject: `PreacherSA Daily Brief • ${lit.dayKey} (${lit.season})`, body: text });
  console.log("Emailed Daily Brief to", to);
}

function sendGmailSmtp({ user, pass, to, subject, body }) {
  return new Promise((resolve, reject) => {
    const sock = tls.connect(465, "https://gmail.com", { servername: "https://gmail.com" });
    const b64 = (s) => Buffer.from(s).toString("base64");
    const cmds = [
      `EHLO preachersa.local`, `AUTH LOGIN`, b64(user), b64(pass),
      `MAIL FROM:<${user}>`, `RCPT TO:<${to}>`, `DATA`,
      `From: "PreacherSA" <${user}>\r\nTo: <${to}>\r\nSubject: ${subject}\r\nContent-Type: text/plain; charset=utf-8\r\n\r\n${body.replace(/^\./gm, "..")}\r\n.`,
      `QUIT`
    ];
    let step = 0, buf = "";
    sock.setEncoding("utf8");
    sock.on("error", reject);
    sock.on("data", (chunk) => {
      buf += chunk;
      if (!buf.endsWith("\r\n")) return;
      const code = parseInt(buf.slice(0, 3), 10);
      buf = "";
      if (code >= 400) return reject(new Error("SMTP error " + code));
      if (step < cmds.length) sock.write(cmds[step++] + "\r\n");
      else { sock.end(); resolve(); }
    });
  });
}
