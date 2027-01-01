import { getLiturgicalContext } from "./liturgical.js";
const DONE_KEY = "preachersa_yp_done_2027_v1", REMIND_KEY = "preachersa_yp_reminded_day";
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const getDone = () => { try { return JSON.parse(localStorage.getItem(DONE_KEY) || "{}"); } catch { return {}; } };
const saveDone = (d) => localStorage.setItem(DONE_KEY, JSON.stringify(d));
let planCache = null;
async function loadPlan() { if (!planCache) planCache = await fetch("./data/reading-plan-2027.json").then(r => r.json()); return planCache; }

function getSaReformedEvent(dateStr) {
  const [, m, d] = dateStr.split("-").map(Number);
  const y = new Date().getFullYear();
  const lit = getLiturgicalContext(new Date(y, m - 1, d, 12));
  const isPenitential = /Lent|Advent/i.test(lit.season);
  const isFeast = (m === 1 && (d === 1 || d === 6)) || (m === 10 && d === 31) || (m === 12 && d === 25) || /Resurrection Sunday|Ascension of Christ|Pentecost Sunday|Trinity Sunday/i.test(lit.season + " " + lit.observance);
  const tone = isFeast ? "feast" : isPenitential ? "penitential" : "ordinary";
  return { season: lit.season, observance: lit.observance, tone };
}


function calcYearPlanStats(done, todayStr, viewMonth) {
  const keys = Object.keys(done).filter(k => done[k]?.ot && done[k]?.nt).sort();
  let streak = 0;
  const cursor = new Date(todayStr + "T12:00:00Z");
  if (!done[todayStr]?.ot || !done[todayStr]?.nt) cursor.setUTCDate(cursor.getUTCDate() - 1);
  while (true) {
    const k = cursor.toISOString().slice(0, 10);
    if (done[k]?.ot && done[k]?.nt) { streak++; cursor.setUTCDate(cursor.getUTCDate() - 1); }
    else break;
  }
  const moPrefix = `2027-${String(viewMonth + 1).padStart(2, "0")}-`;
  const daysInMo = new Date(2027, viewMonth + 1, 0).getDate();
  const moDone = keys.filter(k => k.startsWith(moPrefix)).length;
  return { streak, moDone, daysInMo, totalDone: keys.length, pct: Math.round((keys.length / 365) * 100) };
}
function exportMonthSchedule(plan, viewMonth, asPrint = false) {
  const moName = MONTHS[viewMonth], moPrefix = `2027-${String(viewMonth + 1).padStart(2, "0")}-`;
  const rows = Object.entries(plan).filter(([k]) => k.startsWith(moPrefix)).map(([k, p]) => {
    const ev = getSaReformedEvent(k), st = getDone()[k] || {};
    return { date: k, ot: p.ot, nt: p.nt, event: ev.observance, done: Boolean(st.ot && st.nt) };
  });
  if (!asPrint) {
    const md = `# PreacherSA ${moName} 2027 Reading Plan\n\n` + rows.map(r => `- [${r.done ? "x" : " "}] **${r.date}**: ${r.ot} & ${r.nt} _(${r.event})_`).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([md], { type: "text/markdown" }));
    a.download = `preachersa-${moName.toLowerCase()}-2027.md`;
    a.click();
    return;
  }
  const w = window.open("", "_blank");
  if (!w) return alert("Allow pop-ups to open the printable schedule.");
  w.document.write(`<html><head><title>${moName} 2027 Reading Plan</title><style>body{font-family:Georgia,serif;padding:24px;color:#1f1600;}h1{border-bottom:2px solid #8b6f4e;padding-bottom:6px;}table{width:100%;border-collapse:collapse;font-size:13px;}th,td{border:1px solid #ccc;padding:6px 8px;text-align:left;}th{background:#f5efe6;}</style></head><body><h1>PreacherSA — ${moName} 2027 Bible & Reformed Church Year Plan</h1><table><tr><th>Done</th><th>Date</th><th>OT Reading</th><th>NT / Psalms</th><th>Church Year</th></tr>${rows.map(r => `<tr><td>${r.done ? "☑" : "☐"}</td><td><strong>${r.date}</strong></td><td>${r.ot}</td><td>${r.nt}</td><td>${r.event}</td></tr>`).join("")}</table><script>window.onload=()=>window.print();</script></body></html>`);
  w.document.close();
}


