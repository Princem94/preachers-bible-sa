// Reformed Liturgical Calendar & 2027 Daily Reading Plan
const PLAN_2027_SAMPLES = {
  "01-01": { ot: "Genesis 1–2", nt: "Matthew 1", theme: "Creation, New Beginnings & the Incarnate Son of David" },
  "01-02": { ot: "Genesis 3–4", nt: "Matthew 2", theme: "The Fall, Protoevangelium & Worship of the King" },
  "01-03": { ot: "Genesis 5–6", nt: "Matthew 3", theme: "Walking with God & the Baptism of Righteousness" },
  "01-04": { ot: "Genesis 7–8", nt: "Matthew 4", theme: "Judgment, Covenant Preservation & Overcoming Temptation" },
  "01-05": { ot: "Genesis 9–10", nt: "Matthew 5", theme: "Noahic Covenant & Kingdom Beatitudes" },
  "01-06": { ot: "Genesis 11–12", nt: "Matthew 6", theme: "Call of Abram & Seeking First the Kingdom" }
};
const OT_SEQ = [["GEN",50,"Genesis"],["EXO",40,"Exodus"],["LEV",27,"Leviticus"],["NUM",36,"Numbers"],["DEU",34,"Deuteronomy"],["JOS",24,"Joshua"],["JDG",21,"Judges"],["RUT",4,"Ruth"],["1SA",31,"1 Samuel"],["2SA",24,"2 Samuel"],["1KI",22,"1 Kings"],["2KI",25,"2 Kings"],["1CH",29,"1 Chronicles"],["2CH",36,"2 Chronicles"],["EZR",10,"Ezra"],["NEH",13,"Nehemiah"],["EST",10,"Esther"],["JOB",42,"Job"],["PRO",31,"Proverbs"],["ECC",12,"Ecclesiastes"],["SNG",8,"Song of Solomon"],["ISA",66,"Isaiah"],["JER",52,"Jeremiah"],["LAM",5,"Lamentations"],["EZK",48,"Ezekiel"],["DAN",12,"Daniel"],["HOS",14,"Hosea"],["JOL",3,"Joel"],["AMO",9,"Amos"],["OBA",1,"Obadiah"],["JON",4,"Jonah"],["MIC",7,"Micah"],["NAM",3,"Nahum"],["HAB",3,"Habakkuk"],["ZEP",3,"Zephaniah"],["HAG",2,"Haggai"],["ZEC",14,"Zechariah"],["MAL",4,"Malachi"]];
const NT_PS_SEQ = [["MAT",28,"Matthew"],["MRK",16,"Mark"],["LUK",24,"Luke"],["JHN",21,"John"],["ACT",28,"Acts"],["ROM",16,"Romans"],["1CO",16,"1 Corinthians"],["2CO",13,"2 Corinthians"],["GAL",6,"Galatians"],["EPH",6,"Ephesians"],["PHP",4,"Philippians"],["COL",4,"Colossians"],["1TH",5,"1 Thessalonians"],["2TH",3,"2 Thessalonians"],["1TI",6,"1 Timothy"],["2TI",4,"2 Timothy"],["TIT",3,"Titus"],["PHM",1,"Philemon"],["HEB",13,"Hebrews"],["JAS",5,"James"],["1PE",5,"1 Peter"],["2PE",3,"2 Peter"],["1JN",5,"1 John"],["2JN",1,"2 John"],["3JN",1,"3 John"],["JUD",1,"Jude"],["REV",22,"Revelation"],["PSA",150,"Psalms"]];

function getEasterDate(Y) {
  const a = Y % 19, b = Math.floor(Y / 100), c = Y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Y, month - 1, day);
}

export function getBriefingDayKey(now = new Date()) {
  const shifted = new Date(now.getTime() - 4 * 3600 * 1000); // Rolls over at 04:00 AM local time
  return shifted.toISOString().slice(0, 10);
}

export function getLiturgicalContext(now = new Date()) {
  const Y = now.getFullYear(), m = now.getMonth() + 1, d = now.getDate();
  const mmdd = String(m).padStart(2, "0") + "-" + String(d).padStart(2, "0");
  const easter = getEasterDate(Y);
  const diffDays = Math.round((new Date(Y, m - 1, d) - easter) / 86400000);
  let season = "Ordinary Time (Season after Pentecost)", observance = "Lord's Day & Confessional Heritage";
  if ((m === 12 && d >= 25) || (m === 1 && d <= 5)) { season = "Christmastide (Twelve Days of Christmas)"; observance = m === 1 && d === 1 ? "New Year's Day / Naming of Jesus" : "Incarnation of the Eternal Word"; }
  else if (m === 1 && d === 6) { season = "Epiphany"; observance = "Epiphany of Our Lord (Manifestation to the Gentiles)"; }
  else if (diffDays >= -46 && diffDays <= -1) { season = "Lent"; observance = diffDays === -46 ? "Ash Wednesday" : diffDays >= -7 ? "Holy Week" : "Lenten Call to Repentance & Cross-Bearing"; }
  else if (diffDays >= 0 && diffDays <= 49) { season = diffDays === 49 ? "Pentecost Sunday" : "Eastertide (Resurrection Season)"; observance = diffDays === 0 ? "Resurrection Sunday" : diffDays === 39 ? "Ascension of Christ" : "Triumph of the Risen Christ"; }
  else if (diffDays === 56) { season = "Trinity Sunday"; observance = "Mystery of the Triune God"; }
  else if (m === 10 && d >= 25 && d <= 31) { season = "Reformation Season"; observance = d === 31 ? "Reformation Day (Sola Scriptura, Sola Fide)" : "Reformation Sunday"; }
  else if (m === 11 && d >= 27 || m === 12 && d <= 24) { season = "Advent"; observance = "Preparation for Christ's First & Second Coming"; }

  const doy = Math.floor((new Date(Y, m - 1, d) - new Date(Y, 0, 0)) / 86400000);
  const exact = PLAN_2027_SAMPLES[mmdd];
  const otPick = OT_SEQ[(doy * 2) % OT_SEQ.length];
  const ntPick = NT_PS_SEQ[doy % NT_PS_SEQ.length];
  const reading = exact || { ot: otPick[2] + " " + ((doy % otPick[1]) + 1), nt: ntPick[2] + " " + ((doy % ntPick[1]) + 1), theme: "Canonical Unity of Law, Gospel & Psalms" };
  return { dayKey: getBriefingDayKey(now), season, observance, reading, otBookId: otPick[0], ntBookId: ntPick[0] };
}
