import fs from "node:fs";
import { execSync } from "node:child_process";

let lexJs = fs.readFileSync("js/lexicon.js", "utf8");

const upgradedStemmer = `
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
`;

lexJs = lexJs.replace(
  /function greekStemCandidates\(normWord\)\s*\{[\s\S]*?\n\}/,
  upgradedStemmer.trim()
);

lexJs = lexJs.replace(
  /for \(const cand of greekStemCandidates\(rawGrk\)\) \{\s*const sid = greekCache\.byLemma\[cand\];/,
  `for (const cand of greekStemCandidates(rawGrk)) {
        if (/^G\\d+$/.test(cand) && greekCache.byStrong[cand]) return greekCache.byStrong[cand];
        const sid = greekCache.byLemma[cand];`
);

fs.writeFileSync("js/lexicon.js", lexJs);
console.log("✓ Upgraded js/lexicon.js with Greek augment stripping (-ε/-η), contract verbs (-έω/-άω/-όω), and LXX irregular forms");

let sw = fs.readFileSync("sw.js", "utf8");
sw = sw.replace(/const CACHE_NAME\s*=\s*['"][^'"]+['"];/, `const CACHE_NAME = "preachers-bible-sa-lxx-stem-${Date.now()}";`);
fs.writeFileSync("sw.js", sw);

execSync("node --check js/lexicon.js");
execSync("node --check sw.js");
console.log("✅ Verified & ready to push!");
