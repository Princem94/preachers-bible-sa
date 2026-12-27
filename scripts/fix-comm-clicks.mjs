import fs from "node:fs";

// 1. Fix js/bible.js: ensure available[0] is used (not array `available`) and bind btnVerseComm reliably
let bible = fs.readFileSync("js/bible.js", "utf8");
bible = bible.replace(/state\.commentaryId\s*=\s*available\?\.id\s*\|\|\s*"mhm";/g, 'state.commentaryId = available[0]?.id || "mhm";');
bible = bible.replace(/const comm = available\.find\(c => c\.id === state\.commentaryId\) \|\| available;/g, 'const comm = available.find(c => c.id === state.commentaryId) || available[0];');
bible = bible.replace(/Object\.values\(data\)\s*\|\|\s*""/g, 'Object.values(data)[0] || ""');

if (!bible.includes('btnVerseComm')) {
  bible = bible.replace(
    /(\$\("btnInsertRef"\)\.onclick\s*=\s*\(\)\s*=>\s*onInsertVerse\(false\);)/,
    `$1\n  if ($("btnVerseComm")) $("btnVerseComm").onclick = () => { if (typeof setCommDrawer === "function") setCommDrawer(true, state.selectedVerse); };`
  );
} else {
  bible = bible.replace(
    /if\s*\(\$\("btnVerseComm"\)\)\s*\$\("btnVerseComm"\)\.onclick\s*=\s*[^;]+;/g,
    'if ($("btnVerseComm")) $("btnVerseComm").onclick = () => setCommDrawer(true, state.selectedVerse);'
  );
}
fs.writeFileSync("js/bible.js", bible);
console.log("✓ Fixed js/bible.js");

// 2. Fix js/app.js: ensure list[0] is used and both Commentary & Sermons nav buttons are wired
let app = fs.readFileSync("js/app.js", "utf8");
app = app.replace(/state\.commentaryId\s*=\s*list\?\.id\s*\|\|\s*"mhm";/g, 'state.commentaryId = list[0]?.id || "mhm";');
app = app.replace(/const comm = list\.find\(c => c\.id === state\.commentaryId\) \|\| list;/g, 'const comm = list.find(c => c.id === state.commentaryId) || list[0];');

if (!app.includes('$("btnNavCommentary").onclick')) {
  app = app.replace(
    /(\$\("btnNavSermons"\)\.onclick\s*=\s*\(\)\s*=>\s*navigate\("sermons"\);)/,
    `$1\nif ($("btnNavCommentary")) $("btnNavCommentary").onclick = () => navigate("commentary");`
  );
}
fs.writeFileSync("js/app.js", app);
console.log("✓ Fixed js/app.js");

// 3. Ensure pages/sermons.html exists (in case file was named sermoms.html)
if (!fs.existsSync("pages/sermons.html") && fs.existsSync("pages/sermoms.html")) {
  fs.copyFileSync("pages/sermoms.html", "pages/sermons.html");
  console.log("✓ Copied pages/sermoms.html -> pages/sermons.html");
}
