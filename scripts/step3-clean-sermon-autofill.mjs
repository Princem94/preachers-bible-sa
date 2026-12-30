import fs from "node:fs";
import { execSync } from "node:child_process";

let ed = fs.readFileSync("js/editor.js", "utf8");
ed = ed.replace(
  /export function createNewSermon\(state, isInitial = false\) \{[\s\S]*?localStorage\.setItem\(STORAGE_KEY, JSON\.stringify\(state\.sermons\)\);\s*\}/,
  `export function createNewSermon(state) {
  const s = {
    id: "sermon_" + Date.now(),
    title: "",
    series: "",
    date: new Date().toISOString().split("T")[0],
    passage: "",
    tags: "",
    content: ""
  };
  state.sermons.unshift(s);
  state.activeSermonId = s.id;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.sermons));
}

export function autoFillSermonDetails(state, bookName, chapter, verse, verseText = "") {
  const active = state.sermons.find(x => x.id === state.activeSermonId);
  if (!active) return;
  const ref = verse ? \`\${bookName} \${chapter}:\${verse}\` : \`\${bookName} \${chapter}\`;
  if (!active.passage) active.passage = ref;
  else if (verse && active.passage.startsWith(\`\${bookName} \${chapter}:\`) && !active.passage.includes(String(verse))) {
    const startV = active.passage.split(":")[1].split("-")[0];
    active.passage = \`\${bookName} \${chapter}:\${startV}-\${verse}\`;
  }
  const clean = String(verseText).replace(/<[^>]+>/g, " ").replace(/\\s+/g, " ").trim();
  const themes = ["grace","faith","love","salvation","christ","jesus","spirit","life","truth","hope","peace","kingdom","mercy","sin","cross","prayer","word","glory","church","wisdom"];
  const found = themes.filter(t => new RegExp("\\\\b" + t + "\\\\b", "i").test(clean)).slice(0, 4);
  if (!active.tags && found.length) active.tags = found.join(", ");
  if (!active.title) {
    const lead = clean.split(/[.;:!?]/)[0].split(/\\s+/).slice(0, 6).join(" ").replace(/[,—“”"']+$/g, "");
    active.title = lead ? \`\${lead} (\${ref})\` : \`Study on \${ref}\`;
  }
  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  setVal("metaPassage", active.passage);
  setVal("metaTags", active.tags);
  setVal("metaTitle", active.title);
  const sum = document.getElementById("metaSummaryTitle");
  if (sum) sum.textContent = active.title || "Untitled Sermon";
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.sermons));
}`
);
fs.writeFileSync("js/editor.js", ed);

let app = fs.readFileSync("js/app.js", "utf8");
app = app.replace(
  /import \{ loadSermons, createNewSermon, initEditorPane, exportSermon, parseScriptureReferences \} from "\.\/editor\.js";/,
  `import { loadSermons, createNewSermon, initEditorPane, exportSermon, parseScriptureReferences, autoFillSermonDetails } from "./editor.js";`
);
app = app.replace(
  /(document\.execCommand\("insertHTML", false, snippet\);)/,
  `$1\n      autoFillSermonDetails(state, BOOK_METADATA[state.bookId].name, state.chapter, state.selectedVerse, verses[state.selectedVerse]);`
);
app = app.replace(
  /(editor\.dispatchEvent\(new Event\("input", \{ bubbles: true \}\)\);)/g,
  `$1\n        autoFillSermonDetails(state, bookName, state.chapter, state.selectedVerse, quote);`
);
fs.writeFileSync("js/app.js", app);

let sw = fs.readFileSync("sw.js", "utf8");
sw = sw.replace(/const CACHE_NAME\s*=\s*["'][^"']+["'];/, `const CACHE_NAME = "preachers-bible-sa-v150-s3-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);

["js/editor.js", "js/app.js", "sw.js"].forEach(f => execSync(`node --check ${f}`));
console.log("✓ Step 3 complete & syntax verified: blank starter sermon + smart Details auto-fill.");
