/* Citation names in the reader's language (PEARLS_CITE_NAME).
   A citation link carries Sefaria's own name for the passage ("Deuteronomy 6:4", "Mishneh Torah, Repentance 3:4"),
   which is the address it opens. A reader in another language sees the same place under its Hebrew name, as the
   translations write it: Devarim 6:4, Mishné Torá, Hilkhot Teshuva 3:4. Used for the link's tooltip, the citation
   sheet's heading and the headings inside it. The address itself never changes.
   Test: test_language.py (no name a reader can meet keeps an English word). */
(() => {
const IX = { es: 0, pt: 1, fr: 2, he: 3 };
/* the books of the Bible: Sefaria's English name -> [es, pt, fr, he] */
const BIBLE = {
  "Genesis": ["Bereshit", "Bereshit", "Bereshit", "בראשית"], "Exodus": ["Shemot", "Shemot", "Shemot", "שמות"],
  "Leviticus": ["Vaikrá", "Vayikra", "Vayikra", "ויקרא"], "Numbers": ["Bamidbar", "Bamidbar", "Bamidbar", "במדבר"],
  "Deuteronomy": ["Devarim", "Devarim", "Devarim", "דברים"], "Joshua": ["Yehoshúa", "Yehoshua", "Yehoshoua", "יהושע"],
  "Judges": ["Shoftim", "Shoftim", "Shoftim", "שופטים"], "I Samuel": ["I Shmuel", "I Shmuel", "I Shmuel", "שמואל א"],
  "II Samuel": ["II Shmuel", "II Shmuel", "II Shmuel", "שמואל ב"], "I Kings": ["I Melajim", "I Melachim", "I Melakhim", "מלכים א"],
  "II Kings": ["II Melajim", "II Melachim", "II Melakhim", "מלכים ב"], "Isaiah": ["Yeshayahu", "Yeshayahu", "Yeshayahu", "ישעיהו"],
  "Jeremiah": ["Yirmiyahu", "Yirmiyahu", "Yirmiyahu", "ירמיהו"], "Ezekiel": ["Yejezkel", "Yechezkel", "Ye‘hezkel", "יחזקאל"],
  "Hosea": ["Hoshea", "Hoshea", "Hoshea", "הושע"], "Joel": ["Yoel", "Yoel", "Yoel", "יואל"], "Amos": ["Amós", "Amos", "Amos", "עמוס"],
  "Obadiah": ["Ovadia", "Ovadia", "Ovadia", "עובדיה"], "Jonah": ["Yoná", "Yoná", "Yona", "יונה"], "Micah": ["Mijá", "Micha", "Mikha", "מיכה"],
  "Nahum": ["Najum", "Nachum", "Na‘houm", "נחום"], "Habakkuk": ["Javakuk", "Chavakuk", "‘Havakouk", "חבקוק"],
  "Zephaniah": ["Tzefania", "Tsefania", "Tsefania", "צפניה"], "Haggai": ["Jagai", "Chagai", "‘Hagaï", "חגי"],
  "Zechariah": ["Zejaria", "Zecharia", "Zekharia", "זכריה"], "Malachi": ["Malají", "Malachi", "Malakhi", "מלאכי"],
  "Psalms": ["Tehilim", "Tehilim", "Tehilim", "תהילים"], "Proverbs": ["Mishlei", "Mishlei", "Mishlei", "משלי"],
  "Job": ["Iyov", "Iyov", "Iyov", "איוב"], "Song of Songs": ["Shir HaShirim", "Shir HaShirim", "Shir HaShirim", "שיר השירים"],
  "Ruth": ["Rut", "Rut", "Ruth", "רות"], "Lamentations": ["Eijá", "Eichá", "Eikha", "איכה"],
  "Ecclesiastes": ["Kohélet", "Kohelet", "Kohelet", "קהלת"], "Esther": ["Ester", "Ester", "Esther", "אסתר"],
  "Daniel": ["Daniel", "Daniel", "Daniel", "דניאל"], "Ezra": ["Ezrá", "Ezra", "Ezra", "עזרא"],
  "Nehemiah": ["Nejemia", "Nechemia", "Ne‘hemia", "נחמיה"],
  "I Chronicles": ["I Divrei HaYamim", "I Divrei HaYamim", "I Divrei HaYamim", "דברי הימים א"],
  "II Chronicles": ["II Divrei HaYamim", "II Divrei HaYamim", "II Divrei HaYamim", "דברי הימים ב"] };
/* the Mishneh Torah's sections: Sefaria's English name -> [Hebrew name in Latin letters, Hebrew] */
const MT = {
  "Foundations of the Torah": ["Yesodei HaTorah", "יסודי התורה"], "Human Dispositions": ["Deot", "דעות"], "Torah Study": ["Talmud Torah", "תלמוד תורה"],
  "Foreign Worship and Customs of the Nations": ["Avoda Zara", "עבודה זרה"], "Repentance": ["Teshuva", "תשובה"], "Reading the Shema": ["Keriat Shema", "קריאת שמע"],
  "Prayer and the Priestly Blessing": ["Tefila", "תפילה"], "Tefillin, Mezuzah and the Torah Scroll": ["Tefilin, Mezuza, Sefer Torah", "תפילין ומזוזה וספר תורה"],
  "Fringes": ["Tzitzit", "ציצית"], "Blessings": ["Berakhot", "ברכות"], "Circumcision": ["Mila", "מילה"], "The Order of Prayer": ["Seder HaTefila", "סדר התפילה"],
  "Sabbath": ["Shabbat", "שבת"], "Eruvin": ["Eruvin", "עירובין"], "Rest on the Tenth of Tishrei": ["Shevitat Asor", "שביתת עשור"],
  "Rest on a Holiday": ["Yom Tov", "יום טוב"], "Leavened and Unleavened Bread": ["Ḥametz u-Matza", "חמץ ומצה"], "Shofar, Sukkah and Lulav": ["Shofar, Sukka, Lulav", "שופר וסוכה ולולב"],
  "Sheqel Dues": ["Shekalim", "שקלים"], "Sanctification of the New Month": ["Kiddush HaḤodesh", "קידוש החודש"], "Fasts": ["Taaniyot", "תעניות"],
  "Scroll of Esther and Hanukkah": ["Megila va-Ḥanuka", "מגילה וחנוכה"], "Marriage": ["Ishut", "אישות"], "Divorce": ["Gerushin", "גירושין"],
  "Levirate Marriage and Release": ["Yibum va-Ḥalitza", "ייבום וחליצה"], "Virgin Maiden": ["Naara Betula", "נערה בתולה"], "Woman Suspected of Infidelity": ["Sota", "סוטה"],
  "Forbidden Intercourse": ["Issurei Bia", "איסורי ביאה"], "Forbidden Foods": ["Maakhalot Assurot", "מאכלות אסורות"], "Ritual Slaughter": ["Sheḥita", "שחיטה"],
  "Oaths": ["Shevuot", "שבועות"], "Vows": ["Nedarim", "נדרים"], "Nazariteship": ["Nezirut", "נזירות"], "Appraisals and Devoted Property": ["Arakhin", "ערכין"],
  "Diverse Species": ["Kilayim", "כלאים"], "Gifts to the Poor": ["Matnot Aniyim", "מתנות עניים"], "Heave Offerings": ["Terumot", "תרומות"], "Tithes": ["Maaser", "מעשר"],
  "Second Tithes and Fourth Year's Fruit": ["Maaser Sheni ve-Neta Revai", "מעשר שני ונטע רבעי"],
  "First Fruits and other Gifts to Priests Outside the Sanctuary": ["Bikkurim", "ביכורים"], "Sabbatical Year and the Jubilee": ["Shemita ve-Yovel", "שמיטה ויובל"],
  "The Chosen Temple": ["Beit HaBeḥira", "בית הבחירה"], "Vessels of the Sanctuary and Those Who Serve Therein": ["Kelei HaMikdash", "כלי המקדש"],
  "Admission into the Sanctuary": ["Biat HaMikdash", "ביאת מקדש"], "Things Forbidden on the Altar": ["Issurei Mizbeaḥ", "איסורי מזבח"],
  "Sacrificial Procedure": ["Maase HaKorbanot", "מעשה הקרבנות"], "Daily Offerings and Additional Offerings": ["Temidin u-Musafin", "תמידין ומוספין"],
  "Sacrifices Rendered Unfit": ["Pesulei HaMukdashin", "פסולי המוקדשין"], "Service on the Day of Atonement": ["Avodat Yom HaKippurim", "עבודת יום הכיפורים"],
  "Trespass": ["Me’ila", "מעילה"], "Paschal Offering": ["Korban Pesaḥ", "קרבן פסח"], "Festival Offering": ["Ḥagiga", "חגיגה"], "Firstlings": ["Bekhorot", "בכורות"],
  "Offerings for Unintentional Transgressions": ["Shegagot", "שגגות"], "Offerings for Those with Incomplete Atonement": ["Meḥusrei Kappara", "מחוסרי כפרה"],
  "Substitution": ["Temura", "תמורה"], "Defilement by a Corpse": ["Tum’at Met", "טומאת מת"], "Red Heifer": ["Para Aduma", "פרה אדומה"],
  "Defilement by Leprosy": ["Tum’at Tzaraat", "טומאת צרעת"], "Those Who Defile Bed or Seat": ["Metam’ei Mishkav u-Moshav", "מטמאי משכב ומושב"],
  "Other Sources of Defilement": ["She’ar Avot HaTumot", "שאר אבות הטומאות"], "Defilement of Foods": ["Tum’at Okhalin", "טומאת אוכלין"], "Vessels": ["Kelim", "כלים"],
  "Immersion Pools": ["Mikvaot", "מקוואות"], "Damages to Property": ["Nizkei Mamon", "נזקי ממון"], "Theft": ["Geneva", "גניבה"],
  "Robbery and Lost Property": ["Gezela va-Aveda", "גזילה ואבידה"], "One Who Injures a Person or Property": ["Ḥovel u-Mazik", "חובל ומזיק"],
  "Murderer and the Preservation of Life": ["Rotzeaḥ", "רוצח ושמירת הנפש"], "Sales": ["Mekhira", "מכירה"], "Ownerless Property and Gifts": ["Zekhiya u-Matana", "זכייה ומתנה"],
  "Neighbors": ["Shekhenim", "שכנים"], "Agents and Partners": ["Sheluḥin ve-Shutafin", "שלוחין ושותפין"], "Slaves": ["Avadim", "עבדים"], "Hiring": ["Sekhirut", "שכירות"],
  "Borrowing and Deposit": ["She’ela u-Fikkadon", "שאלה ופיקדון"], "Creditor and Debtor": ["Malve ve-Love", "מלווה ולווה"], "Plaintiff and Defendant": ["To’en ve-Nit’an", "טוען ונטען"],
  "Inheritances": ["Naḥalot", "נחלות"], "The Sanhedrin and the Penalties within Their Jurisdiction": ["Sanhedrin", "סנהדרין"], "Testimony": ["Edut", "עדות"],
  "Rebels": ["Mamrim", "ממרים"], "Mourning": ["Evel", "אבל"], "Kings and Wars": ["Melakhim", "מלכים"] };
/* works Sefaria names in English, and the words between a work and its place */
const WORK = {
  "Mishneh Torah": ["Mishné Torá", "Mishné Torá", "Michné Torah", "משנה תורה"], "Jerusalem Talmud": ["Talmud Yerushalmi", "Talmud Yerushalmi", "Talmud Yerouchalmi", "תלמוד ירושלמי"],
  "Guide for the Perplexed": ["Moré Nevujim", "Moré Nevuchim", "Moré Névoukhim", "מורה נבוכים"], "Targum Jonathan": ["Targum Yonatán", "Targum Yonatan", "Targoum Yonathan", "תרגום יונתן"],
  "Tractate Soferim": ["Masejet Sofrim", "Massechet Sofrim", "Massékhet Sofrim", "מסכת סופרים"] };
const WORD = {
  "Volume": ["vol.", "vol.", "vol.", "כרך"], "Part": ["parte", "parte", "partie", "חלק"], "Gate": ["portal", "portal", "portique", "שער"],
  "Letter": ["letra", "letra", "lettre", "אות"], "Responsa": ["Responsa", "Responsa", "Responsa", "שו״ת"] };
const PLACE = [   // [English, es, pt, fr, he]: the few long names inside other works
  ["Shabbat and Festivals", "Shabat y Yom Tov", "Shabat e Yom Tov", "Chabbat et Yom Tov", "שבת ויום טוב"], ["Laws of Shemitah", "Hilkhot Shemita", "Hilkhot Shemita", "Hilkhot Shemita", "הלכות שמיטה"],
  ["The Prohibition Against Lashon Hara, Principle", "Lashon Hara, Kelal", "Lashon Hará, Kelal", "Lachone hara, Kelal", "לשון הרע, כלל"],
  ["On the Purpose of Creation", "Tajlit HaBriá", "Tachlit HaBriá", "Takhlit Haberia", "תכלית הבריאה"], ["On Seasonal Commandments", "Mitzvot HaZmanim", "Mitsvot HaZmanim", "Mitsvot Hazmanim", "מצוות הזמניות"] ];
const ORD = { One: 1, Two: 2, Three: 3, Four: 4, Five: 5, Six: 6, Seven: 7, First: 1, Second: 2, Third: 3, Fourth: 4, Fifth: 5, Sixth: 6, Seventh: 7 };
const YEAR = [n => `Halakhot, año ${n}`, n => `Halakhot, ano ${n}`, n => `Halakhot, ${n === "1" ? "1re" : "2e"} année`, n => n === "1" ? "שנה ראשונה" : "שנה שנייה"];
/* Hebrew: what stands before a tractate or inside a code, which the lists of works don't carry on their own */
const HE = { "Mishnah": "משנה", "Tosefta": "תוספתא", "Tosafot": "תוספות", "Rashi": "רש״י", "Rashba": "רשב״א", "Ritva": "ריטב״א", "Ramban": "רמב״ן", "Rosh": "רא״ש", "Zohar": "זוהר",
  "Orach Chayim": "אורח חיים", "Orach Chaim": "אורח חיים", "Yoreh De'ah": "יורה דעה", "Yoreh Deah": "יורה דעה", "Even HaEzer": "אבן העזר", "Choshen Mishpat": "חושן משפט", "Tur": "טור",
  "Shulchan Arukh": "שולחן ערוך", "Ben Ish Hai": "בן איש חי" };
const HOUSE = ["casa", "casa", "maison", "בית"];
const bibleRx = new RegExp("(^|, | on )(" + Object.keys(BIBLE).sort((a, b) => b.length - a.length).join("|") + ")(?= \\d|$|,)", "g");
function name(ref, l) {
  const i = IX[l]; if (i == null || !ref) return ref || "";
  let s = String(ref), m;
  if ((m = /^Mishneh Torah, (.+?)( \d[\d:–-]*)?$/.exec(s))) {
    const k = MT[m[1]]; return WORK["Mishneh Torah"][i] + ", " + (k ? (l === "he" ? "הלכות " + k[1] : "Hilkhot " + k[0]) : m[1]) + (m[2] || ""); }
  if ((m = /^Peninei Halakhah?, (.+?)( \d[\d:–-]*)?$/.exec(s))) {   // our own books: the name the app shows for each
    const b = (window.PEARLS_PH_NAME && PEARLS_PH_NAME(m[1])) || m[1]; return (l === "he" ? "פניני הלכה, " : "Peninei Halakha, ") + b + (m[2] || ""); }
  s = s.replace(/Halachot (1|2)(?:st|nd) Year/, (_, n) => YEAR[i](n));
  s = s.replace(bibleRx, (_, a, b) => (a === " on " ? ", " : a) + BIBLE[b][i]);
  for (const w in WORK) if (s.startsWith(w)) s = WORK[w][i] + s.slice(w.length);
  for (const p of PLACE) s = s.replace(p[0], p[i + 1]);
  s = s.replace(/\bThe (\w+) House, The (\w+) Gate\b/, (_, a, b) => `${HOUSE[i]} ${ORD[a]}, ${WORD.Gate[i]} ${ORD[b]}`)
    .replace(/,? (?:part|Part) (One|Two|Three|Four)\b/, (_, a) => `, ${WORD.Part[i]} ${ORD[a]},`)
    .replace(/\bon (?=[A-Z])/, "\u0001").replace(/ \u0001/, ", ")
    .replace(/^(.*?)(,?) (Volume|[Pp]art|Gate|Letter)(?= [IVX\d]+\b)/, (_, a, c, w) => `${a}, ${WORD[w[0].toUpperCase() + w.slice(1)][i]}`)
    .replace(/^Responsa\b/, WORD.Responsa[i]);
  if (l === "he") {   // each part by its Hebrew name where the lists have it
    const H = x => HE[x] || (window.pearlsHeName && pearlsHeName(x)) || x, whole = H(s); if (whole !== s) return whole;
    const n = /^(.*?)( \d[\dab:–-]*)?$/.exec(s);
    s = n[1].split(", ").map(x => { const y = H(x); if (y !== x) return y;
      const k = /^(Mishnah|Tosefta|Zohar|תלמוד ירושלמי|Tosafot|Rashi) (.+)$/.exec(x); return k ? H(k[1]) + " " + H(k[2]) : x; }).join(", ");
    if (n[2]) s = /[ab]/.test(n[2]) && window.pearlsHeName && pearlsHeName("Shabbat" + n[2]) ? s + pearlsHeName("Shabbat" + n[2]).replace(/^\S+/, "") : s + n[2]; }
  return s;
}
/* a link's name for the reader: a Hebrew reader gets the citation's own words where a part has no Hebrew name here */
window.PEARLS_CITE_NAME = (ref, l, text) => { const s = name(ref, l);
  return l === "he" && /[A-Za-z]/.test(s) && /[\u05d0-\u05ea]/.test(text || "") && !/^\s*שם/.test(text) ? text.trim() : s; };
})();
