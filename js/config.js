export const YOUVERSION_CONFIG = {
  baseUrl: "https://youversion.com",
  get apiKey() { let k = localStorage.getItem("yv_api_key"); if (!k) { k = prompt("Enter YouVersion API Key:"); if (k) localStorage.setItem("yv_api_key", k.trim()); } return k || ""; },
};

export const DEFAULT_BIBLES = {
  "KJV":   { id: "KJV",   abbr: "KJV",   name: "King James Version",       lang: "en" },
  "ASV":   { id: "ASV",   abbr: "ASV",   name: "American Standard Version", lang: "en" },
  111:     { id: 111,     abbr: "NIV",   name: "New International Version", lang: "en" },
  59:      { id: 59,      abbr: "ESV",   name: "English Standard Version",  lang: "en" },
  "CZB24": { id: "CZB24", abbr: "CZB24", name: "Contemporary Zulu 2024",    lang: "zu" },
  "OGNT":  { id: "OGNT",  abbr: "OGNT",  name: "Open Greek NT",             lang: "el" }, "OHB": { id: "OHB", abbr: "OHB", name: "Open Scriptures Hebrew Bible (WLC)", lang: "he" }, "LXX": { id: "LXX", abbr: "LXX", name: "Swete's Septuagint (LXX)", lang: "el" }
};

