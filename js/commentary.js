import { FastCache } from "./fast-cache.js";
import { BOOK_METADATA } from "./config.js";

const ALL_66 = Object.keys(BOOK_METADATA);
const LUTHER_BOOKS = ["GEN","DEU","PSA","GAL","1PE","2PE","JUD","JOB","PRO","ECC","ISA","JER","LAM","EZK","DAN","HOS","JOL","AMO","OBA","JON","MIC","HAB","ZEP","HAG","ZEC","MAL","MAT","MRK","LUK","JHN","ACT","ROM","1CO","2CO","EPH","PHP","COL","1TH","2TH","1TI","2TI","TIT","PHM","HEB","JAS","1JN","2JN","3JN","REV"];

export const COMMENTARIES = [
  { id: "mhm", name: "Matthew Henry", work: "Complete Commentary on the Whole Bible", books: ALL_66 },
  { id: "mpc", name: "Matthew Poole", work: "English Annotations on the Holy Bible", books: ALL_66 },
  { id: "mlg", name: "Martin Luther", work: "Commentary on Selected Bible Passages", books: LUTHER_BOOKS },
  { id: "joc", name: "John Owen", work: "Exposition of the Epistle to the Hebrews", books: ["HEB"] }
];

export function getCommentatorsForBook(bookId) {
  return COMMENTARIES.filter(c => c.books.includes(bookId));
}

const memoryCache = {};
const inflightCache = {};
export const CommentaryService = {
  async getChapter(commId, bookId, chapter) {
    try {
      const fastHit = await FastCache.get(`comm:${commId}:${bookId}:${chapter}`);
      if (fastHit) return fastHit;
      if (!memoryCache[commId]) {
        if (commId === "mlg") {
          const parts = await Promise.all(
            ["mlg-1","mlg-2","mlg-3","mlg-4","mlg-5"].map(p =>
              fetch(`./data/commentaries/${p}.json`).then(r => (r.ok ? r.json() : {})).catch(() => ({}))
            )
          );
          const merged = {};
          for (const part of parts) {
            for (const [bk, chs] of Object.entries(part)) {
              if (!merged[bk]) merged[bk] = {};
              Object.assign(merged[bk], chs);
            }
          }
          memoryCache.mlg = merged;
        } else {
          if (!inflightCache[commId]) {
            inflightCache[commId] = fetch(`./data/commentaries/${commId}.json`).then(r => r.ok ? r.json() : null).catch(() => null);
          }
          memoryCache[commId] = await inflightCache[commId];
          if (!memoryCache[commId]) return null;
        }
      }
      const chData = memoryCache[commId]?.[bookId]?.[String(chapter)] || null;
      if (chData) FastCache.set(`comm:${commId}:${bookId}:${chapter}`, chData);
      return chData;
    } catch {
      return null;
    }
  }
};
