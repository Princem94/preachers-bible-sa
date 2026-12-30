import fs from "node:fs";
import { execSync } from "node:child_process";

const OT_SET = 'new Set(["GEN","EXO","LEV","NUM","DEU","JOS","JDG","RUT","1SA","2SA","1KI","2KI","1CH","2CH","EZR","NEH","EST","JOB","PSA","PRO","ECC","SNG","ISA","JER","LAM","EZK","DAN","HOS","JOL","AMO","OBA","JON","MIC","NAM","HAB","ZEP","HAG","ZEC","MAL"])';

let ai = fs.readFileSync("js/ai-study.js", "utf8");
ai = ai.replace(/for \(const c of comms\.slice\(0, 3\)\)/g, "for (const c of comms)");

const chipHelper = `
    if (showInsert) {
      const refNow = getRef();
      const isOT = ${OT_SET}.has(state.bookId);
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
      addChip(isOT ? \`🔍 Key Hebrew word in \${refNow}\` : \`🔍 Key Greek word in \${refNow}\`, () => {
        askGemini(\`Identify the most significant original \${isOT ? "Hebrew" : "Greek"} word(s) in \${refNow}, including Strong's number, lemma, transliteration, and theological nuance in context.\`);
      });
      if (pickedComm) {
        addChip(\`📜 Read \${pickedComm.name} on \${refNow}\`, () => {
          drawer.classList.remove("open");
          if (typeof window.openCommentaryFor === "function") window.openCommentaryFor(pickedComm.id);
        });
      }
      addChip(\`🏛️ Historical & cultural context of \${refNow}\`, () => {
        askGemini(\`Explain the relevant ancient historical, geographical, and cultural background behind the key terms and setting of \${refNow}.\`);
      });
      wrap.appendChild(sugBox);
    }`;

ai = ai.replace(/(\s*messages\.appendChild\(wrap\);)/, `${chipHelper}\n$1`);
fs.writeFileSync("js/ai-study.js", ai);

let app = fs.readFileSync("js/app.js", "utf8");
if (!app.includes("window.openCommentaryFor")) {
  app += `\nwindow.openCommentaryFor = (commId) => { if (commId) state.commentaryId = commId; navigate("commentary"); };\n`;
  fs.writeFileSync("js/app.js", app);
}

let sw = fs.readFileSync("sw.js", "utf8");
sw = sw.replace(/const CACHE_NAME\s*=\s*["'][^"']+["'];/, `const CACHE_NAME = "preachers-bible-sa-v150-s2-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);

["js/ai-study.js", "js/app.js", "sw.js"].forEach(f => execSync(`node --check ${f}`));
console.log("✓ Step 2 complete & syntax verified: dynamic AI suggestions + all available commentators wired.");
