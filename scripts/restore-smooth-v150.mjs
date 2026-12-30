import fs from "node:fs";
import { execSync } from "node:child_process";

// 1. Check all JS files first and print exact error if any exists
const jsFiles = ["js/app.js", "js/bible.js", "js/editor.js", "js/explore.js", "js/ai-study.js", "js/highlights.js", "sw.js"];
for (const f of jsFiles) {
  if (!fs.existsSync(f)) continue;
  try {
    execSync(`node --check ${f}`, { stdio: "pipe" });
  } catch (e) {
    console.error(`✗ Syntax issue in ${f}:\n${e.stderr.toString()}`);
    process.exit(1);
  }
}

// 2. Ensure ERA_CARDS in js/explore.js points to the 4 root .jpg files
let exp = fs.readFileSync("js/explore.js", "utf8");
if (exp.includes("ERA_CARDS")) {
  exp = exp.replace(
    /const ERA_CARDS = \[[\s\S]*?\];/,
    `const ERA_CARDS = [
  { id: "ALL", label: "All Eras", img: "./all-eras.jpg", svg: '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="14" fill="none" stroke="#eab308" stroke-width="4"/></svg>' },
  { id: "Church Fathers", label: "Church Fathers", img: "./church-fathers.jpg", svg: '<svg viewBox="0 0 48 48"><rect x="14" y="14" width="20" height="20" fill="none" stroke="#eab308" stroke-width="4"/></svg>' },
  { id: "Reformers", label: "Reformers", img: "./era-reformers.jpg", svg: '<svg viewBox="0 0 48 48"><path d="M24 12v24M14 22h20" stroke="#eab308" stroke-width="4"/></svg>' },
  { id: "Puritans", label: "Puritans", img: "./era-puritans.jpg", svg: '<svg viewBox="0 0 48 48"><circle cx="24" cy="18" r="6" fill="#eab308"/></svg>' }
];`
  );
  fs.writeFileSync("js/explore.js", exp);
  execSync("node --check js/explore.js");
}

// 3. Bump sw.js cache
let sw = fs.readFileSync("sw.js", "utf8");
sw = sw.replace(/const CACHE_NAME\s*=\s*["'][^"']+["'];/, `const CACHE_NAME = "preachers-bible-sa-v150-clean-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);

console.log("✓ All JS syntax valid & 4 .jpg hero emblems wired cleanly!");
