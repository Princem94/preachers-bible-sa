import fs from "node:fs";

let s = fs.readFileSync("scripts/build-commentaries.mjs", "utf8");
s = s.replace(
  /function parseChapterHtml\(html\)[\s\S]*?return entries;\n\}/,
  `function parseChapterHtml(html) {
  const entries = {};
  const splitParts = html.split(/<div[^>]*class="[^"]*commentaries-entry[^"]*"[^>]*>/i).slice(1);
  for (const part of splitParts) {
    const chunk = part.split(/<div[^>]*class="[^"]*(?:footer|nav|breadcrumb|ad-|sidebar|related)[^"]*"/i)[0];
    const hMatch = chunk.match(/<(?:h[2-4]|strong|span)[^>]*>([\\s\\S]*?)<\\/(?:h[2-4]|strong|span)>/i);
    const title = hMatch ? cleanText(hMatch[1]) : "";
    const vMatch = title.match(/(?:verse|v\\.?|:)\\s*(\\d+)/i) || title.match(/^(\\d+)\\b/);
    const key = vMatch ? vMatch[1] : "intro";
    const text = cleanText(chunk);
    if (text.length > 25) {
      entries[key] = entries[key] ? entries[key] + "\\n\\n" + text : text;
    }
  }
  if (Object.keys(entries).length === 0) {
    const mainArea = (html.match(/<(?:main|article)[^>]*>([\\s\\S]*?)<\\/(?:main|article)>/i) || ["", html])[1];
    const pMatches = [...mainArea.matchAll(/<(?:p|blockquote|li)[^>]*>([\\s\\S]*?)<\\/(?:p|blockquote|li)>/gi)]
      .map(x => cleanText(x[1]))
      .filter(t => t.length > 35 && !/StudyLight\\.org|Privacy Policy|Terms of Use|Cookie/i.test(t));
    if (pMatches.length) entries["chapter"] = pMatches.join("\\n\\n");
  }
  return entries;
}`
);
fs.writeFileSync("scripts/build-commentaries.mjs", s);
console.log("✓ Fixed nested <div> parser in scripts/build-commentaries.mjs");
