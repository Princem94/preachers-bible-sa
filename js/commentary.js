import { BOOK_METADATA } from "./config.js";

const ALL_66 = Object.keys(BOOK_METADATA);

export const COMMENTARIES = [
  { id: "mhm", name: "Matthew Henry", work: "Complete Commentary", books: ALL_66 },
  { id: "mpc", name: "Matthew Poole", work: "English Annotations on the Holy Bible", books: ALL_66 },
  { id: "gcc", name: "John Gill", work: "Exposition of the Entire Bible", books: ALL_66 },
  { id: "cal", name: "John Calvin", work: "Calvin's Commentaries", books: ALL_66.filter(b => !["JDG","RUT","1SA","2SA","1KI","2KI","1CH","2CH","EZR","NEH","EST","JOB","PRO","ECC","SNG","2JN","3JN","REV"].includes(b)) },
  { id: "spe", name: "Charles Spurgeon", work: "Expositions & Treasury of David", books: ALL_66 },
  { id: "wen", name: "John Wesley", work: "Explanatory Notes", books: ALL_66 },
  { id: "jtc", name: "John Trapp", work: "Complete Commentary", books: ALL_66 },
  { id: "joc", name: "John Owen", work: "Exposition of Hebrews", books: ["HEB"] },
  { id: "ryl", name: "J.C. Ryle", work: "Expository Thoughts on the Gospels", books: ["MAT","MRK","LUK","JHN"] },
  { id: "cat", name: "Thomas Aquinas", work: "Catena Aurea (The Gospels)", books: ["MAT","MRK","LUK","JHN"] },
  { id: "mlg", name: "Martin Luther", work: "Commentary on Galatians & Selected Books", books: ["GEN","JOB","PSA","PRO","ECC","SNG","ISA","JER","LAM","EZK","DAN","HOS","JOL","AMO","OBA","JON","MIC","NAM","HAB","ZEP","HAG","ZEC","MAL","MAT","MRK","LUK","JHN","ACT","ROM","1CO","2CO","GAL","EPH","PHP","COL","1TH","2TH","1TI","2TI","TIT","PHM","HEB","JAS","1PE","2PE","1JN","2JN","3JN","JUD","REV"] },
  { id: "jbp", name: "John Brown", work: "Expository Discourses", books: ["ROM","GAL","HEB","1PE"] },
  { id: "dav", name: "John Davenant", work: "Exposition of Colossians", books: ["COL"] },
  { id: "nlp", name: "J.M. Neale", work: "Commentary on the Psalms", books: ["PSA"] },
  { id: "cfc", name: "The Church Fathers", work: "Patristic Commentary", books: ALL_66.filter(b => b !== "REV") }
];

export function getCommentatorsForBook(bookId) {
  return COMMENTARIES.filter(c => c.books.includes(bookId));
}

const memoryCache = {};

export const CommentaryService = {
  async getChapter(commId, bookId, chapter) {
    try {
      if (!memoryCache[commId]) {
        if (commId === "mlg") {
          const parts = await Promise.all(["mlg-1","mlg-2","mlg-3"].map(id => fetch(`./data/commentaries/${id}.json`).then(r => r.ok ? r.json() : {})));
          memoryCache[commId] = Object.assign({}, ...parts);
        } else {
          const res = await fetch(`./data/commentaries/${commId}.json`);
          if (!res.ok) return null;
          memoryCache[commId] = await res.json();
        }
      }
      return memoryCache[commId]?.[bookId]?.[String(chapter)] || null;
    } catch { return null; }
  }
};
