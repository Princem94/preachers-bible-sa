import fs from "node:fs";

// 1. Add Commentary tab to index.html
let idx = fs.readFileSync("index.html", "utf8");
if (!idx.includes("btnNavCommentary")) {
  idx = idx.replace(
    /(<button id="btnNavSermons" class="nav-item">[\s\S]*?<\/button>)/,
    `<button id="btnNavCommentary" class="nav-item">\n      <span class="nav-icon">📜</span><span>Commentary</span>\n    </button>\n    $1`
  );
  fs.writeFileSync("index.html", idx);
  console.log("✓ Added Commentary button to index.html");
}

// 2. Wire commentary route & sync in js/app.js
let app = fs.readFileSync("js/app.js", "utf8");
if (!app.includes("./commentary.js")) {
  app = `import { BIBLE_BOOKS, BOOK_METADATA } from "./config.js";\nimport { getCommentatorsForBook, CommentaryService } from "./commentary.js";\n` + app;

  app = app.replace(
    /(\$\("btnNavSermons"\)\.classList\.toggle\([^\n]+\);)/,
    `$1\n  if ($("btnNavCommentary")) $("btnNavCommentary").classList.toggle("active", state.currentPage === "commentary");`
  );

  const commRoute = `  } else if (page === "commentary") {
    const selBk = $("commPageBook");
    const selCh = $("commPageChapter");
    const selAu = $("commPageAuthor");

    BIBLE_BOOKS.forEach(b => selBk.add(new Option(b.name, b.id)));
    selBk.value = state.bookId;

    const fillChapters = () => {
      selCh.innerHTML = "";
      const total = BOOK_METADATA[state.bookId]?.chapters || 1;
      for (let c = 1; c <= total; c++) selCh.add(new Option(\`Ch \${c}\`, c));
      if (state.chapter > total) state.chapter = 1;
      selCh.value = state.chapter;
    };

    const fillAuthors = () => {
      const list = getCommentatorsForBook(state.bookId);
      selAu.innerHTML = "";
      list.forEach(c => selAu.add(new Option(\`\${c.name} — \${c.work}\`, c.id)));
      if (!list.some(c => c.id === state.commentaryId)) {
        state.commentaryId = list[0]?.id || "mhm";
      }
      selAu.value = state.commentaryId;
    };

    const renderFullComm = async () => {
      localStorage.setItem("preacher_last_passage", JSON.stringify({ bookId: state.bookId, chapter: state.chapter, verse: state.selectedVerse || null }));
      const list = getCommentatorsForBook(state.bookId);
      const comm = list.find(c => c.id === state.commentaryId) || list[0];
      const bookName = BOOK_METADATA[state.bookId].name;
      $("commPageSubtitle").textContent = \`\${comm.name} • \${bookName} \${state.chapter} (\${list.length} available on \${bookName})\`;

      const reader = $("commPageReader");
      reader.innerHTML = \`<div style="opacity:0.7;">Loading \${comm.name} on \${bookName} \${state.chapter}...</div>\`;
      const data = await CommentaryService.getChapter(comm.id, state.bookId, state.chapter);
      if (!data) {
        reader.innerHTML = \`<div style="padding:12px 0;color:var(--text-muted);">Offline bundle <code>data/commentaries/\${comm.id}.json</code> not generated for <strong>\${bookName} \${state.chapter}</strong> yet.<br><br>Run in Acode terminal:<br><code>node scripts/build-commentaries.mjs \${comm.id} \${state.bookId}</code></div>\`;
        return;
      }

      let html = \`<h2 style="margin:0 0 12px;font-size:1.25rem;color:var(--accent-gold);">\${comm.name} — \${bookName} \${state.chapter}</h2>\`;
      Object.entries(data).forEach(([k, text]) => {
        const heading = k === "intro" ? "Chapter Overview" : k === "chapter" ? "Exposition" : \`Verse \${k}\`;
        const isTarget = state.selectedVerse && String(state.selectedVerse) === k;
        html += \`<article style="margin-bottom:18px;padding:\${isTarget ? "10px 12px" : "0"};\${isTarget ? "border-left:3px solid var(--accent-gold);background:rgba(185,163,139,0.08);" : ""}">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
            <strong style="color:var(--accent-gold);font-family:var(--font-sans);font-size:0.9rem;">\${heading}</strong>
            <button class="btn-comm-copy" data-key="\${k}" style="font-size:0.75rem;padding:2px 8px;">+ Send to Sermon</button>
          </div>
          <div style="white-space:pre-line;">\${text}</div>
        </article>\`;
      });
      reader.innerHTML = html;

      reader.querySelectorAll(".btn-comm-copy").forEach(btn => {
        btn.onclick = async () => {
          const k = btn.dataset.key;
          const raw = data[k] || "";
          const excerpt = raw.slice(0, 650) + (raw.length > 650 ? "..." : "");
          const label = k === "intro" || k === "chapter" ? \`\${bookName} \${state.chapter}\` : \`\${bookName} \${state.chapter}:\${k}\`;
          await navigate("study");
          const ed = $("sermonEditor");
          if (ed) {
            ed.focus();
            document.execCommand("insertHTML", false, \`<blockquote><strong>\${comm.name} on \${label}:</strong> “\${excerpt}”</blockquote><p><br></p>\`);
          }
        };
      });
    };

    fillChapters();
    fillAuthors();
    renderFullComm();

    selBk.onchange = () => { state.bookId = selBk.value; state.chapter = 1; state.selectedVerse = null; fillChapters(); fillAuthors(); renderFullComm(); };
    selCh.onchange = () => { state.chapter = Number(selCh.value); state.selectedVerse = null; renderFullComm(); };
    selAu.onchange = () => { state.commentaryId = selAu.value; renderFullComm(); };
    $("btnCommJumpToBible").onclick = () => navigate("study");
`;

  app = app.replace(/(\} else if \(page === "sermons"\) \{)/, `${commRoute}\n  $1`);
  app = app.replace(
    /(\$\("btnNavSermons"\)\.onclick = \(\) => navigate\("sermons"\);)/,
    `$1\nif ($("btnNavCommentary")) $("btnNavCommentary").onclick = () => navigate("commentary");`
  );
  app = app.replace(
    /\(target === "study" \|\| target === "sermons"\)/,
    `(target === "study" || target === "sermons" || target === "commentary")`
  );
  app = app.replace(
    /navigate\(window\.location\.hash === "#sermons" \? "sermons" : "study"\);/,
    `navigate(["#sermons", "#commentary"].includes(window.location.hash) ? window.location.hash.slice(1) : "study");`
  );

  fs.writeFileSync("js/app.js", app);
  console.log("✓ Wired commentary route in js/app.js");
}

// 3. Cache pages/commentary.html in sw.js
let sw = fs.readFileSync("sw.js", "utf8");
if (!sw.includes("./pages/commentary.html")) {
  sw = sw.replace(/('\.\/pages\/sermons\.html',)/, `$1\n  './pages/commentary.html',`);
  sw = sw.replace(/const CACHE_NAME\s*=\s*['"][^'"]+['"];/, `const CACHE_NAME = "preachers-bible-sa-full-${Date.now()}";`);
  fs.writeFileSync("sw.js", sw);
  console.log("✓ Added pages/commentary.html to sw.js");
}