export const BIBLE_BOOKS = [
  { id: "GEN", name: "Genesis", chapters: 50, aliases: ["genesis", "gen", "genesise"] },
  { id: "EXO", name: "Exodus", chapters: 40, aliases: ["exodus", "exo", "ex", "eksodusi"] },
  { id: "LEV", name: "Leviticus", chapters: 27, aliases: ["leviticus", "lev", "levitikusi"] },
  { id: "NUM", name: "Numbers", chapters: 36, aliases: ["numbers", "num", "numeri"] },
  { id: "DEU", name: "Deuteronomy", chapters: 34, aliases: ["deuteronomy", "deu", "deut", "duteronomi"] },
  { id: "JOS", name: "Joshua", chapters: 24, aliases: ["joshua", "jos", "josh", "ujoshuwa"] },
  { id: "JDG", name: "Judges", chapters: 21, aliases: ["judges", "jdg", "judg", "abahluleli"] },
  { id: "RUT", name: "Ruth", chapters: 4, aliases: ["ruth", "rut", "uruthe"] },
  { id: "1SA", name: "1 Samuel", chapters: 31, aliases: ["1 samuel", "1sam", "1 sam", "1 samuweli"] },
  { id: "2SA", name: "2 Samuel", chapters: 24, aliases: ["2 samuel", "2sam", "2 sam", "2 samuweli"] },
  { id: "1KI", name: "1 Kings", chapters: 22, aliases: ["1 kings", "1ki", "1 kgs", "1 amakhosi"] },
  { id: "2KI", name: "2 Kings", chapters: 25, aliases: ["2 kings", "2ki", "2 kgs", "2 amakhosi"] },
  { id: "1CH", name: "1 Chronicles", chapters: 29, aliases: ["1 chronicles", "1ch", "1 chr", "1 izikronike"] },
  { id: "2CH", name: "2 Chronicles", chapters: 36, aliases: ["2 chronicles", "2ch", "2 chr", "2 izikronike"] },
  { id: "EZR", name: "Ezra", chapters: 10, aliases: ["ezra", "ezr", "u-ezra"] },
  { id: "NEH", name: "Nehemiah", chapters: 13, aliases: ["nehemiah", "neh", "unehemiya"] },
  { id: "EST", name: "Esther", chapters: 10, aliases: ["esther", "est", "u-esteri"] },
  { id: "JOB", name: "Job", chapters: 42, aliases: ["job", "ujobe"] },
  { id: "PSA", name: "Psalms", chapters: 150, aliases: ["psalms", "psalm", "psa", "ps", "amahubo"] },
  { id: "PRO", name: "Proverbs", chapters: 31, aliases: ["proverbs", "pro", "prov", "izaga"] },
  { id: "ECC", name: "Ecclesiastes", chapters: 12, aliases: ["ecclesiastes", "ecc", "eccl", "umshumayeli"] },
  { id: "SNG", name: "Song of Solomon", chapters: 8, aliases: ["song of solomon", "sng", "song", "isihlabelelo"] },
  { id: "ISA", name: "Isaiah", chapters: 66, aliases: ["isaiah", "isa", "u-isaya"] },
  { id: "JER", name: "Jeremiah", chapters: 52, aliases: ["jeremiah", "jer", "ujeremiya"] },
  { id: "LAM", name: "Lamentations", chapters: 5, aliases: ["lamentations", "lam", "isililo"] },
  { id: "EZK", name: "Ezekiel", chapters: 48, aliases: ["ezekiel", "ezk", "ezek", "uhezekeli"] },
  { id: "DAN", name: "Daniel", chapters: 12, aliases: ["daniel", "dan", "udaniyeli"] },
  { id: "HOS", name: "Hosea", chapters: 14, aliases: ["hosea", "hos", "uhoseya"] },
  { id: "JOL", name: "Joel", chapters: 3, aliases: ["joel", "jol", "ujoweli"] },
  { id: "AMO", name: "Amos", chapters: 9, aliases: ["amos", "amo", "u-amosi"] },
  { id: "OBA", name: "Obadiah", chapters: 1, aliases: ["obadiah", "oba", "u-obadiya"] },
  { id: "JON", name: "Jonah", chapters: 4, aliases: ["jonah", "jon", "ujona"] },
  { id: "MIC", name: "Micah", chapters: 7, aliases: ["micah", "mic", "umika"] },
  { id: "NAM", name: "Nahum", chapters: 3, aliases: ["nahum", "nam", "unahume"] },
  { id: "HAB", name: "Habakkuk", chapters: 3, aliases: ["habakkuk", "hab", "uhabakuki"] },
  { id: "ZEP", name: "Zephaniah", chapters: 3, aliases: ["zephaniah", "zep", "uzefaniya"] },
  { id: "HAG", name: "Haggai", chapters: 2, aliases: ["haggai", "hag", "uhagayi"] },
  { id: "ZEC", name: "Zechariah", chapters: 14, aliases: ["zechariah", "zec", "uzekariya"] },
  { id: "MAL", name: "Malachi", chapters: 4, aliases: ["malachi", "mal", "umalaki"] }
];
BIBLE_BOOKS.push(
  { id: "MAT", name: "Matthew", chapters: 28, aliases: ["matthew", "mat", "matt", "umathewu"] },
  { id: "MRK", name: "Mark", chapters: 16, aliases: ["mark", "mrk", "mk", "umarku"] },
  { id: "LUK", name: "Luke", chapters: 24, aliases: ["luke", "luk", "lk", "uluka"] },
  { id: "JHN", name: "John", chapters: 21, aliases: ["john", "jhn", "jn", "ujohane"] },
  { id: "ACT", name: "Acts", chapters: 28, aliases: ["acts", "act", "izenzo"] },
  { id: "ROM", name: "Romans", chapters: 16, aliases: ["romans", "rom", "rm", "abaroma"] },
  { id: "1CO", name: "1 Corinthians", chapters: 16, aliases: ["1 corinthians", "1co", "1 cor", "1 abakorinte"] },
  { id: "2CO", name: "2 Corinthians", chapters: 13, aliases: ["2 corinthians", "2co", "2 cor", "2 abakorinte"] },
  { id: "GAL", name: "Galatians", chapters: 6, aliases: ["galatians", "gal", "abagalathiya"] },
  { id: "EPH", name: "Ephesians", chapters: 6, aliases: ["ephesians", "eph", "abase-efesu"] },
  { id: "PHP", name: "Philippians", chapters: 4, aliases: ["philippians", "php", "phil", "abafilipi"] },
  { id: "COL", name: "Colossians", chapters: 4, aliases: ["colossians", "col", "abakolose"] },
  { id: "1TH", name: "1 Thessalonians", chapters: 5, aliases: ["1 thessalonians", "1th", "1 thess", "1 abatesalonika"] },
  { id: "2TH", name: "2 Thessalonians", chapters: 3, aliases: ["2 thessalonians", "2th", "2 thess", "2 abatesalonika"] },
  { id: "1TI", name: "1 Timothy", chapters: 6, aliases: ["1 timothy", "1ti", "1 tim", "1 uthimothewu"] },
  { id: "2TI", name: "2 Timothy", chapters: 4, aliases: ["2 timothy", "2ti", "2 tim", "2 uthimothewu"] },
  { id: "TIT", name: "Titus", chapters: 3, aliases: ["titus", "tit", "uthithu"] },
  { id: "PHM", name: "Philemon", chapters: 1, aliases: ["philemon", "phm", "ufilemoni"] },
  { id: "HEB", name: "Hebrews", chapters: 13, aliases: ["hebrews", "heb", "amahebheru"] },
  { id: "JAS", name: "James", chapters: 5, aliases: ["james", "jas", "ujakobe"] },
  { id: "1PE", name: "1 Peter", chapters: 5, aliases: ["1 peter", "1pe", "1 pet", "1 upetru"] },
  { id: "2PE", name: "2 Peter", chapters: 3, aliases: ["2 peter", "2pe", "2 pet", "2 upetru"] },
  { id: "1JN", name: "1 John", chapters: 5, aliases: ["1 john", "1jn", "1 jn", "1 ujohane"] },
  { id: "2JN", name: "2 John", chapters: 1, aliases: ["2 john", "2jn", "2 jn", "2 ujohane"] },
  { id: "3JN", name: "3 John", chapters: 1, aliases: ["3 john", "3jn", "3 jn", "3 ujohane"] },
  { id: "JUD", name: "Jude", chapters: 1, aliases: ["jude", "jud", "ujuda"] },
  { id: "REV", name: "Revelation", chapters: 22, aliases: ["revelation", "rev", "isambulo"] }
);

