import fs from "node:fs";
let s = fs.readFileSync("scripts/build-theology-resources.mjs", "utf8");
s = s.replace(
  'const files = fs.readdirSync(SRC).filter(f => f.toLowerCase().endsWith(".pdf")).sort();',
  'const files = fs.readdirSync(SRC).filter(f => f.toLowerCase().endsWith(".pdf") && fs.statSync(path.join(SRC, f)).size < 6 * 1048576).sort();'
);
s = s.replace(
  '  if ((i + 1) % 25 === 0 || i === files.length - 1) console.log(`Indexed ${i + 1}/${files.length}: ${title}`);',
  '  if ((i + 1) % 25 === 0 || i === files.length - 1) {\n    for (const [k, list] of Object.entries(shards)) fs.writeFileSync(`${OUT}/${k}.json`, JSON.stringify(list));\n    fs.writeFileSync(`${OUT}/catalog.json`, JSON.stringify({ version: "1.6.0", totalBooks: catalog.length, books: catalog }, null, 2));\n    console.log(`Saved ${i + 1}/${files.length}: ${title}`);\n  }'
);
fs.writeFileSync("scripts/build-theology-resources.mjs", s);
