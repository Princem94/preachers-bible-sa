import fs from "node:fs";
import { execSync } from "node:child_process";

let lexJs = fs.readFileSync("js/lexicon.js", "utf8");
lexJs = lexJs.replace(
  /out\.push\(stem \+ "οσ", stem \+ "ω", stem \+ "ον", stem \+ "η", stem \+ "α", stem \+ "ισ", stem\);/,
  `out.push(stem + "οσ", stem + "ησ", stem + "ω", stem + "ον", stem + "η", stem + "α", stem + "ισ", stem + "ευσ", stem);`
);
fs.writeFileSync("js/lexicon.js", lexJs);

let sw = fs.readFileSync("sw.js", "utf8");
sw = sw.replace(/const CACHE_NAME\s*=\s*['"][^'"]+['"];/, `const CACHE_NAME = "preachers-bible-sa-lxx-full-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);

execSync("node --check js/lexicon.js");
execSync("node --check sw.js");
console.log("✅ Enhanced Greek stem matching & bumped sw.js");
