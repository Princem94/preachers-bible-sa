let greekCache = null;
let hebrewCache = null;

const normGreek = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ς/g, "σ")
    .replace(/[^α-ωΑ-Ω]/g, "")
    .toLowerCase();

const normHebrew = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[\u0591-\u05C7]/g, "")
    .replace(/[^\u05D0-\u05EA]/g, "");

// Extract Strong's IDs from OSHB codes like "c/7121", "b/776", "H7121", "G3056", "7121 a"
function extractStrongCandidates(input, preferHebrew = false) {
  const str = String(input || "").trim();
  const out = [];
  // Explicit H123 or G123
  for (const m of str.matchAll(/\b([GH])0*(\d{1,5})\b/gi)) {
    out.push(m[1].toUpperCase() + m[2]);
  }
  // Bare numbers inside OSHB slash codes like "c/7121" or "l/4872"
  for (const m of str.matchAll(/(?:^|[\/\s])0*(\d{1,5})(?:[a-z\s\/]|$)/gi)) {
    const num = m[1];
    out.push((preferHebrew ? "H" : "G") + num);
    out.push((preferHebrew ? "G" : "H") + num);
  }
  return [...new Set(out)];
}


const LXX_IRREGULAR_MAP = {
  "εγενετο": "G1096", "εγενοντο": "G1096", "γενηθητω": "G1096",
  "ειπεν": "G3004", "ειπον": "G3004", "λεγων": "G3004", "λεγοντεσ": "G3004",
  "ηλθεν": "G2064", "ηλθον": "G2064", "εδωκεν": "G1325", "ελαβεν": "G2983",
  "ειδεν": "G3708", "ειδον": "G3708", "ηκουσεν": "G191", "εστη": "G2476",
  "μωυσην": "G3475", "μωυσησ": "G3475", "μωυσεωσ": "G3475", "μωυσει": "G3475",
  "ισραηλ": "G2474", "σινα": "G4614", "ιερουσαλημ": "G2419", "δαυιδ": "G1138"
};

function greekStemCandidates(normWord) {
  const out = [normWord];
  if (LXX_IRREGULAR_MAP[normWord]) out.unshift(LXX_IRREGULAR_MAP[normWord]);

  // Generate both unaugmented and augment-stripped bases (e.g. ελαλησε -> λαλησε)
  const bases = [normWord];
  if (normWord.length > 4 && (normWord.startsWith("ε") || normWord.startsWith("η"))) {
    bases.push(normWord.slice(1));
  }

  const suffixes = [
    "ουσιν","ωσιν","ομεν","ετε","ονται","εσθαι","αμενος","ομενος",
    "ησεν","ησε","ησαν","ησον","ασεν","ασε","ασαν","ωσεν","ωσε",
    "ων","ου","ω","ον","οι","οισ","ουσ","η","ησ","ην","αι","αισ",
    "ασ","α","αν","ε","ει","εν","εσ","ιν","ι","οσ","υ","υν","υσ"
  ];

  for (const base of bases) {
    out.push(base);
    for (const suf of suffixes) {
      if (base.length > suf.length + 2 && base.endsWith(suf)) {
        const stem = base.slice(0, -suf.length);
        out.push(
          stem + "ω", stem + "εω", stem + "αω", stem + "οω",
          stem + "οσ", stem + "ησ", stem + "ον", stem + "η",
          stem + "α", stem + "ισ", stem + "ευσ", stem
        );
      }
    }
  }
  return [...new Set(out)];
}

export const LexiconService = {
  async lookup(wordOrLemma, strongHint = "") {
    const combined = `${wordOrLemma || ""} ${strongHint || ""}`;
    const hasHebrewChars = /[\u0590-\u05FF]/.test(combined);
    const hasOshbCode = /(?:^|\s|\/)[a-z]?\/?\d{1,5}(?:\s*[a-z])?(?:$|\s)/i.test(String(strongHint || wordOrLemma || ""));
    const isHebrew = hasHebrewChars || String(strongHint || "").toUpperCase().includes("H") || (hasOshbCode && !/[α-ωΑ-Ω]/.test(combined));

    const candidates = extractStrongCandidates(combined, isHebrew);

    if (isHebrew) {
      if (!hebrewCache) {
        const res = await fetch("./data/lexicon/hebrew.json");
        if (res.ok) hebrewCache = await res.json();
      }
      if (!hebrewCache) return null;

      for (const sid of candidates) {
        if (sid.startsWith("H") && hebrewCache.byStrong[sid]) return hebrewCache.byStrong[sid];
      }

      const raw = normHebrew(wordOrLemma);
      if (raw) {
        const forms = [raw];
        if (raw.length > 2 && "בהוכלמש".includes(raw[0])) forms.push(raw.slice(1));
        if (raw.length > 3 && "בהוכלמש".includes(raw[0]) && "בהוכלמש".includes(raw[1])) forms.push(raw.slice(2));
        for (const f of forms) {
          const sid = hebrewCache.byLemma[f];
          if (sid && hebrewCache.byStrong[sid]) return hebrewCache.byStrong[sid];
        }
      }
      return null;
    } else {
      if (!greekCache) {
        const res = await fetch("./data/lexicon/greek.json");
        if (res.ok) greekCache = await res.json();
      }
      if (!greekCache) return null;

      for (const sid of candidates) {
        if (sid.startsWith("G") && greekCache.byStrong[sid]) return greekCache.byStrong[sid];
      }

      const rawGrk = normGreek(strongHint) || normGreek(wordOrLemma);
      for (const cand of greekStemCandidates(rawGrk)) {
        if (/^G\d+$/.test(cand) && greekCache.byStrong[cand]) return greekCache.byStrong[cand];
        const sid = greekCache.byLemma[cand];
        if (sid && greekCache.byStrong[sid]) return greekCache.byStrong[sid];
      }
      return null;
    }
  }
};
