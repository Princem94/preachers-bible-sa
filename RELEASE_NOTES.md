# Preacher's Bible SA — Release v1.4.0
**Date:** 2026-12-29

## Highlights
- **Complete 66-Book Offline Cross-References (`data/xrefs.json`):** Normalized and indexed cross-references across all 66 Old and New Testament books for instant offline lookup via **🔗 Refs** with verse previews and one-tap jump.
- **High-Speed Offline & Online Caching (`js/fast-cache.js` & `sw.js`):**
  - Replaced the 5 MB `localStorage` bottleneck with an unlimited **IndexedDB + L1 in-memory cache (`FastCache`)** for Bible chapters and chapter-level commentary caching (<15 ms repeat loads).
  - Updated the Service Worker (`sw.js`) to precache core UI assets, offline lexicons, commentaries, and cross-references.
- **Offline Original Languages & Word-Tap Lexicons (`OHB`, `OGNT`, `LXX`):**
  - **Hebrew (`OHB`):** Full morphological parsing and Strong's Hebrew dictionary (`H1–H8674`) offline.
  - **Greek NT (`OGNT`):** Full morphological parsing and Strong's/Dodson Greek dictionary (`G1–G5523`) offline.
  - **Septuagint (`LXX`):** Tappable Greek word spans with verb-augment stripping (`ἐ-`/`ἠ-`), contract-verb stem matching (`-έω`, `-άω`, `-όω`), and irregular LXX lemma mappings offline.
- **Offline Commentaries & Sermon Study Suite:** Bundled Matthew Henry, Matthew Poole, Martin Luther, and John Owen commentaries offline alongside parallel translations, Keep-style sermon formatting, and Preach Mode.
