import fs from "node:fs";

// 1. Patch pages/study.html
let study = fs.readFileSync("pages/study.html", "utf8");
if (!study.includes("btnToggleCommPane")) {
  study = study.replace(
    /<div class="pill-bar">[\s\S]*?<\/div>/,
    `<div class="pill-bar" style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
      <button id="btnPassagePill" class="passage-pill" title="Change Book, Chapter or Verse">
        <span id="passagePillText">John 3 • ESV</span> ▾
      </button>
      <button id="btnToggleCommPane" class="passage-pill" title="Open Offline Commentaries for Current Book">
        📜 <span id="commPillText">Notes</span>
      </button>
    </div>`
  );

  study = study.replace(
    /(<div class="picker-drawer collapsed" id="pickerDrawer">[\s\S]*?<\/div>)/,
    `$1
    <div id="commentaryDrawer" style="display:none; border-bottom:1px solid rgba(185,163,139,0.28); padding:10px 12px; background:var(--bg-elevated, rgba(0,0,0,0.03)); max-height:54%; overflow-y:auto;">
      <div style="display:flex; gap:6px; align-items:center; margin-bottom:6px;">
        <select id="selCommentary" style="flex:1; font-weight:600;"></select>
        <button id="btnCloseCommDrawer" title="Close Commentary" style="padding:4px 8px;">✕</button>
      </div>
      <div id="commAuthorSubtitle" style="font-size:0.78rem; color:var(--text-muted); margin-bottom:8px;"></div>
      <div id="commBody" style="font-family:var(--font-serif); font-size:0.95rem; line-height:1.6; white-space:pre-line;"></div>
    </div>`
  );

  study = study.replace(
    /(<button id="btnCrossRefs")/,
    `<button id="btnVerseComm" title="Read Commentary on Verse">📜 Comm</button>\n          $1`
  );

  fs.writeFileSync("pages/study.html", study);
  console.log("✓ Updated pages/study.html");
}

