import { YOUVERSION_CONFIG } from "./config.local.js";

const AUDIO_CACHE = "preachers-yv-audio-v1";
const PREF_KEY = "preachers_preferred_audio_stable_id";
let catalogPromise = null;
const chapterPayloadCache = new Map();

function yvHeaders() {
  return {
    "X-YVP-App-Key": YOUVERSION_CONFIG.apiKey,
    "Accept": "application/json"
  };
}

export function getPreferredAudioStableId() {
  return localStorage.getItem(PREF_KEY) || "";
}

export function setPreferredAudioStableId(stableId) {
  if (stableId) localStorage.setItem(PREF_KEY, stableId);
  else localStorage.removeItem(PREF_KEY);
}

export async function listAvailableAudioBibles(preferredBibleId) {
  if (!catalogPromise) {
    catalogPromise = (async () => {
      const seen = new Map();
      const queries = [
        "language_ranges[]=en&page_size=50",
        "bible_id=59",
        "bible_id=111",
        "language_ranges[]=zu&page_size=20"
      ];
      for (const q of queries) {
        try {
          const res = await fetch(`${YOUVERSION_CONFIG.baseUrl}/audio-bibles?${q}`, { headers: yvHeaders() });
          if (!res.ok) continue;
          const json = await res.json();
          for (const item of (json.data || [])) {
            const key = item.stable_id || item.id;
            if (!seen.has(key)) {
              seen.set(key, {
                id: item.id,
                stableId: key,
                title: item.title || "YouVersion Audio",
                bibleIds: item.bible_ids || [],
                dramatized: Boolean(item.dramatized),
                lang: item.language_tag || "en"
              });
            }
          }
        } catch (e) {
          console.warn("Audio catalog query failed:", q, e.message);
        }
      }
      return Array.from(seen.values());
    })();
  }

  const list = await catalogPromise;
  const numId = Number(preferredBibleId);
  const savedStable = getPreferredAudioStableId();

  // Sort: 1) explicitly saved stableId, 2) Berean Standard (Non-drama) default, 3) matches Bible ID, 4) non-dramatized first
  const isBereanNonDrama = (x) => /berean/i.test(x.title) && !x.dramatized;
  return [...list].sort((a, b) => {
    if (savedStable) {
      if (a.stableId === savedStable) return -1;
      if (b.stableId === savedStable) return 1;
    }
    const aBerean = isBereanNonDrama(a) ? 1 : 0;
    const bBerean = isBereanNonDrama(b) ? 1 : 0;
    if (aBerean !== bBerean) return bBerean - aBerean;
    const aMatch = Number.isFinite(numId) && a.bibleIds.includes(numId) ? 1 : 0;
    const bMatch = Number.isFinite(numId) && b.bibleIds.includes(numId) ? 1 : 0;
    if (aMatch !== bMatch) return bMatch - aMatch;
    if (a.dramatized !== b.dramatized) return a.dramatized ? 1 : -1;
    return a.title.localeCompare(b.title);
  });
}

export async function fetchYouVersionChapterAudio(bibleId, bookId, chapter, overrideAudioId = "") {
  const catalog = await listAvailableAudioBibles(bibleId);
  const chosen = overrideAudioId
    ? (catalog.find(c => c.id === overrideAudioId || c.stableId === overrideAudioId) || catalog[0])
    : catalog[0];

  if (!chosen) throw new Error("No YouVersion audio recording available.");

  const cacheKey = `${chosen.id}.${bookId}.${chapter}`;
  if (chapterPayloadCache.has(cacheKey)) return chapterPayloadCache.get(cacheKey);

  const url = `${YOUVERSION_CONFIG.baseUrl}/audio-bibles/${encodeURIComponent(chosen.id)}/books/${encodeURIComponent(bookId)}/chapters/${encodeURIComponent(chapter)}`;
  const res = await fetch(url, { headers: yvHeaders() });
  if (!res.ok) throw new Error(`Chapter audio HTTP ${res.status}`);

  const data = await res.json();
  const sources = data.playback_sources || [];
  const mp3 = sources.find(s => s.format === "mp3") || sources[0];
  if (!mp3 || !mp3.url) throw new Error("No MP3 playback source returned.");

  const payload = {
    stableKey: `yv-audio:${chosen.stableId}:${bookId}:${chapter}`,
    mp3Url: mp3.url,
    title: chosen.title,
    audioId: chosen.id,
    stableId: chosen.stableId
  };
  chapterPayloadCache.set(cacheKey, payload);
  return payload;
}

export async function isChapterAudioCached(stableKey) {
  if (!("caches" in window)) return false;
  const cache = await caches.open(AUDIO_CACHE);
  return Boolean(await cache.match(`https://local.audio{stableKey}`));
}

export async function saveChapterAudioOffline(stableKey, mp3Url) {
  const cache = await caches.open(AUDIO_CACHE);
  const res = await fetch(mp3Url);
  if (!res.ok) throw new Error("HTTP " + res.status);
  await cache.put(`https://local.audio{stableKey}`, res.clone());
  return true;
}

export async function removeChapterAudioOffline(stableKey) {
  const cache = await caches.open(AUDIO_CACHE);
  return cache.delete(`https://local.audio{stableKey}`);
}

export async function resolvePlaybackSrc(stableKey, mp3Url) {
  if ("caches" in window) {
    const cache = await caches.open(AUDIO_CACHE);
    const hit = await cache.match(`https://local.audio{stableKey}`);
    if (hit) {
      const blob = await hit.blob();
      return { src: URL.createObjectURL(blob), offline: true };
    }
  }
  return { src: mp3Url, offline: false };
}