const YP_BOOKS = [
  ["GEN",["genesis","gen"]],["EXO",["exodus","exo","ex"]],["LEV",["leviticus","lev"]],["NUM",["numbers","num"]],["DEU",["deuteronomy","deu","deut"]],
  ["JOS",["joshua","jos","josh"]],["JDG",["judges","jdg","judg"]],["RUT",["ruth","rut"]],["1SA",["1 samuel","1sam"]],["2SA",["2 samuel","2sam"]],
  ["1KI",["1 kings","1ki","1 kgs"]],["2KI",["2 kings","2ki","2 kgs"]],["1CH",["1 chronicles","1ch","1 chr"]],["2CH",["2 chronicles","2ch","2 chr"]],
  ["EZR",["ezra","ezr"]],["NEH",["nehemiah","neh"]],["EST",["esther","est"]],["JOB",["job"]],["PSA",["psalms","psalm","psa","ps"]],
  ["PRO",["proverbs","pro","prov"]],["ECC",["ecclesiastes","ecc","eccl"]],["SNG",["song of solomon","sng","song"]],["ISA",["isaiah","isa"]],
  ["JER",["jeremiah","jer"]],["LAM",["lamentations","lam"]],["EZK",["ezekiel","ezk","ezek"]],["DAN",["daniel","dan"]],["HOS",["hosea","hos"]],
  ["JOL",["joel","jol"]],["AMO",["amos","amo"]],["OBA",["obadiah","oba"]],["JON",["jonah","jon"]],["MIC",["micah","mic"]],["NAM",["nahum","nam"]],
  ["HAB",["habakkuk","hab"]],["ZEP",["zephaniah","zep"]],["HAG",["haggai","hag"]],["ZEC",["zechariah","zec"]],["MAL",["malachi","mal"]],
  ["MAT",["matthew","mat","matt"]],["MRK",["mark","mrk","mk"]],["LUK",["luke","luk","lk"]],["JHN",["john","jhn","jn"]],["ACT",["acts","act"]],
  ["ROM",["romans","rom"]],["1CO",["1 corinthians","1co","1 cor"]],["2CO",["2 corinthians","2co","2 cor"]],["GAL",["galatians","gal"]],
  ["EPH",["ephesians","eph"]],["PHP",["philippians","php","phil"]],["COL",["colossians","col"]],["1TH",["1 thessalonians","1th"]],
  ["2TH",["2 thessalonians","2th"]],["1TI",["1 timothy","1ti"]],["2TI",["2 timothy","2ti"]],["TIT",["titus","tit"]],["PHM",["philemon","phm"]],
  ["HEB",["hebrews","heb"]],["JAS",["james","jas"]],["1PE",["1 peter","1pe"]],["2PE",["2 peter","2pe"]],["1JN",["1 john","1jn"]],
  ["2JN",["2 john","2jn"]],["3JN",["3 john","3jn"]],["JUD",["jude","jud"]],["REV",["revelation","rev"]]
];
function resolvePlanTarget(planEntry, side) {
  const bk = side === "nt" ? planEntry.ntBook : planEntry.otBook;
  const ch = Number(side === "nt" ? planEntry.ntCh : planEntry.otCh);
  if (bk && ch) return { bookId: bk, chapter: ch };
  const label = String(side === "nt" ? planEntry.nt : planEntry.ot || "").trim();
  const m = label.match(/^([1-3]?\s*[A-Za-z]+(?:\s+of\s+[A-Za-z]+)?)\s+(\d+)/i);
  if (m) {
    const raw = m[1].toLowerCase().replace(/\s+/g, " ").trim();
    const found = YP_BOOKS.find(([, aliases]) => aliases.includes(raw));
    if (found) return { bookId: found[0], chapter: Number(m[2]) || 1 };
  }
  return { bookId: side === "nt" ? "MAT" : "GEN", chapter: 1 };
}

