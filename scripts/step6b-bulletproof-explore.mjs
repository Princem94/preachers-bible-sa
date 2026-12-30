import fs from "node:fs";
import { execSync } from "node:child_process";

// 1. Update AI welcome greeting to "Grace to you!..."
for (const f of ["index.html", "js/ai-study.js"]) {
  let txt = fs.readFileSync(f, "utf8");
  txt = txt.replace(/Peace be with you! Ask me to locate any Bible verse, explain context, or give commentary\./g,
    "Grace to you! Ask me to locate any Bible verse, explain context, or give commentary.");
  fs.writeFileSync(f, txt);
}

// 2. Expose window.appNavigate in js/app.js & remove duplicate bottom listeners
let app = fs.readFileSync("js/app.js", "utf8");
app = app.replace(/const expStack = document\.getElementById\("exploreStack"\)[\s\S]*$/m, "");
app += `\nwindow.appNavigate = (p) => navigate(p);\n`;
fs.writeFileSync("js/app.js", app);

// 3. Place self-contained Explore script right before </body> in index.html (identical to practice.js)
let idx = fs.readFileSync("index.html", "utf8");
idx = idx.replace(/<script>\s*const _expStack[\s\S]*?<\/script>/g, "");
idx = idx.replace(/<\/body>/, `<script>
const _expStack = document.getElementById("exploreStack");
const _btnExp = document.getElementById("btnNavExplore");
if (_expStack && _btnExp) {
  _btnExp.addEventListener("click", (e) => { e.stopPropagation(); _expStack.hidden = !_expStack.hidden; });
  _expStack.querySelectorAll("[data-page]").forEach(b => b.addEventListener("click", (e) => {
    e.stopPropagation(); _expStack.hidden = true;
    if (window.appNavigate) window.appNavigate(b.dataset.page);
  }));
  document.addEventListener("click", (e) => {
    if (!_expStack.hidden && !e.target.closest("#exploreStack") && !e.target.closest("#btnNavExplore")) _expStack.hidden = true;
  });
}
</script>\n</body>`);
fs.writeFileSync("index.html", idx);

let sw = fs.readFileSync("sw.js", "utf8");
sw = sw.replace(/const CACHE_NAME\s*=\s*["'][^"']+["'];/, `const CACHE_NAME = "preachers-bible-sa-v150-s6b-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);

["js/app.js", "js/ai-study.js", "sw.js"].forEach(f => execSync(`node --check ${f}`));
console.log("✓ Step 6B complete: self-contained Explore stack + 'Grace to you!' greeting wired!");
