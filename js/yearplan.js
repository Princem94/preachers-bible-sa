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

export async function renderYearPlanPage(state, navigateFn) {
  const plan = await loadPlan(), now = new Date();
  const mmdd = now.toISOString().slice(5, 10) === "02-29" ? "02-28" : now.toISOString().slice(5, 10);
  const todayStr = "2027-" + mmdd;
  let viewMonth = Number(todayStr.slice(5, 7)) - 1, selectedDay = todayStr;

  const draw = () => {
    const done = getDone();
    const totalDone = Object.values(done).filter(v => v && v.ot && v.nt).length;
    if (document.getElementById("ypProgressBadge")) document.getElementById("ypProgressBadge").textContent = `${totalDone} / 365 Days`;

    const tDone = done[todayStr] || {}, tPlan = plan[todayStr];
    const banner = document.getElementById("ypUrgentBanner");
    if (banner && tPlan && (!tDone.ot || !tDone.nt)) {
      banner.style.display = "block";
      document.getElementById("ypUrgentText").textContent = `${todayStr}: ${tPlan.ot} & ${tPlan.nt} — ${!tDone.ot && !tDone.nt ? "Both readings pending" : !tDone.ot ? "OT reading pending" : "NT/Psalm reading pending"}`;
      const selUrg = document.getElementById("selYpUrgentPassage");
      if (selUrg) {
        selUrg.innerHTML = `<option value="ot">${tPlan.ot} ${tDone.ot ? "✓" : ""}</option><option value="nt">${tPlan.nt} ${tDone.nt ? "✓" : ""}</option>`;
        if (tDone.ot && !tDone.nt) selUrg.value = "nt";
      }
      document.getElementById("btnYpUrgentRead").onclick = async () => {
        const pick = selUrg?.value === "nt" ? "nt" : "ot";
        state.bookId = pick === "ot" ? tPlan.otBook : tPlan.ntBook;
        state.chapter = pick === "ot" ? tPlan.otCh : tPlan.ntCh;
        state.selectedVerse = null;
        state.compareMode = false;
        await navigateFn("study");
      };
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
    const jumpTo = async (bk, ch, mode = "study", parallel = false) => { state.bookId = bk; state.chapter = ch; state.selectedVerse = null; state.compareMode = parallel; await navigateFn(mode); };
    document.getElementById("btnYpOpenOt").onclick = () => jumpTo(p.otBook, p.otCh, "study", false);
    document.getElementById("btnYpParOt").onclick = () => jumpTo(p.otBook, p.otCh, "study", true);
    document.getElementById("btnYpOpenNt").onclick = () => jumpTo(p.ntBook, p.ntCh, "study", false);
    document.getElementById("btnYpParNt").onclick = () => jumpTo(p.ntBook, p.ntCh, "study", true);
    document.getElementById("btnYpSermon").onclick = async () => { await jumpTo(p.ntBook, p.ntCh, "study", false); const ed = document.getElementById("sermonEditor"); if (ed) { ed.focus(); document.execCommand("insertHTML", false, `<blockquote><strong>${selectedDay} (${ev.season}):</strong> ${p.ot} & ${p.nt}</blockquote><p><br></p>`); } };
    document.getElementById("btnYpCommOt").onclick = async () => { state.bookId = p.otBook; state.chapter = p.otCh; state.selectedVerse = null; await navigateFn("commentary"); };
    document.getElementById("btnYpCommNt").onclick = async () => { state.bookId = p.ntBook; state.chapter = p.ntCh; state.selectedVerse = null; await navigateFn("commentary"); };
  };
  document.querySelectorAll("[data-yp-nav]").forEach(b => b.onclick = () => navigateFn(b.dataset.ypNav));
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
