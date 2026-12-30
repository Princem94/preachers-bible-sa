import fs from "node:fs";
import { execSync } from "node:child_process";

let manifest = JSON.parse(fs.readFileSync("manifest.json", "utf8"));
manifest.version = "1.5.0";
fs.writeFileSync("manifest.json", JSON.stringify(manifest, null, 2) + "\n");

const notes = [
  "# Preacher's Bible SA — v1.5.0 Release Notes",
  "",
  "## Highlights",
  "- **Explore Navigation Stack:** Replaced the 4th footer tab with **Explore**, popping up a docked stack (**Sermons**, **Theology**, **Bookmarks**) directly above the footer's top border.",
  "- **Theology Era Hero Grid:** Dark rounded category cards (**All Eras**, **Church Fathers**, **Reformers**, **Puritans**) with custom woodcut-and-gold hero artwork and one-tap sermon insertion.",
  "- **Saved Bookmarks:** Bookmark any verse from Study mode and jump back or insert into Sermon Notes.",
  "- **Smart Sermon Editor & Auto-Fill:** Blank starter slate, automatic Sermon Details population on verse insertion, compact equal-height formatting pills, manual **Save** button with green checkmark indicator, and `#153451` / `#d41a1a` **Preach** mode button.",
  "- **Context-Aware AI Study:** Updated **Grace to you!** welcome greeting, passage-specific Hebrew/Greek and historical follow-up chips, and integration across all available app commentators."
].join("\n") + "\n";
fs.writeFileSync("RELEASE_NOTES.md", notes);

let sw = fs.readFileSync("sw.js", "utf8");
sw = sw.replace(/const CACHE_NAME\s*=\s*["'][^"']+["'];/, `const CACHE_NAME = "preachers-bible-sa-v1.5.0";`);
fs.writeFileSync("sw.js", sw);

execSync("git add -A && git commit -m 'Release v1.5.0: Explore stack, Theology era hero grid, Bookmarks & smart editor' && git tag -f v1.5.0 && git push origin HEAD && git push -f origin v1.5.0", { stdio: "inherit" });
console.log("✅ v1.5.0 released and pushed to GitHub!");