export const BOOK_METADATA = Object.fromEntries(BIBLE_BOOKS.map(b => [b.id, b]));
export const MOCK_BIBLES = { ...DEFAULT_BIBLES };

export const MOCK_PASSAGES = {
  "111.JHN.3": {
    1: "Now there was a Pharisee, a man named Nicodemus who was a member of the Jewish ruling council.",
    2: "He came to Jesus at night and said, “Rabbi, we know that you are a teacher who has come from God. For no one could perform the signs you are doing if God were not with him.”",
    3: "Jesus replied, “Very truly I tell you, no one can see the kingdom of God unless they are born again.”",
    16: "For God so loved the world that he gave his one and only Son, that whoever believes in him shall not perish but have eternal life.",
    17: "For God did not send his Son into the world to condemn the world, but to save the world through him."
  },
  "59.JHN.3": {
    1: "Now there was a man of the Pharisees named Nicodemus, a ruler of the Jews.",
    2: "This man came to Jesus by night and said to him, “Rabbi, we know that you are a teacher come from God, for no one can do these signs that you do unless God is with him.”",
    3: "Jesus answered him, “Truly, truly, I say to you, unless one is born again he cannot see the kingdom of God.”",
    16: "For God so loved the world, that he gave his only Son, that whoever believes in him should not perish but have eternal life.",
    17: "For God did not send his Son into the world to condemn the world, but in order that the world might be saved through him."
  },
  "1174.JHN.3": {
    1: "Kwakukhona umuntu wabaFarisi ogama lakhe linguNikodemu, isikhulu sabaJuda.",
    2: "Lowo weza kuJesu ebusuku, wathi kuye: “Rabi, siyazi ukuthi ungumfundisi ovele kuNkulunkulu; ngokuba akakho ongenza lezi zibonakaliso ozenzayo, uma uNkulunkulu engenaye.”",
    3: "UJesu waphendula, wathi kuye: “Ngiqinisile, ngiqinisile ngithi kuwe: Uma umuntu engazalwa ngokusha, angewubone umbuso kaNkulunkulu.”",
    16: "Ngokuba uNkulunkulu walithanda izwe kangaka, waze wanikela ngeNdodana yakhe ezelwe yodwa ukuba yilowo nalowo okholwa yiyo angabhubhi, kodwa abe nokuphila okuphakade.",
    17: "Ngokuba uNkulunkulu kayithumelanga iNdodana ezweni ukuba yahlulele izwe, kodwa ukuba izwe lisindiswe ngayo."
  }
};
