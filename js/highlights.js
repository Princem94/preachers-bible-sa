const HL_KEY = "preachers_bible_highlights_v2";
const PALETTE = [
  { id: "gold", bg: "rgba(185, 163, 139, 0.36)", dot: "#B9A38B" },
  { id: "crimson", bg: "rgba(184, 80, 82, 0.26)", dot: "#B85052" },
  { id: "slate", bg: "rgba(100, 130, 150, 0.28)", dot: "#648296" },
  { id: "amber", bg: "rgba(234, 179, 8, 0.28)", dot: "#EAB308" },
  { id: "sage", bg: "rgba(16, 185, 129, 0.24)", dot: "#10B981" }
];
const loadHL = () => { try { return JSON.parse(localStorage.getItem(HL_KEY) || "{}"); } catch { return {}; } };
const saveHL = (d) => localStorage.setItem(HL_KEY, JSON.stringify(d));

function wrapRangeOffsets(root, start, end, bg) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let pos = 0, node, nodes = [];
  while ((node = walker.nextNode())) {
    const len = node.nodeValue.length;
    if (pos + len > start && pos < end) nodes.push({ node, s: Math.max(0, start - pos), e: Math.min(len, end - pos) });
    pos += len;
  }
  nodes.reverse().forEach(({ node, s, e }) => {
    const r = document.createRange();
    r.setStart(node, s); r.setEnd(node, e);
    const m = document.createElement("mark");
    m.className = "custom-hl-mark";
    m.style.cssText = `background:${bg};color:inherit;border-radius:3px;padding:1px 0;`;
    r.surroundContents(m);
  });
}

export function initVerseHighlighter(state) {
  let busy = false;
  const getBox = () => document.querySelector(".verse-item[data-verse]")?.parentElement;

  const applyAll = () => {
    const box = getBox();
    if (!box || busy) return;
    busy = true;
    box.querySelectorAll("mark.custom-hl-mark").forEach((m) => m.replaceWith(...m.childNodes));
    box.normalize();
    const map = loadHL(), prefix = `${state.bookId}:${state.chapter}`;
    box.querySelectorAll(".verse-item[data-verse]").forEach((el) => {
      el.style.userSelect = "text";
      const c = PALETTE.find((p) => p.id === map[`${prefix}:${el.dataset.verse}`]);
      el.style.backgroundColor = c ? c.bg : "";
      el.style.borderRadius = c ? "6px" : "";
    });
    (map[`${prefix}:ranges`] || []).forEach((rg) => {
      const c = PALETTE.find((p) => p.id === rg.color);
      if (c) wrapRangeOffsets(box, rg.start, rg.end, c.bg);
    });
    busy = false;
  };
  const getSelectionOffsets = (box) => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
    const range = sel.getRangeAt(0);
    if (!box.contains(range.commonAncestorContainer)) return null;
    const pre = range.cloneRange();
    pre.selectNodeContents(box);
    pre.setEnd(range.startContainer, range.startOffset);
    const start = pre.toString().length;
    const len = range.toString().length;
    return len > 0 ? { start, end: start + len } : null;
  };

  const wireBar = () => {
    const bar = document.getElementById("verseActionBar");
    if (!bar || document.getElementById("hlColorRow")) return;
    bar.style.marginTop = "22px";
    const row = document.createElement("div");
    row.id = "hlColorRow";
    row.style.cssText = "display:flex;align-items:center;gap:10px;padding-top:8px;margin-top:8px;border-top:1px solid rgba(185,163,139,0.22);";
    row.innerHTML = `<span style="font-size:0.74rem;color:#B9A38B;font-weight:600;">Highlight:</span>`;
    PALETTE.forEach((p) => {
      const b = document.createElement("button");
      b.type = "button";
      b.style.cssText = `width:20px;height:20px;border-radius:50%;border:1.5px solid rgba(255,255,255,0.6);background:${p.dot};padding:0;`;
      b.onclick = () => {
        const box = getBox(), map = loadHL(), prefix = `${state.bookId}:${state.chapter}`;
        const span = box ? getSelectionOffsets(box) : null;
        if (span) {
          const list = map[`${prefix}:ranges`] || [];
          list.push({ start: span.start, end: span.end, color: p.id });
          map[`${prefix}:ranges`] = list;
          window.getSelection()?.removeAllRanges();
        } else if (state.selectedVerse) {
          map[`${prefix}:${state.selectedVerse}`] = p.id;
        }
        saveHL(map); applyAll();
      };
      row.appendChild(b);
    });
    const clr = document.createElement("button");
    clr.type = "button"; clr.textContent = "Clear";
    clr.style.cssText = "margin-left:auto;font-size:0.72rem;padding:2px 9px;border-radius:999px;background:rgba(255,255,255,0.1);color:#f7f4f0;border:1px solid rgba(255,255,255,0.25);";
    clr.onclick = () => {
      const box = getBox(), map = loadHL(), prefix = `${state.bookId}:${state.chapter}`;
      const span = box ? getSelectionOffsets(box) : null;
      if (span) {
        map[`${prefix}:ranges`] = (map[`${prefix}:ranges`] || []).filter((r) => r.end <= span.start || r.start >= span.end);
        window.getSelection()?.removeAllRanges();
      } else if (state.selectedVerse) {
        delete map[`${prefix}:${state.selectedVerse}`];
        delete map[`${prefix}:ranges`];
      }
      saveHL(map); applyAll();
    };
    row.appendChild(clr);
    bar.appendChild(row);
  };

  new MutationObserver(() => { wireBar(); applyAll(); }).observe(document.body, { childList: true, subtree: true });
  wireBar(); applyAll();
}
