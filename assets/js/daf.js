/* Daf Yomi calculator – cycle 14 began 5 Jan 2020 (Berachos 2). Kinnim/Tamid/Midos follow the standard Vilna numbering. */
(function (g) {
  var SHAS = [
    ["Berachos","ברכות",64],["Shabbos","שבת",157],["Eruvin","עירובין",105],["Pesachim","פסחים",121],["Shekalim","שקלים",22],
    ["Yoma","יומא",88],["Sukkah","סוכה",56],["Beitzah","ביצה",40],["Rosh Hashanah","ראש השנה",35],["Taanis","תענית",31],
    ["Megillah","מגילה",32],["Moed Katan","מועד קטן",29],["Chagigah","חגיגה",27],["Yevamos","יבמות",122],["Kesubos","כתובות",112],
    ["Nedarim","נדרים",91],["Nazir","נזיר",66],["Sotah","סוטה",49],["Gittin","גיטין",90],["Kiddushin","קידושין",82],
    ["Bava Kamma","בבא קמא",119],["Bava Metzia","בבא מציעא",119],["Bava Basra","בבא בתרא",176],["Sanhedrin","סנהדרין",113],
    ["Makkos","מכות",24],["Shevuos","שבועות",49],["Avodah Zarah","עבודה זרה",76],["Horayos","הוריות",14],["Zevachim","זבחים",120],
    ["Menachos","מנחות",110],["Chullin","חולין",142],["Bechoros","בכורות",61],["Erchin","ערכין",34],["Temurah","תמורה",34],
    ["Kerisus","כריתות",28],["Meilah","מעילה",22],["Kinnim","קינים",4],["Tamid","תמיד",10],["Midos","מידות",4],["Niddah","נדה",73]
  ];
  var OFFSET = { 36: 21, 37: 24, 38: 32 }; // Kinnim, Tamid, Midos start mid-volume
  var TOTAL = SHAS.reduce(function (s, m) { return s + m[2] - 1; }, 0); // 2711
  var START = Date.UTC(2020, 0, 5);
  function heNum(n) {
    var ones = ["","א","ב","ג","ד","ה","ו","ז","ח","ט"], tens = ["","י","כ","ל","מ","נ","ס","ע","פ","צ"], hund = ["","ק","ר","ש","ת"];
    var s = hund[Math.floor(n / 100)] || ""; n %= 100;
    if (n === 15) s += "טו"; else if (n === 16) s += "טז"; else s += tens[Math.floor(n / 10)] + ones[n % 10];
    return s.length > 1 ? s.slice(0, -1) + "״" + s.slice(-1) : s + "׳";
  }
  function dafFor(y, m, d) { // calendar date (Israel)
    var days = Math.round((Date.UTC(y, m - 1, d) - START) / 864e5);
    var cycle = 14 + Math.floor(days / TOTAL), dno = ((days % TOTAL) + TOTAL) % TOTAL, acc = 0;
    for (var i = 0; i < SHAS.length; i++) {
      var len = SHAS[i][2] - 1;
      if (dno < acc + len) {
        var page = dno - acc + 2 + (OFFSET[i] || 0);
        return { en: SHAS[i][0], he: SHAS[i][1], daf: page, dafHe: heNum(page), index: dno, total: TOTAL, cycle: cycle,
                 siyumDaysLeft: TOTAL - dno - 1 };
      }
      acc += len;
    }
  }
  g.MDYDaf = { dafFor: dafFor, heNum: heNum, TOTAL: TOTAL };
  if (typeof module !== "undefined") module.exports = g.MDYDaf;
})(typeof window !== "undefined" ? window : globalThis);
