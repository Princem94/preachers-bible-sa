import { BOOK_METADATA } from "./config.js";

const ALL_66 = Object.keys(BOOK_METADATA);

export const COMMENTARIES = [
  { id: "mhm", name: "Matthew Henry", work: "Complete Commentary on the Whole Bible", books: ALL_66 },
  { id: "mpc", name: "Matthew Poole", work: "English Annotations on the Holy Bible", books: ALL_66 },
  { id: "mlg", name: "Martin Luther", work: "Commentary on Selected Bible Passages", books: ALL_66 },
  { id: "ryl", name: "J.C. Ryle", work: "Expository Thoughts on the Gospels", books: ["MAT", "MRK", "LUK", "JHN"] }
];

export const COMMENTATORS = COMMENTARIES;

export function getCommentatorsForBook(bookId) {
  return COMMENTARIES.filter(c => c.books.includes(bookId));
}

const memoryCache = {};

export const CommentaryService = {
  async getChapter(commId, bookId, chapter) {
    try {
      if (!memoryCache[commId]) {
        if (commId === "mlg") {
          const parts = await Promise.all(["mlg-1", "mlg-2", "mlg-3"].map(id =>
            fetch(`./data/commentaries/${id}.json`).then(r => r.ok ? r.json() : {})
          ));
          memoryCache[commId] = Object.assign({}, ...parts);
        } else {
          const res = await fetch(`./data/commentaries/${commId}.json`);
          if (!res.ok) return null;
          memoryCache[commId] = await res.json();
        }
      }
      return memoryCache[commId]?.[bookId]?.[String(chapter)] || null;
    } catch {
      return null;
    }
  }
};
