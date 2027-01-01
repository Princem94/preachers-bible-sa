import { getLiturgicalContext } from "./liturgical.js";
import { BIBLE_BOOKS } from "./config.js";
const DONE_KEY = "preachersa_yp_done_2027_v1", MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const getDone = () => { try { return JSON.parse(localStorage.getItem(DONE_KEY) || "{}"); } catch { return {}; } };
const saveDone = (d) => localStorage.setItem(DONE_KEY, JSON.stringify(d));
let planCache = null;
async function loadPlan() { if (!planCache) planCache = await fetch("./data/reading-plan-2027.json").then(r => r.json()); return planCache; }
function resolveTarget(entry, side) {
  const bk = side === "nt" ? entry?.ntBook : entry?.otBook, ch = Number(side === "nt" ? entry?.ntCh : entry?.otCh);
  if (bk && ch) return { bookId: bk, chapter: ch };
  const m = String(side === "nt" ? entry?.nt : entry?.ot || "").match(/^([1-3]?\s*[A-Za-z]+(?:\s+of\s+[A-Za-z]+)?)\s+(\d+)/i);
  const found = m && BIBLE_BOOKS.find(b => b.aliases.includes(m[1].toLowerCase().replace(/\s+/g, " ").trim()));
  return { bookId: found ? found.id : (side === "nt" ? "MAT" : "GEN"), chapter: m ? Number(m[2]) : 1 };
}
function getEv(ds) {
  const [, m, d] = ds.split("-").map(Number), lit = getLiturgicalContext(new Date(new Date().getFullYear(), m - 1, d, 12));
  const feast = (m===1&&(d===1||d===6))||(m===10&&d===31)||(m===12&&d===25)||/Resurrection|Ascension|Pentecost|Trinity/i.test(lit.season+lit.observance);
  return { season: lit.season, observance: lit.observance, tone: feast ? "feast" : /Lent|Advent/i.test(lit.season) ? "penitential" : "ordinary" };
}
export async function renderYearPlanPage(state, navigateFn) {
  const pane = document.getElementById("biblePane"); if (!pane) return;
  const plan = await loadPlan(), now = new Date();
  const todayStr = "2027-" + (now.toISOString().slice(5, 10) === "02-29" ? "02-28" : now.toISOString().slice(5, 10));
  let viewMonth = Number(todayStr.slice(5, 7)) - 1, selectedDay = todayStr, urgentSide = null;
  const jump = async (bk, ch, mode = "study", parallel = false) => {
    state.bookId = bk; state.chapter = Number(ch) || 1; state.selectedVerse = null; state.compareMode = parallel;
    try { localStorage.setItem("preacher_last_passage", JSON.stringify({ bookId: state.bookId, chapter: state.chapter, verse: null, commentaryId: state.commentaryId || "mhm" })); } catch {}
    await navigateFn(mode);
  };
  const draw = () => {
    const done = getDone(), keys = Object.keys(done).filter(k => done[k]?.ot && done[k]?.nt).sort();
    let streak = 0; const cur = new Date(todayStr + "T12:00:00Z");
    if (!done[todayStr]?.ot || !done[todayStr]?.nt) cur.setUTCDate(cur.getUTCDate() - 1);
    while (done[cur.toISOString().slice(0, 10)]?.ot && done[cur.toISOString().slice(0, 10)]?.nt) { streak++; cur.setUTCDate(cur.getUTCDate() - 1); }
    const moPrefix = `2027-${String(viewMonth + 1).padStart(2, "0")}-`, daysInMo = new Date(2027, viewMonth + 1, 0).getDate();
    document.getElementById("ypProgressBadge").textContent = `${keys.length} / 365 Days`;
    document.getElementById("ypStatStreak").textContent = `🔥 ${streak}d`;
    document.getElementById("ypStatMonth").textContent = `${keys.filter(k => k.startsWith(moPrefix)).length} / ${daysInMo}`;
    document.getElementById("ypStatYear").textContent = `${Math.round((keys.length / 365) * 100)}%`;
    const tDone = done[todayStr] || {}, tPlan = plan[todayStr], banner = document.getElementById("ypUrgentBanner");
    if (banner && tPlan && (!tDone.ot || !tDone.nt)) {
      banner.style.display = "block";
      document.getElementById("ypUrgentText").textContent = `${todayStr}: ${tPlan.ot} & ${tPlan.nt} — ${!tDone.ot && !tDone.nt ? "Both readings pending" : !tDone.ot ? "OT pending" : "NT pending"}`;
      const sel = document.getElementById("selYpUrgentPassage");
      if (!urgentSide) urgentSide = (tDone.ot && !tDone.nt) ? "nt" : "ot";
      sel.innerHTML = `<option value="ot">${tPlan.ot}${tDone.ot ? " ✓" : ""}</option><option value="nt">${tPlan.nt}${tDone.nt ? " ✓" : ""}</option>`;
      sel.value = urgentSide;
    } else if (banner) banner.style.display = "none";
    document.getElementById("ypMonthLabel").textContent = `${MONTHS[viewMonth]} 2027`;
    const firstDow = new Date(2027, viewMonth, 1).getDay();
    let cells = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map((w, i) => `<div style="text-align:center;font-size:0.7rem;font-weight:800;color:${i===0?"#d97706":"var(--text-muted)"};">${w}</div>`).join("");
    for (let i = 0; i < firstDow; i++) cells += "<div></div>";
    for (let day = 1; day <= daysInMo; day++) {
      const ds = `2027-${String(viewMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`, dow = new Date(2027, viewMonth, day).getDay(), ev = getEv(ds), st = done[ds] || {}, ok = Boolean(st.ot && st.nt);
      const bg = ok ? "#0d9488" : ev.tone === "feast" ? "#dc2626" : ev.tone === "penitential" ? "#ea580c" : dow === 0 ? "#f59e0b" : "#1e3a8a", fg = (!ok && ev.tone === "ordinary" && dow === 0) ? "#1f1600" : "#fff";
      cells += `<button type="button" data-yp-day="${ds}" style="padding:5px 2px;border-radius:8px;background:${bg};color:${fg};border:${ds===selectedDay?"2.5px solid #fff":"1px solid rgba(255,255,255,0.22)"};display:flex;flex-direction:column;align-items:center;"><span style="font-size:0.8rem;font-weight:800;">${day}</span><span style="font-size:0.7rem;">${ok?"✅":(st.ot||st.nt)?"☑️":"○"}</span></button>`;
    }
    document.getElementById("ypCalendarGrid").innerHTML = cells;
    const p = plan[selectedDay], ev = getEv(selectedDay), st = done[selectedDay] || {};
    document.getElementById("ypDayDetail").innerHTML = `<div style="display:flex;justify-content:space-between;margin-bottom:6px;"><strong style="color:var(--accent);">${selectedDay}</strong><span style="font-size:0.74rem;color:var(--accent-gold);">${ev.season}</span></div><div style="font-size:0.8rem;margin-bottom:10px;">⛪ ${ev.observance}</div><div style="display:flex;flex-direction:column;gap:8px;"><div style="display:flex;justify-content:space-between;align-items:center;padding:8px;border-radius:8px;background:var(--bg-subtle);"><label style="display:flex;gap:8px;font-weight:700;"><input type="checkbox" id="chkYpOt" ${st.ot?"checked":""}/> ${p.ot}</label><div style="display:flex;gap:4px;"><button type="button" class="icon-mini" data-yp-act="study-ot">📖 Study</button><button type="button" class="icon-mini" data-yp-act="par-ot">⇄ Parallel</button><button type="button" class="icon-mini" data-yp-act="comm-ot">📜 Notes</button></div></div><div style="display:flex;justify-content:space-between;align-items:center;padding:8px;border-radius:8px;background:var(--bg-subtle);"><label style="display:flex;gap:8px;font-weight:700;"><input type="checkbox" id="chkYpNt" ${st.nt?"checked":""}/> ${p.nt}</label><div style="display:flex;gap:4px;"><button type="button" class="icon-mini" data-yp-act="study-nt">📖 Study</button><button type="button" class="icon-mini" data-yp-act="par-nt">⇄ Parallel</button><button type="button" class="icon-mini" data-yp-act="comm-nt">📜 Notes</button></div></div></div>`;
  };
  pane.onchange = (e) => {
    if (e.target.id === "selYpUrgentPassage") urgentSide = e.target.value === "nt" ? "nt" : "ot";
    else if (e.target.id === "chkYpOt" || e.target.id === "chkYpNt") { const c = getDone(); c[selectedDay] = { ...(c[selectedDay] || {}), [e.target.id === "chkYpOt" ? "ot" : "nt"]: e.target.checked }; saveDone(c); draw(); }
  };
  pane.onclick = async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.id === "btnBackFromYearPlan") { state.compareMode = false; return navigateFn("study"); }
    if (b.dataset.ypNav) return navigateFn(b.dataset.ypNav);
    if (b.id === "btnYpUrgentRead") { const t = resolveTarget(plan[todayStr], (document.getElementById("selYpUrgentPassage")?.value || urgentSide || "ot") === "nt" ? "nt" : "ot"); return jump(t.bookId, t.chapter, "study", false); }
    if (b.id === "btnYpUrgentTick") { const c = getDone(); c[todayStr] = { ot: true, nt: true }; saveDone(c); return draw(); }
    if (b.id === "btnYpPrevMonth") { viewMonth = (viewMonth + 11) % 12; return draw(); }
    if (b.id === "btnYpNextMonth") { viewMonth = (viewMonth + 1) % 12; return draw(); }
    if (b.id === "btnYpToday") { viewMonth = Number(todayStr.slice(5, 7)) - 1; selectedDay = todayStr; return draw(); }
    if (b.dataset.ypDay) { selectedDay = b.dataset.ypDay; return draw(); }
    if (b.dataset.ypAct) {
      const p = plan[selectedDay], side = b.dataset.ypAct.endsWith("nt") ? "nt" : "ot", t = resolveTarget(p, side);
      if (b.dataset.ypAct.startsWith("study")) return jump(t.bookId, t.chapter, "study", false);
      if (b.dataset.ypAct.startsWith("par")) return jump(t.bookId, t.chapter, "study", true);
      if (b.dataset.ypAct.startsWith("comm")) return jump(t.bookId, t.chapter, "commentary", false);
    }
  };
  draw();
}
export function initSixPmReadingReminder() {}
