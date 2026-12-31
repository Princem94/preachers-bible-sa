let catalogCache = null;
const shardCache = {};

export async function loadTheologyCatalog() {
  if (catalogCache) return catalogCache;
  try {
    const r = await fetch("./data/theology/catalog.json");
    if (r.ok) catalogCache = await r.json();
  } catch {}
  return catalogCache || { books: [] };
}

export async function searchTheologyBooks({ query = "", bookName = "", chapter = null, verse = null, era = "All", maxChunks = 6 } = {}) {
  const cat = await loadTheologyCatalog();
  const books = cat.books || [];
  if (!books.length) return [];

  const targetShards = [...new Set(
    books.filter(b => era === "All" || b.era === era).map(b => b.shard)
  )];

  const chunks = [];
  for (const sh of targetShards) {
    if (!shardCache[sh]) {
      try {
        const r = await fetch(`./data/theology/${sh}.json`);
        shardCache[sh] = r.ok ? await r.json() : [];
      } catch { shardCache[sh] = []; }
    }
    chunks.push(...shardCache[sh]);
  }

  const bookMap = Object.fromEntries(books.map(b => [b.id, b]));
  const refPrefix = bookName && chapter ? `${bookName.slice(0, 4).toLowerCase()} ${chapter}` : "";
  const exactRef = refPrefix && verse ? `${refPrefix}:${verse}` : refPrefix;
  const terms = query.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(w => w.length > 3);

  const scored = [];
  for (const c of chunks) {
    let score = 0;
    const refsLow = (c.refs || []).join(" ").toLowerCase();
    const txtLow = c.text.toLowerCase();
    if (exactRef && refsLow.includes(exactRef)) score += 12;
    else if (refPrefix && refsLow.includes(refPrefix)) score += 6;
    for (const t of terms) if (txtLow.includes(t)) score += 2;
    if (score > 0) {
      const meta = bookMap[c.bookId] || { author: "Reformed Author", title: "Theology Work", era: "Reformed", year: "Year 3" };
      scored.push({ score, chunk: c, meta });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const picked = [], perBook = {};
  for (const item of scored) {
    if ((perBook[item.meta.id] || 0) >= 2) continue;
    perBook[item.meta.id] = (perBook[item.meta.id] || 0) + 1;
    picked.push(item);
    if (picked.length >= maxChunks) break;
  }
  return picked;
}