// 2. Patch js/bible.js
let bible = fs.readFileSync("js/bible.js", "utf8");
if (!bible.includes("./commentary.js")) {
  bible = `import { getCommentatorsForBook, CommentaryService } from "./commentary.js";\n` + bible;

  const commBlock = `
  let commDrawerOpen = false;

  function syncBookCommentators() {
    const available = getCommentatorsForBook(state.bookId);
    const bookName = BOOK_METADATA[state.bookId].name;
    if ($("commPillText")) $("commPillText").textContent = \`\${bookName} Notes (\${available.length})\`;
    const sel = $("selCommentary");
    if (!sel) return;
    sel.innerHTML = "";
    available.forEach(c => sel.add(new Option(\`\${c.name} — \${c.work}\`, c.id)));
    if (!available.some(c => c.id === state.commentaryId)) {
      state.commentaryId = available[0]?.id || "mhm";
    }
    sel.value = state.commentaryId;
  }

  async function renderCommentaryDrawer(targetVerse = null) {
    const available = getCommentatorsForBook(state.bookId);
    const comm = available.find(c => c.id === state.commentaryId) || available[0];
    if (!comm) return;
    const bookName = BOOK_METADATA[state.bookId].name;
    if ($("commAuthorSubtitle")) {
      $("commAuthorSubtitle").textContent = \`\${comm.name} • \${comm.work} • \${bookName} \${state.chapter}\${targetVerse ? ":" + targetVerse : ""}\`;
    }
    const bodyEl = $("commBody");
    if (!bodyEl) return;
    const data = await CommentaryService.getChapter(comm.id, state.bookId, state.chapter);
    if (!data) {
      bodyEl.innerHTML = \`<div style="font-size:0.85rem;color:var(--text-muted);">Offline bundle <code>data/commentaries/\${comm.id}.json</code> not generated for \${bookName} \${state.chapter} yet. Run <code>node scripts/build-commentaries.mjs \${comm.id} \${state.bookId}</code> in terminal.</div>\`;
      return;
    }
    let html = "";
    if (targetVerse && data[String(targetVerse)]) {
      html += \`<div style="padding:8px;border-left:3px solid var(--accent-gold);background:rgba(185,163,139,0.08);margin-bottom:10px;"><strong>Verse \${targetVerse}:</strong><br/>\${data[String(targetVerse)]}</div>\`;
    }
    Object.keys(data).forEach(k => {
      if (targetVerse && k === String(targetVerse)) return;
      const label = k === "intro" ? "Chapter Overview" : k === "chapter" ? \`\${bookName} \${state.chapter}\` : \`Verse \${k}\`;
      html += \`<div style="margin-bottom:10px;"><strong style="color:var(--accent-gold);">\${label}:</strong> \${data[k]}</div>\`;
    });
    html += \`<button id="btnInsertCommToSermon" class="primary" style="margin-top:6px;font-size:0.8rem;padding:5px 10px;">+ Insert Quote into Sermon</button>\`;
    bodyEl.innerHTML = html;

    const btnInsert = document.getElementById("btnInsertCommToSermon");
    if (btnInsert) {
      btnInsert.onclick = () => {
        const rawText = (targetVerse && data[String(targetVerse)]) || data["intro"] || data["chapter"] || Object.values(data)[0] || "";
        const excerpt = rawText.slice(0, 550) + (rawText.length > 550 ? "..." : "");
        const editor = $("sermonEditor");
        if (!editor) return;
        editor.focus();
        const ref = \`\${comm.name} on \${bookName} \${state.chapter}\${targetVerse ? ":" + targetVerse : ""}\`;
        document.execCommand("insertHTML", false, \`<blockquote><strong>\${ref}:</strong> “\${excerpt}”</blockquote><p><br></p>\`);
      };
    }
  }

  function setCommDrawer(open, targetVerse = null) {
    commDrawerOpen = open;
    if ($("commentaryDrawer")) $("commentaryDrawer").style.display = open ? "block" : "none";
    if (open) renderCommentaryDrawer(targetVerse);
  }

  syncBookCommentators();
  if ($("btnToggleCommPane")) $("btnToggleCommPane").onclick = () => setCommDrawer(!commDrawerOpen, state.selectedVerse);
  if ($("btnCloseCommDrawer")) $("btnCloseCommDrawer").onclick = () => setCommDrawer(false);
  if ($("selCommentary")) $("selCommentary").onchange = e => { state.commentaryId = e.target.value; renderCommentaryDrawer(state.selectedVerse); };
  if ($("btnVerseComm")) $("btnVerseComm").onclick = () => setCommDrawer(true, state.selectedVerse);
`;

  bible = bible.replace(
    /(\$\("selBook"\)\.onchange\s*=\s*e\s*=>\s*\{)/,
    `${commBlock}\n  $1`
  );
  bible = bible.replace(
    /(populateChapters\(\);\s*renderBible\(\);)/,
    `populateChapters(); syncBookCommentators(); renderBible(); if (commDrawerOpen) renderCommentaryDrawer(null);`
  );
  bible = bible.replace(
    /(\$\("selChapter"\)\.onchange\s*=\s*e\s*=>\s*\{\s*state\.chapter\s*=\s*Number\(e\.target\.value\);\s*renderBible\(\);)/,
    `$1 if (commDrawerOpen) renderCommentaryDrawer(null);`
  );

  fs.writeFileSync("js/bible.js", bible);
  console.log("✓ Updated js/bible.js");
}

// 3. Patch sw.js
let sw = fs.readFileSync("sw.js", "utf8");
if (!sw.includes("./js/commentary.js")) {
  sw = sw.replace(
    /(const CACHE_NAME\s*=\s*['"][^'"]+)(['"];)/,
    `$1-comm$2`
  );
  sw = sw.replace(
    /('\.\/js\/bible\.js',)/,
    `$1\n  './js/commentary.js',`
  );
  fs.writeFileSync("sw.js", sw);
  console.log("✓ Updated sw.js");
}