export async function renderYearPlanPage(state, navigateFn) {
  const plan = await loadPlan(), now = new Date();
  const mmdd = now.toISOString().slice(5, 10) === "02-29" ? "02-28" : now.toISOString().slice(5, 10);
  const todayStr = "2027-" + mmdd;
  let viewMonth = Number(todayStr.slice(5, 7)) - 1, selectedDay = todayStr, urgentSide = null;

  const draw = () => {
    const done = getDone();
    const stSummary = calcYearPlanStats(done, todayStr, viewMonth);
    if (document.getElementById("ypProgressBadge")) document.getElementById("ypProgressBadge").textContent = `${stSummary.totalDone} / 365 Days`;
    if (document.getElementById("ypStatStreak")) document.getElementById("ypStatStreak").textContent = `🔥 ${stSummary.streak}d`;
    if (document.getElementById("ypStatMonth")) document.getElementById("ypStatMonth").textContent = `${stSummary.moDone} / ${stSummary.daysInMo}`;
    if (document.getElementById("ypStatYear")) document.getElementById("ypStatYear").textContent = `${stSummary.pct}%`;

    const tDone = done[todayStr] || {}, tPlan = plan[todayStr];
    const banner = document.getElementById("ypUrgentBanner");
    if (banner && tPlan && (!tDone.ot || !tDone.nt)) {
      banner.style.display = "block";
      document.getElementById("ypUrgentText").textContent = `${todayStr}: ${tPlan.ot} & ${tPlan.nt} — ${!tDone.ot && !tDone.nt ? "Both readings pending" : !tDone.ot ? "OT reading pending" : "NT/Psalm reading pending"}`;
      const selUrg = document.getElementById("selYpUrgentPassage");
      if (selUrg) {
        selUrg.innerHTML = `<option value="ot">${tPlan.ot}${tDone.ot ? " ✓" : ""}</option><option value="nt">${tPlan.nt}${tDone.nt ? " ✓" : ""}</option>`;
        if (!urgentSide) urgentSide = (tDone.ot && !tDone.nt) ? "nt" : "ot";
        selUrg.value = urgentSide;
        selUrg.onchange = () => { urgentSide = selUrg.value; };
      }
      const openBtn = document.getElementById("btnYpUrgentRead");
      if (openBtn) {
        openBtn.onclick = async () => {
          const pick = (document.getElementById("selYpUrgentPassage")?.value || urgentSide || "ot") === "nt" ? "nt" : "ot";
          const target = resolvePlanTarget(tPlan, pick);
          state.bookId = target.bookId;
          state.chapter = target.chapter;
          state.selectedVerse = null;
          state.compareMode = false;
          try {
            localStorage.setItem("preacher_last_passage", JSON.stringify({
              bookId: state.bookId,
              chapter: state.chapter,
              verse: null,
              commentaryId: state.commentaryId || "mhm"
            }));
          } catch {}
          await navigateFn("study");
        };
      }
      document.getElementById("btnYpUrgentTick").onclick = () => { const cur = getDone(); cur[todayStr] = { ot: true, nt: true }; saveDone(cur); draw(); };
    } else if (banner) banner.style.display = "none";

    document.getElementById("ypMonthLabel").textContent = `${MONTHS[viewMonth]} 2027`;
    const firstDow = new Date(2027, viewMonth, 1).getDay(), daysInMo = new Date(2027, viewMonth + 1, 0).getDate();
    let cells = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map((w, i) => `<div style="text-align:center;font-size:0.7rem;font-weight:800;color:${i === 0 ? "#d97706" : "var(--text-muted)"};padding:2px 0;">${w}</div>`).join("");
    for (let i = 0; i < firstDow; i++) cells += "<div></div>";
    for (let day = 1; day <= daysInMo; day++) {
      const ds = `2027-${String(viewMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const dow = new Date(2027, viewMonth, day).getDay();
      const ev = getSaReformedEvent(ds), st = done[ds] || {};
      const isComplete = Boolean(st.ot && st.nt);
      let bg = "#1e3a8a", fg = "#ffffff";
      if (isComplete) { bg = "#0d9488"; fg = "#ffffff"; }
      else if (ev.tone === "feast") { bg = "#dc2626"; fg = "#ffffff"; }
      else if (ev.tone === "penitential") { bg = "#ea580c"; fg = "#ffffff"; }
      else if (dow === 0) { bg = "#f59e0b"; fg = "#1f1600"; }
      const border = ds === selectedDay ? "2.5px solid #ffffff" : ds === todayStr ? "2.5px solid #fde047" : "1px solid rgba(255,255,255,0.22)";
      const shadow = ds === selectedDay ? "0 0 0 2px var(--accent)" : "none";
      const tick = isComplete ? "✅" : (st.ot || st.nt) ? "☑️" : ds < todayStr ? "⚠️" : "○";
      cells += `<button type="button" data-yp-day="${ds}" style="padding:5px 2px;border-radius:8px;background:${bg};color:${fg};border:${border};box-shadow:${shadow};display:flex;flex-direction:column;align-items:center;gap:2px;">
        <span style="font-size:0.8rem;font-weight:800;">${day}</span><span style="font-size:0.72rem;line-height:1;">${tick}</span></button>`;
    }
    const grid = document.getElementById("ypCalendarGrid");
    grid.innerHTML = cells;
    grid.querySelectorAll("[data-yp-day]").forEach(b => b.onclick = () => { selectedDay = b.dataset.ypDay; draw(); });

    const p = plan[selectedDay], ev = getSaReformedEvent(selectedDay), st = done[selectedDay] || {};
    document.getElementById("ypDayDetail").innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <strong style="color:var(--accent);font-size:0.95rem;">${selectedDay}</strong>
        <span style="font-size:0.74rem;font-weight:700;color:var(--accent-gold);">${ev.season}</span>
      </div>
      <div style="font-size:0.8rem;opacity:0.88;margin-bottom:10px;">⛪ ${ev.observance}</div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px;border-radius:8px;background:var(--bg-subtle);">
          <label style="display:flex;align-items:center;gap:8px;font-weight:700;cursor:pointer;"><input type="checkbox" id="chkYpOt" ${st.ot ? "checked" : ""} /> ${p.ot}</label>
          <div style="display:flex;gap:4px;flex-wrap:wrap;"><button type="button" class="icon-mini" id="btnYpOpenOt">📖 Study</button><button type="button" class="icon-mini" id="btnYpParOt">⇄ Parallel</button><button type="button" class="icon-mini" id="btnYpCommOt">📜 Notes</button></div>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px;border-radius:8px;background:var(--bg-subtle);">
          <label style="display:flex;align-items:center;gap:8px;font-weight:700;cursor:pointer;"><input type="checkbox" id="chkYpNt" ${st.nt ? "checked" : ""} /> ${p.nt}</label>
          <div style="display:flex;gap:4px;flex-wrap:wrap;"><button type="button" class="icon-mini" id="btnYpOpenNt">📖 Study</button><button type="button" class="icon-mini" id="btnYpParNt">⇄ Parallel</button><button type="button" class="icon-mini" id="btnYpCommNt">📜 Notes</button><button type="button" class="icon-mini" id="btnYpSermon">📑 + Sermon</button></div>
        </div>
      </div>`;
    document.getElementById("chkYpOt").onchange = (e) => { const c = getDone(); c[selectedDay] = { ...(c[selectedDay] || {}), ot: e.target.checked }; saveDone(c); draw(); };
    document.getElementById("chkYpNt").onchange = (e) => { const c = getDone(); c[selectedDay] = { ...(c[selectedDay] || {}), nt: e.target.checked }; saveDone(c); draw(); };
    const jumpTo = async (bk, ch, mode = "study", parallel = false) => {
      state.bookId = bk;
      state.chapter = Number(ch) || 1;
      state.selectedVerse = null;
      state.compareMode = parallel;
      try {
        localStorage.setItem("preacher_last_passage", JSON.stringify({
          bookId: state.bookId,
          chapter: state.chapter,
          verse: null,
          commentaryId: state.commentaryId || "mhm"
        }));
      } catch {}
      await navigateFn(mode);
    };
    document.getElementById("btnYpOpenOt").onclick = () => jumpTo(p.otBook, p.otCh, "study", false);
    document.getElementById("btnYpParOt").onclick = () => jumpTo(p.otBook, p.otCh, "study", true);
    document.getElementById("btnYpOpenNt").onclick = () => jumpTo(p.ntBook, p.ntCh, "study", false);
    document.getElementById("btnYpParNt").onclick = () => jumpTo(p.ntBook, p.ntCh, "study", true);
    document.getElementById("btnYpSermon").onclick = async () => { await jumpTo(p.ntBook, p.ntCh, "study", false); const ed = document.getElementById("sermonEditor"); if (ed) { ed.focus(); document.execCommand("insertHTML", false, `<blockquote><strong>${selectedDay} (${ev.season}):</strong> ${p.ot} & ${p.nt}</blockquote><p><br></p>`); } };
    document.getElementById("btnYpCommOt").onclick = async () => { state.bookId = p.otBook; state.chapter = p.otCh; state.selectedVerse = null; await navigateFn("commentary"); };
    document.getElementById("btnYpCommNt").onclick = async () => { state.bookId = p.ntBook; state.chapter = p.ntCh; state.selectedVerse = null; await navigateFn("commentary"); };
  };
  document.querySelectorAll("[data-yp-nav]").forEach(b => b.onclick = () => navigateFn(b.dataset.ypNav));
  document.getElementById("btnYpToday").onclick = () => { viewMonth = Number(todayStr.slice(5, 7)) - 1; selectedDay = todayStr; draw(); };
  document.getElementById("btnYpExportMd").onclick = () => exportMonthSchedule(plan, viewMonth, false);
  document.getElementById("btnYpPrint").onclick = () => exportMonthSchedule(plan, viewMonth, true);
  document.getElementById("btnYpPrevMonth").onclick = () => { viewMonth = (viewMonth + 11) % 12; draw(); };
  document.getElementById("btnYpNextMonth").onclick = () => { viewMonth = (viewMonth + 1) % 12; draw(); };
  draw();
}

export function initSixPmReadingReminder(navigateFn) {
  const check = async () => {
    const now = new Date();
    if (now.getHours() < 18) return;
    const mmdd = now.toISOString().slice(5, 10) === "02-29" ? "02-28" : now.toISOString().slice(5, 10);
  const todayStr = "2027-" + mmdd;
    if (localStorage.getItem(REMIND_KEY) === todayStr) return;
    const st = getDone()[todayStr] || {};
    if (st.ot && st.nt) return;
    localStorage.setItem(REMIND_KEY, todayStr);
    const plan = await loadPlan(), p = plan[todayStr];
    if (p && confirm(`⏰ 6:00 PM Daily Reading Reminder (${todayStr})\n\nToday's passages (${p.ot} & ${p.nt}) haven't been ticked off yet. Open Year Plan now?`)) {
      navigateFn("yearplan");
    }
  };
  setTimeout(check, 2500);
  setInterval(check, 600000);
}
