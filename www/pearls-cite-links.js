/* pearls-cite-links.js: turns the citations in a Peninei Halakha page into links to the texts they cite.
 *
 * Pearls ships Meldar's citation grammar (meldar-cite.js) UNMODIFIED, the same way it ships
 * meldar-record.js, and this file is the thin layer that puts the grammar's answers on the page.
 * Nothing here parses a citation by itself except one thing the grammar does not do: English
 * Tanakh book names ("Exodus 20:8"), and the Spanish, Portuguese and French names the AI translations
 * use ("Éxodo 20:8", "Deuteronômio 6:5", "Psaumes 23:1"). The grammar knows Bereshit/Shemot/... only.
 *
 * Three rules carried over from Meldar, because each one cost Meldar a bug:
 *  1. The scanner is chosen from the TEXT, never from the caller's guess. Running the English
 *     scanner over Hebrew invents confident citations (Meldar F4.17).
 *  2. The section of the Shulchan Arukh comes from the chapter (secFor), and when it is our
 *     reading rather than the author's the popup says so (Meldar F4.2). A citation with no
 *     section and no chapter context is NOT linked to Orach Chayim by default.
 *  3. A citation that cannot be resolved is still marked (dotted underline) and its popup says
 *     why, rather than being silently dropped. A ref is not verified until it has been fetched,
 *     so the popup fetches before it shows text, and a failed fetch says so.
 *
 * API (window.PEARLS_CITE):
 *   find(text, opts)       -> [{start, end, text, ref, resolved, why, work, sec, secBy, internal}]
 *   linkify(root, opts)    -> number of citations marked inside a DOM element
 *   fetchSource(ref)       -> Promise<{ref, he, en, heVersion, enVersion, heLicence, enLicence, url, error}>
 *   sefariaUrl(ref), meldarUrl(ref)
 *   selftest()             -> {pass, fail, failures}
 *
 * opts: { ref: 'Peninei Halakhah, Shabbat 21:3'  (the page being read; sets the section context)
 *         onOpen(hit, event)   (Pearls' own sheet; default opens the built-in popup)
 *         onInternal(ref)      (a link to another Pearls chapter; default opens Sefaria) }
 */
(function () {
  'use strict';
  var C = function () { return window.MELDAR_CITE; };

  var TANAKH_EN = ['Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy', 'Joshua', 'Judges',
    'I Samuel', 'II Samuel', 'I Kings', 'II Kings', 'Isaiah', 'Jeremiah', 'Ezekiel', 'Hosea', 'Joel',
    'Amos', 'Obadiah', 'Jonah', 'Micah', 'Nahum', 'Habakkuk', 'Zephaniah', 'Haggai', 'Zechariah',
    'Malachi', 'Psalms', 'Proverbs', 'Job', 'Song of Songs', 'Ruth', 'Lamentations', 'Ecclesiastes',
    'Esther', 'Daniel', 'Ezra', 'Nehemiah', 'I Chronicles', 'II Chronicles'];
  var TANAKH_ALIAS = {'Deut': 'Deuteronomy', 'Deut.': 'Deuteronomy', 'Gen.': 'Genesis', 'Ex.': 'Exodus',
    'Exod.': 'Exodus', 'Lev.': 'Leviticus', 'Num.': 'Numbers', 'Ps.': 'Psalms', 'Psalm': 'Psalms',
    'Prov.': 'Proverbs', 'Isa.': 'Isaiah', 'Jer.': 'Jeremiah', 'Ezek.': 'Ezekiel', 'Eccl.': 'Ecclesiastes',
    '1 Samuel': 'I Samuel', '2 Samuel': 'II Samuel', '1 Kings': 'I Kings', '2 Kings': 'II Kings',
    '1 Chronicles': 'I Chronicles', '2 Chronicles': 'II Chronicles',
    // the AI translations (www/xl) cite Tanakh books by their Spanish, Portuguese and French names
    'Génesis': 'Genesis', 'Éxodo': 'Exodus', 'Levítico': 'Leviticus', 'Números': 'Numbers', 'Deuteronomio': 'Deuteronomy',
    'Josué': 'Joshua', 'Jueces': 'Judges', 'I Reyes': 'I Kings', 'II Reyes': 'II Kings', '1 Reyes': 'I Kings',
    '2 Reyes': 'II Kings', 'Isaías': 'Isaiah', 'Jeremías': 'Jeremiah', 'Ezequiel': 'Ezekiel', 'Oseas': 'Hosea',
    'Amós': 'Amos', 'Abdías': 'Obadiah', 'Jonás': 'Jonah', 'Miqueas': 'Micah', 'Nahúm': 'Nahum',
    'Habacuc': 'Habakkuk', 'Sofonías': 'Zephaniah', 'Hageo': 'Haggai', 'Zacarías': 'Zechariah', 'Malaquías': 'Malachi',
    'Salmos': 'Psalms', 'Salmo': 'Psalms', 'Proverbios': 'Proverbs', 'Cantar de los Cantares': 'Song of Songs', 'Rut': 'Ruth',
    'Lamentaciones': 'Lamentations', 'Eclesiastés': 'Ecclesiastes', 'Ester': 'Esther', 'Esdras': 'Ezra', 'Nehemías': 'Nehemiah',
    'I Crónicas': 'I Chronicles', 'II Crónicas': 'II Chronicles', 'Gênesis': 'Genesis', 'Êxodo': 'Exodus', 'Deuteronômio': 'Deuteronomy',
    'Juízes': 'Judges', 'I Reis': 'I Kings', 'II Reis': 'II Kings', '1 Reis': 'I Kings', '2 Reis': 'II Kings',
    'Jeremias': 'Jeremiah', 'Oseias': 'Hosea', 'Obadias': 'Obadiah', 'Jonas': 'Jonah', 'Miqueias': 'Micah',
    'Naum': 'Nahum', 'Sofonias': 'Zephaniah', 'Ageu': 'Haggai', 'Zacarias': 'Zechariah', 'Malaquias': 'Malachi',
    'Provérbios': 'Proverbs', 'Jó': 'Job', 'Cântico dos Cânticos': 'Song of Songs', 'Cânticos': 'Song of Songs', 'Rute': 'Ruth',
    'Lamentações': 'Lamentations', 'Eclesiastes': 'Ecclesiastes', 'Neemias': 'Nehemiah', 'I Crônicas': 'I Chronicles', 'II Crônicas': 'II Chronicles',
    'Genèse': 'Genesis', 'Exode': 'Exodus', 'Lévitique': 'Leviticus', 'Nombres': 'Numbers', 'Deutéronome': 'Deuteronomy',
    'Juges': 'Judges', 'I Rois': 'I Kings', 'II Rois': 'II Kings', 'Isaïe': 'Isaiah', 'Jérémie': 'Jeremiah',
    'Ézéchiel': 'Ezekiel', 'Osée': 'Hosea', 'Michée': 'Micah', 'Sophonie': 'Zephaniah', 'Aggée': 'Haggai',
    'Zacharie': 'Zechariah', 'Malachie': 'Malachi', 'Psaumes': 'Psalms', 'Proverbes': 'Proverbs', 'Cantique des Cantiques': 'Song of Songs',
    'Ecclésiaste': 'Ecclesiastes', 'Néhémie': 'Nehemiah', 'I Chroniques': 'I Chronicles', 'II Chroniques': 'II Chronicles'};
  var TANAKH_RE = (function () {
    var names = TANAKH_EN.concat(Object.keys(TANAKH_ALIAS))
      .sort(function (a, b) { return b.length - a.length; })
      .map(function (s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); });
    return new RegExp('(?:^|[^A-Za-z])(' + names.join('|') + ')\\s+(\\d{1,3}):(\\d{1,3})(?:\\s*[-–]\\s*(\\d{1,3}))?', 'g');
  })();

  // Shulchan Arukh HaRav written out in full, in any of the book's spellings ("Shulḥan Arukh Ha-Rav 187:1-3").
  // The grammar reads only its abbreviation SAH and would take the full name as a bare Shulchan Arukh.
  // Sefaria holds it for Orach Chayim only (Meldar F2.8), so it is linked only when the chapter's section is OC.
  var SAH_RE = /Shul(?:ch|ḥ|h)an [ʿ’']?Ar[uo](?:kh|ch|ḥ) Ha-?Rav\s+(\d{1,3}):(\d{1,3})(?:\s*[-\u2013]\s*(\d{1,3}))?/g;

  // PH citing itself: "Peninei Halakha: Shabbat 21:8" / "Peninei Halakhah, Shabbat 21:8"
  var PH_SELF = /Peninei Hala(?:kh|ch|j)[aá]?h?(?:\s*[:,]|\s+on)?\s*[“"]?([A-Z][A-Za-zÀ-ÿḥĥ’'\- ]{2,30}?)[”"]?,?\s+(\d{1,2}):(\d{1,3})(?:(?:[-–]\d{1,3})?,?\s+(?:n\.|notes?|nota)\s*(\d{1,3})\b)?/g;

  // What the reader sees says "Peninei Halakha"; the ref itself keeps Sefaria's "Peninei Halakhah" for lookups.
  function shown(s) { return String(s || '').replace(/\bPeninei\s+Hala(?:kh|ch|k)(?:a|ah)\b/gi, 'Peninei Halakha'); }

  var HEB = /[֐-׿]/g;
  function isHebrew(t) {
    var m = String(t).match(HEB), letters = String(t).replace(/[\s\d\W_]/g, '').length || 1;
    return !!m && m.length / letters > 0.2;
  }

  // Pearls' book titles that Meldar's section table keys under another name
  var VOL_ALIAS = {'Giyur': 'Conversion'};

  // "Peninei Halakhah, Shabbat 21:3" -> {vol:'Shabbat', n:21}
  function pageOf(ref) {
    var m = /Peninei Halakhah?,\s*(.+?)\s+(\d{1,2})(?::\d+)?\s*$/.exec(ref || '');
    return m ? {vol: m[1], n: +m[2]} : null;
  }

  /* Books Meldar's section table does not know (Emunah Umitzvoteha, Ḥafetzei Kodesh): the section of the Shulchan
   * Arukh a chapter's bare "SA 157:1" is in, read from what the chapter is about and the simanim it cites, with the
   * simanim that belong to that subject. A siman outside them (a passing "SA 11:8" on tzitzit in a chapter on
   * idolatry) is in another section, so it stays unlinked rather than pointing at the wrong law. Keyed by Pearls'
   * chapter id, which the app passes as opts.id. Checked 17 Dec 2026 against each chapter's own citations. */
  var AZ = ['YD', [139, 158]], KISHUF = ['YD', [178, 179]];
  var PEARLS_SEC = {
    '20-04': AZ, '20-10': AZ, '20-11': AZ, '20-12': AZ, '20-13': AZ, '20-14': AZ, '20-15': AZ,
    '20-19': KISHUF, '20-20': KISHUF, '20-24': KISHUF, '20-25': KISHUF, '20-26': KISHUF, '20-28': KISHUF, '20-29': KISHUF,
    '21-01': ['OC', [8, 24]], '21-02': ['OC', [8, 24]], '21-03': ['OC', [25, 45]], '21-04': ['OC', [25, 45]],
    '21-06': ['YD', [285, 291]], '21-07': ['YD', [285, 291]], '21-08': ['YD', [270, 284]], '21-09': ['YD', [270, 284]],
    '21-11': ['YD', [276, 284]], '21-12': ['OC', [150, 154]], '21-13': ['OC', [150, 154]], '21-14': ['OC', [150, 154]],
    '21-15': ['OC', [134, 149], [282, 285]],
    '22-01': ['YD', [240, 252]], '22-02': ['YD', [240, 252]], '22-03': ['YD', [240, 252]], '22-06': ['YD', [240, 252]], '22-07': ['YD', [240, 252]]
  };
  function ctxFor(opts) {
    var p = pageOf(opts && opts.ref), cite = C(), own = opts && PEARLS_SEC[opts.id];
    var s = p && cite && cite.secFor ? cite.secFor(VOL_ALIAS[p.vol] || p.vol, p.n) : {sec: null, by: ''};
    if (!s.by && own) return {sec: own[0], secBy: 'chapter', own: own};
    return {sec: s.sec, secBy: s.by || ''};   // by '' = fallback: resolve() refuses to guess OC
  }
  // a link that took its section from PEARLS_SEC must name a siman that belongs to the chapter's subject
  var SEC_SIMAN = /, (?:Orach Ch[a]?y?im|Yoreh De'?ah|Even HaEzer|Choshen Mishpat),? (\d+)/;
  function ownSec(hits, opts) {
    var c = opts && PEARLS_SEC[opts.id] && ctxFor(opts);
    if (!c || !c.own) return hits;
    return hits.map(function (h) {
      var m = h.ref && h.secBy === 'chapter' && SEC_SIMAN.exec(h.ref), n = m && +m[1];
      if (!m || c.own.slice(1).some(function (r) { return n >= r[0] && n <= r[1]; })) return h;
      h.ref = ''; h.resolved = false; h.sec = ''; h.secBy = '';
      h.why = 'This citation does not say which part of the Shulchan Arukh it means, and siman ' + n + ' is not on this chapter’s subject, so it is not linked.';
      return h;
    });
  }

  // The grammar gives each citation's start and literal but not its end. The end is where the
  // location stops: for English, the last digit/amud of the location; for Hebrew, the next
  // clause break. Bounded by the next citation so two links never overlap.
  function endOf(text, c, limit, he) {
    var from = c.at + String(c.lit || '').length;
    var seg = text.slice(from, limit);
    if (!c.loc && c.form !== 'adloc') return from;
    if (!he && c.loc) {
      var nums = String(c.loc).match(/\d+[ab]?/g) || [];
      var last = nums[nums.length - 1], pos = 0, idx = -1;
      // walk the location's numbers in order so "345:5" does not stop at an earlier "5"
      for (var i = 0; i < nums.length; i++) {
        var re = new RegExp('(^|[^0-9])' + nums[i] + '(?![0-9])');
        var m = re.exec(seg.slice(pos));
        if (!m) { idx = -1; break; }
        idx = pos + m.index + m[1].length; pos = idx + nums[i].length;
      }
      if (idx >= 0 && last) return from + pos;
      return from;
    }
    var stop = seg.search(/[.;:)(\]\n]|\s[-–]\s/);
    var cut = stop < 0 ? seg : seg.slice(0, stop);
    if (cut.length > 24) cut = cut.slice(0, 24).replace(/\s+\S*$/, '');
    return from + cut.replace(/[\s,]+$/, '').length;
  }


  /* ── works the grammar does not hold: Midrash, Yerushalmi, Tosefta, Avot, Yalkut, Zohar ─────────────
   * Read BEFORE the grammar and masked, because the grammar reads their tails as something else, and
   * each misreading fetches clean: "Yerushalmi Pesachim 10:3" became Mishnah Pesachim 10:3,
   * "Zohar Bamidbar 120:2" became Numbers 120:2, "Yalkut Shimoni, Tehilim 795" became Psalms 795,
   * "Tosefta Yoma 4:1" (Hebrew) became Yoma 4a. A real passage under the wrong name is the one failure
   * these links must not have, so a work we cannot address (the Zohar by volume and page, the Mekhilta
   * by parasha) is MARKED and NAMED, never sent to the nearest thing that resolves.
   * Every ref shape below was fetched from Sefaria before it was written down (5 Nov 2026):
   * Devarim Rabbah 8:1 · Eikhah Rabbah 1:1 · Ruth Rabbah 6:4 · Shir HaShirim Rabbah 1:1 ·
   * Jerusalem Talmud Pesachim 10:3 · Tosefta Yoma 4:1 · Pirkei DeRabbi Eliezer 45 · Pesikta Rabbati 25 ·
   * Midrash Tehillim 81 · Tanna DeBei Eliyahu Rabbah 1 · Sifrei Devarim 53 · Sifrei Bamidbar 92 ·
   * Midrash Tanchuma, Kedoshim 1 (its sections are the parasha names below) · Yalkut Shimoni on Nach 795. */
  var TRACTATES = [ // [Sefaria name, Hebrew, other English spellings]
    ['Berakhot', 'ברכות'], ['Peah', 'פאה'], ['Demai', 'דמאי'], ['Kilayim', 'כלאים', 'Kilaim'],
    ['Sheviit', 'שביעית', 'Shviit'], ['Terumot', 'תרומות'], ['Maasrot', 'מעשרות', 'Maaserot'],
    ['Maaser Sheni', 'מעשר שני'], ['Challah', 'חלה'], ['Orlah', 'ערלה'], ['Bikkurim', 'ביכורים'],
    ['Shabbat', 'שבת'], ['Eruvin', 'עירובין', 'Eiruvin'], ['Pesachim', 'פסחים'], ['Shekalim', 'שקלים'],
    ['Yoma', 'יומא'], ['Sukkah', 'סוכה'], ['Beitzah', 'ביצה', 'Betzah'], ['Rosh Hashanah', 'ראש השנה'],
    ['Taanit', 'תענית'], ['Megillah', 'מגילה'], ['Moed Katan', 'מועד קטן'], ['Chagigah', 'חגיגה'],
    ['Yevamot', 'יבמות', 'Yebamot'], ['Ketubot', 'כתובות', 'Ketuvot'], ['Nedarim', 'נדרים'], ['Nazir', 'נזיר'],
    ['Sotah', 'סוטה'], ['Gittin', 'גיטין'], ['Kiddushin', 'קידושין'], ['Bava Kamma', 'בבא קמא', 'Baba Kamma'],
    ['Bava Metzia', 'בבא מציעא', 'Baba Metzia'], ['Bava Batra', 'בבא בתרא', 'Baba Batra'],
    ['Sanhedrin', 'סנהדרין'], ['Makkot', 'מכות'], ['Shevuot', 'שבועות'], ['Eduyot', 'עדיות'],
    ['Avodah Zarah', 'עבודה זרה'], ['Horayot', 'הוריות'], ['Zevachim', 'זבחים'], ['Menachot', 'מנחות'],
    ['Chullin', 'חולין'], ['Bekhorot', 'בכורות'], ['Arakhin', 'ערכין'], ['Temurah', 'תמורה'],
    ['Keritot', 'כריתות'], ['Meilah', 'מעילה'], ['Tamid', 'תמיד'], ['Middot', 'מידות'], ['Kinnim', 'קינים'],
    ['Kelim', 'כלים'], ['Oholot', 'אהלות'], ['Negaim', 'נגעים'], ['Parah', 'פרה'], ['Tahorot', 'טהרות'],
    ['Mikvaot', 'מקואות'], ['Niddah', 'נידה'], ['Makhshirin', 'מכשירין'], ['Zavim', 'זבים'],
    ['Tevul Yom', 'טבול יום'], ['Yadayim', 'ידים'], ['Oktzin', 'עוקצין']];
  var TRACT_HE_ABBR = {'בק': 'Bava Kamma', 'במ': 'Bava Metzia', 'בב': 'Bava Batra', 'עז': 'Avodah Zarah',
    'רה': 'Rosh Hashanah', 'מק': 'Moed Katan', 'מוק': 'Moed Katan', 'מעש': 'Maaser Sheni'};

  // the parashot as Sefaria names them (Midrash Tanchuma's sections), with their book of the Torah
  var PARASHOT = [
    ['Bereshit', 'בראשית', 1], ['Noach', 'נח', 1], ['Lech Lecha', 'לך לך', 1], ['Vayera', 'וירא', 1],
    ['Chayei Sara', 'חיי שרה', 1], ['Toldot', 'תולדות', 1], ['Vayetzei', 'ויצא', 1], ['Vayishlach', 'וישלח', 1],
    ['Vayeshev', 'וישב', 1], ['Miketz', 'מקץ', 1], ['Vayigash', 'ויגש', 1], ['Vayechi', 'ויחי', 1],
    ['Shemot', 'שמות', 2], ['Vaera', 'וארא', 2], ['Bo', 'בא', 2], ['Beshalach', 'בשלח', 2], ['Yitro', 'יתרו', 2],
    ['Mishpatim', 'משפטים', 2], ['Terumah', 'תרומה', 2], ['Tetzaveh', 'תצוה', 2], ['Ki Tisa', 'כי תשא', 2],
    ['Vayakhel', 'ויקהל', 2], ['Pekudei', 'פקודי', 2], ['Vayikra', 'ויקרא', 3], ['Tzav', 'צו', 3],
    ['Shmini', 'שמיני', 3], ['Tazria', 'תזריע', 3], ['Metzora', 'מצורע', 3], ['Achrei Mot', 'אחרי מות', 3],
    ['Kedoshim', 'קדושים', 3], ['Emor', 'אמור', 3], ['Behar', 'בהר', 3], ['Bechukotai', 'בחוקותי', 3],
    ['Bamidbar', 'במדבר', 4], ['Nasso', 'נשא', 4], ["Beha'alotcha", 'בהעלותך', 4], ["Sh'lach", 'שלח', 4],
    ['Korach', 'קרח', 4], ['Chukat', 'חוקת', 4], ['Balak', 'בלק', 4], ['Pinchas', 'פינחס', 4], ['Matot', 'מטות', 4],
    ['Masei', 'מסעי', 4], ['Devarim', 'דברים', 5], ['Vaetchanan', 'ואתחנן', 5], ['Eikev', 'עקב', 5],
    ["Re'eh", 'ראה', 5], ['Shoftim', 'שופטים', 5], ['Ki Teitzei', 'כי תצא', 5], ['Ki Tavo', 'כי תבוא', 5],
    ['Nitzavim', 'נצבים', 5], ['Vayeilech', 'וילך', 5], ["Ha'Azinu", 'האזינו', 5], ["V'Zot HaBerachah", 'וזאת הברכה', 5]];
  var EN_ALIAS = {'Bereishit': 'Bereshit', 'Bereishis': 'Bereshit', 'Genesis': 'Bereshit', 'Exodus': 'Shemot',
    'Leviticus': 'Vayikra', 'Numbers': 'Bamidbar', 'Deuteronomy': 'Devarim', 'Acharei Mot': 'Achrei Mot',
    'Shelach': "Sh'lach", 'Shlach': "Sh'lach", 'Shemini': 'Shmini', 'Ekev': 'Eikev', 'Naso': 'Nasso',
    'Behaalotekha': "Beha'alotcha", 'Behaalotecha': "Beha'alotcha", 'Ki Tetze': 'Ki Teitzei', 'Ki Tetzei': 'Ki Teitzei',
    'Ki Tissa': 'Ki Tisa', 'Bechukosai': 'Bechukotai', 'Toledot': 'Toldot', 'Vayeitzei': 'Vayetzei'};
  var TORAH_BOOK = ['Bereshit', 'Shemot', 'Vayikra', 'Bamidbar', 'Devarim'];
  // Nach books, for Yalkut Shimoni. "Shoftim" is ALSO a parasha, so it is ambiguous and is not linked.
  var NACH = ['Yehoshua', 'Joshua', 'Shmuel', 'Shemuel', 'Samuel', 'Melakhim', 'Melachim', 'Kings', 'Yeshayahu',
    'Isaiah', 'Yirmiyahu', 'Jeremiah', 'Yechezkel', 'Ezekiel', 'Hoshea', 'Hosea', 'Yoel', 'Joel', 'Amos', 'Ovadia',
    'Obadiah', 'Yonah', 'Jonah', 'Micha', 'Micah', 'Nachum', 'Nahum', 'Chavakuk', 'Habakkuk', 'Tzefaniah', 'Zephaniah',
    'Chaggai', 'Haggai', 'Zechariah', 'Malachi', 'Tehillim', 'Psalms', 'Mishlei', 'Proverbs', 'Iyov', 'Job',
    'Shir HaShirim', 'Song of Songs', 'Rut', 'Ruth', 'Eikhah', 'Lamentations', 'Kohelet', 'Ecclesiastes', 'Esther',
    'Daniel', 'Ezra', 'Nechemiah', 'Nehemiah', 'Divrei HaYamim', 'Chronicles'];
  var NACH_HE = ['יהושע', 'שמואל', 'מלכים', 'ישעיה', 'ירמיה', 'יחזקאל', 'הושע', 'יואל', 'עמוס', 'עובדיה', 'יונה',
    'מיכה', 'נחום', 'חבקוק', 'צפניה', 'חגי', 'זכריה', 'מלאכי', 'תהלים', 'משלי', 'איוב', 'שיר השירים', 'רות',
    'איכה', 'קהלת', 'אסתר', 'דניאל', 'עזרא', 'נחמיה', 'דברי הימים'];

  // Spelling-insensitive keys. English: ḥ is ch, kh is ch, doubled letters are one, a final h goes, and
  // vowels go after the first letter (y stays: Vaera and Vayera are two parashot). Hebrew: matres lectionis
  // (ו, י) and quote marks go, so חוקת/חקת and ביכורים/בכורים meet.
  function foldEn(s) {
    s = String(s).replace(/[ḥĥḤĤ]/g, 'ch').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/kh/g, 'ch').replace(/h\b/g, '').replace(/[^a-z]/g, '').replace(/(.)\1+/g, '$1');   // kh first: Lekh Lekha = Lech Lecha
    return s.charAt(0) + s.slice(1).replace(/[aeiou]/g, '');
  }
  function foldHe(s) { return String(s).replace(/[^א-ת]/g, '').replace(/^ו(?=.)/, '').replace(/(?!^)[וי]/g, ''); }
  function index(rows, keyFn) { var m = {}; rows.forEach(function (r) { m[keyFn(r)] = r; }); return m; }
  var TR_EN = {}, TR_HE = {}, PAR_EN = {}, PAR_HE = {};
  // tractates keep their vowels: without them Sheviit and Shevuot are one key
  function foldTr(s) { return String(s).replace(/[ḥĥḤĤ]/g, 'ch').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/h\b/g, '').replace(/[^a-z]/g, '').replace(/kh/g, 'ch').replace(/(.)\1+/g, '$1'); }
  TRACTATES.forEach(function (r) { TR_EN[foldTr(r[0])] = r[0]; if (r[2]) TR_EN[foldTr(r[2])] = r[0]; TR_HE[foldHe(r[1])] = r[0]; });
  Object.keys(TRACT_HE_ABBR).forEach(function (k) { TR_HE[k] = TRACT_HE_ABBR[k]; });
  PARASHOT.forEach(function (r) { PAR_EN[foldEn(r[0])] = r; PAR_HE[foldHe(r[1])] = r; });
  Object.keys(EN_ALIAS).forEach(function (k) { PAR_EN[foldEn(k)] = PAR_EN[foldEn(EN_ALIAS[k])]; });
  var NACH_KEYS = index(NACH, foldEn), NACH_HE_KEYS = index(NACH_HE, foldHe);
  function tractEn(s) { return TR_EN[foldTr(s)] || ''; }
  var TR_HE_EXACT = {}; TRACTATES.forEach(function (r) { TR_HE_EXACT[r[1].replace(/\s+/g, '')] = r[0]; });
  // exact spelling first: folding matres makes שביעית and שבועות one key, and they are two tractates
  function tractHe(s) { var k = String(s).replace(/[\s"״]/g, ''); return TR_HE_EXACT[k] || TRACT_HE_ABBR[k] || TR_HE[foldHe(s)] || ''; }
  function parEn(s) { return PAR_EN[foldEn(s)] || null; }
  function parHe(s) { return PAR_HE[foldHe(s)] || null; }
  function num(s) { var c = C(); var n = c && c.gematria ? c.gematria(String(s).replace(/["״׳']/g, '')) : 0; return n > 0 ? n : 0; }

  var RABBAH = {'bereshit': 'Bereshit', 'bereishit': 'Bereshit', 'bereishis': 'Bereshit', 'reishit': 'Bereshit',
    'genesis': 'Bereshit', 'shemot': 'Shemot', 'exodus': 'Shemot', 'vayikra': 'Vayikra', 'leviticus': 'Vayikra',
    'bamidbar': 'Bamidbar', 'numbers': 'Bamidbar', 'devarim': 'Devarim', 'deuteronomy': 'Devarim',
    'kohelet': 'Kohelet', 'koheles': 'Kohelet', 'ecclesiastes': 'Kohelet', 'rut': 'Ruth', 'ruth': 'Ruth',
    'eicha': 'Eikhah', 'eichah': 'Eikhah', 'eikha': 'Eikhah', 'eikhah': 'Eikhah', 'lamentations': 'Eikhah',
    'esther': 'Esther', 'shirhashirim': 'Shir HaShirim', 'hashirim': 'Shir HaShirim', 'songofsongs': 'Shir HaShirim'};
  var RABBAH_HE = {'בראשית': 'Bereshit', 'בר': 'Bereshit', 'שמות': 'Shemot', 'שמור': 'Shemot', 'ויקרא': 'Vayikra',
    'ויקר': 'Vayikra', 'במדבר': 'Bamidbar', 'במר': 'Bamidbar', 'דברים': 'Devarim', 'דבר': 'Devarim',
    'קהלת': 'Kohelet', 'קהר': 'Kohelet', 'רות': 'Ruth', 'רור': 'Ruth', 'איכה': 'Eikhah', 'איכר': 'Eikhah',
    'אסתר': 'Esther', 'אסתר2': 'Esther', 'שיר השירים': 'Shir HaShirim', 'שהשר': 'Shir HaShirim'};

  // a name may open with Ḥ or an apostrophe ("Ḥalla", "’Haguiga"), and carry accents ("Chevi’it", "Bikourim")
  var CAP = "[A-ZÀ-ÝḤĤ’'‘][A-Za-zÀ-ÿḥĥḤĤ’'‘\\-]+", NAME1 = '(' + CAP + '(?:\\s+' + CAP + ')?)';
  var SEC = '(?:§\\s*|chapter\\s+|piska\\s+|siman\\s+)?';
  var HN = '([א-ת]{1,3}(?:["״][א-ת])?|[א-ת][׳\'])(?![א-ת])';   // a Hebrew numeral, checked by gematria()
  function named(why) { return {resolved: false, why: why}; }
  function linked(ref, work) { return {resolved: true, ref: ref, work: work}; }
  var ZOHAR_OTHER = 'Sefaria has this work, but we could not match this number to the way Sefaria numbers it, so it is not linked.';
  var ZOHAR_WHY = 'This reference to the Zohar does not give both the volume and the page, so it is not linked.';
  /* The Zohar by volume and page ("Zohar II 63b", "vol. 3, 189b", "part 2, 87:1", "parte 3, 103b-104a",
   * "(Vayakhel 206a)", Hebrew "זוהר ח"ב סג, ב"). Sefaria has the whole Zohar and its own map of every page onto its
   * parasha numbering (www/zohar-daf.js), so a page opens the passage printed on it. A page with no amud opens both
   * sides; a page range in one parasha opens the whole range. With no volume, the parasha decides the volume. */
  function zPage(vol) { var z = typeof window !== 'undefined' && window.PEARLS_ZOHAR; return z && z.page && z.page[vol]; }
  function zSplit(v) {
    var m = /^(.*) (\d+):(\d+)(?:-(?:(\d+):)?(\d+))?$/.exec(v || '');
    return m ? {par: m[1], a: m[2] + ':' + m[3], b: (m[4] || m[2]) + ':' + (m[5] || m[3])} : null;
  }
  function zSkel(s) { return foldEn(String(s).replace(/q/g, "k").replace(/^(?:Parsh?at|Parash[ae]t?)\s+/i, '')).replace(/[cy]/g, '').slice(0, 5); }
  function zVolOf(par, key) {
    var k = zSkel(par);
    if (k.length < 2) return 0;
    for (var v = 1; v <= 3; v++) {
      var P = zPage(v), x = P && zSplit(P[key]);
      if (x && zSkel(x.par) === k) return v;
    }
    return 0;
  }
  // vol 1-3, page, amud ('a', 'b' or ''), end page and amud of a range; returns a hit or null
  function zLink(vol, pg, am, pg2, am2) {
    var P = zPage(vol);
    if (!P) return null;
    var k1 = pg + (am || 'a'), k2 = (pg2 || pg) + (am2 || (am && !pg2 ? am : 'b'));
    var s1 = zSplit(P[k1]), s2 = zSplit(P[k2]);
    if (!s1) return named('Volume ' + ['', 'I', 'II', 'III'][vol] + ' of the Zohar has no page ' + pg + (am || '') + ' on Sefaria, which has the whole Zohar. The number may be a misprint, so it is not linked.');
    if (!s2 || s2.par !== s1.par) return linked('Zohar, ' + P[k1], 'Zohar');
    var e = s2.b === s1.a ? '' : '-' + (s2.b.split(':')[0] === s1.a.split(':')[0] ? s2.b.split(':')[1] : s2.b);
    return linked('Zohar, ' + s1.par + ' ' + s1.a + e, 'Zohar');
  }
  var Z_ROM = {I: 1, II: 2, III: 3};
  // "Zohar, Shemot 190b": a book of the Torah names the volume (Bereshit I, Shemot II, Vayikra to Devarim III)
  var Z_BOOK = {};
  [['Bereshit', 1], ['Genesis', 1], ['Shemot', 2], ['Exodus', 2], ['Vayikra', 3], ['Leviticus', 3], ['Bamidbar', 3],
   ['Numbers', 3], ['Devarim', 3], ['Deuteronomy', 3], ['Gn', 1], ['Gen', 1], ['Ex', 2], ['Lv', 3], ['Lev', 3], ['Nb', 3],
   ['Num', 3], ['Dt', 3], ['Deut', 3]].forEach(function (b) { Z_BOOK[zSkel(b[0])] = b[1]; });
  var Z_NAME = "[A-Z][A-Za-z’'\\-ḥḤĥĤ]+(?:\\s+[A-Z][A-Za-z’'\\-ḥḤĥĤ]+)?";
  var Z_RE = new RegExp('\\bZohar\\b(?!\\s+(?:Chadash|Ĥadash|Ḥadash|Hadash))(?:\\s+HaKadosh)?[,\\s(]*' +
    '(?:on\\s+)?(?:(?:Parsh?at|section)\\s+)?(?:(' + Z_NAME + ')\\s*,?\\s*)??' +
    '(?:(?:vol(?:ume)?\\.?|part[e]?|partie|t\\.|tome)\\s*([123])|([123])(?:re|e|ème|ª|º|a|o)?\\s+part(?:ie|e)\\b|(IV|III|II|I)(?![A-Za-z])|([123])(?=\\s*[:,]\\s*(?:\\d|[A-Z])|\\s+\\d))?' +
    '\\s*[,:]?\\s*(?:(' + Z_NAME + ')\\s*,?\\s*)?' +
    '(\\d{1,3})(?:([ab])(?![A-Za-z])|\\s*:\\s*([12])(?![\\d:])|,\\s*([12])(?![\\d:ab]))?' +
    '(?:\\s*[-–]\\s*(\\d{1,3})?\\s*([ab])(?![A-Za-z]))?', 'g');
  function zEn(m) {
    m = [m[0], m[1], m[2] || m[3]].concat(m.slice(4));
    var vol = +(m[2] || Z_ROM[m[3]] || m[4] || 0), par = m[1] || m[5] || '';
    if (par && /^(?:I|II|III|IV|vol|volume|part|parte|partie|tome)$/i.test(par)) par = '';
    var am = m[7] || (m[8] ? (m[8] === '1' ? 'a' : 'b') : '') || (m[9] ? (m[9] === '1' ? 'a' : 'b') : '');
    var pg = +m[6], pg2 = m[10] ? +m[10] : 0, am2 = m[11] || '';
    if (am2 && !pg2) { pg2 = pg; }
    if (pg2 && (pg2 < pg || pg2 > pg + 20)) return null;
    if (!vol && par) vol = zVolOf(par, pg + (am || 'a')) || Z_BOOK[zSkel(par)] || 0;
    if (!vol) return null;
    var r = zLink(vol, pg, am, pg2, am2);
    if (r && r.resolved) r.zvol = vol;
    return r;
  }

  // Ben Ish Ḥai's halakhot run by year and parasha ("Year 2, Toldot 10", "segundo año, Shoftim 3", "deuxième année,
  // Pinḥas 4"). BIH_LEN is how many halakhot Sefaria has under each parasha of each year (/api/shape, 16 Dec 2026);
  // in the first year Tazria and Metzora, Aḥarei Mot and Kedoshim, Behar and Beḥukotai are one parasha each.
  // With no year, a parasha he wrote on in one year only (Vayelekh, Ha'azinu, Bamidbar…) is that year; a parasha in
  // both years with no year stays named, since either could be meant.
  var BIH_LEN = {"1":{"Bereshit":10,"Noach":18,"Lech Lecha":21,"Vayera":26,"Chayei Sara":19,"Toldot":17,"Vayetzei":16,"Vayishlach":19,"Vayeshev":15,"Chanukah":28,"Miketz":25,"Vayigash":25,"Vayechi":16,"Shemot":9,"Vaera":22,"Bo":28,"Beshalach":25,"Yitro":19,"Mishpatim":22,"Terumah":16,"Tetzaveh":46,"Ki Tisa":18,"Vayakhel":13,"Pekudei":15,"Vayikra":17,"Tzav":58,"Shmini":19,"Tazria Metzora":20,"Achrei Mot Kedoshim":26,"Emor":17,"Behar Bechukotai":17,"Bamidbar":30,"Nasso":12,"Beha'alotcha":12,"Sh'lach":24,"Korach":14,"Chukat":22,"Balak":13,"Pinchas":22,"Matot":16,"Masei":16,"Devarim":28,"Vaetchanan":15,"Eikev":19,"Re'eh":17,"Shoftim":28,"Ki Teitzei":15,"Ki Tavo":26,"Nitzavim":25,"Vayeilech":27,"Ha'Azinu":15,"V'Zot HaBerachah":18},"2":{"Bereshit":32,"Noach":21,"Lech Lecha":23,"Vayera":27,"Chayei Sara":14,"Toldot":23,"Vayetzei":27,"Vayishlach":19,"Vayeshev":1,"Miketz":16,"Vayigash":16,"Vayechi":19,"Shemot":12,"Vaera":16,"Bo":20,"Beshalach":20,"Yitro":17,"Mishpatim":19,"Terumah":17,"Tetzaveh":16,"Ki Tisa":16,"Vayakhel":14,"Pekudei":15,"Vayikra":28,"Tzav":25,"Shmini":26,"Tazria":20,"Metzora":23,"Achrei Mot":22,"Kedoshim":19,"Emor":18,"Behar Bechukotai":13,"Nasso":21,"Beha'alotcha":20,"Sh'lach":17,"Korach":19,"Chukat":28,"Balak":19,"Pinchas":18,"Matot":19,"Masei":16,"Vaetchanan":27,"Eikev":19,"Re'eh":40,"Shoftim":30,"Ki Teitzei":25,"Ki Tavo":23}};
  var BIH_JOIN = {'Tazria': 'Tazria Metzora', 'Metzora': 'Tazria Metzora', 'Achrei Mot': 'Achrei Mot Kedoshim',
    'Kedoshim': 'Achrei Mot Kedoshim', 'Behar': 'Behar Bechukotai', 'Bechukotai': 'Behar Bechukotai'};
  var BIH_YR = {'1': '1', 'i': '1', 'one': '1', 'uno': '1', 'um': '1', 'un': '1', 'first': '1', '1st': '1', 'primer': '1',
    'primera': '1', 'primero': '1', 'primeiro': '1', '1re': '1', '1ère': '1', 'première': '1', 'premiere': '1',
    '2': '2', 'ii': '2', 'two': '2', 'dos': '2', 'dois': '2', 'deux': '2', 'second': '2', '2nd': '2', 'segundo': '2',
    'segunda': '2', '2e': '2', '2ème': '2', 'deuxième': '2', 'deuxieme': '2', 'seconde': '2'};
  function bihNode(par, yr) {
    // Spanish j for ch (Pinjás), kh at the end (Vayelekh), Vaigash for Vayigash
    var r = null;
    [par, par.replace(/kh\b/gi, 'ch'), par.replace(/j/g, 'ch').replace(/J/g, 'Ch'), par.replace(/ai/i, 'ayi')]
      .forEach(function (c) { r = r || parEn(c); });
    if (!r && /^vezot|^v.?zot/i.test(foldEn(par))) r = parEn("V'Zot HaBerachah");
    if (!r) { var ch = foldEn(par); if (ch === foldEn('Chanukah') || ch === foldEn('Hanuka')) r = ['Chanukah']; }
    if (!r) return null;
    var p = r[0], y = BIH_LEN[yr];
    return y[p] ? p : (BIH_JOIN[p] && y[BIH_JOIN[p]] ? BIH_JOIN[p] : null);
  }
  function bihRef(par, yr, n) {
    var years = yr ? [yr] : ['1', '2'].filter(function (y) { return bihNode(par, y); });
    if (years.length !== 1) return null;
    var node = bihNode(par, years[0]);
    if (!node || !(n >= 1 && n <= BIH_LEN[years[0]][node])) return null;
    return 'Ben Ish Hai, Halachot ' + (years[0] === '1' ? '1st' : '2nd') + ' Year, ' + node + ' ' + n;
  }
  var BIH_PAR = "([A-ZÀ-ÝḤĤ’'][\\p{L}’'\\-]*(?:\\s+[\\p{L}’'\\-]+){0,2}?)";
  var BIH_RE = new RegExp("\\bBen\\s+Ish\\s+(?:Ḥ|Ĥ|H|Ch|J|Kh)a[iïí]y?(?![\\p{L}])[,\\s]*\\(?\\s*(?:" +
    "(?:Year|year|Año|año|Ano|ano|Année|année)\\s+(1|2|II|I|One|one|Two|two|uno|dos|um|dois|un|deux)(?![\\p{L}\\d])|" +
    "(1st|2nd|[Ff]irst|[Ss]econd|[Pp]rimera?|[Pp]rimero|[Pp]rimeiro|[Ss]egund[oa]|1re|1ère|2e|2ème|[Pp]remi[eè]re|[Dd]euxi[eè]me|[Ss]econde)\\s+(?:year|Year|año|ano|année)" +
    ")?[,\\s]*\\(?\\s*(?:Parash(?:at|a|ah)\\s+)?" + BIH_PAR + "\\)?[,\\s]*(?:§\\s*|n\\.?\\s*|halakh?a\\s+)?(\\d{1,3})(?![\\d:])", 'gu');
  var BIH_RULE = [BIH_RE, function (m) {
    var yr = m[1] || m[2]; yr = yr ? BIH_YR[yr.toLowerCase()] : '';
    var ref = bihRef(m[3], yr, +m[4]);
    return ref ? linked(ref, 'Ben Ish Hai') : null;
  }];

  var EN_RULES = [
    BIH_RULE,
    [/\b(Bereishit|Bereshit|Bereishis|Reishit|Genesis|Shemot|Exodus|Vayikra|Leviticus|Bamidbar|Numbers|Devarim|Deuteronomy|Kohelet|Koheles|Ecclesiastes|Ruth|Rut|Eichah?|Eikhah?|Lamentations|Esther|Shir Ha-?[Ss]hirim|Ha-?[Ss]hirim|Song of Songs) Rabb(?:a|ah)\b(?:[,\s]*\(?\s*(?:parashah?\s+|chapter\s+|§\s*)?(\d{1,3})(?:\s*:\s*(\d{1,3}))?)?/g,
      function (m) {
        var b = RABBAH[m[1].toLowerCase().replace(/[^a-z]/g, '')];
        if (!b || !m[2]) return null;
        return linked(b + ' Rabbah ' + m[2] + (m[3] ? ':' + m[3] : ''), b + ' Rabbah');
      }],
    // also "Yeroushalmi, Bava Metsia 2:5", "Talmud de Jerusalém (Shabat 1:4)", "Yerushalmi, Ḥalla 1:3"
    [new RegExp('(?<![\\p{L}])(?:(?:Talmud\\s+)?(?:Yerushalmi|Yeroushalmi|Yerouchalmi|Ierushalmi|Jerusalem Talmud)|Talmud\\s+(?:de\\s+)?J[eé]rusal[eé][mn]|Talmud Jerosolimitano)(?![\\p{L}])[,\\s]*\\(?\\s*(?:(?:Tractate|Tratado|trait[ée])\\s+(?:de\\s+)?)?' + NAME1 +
      '[,\\s]+(?:(\\d{1,2})\\s*:\\s*(\\d{1,2})|chapter\\s+(\\d{1,2}),?\\s*halac?k?hah?\\s+(\\d{1,2}))', 'gu'),
      function (m) {
        var nm = m[1].replace(/^(?:Yerushalmi|Yeroushalmi|Yerouchalmi)\s+/, '');   // "Jerusalem Talmud (Yerushalmi Berakhot 4:4)"
        var t = tractEn(nm) || tractXl(nm) || tractXl(nm, true), c = m[2] || m[4], h = m[3] || m[5];
        if (/^Targ/i.test(m.input.slice(Math.max(0, m.index - 7), m.index).trim())) return null;   // Targum Yerushalmi
        if (!t) return named('This is the Jerusalem Talmud, and we could not read the name of the tractate.');
        return linked('Jerusalem Talmud ' + t + ' ' + c + ':' + h, 'Jerusalem Talmud');
      }],
    [/\b(?:Pirkei\s+|Pirkey\s+)?Avot\b[,\s]*\(?\s*(\d{1,2})\s*:\s*(\d{1,2})/g,
      function (m) { return +m[1] <= 6 ? linked('Pirkei Avot ' + m[1] + ':' + m[2], 'Pirkei Avot') : null; }],
    [/\bPirkei\s+(?:De-?\s*|D[’'])(?:Rabbi|Rebbe|R\.)\s*Eliezer\b[,\s]*\(?\s*(?:§\s*|chapter\s+)?(\d{1,2})/g,
      function (m) { return linked('Pirkei DeRabbi Eliezer ' + m[1], 'Pirkei DeRabbi Eliezer'); }],
    [/\bPesikta\s+Rabbati\b[,\s]*\(?\s*(?:§\s*|chapter\s+|piska\s+)?(\d{1,3})/g,
      function (m) { return linked('Pesikta Rabbati ' + m[1], 'Pesikta Rabbati'); }],
    [/\bMidrash\s+Tehil+im\b[,\s]*\(?\s*(?:§\s*|chapter\s+|Psalm\s+)?(\d{1,3})/g,
      function (m) { return linked('Midrash Tehillim ' + m[1], 'Midrash Tehillim'); }],
    [/\bTanna\s+De-?\s*[vVbB]ei\s+Eliyahu(?:\s+(Rabb(?:a|ah)|Zuta))?\b[,\s]*\(?\s*(?:§\s*|chapter\s+)?(\d{1,2})/g,
      function (m) {
        if (m[1] && /^Rabb/.test(m[1])) return linked('Tanna DeBei Eliyahu Rabbah ' + m[2], 'Tanna DeBei Eliyahu');
        return named('Tanna De-vei Eliyahu has two parts (Rabbah and Zuta), and this reference does not say which.');
      }],
    [new RegExp('(?<![\\p{L}])Tos?seft[aá](?![\\p{L}])[,\\s]*\\(?\\s*(?:d[eoau]\\s+)?' + NAME1 + '[,\\s]+(?:(\\d{1,2})\\s*:\\s*(\\d{1,2})|chapter\\s+(\\d{1,2}),?\\s*halac?k?hah?\\s+(\\d{1,2}))', 'gu'),
      function (m) {
        var t = tractEn(m[1]) || tractXl(m[1]) || tractXl(m[1], true);
        return t ? linked('Tosefta ' + t + ' ' + (m[2] || m[4]) + ':' + (m[3] || m[5]), 'Tosefta')
          : named('This is the Tosefta, and we could not read the name of the tractate.');
      }],
    [new RegExp('\\bSifr(?:ei|e|é|i)(?![A-Za-z])[,\\s]*\\(?\\s*' + NAME1 + '[,\\s]+' + SEC + '(\\d{1,3})', 'g'),
      function (m) {
        var p = parEn(m[1]), bk = p ? p[2] : 0;
        if (bk === 4) return linked('Sifrei Bamidbar ' + m[2], 'Sifrei');
        if (bk === 5) return linked('Sifrei Devarim ' + m[2], 'Sifrei');
        return named('Sifrei covers Bamidbar and Devarim, and we could not tell which part this is.');
      }],
    [new RegExp('\\b(?:Midrash\\s+)?Tan(?:c?h|ḥ|j)uma\\b[,\\s]*\\(?\\s*(Buber[,\\s]+)?' + NAME1 + '[,\\s]+' + SEC + '(\\d{1,2})', 'g'),
      function (m) {
        var p = parEn(m[2]);
        if (m[1]) return named('This is the Buber edition of Tanchuma, which numbers its sections differently.');
        return p ? linked('Midrash Tanchuma, ' + p[0] + ' ' + m[3], 'Midrash Tanchuma')
          : named('We could not read the parasha in this Tanchuma reference.');
      }],
    [new RegExp('\\bYalkut\\s+Shimoni\\b[,\\s]*\\(?\\s*(?:on\\s+)?' + NAME1 + '[,\\s]+' + SEC + '(\\d{1,4})', 'g'),
      function (m) {
        var k = foldEn(m[1]);
        if (k === foldEn('Shoftim')) return named('Shoftim is both a parasha and a book of Nach, so we cannot tell which part of the Yalkut this is.');
        if (NACH_KEYS[k] || k === foldEn('Nach')) return linked('Yalkut Shimoni on Nach ' + m[2], 'Yalkut Shimoni');
        if (parEn(m[1]) || k === foldEn('Torah')) return linked('Yalkut Shimoni on Torah ' + m[2], 'Yalkut Shimoni');
        return named('We could not tell whether this is the Yalkut on the Torah or on Nach.');
      }],
    // Tikkunei Zohar by tikkun ("Tikkunei Zohar 22", "Zohar, Tiqoun 10") or by daf ("Tikkunei Zohar 64a")
    [/\b(?:Ti[kq]{1,2}o?un(?:ei|é|e|i)\s+(?:Ha-?)?Zohar\b(?!\s+(?:Chadash|Ĥadash|Ḥadash|Hadash|Jadash))[,\s(]*(?:Ti[kq]{1,2}o?un\s+)?|Zohar\b[,\s(]*Ti[kq]{1,2}o?un\s+)(\d{1,3})(?:([ab])|:([12])(?![\d:])|\s*,\s*(\d{1,3})([ab]))?(?![\d:])/g,
      function (m) {
        var z = typeof window !== 'undefined' && window.PEARLS_ZOHAR, n = +m[1];
        if (m[3]) m[2] = m[3] === '1' ? 'a' : 'b';   // "57:1" is 57a
        if (m[4]) { n = +m[4]; m[2] = m[5]; }   // "Tiqoun 21, 57a": the page is the place
        if (m[2]) return n >= 1 && (n < 148 || n === 148 && m[2] === 'a') ? linked('Tikkunei Zohar ' + n + m[2], 'Tikkunei Zohar') : named(ZOHAR_OTHER);
        return z && z.tikkun && z.tikkun[n - 1] ? linked('Tikkunei Zohar ' + z.tikkun[n - 1], 'Tikkunei Zohar') : named(ZOHAR_OTHER);
      }],
    [Z_RE, zEn],
    [/\b(?:Tikkunei\s+)?Zohar\b(?:\s+(?:Chadash|Ĥadash|Ḥadash|HaKadosh))?[,\s(]*(?:part\s+\d|[IV]{1,3}\b|[123]\b)?[,\s]*(?:[A-Z][A-Za-z’'\-]+\s+)?\d{1,3}(?:[:.]\d{1,3})?[ab]?(?:[:.]\d{1,3})?/g,
      function (m) { return named(/Tikkunei|Chadash|Ĥadash|Ḥadash/.test(m[0]) ? ZOHAR_OTHER : ZOHAR_WHY); }],
    [/\b(?:Mekh?c?h?ilta)\b(?:\s+(?:[Dd]e-?\s*Rabbi\s+\w+|[Dd]e-?Rashbi))?[,\s(]*(?:[A-Z][A-Za-z’'\-]+\s+)?\d{1,3}(?::\d{1,3})?/g,
      function () { return named('The Mekhilta is cited here by parasha, which Sefaria does not number this way, so it is not linked.'); }],
    [/\bMidrash\s+Zuta\b[,\s(]*[A-Z][A-Za-z’'\-]+\s+\d{1,3}(?::\d{1,3})?/g,
      function () { return named('Sefaria does not hold Midrash Zuta in a form this reference can address.'); }]
  ];

  var TRACT_ALT = TRACTATES.map(function (r) { return r[1]; }).sort(function (a, b) { return b.length - a.length; }).join('|');
  var HE_LOC = '(?:' + HN + '\\s*,\\s*' + HN + '|פ["״]?([א-ת]{1,2})\\s+ה["״]?([א-ת]{1,2})|פרק\\s+' + HN + '\\s+הלכה\\s+' + HN + ')';
  function heLoc(m, i) {   // m[i..i+5] are the three alternatives' pairs
    for (var k = i; k < i + 6; k += 2) if (m[k]) { var a = num(m[k]), b = num(m[k + 1]); return a && b ? a + ':' + b : ''; }
    return '';
  }
  var HE_TRACT = '(' + TRACT_ALT + '|ב["״]ק|ב["״]מ|ב["״]ב|ע["״]ז|ר["״]ה|מו["״]ק|מ["״]ק)';
  var HE_RULES = [
    [new RegExp('(?:^|[^א-ת])[ובלה]?(?:תלמוד\\s+)?(?:ירושלמי|ירוש[\'׳])\\s*\\(?\\s*(?:מסכת\\s+)?' + HE_TRACT + '\\s*' + HE_LOC, 'g'),
      function (m) {
        var t = tractHe(m[1]), l = heLoc(m, 2);
        if (!l) return null;
        return t ? linked('Jerusalem Talmud ' + t + ' ' + l, 'Jerusalem Talmud') : named('This is the Jerusalem Talmud, and we could not read the name of the tractate.');
      }],
    [new RegExp('(?:^|[^א-ת])[ובלה]?(?:תוספתא|תוספ[\'׳])\\s*\\(?\\s*(?:מסכת\\s+)?' + HE_TRACT + '\\s*' + HE_LOC, 'g'),
      function (m) {
        var t = tractHe(m[1]), l = heLoc(m, 2);
        if (!l) return null;
        return t ? linked('Tosefta ' + t + ' ' + l, 'Tosefta') : named('This is the Tosefta, and we could not read the name of the tractate.');
      }],
    [new RegExp('(?:^|[^א-ת])[ובל]?(?:(בראשית|שמות|ויקרא|במדבר|דברים|קהלת|רות|איכה|אסתר|שיר השירים)\\s+רבה|(ב["״]ר|שמו["״]ר|ויק["״]ר|במ["״]ר|דב["״]ר|קה["״]ר|רו["״]ר|איכ["״]ר|שהש["״]ר))\\s*\\(?\\s*(?:פרשה\\s+|פ["״]\\s*)?' + HN + '(?:\\s*,\\s*' + HN + ')?', 'g'),
      function (m) {
        var b = RABBAH_HE[m[1] || String(m[2]).replace(/["״]/g, '')], a = num(m[3]), c = m[4] ? num(m[4]) : 0;
        if (!b || !a || (m[4] && !c)) return null;
        return linked(b + ' Rabbah ' + a + (c ? ':' + c : ''), b + ' Rabbah');
      }],
    [new RegExp('(?:^|[^א-ת])[ובל]?(?:פרקי\\s+)?אבות\\s*\\(?\\s*(?:' + HN + '\\s*,\\s*' + HN + '|פ["״]?([א-ת])\\s+מ["״]?([א-ת]{1,2}))', 'g'),
      function (m) {
        var a = num(m[1] || m[3]), b = num(m[2] || m[4]);
        return a && b && a <= 6 ? linked('Pirkei Avot ' + a + ':' + b, 'Pirkei Avot') : null;
      }],
    [new RegExp('(?:^|[^א-ת])[ובל]?(?:פרקי\\s+ד(?:רבי|ר[\'׳])\\s+אליעזר|פרקי\\s+דר["״]א|פדר["״]א)\\s*\\(?\\s*(?:פרק\\s+|פ["״]?)?' + HN, 'g'),
      function (m) { var a = num(m[1]); return a ? linked('Pirkei DeRabbi Eliezer ' + a, 'Pirkei DeRabbi Eliezer') : null; }],
    [new RegExp('(?:^|[^א-ת])[ובל]?פסיקתא\\s+רבתי\\s*\\(?\\s*(?:פיסקא\\s+|פסקא\\s+|פרשה\\s+)?' + HN, 'g'),
      function (m) { var a = num(m[1]); return a ? linked('Pesikta Rabbati ' + a, 'Pesikta Rabbati') : null; }],
    [new RegExp('(?:^|[^א-ת])[ובל]?מדרש\\s+תהלים\\s*\\(?\\s*(?:מזמור\\s+)?' + HN, 'g'),
      function (m) { var a = num(m[1]); return a ? linked('Midrash Tehillim ' + a, 'Midrash Tehillim') : null; }],
    [new RegExp('(?:^|[^א-ת])[ובל]?(?:תנא\\s+דבי\\s+אליהו|תדב["״]א)(?:\\s+(רבה|זוטא))?\\s*\\(?\\s*(?:פרק\\s+|פ["״]?)?' + HN, 'g'),
      function (m) {
        var a = num(m[2]); if (!a) return null;
        return m[1] === 'רבה' ? linked('Tanna DeBei Eliyahu Rabbah ' + a, 'Tanna DeBei Eliyahu')
          : named('Tanna De-vei Eliyahu has two parts (Rabbah and Zuta), and this reference does not say which.');
      }],
    [new RegExp('(?:^|[^א-ת])[ובל]?ספרי\\s+([א-ת]+(?:\\s+[א-ת]+)?)\\s+(?:פיסקא\\s+|פסקא\\s+|פ["״])?' + HN + '(\\s*,\\s*[א-ת]{1,3}["״]?[א-ת]?)?', 'g'),
      function (m) {
        var a = num(m[2]); if (!a) return null;
        if (m[3]) return named('This cites the Sifrei by the verse it comments on, not by its piska, so it is not linked.');
        var p = parHe(m[1]) || parHe(m[1].split(/\s+/)[0]), bk = p ? p[2] : 0;
        if (bk === 4) return linked('Sifrei Bamidbar ' + a, 'Sifrei');
        if (bk === 5) return linked('Sifrei Devarim ' + a, 'Sifrei');
        return null;
      }],
    [new RegExp('(?:^|[^א-ת])[ובל]?(?:מדרש\\s+)?תנחומא\\s*(\\(?בובר\\)?\\s*)?([א-ת]+(?:\\s+[א-ת]+)?)\\s+(?:סימן\\s+|ס["״]?)?' + HN, 'g'),
      function (m) {
        var a = num(m[3]); if (!a) return null;
        var p = parHe(m[2]) || parHe(m[2].split(/\s+/)[0]);
        if (!p) return null;
        if (m[1]) return named('This is the Buber edition of Tanchuma, which numbers its sections differently.');
        return linked('Midrash Tanchuma, ' + p[0] + ' ' + a, 'Midrash Tanchuma');
      }],
    [new RegExp('(?:^|[^א-ת])[ובל]?(?:ילקוט\\s+שמעוני|ילקו["״]ש|ילק["״]ש|יל["״]ש)\\s*\\(?\\s*([א-ת]+(?:\\s+[א-ת]+)?)?\\s*,?\\s*(?:רמז\\s+)?' + HN, 'g'),
      function (m) {
        var a = num(m[2]); if (!a) return null;
        var w = m[1] || '', first = w.split(/\s+/)[0];
        if (!w) return named('We could not tell whether this is the Yalkut on the Torah or on Nach.');
        if (foldHe(first) === foldHe('שופטים')) return named('Shoftim is both a parasha and a book of Nach, so we cannot tell which part of the Yalkut this is.');
        if (NACH_HE_KEYS[foldHe(w)] || NACH_HE_KEYS[foldHe(first)]) return linked('Yalkut Shimoni on Nach ' + a, 'Yalkut Shimoni');
        if (parHe(w) || parHe(first)) return linked('Yalkut Shimoni on Torah ' + a, 'Yalkut Shimoni');
        return null;
      }],
    [new RegExp('(?:^|[^א-ת])[ובל]?(?:(?:תיקוני\\s+)?(?:זוהר|זהר)(?:\\s+חדש)?\\s*\\(?\\s*(?:ח["״]([אבג])|חלק\\s+([אבג])[\'׳]?)\\s*,?\\s*(?:[א-ת]+\\s+)?' + HN + '(?:\\s*,\\s*' + HN + ')?|(?:תיקוני\\s+)?זוהר(?:\\s+חדש)?\\s*\\(?\\s*(?:[א-ת]+\\s+)?' + HN + '\\s*,\\s*' + HN + ')', 'g'),
      function (m) {
        var pg = num(m[3] || m[5]);
        if (!pg) return null;
        if (/תיקוני|חדש/.test(m[0])) return named(ZOHAR_OTHER);
        var vol = {'א': 1, 'ב': 2, 'ג': 3}[m[1] || m[2]] || 0, am = num(m[4] || '');
        if (vol && (am === 1 || am === 2)) return zLink(vol, pg, am === 1 ? 'a' : 'b') || named(ZOHAR_WHY);
        if (vol && !m[4]) return zLink(vol, pg, '') || named(ZOHAR_WHY);
        return named(ZOHAR_WHY);
      }],
    [new RegExp('(?:^|[^א-ת])[ובל]?מכילתא(?:\\s+דרשב["״]י|\\s+דר["״]י|\\s+דרבי\\s+[א-ת]+)?\\s*\\(?\\s*(?:[א-ת]+\\s+)?' + HN + '(?:\\s*,\\s*' + HN + ')?', 'g'),
      function (m) {
        var a = num(m[1]);
        return a ? named('The Mekhilta is cited here by parasha, which Sefaria does not number this way, so it is not linked.') : null;
      }]
  ];


  /* ── Hebrew forms the grammar does not read (2026-11-16) ─────────────────────────────────────────────
   * Found by running every chapter of the Hebrew text through find() and listing what was left over
   * (tools/cite_audit.js). Every ref shape below was fetched from Sefaria before it was written down
   * (16 Nov 2026). Three kinds of fix:
   *  1. heNormalize(): rewrites a form into one the grammar already reads, keeping a map back to the
   *     original text so the link still covers what the reader sees. ע"ז יג, א -> עבודה זרה יג, א;
   *     בעבודה זרה -> ב עבודה זרה (the grammar does not peel a prefix off a tractate); א"ר -> אליה רבה.
   *  2. HE_WORKS: rules for works the grammar does not hold, read before it and masked, like the
   *     midrash rules above. A work Sefaria divides in a way the citation does not say (the Or Zarua's
   *     volume, the Tashbetz's part) is not guessed.
   *  3. Pearls' own chapters: "לעיל ג, ד" / "להלן ג, ד" is this volume, chapter 3 section 4, and
   *     "פנה"ל כשרות יב, א" is another volume of Peninei Halakha. Both open that chapter in Pearls.
   * Not done, on purpose: a bare section in brackets "(יו"ד יז)" is NOT read as the Shulchan Arukh. In
   * the footnotes it is just as often the section of the work named before the bracket ("משכנות יעקב
   * (יו"ד יז)"), so reading it as the Shulchan Arukh would send a real passage under the wrong name. */
  var HE_TR_ABBR = {'ע"ז': 'עבודה זרה', 'ב"מ': 'בבא מציעא', 'ב"ב': 'בבא בתרא', 'ב"ק': 'בבא קמא',
    'מו"ק': 'מועד קטן', 'ר"ה': 'ראש השנה'};
  var HE_WORK_ABBR = {'א"ר': 'אליה רבה', 'חכ"א': 'חכמת אדם', 'מג"א': 'מגן אברהם',
    'ברא"ר': 'בראשית רבה', 'ב"ר': 'בראשית רבה', 'שמו"ר': 'שמות רבה', 'ויק"ר': 'ויקרא רבה', 'במדב"ר': 'במדבר רבה', 'במ"ר': 'במדבר רבה',
    'דב"ר': 'דברים רבה', 'שהש"ר': 'שיר השירים רבה'};
  var HN_SRC = '[א-ת]{1,3}(?:["״][א-ת])?|[א-ת][׳\']';
  var HE_NORM = (function () {
    var tr = TRACTATES.map(function (r) { return r[1]; }).sort(function (a, b) { return b.length - a.length; }).join('|');
    var ab = Object.keys(HE_TR_ABBR).map(function (k) { return k.replace('"', '["״]'); }).join('|');
    var wk = Object.keys(HE_WORK_ABBR).map(function (k) { return k.replace('"', '["״]'); }).join('|');
    // a work the grammar reads, with its section, siman and se'if in brackets: "שו"ע (יו"ד שעב, א; שסט, א)",
    // "נפסק ב'שולחן-ערוך' (או"ח שכט, ו)", "מגן אברהם (או"ח תקסא, א)"; and a full name with a prefix, which the
    // grammar reads only abbreviated: "בשולחן ערוך חו"מ קצ, ז" -> "בשו"ע …" (audit of 20 Dec 2026, C3)
    var q = '["״]', HN4 = '[א-ת]{1,4}(?:["״][א-ת])?|[א-ת][׳\']';
    var FULL = {'שולחן ערוך': 'שו"ע', 'שולחן-ערוך': 'שו"ע', 'ערוך השולחן': 'ערוה"ש', 'ערוך-השולחן': 'ערוה"ש', 'מגן אברהם': 'מ"א',
      'משנה ברורה': 'מ"ב', 'בית יוסף': 'ב"י', 'כף החיים': 'כה"ח'};
    var full = Object.keys(FULL).join('|');
    var br = ['שו' + q + 'ע', 'ערוה' + q + 'ש', 'רמ' + q + 'א', 'ש' + q + 'ך', 'ט' + q + 'ז', 'פת' + q + 'ש', 'פתחי תשובה',
      'מ' + q + 'א', 'מ' + q + 'ב', 'בה' + q + 'ל', 'כה' + q + 'ח', 'שועה' + q + 'ר', 'ברכ' + q + 'י', 'ב' + q + 'ח', 'ב' + q + 'י',
      'דרכי משה', 'פר' + q + 'ח', 'באר היטב', 'טור'].join('|');
    var secHe = '(?:או' + q + 'ח|יו' + q + 'ד|אה' + q + 'ע|חו' + q + 'מ)', QT = '[\'׳‘’]';
    var LOC = '(?:' + HN4 + ')\\s*,\\s*(?:' + HN4 + ')(?![א-ת])';
    return [
      [new RegExp('(^|[^א-ת"״\'׳])([ובלה]{0,3})(?:' + QT + '?(' + full + ')' + QT + '?|(' + br + '))\\s*\\(\\s*(?=' + secHe + '\\s+' + LOC + ')', 'g'),
        function (m) { return m[1] + m[2] + (m[3] ? FULL[m[3]] : m[4]) + ' '; }],
      [new RegExp('(^|[^א-ת"״\'׳])([ובלה]{0,3})(?:' + QT + '(' + full + ')' + QT + '|(' + full + '))(?=\\s+(?:' + secHe + '\\s+)?' + LOC + ')', 'g'),
        function (m) { var f = m[3] || m[4]; return m[3] || m[2] ? m[1] + m[2] + FULL[f] : null; }],
      // a tractate (or its abbreviation) with a prefix, or an abbreviation alone, before a folio "יג, א"
      [new RegExp('(^|[^א-ת"״\'׳])([ובלה]{0,2})(' + tr + '|' + ab + ')(?=\\s+(?:' + HN_SRC + ')\\s*,\\s*[אב](?![א-ת]))', 'g'),
        function (m) {
          var name = m[3].replace('״', '"'), full = HE_TR_ABBR[name] || m[3];
          if (!m[2] && full === m[3]) return null;
          return m[1] + (m[2] ? m[2] + ' ' : '') + full;
        }],
      // a work's abbreviation the grammar does not hold, before a siman and se'if
      [new RegExp('(^|[^א-ת"״\'׳])([ובלה]?)(' + wk + ')(?=\\s+(?:' + HN_SRC + ')(?:\\s*,\\s*(?:' + HN_SRC + '))?(?![א-ת]))', 'g'),
        function (m) { return m[1] + (m[2] ? m[2] + ' ' : '') + HE_WORK_ABBR[m[3].replace('״', '"')]; }],
      // "ובאו"ה קכח, לה" is the Beur Halakha (with ב only: a bare או"ה may be Issur ve-Heter)
      [new RegExp('(^|[^א-ת"״\'׳])(ו?)באו["״]ה(?=\\s+(?:' + HN_SRC + ')\\s*,\\s*(?:' + HN_SRC + ')(?![א-ת]))', 'g'),
        function (m) { return m[1] + (m[2] ? '; ' : '') + 'ביאור הלכה'; }],
      // a work the grammar reads, with its siman and se'if in brackets: "שו"ע (רא, ג)", "ערוה"ש (טו, י)"
      [new RegExp('(^|[^א-ת"״\'׳])([ובלה]{0,2}(?:שו["״]ע|ערוה["״]ש|מ["״]ב|בה["״]ל|מג["״]א|רמ["״]א|ט["״]ז|ש["״]ך))\\s*\\(\\s*(?=(?:' + HN_SRC + ')\\s*,\\s*(?:' + HN_SRC + ')(?![א-ת]))', 'g'),
        function (m) { return m[1] + m[2] + ' '; }]
    ];
  })();
  // returns {t, at(i)}: the rewritten text and a function from a position in it to one in the original
  function heNormalize(text) { return normalize(text, HE_NORM); }
  function normalize(text, rules) {
    var edits = [];
    rules.forEach(function (rule) {
      var re = rule[0], m; re.lastIndex = 0;
      while ((m = re.exec(text))) {
        var s = m.index, e = s + m[0].length, rep = rule[1](m), src = m[0];
        if (rep != null) {   // only the part that changes is an edit, so the boundary and prefix map one to one
          var k = 0; while (k < src.length && k < rep.length && src.charAt(k) === rep.charAt(k)) k++;
          s += k; src = src.slice(k); rep = rep.slice(k);
          var j = 0; while (j < src.length && j < rep.length && src.charAt(src.length - 1 - j) === rep.charAt(rep.length - 1 - j)) j++;
          e -= j; rep = rep.slice(0, rep.length - j);
          // a pure insertion ("Shabat" → "Shabbat", "Kidushin" → "Kiddushin") has nothing to map from, so it takes the letter before it along
          if (s === e && rep && s > 0) { s--; rep = text.charAt(s) + rep; }
        }
        if (rep != null && s < e && rep !== m[0] && !edits.some(function (x) { return s < x.e && e > x.s; })) edits.push({s: s, e: e, rep: rep});
        if (re.lastIndex === m.index) re.lastIndex++;
      }
    });
    if (!edits.length) return {t: text, at: function (i) { return i; }};
    edits.sort(function (a, b) { return a.s - b.s; });
    var out = '', map = [], pos = 0;
    edits.forEach(function (x) {
      for (; pos < x.s; pos++) { map.push(pos); out += text.charAt(pos); }
      for (var k = 0; k < x.rep.length; k++) map.push(x.s + Math.min(x.e - x.s - 1, Math.floor(k * (x.e - x.s) / x.rep.length)));
      out += x.rep; pos = x.e;
    });
    for (; pos < text.length; pos++) { map.push(pos); out += text.charAt(pos); }
    map.push(text.length);
    // a position that is the END of a rewritten span maps to the end of the original span
    var ends = {}; edits.forEach(function (x) { ends[x.s] = x; });
    return {t: out, at: function (i, isEnd) {
      if (i <= 0) return 0;
      if (i >= map.length) return text.length;
      if (isEnd) { var p = map[i - 1]; var ed = edits.filter(function (x) { return p >= x.s && p < x.e; })[0]; return ed ? ed.e : p + 1; }
      return map[i];
    }};
  }

  // Tanakh in Hebrew: "דברים יא, יב". Books that need a part (שמואל, מלכים, דברי הימים) are linked only
  // with it; the chapter must exist in that book.
  var TANAKH_HE = [['בראשית', 'Genesis', 50], ['שמות', 'Exodus', 40], ['ויקרא', 'Leviticus', 27], ['במדבר', 'Numbers', 36],
    ['דברים', 'Deuteronomy', 34], ['יהושע', 'Joshua', 24], ['שופטים', 'Judges', 21], ['ישעיהו', 'Isaiah', 66], ['ישעיה', 'Isaiah', 66],
    ['ירמיהו', 'Jeremiah', 52], ['ירמיה', 'Jeremiah', 52], ['יחזקאל', 'Ezekiel', 48], ['הושע', 'Hosea', 14], ['יואל', 'Joel', 4],
    ['עמוס', 'Amos', 9], ['עובדיה', 'Obadiah', 1], ['יונה', 'Jonah', 4], ['מיכה', 'Micah', 7], ['נחום', 'Nahum', 3],
    ['חבקוק', 'Habakkuk', 3], ['צפניה', 'Zephaniah', 3], ['חגי', 'Haggai', 2], ['זכריה', 'Zechariah', 14], ['מלאכי', 'Malachi', 3],
    ['תהלים', 'Psalms', 150], ['תהילים', 'Psalms', 150], ['משלי', 'Proverbs', 31], ['איוב', 'Job', 42], ['שיר השירים', 'Song of Songs', 8],
    ['רות', 'Ruth', 4], ['איכה', 'Lamentations', 5], ['קהלת', 'Ecclesiastes', 12], ['אסתר', 'Esther', 10], ['דניאל', 'Daniel', 12],
    ['עזרא', 'Ezra', 10], ['נחמיה', 'Nehemiah', 13]];
  var TANAKH_HE_PART = [['שמואל', 'Samuel', [31, 24]], ['מלכים', 'Kings', [22, 25]], ['דברי הימים', 'Chronicles', [29, 36]]];
  var TNK_HE = {}; TANAKH_HE.forEach(function (r) { TNK_HE[r[0]] = r; });
  var TNK_HE_P = {}; TANAKH_HE_PART.forEach(function (r) { TNK_HE_P[r[0]] = r; });

  // Mishneh Torah books by their Hebrew names and the footnotes' abbreviations
  var MT_HE = {'יסודי התורה': 'Foundations of the Torah', 'יסוה"ת': 'Foundations of the Torah', 'יסה"ת': 'Foundations of the Torah',
    'דעות': 'Human Dispositions', 'דיעות': 'Human Dispositions', 'תלמוד תורה': 'Torah Study', 'ת"ת': 'Torah Study',
    'עבודה זרה': 'Foreign Worship and Customs of the Nations', 'ע"ז': 'Foreign Worship and Customs of the Nations',
    'עבודת כוכבים': 'Foreign Worship and Customs of the Nations', 'עכו"ם': 'Foreign Worship and Customs of the Nations',
    'תשובה': 'Repentance', 'קריאת שמע': 'Reading the Shema', 'ק"ש': 'Reading the Shema',
    'תפילה': 'Prayer and the Priestly Blessing', 'תפלה': 'Prayer and the Priestly Blessing',
    'תפילין': 'Tefillin, Mezuzah and the Torah Scroll', 'תפילין ומזוזה וספר תורה': 'Tefillin, Mezuzah and the Torah Scroll',
    'מזוזה': 'Tefillin, Mezuzah and the Torah Scroll', 'ספר תורה': 'Tefillin, Mezuzah and the Torah Scroll', 'ס"ת': 'Tefillin, Mezuzah and the Torah Scroll',
    'ציצית': 'Fringes', 'ברכות': 'Blessings', 'מילה': 'Circumcision', 'שבת': 'Sabbath', 'עירובין': 'Eruvin',
    'שביתת עשור': 'Rest on the Tenth of Tishrei', 'שביתת יום טוב': 'Rest on a Holiday', 'יום טוב': 'Rest on a Holiday', 'יו"ט': 'Rest on a Holiday',
    'חמץ ומצה': 'Leavened and Unleavened Bread', 'שופר וסוכה ולולב': 'Shofar, Sukkah and Lulav', 'שופר': 'Shofar, Sukkah and Lulav',
    'סוכה': 'Shofar, Sukkah and Lulav', 'לולב': 'Shofar, Sukkah and Lulav', 'שקלים': 'Sheqel Dues',
    'קידוש החודש': 'Sanctification of the New Month', 'תעניות': 'Fasts', 'מגילה וחנוכה': 'Scroll of Esther and Hanukkah',
    'חנוכה': 'Scroll of Esther and Hanukkah', 'מגילה': 'Scroll of Esther and Hanukkah', 'אישות': 'Marriage', 'גירושין': 'Divorce',
    'יבום וחליצה': 'Levirate Marriage and Release', 'נערה בתולה': 'Virgin Maiden', 'סוטה': 'Woman Suspected of Infidelity',
    'איסורי ביאה': 'Forbidden Intercourse', 'איסו"ב': 'Forbidden Intercourse', 'א"ב': 'Forbidden Intercourse',
    'מאכלות אסורות': 'Forbidden Foods', 'מאכלות אסורים': 'Forbidden Foods', 'מאכ"א': 'Forbidden Foods', 'מ"א': 'Forbidden Foods',
    'שחיטה': 'Ritual Slaughter', 'שבועות': 'Oaths', 'נדרים': 'Vows', 'נזירות': 'Nazariteship', 'ערכין וחרמין': 'Appraisals and Devoted Property',
    'כלאים': 'Diverse Species', 'מתנות עניים': 'Gifts to the Poor', 'מ"ע': 'Gifts to the Poor', 'תרומות': 'Heave Offerings', 'מעשר': 'Tithes', 'מעשרות': 'Tithes',
    'מעשר שני ונטע רבעי': "Second Tithes and Fourth Year's Fruit", 'מעשר שני': "Second Tithes and Fourth Year's Fruit",
    'ביכורים': 'First Fruits and other Gifts to Priests Outside the Sanctuary', 'בכורים': 'First Fruits and other Gifts to Priests Outside the Sanctuary',
    'שמיטה ויובל': 'Sabbatical Year and the Jubilee', 'שמיטה': 'Sabbatical Year and the Jubilee', 'שמו"י': 'Sabbatical Year and the Jubilee',
    'בית הבחירה': 'The Chosen Temple', 'כלי המקדש': 'Vessels of the Sanctuary and Those Who Serve Therein',
    'ביאת המקדש': 'Admission into the Sanctuary', 'איסורי מזבח': 'Things Forbidden on the Altar', 'מעשה הקרבנות': 'Sacrificial Procedure',
    'תמידין ומוספין': 'Daily Offerings and Additional Offerings', 'פסולי המוקדשין': 'Sacrifices Rendered Unfit',
    'עבודת יום הכיפורים': 'Service on the Day of Atonement', 'מעילה': 'Trespass', 'קרבן פסח': 'Paschal Offering', 'חגיגה': 'Festival Offering',
    'בכורות': 'Firstlings', 'שגגות': 'Offerings for Unintentional Transgressions', 'תמורה': 'Substitution', 'טומאת מת': 'Defilement by a Corpse',
    'פרה אדומה': 'Red Heifer', 'מקואות': 'Immersion Pools', 'מקוואות': 'Immersion Pools', 'כלים': 'Vessels',
    'נזקי ממון': 'Damages to Property', 'גניבה': 'Theft', 'גזילה ואבידה': 'Robbery and Lost Property', 'גזלה ואבדה': 'Robbery and Lost Property',
    'חובל ומזיק': 'One Who Injures a Person or Property', 'רוצח ושמירת הנפש': 'Murderer and the Preservation of Life', 'רוצח': 'Murderer and the Preservation of Life',
    'רוצח וש"נ': 'Murderer and the Preservation of Life', 'מכירה': 'Sales', 'זכייה ומתנה': 'Ownerless Property and Gifts', 'שכנים': 'Neighbors',
    'שלוחין ושותפין': 'Agents and Partners', 'עבדים': 'Slaves', 'שכירות': 'Hiring', 'שאלה ופיקדון': 'Borrowing and Deposit',
    'מלוה ולוה': 'Creditor and Debtor', 'מלווה ולווה': 'Creditor and Debtor', 'טוען ונטען': 'Plaintiff and Defendant', 'נחלות': 'Inheritances',
    'סנהדרין': 'The Sanhedrin and the Penalties within Their Jurisdiction', 'עדות': 'Testimony', 'ממרים': 'Rebels', 'אבל': 'Mourning', 'אבלות': 'Mourning',
    'מלכים': 'Kings and Wars', 'מלכים ומלחמות': 'Kings and Wars', 'מלכים ומלחמותיהם': 'Kings and Wars'};
  var MT_HE_ALT = Object.keys(MT_HE).sort(function (a, b) { return b.length - a.length; })
    .map(function (k) { return k.replace(/"/g, '["״]'); }).join('|');
  function mtHe(s) { return MT_HE[String(s).replace(/״/g, '"')] || ''; }

  // Peninei Halakha's own volumes in Hebrew -> the names Pearls uses for them (www/sefaria.js)
  var PH_VOL_HE = {'שבת': 'Shabbat', 'תפילה': 'Prayer', 'תפילת נשים': "Women's Prayer", 'פסח': 'Pesach', 'זמנים': 'Zemanim',
    'מועדים': 'Festivals', 'סוכות': 'Sukkot', 'שמחת הבית וברכתו': "Simchat Habayit U'Virkhato", 'ימים נוראים': 'Days of Awe',
    'ברכות': 'Berakhot', 'משפחה': 'Family', 'טהרת המשפחה': 'Family Purity', 'כשרות': 'Kashrut', 'ליקוטים א': 'Likkutim I',
    'ליקוטים ב': 'Likkutim II', 'שביעית ויובל': 'Shemitah and Yovel', 'העם והארץ': 'The Nation and the Land',
    'אמונה ומצוותיה': 'Emunah Umitzvoteha', 'אמונה ומצוותיהָ': 'Emunah Umitzvoteha', 'גיור': 'Giyur'};
  var PH_VOL_HE_ALT = Object.keys(PH_VOL_HE).sort(function (a, b) { return b.length - a.length; }).join('|');
  // these titles are Peninei Halakha's alone, so they are read even without פנה"ל in front
  var PH_VOL_HE_OWN = 'שמחת הבית וברכתו|שביעית ויובל|אמונה ומצוותיה|טהרת המשפחה';

  var SECN = {'או"ח': 'OC', 'יו"ד': 'YD', 'אה"ע': 'EH', 'חו"מ': 'HM'};
  var SEC_EN = {OC: 'Orach Chayim', YD: "Yoreh De'ah", EH: 'Even HaEzer', HM: 'Choshen Mishpat'};
  var HSEC = '(?:(או["״]ח|יו["״]ד|אה["״]ע|חו["״]מ)\\s+)?';
  function secOf(s) { return s ? SECN[String(s).replace('״', '"')] : ''; }
  // the section: the citation's own, else the chapter's (and the popup says that part is our reading)
  function heSec(mark, ctx, allowed) {
    var s = secOf(mark), by = 'cite';
    if (!s && ctx && ctx.secBy) { s = ctx.sec; by = ctx.secBy; }
    if (!s || (allowed && allowed.indexOf(s) < 0)) return null;
    return {sec: s, by: by};
  }
  function onSec(base, w, sp, ctx, allowed, pair) {
    var s = heSec(sp, ctx, allowed);
    if (!s) return named(w + ' is divided by section of the Shulchan Arukh, and neither this citation nor this chapter says which.');
    var r = linked(base.replace('{sec}', SEC_EN[s.sec]) + ' ' + pair, w); r.sec = s.sec; r.secBy = s.by; return r;
  }
  function pair(a, b) { var x = num(a), y = b ? num(b) : 0; return x && (!b || y) ? x + (y ? ':' + y : '') : ''; }

  var P = '(?:^|[^א-ת"״\'׳])[ובלה]?';
  var HP = '(' + HN_SRC + ')(?![א-ת])';                         // one Hebrew numeral
  var HPAIR = HP + '\\s*,\\s*' + HP;
  var SIM = '(?:סי(?:מן|[\'׳])\\s*|ס["״]\\s*)?';
  // the length of a range end the pattern read ("ז - ראה", "ז-ב") when it is not a later verse
  function rangeCut(m) { return m[0].length - m[0].replace(/\s*[-–]\s*[^\s\-–]+$/, '').length; }
  var HE_WORKS = [
    // Tanakh: "דברים יא, יב", "שמואל א ב, ג"
    [new RegExp('(?:^|[^א-ת"״\'׳])[ובל]{0,2}(' + TANAKH_HE.map(function (r) { return r[0]; }).sort(function (a, b) { return b.length - a.length; }).join('|') + ')\\s+' + HPAIR + '(?:\\s*[-–]\\s*' + HP + ')?', 'g'),
      function (m) {
        var b = TNK_HE[m[1]], c = num(m[2]), v = num(m[3]), to = m[4] ? num(m[4]) : 0;
        if (!b || !c || !v || c > b[2] || v > 176) return null;
        var r = linked(b[1] + ' ' + c + ':' + v + (to > v && to <= 176 ? '-' + to : ''), b[1]);
        if (m[4] && !(to > v && to <= 176)) r.cut = rangeCut(m);
        return r;
      }],
    [new RegExp('(?:^|[^א-ת"״\'׳])[ובל]{0,2}(שמואל|מלכים|דברי הימים)\\s+([אב])[\'׳]?\\s+' + HPAIR + '(?:\\s*[-–]\\s*' + HP + ')?', 'g'),
      function (m) {
        var b = TNK_HE_P[m[1]], part = m[2] === 'א' ? 0 : 1, c = num(m[3]), v = num(m[4]), to = m[5] ? num(m[5]) : 0;
        if (!b || !c || !v || c > b[2][part] || v > 176) return null;
        var r = linked((part ? 'II ' : 'I ') + b[1] + ' ' + c + ':' + v + (to > v && to <= 176 ? '-' + to : ''), b[1]);
        if (m[5] && !(to > v && to <= 176)) r.cut = rangeCut(m);
        return r;
      }],
    // Mishnah when the footnote says so: "משנה שביעית ב, י"
    // also "במשנה (עדויות ה, ו)", "משנה מקוואות ח, ה" (spelt with two vavs), "משנה ע"ז יג, ב" (a folio: the Bavli page)
    [new RegExp(P + '(?:ב?משנה|מתני[\'׳])\\s*\\(?\\s*(?:ב?מסכת\\s+)?(' + TRACT_ALT + '|[א-ת]["״][א-ת]|[א-ת]{2,8}(?:\\s+[א-ת]{2,6})?)\\s*\\(?\\s*' + HPAIR, 'g'),
      function (m) {
        var t = tractHe(m[1]) || (/^ב./.test(m[1]) ? tractHe(m[1].slice(1)) : ''), c = num(m[2]), h = num(m[3]);
        if (!t || !c || !h) return null;
        if (/(?:כסף|מגיד|לחם|מרכבת|קרית|ערוך|פני)\s*$/.test(m.input.slice(Math.max(0, m.index - 8), m.index + 1))) return null;
        var ch = BOUNDS.m[t] ? BOUNDS.m[t].split('.').length : 30;
        if (c <= ch) return Object.assign(linked('Mishnah ' + t + ' ' + c + ':' + h, 'Mishnah'), {close: true});
        var last = BOUNDS.d[t]; if (!last || h > 2) return null;   // past the chapters: "יג, ב" is a page of the Bavli
        var L = parseInt(last, 10), side = h === 1 ? 'a' : 'b';
        return c >= 2 && (c < L || (c === L && (side === 'a' || last.slice(-1) === 'b'))) ? Object.assign(linked(t + ' ' + c + side, t), {close: true}) : null;
      }],
    // Rambam by book: "רמב"ם הל' איסורי ביאה ה, ג", "רמב"ם איסו"ב ה, ג"
    // also with the book in brackets, "הרמב"ם (מלכים ח, י)", and "ובהל' ע"ז י, ד" straight after the Rambam
    [new RegExp(P + '(?:ה?רמב["״]ם|משנה תורה)\\s*,?\\s*\\(?\\s*(?:(?:הל[\'׳]|הלכות)\\s+)?(' + MT_HE_ALT + ')\\s+' + HPAIR, 'g'),
      function (m) { var b = mtHe(m[1]), c = num(m[2]), h = num(m[3]); return b && c && h ? linked('Mishneh Torah, ' + b + ' ' + c + ':' + h, 'Mishneh Torah') : null; }],
    [new RegExp('(?:^|[^א-ת"״\'׳])ו?ב?(?:הל[\'׳]|הלכות)\\s+(' + MT_HE_ALT + ')\\s+' + HPAIR, 'g'),
      function (m) {
        var before = m.input.slice(Math.max(0, m.index - 60), m.index + 1);
        if (!/רמב["״]ם[^;]*$/.test(before) || /(?:מגיד|כסף|לחם|מרכבת|ראב["״]ד|שו["״]ע)[^;]*$/.test(before.replace(/^[\s\S]*רמב["״]ם/, ''))) return null;
        var b = mtHe(m[1]), c = num(m[2]), h = num(m[3]); return b && c && h ? linked('Mishneh Torah, ' + b + ' ' + c + ':' + h, 'Mishneh Torah') : null;
      }],
    // Shibbolei HaLeket
    [new RegExp(P + '(?:שבולי|שבלי)\\s+הלקט\\s*,?\\s*' + SIM + HP, 'g'),
      function (m) { var n = num(m[1]); return n ? linked('Shibbolei HaLeket ' + n, 'Shibbolei HaLeket') : null; }],
    // Terumat HaDeshen: the responsa (Part I) unless the footnote says פסקים
    [new RegExp(P + '(?:תרומת\\s+הדשן|תרוה["״]ד)\\s*,?\\s*(פסקים\\s*,?\\s*|ח["״]ב\\s*,?\\s*)?' + SIM + HP, 'g'),
      function (m) { var n = num(m[2]); return n ? linked('Terumat HaDeshen, Part ' + (m[1] ? 'II ' : 'I ') + n, 'Terumat HaDeshen') : null; }],
    // Minchat Chinukh by mitzvah (before Sefer HaChinukh)
    [new RegExp(P + 'מנחת\\s+חינוך\\s+(?:מצו?וה\\s+)?' + HP, 'g'),
      function (m) { var n = num(m[1]); return n && n <= 613 ? linked('Minchat Chinukh ' + n, 'Minchat Chinukh') : null; }],
    [new RegExp(P + '(?:ספר\\s+)?החינוך\\s+(?:מצו?וה\\s+)?' + HP, 'g'),
      function (m) { var n = num(m[1]); return n && n <= 613 && /["״]|מצו|ספר/.test(m[0]) ? linked('Sefer HaChinukh ' + n, 'Sefer HaChinukh') : null; }],
    // Kuzari
    [new RegExp(P + 'ה?כוזרי\\s+(?:מאמר\\s+)?' + HPAIR, 'g'),
      function (m) { var a = num(m[1]), b = num(m[2]); return a && b && a <= 5 ? linked('Kuzari ' + a + ':' + b, 'Kuzari') : null; }],
    // Guide for the Perplexed: "מו"נ ג, מא", "מורה נבוכים ח"ג פרק מא"
    [new RegExp(P + '(?:מו["״]נ|מורה\\s+(?:ה)?נבוכים)\\s+(?:' + HPAIR + '|ח["״]([אבג])\\s*(?:,\\s*)?(?:פרק\\s+|פ["״]?)?' + HP + ')', 'g'),
      function (m) { var a = num(m[1] || m[3]), b = num(m[2] || m[4]); return a && b && a <= 3 ? linked('Guide for the Perplexed, Part ' + a + ' ' + b, 'Guide for the Perplexed') : null; }],
    // Tashbetz (four parts; Sefaria's fourth part is one block, so only I-III)
    [new RegExp(P + 'תשב["״]ץ\\s+(?:' + HPAIR + '|ח["״]([אבגד])\\s*,?\\s*' + SIM + HP + ')', 'g'),
      function (m) {
        var a = num(m[1] || m[3]), b = num(m[2] || m[4]);
        if (!a || !b) return null;
        return a <= 3 ? linked('Sefer HaTashbetz, Part ' + ['I', 'II', 'III'][a - 1] + ' ' + b, 'Tashbetz')
          : named('Sefaria holds the fourth part of the Tashbetz as one block, without its simanim, so this is not linked.');
      }],
    [new RegExp(P + 'תשב["״]ץ\\s+' + SIM + HP, 'g'),
      function (m) { return num(m[1]) ? named('The Tashbetz has four parts, and this citation does not say which.') : null; }],
    // Pri Chadash: Sefaria has only his notes on the Rambam's Sefer HaMadda (four books), not his work on the
    // Shulchan Arukh, which is what most citations mean
    [new RegExp(P + '(?:פר["״]ח|פרי\\s+חדש)\\s+(?:(?:הל[\'׳]|הלכות)\\s+)?(יסודי התורה|יסוה["״]ת|יסה["״]ת|דעות|תלמוד תורה|ת["״]ת|עבודה זרה|ע["״]ז)\\s+' + HPAIR, 'g'),
      function (m) {
        var b = {'יסודי התורה': 'Foundations of the Torah', 'דעות': 'Human Dispositions', 'תלמוד תורה': 'Torah Study',
          'עבודה זרה': 'Foreign Worship and Customs of the Nations'}[m[1]] ||
          ({'יסוה"ת': 'Foundations of the Torah', 'יסה"ת': 'Foundations of the Torah', 'ת"ת': 'Torah Study',
            'ע"ז': 'Foreign Worship and Customs of the Nations'})[m[1].replace(/״/g, '"')];
        var c = num(m[2]), h = num(m[3]);
        return b && c && h ? linked('Peri Chadash on Mishneh Torah, ' + b + ' ' + c + ':' + h, 'Peri Chadash') : null;
      }],
    [new RegExp(P + '(?:פר["״]ח|פרי\\s+חדש)\\s+(?:(?:או["״]ח|יו["״]ד|אה["״]ע|חו["״]מ)\\s+)?' + SIM + HP + '(?:\\s*,\\s*' + HP + ')?', 'g'),
      function (m) { return num(m[1]) ? Object.assign(named('Sefaria has the Pri Chadash only on the Rambam’s Sefer HaMadda, not on the Shulchan Arukh, which is what this cites.'), {work: 'Pri Chadash'}) : null; }],
    // works Sefaria does not have (checked against its full title list, 16 Nov 2026): marked, not missed
    [new RegExp(P + '(שבט\\s+הלוי|ברכ["״]י|ברכי\\s+יוסף|מנחת\\s+שלמה|מנח["״]י|מנחת\\s+יצחק)\\s+(?:ח["״][א-ת]\\s*,?\\s*|(?:או["״]ח|יו["״]ד|אה["״]ע|חו["״]מ)\\s+)?' + SIM + HP + '(?:\\s*,\\s*' + HP + ')?', 'g'),
      function (m) {
        var w = /^שבט/.test(m[1]) ? 'Shevet HaLevi' : /^ברכ/.test(m[1]) ? 'Birkei Yosef' : /שלמה/.test(m[1]) ? 'Minchat Shlomo' : 'Minchat Yitzchak';
        return num(m[2]) ? Object.assign(named(w + ' is not on Sefaria, so this is not linked.'), {work: w}) : null;
      }],
    // Shmonah Kevatzim
    [new RegExp(P + 'שמונה\\s+קבצים\\s+' + HPAIR, 'g'),
      function (m) { var a = num(m[1]), b = num(m[2]); return a && b && a <= 8 ? linked('Shmonah Kevatzim ' + a + ':' + b, 'Shmonah Kevatzim') : null; }],
    // Rivash
    [new RegExp(P + '(?:שו["״]ת\\s+)?ריב["״]ש\\s*,?\\s*' + SIM + HP, 'g'),
      function (m) { var n = num(m[1]); return n ? linked('Teshuvot HaRivash ' + n, 'Rivash') : null; }],
    // Keset HaSofer
    [new RegExp(P + 'קסת\\s+הסופר\\s+' + HPAIR, 'g'),
      function (m) { var a = num(m[1]), b = num(m[2]); return a && b ? linked('Keset HaSofer ' + a + ':' + b, 'Keset HaSofer') : null; }],
    // responsa cited by siman
    [new RegExp(P + 'שו["״]ת\\s+(מהרי["״]ל|מהרש["״]ל)\\s*,?\\s*' + SIM + HP, 'g'),
      function (m) { var n = num(m[2]), w = /רי/.test(m[1]) ? 'Teshuvot Maharil' : 'Teshuvot Maharshal'; return n ? linked(w + ' ' + n, w) : null; }],
    [new RegExp(P + '(?:שו["״]ת\\s+)?מהרש["״]ם\\s+(?:' + HPAIR + '|ח["״]([א-ט])\\s*,?\\s*' + SIM + HP + ')', 'g'),
      function (m) {
        var a = num(m[1] || m[3]), b = num(m[2] || m[4]); if (!a || !b) return null;
        return a <= 3 ? linked('Teshuvot Maharsham Volume ' + ['I', 'II', 'III'][a - 1] + ' ' + b, 'Maharsham')
          : named('Sefaria holds the first three volumes of the Maharsham’s responsa, not this one.');
      }],
    [new RegExp(P + '(?:שו["״]ת\\s+)?מלמד\\s+להועיל\\s+(?:' + HPAIR + '|ח["״]([אבג])\\s*,?\\s*' + SIM + HP + ')', 'g'),
      function (m) {
        var a = num(m[1] || m[3]), b = num(m[2] || m[4]);
        return a && b && a <= 3 ? linked("Melamed Leho'il Part " + ['I', 'II', 'III'][a - 1] + ' ' + b, "Melamed Leho'il") : null;
      }],
    [new RegExp(P + '(?:שו["״]ת\\s+)?בנין\\s+ציון\\s+(?:ח["״]א\\s*,?\\s*)?' + SIM + HP + '(?!\\s*,\\s*' + HN_SRC + ')', 'g'),
      function (m) { var n = num(m[1]); return n && !/ח["״]ב/.test(m[0]) ? linked('Binyan Tziyon ' + n, 'Binyan Tziyon') : null; }],
    // codes and commentaries cited by siman (and section)
    [new RegExp(P + '(?:ספר\\s+)?סמ["״]ק\\s*,?\\s*(?:מצו?וה\\s+)?' + SIM + HP, 'g'),
      function (m) { var n = num(m[1]); return n ? linked('Sefer Mitzvot Katan ' + n, 'Semak') : null; }],
    [new RegExp(P + '(?:ספר\\s+)?סמ["״]ג\\s*,?\\s*(עשין|עשה|לאוין|ל["״]ת|לא\\s+תעשה)\\s+' + HP, 'g'),
      function (m) { var n = num(m[2]), pos = /עש/.test(m[1]); return n ? linked('Sefer Mitzvot Gadol, ' + (pos ? 'Positive' : 'Negative') + ' Commandments ' + n, 'Semag') : null; }],
    [new RegExp(P + '(?:ספר\\s+)?יראים\\s*,?\\s*' + SIM + HP, 'g'),
      function (m) { var n = num(m[1]); return n && /ספר|סי|["״]/.test(m[0]) ? linked('Sefer Yereim ' + n, 'Yereim') : null; }],
    [new RegExp(P + 'אור\\s+זרוע\\s+(?:' + HPAIR + '|ח["״]([א-ד])\\s*,?\\s*(?:הל[\'׳]\\s+[א-ת]+\\s+)?' + SIM + HP + ')', 'g'),
      function (m) {
        var a = num(m[1] || m[3]), b = num(m[2] || m[4]); if (!a || !b) return null;
        return a <= 2 ? linked('Or Zarua, Volume ' + (a === 1 ? 'I' : 'II') + ' ' + b, 'Or Zarua')
          : named('Sefaria holds the first two volumes of the Or Zarua, not this one.');
      }],
    [new RegExp(P + 'כל\\s?בו\\s*,?\\s*' + SIM + HP, 'g'),
      function (m) { var n = num(m[1]); return n && /כלבו|סי|["״]/.test(m[0]) ? linked('Kol Bo ' + n, 'Kol Bo') : null; }],
    [new RegExp(P + 'מסילת\\s+ישרים\\s*,?\\s*(?:פרק\\s+|פ["״])?' + HP, 'g'),
      function (m) { var n = num(m[1]); return n && n <= 26 ? linked('Mesillat Yesharim ' + n, 'Mesillat Yesharim') : null; }],
    [new RegExp(P + 'ספר\\s+חסידים\\s*,?\\s*' + SIM + HP, 'g'),
      function (m) { var n = num(m[1]); return n ? linked('Sefer Chasidim ' + n, 'Sefer Chasidim') : null; }],
    [new RegExp(P + '(?:אבות\\s+ד(?:רבי|ר[\'׳])\\s+נתן|אדר["״]נ)\\s+' + HPAIR, 'g'),
      function (m) { var a = num(m[1]), b = num(m[2]); return a && b ? linked('Avot DeRabbi Natan ' + a + ':' + b, 'Avot DeRabbi Natan') : null; }],
    [new RegExp(P + '(?:קצות\\s+החושן|קצוה["״]ח|קצות)\\s+(?:חו["״]מ\\s+)?' + HPAIR, 'g'),
      function (m) { var p = pair(m[1], m[2]); return p ? linked('Ketzot HaChoshen on Shulchan Arukh, Choshen Mishpat ' + p, 'Ketzot HaChoshen') : null; }],
    [new RegExp(P + 'מחצית\\s+השקל\\s+(?:או["״]ח\\s+)?' + HPAIR, 'g'),
      function (m) { var p = pair(m[1], m[2]); return p ? linked('Machatzit HaShekel on Orach Chayim ' + p, 'Machatzit HaShekel') : null; }],
    [new RegExp(P + 'מטה\\s+אפרים\\s+' + HPAIR, 'g'),
      function (m) { var p = pair(m[1], m[2]); return p ? linked('Mateh Efrayim ' + p, 'Mateh Efrayim') : null; }],
    // ...and those divided by section, which takes the citation's own section or else the chapter's
    [new RegExp(P + '(?:באר\\s+היטב|באה["״]ט)\\s+' + HSEC + HPAIR, 'g'),
      function (m, ctx) { var p = pair(m[2], m[3]); return p ? onSec("Ba'er Hetev on Shulchan Arukh, {sec}", "Ba'er Hetev", m[1], ctx, null, p) : null; }],
    [new RegExp(P + '(?:פתחי\\s+תשובה|פת["״]ש)\\s+' + HSEC + HPAIR, 'g'),
      function (m, ctx) { var p = pair(m[2], m[3]); return p ? onSec('Pitchei Teshuva on Shulchan Arukh, {sec}', 'Pitchei Teshuva', m[1], ctx, ['YD', 'EH', 'HM'], p) : null; }],
    [new RegExp(P + 'דרכי\\s+משה\\s+' + HSEC + HP + '(?:\\s*,\\s*' + HP + ')?', 'g'),
      function (m, ctx) { var p = pair(m[2], m[3]); return p ? onSec('Darkhei Moshe, {sec}', 'Darkhei Moshe', m[1], ctx, null, p) : null; }],
    [new RegExp(P + 'פרישה\\s+' + HSEC + HPAIR, 'g'),
      function (m, ctx) { var p = pair(m[2], m[3]); return p ? onSec('Prisha, {sec}', 'Prisha', m[1], ctx, null, p) : null; }],
    // Peri Megadim: Eshel Avraham is on Orach Chayim only; Mishbetzot Zahav on OC and YD; Siftei Da'at on YD
    [new RegExp(P + '(?:פמ["״]ג|פרי\\s+מגדים)\\s*,?\\s*' + HSEC + '(א["״]א|אשל\\s+אברהם|מ["״]ז|משבצות\\s+זהב|ש["״]ד|שפתי\\s+דעת)\\s+' + HSEC + HPAIR, 'g'),
      function (m, ctx) {
        var p = pair(m[4], m[5]); if (!p) return null;
        var part = /^א|^אשל/.test(m[2]) ? 'Eshel Avraham' : /^ש/.test(m[2]) ? "Siftei Da'at" : 'Mishbezot Zahav';
        var allowed = part === 'Eshel Avraham' ? ['OC'] : part === "Siftei Da'at" ? ['YD'] : ['OC', 'YD'];
        var s = heSec(m[1] || m[3], ctx, allowed);
        if (!s && allowed.length === 1) s = {sec: allowed[0], by: 'work'};
        if (!s) return named('The Peri Megadim’s Mishbetzot Zahav is on Orach Chayim and Yoreh De’ah, and neither this citation nor this chapter says which.');
        var r = linked('Peri Megadim on ' + SEC_EN[s.sec] + ', ' + part + ' ' + p, 'Peri Megadim'); r.sec = s.sec; r.secBy = s.by; return r;
      }]
  ];

  // Pearls' own chapters in Hebrew: "לעיל ג, ד" (this volume) and "פנה"ל כשרות יב, א" (another one)
  var PH_HE_RULES = [
    [new RegExp('(?:^|[^א-ת"״\'׳])[ו]?(?:כמבואר\\s+|ראו\\s+|ועי[\'׳]\\s+|עי[\'׳]\\s+)?(?:ל?עיל|ל?הלן)\\s+(?:פרק\\s+)?' + HPAIR, 'g'),
      function (m, ctx, page) {
        var c = num(m[1]), s = num(m[2]);
        if (!page || !c || !s || c > 40) return null;
        return {resolved: true, internal: true, ref: 'Peninei Halakhah, ' + page.vol + ' ' + c + ':' + s, work: 'Peninei Halakha'};
      }],
    [new RegExp('(?:^|[^א-ת"״\'׳])[ובל]?(?:(?:פנה["״]ל|פניני\\s+הלכה)\\s*,?\\s*(' + PH_VOL_HE_ALT + ')|(' + PH_VOL_HE_OWN + '))\\s+' + HP + '(?:\\s*,\\s*' + HP + ')?', 'g'),
      function (m) {
        var v = PH_VOL_HE[m[1] || m[2]], c = num(m[3]), s = m[4] ? num(m[4]) : 1;
        if (!v || !c || !s || c > 40) return null;
        return {resolved: true, internal: true, ref: 'Peninei Halakhah, ' + v + ' ' + c + ':' + s, work: 'Peninei Halakha'};
      }]
  ];


  /* ── English forms the grammar does not read (2026-11-16) ────────────────────────────────────────────
   * Found the same way as the Hebrew ones: every chapter of the official English and of the AI
   * translations run through find(), and the leftovers listed (tools/cite_audit.js). Every ref shape
   * below was fetched from Sefaria before it was written down (16 Nov 2026).
   *  1. EN_NORM (through normalize(), like heNormalize): Ĥ/ĥ become Ḥ/ḥ (the official English uses both);
   *     a tractate spelled another way before a folio becomes Sefaria's spelling ("Avoda Zara 5b",
   *     "Menaḥot 65b", "Rosh Ha-shana 16b"); "Arukh Ha-shulḥan", "Biur Halakha".
   *  2. EN_WORKS: the Rambam by "Hilkhot X" / "Laws of X" (with or without "Rambam"/"MT"), Tanakh in
   *     transliteration, a Mishnah, and works the grammar does not hold. A "Laws of X" after ANOTHER
   *     author ("Agur, Laws of Tzitzit 27") is not the Rambam and is left alone.
   *  3. Works Sefaria does not have are MARKED and NAMED when they carry a location. */
  function foldMT(s) {
    return String(s).replace(/[ḥĥ]/g, 'ch').replace(/[ḤĤ]/g, 'Ch').normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase().replace(/\bthe\b|\band\b|\bof\b/g, ' ').replace(/h\b/g, '').replace(/[^a-z]/g, '')
      .replace(/kh/g, 'ch').replace(/(.)\1+/g, '$1');
  }
  var FT = 'Foundations of the Torah', HD = 'Human Dispositions', FW = 'Foreign Worship and Customs of the Nations',
    PR = 'Prayer and the Priestly Blessing', TM = 'Tefillin, Mezuzah and the Torah Scroll', SH = 'Shofar, Sukkah and Lulav',
    ME = 'Scroll of Esther and Hanukkah', FI = 'Forbidden Intercourse', FF = 'Forbidden Foods', ST = "Second Tithes and Fourth Year's Fruit",
    BK = 'First Fruits and other Gifts to Priests Outside the Sanctuary', SY = 'Sabbatical Year and the Jubilee',
    MU = 'Murderer and the Preservation of Life', KW = 'Kings and Wars', RH = 'Rest on a Holiday';
  var MT_EN = {};
  [[FT, 'Yesodei Ha-Torah', 'Yesodei HaTorah', 'Foundations of the Torah', 'the Foundations of the Torah'],
    [HD, "De'ot", 'Deot', 'Dei\'ot', 'Character Traits', 'Dispositions', 'Human Dispositions', 'Ethics'],
    ['Torah Study', 'Talmud Torah', 'Torah Study'],
    [FW, 'Avoda Zara', 'Avodah Zarah', 'Avodat Kokhavim', 'Avodat Kochavim', 'Idolatry', 'Idol Worship', 'Foreign Worship'],
    ['Repentance', 'Teshuva', 'Repentance'], ['Reading the Shema', "Keri'at Shema", 'Kriat Shema', 'Keriat Shema', 'Keri’at Shema', 'Reading the Shema'],
    [PR, 'Tefilla', 'Tefila', 'Tefillah', 'Tefilla U-Nesi\'at Kapayim', 'Prayer'],
    [TM, 'Tefillin', 'Mezuza', 'Mezuzah', 'Sefer Torah', 'Tefillin U-Mezuza Ve-Sefer Torah', 'Torah Scroll', 'Mezuzah and Torah Scroll'],
    ['Fringes', 'Tzitzit', 'Fringes'], ['Blessings', 'Berakhot', 'Brakhot', 'Blessings'], ['Circumcision', 'Mila', 'Milah', 'Circumcision'],
    ['Sabbath', 'Shabbat', 'Sabbath'], ['Eruvin', 'Eruvin', 'Eiruvin'], ['Rest on the Tenth of Tishrei', "Shevitat Asor", 'Shvitat Asor'],
    [RH, 'Yom Tov', 'Shevitat Yom Tov', 'Rest on a Holiday', 'Festivals'],
    ['Leavened and Unleavened Bread', 'Ḥametz U-Matza', 'Chametz U-Matzah', 'Ḥametz', 'Chametz and Matzah', 'Leavened and Unleavened Bread'],
    [SH, 'Shofar', 'Sukka', 'Sukkah', 'Lulav', 'Shofar Ve-Sukka Ve-Lulav', 'Shofar, Sukkah and Lulav'],
    ['Sheqel Dues', 'Shekalim'], ['Sanctification of the New Month', 'Kiddush Ha-ḥodesh', 'Kiddush HaChodesh', 'Sanctification of the Month', 'Sanctification of the New Month'],
    ['Fasts', "Ta'aniyot", 'Taaniyot', 'Fasts', 'Fast Days'], [ME, 'Megilla', 'Megillah', 'Ḥanuka', 'Chanukah', 'Megilla Ve-Ḥanuka', 'Megillah and Chanukah'],
    ['Marriage', 'Ishut', 'Marriage'], ['Divorce', 'Gerushin', 'Divorce'], ['Levirate Marriage and Release', 'Yibum Ve-Ḥalitza', 'Yibbum'],
    ['Virgin Maiden', "Na'ara Betula"], ['Woman Suspected of Infidelity', 'Sota', 'Sotah'],
    [FI, "Issurei Bi'ah", "Issurei Bi'a", 'Isurei Biah', 'Forbidden Relations', 'Forbidden Sexual Relations', 'Sexual Prohibitions', 'Forbidden Intercourse', 'Prohibited Relations', 'Issurê Biá'],
    [FF, "Ma'akhalot Asurot", "Ma'akhalot Assurot", 'Maachalot Asurot', 'Forbidden Foods', 'Forbidden Food'],
    ['Ritual Slaughter', 'Sheḥita', 'Shechita', 'Ritual Slaughter', 'Slaughter'], ['Oaths', "Shevu'ot", 'Oaths'], ['Vows', 'Nedarim', 'Vows'],
    ['Nazariteship', 'Nezirut'], ['Appraisals and Devoted Property', 'Arakhin Va-Ḥaramin'],
    ['Diverse Species', "Kil'ayim", 'Kilayim', 'Diverse Species', 'Mixed Species'], ['Gifts to the Poor', 'Matanot Aniyim', 'Matnot Aniyim', 'Gifts to the Poor', 'Gifts to the Needy'],
    ['Heave Offerings', 'Terumot', 'Heave Offerings'], ['Tithes', "Ma'aser", "Ma'asrot", 'Maaser', 'Tithes'],
    [ST, "Ma'aser Sheni", 'Maaser Sheni', "Ma'aser Sheni Ve-Neta Revai", 'Neta Revai', 'Second Tithe', 'Second Tithes'],
    [BK, 'Bikkurim', 'Bikurim', 'First Fruits'], [SY, 'Shemita Ve-Yovel', 'Shemitta Ve-Yovel', 'Shmita Ve-Yovel', 'Shemita', 'Shemitah', 'Sabbatical Year', 'Sabbatical Year and the Jubilee'],
    ['The Chosen Temple', 'Beit Ha-beḥira', 'Beit HaBechirah', 'The Chosen Temple', 'Chosen Temple'],
    ['Vessels of the Sanctuary and Those Who Serve Therein', 'Klei Ha-Mikdash'], ['Admission into the Sanctuary', "Bi'at Ha-Mikdash"],
    ['Things Forbidden on the Altar', "Issurei Mizbe'aḥ", 'Issurei Mizbeach'], ['Sacrificial Procedure', "Ma'aseh Ha-Korbanot"],
    ['Daily Offerings and Additional Offerings', 'Temidin U-Musafin'], ['Sacrifices Rendered Unfit', 'Pesulei Ha-Mukdashin'],
    ['Service on the Day of Atonement', 'Avodat Yom Ha-Kippurim'], ['Trespass', "Me'ila"], ['Paschal Offering', 'Korban Pesaḥ'],
    ['Festival Offering', 'Ḥagiga'], ['Firstlings', 'Bekhorot'], ['Offerings for Unintentional Transgressions', 'Shegagot'],
    ['Substitution', 'Temura'], ['Defilement by a Corpse', "Tum'at Met"], ['Red Heifer', 'Para Aduma'], ['Immersion Pools', "Mikva'ot", 'Mikvaot', 'Immersion Pools'],
    ['Vessels', 'Kelim'], ['Damages to Property', 'Nizkei Mamon'], ['Theft', 'Geneiva', 'Theft'], ['Robbery and Lost Property', "Gezeila Va-Aveida", 'Gzeila Va-Aveida'],
    ['One Who Injures a Person or Property', 'Ḥovel U-Mazik'], [MU, "Rotze'aḥ U-Shemirat Ha-Nefesh", "Rotze'aḥ", 'Rotzeach', 'Murderer'],
    ['Sales', 'Mekhira'], ['Ownerless Property and Gifts', 'Zekhiya U-Matana'], ['Neighbors', 'Shekhenim'], ['Agents and Partners', 'Sheluḥin Ve-Shutafin', 'Sheluḥin'],
    ['Slaves', 'Avadim', 'Slaves'], ['Hiring', 'Sekhirut'], ['Borrowing and Deposit', "She'ela U-Fikadon"], ['Creditor and Debtor', 'Malveh Ve-Loveh', 'Malve Ve-Love'],
    ['Plaintiff and Defendant', "To'en Ve-Nit'an"], ['Inheritances', 'Naḥalot'], ['The Sanhedrin and the Penalties within Their Jurisdiction', 'Sanhedrin'],
    ['Testimony', 'Edut', 'Testimony'], ['Rebels', 'Mamrim', 'Rebels'], ['Mourning', 'Evel', 'Avel', 'Mourning'],
    [KW, 'Melakhim', 'Melachim', 'Melakhim U-Milḥamot', 'Melakhim U-Milḥemoteihem', 'Kings', 'Kings and Wars', 'Kings and Their Wars'],
    // the English names Peninei Halakha's translators use ("MT, Laws of Pilgrimage Offerings 1:1")
    [ST, "Ma'aser Sheni and Neta Reva'i"], ['Daily Offerings and Additional Offerings', 'Temidin and Musafin'],
    ['Firstlings', 'Firstborns'], [SY, 'Shemita and Yovel'], ['Sanctification of the New Month', 'Sanctification of the New Moon'],
    ['Festival Offering', 'Pilgrimage Offerings'], ['The Chosen Temple', 'Temple'], ['Defilement by a Corpse', 'Corpse Impurity'],
    ['Rest on the Tenth of Tishrei', 'Resting on the Tenth', 'Observing Yom Kippur'], ['Service on the Day of Atonement', 'Yom Kippur Service'],
    [FT, 'Torah Principles'], ['Damages to Property', 'Damage to Property'],
    ['Vessels of the Sanctuary and Those Who Serve Therein', "Temple's Vessels and Its Workers", 'Temple Vessels'],
    ['Offerings for Unintentional Transgressions', 'Sin and Guilt Offerings'], ['Sacrificial Procedure', 'Sacrificial Procedures'],
    ['Admission into the Sanctuary', 'Entering the Temple'], ['Nazariteship', 'Nazirism'], [FI, 'Prohibited Sexual Relations'],
    ['Other Sources of Defilement', 'Other Types of Impurity'], ['Things Forbidden on the Altar', 'Altar Prohibitions'],
    [MU, 'Murderer and Preservation of Life', 'a Murderer'], [TM, 'Torah Scrolls'],
    ['Those Who Defile Bed or Seat', 'Those Who Impart Impurity by Lying or Sitting'],
    ['Defilement of Foods', "Tum'a of Food", "Tum'at Okhalin"], ['Reading the Shema', 'Reciting Shema', 'Reciting the Shema'],
    [MU, 'Murderer and Saving Lives'], ['Robbery and Lost Property', 'Lost Objects', 'Lost Property']
  ].forEach(function (r) { r.forEach(function (k) { MT_EN[foldMT(k)] = r[0]; }); });

  // Tanakh in transliteration; the chapter must exist. Books in two parts need the part.
  var TNK_EN = {}, TNK_EN_P = {};
  [['Bereishit', 'Genesis'], ['Bereshit', 'Genesis'], ['Yehoshua', 'Joshua'], ['Shoftim', 'Judges'], ['Yirmiyahu', 'Jeremiah'],
    ['Yirmeyahu', 'Jeremiah'], ['Yirmiya', 'Jeremiah'], ['Yeḥezkel', 'Ezekiel'], ['Yechezkel', 'Ezekiel'], ['Hoshea', 'Hosea'],
    ['Yoel', 'Joel'], ['Ovadya', 'Obadiah'], ['Ovadia', 'Obadiah'], ['Ovadyah', 'Obadiah'], ['Yona', 'Jonah'], ['Mikha', 'Micah'],
    ['Micha', 'Micah'], ['Naḥum', 'Nahum'], ['Ḥavakuk', 'Habakkuk'], ['Chavakuk', 'Habakkuk'], ['Tzefanya', 'Zephaniah'],
    ['Ḥaggai', 'Haggai'], ['Ḥagai', 'Haggai'], ['Chaggai', 'Haggai'], ['Zekharya', 'Zechariah'], ['Zecharya', 'Zechariah'],
    ['Malakhi', 'Malachi'], ['Malachi', 'Malachi'], ['Tehilim', 'Psalms'], ['Iyov', 'Job'], ['Shir Ha-shirim', 'Song of Songs'],
    ['Shir HaShirim', 'Song of Songs'], ['Eikha', 'Lamentations'], ['Eicha', 'Lamentations'], ['Eikhah', 'Lamentations'],
    ['Ester', 'Esther'], ['Rut', 'Ruth'], ['Neḥemya', 'Nehemiah'], ['Nechemya', 'Nehemiah'], ['Neḥemia', 'Nehemiah'], ['Yeshaya', 'Isaiah'],
    // other spellings in the translations: Vayikrá, Bemidbar, Dvarim, Ishaiahu, Irmiahu, Yehezkel / Yéhezkel
    ['Vayikra', 'Leviticus'], ['Vaikra', 'Leviticus'], ['Bemidbar', 'Numbers'], ['Dvarim', 'Deuteronomy'], ['Yeshayahu', 'Isaiah'],
    // the Portuguese translations' Hebrew names (Yoná, Eichá, Chagai, Tehilim and the rest fold to rows above)
    ['Tsefania', 'Zephaniah'], ['Zecharia', 'Zechariah'], ['Nechemia', 'Nehemiah'], ['Nachum', 'Nahum'],
    ['Ishaiahu', 'Isaiah'], ['Ishaia', 'Isaiah'], ['Irmiahu', 'Jeremiah'], ['Irmiyahu', 'Jeremiah'], ['Yehezkel', 'Ezekiel']
  ].forEach(function (r) { var row = TANAKH_HE.filter(function (x) { return x[1] === r[1]; })[0]; TNK_EN[foldTr(r[0])] = [r[1], row[2]]; });
  [['Shmuel', 'Samuel'], ['Shemuel', 'Samuel'], ['Melakhim', 'Kings'], ['Melachim', 'Kings'], ['Divrei Ha-yamim', 'Chronicles'],
    ['Divrei HaYamim', 'Chronicles'], ['Melajim', 'Kings']].forEach(function (r) {
    var row = TANAKH_HE_PART.filter(function (x) { return x[1] === r[1]; })[0]; TNK_EN_P[foldTr(r[0])] = [r[1], row[2]];
  });
  var TNK_EN_ALT = Object.keys(TNK_EN).concat(Object.keys(TNK_EN_P)).length && [
    'Bere(?:i)?shit', 'Yehoshua', 'Shoftim', 'Yirm(?:i|e)yahu', 'Yirmiya', 'Ye(?:ḥ|ch)ezkel', 'Hoshea', 'Yoel', 'Ovad(?:y|i)ah?', 'Yon[aá]',
    'Mi(?:kh|ch)a', 'Na(?:ḥ|ch)um', '(?:Ḥ|Ch)avakuk', 'T[zs]efan[iy]a', '(?:Ḥ|Ch)agg?ai', 'Ze(?:kh|ch)ar[iy]a', 'Mala(?:kh|ch)i', 'Tehilim', 'Iyov',
    'Shir Ha-?[Ss]hirim', 'Ei(?:kh|ch)(?:ah?|á)', 'Ester', 'Rut', 'Ne(?:ḥ|ch)em(?:i?y|i)a', 'Yeshaya(?:hu)?',
    'Va[iy]ikr[aá]', 'Bemidbar', 'Dvarim', 'Ishaia(?:hu)?', 'Irmi(?:y)?ahu', 'Y[eé]h[eé]zkel'].join('|');
  var TNK_EN_P_ALT = 'She?muel|Mela(?:kh|ch|j)im|Divrei Ha-?[Yy]amim';
  var NOT_TNK_BEFORE = /(?:Beit|Bet|Devar|Benei|Bnei|Ḥazon|Hazon|Chazon|Hilkhot|Hilchot|Laws of|Rabbi|Rav|R\.|Rab(?:b?einu|enu|ênu|i)|Si[’']?ach|Siaḥ|Si[’']aḥ|Midrash|Yalkut|Sifrei|Sifr[eé]|Rabba[h]?|Zohar|Tan[ḥhc]h?uma|Mekhilta|Mejilta)[,\s]*$/;

  // the Shulchan Arukh section a citation names in English: "OḤ", "Y.D.", "Yoreh De’ah", "ḤM"...
  var EN_SECRE = '(?:(O[ḤḥHC]|O\\.[CḤ]\\.|Ora[ḥc]h? [ḤḥC]h?ay?y?im|YD|Y\\.D\\.|Yoreh De[\'’]?ah|EH|E\\.H\\.|Even Ha-?[Ee]zer|[ḤH]M|Ḥ\\.M\\.|Choshen Mishpat|Ḥoshen Mishpat)[,\\s]+)?';
  function secEn(s) {
    if (!s) return '';
    var k = s.replace(/[.\s’']/g, '').toUpperCase();
    if (/^O/.test(k)) return 'OC'; if (/^Y/.test(k)) return 'YD'; if (/^E/.test(k)) return 'EH';
    if (/^[ḤHC]/i.test(k)) return 'HM'; return '';
  }
  function enSec(mark, ctx, allowed, w) {
    var s = secEn(mark), by = 'cite';
    if (!s && ctx && ctx.secBy) { s = ctx.sec; by = ctx.secBy; }
    if (!s || (allowed && allowed.indexOf(s) < 0)) return null;
    return {sec: s, by: by};
  }
  function onSecEn(base, w, mark, ctx, allowed, loc) {
    var s = enSec(mark, ctx, allowed);
    if (!s) return named(w + ' is divided by section of the Shulchan Arukh, and neither this citation nor this chapter says which.');
    var r = linked(base.replace('{sec}', SEC_EN[s.sec]) + ' ' + loc, w); r.sec = s.sec; r.secBy = s.by; return r;
  }
  var ROMAN = ['I', 'II', 'III', 'IV'];
  var DH_PARTS = [['Part One', ['On the Creator', 'On the Purpose of Creation', 'On Mankind', 'On Human Responsibility', 'On the Spiritual Realm']],
    ['Part Two', ['On Divine Providence in General', 'On Mankind in This World', 'On Personal Providence', 'On Israel and the Nations',
      'On How Providence Works', 'On the System of Providence', 'On the Influence of the Stars', 'On Specific Modes of Providence']],
    ['Part Three', ['On the Soul and Its Activities', 'On Divine Names and Witchcraft', 'On Divine Inspiration and Prophecy',
      'On the Prophetic Experience', "On Moshe's Unique Status"]],
    ['Part Four', ['On Divine Service', 'On Torah Study', 'On Love and Fear of God', "On the Sh'ma and Its Blessings", 'On Prayer',
      'On the Daily Order of Prayer', 'On Divine Service and the Calendar', 'On Seasonal Commandments', 'On Blessings']]];
  var ENS = '[,\\s]*\\(?\\s*';                 // what may sit between a work and its location
  var NO_SEF = 'is not on Sefaria, so this is not linked.';
  var NOT_ON_SEFARIA = [
    'Levush', 'Menu[ḥh]at Ahava', "Ye[ḥh]aveh Da['’]?at", 'Yabi[\'’]?a Omer', 'Masoret Ha-?[Gg]iyur', 'Ketzot Ha-?[Ss]hul[ḥc]h?an',
    'Mishpat Kohen', "Da['’]?at Kohen", 'Ora[ḥc]h? Mishpat', "Igrot Ha-?[Rr]e['’]?a?ya", 'Seridei Esh', 'A[ḥc]hiezer',
    "Sha['’]?agat Aryeh", 'Shiyurei Berakha', 'Divrei Malkiel', 'Zera Emet', 'Amud Ha-?[Yy]emini', 'Or[ḥc]h?ot Shabbat',
    'Shul[ḥc]h?an Gavoha', "Pe['’]?at Ha-?[Ss]hul[ḥc]h?an", "Mikra['’]?ei Kodesh", 'Badei Ha-?[Ss]hul[ḥc]h?an', 'Darkhei Teshuva',
    'Bikurei Ya[\'’]?akov', 'Ziv[ḥc]h?ei Tzedek', 'Ma[ḥc]h?azik Berakha', 'Birkat Hashem', 'Sidrei Tahara', "Ketif Shevi['’]?it",
    'Aseh Lekha Rav', 'Mishpetei Eretz', 'Shevitat Ha-?[Ss]adeh', 'Erekh Ha-?[Ss]hul[ḥc]h?an', "Ma['’]?amar Mordekhai",
    'Tzava Ka-?[Hh]alakha', 'Sia[ḥc]h? Na[ḥc]h?um', 'Shul[ḥc]h?an Shlomo', 'Shevet Ha-?[Ll]evi', 'Birkei Yosef',
    'Min[ḥc]h?at Shlomo', 'Min[ḥc]h?at Yit[zs]?[ḥc]h?ak', "Sha['’]?ar Ha-?[Tt]z?iyun", 'Darkhei Tahara', 'Taharat Ha-?[Bb]ayit',
    'Mishneh Halakhot', 'Te[ḥc]h?umin',
    // the same books as the translations spell them (C7)
    'Shmirat Shab+at Kehilj?[ckj]?h?at[aá]', 'She?mirat Shab+at Ke-?[Hh]il[kcj]h?at[aá]', 'SSK(?= ch)', "Ma['’]?amar Mord[eé]?[jck]h?a[iï]",
    "As[eé](?:h|i)? Le[jkc]h?[aá] Rav", 'Masoret Ha-?[Gg]u?iy?ur', 'Mishpat Co?hen', "Da['’]?at Co?hen", "Mishpet[eé]i Er[eé]t[sz]",
    "Or Le-?[Tt]z?s?iy?[oó]n", 'Igrot Mosh[eé]'];

  var PH_VOL_EN = {};
  Object.keys(PH_VOL_HE).forEach(function (k) { PH_VOL_EN[foldMT(PH_VOL_HE[k])] = PH_VOL_HE[k]; });
  [['Simḥat Ha-Bayit U-Virkhato', "Simchat Habayit U'Virkhato"], ['Simchat HaBayit UVirchato', "Simchat Habayit U'Virkhato"],
    ['Emuna U-Mitzvoteha', 'Emunah Umitzvoteha'], ['Laws of Festivals', 'Festivals'], ['Mo’adim', 'Festivals'], ["Mo'adim", 'Festivals'],
    ['Women’s Prayer', "Women's Prayer"], ['Family Purity', 'Family Purity'], ['Taharat Ha-Mishpaḥa', 'Family Purity'],
    ['Shevi’it and Yovel', 'Shemitah and Yovel'], ["Shevi'it Ve-Yovel", 'Shemitah and Yovel'], ['Likutim I', 'Likkutim I'],
    ['Likutim II', 'Likkutim II'], ['Conversion', 'Giyur']].forEach(function (r) { PH_VOL_EN[foldMT(r[0])] = r[1]; });

  // the volume a self-citation names -> Pearls' name for it ("Mo’adim" -> Festivals, "Tefillah" -> Prayer), or '' if Pearls lacks it
  [['Tefillah', 'Prayer'], ['Tefila', 'Prayer'], ['Tefillat Nashim', "Women's Prayer"], ["Laws of Women's Prayer", "Women's Prayer"],
    ['Moadim', 'Festivals'], ["Yamim Nora'im", 'Days of Awe'], ['Yamim Noraim', 'Days of Awe'], ["Shevi'it", 'Shemitah and Yovel'],
    ['Kashrut', 'Kashrut'], ['Laws of Kashrut', 'Kashrut'], ['Zmanim', 'Zemanim'], ['Laws of Prayer', 'Prayer'],
    ["Pessa'h", 'Pesach'], ['Pessah', 'Pesach'], ['Souccot', 'Sukkot'], ['Soukkot', 'Sukkot'],
    ['Simchat Habayit', "Simchat Habayit U'Virkhato"], ['Simḥat Ha-bayit', "Simchat Habayit U'Virkhato"],
    // Hebrew names as the English and French text spell them: "Ha-am Ve-ha'aretz", "Shevi'it Ve-yovel", "Chabbat"
    ["Ha-am Ve-ha'aretz", 'The Nation and the Land'], ["Ha'am Veha'aretz", 'The Nation and the Land'], ['HaAm VeHaAretz', 'The Nation and the Land'],
    ["Shevi'it Ve-yovel", 'Shemitah and Yovel'], ["Chevi'it veYovel", 'Shemitah and Yovel'], ['Sheviit veYovel', 'Shemitah and Yovel'],
    ['Chabbat', 'Shabbat'],
    // the volume's name translated, as the AI translations write it ("Peninei Halakha: “O Povo e a Terra” 2:5")
    ['O Povo e a Terra', 'The Nation and the Land'], ['El Pueblo y la Tierra', 'The Nation and the Land'], ['Le Peuple et la Terre', 'The Nation and the Land'],
    // Spanish and Portuguese spellings ("Peninei Halajá Tefilá 12:6", "Berajot", "Pésaj")
    ['Tefila', 'Prayer'], ['Berajot', 'Berakhot'], ['Pesaj', 'Pesach'], ['Sucot', 'Sukkot'], ['Iamim Noraim', 'Days of Awe'],
    ['Emuna uMitzvoteiha', 'Emunah Umitzvoteha'], ['Emuna uMitsvoteha', 'Emunah Umitzvoteha'], ['Emuna uMitzvoteha', 'Emunah Umitzvoteha'],
    ['Simchat HaBait UVirchato', "Simchat Habayit U'Virkhato"], ['Simjat HaBait UVirjato', "Simchat Habayit U'Virkhato"],
    // one name for each book in our translations (tools/creep.py checks them): the French titles, the Hebrew names in Portuguese and Spanish
    ['Prière', 'Prayer'], ['Prière des femmes', "Women's Prayer"], ['La nation et la terre', 'The Nation and the Land'], ['Famille', 'Family'],
    ['Fêtes', 'Festivals'], ["Sim'hat Habayit Ouvirkhato", "Simchat Habayit U'Virkhato"], ['Jours redoutables', 'Days of Awe'],
    ["Chévi'it et Yovel", 'Shemitah and Yovel'], ['Cacheroute', 'Kashrut'], ["Taharat hamichpa'ha", 'Family Purity'], ['Guiyour', 'Giyur'],
    ['La émouna et ses mitsvot', 'Emunah Umitzvoteha'], ['Pessach', 'Pesach'], ['HaAm VeHaArets', 'The Nation and the Land'],
    ['Mishpachá', 'Family'], ['Mishpajá', 'Family'], ['Guiur', 'Giyur'],
    ['Taharat Hamishpaja', 'Family Purity'], ['Taharat Hamishpacha', 'Family Purity'], ['Tefilat Hanashim', "Women's Prayer"]].forEach(function (r) { PH_VOL_EN[foldMT(r[0])] = r[1]; });
  var PH_TITLES = {}; Object.keys(PH_VOL_HE).forEach(function (k) { PH_TITLES[PH_VOL_HE[k]] = 1; });
  // the numbered collections, matched apart because folding would make "I" and "II" one word
  var PH_PARTS = {'likutim': ['Likkutim I', 'Likkutim II'], 'likkutim': ['Likkutim I', 'Likkutim II'], 'likoutim': ['Likkutim I', 'Likkutim II'],
    'collected essays': ['Likkutim I', 'Likkutim II']};
  function phVol(vol) {
    var v = String(vol).trim().replace(/^[“"]|[”"]$/g, '').replace(/’/g, "'").replace(/,$/, '');
    if (PH_TITLES[v]) return v;
    var p = /^(.*?)\s+(I{1,3})$/.exec(v);
    if (p) { var set = PH_PARTS[p[1].toLowerCase()]; return set ? set[p[2].length - 1] || '' : ''; }
    return PH_VOL_EN[foldMT(v)] || '';
  }

  /* ── Works found by the full sweep of 16 Dec 2026 (tools/cite_audit.js, every language) ───────────────
   * Each row is a work Sefaria has, with every spelling the texts use (English, Spanish, Portuguese,
   * French) and its Hebrew name. A name is matched by its folded form (gfold: no accents, ḥ/ch/kh/j alike,
   * ts/tz/z alike, doubled letters once), so "Netiv Ha-avoda", "Netiv HaAvodah" and "Netiv HaAvodá" are
   * one name. A citation is linked only when its numbers fall inside the work's shape on Sefaria
   * (WORKS_BOUNDS, made by tools/make_cite_works.mjs from /api/shape).
   * Row: [spellings, Hebrew names, Sefaria title | {part or section: title}, options]
   *  - a title: "N" is siman/chapter N, "N:M" is chapter N, section M.
   *  - {1: …, 2: …}: "N:M", "part N, M", "Gate II, M", "ח"ב, M" is part N, item M.
   *  - {OC: …, YD: …, EH: …, CM: …}: linked only when the citation names its section.
   *  - options: pre (must stand within 50 letters before), maharal (the Maharal's book, not the Mishnah
   *    commentary of the same name: needs "Maharal" before it or "ch." in front of the number). */
  function gfold(s) {
    return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/['’‘ʿʾ`´]/g, '')
      .split(/[^a-z]+/).map(function (w) {
        return w.replace(/ch|kh|j/g, 'h').replace(/ou/g, 'u').replace(/t[sz]|z/g, 'z').replace(/y/g, 'i').replace(/c/g, 'k')
          .replace(/q/g, 'k').replace(/ph/g, 'f').replace(/w/g, 'v').replace(/(.)\1+/g, '$1').replace(/(.)h$/, '$1');
      }).join('').replace(/(.)\1+/g, '$1');
  }
  var NETIV = "Netivot Olam, Netiv ";
  var GEN_WORKS = [
    [['Netiv HaAvodah', 'Netiv Ha-avoda', 'Netiv HaAvodá', 'Netiv Haavoda'], ['נתיב העבודה'], NETIV + "Ha'Avodah"],
    [['Netiv HaTorah', 'Netiv Ha-Torah', 'Netiv HaTorá'], ['נתיב התורה'], NETIV + 'Hatorah'],
    [["Netiv Ahavat HaRe'a", "Netiv Ahavat Re'a", 'Netiv Ahavat Reia', "Netiv Ahavat Ha-Re'a"], [], NETIV + 'Ahavat Reia'],
    [['Netiv HaTeshuvah', 'Netiv Ha-teshuva'], ['נתיב התשובה'], NETIV + 'Hatshuva'],
    [['Netiv HaLashon', 'Netiv Ha-lashon'], ['נתיב הלשון'], NETIV + 'Halashon'],
    [['Netiv HaAnavah', 'Netiv Ha-anava'], ['נתיב הענוה', 'נתיב הענווה'], NETIV + 'Haanava'],
    [['Netiv Yirat Hashem'], ['נתיב יראת השם', "נתיב יראת ה'"], NETIV + 'Yirat Hashem'],
    [['Netiv HaTzedakah', 'Netiv Ha-tzedaka'], ['נתיב הצדקה'], NETIV + 'Hatzdaka'],
    [['Netiv Gemilut Chasadim', 'Netiv Gemilut Ḥasadim'], ['נתיב גמילות חסדים'], NETIV + 'Gmilut Chasadim'],
    [['Netiv HaEmet', 'Netiv Ha-emet'], ['נתיב האמת'], NETIV + 'Haemet'],
    [['Netiv HaShalom', 'Netiv Ha-shalom'], ['נתיב השלום'], NETIV + 'Hashalom'],
    [['Netiv HaBitachon', 'Netiv Ha-bitaḥon'], ['נתיב הבטחון', 'נתיב הביטחון'], NETIV + 'Habitachon'],
    [['Sefer HaIkkarim', 'Sefer Ha-ikkarim', 'Sefer Ha-ikarim', 'HaIkkarim', 'Ha-ikkarim', 'Ha-ikarim', 'Séfer Ha-Ikarim'], ['ספר העיקרים', 'העיקרים'],
      {1: 'Sefer HaIkkarim, Maamar 1', 2: 'Sefer HaIkkarim, Maamar 2', 3: 'Sefer HaIkkarim, Maamar 3', 4: 'Sefer HaIkkarim, Maamar 4'}],
    [['Sefer Chasidim', 'Sefer Chassidim', 'Sefer Ḥasidim', 'Sefer Hasidim', 'Sefer Jasidim', 'Séfer Hassidim', 'Séfer ‘Hassidim'], ['ספר חסידים'], 'Sefer Chasidim'],
    [['Tzidkat HaTzadik', 'Tzidkat Ha-tzadik', 'Tzidkat Ha-tzaddik', 'Tsidkat HaTsadik'], ['צדקת הצדיק'], 'Tzidkat HaTzadik'],
    [['Nefesh HaChayim', 'Nefesh HaChaim', 'Nefesh Ha-ḥayim', 'Nefesh HaJaim', 'Nefesh HaHaïm'], ['נפש החיים'],
      {1: 'Nefesh HaChayim, Gate I', 2: 'Nefesh HaChayim, Gate II', 3: 'Nefesh HaChayim, Gate III', 4: 'Nefesh HaChayim, Gate IV'}],
    [['Halakhot Ketanot', 'Halachot Ketanot', 'Halajot Ketanot'], ['הלכות קטנות'], {1: 'Halakhot Ketanot, Part I', 2: 'Halakhot Ketanot, Part II'}],
    [['Tashbetz Katan', 'Tashbets Katan'], ['תשב"ץ קטן', 'תשב״ץ קטן'], 'Tashbetz Katan'],
    [['Pirkei DeRabbi Eliezer', 'Pirkei de-Rabbi Eliezer', 'Pirkei DeRabí Eliezer', 'Pirqé de-Rabbi Eliézer'], ['פרקי דרבי אליעזר', 'פרקי דר"א', 'פרקי דר״א', 'פדר"א', 'פדר״א'], 'Pirkei DeRabbi Eliezer'],
    [['Tiferet Yisrael', 'Tiferet Israel'], ['תפארת ישראל'], 'Tiferet Yisrael', {maharal: 1}],
    [['Netzach Yisrael', 'Netzaḥ Yisrael', 'Netsaj Israel'], ['נצח ישראל'], 'Netzach Yisrael'],
    [['Avkat Rokhel', 'Avkat Rochel', 'Avkat Rojel'], ['אבקת רוכל', 'אבקת רכל'], 'Avkat Rokhel'],
    [['Nishmat Adam'], ['נשמת אדם'], 'Nishmat Adam'],
    [['Orot HaTorah', 'Orot Ha-Torah', 'Orot HaTorá'], ['אורות התורה'], 'Orot HaTorah'],
    [['Chakham Tzvi', 'Ḥakham Tzvi', 'Jajam Tzvi', 'Jajam Tsví', 'Hakham Tsvi'], ['חכם צבי'], 'Chakham Tzvi'],
    [['Lishkat HaSofer', 'Lishkat Ha-sofer'], ['לשכת הסופר'], 'Lishkat HaSofer'],
    [['Resisei Layla', 'Resisei Laila', 'Ressissei Laïla'], ['רסיסי לילה'], 'Resisei Layla'],
    [['Tanna DeVei Eliyahu Rabbah', 'Tanna De-vei Eliyahu Rabba', 'Tana Devei Eliyahu Rabá'], ['תנא דבי אליהו רבה'], 'Tanna DeBei Eliyahu Rabbah'],
    [['Derashot HaRan', 'Derashot Ha-Ran', 'Drashot HaRan', 'Derashot HaRán'], ['דרשות הר"ן', 'דרשות הר״ן'], 'Derashot HaRan'],
    [['Mahari Bruna', 'Maharí Bruna'], ['מהר"י ברונא', 'מהר״י ברונא'], 'Mahari Bruna'],
    [['Tractate Soferim', 'Masekhet Soferim', 'Masekhet Sofrim', 'Masechet Sofrim', 'Masejet Sofrim', 'Massekhet Sofrim', 'Soferim', 'Sofrim'], ['מסכת סופרים', 'מס\' סופרים'], 'Tractate Soferim',
      // Kin'at Soferim (R. Shlomo Kluger), Divrei Soferim (R. Tzadok) and the Ḥida's Kisse Raḥamim on it are other books
      {not: /(?:Kin['’]?at|Divr[eêé]i?|Kiss?[eéê]\s+Ra\S+[^()]{0,25})\s*$/}],
    [["Da'at Tevunot", 'Daat Tevunot'], ['דעת תבונות'], "Da'at Tevunot"],
    [['Rashbash', 'Teshuvot HaRashbash', 'Responsa Rashbash'], ['רשב"ש', 'רשב״ש'], 'Teshuvot HaRashbash'],
    [['Kuntres Acharon', 'Kuntres Aḥaron', 'Kuntrés Ajaron', 'Kountres Aḥaron'], [], 'Shabbat HaAretz, Kuntres Acharon', {pre: /Shab+at Ha-?Ar[eé]t[sz]/}],
    [['Hilkhot Talmud Torah', 'Hilchot Talmud Torah', 'Hilkhot Talmud Torá', 'Hiljot Talmud Torá'], [], 'Hilkhot Talmud Torah', {pre: /(?:Arukh|Aruj|Aroukh|Aruch) Ha-?[Rr]av|Admor Ha-?[Zz]aken|Alter Rebbe/}],
    [['HaElef Lekha Shlomo', 'Ha-elef Lekha Shlomo', 'HaElef Lecha Shlomo', 'HaElef Lejá Shlomó'], ['האלף לך שלמה'],
      {OC: 'HaElef Lekha Shlomo, Orach Chayim', YD: 'HaElef Lekha Shlomo, Yoreh Deah', EH: 'HaElef Lekha Shlomo, Even HaEzer', CM: 'HaElef Lekha Shlomo, Choshen Mishpat'}],
    // Sefaria numbers the Maharik's responsa like the printed shorashim up to 148 (75, 88, 115, 148 read against the
    // passages); from about 150 it runs two behind (cited 166, 167, 177 are its 164, 165, 175), so only 1-148 is linked
    [['Maharik', 'Teshuvot Maharik', 'Responsa Maharik', 'Maharíq'], ['מהרי"ק', 'מהרי״ק'], 'Teshuvot Maharik', {max: 148}],
    [['Chokhmat Adam', 'Chochmat Adam', 'Ḥokhmat Adam', 'Ĥokhmat Adam', 'Hokhmat Adam', 'Jojmat Adam', "’Hokhmat Adam"], ['חכמת אדם', 'חכ"א', 'חכ״א'], 'Chokhmat Adam'],
    [['Mateh Efrayim', 'Mateh Efraim', 'Maté Efraim', 'Mate Efraim', 'Maté Éfraïm', 'Mateh Ephraim'], ['מטה אפרים'], 'Mateh Efrayim'],
    // Rav Aḥai's She'iltot by number; the Netziv's Ha'amek She'ela on them is another book
    [["She'iltot", 'She’iltot', 'Sheiltot', "She'iltot de-Rav Aḥai", 'Sheiltot DeRav Ajai'], ['שאילתות', 'שאילתות דרב אחאי'], "Sheiltot d'Rav Achai Gaon",
      {not: /(?:Netziv|Netsiv|Ha-?['’]?amek|Haamek|העמק|נצי["״]ב)[^()]{0,25}$/}],
    // the Maharil's responsa only where the text says so; his Minhagim and the New Responsa are numbered otherwise
    [['Maharil'], [], 'Teshuvot Maharil', {pre: /(?:Responsa|Respuestas|R[ée]ponses|Responsas?|Teshuvot|Shu["”]?t)\s+(?:(?:of|del|de|do|des|du)\s+)?(?:(?:the|el|le|les|o|os)\s+)?$/i,
      not: /(?:New|Nuevas|Novas|Nouvelles)\s+(?:Responsa|Respuestas|R[ée]ponses|Responsas?)\s+(?:(?:of|del|de|do|des|du)\s+)?(?:(?:the|el|le|les|o|os)\s+)?$/i}]
  ];
  // spellings in the other languages of works the rules above already read, rewritten to the house form
  var GEN_ALIAS = [
    ['Kuzari', ['Kuzarí', 'Kouzari', 'Cuzari', 'Kuzarí']],
    ['Moreh Nevukhim', ['Moré Nevujim', 'Moré Nevukhim', 'Moré Nevuchim', 'Moreh Nevuchim', 'Moré Névoukhim']],
    ['Havot Yair', ['Havot Yaïr', 'Javot Yaír', 'Javot Yair', 'Ḥavot Yair', 'Chavot Yair']],
    ['Minchat Chinukh', ['Minjat Jinuj', 'Minchat Chinuch', 'Minḥat Jinuj', 'Minḥat Ḥinukh', 'Min\'hat \'Hinoukh']],
    ['Sefer Ha-ḥinukh', ['Sefer HaChinuch', 'Sefer HaJinuj', 'Séfer Ha-’Hinoukh', 'Sefer HaChinukh', 'Séfer HaHinoukh', 'Chinuch', 'Jinuj', 'Hinoukh', 'Ḥinukh']],
    ['Binyan Tziyon', ['Binyan Tsion', 'Binyán Tzión', 'Binián Tzión', 'Binyan Tsiyon', 'Binyan Tzion']],
    ["Melamed Leho'il", ['Melamed LeHoíl', 'Melamed LeHoil', 'Melamed Lehoil', "Melamed Le-ho'il"]],
    ['Or Zarua', ['Or Zarúa', 'Or Zaroua', "Or Zarua'"]],
    ['Keset HaSofer', ['Kessat Ha-Sofer', 'Késet HaSofer', 'Kesset Ha-Sofer', 'Keset Ha-sofer', 'Kesset HaSofer']],
    ['Shmonah Kevatzim', ['Shmoná Kvatzim', 'Shmoná Kvatsim', 'Shemona Kevatzim', 'Shmona Kevatzim', 'Shemoneh Kevatzim']],
    ['Sefer Yereim', ['Yereím', 'Yéréim', 'Yéré’im', 'Yere’im', 'Sefer Yereím']],
    ['Kol Bo', ['Kolbo', 'Kol Bó']],
    ['Terumat HaDeshen', ['Terumat Hadeshen', 'Terumat Ha-Deshen', 'Teroumat Hadéchen', 'Terumat HaDéshen']],
    ["She'ilat Ya'avetz", ['Sheilat Yaavetz', 'Sheilat Yavetz', 'Sheilat Iaavetz', 'Shéilat Yaavets', "Sh'eilat Ya'avetz"]],
    ['Avot DeRabbi Natan', ['Avot de-Rabbi Natan', 'Avot de-Rabí Natán', 'Avot DeRabí Natán', 'Avot deRabi Natan', 'Avot de-Rabbi Nathan']],
    ["Sha'arei Teshuva", ['Shaarei Teshuvá', 'Sha’arei Teshuvá', 'Shaarei Teshuva', 'Chaaré Techouva']],
    ['Shabbat HaAretz', ['Shabat HaAretz', 'Shabat HaArets', 'Shabbat Ha-Arets', 'Shabbat HaArets', 'Shabbat Ha-Aretz']],
    ['Beur Halakha', ['Biur Halajá', 'Bi’ur Halakha', 'Bi’ur Halachah', 'Biur Halakha', 'Biur Halacha', 'Beur Halajá', 'Biour Halakha']],
    ['Aruch HaShulchan', ['Aruj Hashulján', 'Aruj HaShulján', 'Arukh Ha-Shoulḥan', 'Aroukh Hachoul’han', 'Arukh Ha-shulḥan', 'Arukh HaShulchan']],
    ['Beit Yosef', ['Beit Iosef', 'Beit Yossef', 'Bet Yosef']],
    ['Bach', ['Baj', 'Ba’h']],
    ['Kaf HaChaim', ['Kaf Ha Jaím', 'Kaf HaHaïm', 'Kaf HaHayim', 'Kaf HaJaím', 'Kaf Ha-ḥayim', 'Kaf Ha-ḥaim']],
    ['Darkhei Moshe', ['Darkei Moshé', 'Darkei Moshe', 'Darchei Moshe', 'Darké Moché']],
    ['Chayei Adam', ['Jaiei Adam', 'Jayei Adam', 'Ḥayei Adam', 'Hayé Adam', '’Hayé Adam']],
    ['Shakh', ['Shach', 'Shaj', 'Chakh']],
    ['Tashbetz', ['Tashbets', 'Tachbets']]
  ];
  var GEN_BY = {}, GEN_AL = {};
  GEN_WORKS.forEach(function (w) { w[0].forEach(function (n) { GEN_BY[gfold(n)] = w; }); });
  GEN_ALIAS.forEach(function (a) { a[1].concat([a[0]]).forEach(function (n) { if (!GEN_BY[gfold(n)]) GEN_AL[gfold(n)] = a[0]; }); });
  // CITE-WORKS (made by tools/make_cite_works.mjs from Sefaria's /api/shape, 2026-12-20)
  var WORKS_BOUNDS = {"Netivot Olam, Netiv Ha'Avodah":"4.4.4.2.4.11.6.3.4.4.7.5.5.3.7.6.10.15.1","Netivot Olam, Netiv Hatorah":"33.10.22.40.15.18.23.25.22.20.17.18.16.31.48.17.13.14","Netivot Olam, Netiv Ahavat Reia":"10.9.4","Netivot Olam, Netiv Hatshuva":"20.22.14.20.22.24.14.37","Netivot Olam, Netiv Halashon":"7.3.3.4.3.3.7.4.19.2.2","Netivot Olam, Netiv Haanava":"6.3.8.3.2.3.6.3","Netivot Olam, Netiv Yirat Hashem":"8.4.9.5.5.2","Netivot Olam, Netiv Hatzdaka":"2.5.7.12.4.7","Netivot Olam, Netiv Gmilut Chasadim":"13.6.6.11.9","Netivot Olam, Netiv Haemet":"11.3.6","Netivot Olam, Netiv Hashalom":"8.10.4","Netivot Olam, Netiv Habitachon":"9","Sefer HaIkkarim, Maamar 1":"5.9.10.10.3.5.3.17.4.4.20.2.4.7.11.7.11.14.4.5.4.3.8.11.5.8","Sefer HaIkkarim, Maamar 2":"7.5.10.4.8.8.5.10.4.5.11.6.14.11.7.4.8.8.3.7.10.7.10.13.14.10.10.13.9.9.19","Sefer HaIkkarim, Maamar 3":"12.10.9.7.11.5.8.11.10.18.10.6.7.11.10.13.6.15.17.9.3.5.7.8.29.11.7.11.12.12.7.6.10.6.12.8.23","Sefer HaIkkarim, Maamar 4":"6.4.10.10.12.4.8.12.6.13.9.12.33.7.7.9.10.12.13.7.11.13.13.4.16.20.8.8.16.18.10.6.13.3.18.9.10.11.5.8.25.18.9.3.9.9.10.6.5.14.17","Sefer Chasidim":"1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.3.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.2.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1","Tzidkat HaTzadik":"3.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.4","Nefesh HaChayim, Gate I":"4.11.7.23.16.42.6.13.8.8.7.17.16.12.14.14.8.10.14.13.9.11","Nefesh HaChayim, Gate II":"11.10.9.16.14.18.15.4.7.8.14.9.7.16.5.20.11.7","Nefesh HaChayim, Gate III":"9.14.8.10.8.7.9.8.14.10.15.11.9.9","Nefesh HaChayim, Gate IV":"11.6.7.5.11.5.3.5.4.11.15.4.5.8.9.11.12.10.5.7.9.13.9.9.6.7.9.14.9.12.13.17.6.11","Halakhot Ketanot, Part I":"6.2.2.11.3.3.1.2.4.5.2.2.2.2.3.2.2.2.2.2.2.2.3.2.2.2.2.2.2.2.2.2.2.2.2.3.2.2.2.2.2.2.2.7.2.2.3.2.2.3.2.2.7.3.3.2.2.2.2.2.3.3.2.5.2.6.17.2.2.3.2.2.2.2.2.2.2.3.2.2.2.2.5.2.2.5.2.2.2.2.2.2.3.2.2.3.4.2.2.2.7.2.7.2.1.2.2.2.2.2.2.2.2.2.2.2.2.2.2.2.2.2.2.2.2.2.2.3.2.2.2.2.2.2.1.2.3.2.4.2.2.3.3.2.3.4.1.2.2.2.2.2.2.6.2.2.1.2.2.2.2.9.2.3.2.3.2.2.2.2.2.2.2.2.2.2.2.2.2.2.2.3.2.2.2.2.2.2.3.2.2.2.1.2.1.1.1.1.2.2.2.2.2.2.2.2.2.2.2.1.3.5.1.2.2.2.1.2.2.2.2.2.4.2.3.2.2.3.2.2.4.3.2.2.2.2.2.2.2.4.2.3.2.2.2.2.2.2.2.2.2.2.2.2.6.2.2.2.2.3.2.2.2.2.2.2.1.2.2.1.2.2.2.2.2.2.4.1.2.2.2.4.9.4.2.2.1.1.1.2.2.2.9.2.3","Halakhot Ketanot, Part II":"7.2.2.2.3.2.2.3.0.1.2.2.3.5.0.0.2.2.2.2.2.2.2.2.2.2.2.2.2.2.3.0.2.2.2.1.2.2.2.2.2.1.2.2.2.3.0.3.2.2.2.2.2.2.2.2.2.2.2.2.2.2.1.0.2.0.0.1.1.2.3.1.1.1.1.2.1.1.2.2.2.2.2.2.2.1.2.2.2.1.2.2.2.2.2.2.2.2.2.2.4.3.0.1.1.2.1.6.2.2.1.2.1.1.2.2.2.2.2.2.2.2.2.2.2.2.0.2.2.2.2.0.0.2.4.0.2.1.10.1.1.1.6.0.0.3.2.1.2.1.2.2.2.15.1.2.1.2.2.2.3.1.2.2.1.2.2.2.5.4.2.2.2.2.2.2.1.2.2.1.2.1.3.1.2.2.2.2.1.2.2.1.1.2.1.3.2.0.0.2.3.0.0.2.1.2.2.2.1.2.2.1.2.1.3.1.1.2.2.2.2.2.2.1.2.2.2.2.2.1.2.1.2.2.0.2.2.2.2.1.2.2.1.2.2.2.2.2.2.0.2.2.1.2.2.1.2.2.2.2.2.0.2.2.2.0.2.0.0.0.2.2.1.2.3.3.2.1.1.2.0.2.0.1.0.6.0.3.2.0.0.8.0.0.0.0.1.2.2.2.2.2.0.0.0.2.3.2.0.0.2.0.2.4.2.1.1.3","Tashbetz Katan":"3.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.2.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.3.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.2.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.3.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.5.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.2.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.2.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.3.1.1.1.1.2.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.2.1.1.1.1.1.49.1.12.3.1.1.2.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.2.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.2.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.2.1.1.4.1.1.1.1.1.1.1.1.1.1.1.2.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.2.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1","Pirkei DeRabbi Eliezer":"3.5.13.7.5.12.13.10.8.10.20.12.7.8.5.16.16.13.15.9.10.9.14.12.11.9.7.10.18.13.14.16.17.15.9.24.9.26.16.11.17.16.12.12.13.13.11.21.13.12.13.10.10.6","Tiferet Yisrael":"17.8.15.17.9.18.14.8.15.15.16.16.15.10.7.24.11.12.9.15.13.9.11.16.20.19.14.12.8.13.16.12.15.11.17.12.35.31.17.32.18.3.20.11.11.14.15.24.10.13.10.12.7.10.6.29.13.8.11.11.8.18.16.15.7.25.21.14.11.19","Netzach Yisrael":"8.13.17.10.69.18.41.21.19.25.40.6.24.24.17.13.25.18.18.9.11.28.25.16.23.16.7.10.12.8.20.17.10.12.13.11.6.5.10.12.5.16.9.13.9.17.7.8.8.6.11.7.10.8.16.13.20.10.24.14.8.14.6","Avkat Rokhel":"4.11.7.10.14.10.5.3.3.21.3.4.12.9.10.14.9.13.21.11.2.7.8.11.8.3.25.7.3.2.2.1.3.1.7.14.5.1.2.1.3.2.4.2.2.4.38.2.4.9.2.9.5.2.11.9.3.3.3.8.13.4.4.2.6.4.5.7.4.16.13.8.8.8.8.4.9.9.2.33.16.6.7.7.14.4.20.19.20.3.4.7.3.6.2.7.2.7.4.9.3.3.6.3.3.2.5.6.6.17.2.6.2.6.6.11.4.3.9.2.15.13.6.6.4.11.3.4.5.3.6.1.7.10.1.6.6.5.17.13.2.3.12.6.9.4.19.4.3.22.5.2.7.6.7.4.2.13.7.6.3.6.9.2.3.12.2.7.5.2.2.1.2.2.3.3.4.4.53.4.66.7.8.7.5.6.2.14.1.6.6.13.2.6.15.1.8.3.3.12.12.8.10.6.3.24.6.22.1.17.3.9.14.2.53.15.7","Nishmat Adam":"0.0.9.1.14.1.0.0.5.0.3.1.4.3.3.0.0.0.0.2.0.0.0.4.3.2.1.7.1.0.5.3.0.1.0.3.1.0.1.5.1.0.0.1.1.1.5.2.0.6.10.1.2.5.1.1.0.3.1.0.0.0.2.1.1.0.0.3","Orot HaTorah":"3.7.9.5.4.16.8.6.13.17.10.7.8","Chakham Tzvi":"5.2.7.5.5.3.1.1.4.3.2.2.5.3.3.2.3.4.4.2.3.3.2.3.2.5.1.3.1.1.5.4.2.1.1.3.3.4.6.3.19.3.2.5.5.5.1.2.1.1.1.1.4.3.2.3.4.2.2.2.7.3.2.2.2.3.3.3.3.3.1.2.4.4.1.3.7.2.1.2.1.3.3.2.3.3.1.1.1.1.1.1.1.1.5.3.2.1.2.1.2.2.2.4.2.1.1.3.1.2.2.2.1.3.5.4.3.1.1.2.1.1.1.6.1.3.2.1.1.2.2.2.1.3.3.1.1.1.1.2.3.2.2.2.1.4.2.2.2.5.1.1.1.1.1.1.1.1.1.1.2.1.1.1.1.2.3.1.2","Lishkat HaSofer":"10.14.6.7.28.1.9.14.14.14.28.12.10.7.6.9.4.5.6.6.8.3.3.4.8.4.6.7","Resisei Layla":"1.1.1.1.1.2.1.3.1.2.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.2.1.1.1.1.1.2.2.1.1.1.2.1.1.1.2.4.1.3.4.5.2.2.3.9.5.12.8.28.4.7","Tanna DeBei Eliyahu Rabbah":"3.1.1.1.1.1.1.1.1.2.25.1.1.2.2.1.1.10.1.2.2.1.2.1.1.2.2.1.2.5.3","Derashot HaRan":"54.53.31.32.62.30.43.49.38.32.50.40","Mahari Bruna":"0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.4","Tractate Soferim":"14.11.16.9.18.9.4.2.11.7.6.12.14.20.10.12.11.8.12.12.9","Da'at Tevunot":"1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.2.1.1.1.1.1.4.1.1.1.1.1.1.1.1.1.3.1.11.1.2.1.15.1.1.1.4.1.5.1.5.1.1.1.3.1.2.1.4.1.4.1.1.1.1.1.1.1.1.1.1.1.1.1.7.1.1.1.1.1.8.1.6.1.1.1.1.1.1.1.9.1.1.1.1.1.1.1.2.1.1.1.2.1.2.1.1.1.1.1.1.1.1.1.1.1.2.1.6.1.8.1.2.1.1.1.9.1.13.1.3.1.9.1.4.1.5.1.1.1.3.1.4.1.9.1.1.1.9.1.2.1.2.1.8.1.5.1.6.1.16.1.13.1.1.1.1.1.5.1.4.1.10.1.1.1.3.1.1.1.1.1.3.1.1.1.2.1.1.1.2.1.5.1.1.1.2.1","Teshuvot HaRashbash":"0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.5.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.1","Shabbat HaAretz, Kuntres Acharon":"28.10.3.2.2.2.7.2.4.2.18.3.2.2.2.2.2.2.2.10.2.2.8.2.2.2.11","Hilkhot Talmud Torah":"14.13.8.19","HaElef Lekha Shlomo, Orach Chayim":"1.1.1.1.1.3.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.2.1.1.1.1.1.1.1.1.1.2.1.1.2.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.2.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.2.2.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.2.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.2.2.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.2.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.2.1.1.1.1.2.1.1.1.1.1.1.1.1.2.1.1.1.1.1.1.1.1.1.1.1.2.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.3.1.1.1.1.1.1.1.1.1.1.1.2.1.1.1.1.1.2.1.1.3.1.2.1.2.1.1.1.1.1.1.2.2.1.1.1.1.1.1.1.1.1.1.2.1.1.1.1.1.2.1.1.2.2.1.1.1.1","HaElef Lekha Shlomo, Yoreh Deah":"1.1.1.1.1.1.1.1.2.1.1.1.1.1.1.1.1.1.1.1.1.3.2.1.1.1.1.3.1.1.1.2.1.2.1.2.1.1.1.1.1.1.1.1.1.1.1.1.3.1.1.1.2.1.1.1.1.1.1.1.1.1.1.1.1.1.1.2.1.1.1.2.3.2.1.2.1.1.1.2.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.3.1.1.1.1.1.1.1.1.1.1.2.1.4.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.2.1.1.1.1.1.1.1.1.1.1.2.1.1.1.1.1.1.1.1.2.1.1.1.1.1.1.1.1.1.1.1.1.2.2.1.1.1.1.1.1.1.1.1.2.1.1.1.1.1.1.1.1.1.2.1.1.1.2.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.2.2.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.2.1.1.1.1.1.1.1.1.1.2.1.1.1.1.1.1.1.1.1.1.1.1.2.2.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.2.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1","HaElef Lekha Shlomo, Even HaEzer":"1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.2.1.1.1.1.1.1.3.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.2.1.1.1.1.2.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.2.1.1.1.1.1.1.1.1.1.1.1.2.1.1.2.1.1.1.1.2.1.1.1.1.4.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.2.1.1.2.1.3.3.2.2.2.2.1.2.2.1.2.2.1.2.2.2.2.1.1.1.1.1.2.1.1.1.1.1.3.2.2.2.2.1.1.1.2.3.1.3.1.1.1.1.3.1.1.1.2.2.2.2.2.1.2.2.1.2.1.1.1.1.1.1.1.2.2.1.2.2.1.1.2.1.2.1.2.1.1.1.1.1.1","HaElef Lekha Shlomo, Choshen Mishpat":"1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.2.1.1.2.1.2.1","Teshuvot Maharik":"1.1.1.1.1.1.1.1.1.2.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.5.1.1.1.1.1.1.1.1.1.0.2.0.1.1.1.1.1.1.1.5.1.1.1.1.1.1.1.1.1.1.1.1.2.1.1.1.1.1.2.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.2.1.2.1.1.3.1.1.1.1.1.1.2.2.5.1.3.3.3.1.2.2.3.1.2.3.1.1.3.5.2.1.1.3.2.2.5.1.1.1.1.1.1.1.1.1.1.1.1.1.0.1.1.1.1.2.1.1.1.1.1.1.1.1.1.1.1.1.1.0.1.1.1.2.0.1.0.1.1.1.2.1.1.1.0.1.1.37.1.8.1.1.1.1","Chokhmat Adam":"15.6.20.11.6.12.19.11.30.18.14.9.41.35.22.23.32.25.21.29.23.11.13.21.31.14.14.18.21.15.17.32.12.26.13.22.10.30.12.14.14.11.17.18.21.11.9.18.12.8.32.11.41.21.12.7.16.11.6.12.5.12.36.13.11.20.10.7.5.13.11.18.23.14.14.25.11.16.14.6.15.13.4.16.10.15.12.16.15.3.8.17.13.10.13.16.16.15.12.56.33.23.28.19.4.28.19.10.8.21.8.40.50.12.22.13.20.8.18.19.16.20.21.8.9.15.9.22.19.11.17.22.5.15.14.11.38.8.23.4.13.27.20.25.19.3.29.31.36.22.25.22.9.5.34.9.12.33.18.9.7.24.21.19.30.9.9.8.27.7.15.40","Mateh Efrayim":"0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.59.28.5.31.17.40.4.10.16.38.13.12.6.1.3.15.16.8.13.20.13.49.10.19.0.17.14.8.12.0.6.10.19.4.3.7.5.17.54.1.20.3.8.15.67","Sheiltot d'Rav Achai Gaon":"7.2.2.2.3.2.3.2.1.4.2.2.2.3.3.3.2.2.2.3.2.2.2.2.2.10.2.2.2.3.4.3.3.2.4.4.4.2.2.3.2.2.2.6.4.2.1.7.3.3.5.4.3.5.6.2.2.3.3.4.2.2.2.2.2.2.9.6.2.2.2.2.3.2.2.2.2.2.2.2.2.2.2.2.2.4.3.9.2.2.3.2.4.2.4.4.2.2.2.5.3.2.3.3.2.2.3.2.2.2.2.2.4.2.3.4.2.3.3.2.4.2.3.7.2.5.5.4.3.3.3.7.3.5.6.3.4.4.3.2.2.3.2.1.2.2.2.1.2.2.2.2.1.2.1.1.2.2.2.1.2.2.1.2.2.2.2.2.2.2.3","Teshuvot Maharil":"1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.2.2.2.11.3.12.4.2.2.2.1.1.2.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.3.1.1.1.1.1.1.3.2.3.1.2.1.3.1.2.1.4.2.10.10.1.1.1.1.1.5.5.1.1.4.4.1.4.4.1.1.5.5.1.1.2.2.2.1.2.2.2.4.18.18.1.1.1.1.1.1.1.2.2.1.1.2.36.36.1.1.1.1.5.32.32.2.1.1.1.1.1.1.1.1.4.1.1.1.2.3.8.1.1.1.1.1.3.1.1.1.1.1.1.1.1.1.1.1.2.1.3.1.1.1.1.1.2.3.2.1.1.2"};
  // /CITE-WORKS
  var GEN_PARTS = {I: 1, II: 2, III: 3, IV: 4, '1': 1, '2': 2, '3': 3, '4': 4, 'א': 1, 'ב': 2, 'ג': 3, 'ד': 4};
  function genSec(s) {
    if (!s) return '';
    var f = String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');
    if (/^(?:o[hck]|ora)/.test(f) || /^או/.test(s)) return 'OC';
    if (/^(?:yd|yor)/.test(f) || /^יו/.test(s)) return 'YD';
    if (/^(?:eh|even)/.test(f) || /^אה/.test(s)) return 'EH';
    if (/^(?:hm|cm|chm|hos|chos|jos)/.test(f) || /^חו/.test(s)) return 'CM';
    return '';
  }
  // the ref for one row, or null when the numbers are not in the work on Sefaria
  function genRef(w, sec, part, a, b) {
    var t = w[2], name = typeof t === 'string' ? t : '';
    if (!name) {
      if (t.OC) name = t[genSec(sec)] || '';
      else if (part) name = t[GEN_PARTS[part]] || '';
      else if (b) { name = t[a] || ''; a = b; b = 0; }
    } else if (part || sec) return null;
    var L = name && WORKS_BOUNDS[name];
    if (!L) return null;
    L = String(L).split('.');
    if (!a || a > L.length || !+L[a - 1] || (b && b > +L[a - 1])) return null;
    return name + ' ' + a + (b ? ':' + b : '');
  }
  var GTOK = "(?!(?:O[ḤĤHC]|YD|EH|[ḤĤHC]M)(?![A-Za-zÀ-ÿ\\u1E00-\\u1EFF]))[A-Za-zÀ-ÖØ-öø-ÿĀ-ž\\u1E00-\\u1EFF'’‘ʿ][A-Za-zÀ-ÖØ-öø-ÿĀ-ž\\u1E00-\\u1EFF'’‘ʿ\\-]*";
  var GPHRASE = '(' + '(?:' + GTOK + '\\s+){0,5}' + GTOK + ')';
  var GSEC = '(O[ḤĤHC]|YD|EH|[ḤĤHC]M|Ora[jḥch]+ [ḤHJC]h?a[yi]+m|Yoreh De[\'’]?ah?|Even Ha-?[Ee]zer|[ḤHC]h?oshen Mishpat)';
  var GLOC = '([,\\s]*\\(?\\s*)(?:' + GSEC + '\\.?[,\\s]+)?(?:(?:[Pp]art[e]?|[Vv]ol(?:ume|\\.)?|[Gg]ate|[Ss]ha[\'’]?ar|[Mm]a[\'’]?amar)\\s+([IV]{1,3}|[1-4])[,\\s]+|(I{1,3}|IV)\\s+)?' +
    '((?:ch(?:apter|ap)?s?|[Cc]ap(?:[ií]tulo)?|[Cc]hapitre|[Ss]iman|[Ss]im[aá]n|[Ss]hor[eé]sh|[Ss]horesh|klal|[Ss]ermon|[Ss]erm[oó]n|derush|investigation)\\.?\\s*|§§?\\s*|n[º°o]\\.?\\s*)?' +
    '(\\d{1,4})(?:\\s*:\\s*(\\d{1,4}))?(?![\\d:]|[A-Za-z])';
  // the longest known name at the end of the words before a location: [row, offset of the name in the match]
  function genName(phrase, map) {
    var toks = phrase.split(/(\s+)/);
    for (var i = 0; i < toks.length; i += 2) {
      var n = toks.slice(i).join(''), w = map[gfold(n)];
      if (w) return [w, toks.slice(0, i).join('').length];
    }
    return null;
  }
  var GEN_EN = [new RegExp('(?:^|(?<=[^A-Za-zÀ-ÿ\\u1E00-\\u1EFF\'’]))' + GPHRASE + GLOC, 'g'),
    function (m) {
      var f = genName(m[1], GEN_BY);
      if (!f) return null;
      var w = f[0], o = w[3] || {}, before = m.input.slice(Math.max(0, m.index + f[1] - 50), m.index + f[1]);
      if (o.pre && !o.pre.test(before)) return null;
      if (o.not && o.not.test(before)) return null;
      if (o.maharal && !/Mahara?l/.test(before) && !/^c/i.test(m[6] || '')) return null;
      if (o.max && +m[7] > o.max) return null;
      var ref = genRef(w, m[3], m[4] || m[5], +m[7], +(m[8] || 0));
      if (!ref) return null;
      var r = linked(ref, typeof w[2] === 'string' ? w[2] : w[0][0]);
      r.lead = f[1]; r.close = true;
      return r;
    }];
  var GEN_HE_NAMES = [];
  GEN_WORKS.forEach(function (w) { w[1].forEach(function (n) { GEN_HE_NAMES.push([n, w]); }); });
  GEN_HE_NAMES.sort(function (a, b) { return b[0].length - a[0].length; });
  var GEN_HE = [new RegExp(P + '(' + GEN_HE_NAMES.map(function (n) { return n[0].replace(/["״']/g, '["״\'׳]'); }).join('|') + ')' +
    '\\s*\\(?\\s*(?:(או["״]ח|יו["״]ד|אה["״]ע|חו["״]מ)\\s*,?\\s*)?(?:ח["״]([א-ד])\\s*,?\\s*|(?:שער|מאמר|חלק)\\s+([א-ד])[\'׳]?\\s*,?\\s*)?' +
    '(?:סי(?:מן|[\'׳])\\s*|ס["״]\\s*|פרק(?:ים)?\\s+|כלל\\s+|שורש\\s+)?' + HP + '(?:\\s*,\\s*' + HP + ')?', 'g'),
    function (m) {
      var key = m[1].replace(/["״'׳]/g, '"'), w = null;
      GEN_HE_NAMES.some(function (n) { if (n[0].replace(/["״'׳]/g, '"') === key) { w = n[1]; return true; } return false; });
      if (!w) return null;
      var o = w[3] || {}, before = m.input.slice(Math.max(0, m.index - 50), m.index);
      if (o.pre || (o.maharal && !/מהר["״]ל/.test(before))) return null;
      if (o.max && num(m[5]) > o.max) return null;
      var ref = genRef(w, m[2], m[3] || m[4], num(m[5]), m[6] ? num(m[6]) : 0);
      return ref ? Object.assign(linked(ref, typeof w[2] === 'string' ? w[2] : w[0][0]), {close: true}) : null;
    }];
  var GEN_NORM = [new RegExp('(?:^|(?<=[^A-Za-zÀ-ÿ\\u1E00-\\u1EFF\'’]))' + GPHRASE + '(?=[,\\s]*\\(?\\s*(?:' + GSEC + '\\.?[,\\s]+)?(?:[A-Za-zº°§.]{1,9}\\s*)?\\d)', 'g'),
    function (m) {
      var f = genName(m[1], GEN_AL);
      if (!f) return null;
      var canon = f[0];
      return m[0].slice(0, f[1]) + canon;
    }];
  // the Ḥafetz Ḥayim: se'ifim in each principle on Sefaria, Lashon Ha-Ra (Part One) and Rekhilut (Part Two)
  var CF = {l: [9, 13, 8, 12, 8, 12, 14, 14, 6, 17], r: [11, 4, 4, 3, 7, 10, 5, 5, 15]};
  function cfRef(part, k, s) {
    var r = part && /^R/.test(part), L = CF[r ? 'r' : 'l'];
    if (!k || !s || k > L.length || s > L[k - 1]) return null;
    return linked('Chafetz Chaim, ' + (r ? 'Part Two, The Prohibition Against Rechilut' : 'Part One, The Prohibition Against Lashon Hara') + ', Principle ' + k + ':' + s, 'Chafetz Chaim');
  }
  var EN_WORKS = [
    // "Tosafot Yeshanim, Yoma 85b": its own work on Sefaria (Yoma, Yevamot and Keritot only), not Tosafot nor the Gemara
    [/\bTosafot (?:Ha-?)?[Yy]eshanim\b[,\s]+(?:on\s+)?(Yom[aá]|Yevamot|Ievamot|Yebamot|Keritot|Keritut|Kritot)\s+(\d{1,3}[ab])\b/g,
      function (m) { var t = /^Y?om/.test(m[1]) ? 'Yoma' : /^[YI]e[vb]/.test(m[1]) ? 'Yevamot' : 'Keritot'; return linked('Tosafot Yeshanim on ' + t + ' ' + m[2], 'Tosafot Yeshanim'); }],
    // the Rambam: "Rambam, Hilkhot Shabbat 5:3", "MT, Laws of Kings 10:9", "Hilkhot Melakhim 5:1"
    [/(?:\b(?:Rambam|MT|mt|Mishneh Torah|Maimonides)(?:['’]s)?[,\s]*\(?\s*(?:on\s+)?)?\b(?:Hilkhot|Hilchot|Hil\.|Laws of(?: the| a)?)\s+([A-ZḤĤ][A-Za-zÀ-ÿḥĥḤĤ'’ ,\-]{1,60}?)[,\s]*(?:ch(?:apter|\.)\s*)?(\d{1,2}):(\d{1,3})/g,
      function (m) {
        var before = m.input.slice(Math.max(0, m.index - 30), m.index);
        var aw = /([A-Z][\wḥĥḤĤ'’\-]*)\s*[,(]\s*$/.exec(before);
        // an accented name slips past aw, which is right for the Rambam's commentators (Or Saméaj, Lejem Mishné), but the
        // Yad HaKetana numbers its own Hilkhot: "Yad HaKetaná, Hilkhot Mezuzá 3:3" is not the Rambam's 3:3
        if (/\bYad\s+Ha-?[Kk]etan[aá]\s*[,(]\s*$/.test(before)) return null;
        if (!/^(?:Rambam|MT|mt|Mishneh|Maimonides)/.test(m[0]) && aw && !/^(?:See|Also|Cf|And|Rambam|MT|Torah|Maimonides)$/.test(aw[1])) return null;
        var b = MT_EN[foldMT(m[1].replace(/,.*$/, ''))] || MT_EN[foldMT(m[1])];
        var c = +m[2], h = +m[3];
        if (!b || !c || !h || c > 30) return null;
        return linked('Mishneh Torah, ' + b + ' ' + c + ':' + h, 'Mishneh Torah');
      }],
    // a whole chapter: "Rambam, Laws of Character Traits ch. 7", "Hilkhot De'ot chapter 4" (only with ch./chapter, never a
    // bare number, and never when a halakha follows)
    [/(?:\b(?:Rambam|MT|mt|Mishneh Torah|Maimonides)(?:['’]s)?[,\s]*\(?\s*(?:on\s+)?)?\b(?:Hilkhot|Hilchot|Hil\.|Laws of(?: the| a)?)\s+([A-ZḤĤ][A-Za-zÀ-ÿḥĥḤĤ'’ \-]{1,60}?)[,\s]*ch(?:apter|\.)\s*(\d{1,2})\b(?![:\d])/g,
      function (m) {
        var before = m.input.slice(Math.max(0, m.index - 30), m.index);
        var aw = /([A-Z][\wḥĥḤĤ'’\-]*)\s*[,(]\s*$/.exec(before);
        if (/\bYad\s+Ha-?[Kk]etan[aá]\s*[,(]\s*$/.test(before)) return null;
        if (!/^(?:Rambam|MT|mt|Mishneh|Maimonides)/.test(m[0]) && aw && !/^(?:See|Also|Cf|And|Rambam|MT|Torah|Maimonides)$/.test(aw[1])) return null;
        var b = MT_EN[foldMT(m[1])], c = +m[2];
        return b && c && c <= 30 ? linked('Mishneh Torah, ' + b + ' ' + c, 'Mishneh Torah') : null;
      }],
    // "Rambam (Tzitzit 3:11)": a book name straight after the Rambam. A name that is also a tractate
    // ("Rambam, Berakhot 1:1") may be his commentary on the Mishnah, so it is left to the grammar.
    [/\b(?:Rambam|MT)(?:['’]s)?(?:\s*,\s*|\s*\(\s*|\s+)([A-ZÀ-ÝḤĤ][A-Za-zÀ-ÿḥĥḤĤ'’\- ]{2,40}?)\s*,?\s*(\d{1,2}):(\d{1,3})/g,
      function (m) {
        if (/^(?:Hilkhot|Hilchot|Hil\.|Laws)\b/.test(m[1]) || tractEn(m[1])) return null;
        var b = MT_EN[foldMT(m[1])], c = +m[2], h = +m[3];
        return b && c && h && c <= 30 ? linked('Mishneh Torah, ' + b + ' ' + c + ':' + h, 'Mishneh Torah') : null;
      }],
    // Tanakh in transliteration: "Yehoshua 1:8", "II Shmuel 7:12", "Divrei Ha-yamim I 29:11"
    [new RegExp('\\b(?:(I{1,2}|[12])\\s+)?(' + TNK_EN_ALT + '|' + TNK_EN_P_ALT + ')(?:\\s+(I{1,2}|[12]|Alef|Bet))?\\s+(\\d{1,3}):(\\d{1,3})(?:[-–](\\d{1,3})(?::(\\d{1,3}))?)?', 'g'),
      function (m) {
        if (NOT_TNK_BEFORE.test(m.input.slice(Math.max(0, m.index - 12), m.index))) return null;
        var k = foldTr(m[2]), c = +m[4], v = +m[5], one = TNK_EN[k], two = TNK_EN_P[k];
        // a range: "Bereishit 2:1-3" (verses) or "Yeshaya 58:13-59:2" (across chapters); fixHits checks it against Sefaria's shapes
        var to = m[6] ? (m[7] ? (+m[6] > c ? '-' + m[6] + ':' + m[7] : '') : (+m[6] > v ? '-' + m[6] : '')) : '';
        if (one) return !m[1] && !m[3] && c >= 1 && c <= one[1] && v ? linked(one[0] + ' ' + c + ':' + v + to, one[0]) : null;
        if (!two) return null;
        var p = m[1] || m[3]; if (!p) return null;
        var i = /^(?:I|1|Alef)$/.test(p) ? 0 : 1;
        return c >= 1 && c <= two[1][i] && v ? linked(['I ', 'II '][i] + two[0] + ' ' + c + ':' + v + to, two[0]) : null;
      }],
    // a Mishnah, in every language and form: "Mishna Shevi'it 9:2", "Mishna, Kilayim 1:2", "the Mishna (Eduyot 5:6)",
    // "Mishná de Shabat 7:2", "Michna (Edouyot 5:6)", "Michna ’Haguiga 2:1". The tractate is checked against the 63
    // in English, Spanish/Portuguese and French spelling. "Commentary on the Mishna, Avoda Zara 2:6" after the Rambam is
    // his commentary; after anyone else it is left alone. A folio ("Mishna Berakhot 51b") is the Bavli page.
    [/(?<![\p{L}])(?:Mishn[aáà]h?|Michn[aá]h?)(?![\p{L}])(?!\s+Berur|\s+Beroura)[,\s]*\(?\s*(?:d[eoau]\s+(?:la\s+)?)?(?:(?:Tratado|Tractate|Masekhet|Massekhet|trait[ée])\s+(?:de\s+)?)?([\p{Lu}'’‘][\p{L}'’‘\-]+(?:\s+[\p{Lu}][\p{L}'’‘\-]+)?)\s+(\d{1,3})(?::(\d{1,2})(?:[-–](\d{1,2})(?!:))?|([ab])(?![\p{L}]))/gu,
      function (m) {
        var t = tractEn(m[1]) || tractXl(m[1]) || tractXl(m[1], true), c = +m[2];
        if (!t || !c) return null;
        if (m[5]) {   // a folio: the Bavli page the Mishnah stands on
          var last = BOUNDS.d[t]; if (!last) return null;
          var L = parseInt(last, 10), a = last.slice(-1);
          return c >= 2 && (c < L || (c === L && (m[5] === 'a' || a === 'b'))) ? linked(t + ' ' + c + m[5], t) : null;
        }
        var h = +m[3]; if (!h || c > 30) return null;
        var to = m[4] && +m[4] > h ? '-' + m[4] : '';
        var before = m.input.slice(Math.max(0, m.index - 160), m.index);
        var com = /comment(ar(?:y|ies|ios?)|aires?|ários?)\s+(?:on|to|sur|à|a|al|de)\s+(?:the\s+|la\s+|a\s+)?$/i.exec(before);
        if (com) {
          return !/(?:ies|s)$/.test(com[1]) && (/\b(?:Rambam|Rambám|Maimonides|Maïmonide)\b/.test(before) || /^C/.test(before.slice(com.index))) && !/\b(?:Rash|Ra['’]av|Bartenura|Tiferet|Tosafot Yom Tov|Meiri)\b/.test(before.slice(-60))
            ? linked('Rambam on Mishnah ' + t + ' ' + c + ':' + h + to, 'Rambam on Mishnah') : null;
        }
        return linked('Mishnah ' + t + ' ' + c + ':' + h + to, 'Mishnah');
      }],
    [/\bTerumat Ha-?[Dd]eshen\b[,\s]*\(?\s*(Pesakim[^\d]{0,20})?§?\s*(\d{1,3})\b(?!:)/g,
      function (m) { var n = +m[2]; return n && n <= 354 ? linked('Terumat HaDeshen, Part ' + (m[1] ? 'II ' : 'I ') + n, 'Terumat HaDeshen') : null; }],
    [/\b(?:Sefer\s+)?Ha-?[ḥĥ]inukh\b[,\s]*\(?\s*(?:§\s*|mitzva[h]?\s+)?(\d{1,3})\b(?!:)/gi,
      function (m) { var n = +m[1]; return n && n <= 613 ? linked('Sefer HaChinukh ' + n, 'Sefer HaChinukh') : null; }],
    [/\bMin[ḥĥc]h?at [ḤĤC]h?inukh\b[,\s]*\(?\s*(?:§\s*|mitzva[h]?\s+)?(\d{1,3})\b(?!:)/g,
      function (m) { var n = +m[1]; return n && n <= 613 ? linked('Minchat Chinukh ' + n, 'Minchat Chinukh') : null; }],
    [/\bKuzari\b[,\s]*\(?\s*([1-5]):(\d{1,3})/g, function (m) { return linked('Kuzari ' + m[1] + ':' + m[2], 'Kuzari'); }],
    [/\b(?:Moreh Nevu(?:kh|ch)im|Guide (?:for|of|to) the Perplexed)\b[,\s]*\(?\s*(?:part\s+)?(I{1,3}|[123])[:,]\s*(?:chapter\s+)?(\d{1,3})/g,
      function (m) { var a = {I: 1, II: 2, III: 3}[m[1]] || +m[1]; return linked('Guide for the Perplexed, Part ' + a + ' ' + m[2], 'Guide for the Perplexed'); }],
    [/\bTashbetz\b(?!\s+Katan)[,\s]*\(?\s*(?:part\s+)?([123])[:,]\s*(\d{1,3})/g,
      function (m) { return linked('Sefer HaTashbetz, Part ' + ROMAN[m[1] - 1] + ' ' + m[2], 'Tashbetz'); }],
    [/\bMaharsham\b(?![,\s]*(?:in\s+)?Da['’]at Torah)[,\s]*\(?\s*(?:part\s+)?([123])[:,]\s*(\d{1,3})/g,
      function (m) { return linked('Teshuvot Maharsham Volume ' + ROMAN[m[1] - 1] + ' ' + m[2], 'Maharsham'); }],
    [/\bMelamed Le-?[Hh]o['’]il\b[,\s]*\(?\s*([123]):(\d{1,3})/g,
      function (m) { return linked("Melamed Leho'il Part " + ROMAN[m[1] - 1] + ' ' + m[2], "Melamed Leho'il"); }],
    [/\bBinyan Tziyon\b(?!\s+(?:Ḥ|Ch)adashot)[,\s]*\(?\s*(?:part\s+1,\s*)?§?\s*(\d{1,3})\b(?!:)/g,
      function (m) { return linked('Binyan Tziyon ' + m[1], 'Binyan Tziyon'); }],
    [/\bSemak\b[,\s]*\(?\s*§?\s*(\d{1,3})\b(?!:)/g, function (m) { return linked('Sefer Mitzvot Katan ' + m[1], 'Semak'); }],
    [/\bSemag\b[,\s]*\(?\s*(positive|negative)\s+(?:commandments?|mitzv(?:a|ot))\s*§?\s*(\d{1,3})/gi,
      function (m) { return linked('Sefer Mitzvot Gadol, ' + (/^p/i.test(m[1]) ? 'Positive' : 'Negative') + ' Commandments ' + m[2], 'Semag'); }],
    // the Rambam's Sefer Ha-mitzvot: "Sefer Ha-mitzvot, positive commandment 207", "positive mitzva 4", "Aseh §54",
    // "Lo Ta'aseh §262". 248 positive, 365 negative; a bare number ("Sefer Ha-mitzvot §153") does not say which list
    [/\bSefer Ha-?[Mm]itzvot\b[,\s]*\(?\s*(?:of the Rambam[,\s]*)?(positive|negative|Aseh|Lo Ta['’]?aseh)(?:\s+(?:commandments?|mitzv(?:a|ah|ot)|precepts?))?\s*§?\s*(\d{1,3})\b(?![:\d])/gi,
      function (m) {
        var pos = /^(?:p|a)/i.test(m[1]), n = +m[2];
        return n && n <= (pos ? 248 : 365) ? linked('Sefer HaMitzvot, ' + (pos ? 'Positive' : 'Negative') + ' Commandments ' + n, 'Sefer HaMitzvot') : null;
      }],
    // the Ḥafetz Ḥayim's laws: "Lashon Ha-Ra 10:1", "Laws of Rekhilut 1:8", "rule 10, se'if 4", "Ḥafetz Ḥayim 4:12"
    // (a number with no part named is the first part, Lashon Ha-Ra, as it is cited). Each principle is checked against
    // its se'ifim on Sefaria.
    [/(?<![A-Za-z])(?:[ḤĤ]|C?h)afetz (?:[ḤĤ]|C?h)a(?:yi|yyi|i)m\b[,\s]*\(?\s*(?:(?:Laws of (?:the )?(?:Prohibitions? (?:of|against) )?)?(Lashon Ha-?[Rr]a|Re[kc]h(?:h)?ilut)\b[,\s]*)?(?:(?:rule|principle|klal)\s+)?(\d{1,2})(?:\s*:\s*|,\s*se['’]?if\s+)(\d{1,2})\b(?![:\d])/g,
      function (m) { return cfRef(m[1], +m[2], +m[3]); }],
    // its second part straight after the first: "Ḥafetz Ḥayim, Lashon Ha-Ra 10:1, and Rekhilut 9:3"
    [/(?<=(?:[ḤĤ]|C?h)afetz (?:[ḤĤ]|C?h)a(?:yi|yyi|i)m\b[^.;()]{0,60}?(?:,\s*|\band\s+))(Lashon Ha-?[Rr]a|Re[kc]h(?:h)?ilut)\s+(\d{1,2}):(\d{1,2})\b(?![:\d])/g,
      function (m) { return cfRef(m[1], +m[2], +m[3]); }],
    // the Tanya: "Tanya ch. 32" is Likkutei Amarim; "Sha'ar Ha-yiḥud Ve-ha'emuna, ch. 4" and "Igeret Ha-teshuva, ch. 4" its
    // second and third parts. Tanya Rabbati is another book.
    [/\bTanya\b(?!\s+Rabbati)(?:\s*\(\s*|[,\s]+)(?:(Sha['’]?ar Ha-?[Yy]i[ḥĥch]+ud\s+Ve-?[Hh]a-?['’]?[Ee]muna[h]?|I(?:g|gg)eret Ha-?[Tt]eshuva[h]?)[,\s]*)?(?:ch(?:apter|\.)?\s*)?(\d{1,2})\b(?![:\d])/g,
      function (m) {
        var p = !m[1] ? ['Tanya, Part I; Likkutei Amarim', 53] : /^S/.test(m[1]) ? ['Tanya, Part II; Shaar HaYichud VehaEmunah', 12] : ['Tanya, Part III; Iggeret HaTeshuvah', 12];
        var n = +m[2];
        if (!m[1] && !/ch/.test(m[0])) return null;   // a bare "Tanya 4" could be any part
        return n && n <= p[1] ? linked(p[0] + ' ' + n, 'Tanya') : null;
      }],
    [/\b(?:Sefer\s+)?Yere['’]?im\b[,\s]*\(?\s*§?\s*(\d{1,3})\b(?!:)/g, function (m) { return linked('Sefer Yereim ' + m[1], 'Yereim'); }],
    [/\bOr Zaru['’]?a\b[,\s]*\(?\s*([12]):(\d{1,3})/g,
      function (m) { return linked('Or Zarua, Volume ' + (m[1] === '1' ? 'I' : 'II') + ' ' + m[2], 'Or Zarua'); }],
    // "Sha'arei Teshuva" is three works. Rabbeinu Yona's (gate:section) is linked when the text says it is his, or
    // when the section is past 60 (no siman 1-4 of the Shulḥan Arukh commentary reaches that); the Geonim's responsa
    // when the text says Ge'onim. The Shulḥan Arukh commentary is named: Sefaria's copy is sparsely segmented.
    [/\bSha['’]?arei Teshuva[h]?\b(\s+of Rabbeinu Yona)?[,\s]*\(?\s*(?:(?:gate|Gate)\s*([1-4])[,\s]+(\d{1,3})|([1-4]):(\d{1,3})|(?:siman\s+)?(\d{1,3}))\b(?![:\d])/g,
      function (m) {
        var before = m.input.slice(Math.max(0, m.index - 60), m.index);
        var gate = m[2] || m[4], sec = m[3] || m[5];
        if (gate) {
          var yona = m[1] || m[2] || /Yona/.test(before) || +sec > 60;
          return yona ? linked('Sha\'arei Teshuvah ' + gate + ':' + sec, 'Sha\'arei Teshuvah') : null;
        }
        if (/Ge['’]?onim|Gaon\b/.test(before)) return linked('Teshuvot HaGeonim (Shaarei Teshuva) ' + m[6], 'Teshuvot HaGeonim');
        return null;
      }],
    [/\bKol Bo\b[,\s]*\(?\s*§?\s*(\d{1,3})\b(?!:)/g, function (m) { return linked('Kol Bo ' + m[1], 'Kol Bo'); }],
    [/\bMesil+at Yesharim\b[,\s]*\(?\s*(?:ch(?:apter|\.)\s*)?(\d{1,2})\b/g, function (m) { return +m[1] <= 26 ? linked('Mesillat Yesharim ' + m[1], 'Mesillat Yesharim') : null; }],
    [/\bShib+olei Ha-?[Ll]eket\b[,\s]*\(?\s*§?\s*(\d{1,3})\b(?!:)/g, function (m) { return linked('Shibbolei HaLeket ' + m[1], 'Shibbolei HaLeket'); }],
    [/\bRivash\b[,\s]*\(?\s*§\s*(\d{1,3})\b/g, function (m) { return linked('Teshuvot HaRivash ' + m[1], 'Rivash'); }],
    [/\bAvot De-?(?:Rabbi|Rebbe) Natan\b[,\s]*\(?\s*(?:chap(?:ter|\.)?\s*)?(\d{1,2})(?::(\d{1,2}))?/g,
      function (m) { return +m[1] <= 41 ? linked('Avot DeRabbi Natan ' + m[1] + (m[2] ? ':' + m[2] : ''), 'Avot DeRabbi Natan') : null; }],
    [/\b(?:Shemon[ae]h?|Shmonah) Kevatzim\b[,\s]*\(?\s*([1-8]):(\d{1,4})/g, function (m) { return linked('Shmonah Kevatzim ' + m[1] + ':' + m[2], 'Shmonah Kevatzim'); }],
    [/\bKeset Ha-?[Ss]ofer\b[,\s]*\(?\s*(\d{1,2}):(\d{1,2})/g, function (m) { return linked('Keset HaSofer ' + m[1] + ':' + m[2], 'Keset HaSofer'); }],
    [/\bGevurot Hashem\b[,\s]*\(?\s*(?:ch(?:apter|s?\.)\s*)?(\d{1,2})\b/g, function (m) { return linked('Gevurot Hashem ' + m[1], 'Gevurot Hashem'); }],
    [/(?:^|(?<![A-Za-zḥḤ]))(?:[ḤĤH]|Ch)avv?ot Ya['’]?ir\b[,\s]*\(?\s*(?:responsa\s+)?§?\s*(\d{1,3})\b/g, function (m) { return linked('Havot Yair ' + m[1], 'Havot Yair'); }],
    [/\bShe['’]?ilat Ya['’]?avetz\b[,\s]*\(?\s*([12]):(\d{1,3})/g,
      function (m) { return linked('Sheilat Yaavetz, Volume ' + ROMAN[m[1] - 1] + ' ' + m[2], 'Sheilat Yaavetz'); }],
    [/\bMeshiv Davar\b[,\s]*\(?\s*([1-5]):(\d{1,3})/g,
      // Sefaria holds text for volumes I and II only (III and IV are in its index with no text, checked 16 Nov 2026).
      function (m) { return +m[1] <= 2 ? linked('Teshuvot Meshiv Davar, Volume ' + ROMAN[m[1] - 1] + ' ' + m[2], 'Meshiv Davar') : named('Sefaria has volumes I and II of the Meshiv Davar; volumes III and IV are listed there without text.'); }],
    [/\bMateh Efrayim\b[,\s]*\(?\s*(?:O[ḤḥC]\s+)?(\d{3}):(\d{1,3})/g, function (m) { return linked('Mateh Efrayim ' + m[1] + ':' + m[2], 'Mateh Efrayim'); }],
    [/\bDerekh Hashem\b[,\s]*\(?\s*(?:part\s+([1-4]),?\s*(?:chapter\s+)?(\d{1,2})(?::(\d{1,2}))?|([1-4]):(\d{1,2})(?::(\d{1,2}))?)/g,
      function (m) {
        var p = +(m[1] || m[4]), c = +(m[2] || m[5]), s = m[3] || m[6], part = DH_PARTS[p - 1], ch = part && part[1][c - 1];
        if (!ch) return named('We could not find this chapter of Derekh Hashem.');
        return linked('Derekh Hashem, ' + part[0] + ', ' + ch + (s ? ' ' + s : ''), 'Derekh Hashem');
      }],
    // Chayei Adam has two parts with their own numbering: the daily laws, and Shabbat and Festivals.
    // A bare "Ḥayei Adam 30:2" in a volume on Shabbat or the festivals could be either, so it is named.
    [/(?:^|(?<![A-Za-zḥḤ]))(?:Ḥ|Ch)ayy?ei Adam\b[,\s]*\(?\s*(?:(Hilkhot Shabbat|Shabbat and Festivals|Hilkhot Shabbat U-Mo['’]adim|part (?:2|II))[,\s]*)?(?:klal\s+)?(\d{1,3}):(\d{1,3})/g,
      function (m, ctx, page) {
        if (m[1]) return linked('Chayei Adam, Shabbat and Festivals ' + m[2] + ':' + m[3], 'Chayei Adam');
        if (page && /^(?:Shabbat|Festivals|Pesach|Sukkot|Zemanim|Days of Awe|Women's Prayer)$/.test(page.vol))
          return Object.assign(named('Chayei Adam has two parts, the daily laws and Shabbat and Festivals, each numbered from 1, and this citation does not say which.'), {work: 'Chayei Adam'});
        // the daily laws have 69 klalim, so a higher klal can only be Shabbat and Festivals
        if (+m[2] > 69) return +m[2] <= 155 ? linked('Chayei Adam, Shabbat and Festivals ' + m[2] + ':' + m[3], 'Chayei Adam') : null;
        return linked('Chayei Adam ' + m[2] + ':' + m[3], 'Chayei Adam');
      }],
    // "y. Avoda Zara 5:15": the Jerusalem Talmud
    [/\by\s*\.\s+([A-Z][A-Za-zḥḤ'’\-]+(?:\s+[A-Z][A-Za-zḥḤ'’\-]+)?)\s+(\d{1,2}):(\d{1,2})/g,
      function (m) { var t = tractEn(m[1]); return t ? linked('Jerusalem Talmud ' + t + ' ' + m[2] + ':' + m[3], 'Jerusalem Talmud') : null; }],
    // Igrot Moshe by section, part and siman: not on Sefaria
    [/\bIgrot Moshe\b[,\s]*(?:Ora[ḥc]h? [ḤC]h?ay?y?im|Yoreh De['’]?ah|Even Ha-?[Ee]zer|[ḤC]h?oshen Mishpat)[,\s]+part\s+\d,\s*\d{1,3}/g,
      function () { return Object.assign(named('Igrot Moshe ' + NO_SEF), {work: 'Igrot Moshe'}); }],
    // another volume of Peninei Halakha by chapter: "Peninei Halakha: Prayer ch. 11"
    [/\bPeninei Hala(?:kh|ch|j)[aá]h?(?:[:,]|\s+on)?\s*([A-Z][A-Za-zÀ-ÿḥḤ’'\- ]{2,40}?),?\s+(?:ch(?:apter|\.)\s*)?(\d{1,2})\b(?![:\d])(?:,?\s+(?:n\.|notes?|nota)\s*(\d{1,3})\b)?/g,
      function (m) {
        var v = PH_VOL_EN[foldMT(m[1])], c = +m[2];
        if (!v || !c || c > 40) return null;
        var h = {resolved: true, internal: true, ref: 'Peninei Halakhah, ' + v + ' ' + c + ':1', work: 'Peninei Halakha'};
        if (m[3]) h.note = +m[3];
        return h;
      }],
    // divided by section of the Shulchan Arukh: the citation's own section, else the chapter's
    [new RegExp('\\bDarkhei Moshe\\b' + ENS + EN_SECRE + '(\\d{1,3})(?::(\\d{1,2}))?\\b', 'g'),
      function (m, ctx) { return onSecEn('Darkhei Moshe, {sec}', 'Darkhei Moshe', m[1], ctx, null, m[2] + (m[3] ? ':' + m[3] : '')); }],
    [new RegExp('\\bP(?:e)?risha\\b' + ENS + EN_SECRE + '(\\d{1,3}):(\\d{1,2})', 'g'),
      function (m, ctx) { return onSecEn('Prisha, {sec}', 'Prisha', m[1], ctx, null, m[2] + ':' + m[3]); }],
    [new RegExp('\\b(?:(?:Pri|Peri) Megadim|PM)\\b[,\\s]*' + EN_SECRE + '(Eshel Avraham|Mishb[ae]tz?ot Zahav|Siftei Da[\'’]?at)' + ENS + EN_SECRE + '(\\d{1,3}):(\\d{1,3})', 'g'),
      function (m, ctx) { return pmd(m[2], m[1] || m[3], ctx, m[4] + ':' + m[5]); }],
    [new RegExp('\\b(Mishb[ae]tz?ot Zahav)' + ENS + EN_SECRE + '(\\d{1,3}):(\\d{1,3})', 'g'),
      function (m, ctx) { return pmd(m[1], m[2], ctx, m[3] + ':' + m[4]); }],
    // works Sefaria does not have, cited with a location: marked and named
    // the Rashba's Torat HaBayit, long or short, by house and gate: "Torat Ha-bayit He-arokh 4:1", "Ha-katzar 3:7",
    // "Torat Ha-bayit Ha-arokh, Bayit 2, Sha’ar 3". Sefaria has every gate (7 houses of 5, 5, 7, 4, 6, 5, 7); a bare
    // "Torat Ha-bayit 4:1" does not say which of the two and stays plain
    [/\bTorat Ha-?[Bb]ayit,?\s+(?:(H[ae]-?[Aa]r[uo]c?kh?|H[ae]-?[Aa]ro[cj]h?)|(Ha-?[Kk]atz?s?ar))[,\s]+(?:(?:Bayit|Bait)\s+(\d)[,\s]+(?:(?:end of|fin du|final do|fin del)\s+)?Sha[’']?ar\s+(\d)|(\d):(\d))(?!\d)/g,
      function (m) {
        var b = +(m[3] || m[5]), g = +(m[4] || m[6]), N = [5, 5, 7, 4, 6, 5, 7];
        if (!b || b > 7 || !g || g > N[b - 1]) return null;
        var O = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh'];
        return linked('Torat HaBayit Ha' + (m[1] ? 'Aroch' : 'Katzar') + ', The ' + O[b - 1] + ' House, ' +
          (b === 7 && m[1] ? "The Women's House, " : '') + 'The ' + O[g - 1] + ' Gate', 'Torat HaBayit');
      }],
    [new RegExp('\\b(' + NOT_ON_SEFARIA.join('|') + ')(?![A-Za-zÀ-ÿ])' + ENS + '(?:(?:vol(?:ume)?\\.?|part)\\s*[IV\\d]+,?\\s*|[A-Z][A-Za-zḤḥ.]{0,6}\\s+|ch(?:apter)?\\.?\\s*|(?:Ora[jḥch]+ [JḤC]h?a[ií]m|[YI]or[eé]h? De[\'’]?[aá]h?|Even Ha-?[Ee]zer|J[oó]shen Mishpat),?\\s+|§\\s*)?\\d{1,4}(?:[:.]\\d{1,4})*', 'g'),
      function (m) { var w = /^SSK$/.test(m[1]) ? 'Shemirat Shabbat Ke-Hilkhata' : /^Asei Lecha Rav$/.test(m[1]) ? 'Aseh Lekha Rav' : m[1]; return Object.assign(named(w + ' ' + NO_SEF), {work: w}); }]
  ];
  EN_WORKS.push(GEN_EN);
  HE_WORKS.push(GEN_HE);
  function pmd(partName, mark, ctx, loc) {
    var part = /^E/.test(partName) ? 'Eshel Avraham' : /^S/.test(partName) ? "Siftei Da'at" : 'Mishbezot Zahav';
    var allowed = part === 'Eshel Avraham' ? ['OC'] : part === "Siftei Da'at" ? ['YD'] : ['OC', 'YD'];
    var s = enSec(mark, ctx, allowed);
    if (!s && allowed.length === 1) s = {sec: allowed[0], by: 'work'};
    if (!s) return named('The Peri Megadim’s Mishbetzot Zahav is on Orach Chayim and Yoreh De’ah, and neither this citation nor this chapter says which.');
    var r = linked('Peri Megadim on ' + SEC_EN[s.sec] + ', ' + part + ' ' + loc, 'Peri Megadim'); r.sec = s.sec; r.secBy = s.by; return r;
  }

  // English spellings rewritten into ones the grammar reads (positions map back, as for Hebrew)
  var EN_NORM = [
    [/(^|[^A-Za-zḥḤ'’])((?:[A-Z][A-Za-zḥḤ'’]*)(?:[\s\-]+[A-Za-zḥḤ'’]+){0,2})(?=\s+\d{1,3}[ab]\b)/g,
      function (m) {
        var toks = m[2].split(/([\s\-]+)/);   // words and their separators
        for (var i = 0; i < toks.length; i += 2) {
          var name = toks.slice(i).join(''), t = tractEn(name);
          if (t) return t === name ? null : m[1] + toks.slice(0, i).join('') + t;
        }
        return null;
      }],
    [/\bArukh Ha-?[Ss]hul(?:ch|ḥ)an\b/g, function () { return 'Aruch HaShulchan'; }],
    // "Mishnah Berurah 124: 21" (a space after the colon); "Rema states in 462:4" (a verb between the name and the place)
    [/(\b[A-Za-zḥḤ][A-Za-zḥḤ.'’]*\s+\d{1,3}):\s+(\d{1,3})(?![\d:])/g, function (m) { return m[1] + ':' + m[2]; }],
    [/\b(Rema|Rambam|Ramban|Rashba|Mishnah Berurah|Magen Avraham|Taz|Shakh)\s+(?:states|writes|wrote|rules|ruled|explains|explained)\s+in\s+(?=\d{1,3}:\d)/g,
      function (m) { return m[1] + ' '; }],
    [/\bShabbat Ha-Aretz\b/g, function () { return 'Shabbat HaAretz'; }],
    [/\bB[ie][’']?ur Hala(?:kh|ch)ah?\b/g, function () { return 'Beur Halakha'; }],
    // Zemanim's own short forms (16 Dec 2026): dotted "M.B. 489:5", "Sh.A., O.C. 489:7", "K.H.C. 489:83" and
    // lower-case "sa oĥ 696:3", "mb 551:6", "bhl", "ahs", read only right before a number
    [/\b(M\.B|B\.H|M\.A|K\.H\.C|Sh\.A|S\.A|O\.C|Y\.D|E\.H)\.(?=,?\s*(?:(?:O\.C|Y\.D|E\.H)\.,?\s*)?\d{1,3}:\d)/g,
      function (m) { return ABBR_DOT[m[1]]; }],
    [/(?<![A-Za-zÀ-ÿḥĥḤĤ])(sa|mb|ma|bhl|ahs|sah|khc|o[ĥḥ]|yd)(?=,?\s+(?:(?:o[ĥḥ]|yd)\s+)?\d{1,3}:\d)/g,
      function (m) { return /^o/.test(m[1]) ? 'OḤ' : m[1].toUpperCase(); }]
  ];
  var ABBR_DOT = {'M.B': 'MB', 'B.H': 'BHL', 'M.A': 'MA', 'K.H.C': 'KHC', 'Sh.A': 'SA', 'S.A': 'SA', 'O.C': 'OC', 'Y.D': 'YD', 'E.H': 'EH'};

  /* ── Har Bracha's own Spanish and French citation forms (2026-11-22) ─────────────────────────────────
   * The official es/fr chapters cite in their own spelling, which the grammar does not read: measured,
   * 0.16 links per 1,000 characters against 1.49 in the official English (tools/cite_audit.js).
   * "Talmud Babilonio Tratado de Berajot 35(A)", "Shulján Aruj Oraj Jaím 65:1", "Mishná Berurá 185:1",
   * "Rambám Hiljot Terumot 3:23"; "Choul‘han ‘Aroukh 204, 1", "Michna Beroura 200, 9", "‘Houlin 106a", "Dt 8, 10".
   * Each is rewritten to the English house form before the grammar reads it, like EN_NORM; the forms are
   * distinct enough that none occurs in English text. A tractate is accepted only when its folded name
   * is one of the 63 (a word that only looks like one stays text). */
  function foldXl(s, fr) {
    s = String(s).replace(/[‘’ʿʾ`]/g, "'").normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    if (fr) s = s.replace(/'h/g, 'X').replace(/ch/g, 'sh').replace(/X/g, 'ch').replace(/ou/g, 'u').replace(/q/g, 'k');
    else s = s.replace(/j/g, 'ch');
    return s.replace(/kh/g, 'ch').replace(/gu(?=[ei])/g, 'g').replace(/y/g, 'i').replace(/t[sz]/g, 'z').replace(/c(?!h)/g, 'k')
      .replace(/b/g, 'v').replace(/([^cs])h/g, '$1').replace(/^h/, '').replace(/[^a-z]/g, '').replace(/(.)\1+/g, '$1').replace(/h$/, '');
  }
  var TR_XL = {};
  TRACTATES.forEach(function (r) { [r[0]].concat(r.slice(2)).forEach(function (n) { TR_XL[foldXl(n)] = r[0]; }); });
  ['Beitsa', 'Betsa', 'Bétsa'].forEach(function (n) { TR_XL[foldXl(n, true)] = 'Beitzah'; });
  // spellings the books use that the list does not hold (measured across every language, 2026-12-16)
  [['Ohalot', 'Oholot'], ['Ahalot', 'Oholot'], ['Uktzin', 'Oktzin'], ['Uktsin', 'Oktzin'], ['Ouktsin', 'Oktzin'], ['Dmai', 'Demai'], ['Taharot', 'Tahorot'], ['Teharot', 'Tahorot'], ['Toharot', 'Tahorot'], ['Shvuot', 'Shevuot']].forEach(function (p) {
    TR_XL[foldXl(p[0])] = p[1]; TR_XL[foldXl(p[0], true)] = p[1]; TR_EN[foldTr(p[0])] = p[1]; });
  function tractXl(s, fr) { return TR_XL[foldXl(s, fr)] || ''; }
  var SEC_XL = function (s) {   // a section named in Spanish or French
    var f = foldXl(s || '', /['‘’]h|ou/i.test(s || ''));
    if (/^ora/.test(f)) return ', Orach Chayim';
    if (/^io/.test(f)) return ", Yoreh De'ah";
    if (/^even/.test(f)) return ', Even HaEzer';
    if (/^(?:ch|sh)o/.test(f)) return ', Choshen Mishpat';
    return '';
  };
  var TNK_FR = {'Gn': 'Genesis', 'Ex': 'Exodus', 'Lv': 'Leviticus', 'Nb': 'Numbers', 'Dt': 'Deuteronomy', 'Jos': 'Joshua',
    'Jg': 'Judges', '1 S': 'I Samuel', '2 S': 'II Samuel', '1 R': 'I Kings', '2 R': 'II Kings', 'Is': 'Isaiah', 'Jr': 'Jeremiah',
    'Ez': 'Ezekiel', 'Os': 'Hosea', 'Jl': 'Joel', 'Am': 'Amos', 'Ab': 'Obadiah', 'Jon': 'Jonah', 'Mi': 'Micah', 'Na': 'Nahum',
    'Ha': 'Habakkuk', 'So': 'Zephaniah', 'Ag': 'Haggai', 'Za': 'Zechariah', 'Ml': 'Malachi', 'Ps': 'Psalms', 'Pr': 'Proverbs',
    'Jb': 'Job', 'Ct': 'Song of Songs', 'Rt': 'Ruth', 'Lm': 'Lamentations', 'Qo': 'Ecclesiastes', 'Est': 'Esther', 'Dn': 'Daniel',
    'Esd': 'Ezra', 'Ne': 'Nehemiah', '1 Ch': 'I Chronicles', '2 Ch': 'II Chronicles'};
  Object.keys(TANAKH_ALIAS).forEach(function (k) { if (/[èéïÉ]|Nombres|Exode|Juges|Rois|Psaumes|Proverbes/.test(k)) TNK_FR[k] = TANAKH_ALIAS[k]; });
  var A = "[‘’'ʿ]";   // the French texts write ‘ before a ḥ or an ayin
  var LOCC = '(\\d{1,3})(?:\\s*,\\s*(\\d{1,3})(?![\\d,]*\\s*km))?';   // "204, 1" = 204:1
  var loc2 = function (a, b) { return a + (b ? ':' + b : ''); };
  // French works by their French names → the house form; the location "n, n" becomes "n:n"
  var FR_WORKS = [
    [A + '?Choul' + A + '?han ' + A + '?Aroukh(?:,?\\s+(Ora' + A + '?h ' + A + '?Ha[iï]m|Yor[eé] D[eé]' + A + '?a|Even Ha' + A + '?[eé]zer|' + A + '?Hochen Mich?pat))?', function (m) { return 'Shulchan Arukh' + SEC_XL(m[1]); }],
    ['Michna Beroura', function () { return 'Mishnah Berurah'; }],
    ['B[eé]our Halakha', function () { return 'Beur Halakha'; }],
    ['Maguen Avraham', function () { return 'Magen Avraham'; }],
    ['Tour[eé] Zahav', function () { return 'Taz'; }],
    ['Beit Yossef', function () { return 'Beit Yosef'; }],
    ['Birk[eé] Yossef', function () { return 'Birkei Yosef'; }],
    [A + '?Hay[eé] Adam', function () { return 'Chayei Adam'; }],
    ['Kaf Ha' + A + '?ha[iï]m', function () { return 'Kaf HaChaim'; }],
    [A + '?Aroukh Hachoul' + A + '?han', function () { return 'Aruch HaShulchan'; }],
    ['Elya Rabba', function () { return 'Eliya Rabba'; }],
    ['Cha' + A + '?ar Hatsioun', function () { return 'Shaar HaTziyun'; }]
  ];
  var SEC_ES = '(?:,?\\s+(Oraj Ja[ií]m|[YI]or[eé]h? De' + A + '?[aá]h?|Even Ha-?[Ee]zer|J[oó]shen U?[Mm]ishpat))?';
  var PH_ES = {};
  [['Shabat', 'Shabbat'], ['Pesaj', 'Pesach'], ['Tefilá', 'Prayer'], ['Mo’adim', 'Festivals'], ['Moadim', 'Festivals'],
    ['Berajot', 'Berakhot'], ['Kashrut', 'Kashrut'], ['Zmanim', 'Zemanim'], ['Zemanim', 'Zemanim'], ['Sucot', 'Sukkot'],
    ['Iamim Noraim', 'Days of Awe'], ['Tefilat Nashim', "Women's Prayer"], ['Taharat HaMishpajá', 'Family Purity'],
    ['Mishpajá', 'Family'], ['Likutim', 'Likkutim I']].forEach(function (r) { PH_ES[foldXl(r[0])] = r[1]; });
  var ES_WORKS = [
    ['Shulj[aá]n Aruj' + SEC_ES + '(?! HaRav)', function (m) { return 'Shulchan Arukh' + SEC_XL(m[1]); }],
    ['R[ae]m[aá]' + SEC_ES, function (m) { return 'Rema' + SEC_XL(m[1]); }],
    ['Sha(?:j|ch)' + SEC_ES, function (m) { return 'Shakh' + SEC_XL(m[1]); }],
    ['Tsits Eliezer', function () { return 'Tzitz Eliezer'; }],
    ['Jatam Sofer' + SEC_ES, function (m) { return 'Chatam Sofer' + SEC_XL(m[1]); }],
    ['Pitjei Teshuv[aá]', function () { return 'Pitchei Teshuva'; }],
    ['Jojmat Adam', function () { return 'Chokhmat Adam'; }],
    ['(Bereshit|Shemot|Va[iy]ikr[aá]|B[ae]midbar|Devarim|Kohelet) Rab[aá]', function (m) { var c = m[1].charAt(0).toLowerCase(); return c === 'v' ? 'Vayikra Rabbah' : c === 'b' && /mid/.test(m[1]) ? 'Bamidbar Rabbah' : m[1].replace(/á/, 'a') + ' Rabbah'; }],
    ['Vaikr[aá]', function () { return 'Vayikra'; }],
    ['Shulj[aá]n Aruj HaRav', function () { return 'Shulchan Arukh HaRav'; }],
    ['Mishn[aá] Berur[aá]', function () { return 'Mishnah Berurah'; }],
    ['Turei Zahav', function () { return 'Taz'; }],
    ['Siftei Coh?en', function () { return 'Shakh'; }],
    ['Aruj HaShulj[aá]n', function () { return 'Aruch HaShulchan'; }],
    ['Kaf HaJa[ií]m', function () { return 'Kaf HaChaim'; }],
    ['Beur Halaj[aá]', function () { return 'Beur Halakha'; }],
    ['Magu[eé]n Abraham', function () { return 'Magen Avraham'; }],
    ['Shaar Hatzi[uú]n', function () { return 'Shaar HaTziyun'; }],
    ['Sefer Hajinuj', function () { return 'Sefer Ha-ḥinukh'; }],
    ['Jay[ei]i? Adam|Jaié Adam', function () { return 'Chayei Adam'; }]
  ];
  var NB_ED = '(?:(?:segunda|second[e]?|deuxi[eè]me|primera|primeira|first|premi[eè]re)\\s+(?:edici[oó]n|edi[cç][aã]o|[eé]dition|edition))';
  var NB_SEC = "(YD|O[ḤHC]|EH|[ḤH]M|Yoreh De['’]?ah|Ora[ḥc]h? [ḤC]h?ay?y?im|Even Ha-?[Ee]zer|[ḤC]h?oshen Mishpat)";
  function nbSec(x) { return /^Y/i.test(x) ? 'YD' : /^O/i.test(x) ? 'OḤ' : /^E/i.test(x) ? 'EH' : 'ḤM'; }
  var XL_NORM = [
    // the Tur with its section as the Spanish and Portuguese write it: "Tur Oraj Jaím 290", "Tur Ioré Deá 87" (C4)
    [/\bTur,?\s+(Oraj Ja[ií]m|[YI]or[eé]h? De[aá]h?|Even Ha-?[Ee]zer|J[oó]shen Mishpat)(?=[,\s]+\d)/g,
      function (m) { return 'Tur' + SEC_XL(m[1]); }],
    // spellings of works the grammar reads (C6): "Eliyah Rabbah" is the Eliya Rabba, "Pitchei Teshuvá" the Pitchei Teshuva
    [/\bEliyah Rabbah?(?=[,\s]+\(?\s*(?:(?:O[ḤHC]|YD|EH|[ḤH]M)\s+)?\d)/g, function () { return 'Eliya Rabba'; }],
    [/\bPitchei Teshuv[aá](?![\p{L}])/gu, function () { return 'Pitchei Teshuva'; }],
    // the Noda Bi-Yehuda by its edition: "Tinyana, YD 10", "Mahadura Kamma, YD 28", "segunda edición, YD 210",
    // "(YD, Segunda Edição, 180)", "parte 2, YD 210", "YD deuxième édition 184" become "YD 2:10" as the grammar reads it
    [new RegExp('\\b(Noda B(?:i-?|’)Yehud[aá]h?)(,?\\s*\\(?\\s*)(?:(?:Mahadur[aá]\\s+)?(Kamm?a|Tinyana|Tiniana)|(part[e]?|partie)\\s+([12])|' + NB_ED + ')' +
      '[,\\s]+' + NB_SEC + '(?:[,\\s]+(?:' + NB_ED + '))?[,\\s]+(\\d{1,3})(?![\\d:])', 'gi'),
      function (m) {
        var v = m[3] ? (/^K/.test(m[3]) ? 1 : 2) : m[5] ? +m[5] : 0;
        if (!v) v = /(?:primer|first|premi|1)/i.test(m[0].slice(m[1].length + m[2].length).split(/YD|O[ḤHC]|EH|[ḤH]M/)[0] + (m[0].match(/(?:YD|O[ḤHC]|EH|[ḤH]M)[,\s]+([^\d]*)/) || ['', ''])[1]) ? 1 : 2;
        return 'Noda Bi-Yehuda' + m[2] + nbSec(m[6]) + ' ' + v + ':' + m[7];
      }],
    [new RegExp('\\b(Noda B(?:i-?|’)Yehud[aá]h?)(,?\\s*\\(?\\s*)' + NB_SEC + '[,\\s]+' + NB_ED + '[,\\s]+(\\d{1,3})(?![\\d:])', 'gi'),
      function (m) { return 'Noda Bi-Yehuda' + m[2] + nbSec(m[3]) + ' ' + (/(?:primer|first|premi)/i.test(m[0]) ? 1 : 2) + ':' + m[4]; }],
    // a tractate with a folio: "(Talmud Babilonio) Tratado de Berajot 35(A)" · "‘Houlin 106a"
    [/(?:Talmud Babilonio,?\s+)?(?:Tratado de\s+)?((?:[‘'’]?[A-ZÁÉÍÓÚ][A-Za-zÀ-ÿ'’‘]*)(?:\s+[A-ZÁÉÍÓÚa-z][A-Za-zÀ-ÿ'’‘]*){0,2}?)\s+(\d{1,3})\s*(?:\(([AaBb])\)|([ab])\b)/g,
      function (m) {
        // the name may follow a work: "Tosafot Guittin 36a" keeps "Tosafot" and reads "Guittin"
        var w = m[1].split(/\s+/), t = '', i;
        for (i = 0; i < w.length && !t; i++) {
          var n = w.slice(i).join(' '), fr = /[‘’']h|ou|ch/i.test(n) && !/j/.test(n);
          t = tractXl(n, fr) || tractXl(n, !fr);
        }
        if (!t || +m[2] < 2 || +m[2] > 176) return null;
        return w.slice(0, i - 1).concat([t]).join(' ') + ' ' + m[2] + (m[3] || m[4]).toLowerCase();
      }],
    // "Talmud de Jérusalem, Qidouchin 4, 12" · "Talmud Jerosolimitano Tratado de Berajot 4:1"
    [/Talmud (?:de J[ée]rusalem|Jerosolimitano),?\s+(?:Tratado de\s+)?([‘'’]?[A-Z][A-Za-zÀ-ÿ'’‘]*(?:\s+[A-Z][A-Za-zÀ-ÿ'’‘]*)?)\s+(\d{1,2})\s*[,:]\s*(\d{1,2})\b/g,
      function (m) { var t = tractXl(m[1], true) || tractXl(m[1]); return t ? 'Yerushalmi ' + t + ' ' + m[2] + ':' + m[3] : null; }],
    // "Mishná Tratado de Terumot 1:5" · "Pninei Halajá Pesaj 2:3"
    [/Mishn[aá],?\s+Tratado de\s+([A-ZÁÉÍÓÚ][A-Za-zÀ-ÿ'’]*(?:\s+[A-ZÁÉÍÓÚ][A-Za-zÀ-ÿ'’]*)?)\s+(\d{1,2}):(\d{1,2})\b/g,
      function (m) { var t = tractXl(m[1]); return t ? 'Mishnah ' + t + ' ' + m[2] + ':' + m[3] : null; }],
    [/Pninei Halaj[aá],?\s+((?:[A-Z][A-Za-zÀ-ÿ'’]*)(?:\s+[A-Za-zÀ-ÿ'’]+){0,2}?)\s+(\d{1,2})(?=[:\s,;)])/g,
      function (m) { var v = PH_ES[foldXl(m[1])]; return v ? 'Peninei Halakha: ' + v + ' ' + m[2] : null; }],
    // Maïmonide: "Maïmonide, Hilkhot Berakhot 1, 15" · "Maïmonide (Berakhot 6, 2)"; "sur …" is his Mishnah commentary
    [/Ma[iï]monide((?:,\s*|\s*\(\s*|\s+)(?:Hilkhot\s+)?[A-Z][^\d,;()]{1,40}?\s+)(\d{1,2}),\s*(\d{1,3})\b/g,
      function (m) { return /^\W*sur\b/.test(m[1]) ? null : 'Rambam' + m[1] + m[2] + ':' + m[3]; }],
    // "Rambám Hiljot Shejitá 11:6" → "Rambam Hilkhot Shechita 11:6"
    [/\bRamb[aá]m\b/g, function () { return 'Rambam'; }],
    // the Rishonim as the Spanish prose names them (Rambán, Rashbá, Ritbá, Rashí): "el Rambán (Shemot 18:1)"
    [/\bRamb[aá]n\b/g, function () { return 'Ramban'; }],
    [/\bRashb[aá](?![A-Za-zÀ-ÿ])/g, function () { return 'Rashba'; }],
    [/\bRit[bv][aá](?![A-Za-zÀ-ÿ])/g, function () { return 'Ritva'; }],
    [/\bRash[ií](?![A-Za-zÀ-ÿ])/g, function () { return 'Rashi'; }],
    // "Leyes del Sefer Torá 7:1" · "Leis de Tefilin 4:1": the Spanish and Portuguese for "Hilkhot"
    [/\b(?:Leyes|Leis)\s+(?:d[eao]s?\s+(?:l[ao]s?\s+)?|del\s+)(?=[A-ZÁÉÍÓÚ][^\d,;()]{1,40}?\s*,?\s*\d{1,2}:\d)/g, function () { return 'Hilkhot '; }],
    [/\bHi(?:lj|jl)ot\s+([A-ZÁÉÍÓÚ][^\d,;()]{1,40}?)(?=\s*,?\s*\d{1,2}:\d)/g,
      function (m) { return 'Hilkhot ' + m[1].replace(/j/g, 'ch').replace(/J/g, 'Ch').normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC'); }],
    // French Tanakh: "Dt 8, 10" · "Deutéronome 8, 10"
    [new RegExp('(^|[\\s(;])(' + Object.keys(TNK_FR).sort(function (a, b) { return b.length - a.length; }).join('|') + ')\\.?\\s+(\\d{1,3}),\\s*(\\d{1,3})\\b', 'g'),
      function (m) { return m[1] + TNK_FR[m[2]] + ' ' + m[3] + ':' + m[4]; }]
  ].concat(FR_WORKS.map(function (w) {
    // "Michna Beroura 272, 23" and "le Michna Beroura (272, 23)": the bracket stays, the grammar reads "(272:23)"
    return [new RegExp('(^|[^A-Za-zÀ-ÿ])(' + w[0] + ')(\\s+|\\s*\\(\\s*)' + LOCC, 'g'),
      function (m) { return m[1] + w[1](m.slice(2)) + (/\(/.test(m[m.length - 3]) ? ' (' : ' ') + loc2(m[m.length - 2], m[m.length - 1]); }];
  }), ES_WORKS.map(function (w) {
    return [new RegExp('(^|[^A-Za-zÀ-ÿ])(' + w[0] + ')(?=,?\\s+\\d|\\s*\\(\\s*\\d)', 'g'),
      function (m) { return m[1] + w[1](m.slice(2)); }];
  }));
  EN_NORM = EN_NORM.concat(XL_NORM, [GEN_NORM]);

  // returns [{start, end, ...hit}] for the works above; the caller masks them before the grammar runs
  function midrash(text, he, opts) {
    var ctx = ctxFor(opts), page = pageOf(opts && opts.ref);
    var out = [];
    (he ? HE_RULES.concat(PH_HE_RULES, HE_WORKS) : EN_RULES.concat(EN_WORKS)).forEach(function (rule) {
      var re = rule[0], m;
      re.lastIndex = 0;
      while ((m = re.exec(text))) {
        var s = m.index, e = m.index + m[0].length;
        if (he && m[0] && !/[א-ת]/.test(m[0].charAt(0))) s++;   // the boundary character the pattern consumed
        var r = rule[1](m, ctx, page);
        if (!r) { if (re.lastIndex === m.index) re.lastIndex++; continue; }
        if (r.lead) s += r.lead;
        if (r.cut) e -= r.cut;   // a range end that was read but is not part of the place ("ז - ראה")
        delete r.lead; delete r.cut;   // words read before the work's name are not part of the link
        var raw = text.slice(s, e).replace(/[\s,(]+$/, '');
        e = s + raw.length;
        // "Avkat Rokhel (siman 26)": a link that opened a bracket takes the closing one too
        if (r.close && /\([^)]*$/.test(raw) && text.charAt(e) === ')') { e++; raw += ')'; }
        delete r.close;
        if (out.some(function (h) { return s < h.end && e > h.start; })) continue;
        r.start = s; r.end = e; r.text = raw; r.sec = r.sec || ''; r.secBy = r.secBy || ''; r.ref = r.ref || '';
        out.push(r);
        if (re.lastIndex === m.index) re.lastIndex++;
      }
    });
    return out;
  }

  // No tractate of the Mishnah has more than 30 chapters or a chapter of more than 40 mishnayot, so a
  // tractate followed by bigger numbers ("Yam Shel Shlomo, Ḥullin 8:106") is another work's division.
  // CITE-RISHONIM (made by tools/make_cite_rishonim.mjs from Sefaria's /api/shape, 2026-12-18)
  var RISHONIM = {"rosh":{"Avodah Zarah":"1111111111101111111111111.11111111111111111111111111111111111111111111.111111111.11111111111111111111.111111111111111111111111111111111111","Bava Batra":"11111111111011111111111111111111111111111111111111111.1011111111111111111111111111.11110111111111111111111111111101111111111111111111111111111111111111111111111.11111111111111111.1111111111111111111111111111111.1111111111111111.1111.111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111","Bava Kamma":"111111111111111111111.11111111111001111.111011111111111.111111.11111111111111.111111111111111111.1111111111111111111.111111111111111111.11111111111111111111111111111.11111111111111111111111111111111111","Bava Metzia":"111111111111111111110111111111111111111111111111111111.111111111111111111111111111111.1111111101111111111111111111.111111111111111111111111.111111111111101101111111111111111111111111111111111111111111111111111111111111111.1111111111111111111.111111111111111111.11111111111111111111111111111111111.1111111111111111111111111111111111111111111111111.111111111","Beitzah":"1111111111111111111111111.1111111111111111111111111000000000.11111111111111111.11111111011111111.11111111111111","Bekhorot":"1111111111111111.11111.1111111.11111.1111111111111.11111111.11111111111.1111","Berakhot":"1111111111111111.111111111111111.1111111111111111111111111111111111111111111111111111111111.11111111111111111111111.111111111111111111111111.1111111111111111111111111111111111111111111.111111111111111111111111111111111111.111111.111111111111111111111111111111","Chullin":"1111111111111111111111111.11111111111111.111111111111111111111111111111111111111111111111111111111111111111111.1111111111.111111.1111111111.111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111.11111111111.11.11111","Eruvin":"11111111111111111111111100.1111111.1111111111.1111111111111111.1111111111111.11111111111111111111111.11111111111111.111111111.1111.111111111111111111110000","Gittin":"1111111111111111111.11111111111111111111111111111.111111111111.11111111111111111111111111111111111111111111111111.111111111111111111111111.11111111111111.111111111111111111111.1111111111111.111111111111111","Ketubot":"111111111111111111111111111111.1111111111111111111011111111111111.111111111.1111111111111111111111111111111111.1111111111111111111111111111111111111111.11111111111111111111111.111111111111111111111.11111111111111111.11111111111111111111111111111111.11111111111111111.11111111111111111111110110001.11111111.11111111111111111111","Kiddushin":"11111111111111111111110111111111111111111111111111111111111111111.1111111111111111111111011101111.111111111111111111.1111111111111111111111111111","Makkot":"111111111111101..1101111","Megillah":"111111111.1111111.111111111111111111111111.1111111111111","Moed Katan":"1111111111111111111111111111.1111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111","Nedarim":"11111111111.11111111111.11111111111111111.11111111111000000.11111000000.111111.111110.11111.1111111.11111111111.11111111000.00000000","Niddah":"11111.1111.11111.11.111.1111..11111111.11111111.11111111","Pesachim":"11111111111111.1111111111111111111111111111111.1111111111.111111111......111111111111111111111111111111111111111111","Rosh Hashanah":"1111111..1111111111111.11111111111111","Sanhedrin":"111111111111..11110111111111111101111111111111111111111.1101111111.1.111111.11111111.1111.11111.11.11111111","Shabbat":"111111111111111111111111111111111111111110.111111111111111111111111000.111111111111111111111111.1111111111111.111111.111111111111111111111.111111111111.111.11.11111.111.11.11.111111111110.111.11111111111111.111111111110.111111.11111111111.11111111111111.11.1111110111111111.1111111111111.11111","Shevuot":"0..111111111111111111111111111.111111111111111111111111111.111.11111111111111011111110111111.1111111111110111111","Sukkah":"1111111111111111111111111111111111111.11111111111111111111.11111111111111111111111111111111110.1111111","Taanit":"........................................","Yevamot":"111111111.111111011111.1111111111.111111111111111111111111111111111111111.111111.101111111111101111111.11111111.111111111.111.11111111.11.1111111111111111111.11111111111.1111.1101111111111.1111111111111","Yoma":".......1111111111111111111111111111"},"rk":{"Tefillin":["Rosh on Menachot, Hilchot Tefilin","1111111111111111111111111111111"],"Tzitzit":["Rosh on Menachot, Hilchot Tzitzit","11111111111111111111"],"Mezuza":["Rosh on Menachot, Hilchot Mezuza","111111111111111111"],"Sefer Torah":["Rosh on Menachot, Hilchot Sefer Torah","11111111111111111111"],"Mikvaot":["Rosh on Niddah, Hilchot Mikvaot","1111111111111111111111111111111111111"]},"tr":"11111111.1111111111111111111.1111111111111111.1111111111111111111111.111111111.111111111111111111111111111111.11111111111.111111111111111111.111.111.111111111.1111111.1111111111111111111111.11111.1111111111.11.111111111111.11111111111111111.1111111111111111111111.11111111111111111111111111111111.111111111.111111111111111.111111111.111111111111111.111.11111.111111111.11111.111.1111.11111111111.11111111111111111.11111.1111.11111111111111.11111111.11.1111111.11111111.111.111111.11.111111111111111.111.11111111111111111111111111111.111.1.111111110111111.111.11111111111.111111.11101111.11111111.11.1111111111.111111111.111.1111111.1.11111.11.11111.11111.11111.1111.11111111111.1111.10111111111111111111111111111111.111111111111.11111.111111111.1111111.1111111111111111.1111.111111.1111.111111.1111.1111111111111.111111111.11.11111.111111.111111.1111101111111.111111111111111.111111.11111111.1111111111111111.11111111111.11111.1111.111.11111111.11.111111.1111.1111111111.11111111.11111111.1111111111.11111111111.111.111111.111111111.1111.111111.11111111111111111111111111111111","rb":{"1":"00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000001000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000010000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000001000000000000000001","4":"111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111","5":"11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111","6":"1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111","7":"111111111111111111111111011111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111"},"rbt":{"Avodah Zarah":"0010000001111011011001111111111100000101110000000010100011101110111111000011111100010100000011000100111111111101111111111111111111011111111111111111111","Bava Batra":"0011111111111101100011111111000011111111111111111111111111111111111111111111111111111111111111111111111111011011110111101111111111111011111101110000011111111111111111111111111000100011111111111111011100011111011111111010001101110111110111011100011111111111111011111111111111111111111111111111011111010111011111101100111111011011111111111110111111111111","Bava Kamma":"0011111111111111111111111111111111111111111111111111111111111011101111111111111111111111111111111111110111100111111111111101110111111111111111111001101111111111111111111111111111111111111011111111111001011111111111010111111111111101111101","Bava Metzia":"0011111111101111111111111111111111101111111111110111111101101111111111111111111010111110111111111101111110110111111101011111101111111111111111111101101011101110111111000000111110111011111110011111000111100111101100111111100011101011111","Beitzah":"0011111111111111111111111111111111111011111111111101111111111111111111111111111","Berakhot":"00111111011000011111111111111111111011111111101111111111111111011111101111111111111111111111111111111111111000000000111001001","Chullin":"001111111111000111111111111111110111011111111111111111111111111111111101111111100011111111111111111111111111111110111100111001111010111111111111101111111111111110111111011110110110100111101111111111111110111110111111111111111010001100110111011111011111010111011011101111010101101101","Eruvin":"001111111111111111111111111111111111011110111111110111111011111111111111111111111111111111111111111111111000110111111111111111111111111111111111111111111111111111110111111111111111111111111111111011111111","Gittin":"001111111111110111111111111111111111011111111111101011111111011111111111111111110111111111111111111111111111110000111011111111011111110000011111111111111111110111111111111111111111","Ketubot":"0011111111111111111011111111111111011111111111111111111111111111111111111111111111111111101111111111110111111111111111011110111111111111111111111111111110111111111111111111111000111110000101010110100101011000000011011111","Kiddushin":"00111111111111111111111111111011111111111111111111111001100000000000000000000000111111111111111101111111111111111111111111111111111111110100000111001","Megillah":"001111111111111110100000000010001111111111111011111111111010111","Menachot":"00111110111111111110111011111111111111111110011101110101111101110011101001111111100110011110110111111001111101101100111100000010010010010101011111111110111000000011101000011011111110010100101001000000101","Nedarim":"0010011111111111111111111111111110111111111011111111111111111101101111111111101101111101011111111000010111111110111101110101111111111111111111111110000101101110011111111001101001011","Niddah":"00111111111100011101111111111011000111111111111111111110111101111101111111111010111110111111111111111111111111111111111111001111011111111","Rosh Hashanah":"001111111111111111111011111110111011111111111111111111111111011111111","Shabbat":"0011111111111111110011111111100111111111111111111111111111100000001111111111111111111111111111111111111111100000111111111010011111101111110000000100010000001000000001010101101000011111111111111111111111111111111111101101111111011111110000111111111111111111111111111101111011111111111111111011111111111000110111111","Shevuot":"0001101011101111110111011111101111111111111111111111111111111111111111111111111111111101111111111","Yevamot":"0011111111111111101111111111100011111111111111111111111111011111111101111111111111111111111111111011111111111111111111111100001111111110111111111011110101111111011111111110111111111111111101100111011110111111111111111111011111111111011111011111"},"rit":{"Avodah Zarah":"00100000011111101110101111111111010101101110111111111111111111111111111101111111111111110111111111111111111111111111111111111111111111111111111111111111","Berakhot":"0011111101111111110111111111111111111111111111111111111111111101111111111111111111111111111111111111111111111110011111100101111","Chullin":"001111111001001001000000000001000111111100000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000001101001000001100000010100000001111111111111111101111111111111111111100011110111111111111111110111000000000000000000000000000111111101110111111101111","Eruvin":"00111111111111111111111111111111111101111011111111111111111111111111111111111111111111111111111110011111000011111111111111111111111111111111111111111111111111111111111111111111111111111111111111111110111","Ketubot":"0011111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111110111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111101111111111111001","Kiddushin":"00111111111111110111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111110111111111111111111111011001110011111111111110111","Makkot":"00111111111111111111111111111011111111111111111","Megillah":"001111111111111111110000001000011111111111111111111111101111011","Moed Katan":"001111111111111111111111111111111111111111111111111111111","Nedarim":"0011100000001110101101001111111110110111110010110110111000111101101001000001111101111000011101111001111111111111100010100111111111111111010011011111100111111100011101001101110111111","Niddah":"0011111111111111111111111111111111111111111111111111111111110111111111111111111111111111111111111111111111111111011111111100111101101101","Pesachim":"0011011101111111110100001000000011000000110011011101111010111100000011111100111110111110111100111111111011110000000000000000000000000000000000000000000000000000000000000000000000000000000000000000010111111111111","Rosh Hashanah":"001111111111111111111111111111111111111111110011111111111110001111111","Shevuot":"00111110110111111111111111011111111111111111111111111111111111111111111111111111111111111111111011","Sukkah":"0011111111111111111111111111111111111111111111011110111111111111111111111111111111111111111111111111110111111111","Taanit":"001111110001000000111111111111101101111111110000011100001111","Yevamot":"0011111111111111111111111111111011111111111111111111111111111111111111111111111111111111111111111111111111111111111111101111111111111111111111111110101111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111","Yoma":"00111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111101111111111111111111111111111111111110111111"},"tos":{"Arakhin":"0011111111111111111111111111111111111111111111111111111111111111101","Avodah Zarah":"00111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111","Bava Batra":"001111111111111111111111111111011111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111101111111111111111111111111011111111111111101111111111011111111111111111111111111111011111110111111111111111111111111111111111111111111111111111111111111111111111111111111","Bava Kamma":"0011111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111100","Bava Metzia":"001111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111","Beitzah":"0011111111111111111111111111111111111111111111111110110101111111111111111111111","Bekhorot":"0011111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111110111","Berakhot":"0011111101111111111111111111111111111111110111111111111111111101111111111111111111111111111111111111111111111100010111011110000","Chagigah":"00111111111111111111111111111111111111111111111111111","Chullin":"0011111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111110111111111111111111110","Eruvin":"00111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111110111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111","Gittin":"001111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111101111111111111111111111010111111111111111111111111111111111111111111","Horayot":"0011111111111111","Keritot":"00111111111111111111111111111111111111111111111111000000","Ketubot":"00111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111101111111111111111111111111111111111111111111111111111111111111111111111","Kiddushin":"0011111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111101111111111111111111111111111111111110101111111111111111111111","Makkot":"001111111111111111010111111111111111111111111101","Megillah":"000111111111111111111011111111111111111111111111111111111111111","Meilah":"0011111111111111111111111111111111111111111","Menachot":"001111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111","Moed Katan":"00111111111111111111111111111110111111111111111111111111","Nazir":"001111111111111111111111111111111111111111111111111111111111111110111111111111111111111111111111111111111111111111111111111111111111","Nedarim":"00111111111111111111111111111111111111111101011111111111111111011111111111111110111111111111111111111111111111111111111111111111111111111100001000000000001111111111111111111111111111","Niddah":"0011111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111","Pesachim":"00111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111011111111111111111111111111111111111111111111111111111111111111111111111111111111110111111111111111111111101110111111111111111110","Rosh Hashanah":"001111111111111111111111111111111111111111111111111111111111111111111","Sanhedrin":"0011111111111111111111111111111111111111111111111111111111111111111111111111101111111110111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111000000000000000000000000000000000000000000000000","Shabbat":"00111111111111111111111111111111111111111111111111111111110011110111111111111111111111111111111111111111111111111111111111101111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111010111111111111111111111111111111111111111111111111111111111111011111111111111111111110011111111111","Shevuot":"00111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111","Sotah":"0011111111111111111111111111111111111111111111111111111110111111111111111111111111110001","Sukkah":"0011111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111110111111111","Taanit":"0011111111111111111111111111111111111111111110101011111111111","Temurah":"0011111111111111111111111111110111111111111111111111111111111111111","Yevamot":"0011111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111","Yoma":"0011111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111011111101111111111110111111101111001101111111111010111100011","Zevachim":"0011111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111011111111111011"},"trh":{"Berakhot":"00111111011111111111111111111011111111111111111111111111111111011111111111111111111111111111111111111111111111100111111101","Horayot":"0011111111111111111111111110","Kiddushin":"0011111111111111111111111111111111111111111101111111111111111011111111111111111111111111111101111111111111111111111111111111111111111111111101111111111111111111111","Niddah":"00111111111111111111111111111111111111110111111111111111111111111111111111111110111111111111111111111111111111111111111111111111111111111111111110"},"gra":{"YD":"1111111111111111111111111111111111111111111.111111111111111111111111111.11111.111111111111.111111.1111111111111111.1.1111.111.1111111111.111111111.111.1111111111111.111111.1111.111111111111111111.11111.1111111111111111111111111111111111.11111111111111111111.11111111.11111.111111111111.111111111111.11111111111111111111111111111111111111.11111.11..111111111111111111111111111111111.11.111111111111.11111111111.111111111.111111111111111111111.1111111.1111111111111111111111111.1111111111111111111111111111.11111111111.11111111.11111111111111111111111111111111111111.1111111111.1111111111111111.11111111111.11111.1111111111111111.11111.111111111111111.111111.111111111111111111111111111.11111.11111111111.1111.1111111111111.1111111111.11111111.1111111111111111111111111.111111111.11111111111111111111111111111111111111111111111.1111111111111111111.111111.11.1111111111111111111111111111111.1111.111111.1111111111111111111111111111111111111111111.111111111111111111111111111111111.11111111111111.1111111111.1111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111.1111111111111111.1111111111111111111.1111111111111111111111111111.111.1111111111.111111111111111111.1111111.1111.11111.11111111111.11111111111111111111111111111111111.111111111.111111111111111111111111111111111.111111111111111111111111111111111111111111111111.11.1111111111111.1111111111111111111111111111111.111.111111111111111111111.11111111111111111111111111111111111.1111111111111111111.1111111111111111111111111111111111111111111.111111111.111111111111111111111111111111.11111111111111111111111111111.11111111111111111.111111.111111111111111111111111111111111111111.111111111111111111.11111111111111111111.111111111111111111111111.111111111111111111111.11111111111111111111111111.111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.1111111111.11111111.1111111111111111111111111111111111111.11111111111.111111111111111111111111111111111111111.111111111111111111111.1111111111111111111111111111111111.111111111111111111111111111111111111111111.1111111111111111111111111111.111111111111111111111111.11111111111111111111.1111111111.111111111111111111111111111111111111111.11111111111111111111111111111111111111111.1111111111111111111111111111111111111111.1111111111111111111111111111111.1111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111.1111111111111111.111111111111111111111111111111111.1111111111111111111111111.111111111111111111111111111111111111111111111111.1111111111111111111111111.111111111111111111111.111111111111111111111111111111111111.11111111.111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111.11111.1111111111111111.1111111111111111111111111111111111111.111111111111111111111111111111111.111111.11111111111111111111111111111111111.1111111111111111111111111111111111.111111111111.1111.1111111111111111111.11111111111111111111111.111111.11111111111111111.111111111111111.11111.11111111111111111111.1.111111111.1111111.111111111111111111111111.1111111111.111111111111111111111111111.111111111111.111111.11111111111111111111111111111111111111111111111111111111.111111111111111111111.11111111111111111.11111111111111.111111.111111.11111111111.111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111..11111111111111..111111111111111111111.111111111111111111111111111111111111.1111111111111111.1111111111111.1111111111111.111111111111111111111111111111111111111111111111111111111111111111111111.111111111.1111111111111111111111111111111.1111111111111111.111111111111111111111.111111111111111.111111.111111111111111111111111111.1111111111111.1111111.111111111111111111111111111.11111111111111111111111.1111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111.11111111.11111111111.1111.111111111111111111.111111111111111111111.111111111111111111111111111111111111.1111111111111.11111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111.1111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111.11111111.1111111.1111111.111111111111111111111.111.1111111.111.111111111.1111.111.1111111.11111111.11111111111111.1111111111111111111111111111.1111111111111111111111111111111111111111111111111.1111111111111111.1.1111111111111111111111111111.1111111111111111111111111111111111111111.1.1111.1111.1.111111111111.1111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111.11111.111111.1111111111111111111111111111111111111111111111111111111111.1111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111.111111111111111111111111.111111111111111111111111.11111111111111111111111.1111111111111111111111111111111111111.111111111111111111111111111111111111.11111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111.1111111111111111111111.1111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111.1111111.1111111.111111111111111111111.11111111.111111111111111111111111.1111111111111111111.111111111111111111.11.1.11111111111111111.11111111111111111111.111111111111111111111111111111111111.1111111111111111111.1.1111111.1111111111.1111111111111.1111111111111111111111111.1111111111111111111111111111111111111111111111111.1111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111.1111111111111.1111.11111111111111111111111.11111.1111111.11111111111111.111111111.11111111111111111111111111111..1111.1111111.111111111.1111.11111111111111111111111111111111111111.11111.111111.111111.11111111111111111111.1111.111111111111111111111.11111111111111.111.11.11111111111111111.111.1111111111111111111111111111111111111111111111111111111111111111111.1111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111.11111111.1111111111111111.11111111111111111111111.111111.111..111111111111111111111111111111111111111111111111.111111111111111111.11111.111111.111111111111.1111.11.111.11111111111.111111111.1111111111111.111111111..111.1111.1111111111111.1111111111111111111111111111111111.11111111111111.111111111111111.11111111111111111111111.11111111.1111111111.1111111111.1111111111.11111111111111.1111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11.111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111.111111111111.1.111111.1111.1111111111111111111111111111111111111111111111111111.111111111111111111.1111..11111111.111111111.1.1.1.11.1.11.11.11.1.11..11.11..1.1111.111111111.1111111.1111111111.1.1.11.11111.11.1.1111111111111111111.1111.11111111111111111111111.11111111111111.111111111111111111111.11111111.1.1111111111111111.11.11111111111111111111111111111111.111111111.111.1111.11111111.111.1111.111.111.1111111111111111.111111111111.11111111.11111111111.11111111111.1111.1111.111.11.11.1111111111111111.111111.11111111.111111111.1111","EH":"11111111111111111111111111111111111.11111111111111111111111111111111111111111.11111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111.11111.111111111.1111111111111.11111111111111111111111111.1111111111.11111111111111111111111111111111111111111111111111111..11111111111111111111111111111111111111111111111111.1111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111.11.11111111111.1111111111111111111111111111111.11111111111111111111111111.11111111111111111.111.1111111111111111111111111111111.111111111111111.111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111.111111111111.111111111111111111111.11111111111111.1111111.11111111111.1111111111111111111111111111111111.111111111111111.111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111.111111111111111.111111111.1111111.11111111111111111111111111111111.11111111.11111111111111111111111.11111111111111.11111111111111111.1111.1111111.1111.111111111111111111111111.11111111111111.11.1111111111.11.111111111111111111111111.11111111.1111.11.111..111111111.111111111111111111111111111111111.11.111111111111.111.11111111111111111111111111111111111111111111111111111.1111111111111111.1111111111111111.1111111111111.11111111111111111111111111111111111111111111111111.11111111..1111111111.1111.11111111111111111.11111111111111111.1111111111111111111111111111111111111111111.11111111111.11.11111111111111111111111111111111.111.111111111111111.111111111..111111111111111111111111111111111111111111111111.11111111111.1.111111111111111111.11111111.1111111111111111111111111111111111111111111111111111111111111.11111111111.111111111111.11111111111111111111111111111111111111111111111111111111.111111111.11111111111.111111111111111111111111111111111111111.11111.11111111111111111111.111111.111111111111111111111111111111111111.11111.11111111111111111111111111111.1111111111.1111111111111.111111111111.111111111.11111111111111111111.11111111.11111.11.1111111111111111111111111.111111111111111111111111111.111111111111111111111111.111111111111.1111111111111111111111111111111111111111111.11111111111111111.111111111111111.111111111111111111111111111111.111111111111111111111111.11111111111111111111111.11111111111111111.1111.1111111111111.1111111111111111111111.111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111.111111111111111.111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111.11111111111.111111111111111.111111.11111111111111111.11111111.11111111111111111.1111111.11111111.11111111111111111111111.111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111.1111111111111111.111111111111.111111111111111111.111.1111.11111111111.1111111111111.1.1111111111111111111.1111111.111111111111111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111.11111111111111111111111.11111111.11111111111111111111111111.11111111111111111111111111.1111111111.111.1111111111111.11111111111111111111111.111111111111111111111111111111111111.1111111111111111.1111111111111111.111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111.11111111111111.11111111111111111111111111111.11111111111111111111111111.111111111.11111111111111111111.11111.11111111111111111111111111.111111111111111111111111111111","CM":"11111111111111111111111111.11111111111.11111111111111111111111111111.11111111111111111111111.111111111111.1.1111111111111111111111111111111111111111111111111.111111111111111111111111.1111111111.11.11111111111111.111111111111111111111111111111.1111111111111111111.11111111111111111111111111111111.1111111111111111111111111.111111111.1111111111111111111.11111111111111111111.11.11111111.11.1111111111111111111111.11.111111.1111111111111111111111111111111111111111.1111111111111.111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111.111111111111111111111111111111111111.11111111111.1111.1111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111.1111111111111111111.11111111111111111111111111111111.1111.11111111111111111111111111111111111111111111111111111111111111111111111111.1111111111111.11111111111111111111111111111111111.111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111.11111111111111111111111111111.1111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.1111111.1111.111111111111111111111111111111111.1111111.1111111111111111111.111111111111.11.111111111111.11111.111111111111111111111111111.1111111.11111111111111111111111111.111.1111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111.1111111111111.11111111.111111.111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111.1111111111111111111111111111111.111111111111111111111111111.111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111.11111111111111111111111111111111111.111111111111111111111111.111111111111111111111111111111111111111111.111111111111111.1111111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111.111111111.111111111.111111111111111111111.111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111.111111111111111111.111111111111111111111111111111111111.111111111111111111111111111.111111111111111111111111111111.1111111111111111111111111111111111.1111111111111111111.111111111111111111111.1111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111.111111111111111111111111.111111111111111.11111111111111111111111111.1111111.11111111111111111111111111111111111111.111111111111111111111111111111111111.111111111111111111111.11111111111.1111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111.111111111111111.1111111111111111111111111111111.1111111111111111111111111111111111111111111111111.111111111111.11111111111.111111111111111111111.1111111111111111111111111.111111111.11111111111111111111111111.111111111.11111111111111111.11111111.1111111111111111111111111111111111111111.11111111111111111111111111.11111111111111111111111111111111111.111.1111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111.11.1111111111111.111111111111111111111111111111111111111111111111111111111.1111111111111111.11111111111111111111111111.1111.11111111111111111111111111111111111.11111111111111111.111111.11.1111.1111111111111111111.1111111.111111111111111111111111111111111111111111111111111.1111111111111111111111111111111.111111.11111111111.1111.111111.11111111111111111111111111111111111111111111111111111111111111111.11111111111.1.111111111111111111111111111111111111111111111111111111111111111111111.1111111111111.11111.11111111.111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111.111111111111111111.11111111111.1111111111.11111111.11111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111.1..1111.111111.11111.1111.111111111111111111111111111111111111111111111111111111111111111.111111111111111.111111111.111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111.11.11111..111.1111111111111111111111.11111111111111111111111111111.1111.11111111111111111111111111.1111.1111111.1111111111111111.11111.111111111111111111111111111111111111111.1111111111.1111111111111111111111111.1111.11111111111.11111111111111111111111111111111111.1111.111111111111111111111.11111111111111111111111.111111111.1111111111111111111111111111111111111.111.11111111111111111111.111111111111111111111111111111111111111111111.111111111111111111.11111111111111111111111111111111.1111111.1111111111111111111111111111111111111111111111111111111111111111.1111.111111111111111111111111111111111111.111111111111.11111111111.1111111111111111111111.1.11111111111111111111111111111111111111111111111111111.11111111111111111111111.11111111111111111111111111111.11.1111111111111111111111111111111.111111.1111111111111111111111.1.11111.1111111111.11111.11111111.11111111111.1111111111111111111111111111111111111111111111111111111.111111111.11111.111111111.111111111111111.1111111111111111111111111111111111111111.1111.1.111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111.111111111111.111111.111.11111111111111111111111.1111111111111111111111111111111111111.111111111111111111.1111111111111111111111111111111111111.1111111.111111111111111111111.111111111111111111111.1111111111111.111111111111111111111111111111111111111.111111.11111111111111111111111111111111111111111111111111111111111111.111111.11111111111.11111111111111111111111111111111111111111111111111111111111111111.1111.111111111.1111111.11111111111111111.111.111111111111111111111.11111111111111111111111111111111111111111.111111111.1111111111111111111111111111111.111.111111111111111111.1111111111.11111.1111111111111111111111111111111111111111.1111111111111.1111111.11111111.111111.111111111111111111.1111111111111111111.111.1111111111111111111111111111111.111111111111111111111111.11111111.11111111111111111111.111111111.11111111111111.1111111111111111111111111111111111111.111.1111111111111.111111.1111111111111111111111111111.111111.1111111111.111.11111111.111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111.111111.11111111.111.111111111.1111111111111.111111.11.111111111111.11111111111111.11.11111111111111.11111111111.11111.11111111111111111111111111.1111111.11111111.1111.11111111111.1111111.1111111111111111111111111111111111111111111.1111111.11111111.111111.1111111111.1111111111.1.11.11111111111111111.11111111111.11111.1.1111.11111.11.11.111.1.11111.11111111.111111111111111.11111111111111111111111111111111111111111111111.111111111.111111111111111111.1111.1111111111111111111.111111.1111111111.11111111111111111111.111111111111111111.1.111.11111111111..11111111111111111111111111..11111111111111111111111111111.11..111111.1.1111111111111.11111111111111.1111.111111111111111111111111.111111.1111111.11111111111111.11111111111.1111111111111111.1111111111111111111111.1111111111111111111111111111111111.111111111111.111111.1111.1111111111.111.111111111111111111111111111111111111111111.1111111.111111111.111.111111111111.111111.111111111111111111111.1.11.11111111111111111111111111.11111.111111.11111.11111111.111111111.11111.11111.11111111111111.1111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111.111111111111111111111111111111111111111.111111111111111111111111.11111.111.11111111111.111.11111111111111111111.11.111111111.111111.111111111111111.1.11111.111111111.111.11.11.11111111.11.111.11111111111111111111111111111111111111111111111111.11111111111.111111111.111111.1111111111111.1111.11111.111.1111111111111111111111111111111111111111.111111111.1111111111111111111111111111111111111111111111111111111111111111.111111111111111111111.1111.11111111111.111111111111111111111.1111111111111111111111.1.11111111"}};
  // /CITE-RISHONIM
  // CITE-BOUNDS (made by tools/make_cite_bounds.mjs from Sefaria's /api/shape, 2026-11-22)
  var BOUNDS = {"v":{"Genesis":"31.25.24.26.32.22.24.22.29.32.32.20.18.24.21.16.27.33.38.18.34.24.20.67.34.35.46.22.35.43.54.33.20.31.29.43.36.30.23.23.57.38.34.34.28.34.31.22.33.26","Exodus":"22.25.22.31.23.30.29.28.35.29.10.51.22.31.27.36.16.27.25.23.37.30.33.18.40.37.21.43.46.38.18.35.23.35.35.38.29.31.43.38","Leviticus":"17.16.17.35.26.23.38.36.24.20.47.8.59.57.33.34.16.30.37.27.24.33.44.23.55.46.34","Numbers":"54.34.51.49.31.27.89.26.23.36.35.16.33.45.41.35.28.32.22.29.35.41.30.25.18.65.23.31.39.17.54.42.56.29.34.13","Deuteronomy":"46.37.29.49.30.25.26.20.29.22.32.31.19.29.23.22.20.22.21.20.23.29.26.22.19.19.26.69.28.20.30.52.29.12","Joshua":"18.24.17.24.15.27.26.35.27.43.23.24.33.15.63.10.18.28.51.9.45.34.16.33","Judges":"36.23.31.24.31.40.25.35.57.18.40.15.25.20.20.31.13.31.30.48.25","I Samuel":"28.36.21.22.12.21.17.22.27.27.15.25.23.52.35.23.58.30.24.42.16.23.28.23.44.25.12.25.11.31.13","II Samuel":"27.32.39.12.25.23.29.18.13.19.27.31.39.33.37.23.29.32.44.26.22.51.39.25","I Kings":"53.46.28.20.32.38.51.66.28.29.43.33.34.31.34.34.24.46.21.43.29.54","II Kings":"18.25.27.44.27.33.20.29.37.36.20.22.25.29.38.20.41.37.37.21.26.20.37.20.30","Isaiah":"31.22.26.6.30.13.25.23.20.34.16.6.22.32.9.14.14.7.25.6.17.25.18.23.12.21.13.29.24.33.9.20.24.17.10.22.38.22.8.31.29.25.28.28.25.13.15.22.26.11.23.15.12.17.13.12.21.14.21.22.11.12.19.11.25.24","Jeremiah":"19.37.25.31.31.30.34.23.25.25.23.17.27.22.21.21.27.23.15.18.14.30.40.10.38.24.22.17.32.24.40.44.26.22.19.32.21.28.18.16.18.22.13.30.5.28.7.47.39.46.64.34","Ezekiel":"28.10.27.17.17.14.27.18.11.22.25.28.23.23.8.63.24.32.14.44.37.31.49.27.17.21.36.26.21.26.18.32.33.31.15.38.28.23.29.49.26.20.27.31.25.24.23.35","Hosea":"9.25.5.19.15.11.16.14.17.15.11.15.15.10","Joel":"20.27.5.21","Amos":"15.16.15.13.27.14.17.14.15","Obadiah":"21","Jonah":"16.11.10.11","Micah":"16.13.12.14.14.16.20","Nahum":"14.14.19","Habakkuk":"17.20.19","Zephaniah":"18.15.20","Haggai":"15.23","Zechariah":"17.17.10.14.11.15.14.23.17.12.17.14.9.21","Malachi":"14.17.24","Psalms":"6.12.9.9.13.11.18.10.21.18.7.9.6.7.5.11.15.51.15.10.14.32.6.10.22.12.14.9.11.13.25.11.22.23.28.13.40.23.14.18.14.12.5.27.18.12.10.15.21.23.21.11.7.9.24.14.12.12.18.14.9.13.12.11.14.20.8.36.37.6.24.20.28.23.11.13.21.72.13.20.17.8.19.13.14.17.7.19.53.17.16.16.5.23.11.13.12.9.9.5.8.29.22.35.45.48.43.14.31.7.10.10.9.8.18.19.2.29.176.7.8.9.4.8.5.6.5.6.8.8.3.18.3.3.21.26.9.8.24.14.10.8.12.15.21.10.20.14.9.6","Proverbs":"33.22.35.27.23.35.27.36.18.32.31.28.25.35.33.33.28.24.29.30.31.29.35.34.28.28.27.28.27.33.31","Job":"22.13.26.21.27.30.21.22.35.22.20.25.28.22.35.22.16.21.29.29.34.30.17.25.6.14.23.28.25.31.40.22.33.37.16.33.24.41.30.32.26.17","Song of Songs":"17.17.11.16.16.12.14.14","Ruth":"22.23.18.22","Lamentations":"22.22.66.22.22","Ecclesiastes":"18.26.22.17.19.12.29.17.18.20.10.14","Esther":"22.23.15.17.14.14.10.17.32.3","Daniel":"21.49.33.34.30.29.28.27.27.21.45.13","Ezra":"11.70.13.24.17.22.28.36.15.44","Nehemiah":"11.20.38.17.19.19.72.18.37.40.36.47.31","I Chronicles":"54.55.24.43.41.66.40.40.44.14.47.41.14.17.29.43.27.17.19.8.30.19.32.31.31.32.34.21.30","II Chronicles":"18.17.17.22.14.42.22.18.31.19.23.16.23.14.19.14.19.34.11.37.20.12.21.27.28.23.9.27.36.27.21.33.25.33.27.23"},"m":{"Berakhot":"5.8.6.7.5.8.5.8.5","Peah":"6.8.8.11.8.11.8.9","Demai":"4.5.6.7.11.12.8","Kilayim":"9.11.7.9.8.9.8.6.10","Sheviit":"8.10.10.10.9.6.7.11.9.9","Terumot":"10.6.9.13.9.6.7.12.7.12.10","Maasrot":"8.8.10.6.8","Maaser Sheni":"7.10.13.12.15","Challah":"9.8.10.11","Orlah":"9.17.9","Bikkurim":"11.11.12.5","Shabbat":"11.7.6.2.4.10.4.7.7.6.6.6.7.4.3.8.8.3.6.5.3.6.5.5","Eruvin":"10.6.9.11.9.10.11.11.4.15","Pesachim":"7.8.8.9.10.6.13.8.11.9","Shekalim":"7.5.4.9.6.6.7.8","Yoma":"8.7.11.6.7.8.5.9","Sukkah":"11.9.15.10.8","Beitzah":"10.10.8.7.7","Rosh Hashanah":"9.9.8.9","Taanit":"7.10.9.8","Megillah":"11.6.6.10","Moed Katan":"10.5.9","Chagigah":"8.7.8","Yevamot":"4.10.10.13.6.6.6.6.6.9.7.6.13.9.10.7","Ketubot":"10.10.9.12.9.7.10.8.9.6.6.4.11","Nedarim":"4.5.11.8.6.10.9.7.10.8.12","Nazir":"7.10.7.7.7.11.4.2.5","Sotah":"9.6.8.5.5.4.8.7.15","Gittin":"6.7.8.9.9.7.9.10.10","Kiddushin":"10.10.13.14","Bava Kamma":"4.6.11.9.7.6.7.7.12.10","Bava Metzia":"8.11.12.12.11.8.11.9.13.6","Bava Batra":"6.14.8.9.11.8.4.8.10.8","Sanhedrin":"6.5.8.5.5.6.11.7.6.6.6","Makkot":"10.8.16","Shevuot":"7.5.11.13.5.7.8.6","Eduyot":"14.10.12.12.7.3.9.7","Avodah Zarah":"9.7.10.12.12","Horayot":"5.7.8","Zevachim":"4.5.6.6.8.7.6.12.7.8.8.6.8.10","Menachot":"4.5.7.5.9.7.6.7.9.9.9.5.11","Chullin":"7.10.7.7.5.7.6.6.8.4.2.5","Bekhorot":"7.9.4.10.6.12.7.10.8","Arakhin":"4.6.5.4.6.5.5.7.8","Temurah":"6.3.5.4.6.5.6","Keritot":"7.6.10.3.8.9","Meilah":"4.9.8.6.5.6","Tamid":"4.5.9.3.6.3.4","Middot":"9.6.8.7.4","Kinnim":"4.5.6","Kelim":"9.8.8.4.11.4.6.11.8.8.9.8.8.8.6.8.17.9.10.7.3.10.5.17.9.9.12.10.8.4","Oholot":"8.7.7.3.7.7.6.6.16.7.9.8.6.7.10.5.5.10","Negaim":"6.5.8.11.5.8.5.10.3.10.12.7.12.13","Parah":"4.5.11.4.9.5.12.11.9.6.9.11","Tahorot":"9.8.8.13.9.10.9.9.9.8","Mikvaot":"8.10.4.5.6.11.7.5.7.8","Niddah":"7.7.7.7.9.14.5.4.11.8","Makhshirin":"6.11.8.10.11.8","Zavim":"6.4.3.7.12","Tevul Yom":"5.8.6.7","Yadayim":"5.4.5.8","Oktzin":"6.10.12","Sabbath":"11.7.6.2.4.10.4.7.7.6.6.6.7.4.3.8.8.3.6.5.3.6.5.5"},"d":{"Berakhot":"64a","Shabbat":"157b","Eruvin":"105a","Pesachim":"121b","Yoma":"88a","Sukkah":"56b","Beitzah":"40b","Rosh Hashanah":"35a","Taanit":"31a","Megillah":"32a","Moed Katan":"29a","Chagigah":"27a","Yevamot":"122b","Ketubot":"112b","Nedarim":"91b","Nazir":"66b","Sotah":"49b","Gittin":"90b","Kiddushin":"82b","Bava Kamma":"119b","Bava Metzia":"119a","Bava Batra":"176b","Sanhedrin":"113b","Makkot":"24b","Shevuot":"49b","Avodah Zarah":"76b","Horayot":"14a","Zevachim":"120b","Menachot":"110a","Chullin":"142a","Bekhorot":"61a","Arakhin":"34a","Temurah":"34a","Keritot":"28b","Meilah":"22a","Tamid":"33b","Niddah":"73a"},"s":{"Shulchan Arukh, Orach Chayim":"9.6.17.23.1.4.4.17.6.12.15.3.3.5.6.1.3.3.2.2.4.1.4.6.13.2.11.3.1.5.2.52.5.4.1.3.3.13.10.8.1.3.9.1.2.9.14.1.1.1.9.1.26.3.22.5.2.7.5.5.26.5.9.4.3.10.1.1.2.5.7.5.4.6.6.8.2.1.9.1.2.2.5.1.2.1.3.1.8.27.6.10.4.9.4.2.5.5.3.1.4.5.3.8.1.3.4.12.3.8.3.2.9.9.1.1.5.1.4.1.3.3.6.12.2.4.2.45.2.1.8.2.1.2.14.1.6.1.11.3.8.2.5.4.3.4.8.1.1.5.12.1.22.15.2.1.1.13.20.15.4.10.2.2.2.1.20.17.3.22.5.2.3.8.6.1.5.7.6.5.10.7.12.6.5.2.4.10.2.5.3.2.6.3.3.4.4.1.11.2.4.18.8.13.5.6.1.18.3.2.6.2.3.1.4.14.8.9.10.2.2.4.6.13.10.1.3.3.2.5.1.3.2.2.4.4.1.2.2.17.1.1.2.6.6.5.6.4.4.2.2.7.5.9.3.1.8.1.7.2.4.3.17.10.4.13.3.13.1.2.17.10.7.4.12.5.5.1.7.2.1.7.1.7.7.5.1.10.2.2.6.2.3.5.1.8.5.15.10.1.51.13.27.3.23.14.22.52.5.9.9.10.10.12.13.12.7.19.17.20.19.6.10.15.16.13.4.49.9.11.10.4.3.27.5.13.4.8.7.14.3.1.1.2.19.3.1.1.5.3.1.2.3.2.5.2.3.14.1.3.2.12.36.5.8.15.1.5.1.8.6.19.1.4.4.4.1.5.2.4.7.20.1.2.4.9.1.1.1.2.2.8.3.3.1.2.18.11.11.1.1.1.1.1.9.1.3.4.13.3.1.1.1.2.4.5.1.5.1.2.1.7.4.1.3.4.1.8.2.1.2.2.11.4.1.3.4.2.4.4.2.11.3.8.3.4.12.7.2.7.27.7.9.4.6.3.2.1.6.7.5.7.3.1.3.6.16.10.1.3.3.16.7.1.7.2.2.2.1.1.2.1.1.1.1.1.4.3.10.9.2.1.4.3.4.3.17.20.5.6.7.4.2.4.1.9.7.2.7.11.4.3.8.11.9.3.4.9.5.1.3.4.4.2.2.12.24.2.4.1.8.2.5.3.3.4.16.6.14.8.5.2.3.2.11.5.12.20.2.4.18.12.2.25.2.1.1.1.10.5.5.13.1.1.6.8.3.12.2.3.3.3.1.5.13.16.1.1.3.3.4.9.2.4.5.23.3.5.9.9.8.4.2.1.1.1.3.1.1.3.2.1.1.2.1.4.6.4.1.4.2.10.12.4.2.2.4.10.6.1.6.4.6.5.1.3.4.3.19.13.10.4.10.4.1.2.3.2.8.10.1.1.3.2.9.11.2.22.6.2.15.2.2.1.1.1.1.9.1.3.1.3.3.11.2.1.1.2.1.3.8.2.4.2.3.5.4.1.1.2.2.3.1.3.7.3.2.8.6.18.11.4.4.4.4.8.1","Shulchan Arukh, Yoreh De'ah":"14.11.1.7.3.4.1.1.1.3.4.2.6.6.3.12.3.20.8.4.5.2.6.20.3.2.1.24.1.2.4.8.11.10.10.17.7.5.25.6.10.9.6.10.2.6.5.12.5.3.4.7.5.5.13.10.21.12.2.3.33.4.2.21.14.10.6.15.21.6.3.4.6.1.3.6.1.1.3.6.9.5.10.17.3.10.11.2.4.4.8.9.1.9.7.5.3.9.7.4.9.4.7.3.14.2.2.7.2.10.7.16.16.12.3.7.1.13.20.16.7.12.26.27.11.7.4.5.20.10.2.7.7.13.16.1.6.11.15.1.8.15.6.2.9.15.5.12.5.3.14.2.4.2.3.3.3.2.3.23.11.5.3.4.1.3.1.27.0.2.1.6.19.8.8.8.40.3.19.12.12.6.1.12.4.5.14.6.34.54.1.5.1.14.17.13.5.48.13.1.75.9.7.4.2.5.1.5.1.3.4.1.3.2.6.12.48.6.3.23.14.1.4.1.1.3.3.51.9.1.1.20.1.74.6.6.12.23.17.25.9.36.9.18.22.26.4.8.16.5.14.12.12.2.2.6.11.13.6.1.1.7.5.6.13.14.85.12.11.2.7.4.6.7.6.13.1.4.5.2.5.19.5.2.2.23.2.15.6.1.3.13.5.29.7.69.56.2.2.7.15.2.2.1.31.12.3.5.2.3.1.3.7.11.7.6.3.6.4.7.23.5.1.14.2.5.5.3.10.9.146.1.14.48.10.3.1.2.5.39.6.1.2.20.8.1.3.3.4.1.2.4.7.1.1.1.2.3.2.1.5.6.7.7.2.4.6.3.1.1.6.2.9.11.11.4.3.13.5.25.6.5.2.5.3.1.2.2.8.7.3.3.4.6.3.3.2.1.14.2.7.12.10","Shulchan Arukh, Even HaEzer":"14.11.9.37.14.18.23.5.2.7.8.4.14.1.31.6.58.1.2.2.7.20.7.1.10.4.10.23.10.11.9.4.2.4.15.12.27.39.7.8.4.5.2.12.3.8.4.7.3.7.1.1.3.1.7.4.1.2.4.1.2.13.2.6.4.13.11.10.7.12.4.1.9.12.5.13.5.8.3.18.2.8.2.1.19.2.2.12.4.20.5.8.32.7.7.21.2.7.2.16.4.9.8.6.7.2.10.3.4.2.17.18.10.12.10.6.11.19.11.11.8.2.5.9.23.50.13.7.34.22.9.4.3.10.5.7.5.4.18.11.69.19.23.7.10.5.3.2.7.4.1.12.1.24.22.13.10.6.7.8.9.5.8.8.5.9.6.9.56.20.10.16.17.7.14.8.5.22","Shulchan Arukh, Choshen Mishpat":"6.1.4.1.5.1.12.5.8.4.6.20.7.8.5.5.12.6.3.1.1.3.1.1.5.4.2.26.3.14.4.2.18.35.14.2.22.1.17.2.5.15.29.11.23.38.2.1.10.1.7.2.1.5.2.7.2.5.1.12.16.1.2.1.24.42.38.2.6.6.23.45.20.7.25.3.11.8.14.2.32.13.4.5.7.9.39.33.6.16.9.14.18.9.6.6.30.11.8.3.11.5.11.16.6.3.12.21.6.11.24.5.3.7.6.2.7.4.6.2.12.9.15.1.10.23.2.2.22.7.14.6.7.6.2.2.3.8.4.15.20.3.4.4.7.25.5.2.31.7.3.1.20.32.44.7.13.9.4.3.6.7.6.8.1.1.2.2.2.2.17.9.4.5.63.51.5.3.1.1.3.12.9.2.10.2.4.6.1.18.4.16.1.3.11.5.7.15.4.12.2.15.10.11.12.4.21.1.10.3.7.9.2.13.8.14.7.25.6.18.1.4.5.2.6.6.39.20.2.10.28.23.1.4.28.9.2.3.2.4.12.10.25.1.11.17.5.13.5.26.2.2.33.1.9.4.7.2.9.11.4.21.3.8.1.5.27.5.6.3.5.18.18.1.31.6.15.10.6.12.10.1.3.4.10.5.3.2.5.28.28.22.4.6.3.8.1.2.1.4.10.2.15.6.7.8.7.7.5.3.6.20.4.2.4.3.4.1.1.5.2.2.1.1.1.1.2.2.1.5.3.6.8.4.3.4.20.9.11.8.8.1.2.4.2.19.1.8.5.1.1.1.4.6.3.10.3.12.12.10.8.13.11.9.2.4.6.1.11.7.4.3.3.6.9.1.1.9.4.4.1.1.5.4.2.4.1.16.20.12.12.1.4.6.1.10.2.5.5.4.2.1.3.2.3.5.4.2.4.38.7.5.3.2.3.1.7.18.3.44.14.2.4.11.5.1.10","Mishnah Berurah":"20.14.31.61.3.14.6.44.19.37.75.13.16.18.26.4.10.11.5.8.18.3.8.9.62.3.48.9.2.17.8.235.29.20.3.82.12.38.28.20.6.26.27.8.6.33.34.6.7.2.22.10.87.14.73.15.6.29.29.12.40.9.20.11.11.54.5.6.20.26.17.13.11.24.30.33.8.7.32.4.13.4.14.7.16.3.10.8.42.86.13.36.8.30.8.9.17.10.17.3.19.21.10.30.4.10.10.38.17.37.11.4.15.44.1.4.19.3.19.1.6.8.21.47.9.17.13.175.10.10.44.18.2.15.51.5.25.6.36.9.27.8.33.20.4.20.29.2.8.14.42.12.115.59.11.4.5.46.97.85.22.72.12.13.7.6.97.95.14.45.24.8.9.47.16.3.21.50.18.12.24.32.37.22.8.7.10.34.7.19.6.11.36.13.12.9.28.7.30.9.15.86.14.60.18.26.5.82.11.19.36.13.19.6.21.56.25.32.32.7.7.6.25.17.34.5.12.6.10.7.8.35.20.9.34.16.2.5.9.55.8.7.17.37.24.34.20.37.23.6.9.56.106.51.11.2.49.2.26.14.31.12.67.29.18.38.9.28.6.5.83.38.32.9.27.45.24.3.23.4.5.36.1.18.20.15.3.28.10.8.26.9.10.9.7.36.13.39.40.3.182.64.88.26.80.58.80.171.29.37.38.26.56.53.49.61.35.118.69.59.84.25.41.41.81.40.16.152.21.36.39.9.11.85.18.63.21.33.37.45.8.7.9.11.87.31.9.10.19.14.10.16.16.15.49.16.29.101.5.29.18.67.157.19.40.84.20.22.8.61.34.142.11.29.15.24.10.20.4.24.28.77.8.9.11.59.12.4.6.10.24.34.16.11.5.17.44.55.44.6.10.7.9.17.52.9.10.31.74.9.4.3.10.8.17.31.4.14.2.5.1.28.10.2.15.21.3.26.14.2.12.13.48.19.5.32.19.16.18.20.11.52.17.37.18.13.108.33.5.28.163.34.43.18.50.10.23.6.45.20.38.25.9.6.12.33.88.38.6.11.22.50.78.5.49.14.17.11.13.11.4.9.11.11.3.3.16.13.49.19.4.6.19.17.23.13.52.106.21.29.34.26.16.22.12.42.43.6.31.37.28.22.37.48.72.15.12.46.13.1.9.9.9.4.5.52.79.6.22.2.22.5.24.18.7.12.56.21.47.28.16.8.11.17.51.17.26.53.4.12.103.30.10.51.8.5.5.5.42.20.17.57.3.6.14.23.13.50.9.14.5.6.9.13.32.37.6.3.14.16.27.25.9.12.19.90.16.15.19.36.15.17.5.2.3.6.13.1.2.7.3.11.4.5.9.27.21.18.2.18.12.32.31.15.4.14.14.29.16.2.19.15.13.19.3.21.15.21.59.59.34.20.30.8.11.10.19.26.48.47.6.2.9.9.43.36.12.68.59.8.60.9.5.5.3.10.4.42.5.10.2.4.10.34.7.12.6.16.17.12.54.12.31.9.14.11.20.8.2.5.3.8.1.18.18.10.12.23.19.66.30.16.12.13.27.32.5","Arukh HaShulchan, Orach Chaim":"29.11.13.21.4.13.5.23.28.22.26.12.7.14.16.5.5.9.3.4.7.3.4.4.29.5.22.8.3.8.4.91.8.9.3.26.4.16.6.5.4.13.14.3.2.16.25.3.3.4.9.8.32.4.26.9.2.21.15.9.14.8.9.5.7.18.7.4.15.8.4.4.5.16.11.21.4.5.18.4.7.3.11.3.2.3.7.4.32.31.7.13.8.23.5.2.7.7.9.3.9.13.4.14.3.12.13.21.13.16.4.5.9.14.4.2.9.6.6.2.3.8.8.17.4.7.4.72.3.3.18.8.5.4.32.3.9.4.17.9.12.5.8.7.2.8.17.1.3.9.17.5.47.18.2.17.2.18.39.24.8.29.3.5.4.2.32.51.4.19.5.2.3.16.11.8.12.16.9.5.9.9.8.9.14.4.9.23.7.7.5.7.19.4.5.9.9.2.4.6.4.45.8.28.7.16.4.29.12.7.17.8.7.4.5.14.7.12.13.8.5.4.9.8.14.2.3.4.4.5.7.21.15.7.19.14.3.3.7.18.3.45.17.24.18.24.14.15.14.4.4.18.39.21.4.3.22.4.15.7.17.5.28.13.13.28.8.18.5.3.42.17.10.7.17.18.12.2.14.3.8.18.3.15.13.17.3.17.5.3.12.7.3.12.4.18.7.18.24.4.123.24.32.7.22.25.33.75.15.16.22.11.33.26.18.38.29.58.42.36.45.8.12.13.32.13.4.58.12.15.12.4.7.45.9.38.8.15.22.35.4.4.8.2.46.12.19.6.7.7.5.3.6.4.21.7.8.25.2.13.5.37.63.9.24.25.9.7.3.21.7.32.4.7.8.8.7.7.5.9.11.29.2.3.2.15.7.4.4.3.5.15.5.4.2.3.17.22.16.4.3.3.4.8.14.2.3.7.17.5.2.2.3.3.4.9.11.3.2.2.1.13.5.3.5.14.2.7.8.5.31.5.14.12.3.15.7.9.12.20.11.33.8.17.11.12.45.28.4.15.52.20.29.13.13.5.14.4.16.8.13.15.4.3.5.18.49.11.5.5.5.15.26.3.18.4.8.3.3.3.4.3.3.4.2.2.7.3.16.5.2.2.9.7.39.5.25.38.9.13.16.18.7.7.7.9.17.2.17.14.12.11.12.19.17.5.5.18.7.1.2.2.3.4.3.21.39.2.7.4.8.2.7.9.5.2.13.7.19.7.4.2.3.7.21.7.8.12.5.4.39.14.4.22.3.2.3.2.9.8.2.33.2.2.7.12.4.17.4.5.3.5.2.4.15.22.2.2.12.4.13.14.4.4.8.37.9.10.14.22.13.8.3.2.2.2.6.2.2.4.1.18.3.12.5.7.9.9.2.7.8.11.15.7.2.7.5.17.9.2.5.3.8.8.5.26.7.5.35.36.17.13.12.5.5.3.5.12.28.21.4.2.3.4.21.14.8.45.25.3.29.5.4.2.3.5.3.21.2.4.2.2.4.13.3.5.2.7.3.9.28.9.17.3.5.14.8.3.4.2.2.3.2.5.9.7.9.18.7.25.14.8.5.8.18.12.2","Arukh HaShulchan, Yoreh De'ah":"68.21.7.15.9.11.3.4.6.16.15.5.23.22.17.28.12.49.17.14.11.10.22.49.11.6.7.46.28.18.21.21.41.18.68.85.58.26.116.22.39.29.18.25.8.25.15.72.9.26.18.18.18.18.53.25.79.35.8.7.53.23.17.57.59.36.21.35.118.49.14.18.28.4.18.25.17.4.18.13.34.36.53.95.48.32.43.11.17.19.37.56.18.35.26.21.13.84.49.18.27.28.27.16.72.15.15.25.28.136.25.31.53.28.28.25.29.40.55.61.32.22.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.68.52.33.21.93.78.85.141.38.18.11.58.28.42.17.91.26.4.218.13.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.45.11.68.9.18.29.45.7.15.21.12.21.14.21.4.2.18.17.39.18.4.6.18.18.26.38.25.177.16.8.17.39.12.28.16.25.38.3.12.16.15.15.23.14.8.5.49.11.12.19.5.4.21.28.45.18.89.83.6.9.26.28.12.2.5.72.24.4.10.18.4.2.9.18.11.13.17.4.3.4.22.25.21.17.42.9.16.5.7.18.13.1.0.15.42.12.4.3.4.9.38.28.9.4.14.8.1.5.3.8.1.3.4.4.2.1.1.3.5.1.4.4.8.8.13.3.3.5.7.13.2.28.5.12.19.19.17.2.13.4.33.9.2.3.9.4.1.3.2.11.6.14.12.13.4.5.5.3.2.22.11.6.17.8","Shulchan Arukh HaRav, Orach Chayim":"19.10.25.21.3.9.7.30.9.23.35.7.9.15.16.2.4.8.3.6.5.1.5.8.42.5.24.10.1.5.2.80.6.9.2.6.3.11.11.11.1.6.9.2.3.11.10.3.1.3.13.2.36.4.26.8.5.11.6.5.25.3.10.4.3.13.2.2.9.5.6.5.3.7.10.11.2.4.11.3.3.2.5.1.4.1.4.2.9.25.6.10.4.10.4.3.5.5.4.1.5.5.3.7.1.4.5.18.5.10.4.1.9.11.1.1.5.2.6.2.3.3.8.14.4.4.3.60.2.2.6.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.2.21.0.19.25.19.8.16.2.2.3.1.23.23.0.0.0.0.0.11.0.0.7.9.8.6.9.6.15.3.5.4.9.17.8.8.1.7.2.3.4.7.9.2.11.3.5.24.7.18.6.15.2.0.0.0.0.11.7.2.5.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.13.16.22.19.19.12.14.13.8.5.20.29.15.4.1.13.1.8.5.7.5.25.16.9.27.6.18.4.2.30.14.12.8.13.17.8.4.9.3.5.20.1.14.10.5.3.14.3.6.8.7.4.7.5.19.9.21.21.4.63.25.24.0.38.29.38.89.11.20.15.15.25.21.20.25.11.31.29.28.16.0.12.12.22.13.5.55.10.11.14.3.6.29.5.22.5.9.11.18.4.1.11.2.27.13.10.3.6.4.2.4.5.3.17.4.8.22.2.8.6.22.44.9.10.18.1.4.1.10.6.22.1.4.5.4.1.5.2.7.7.23.3.1.4.9.2.1.1.2.3.9.3.3.1.4.20.14.15.1.2.2.1.4.9.3.3.1.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.19.3.11.12.43.16.4.23.7.12.9.17.16.34.13.20.12.8.63.31.3.27.78.30.33.15.34.9.21.17.32.12.29.22.5.2.6.16.65.23.5.9.14.31.53.3.33.7.11.6.9.5.2.7.6.6.3.2.8.8.30.18.4.5.9.20.15.11.32.38.13.22.18.9.13.9.8.15.21.3.16.21.7.7.19.25.24.6.9.22.9.1.4.4.4.1.2.22.30.4.13.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.17.8.9.11.27.5.9.9.21.15.11.4.1.2.2.9.1.1.7.2.5.1.7.6.14.16.10.1.10.10.16.21.11.2.11.5.18.18.2.17.6.12.15.1.21.7.9.33.0.12.0.0.0.0.3.12.21.26.22.2.2.5.1.21.14.6.31.24.2.17","Magen Avraham":"12.8.15.28.2.10.1.21.8.13.26.7.8.10.14.2.3.4.2.3.3.1.2.3.32.1.21.4.1.7.4.69.8.6.1.3.4.15.15.5.1.7.15.5.2.16.14.4.1.2.11.1.33.4.17.9.3.8.7.4.16.3.10.3.4.15.1.1.9.6.5.4.3.9.9.13.1.2.15.0.4.3.5.2.5.0.4.3.17.40.5.7.5.14.2.3.8.4.6.0.7.7.6.8.2.6.5.16.10.16.4.0.7.14.0.0.7.1.7.0.3.2.14.18.3.5.5.75.2.4.22.6.0.6.23.1.13.4.14.4.9.1.9.9.2.7.12.1.3.6.18.6.49.23.3.2.3.18.31.22.13.18.2.8.4.3.42.44.7.23.4.4.4.17.5.1.10.13.8.4.10.12.13.11.3.3.3.18.2.7.2.7.13.3.5.2.12.1.8.5.6.36.5.26.9.8.1.26.5.10.13.6.7.0.6.22.7.12.10.4.2.1.11.10.20.0.2.4.6.6.2.17.8.2.10.4.1.1.7.29.4.4.5.20.8.16.9.20.8.2.6.26.43.26.3.1.20.1.12.3.13.3.33.16.10.21.3.15.3.1.32.9.15.2.11.15.9.1.14.1.5.18.0.8.12.3.0.14.4.1.11.5.5.4.1.11.5.20.17.1.62.27.23.12.18.29.33.79.9.11.25.10.17.16.21.26.20.45.19.25.30.9.16.9.35.13.2.55.5.19.10.3.7.35.4.15.7.13.14.18.1.1.4.3.16.4.5.5.6.4.5.5.7.5.19.6.13.16.1.7.5.21.40.4.15.21.5.3.3.12.8.31.5.5.1.9.2.0.2.9.9.17.2.2.3.15.2.1.1.1.2.11.1.2.2.1.15.16.8.2.1.1.3.5.16.3.0.4.21.0.1.0.2.3.5.3.3.2.1.1.1.11.6.1.6.14.1.10.8.1.8.6.22.10.2.17.8.4.8.7.6.19.6.14.7.6.46.10.2.12.53.13.15.5.19.6.9.1.16.5.14.7.5.1.5.10.37.15.2.3.8.17.30.1.18.4.7.5.2.2.2.2.3.5.2.1.5.4.17.9.1.4.6.9.11.7.19.39.12.13.16.15.5.10.3.17.16.3.15.17.11.6.15.20.27.6.5.14.6.0.4.2.3.0.2.21.28.2.8.1.12.2.10.7.2.3.17.2.17.10.9.1.6.5.26.9.8.15.2.6.45.17.7.28.1.2.1.3.15.12.6.17.1.3.7.11.8.22.2.9.3.5.2.6.14.12.4.0.11.9.17.8.6.7.12.25.5.5.5.12.9.7.4.1.2.3.8.0.0.3.1.1.1.2.6.10.12.7.1.5.3.6.13.7.3.3.3.11.11.0.6.2.4.7.1.9.4.6.25.20.10.5.9.2.4.3.7.10.17.18.2.1.2.0.8.9.3.24.28.0.28.4.1.2.0.8.1.12.0.3.0.1.2.11.3.3.3.4.1.4.14.6.12.1.4.5.12.3.2.1.1.2.0.5.1.5.6.12.11.25.11.7.3.6.15.18.2","Turei Zahav on Shulchan Arukh, Orach Chayim":"8.5.14.15.0.5.2.18.9.10.17.3.5.7.6.1.3.3.1.1.3.1.0.0.16.0.10.0.2.7.2.39.7.3.0.1.0.4.6.4.1.1.8.1.2.9.10.0.0.0.3.1.15.2.6.3.0.4.1.1.6.1.3.2.1.7.1.0.3.2.5.3.0.5.2.3.0.0.5.1.3.1.3.3.1.0.5.2.4.7.1.4.0.5.3.3.2.2.3.1.5.5.0.3.0.2.1.12.2.8.3.0.7.13.1.1.4.2.4.1.0.2.9.7.2.1.4.39.0.3.15.2.0.1.12.0.6.1.9.4.3.0.2.3.0.1.4.0.1.2.4.4.15.12.1.0.0.13.21.13.6.8.0.5.3.2.18.20.4.10.3.2.0.11.4.1.4.10.4.3.4.7.6.2.2.1.0.7.2.3.1.5.8.0.3.4.4.1.2.4.0.14.3.16.7.9.1.19.3.4.6.8.3.1.3.14.4.3.7.0.1.0.4.2.1.0.2.0.1.3.0.4.2.2.4.4.0.0.0.2.0.1.3.7.3.6.3.5.3.2.2.8.18.2.2.0.6.1.3.3.2.1.3.5.3.6.1.9.1.2.19.7.4.2.8.5.8.1.6.2.0.6.1.2.2.2.1.5.1.0.6.2.0.3.3.7.8.10.9.1.29.6.13.3.12.5.14.25.2.8.11.3.10.11.11.11.9.24.13.12.14.4.8.7.16.4.2.29.0.6.1.3.2.21.2.10.3.4.5.5.0.1.2.1.11.7.1.0.1.1.2.4.1.2.7.4.9.7.0.2.2.4.28.3.10.7.1.4.5.10.5.10.3.2.3.5.1.4.0.4.4.19.2.1.1.0.2.1.0.1.3.3.5.3.2.1.3.0.4.0.2.2.2.1.6.0.0.0.9.0.1.0.2.0.0.4.1.4.1.1.0.4.2.0.2.4.1.5.3.1.4.4.8.7.2.7.3.4.5.4.3.9.5.10.5.6.19.7.1.7.31.11.7.4.6.2.7.1.8.6.6.3.3.1.3.5.21.7.2.0.2.10.9.1.12.4.3.1.3.2.1.2.0.3.1.1.2.3.11.6.1.1.3.1.5.2.11.21.6.4.7.5.5.1.4.9.8.3.6.10.8.9.11.12.16.1.4.7.5.0.1.5.0.2.1.6.22.1.0.0.7.1.2.1.0.2.6.2.7.5.3.2.1.2.13.5.4.5.1.1.18.4.2.11.1.1.2.1.8.7.1.17.1.3.6.7.1.5.3.1.1.0.1.2.4.0.0.0.0.1.5.4.3.2.7.19.3.5.3.11.4.2.1.1.1.2.1.1.1.2.0.1.0.2.4.6.4.3.0.3.2.8.10.3.1.5.0.10.5.0.4.6.2.4.1.4.5.3.23.14.12.4.12.2.5.3.4.8.20.9.1.0.4.0.10.12.4.19.12.1.17.4.1.1.2.2.1.6.0.3.1.1.0.6.3.1.2.1.0.5.11.1.10.3.4.6.4.2.1.0.1.5.1.4.2.2.3.9.1.10.3.3.4.2.5.5.2","Turei Zahav on Shulchan Arukh, Yoreh De'ah":"23.14.1.8.7.7.2.1.1.17.4.3.10.10.4.16.4.15.17.8.4.9.8.18.5.2.1.19.1.3.4.6.21.3.17.21.17.4.24.5.11.3.9.16.1.7.5.19.3.4.4.11.10.4.12.8.23.12.1.1.32.2.3.16.8.6.4.9.54.20.3.10.9.1.7.11.5.2.5.3.12.7.14.24.3.16.13.4.7.13.12.30.2.17.18.14.5.15.15.6.15.13.11.6.30.2.5.10.4.16.10.10.15.15.14.6.4.12.18.18.7.9.18.36.13.7.7.9.32.10.7.11.9.11.19.2.8.14.8.1.15.18.6.3.8.12.2.8.6.1.9.3.4.5.3.1.11.1.3.22.10.9.7.6.3.5.1.37.0.8.2.14.32.5.10.9.45.8.10.3.4.7.2.16.3.0.17.7.50.41.4.8.4.3.9.11.8.40.12.3.88.9.5.5.5.7.1.4.1.5.4.2.3.0.7.13.39.4.1.20.44.3.5.3.0.6.3.54.17.1.3.34.0.66.15.13.7.16.13.20.3.21.0.10.7.9.0.0.5.2.6.6.4.4.0.7.6.7.8.0.0.4.3.9.13.11.50.16.0.4.8.6.4.7.10.11.1.2.2.5.5.13.3.1.2.12.4.7.6.1.0.12.4.29.4.21.11.0.1.12.12.5.0.0.25.8.1.5.5.5.2.4.9.5.4.6.4.1.1.8.13.5.2.17.2.3.3.2.7.5.32.0.0.23.5.3.0.0.4.25.6.5.0.5.0.0.0.0.0.0.1.0.2.1.1.1.1.1.0.1.2.1.6.4.0.0.1.0.4.0.12.1.1.5.4.6.0.2.0.1.2.1.0.1.1.1.1.1.1.3.5.6.0.0.3.2.2.2.7.1.0.9","Turei Zahav on Shulchan Arukh, Even HaEzer":"19.5.11.25.11.15.16.1.4.4.7.3.8.0.22.2.71.0.1.2.1.11.3.0.3.2.9.41.17.12.6.0.0.4.19.3.22.20.6.8.4.8.2.8.9.2.1.4.1.14.5.0.7.0.0.6.5.0.0.0.4.9.3.2.2.6.3.8.4.12.5.1.0.6.2.1.8.3.1.3.1.4.1.1.8.5.1.4.1.5.3.8.31.3.8.21.1.10.5.15.4.8.7.5.7.5.12.2.3.2.4.23.12.15.12.6.1.8.21.23.10.8.9.18.24.35.4.0.35.18.2.15.4.9.7.4.7.8.19.14.51.17.23.11.7.6.1.2.2.0.0.9.3.12.11.8.3.0.0.9.4.0.8.11.7.7.4.1.10","Eliyah Rabbah on Shulchan Arukh, Orach Chayim":"14.5.16.16.3.2.2.19.7.15.23.7.6.11.11.2.3.6.1.5.6.1.3.4.26.3.17.5.1.5.3.75.10.5.0.37.3.8.6.5.2.6.6.2.2.15.11.2.2.2.12.6.33.5.22.10.2.12.5.4.27.4.11.5.3.15.2.2.3.5.8.6.5.7.7.10.2.4.17.1.8.3.7.3.6.1.6.3.13.32.7.12.4.11.7.3.9.4.5.1.9.8.7.10.2.2.5.17.10.17.5.1.6.14.4.3.9.4.7.1.1.3.13.21.5.6.6.90.2.9.15.8.10.5.19.1.10.5.14.5.9.4.10.4.0.7.9.1.1.5.24.7.35.22.2.6.1.25.23.32.12.21.8.7.4.1.29.33.4.22.4.2.12.18.9.2.12.11.9.7.9.14.18.9.5.3.8.20.3.7.3.7.12.5.4.6.11.3.8.9.5.21.3.17.7.10.3.27.4.8.18.7.5.1.5.23.9.13.15.3.4.4.10.7.23.2.6.6.4.10.2.7.7.2.13.7.4.2.7.24.4.10.9.15.12.18.10.19.11.7.10.24.43.24.4.1.19.3.15.12.15.6.42.16.12.26.9.19.3.3.34.17.10.7.14.17.17.2.14.2.14.20.3.15.12.14.3.20.2.6.14.19.5.10.10.20.10.25.25.3.87.33.46.10.27.33.50.94.12.15.30.17.16.20.14.38.16.42.27.24.31.12.16.14.31.8.6.60.9.14.12.2.5.29.5.17.5.9.7.22.3.1.4.3.27.6.3.6.8.5.2.3.9.7.21.4.7.26.1.7.4.17.47.6.11.22.7.5.4.11.9.29.4.6.4.6.5.3.2.8.11.23.3.5.4.17.1.2.6.1.5.11.2.4.5.4.17.14.13.2.4.5.3.6.16.3.6.10.27.1.1.0.1.4.8.8.5.2.1.2.2.17.6.1.3.20.2.27.8.8.9.7.16.11.3.19.11.4.11.14.7.22.6.11.5.5.47.15.2.16.56.9.23.8.19.4.12.2.24.10.19.9.3.1.4.16.38.20.3.7.10.18.36.0.16.3.4.5.4.2.3.6.4.4.1.6.11.8.28.18.2.11.19.12.13.7.21.40.12.21.12.18.8.10.3.14.17.4.19.19.8.13.16.30.27.5.6.20.9.1.3.3.2.4.1.25.37.2.9.1.11.2.5.7.4.6.15.5.22.13.8.4.4.6.20.8.11.15.7.5.46.17.4.26.2.4.3.4.31.11.9.13.2.6.8.10.6.18.4.6.3.2.4.8.12.7.3.0.5.11.40.22.5.13.17.32.6.5.9.21.15.8.3.1.1.3.4.0.0.5.3.7.4.4.10.14.13.9.1.6.3.6.13.7.3.5.3.12.21.2.14.5.6.15.1.8.7.3.19.21.9.7.0.3.4.4.8.13.31.23.3.2.5.7.10.10.7.31.23.1.39.9.3.1.3.5.2.15.1.9.1.5.6.27.3.1.5.9.22.19.19.7.16.3.7.12.7.5.2.1.3.3.1.10.24.8.4.20.11.19.10.11.9.6.15.17.2"},"z":{"Siftei Kohen on Shulchan Arukh, Yoreh De'ah":"11111111111111111111111111111111111111111.1111111111111111111111111111111.1.11111111111.1111111111.1111111111.111.11.11.1111111111111111111111.1111111.11111.111111111111111111111.11111111111111.1111.11111111111111111111111111.11111111.1111111111111111111111111111111111.1111111111111.11111111.11111.1111111111111.111111111111111111111.1111111111111111111111111111111.111111.11.11.1111111111111111111111111111111111111.111111111.1111111.11111111111.111111111111.11111111111111111111111.1111111111111111111111.11111111111111111111111111111111111111111111111.11111111111111111111111111111111111.11111111111111111111111111111111111.111111111.11111111111111111111111111111111111111111111111.11111111.1111111111111111.11111111111111.1111111111.11111111111111111111.11111.11111111111111111.11111111.111111111111111111111111111111111111111111.111111.111111.11111.1111111111111111111.11111111111111111.111111111.111111111111111111111.1111111111111.111111111111111111111111111111111111111111111111111.111111111111111111.11.111111.1111111111111111111.11111111111111.11111111111.111111111111111.11111111111.1111111111111111.1111111111111.11111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111.11111111111.11111111111111111111.11111111111111111111111111.11111.1111111111111.1111111111111111111111111.111111.11.11111111.1111.111111111111111111111111111.11111111111.1111111111111111111111111111111.1111111111111111111111111111111111111111111111111.1111.1111111111111111111111111111111.111111111111111111111111111111111111.11111111.1111111111111111111111.1111111111111111111111111111.111111111111111111111111111.11111111111111111111111111111111111111.111111.1111111111111111111111111111111111.1111111111111111111111111.11111111111111111111111.11111.11111111111111111111111111111111111.11111111111111111111111.11111111111.1111111111111111111.111111111111111.11111111111111111111.111111111.1111111111111111111111111111111111111111111111.1111111.1111111.111111111111111111111111111.1111111111111.111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111.11111111111111111111111111.111111111111111111111.111111111111111111111.11111111111111111111111111111.11111111.11111111111111.111111111111111111111111111111111111111111.11111111111111111111111111111111111111.11111111111111111111111111111.11111111111111111111.1111111111.111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111.1111111111111111111111.1111111111111.11111111111111111111111111111111.1111111111111.1111111111111111111111111111111111111111111.11111111111111111.111111111111111111.1111111111111111111111111111111111111111.11111111.11111111111111111111111111111.111111111111111111111111111111111111.11111.1111111111111111111.1111111111.11111111111.11.111111111111111111111111111111111111.1111111111111111111111111111111111.1111111.1111.111111111111111111111111.11111111111111.111.1111111111111.1111111111111.11.1111111111111111111.11.1111.1111.11111111111111111111.11.1111111111111111111.1111111.11111111.1111111111111111111111111111111111111.11111111111111111111.1111111111111111.11111111111.1111111.11111111.1111111111111.11.11111111111111111111111111111111111111111111111111111111111111111111111111111111111..1111111111.111.111111111111111111111111111111111.1111111111111111111111111111111111.11111111111.11111111111111.111111111.11111111111111111111111111111111111111111111111111111111111111111111.111111.11111111111111111111111.11111111111.11111111.11111111.1111.1111111111111111111111111111111111.111111.1.1111111111111111111111111111111111111.11111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111.11111111111.11111111111111.11.11111111111.11111111111111111111.1111111111111111111111111.11111111111.1111111111111111111111111111111111111111111111111111111111111.111111111111111111111.1.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.1111111.111111.111111111.1111111111.1111111111.11.1111111111111111.11.1111111.11111.111.11111111.11111111.11111111111111111.111111111111111111111111111.1111111111111111111111111111111111111111111111.1111111.1111.11111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111.111.11111.111.1.111111111111111.111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.1111111111111111111.1111.11.11111111111111111111111111111111111111111111111.11.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111.11111111111111111.11111111111111111.1111111111111111111111111111.1111111111111111111111111111111111111.11111111111111111111111.111.11111111111111111111111111111111111111111111111111111111111111111111.111111111111111.11111111111111.1111111111111111.1111111111111111111111111111.111.1111111111111.111111111111.1111.11111111111111111.1111111111111.11111111111.11111.1.1111111111111.11111111111111111111.111111111111111111111111111.111111111111111.1.1.111111111.11111111.111111111111.111111111111111111111111.111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111.11111111111111111.11111.1111111111111.111111.111111.111111.11111111.1111111111111111.1.11.11111.111111111.111111111.11111111111111.111111.1111.1111.11111111111111111111111111111.11.11111111111.111111111.1.1111.11111111111111111.111111111.111111111111111111111111111111111111.11111..1111111111111.11.11.1111111111111111.111111111111.111111.1111.1.11111111111111111111111111111111111.1111111111111111.111.1111.111.11.11.11.11111111.1111111111.111111111111.11111111111.1.1111.111111111111.111111111.1111111111111.111111111.111111111111.1111111111111111111111111.111111.1111111111.111111.1111111.111111111111.111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11.1111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111.1111111.11.1.111111111.11111111111111111111111111111111111111111111111111111111111111.111111111111111111.11111111111.111.111111111111.1111111111.1.11.111111.11111111.11.11.11.1111111.11111.11.1.1.1111.11.111.111111.111111.111111.111111111111111.11.1111.1111.1111.111.1111.11111111111111111111.1111.11111111111111.11111111111.111111111111111.111111111111111.11.11111111111.111111.11111111111111111111111.1111.111.111.11111.1111.1.1.1.111111111.1111.11111111.11111111.1111111.11.111.111.11.11.1111111111111111111.11111.1111.111111111111.1111","Siftei Kohen on Shulchan Arukh, Choshen Mishpat":"11111111111111111111.111111.111111111111111.1111111111.111111.111.11111111111111111.111111.11111111..11111.1111111111111111111111111111.11111111.1111111111111111.111111.11111111.11111111111111111.111111.11111.11111.11111.11111111111111111111.1111111111.11111111.1111111111111111111111111111111111111111111111111.111111.1.11111111111111111111111111111111.111111.11111111111111111.1111.1111.111111111111111111.111111111111111111111111111111111111.11111111111.111111111111111111111.11111111111111111111111111111111111111.11.111111111111111111111111111111111111111111111111111.111111111111.1111111111111111111111.111111111111111111111111111111111111.111111111111111111111111111111111111111111111111.111111111111111111111111.1111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.1111111111.111111.11111111111111111111.111111111.111111111.111111111.11.111111111111111.111111.11111111111111111111111111111111111.111111111.11111111111111111111111111111111111.111.111111111111111111111111111111111111111.11111111111111111111.1111111111111111111111.11111.1111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111.1111111111.1111111111111111111111111111111.1111111111111111111111111111.11111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111.1111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111.11111111111111111111111111111111.1111111111111111111.1111111111111111111111111111111111111.11111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111.111111111.11111111111.11111111111111111111111111.111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111.11111111111.1111111111111111111111111111.111111111111111111111111111111111.111111111111111.1111111111111111111111.1111111111111.111111111111111111.111111111.11111111111111111111.111.1111111111111111111.111.111111.1111.11111111111111111111.111111111111111111111.1111111111.111111.11111111111111.11111111111111111111111111111111111111111.1111111.1111111111111111111.1111111111111111111111111.11111111.1111.1111.11111111111111111111111111111111111111.11111.11111.111.1111111111.111111.11111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111.111111111111111111111111111111111.1111.111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111.1111111111111111111.111111111111111111111111111111111111111.1111111111111111.1111111111111111.111111.111111111111111.11111.111.111.11.111111111111.111111.111111111111111111111.1111.1111.1.11.111.1111111111111111111111111111.111.111.11111111111111111111111111111111.111111111.1.1.1111111111111.1111111111111111111111111111.1111111111111111111111.1111111.1111111111111111.1111.11.1.11.1111111.111111111111111111.111111..1.1.11.1.1.111111111111111.1111.111.1111.11111111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111.1111.111.111..11111.1111111.11111111111111111.111.1111111111111.11.111.11..1111111111.11111.111111.1.1111.11111111111..1111.11111111111.11.11111111111.111.111111111111.111111.11111111.11111111111.111.111111111111111111111111111.11.111111111111111111.111.11111.111111111111.11.11111.111.1..111111.11.11.1.11111111.11111..111.1111.1111111111111111111..11.1.1111.111111111111111111.1.1.1111111.11111111.111.1111.1111.11111.111111111111.1111.11111111111111.11.1111111.11111111111.1111.11111111111111111.1.111111111111111111111111.111111.1111111.11111111111111111111111111111111111111111.1.11111111111111.1111.111.1111.1111.111111111111111111111111111111111.111.1111111111.1.111111111111111.11111.1.11111111111111111.1111111111.11111.11111.11.11111111.1.1.11111111111.1111.1.11111111.1111.111.111111111.1.11.111.111111111.11.11..1111.111111111111111111111111111111.11111111111111111111111111111111111111111111111111.11111111111111111111111111111111111.11111111111.111111111.111111111111.111111111.1.1111111.1.111111111111111111.1111111111.1.1111111111.111.111111111.111111111111.11111.111.11.11.1111.111111111111111111111.1..1.11111.1111111111111..1..11.....1....1.11.11111111111111111111111.1111111111111111111111111111111111111111111111111.11111.111111.111111.111111.11.11.11111111111.111111.111..11111..11111111111111..111111.11.1.1..111111.11111111.1.111111111111.11.11111.11111.11111.11111111.111111.11111111111111111.11.11111111.1.111111111.11.1111111111.1.111111.1.11111111..1111111..1.111.1.11111111..1111.11.1.1111.1111111111111111111111111111.1.11111111111111111111111111111111111111111111111111111111111111111111..1.111..1.111..11.1.111.111.11111111111111.11111.1.....1111...1111.1......1.111111111.1111111.111111111.111..1.1.1.1.11","Beur Halakha":"10001.100001.0100100001000101.110011100000110100001...11.00000010100111.1.011001111111.111101111111001.101.011.11111.00111.1....11.1.1...110011001101.1.1110010011...01111.1.1011011111011011111100101100000011011111111111110111.11111.1101..1.011.0000000101.1111001.01111001.1.111.111011.1.1.000000001.00110011000011..1..0101.1.01101100000100101000010011.001.011101010001100000111..1.101101.01011.0111.000000001000100001.01111.100111.1.1.11111.1..1.0101.1.0111.1.11.11.00010011.11.1.11111111.1.11.1.11011.1.01..101.1.11111001.000000000000000000000001.111.110110101..1111.01...001...1101.0001.11.0110111..001.11.100000011101.111.1110101.11..101101.010111111...11011..0011..01.1.011.11100101111.1.111.11.110101010000100000000101101001000110110010101..1.1.1...01010000000001.1.001101..000101.101.011.1.1101.0001..11.1...11001.101011000011.1.1101111011101011101011.11101001101001.11.1..000000100011.1100111111001101.000000001011101.1101.110000111.11.11.01..1100010001111.10001111010110101.11.10001000000000000011.1.1.001.01010111..1.111.1100001.111..010101..000001.000011.00101.1.011.0000011101..0101.001.1.110111.101.11..11..0010001101.11.1.111110101111001.000101.10010110001.10001.000001..000000111000000011.01.01.111111.1.1.1.0101.11100000001101.11100011.100101101.10110001..11.01.11101..0010000011...1.1..1.11.11..1111....1.10110100001001..1.11.111111.101011.10101.010001.1011.1101.1.11.1111111.11101.11101011..1.10110111.1.111.1.1111.11.110111000000011.11111101.0011.1100111010111.11.0110011010001...111000000001111.101010011.1011111..111010000111.1101.10101.1.110001.01.1.000111..1000101.01011.1011.1.1011101.11..011101..011.11.1.01000001..010100000010001.11111101..011100111010100110000110100001110100110010011100011.1100111111111.010010000010001001010000101.1.00000001001000000101001.10110110001.011110110010010100001.10110110011011010110110000101110000101001.1001.1100001.1111.100100001.111001.100010010101.1011110100011.111111111111.11011.101111011111111001.10110101110110011.1101111000100001111.0110000010011111111.110111.1101001011.0011101010111.1001001111100001.1010110111..0011001001000010000000001101000001001000010100001.0101.1111011001.10001111.1001.1.1100001010010000000001.00011.0110001110011.011.10000001.011.11111000000011.11.1.1.1.0000001110000111101.101.1.1.01101.011.1.11.111.11.101.11.11.11010110101011.1.101.01.11101001111.110101000010011110000100110011001001.111.1111001.111111011100011.1.1001.1.11101011.111101.1011011110110001001.1.1111.011.111.1...1001.1101.10100100101011111011.1.11.001.101011111.1..1..1.100101.001.111...01000010010000011.0001110101.10111001011..1.1.1.1.000001111.1..11.1110011100101.11.1..1.1.011.01.1.11....0101011.01...111.1.100101.1.1.01..000000011.1101..1.111...1101.11.001000001.111.10000011.01.1001.11011111101.101..0100001.00000001001010011000011.1.1011.1111.10101..1..11.10011.11111.011001.01..1.00111.01000000101111.100100001...1.001000111.101011..1101001..1.01.1..1.1.1.1.1..1..1111011101.000010001...011.1.1001..11000110010100001.101001101001101011.00001.110011.101.1.1.101.1.0011.0101001..1.01110101.0101.1..111010011.1110011...101001011.1....11...1101011101.10001110000101001010001..11.1.01010001.1.10101...1001.1000001000001101.100001.101110001001.10100001.00011.11.001.1.11101.00001.001.0000010101.1.1.011001100100000101.00100000001.01.10000100000000100000011...1.1.0000000111.11..110001...101.11.1.11001..1.01.1.............01.001000111.1.1111..00100001...11..1...........1001..01...01.1000010001.001000000001.0101..01.1001.10000011......00011..1.0011.1.1000010000010000001.110011100001.1000100111.111.1111.1011.1..101.11.1110011.00010111.1..11..0100011.11101000011..0101101011111111111011.11011..000000001001011.01....1.1.0011111......000000001.1..1..1.01.11011011.11.11..001.01001.1011....01...001....1100101.110011.101001011001010011.01000101.1001.0001.1.0101.1","Kaf HaChaim":"1111111111111111011111111111111111111111.111111111111111111111111.1111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111.11111.111111111.111111111111111111111111111111111111111111111111111111111111111.1111111110111111111.1111111111111111111111111.1111111111111111111111111111111111111111111111111111.111111111111111111.1111111111111111.11111111111111111111111111111111111.11111111111111111111111111111111111111.1111111.111111111111.11111111111111111111111.11111.111111111111111111.1111111111111111111.1111111111.11111111.1111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.1111111.11111111111111111111111111111111111111111111111111111111.1111111111111111111.11.111111111111111111.1111111.1111111111111111111100111111001111111111111111101111.11111.1111.0001.111.11111111111111.11111111111111111111111111111111111.111111111.111111111111111111111111111111111111.1111111.111.111111111111111111111111111111111.1111111.11111.111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111101111110001.111111111.111111111.11111111111.111111111111111111111111111111111111111111111111111111.11111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111.1111111.111111111111111111111111111.11111111111111111111111111111111.1111111111111.1111111111111111111111111111111111111111111111111111111111111111111111.1111111111111.111111111111111111111111111111111.1111111111111.1111111.1111111111111111111111111111111111111111111111111111.111.1111111111.11111111111111111.1111111111111111.1111111111111111111111111111111.111111111111.11111111111.111111111111111111111111.1111111111111111111111111111111111111111.1111111111111111111111111111111111111111111.111111111.111111.1111111111111111111111111111111111111111111.111111.1111111111111.11111.11111111111111.111111111111.1111111111111111111.11111.11111111111111.1111111111111.1111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111110111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111.111111111111111111111111111111111111111111111.111111111111111.1111111111111111111111111111111111111.11111111111111111.111111111111.11111111111111111111111111111.111111111111111111111111111111.11111111111111111111111.11111.111111111111111111111.11111111111111111111111111111111.1111111111111111.11111111111111111111111111111111111111111111.111111.11111111111111111111.11111111111111111111.11111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111.111111111111.11111.11111111111111111111111111110000000000111111.1111111111111111111111111111111111111111111111111111111111111111.111111.111111.111111111111111111111111111111111111111111.11111111.111111111111111111111111111111.111.1111111111.11111111111111.111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111.111111111111111111.1111111111111111111111111.111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111.111111111111.11111111111111111111111111111111111111111111111111111100011111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111.1.1111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111.11111111111111111111111111111111111111111.1111111111111.11111111111111111111111111111111111111111111111111111111.111111111111111111.11111111111111111111111111111111111111111111.111111111111111.11111111111111111111111111111111111111111111111.1111111111111111111111111.11111111111.111111111111111111111111.111111111111111111111111111111111111111111111.11.1111111111.1111110111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111110111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111.111111111111111111111.11111111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111.11111111111111111.11111111111111111.111111111111.1111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111110111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.1111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111.1111.11111111111111111111.11111111111111111111111111111111111111111111111111111111.11111111111111111111111111111.11111.11111111111111111111.111111111111111111111111111111111111111111.1111111111111111111111111.1111111111111111.11111111111111111111111111111.1111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111.111111111111111.111111111111.1111111111111111111111111.11111111111111111111111111111111111111111111.11111111111111.111111111111111111111111.1111111.1111111111111111111.1111111111111111111111111111111111.111111111111111111.11111111111111.1111111111111111111.111111111111111111111111111111111.111111.11111111111111111111111111111111110001.1111111111111111.1111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111.1111111111111111.1111111111111111111111111111111111111111111111.1111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111.111111111111111111111111111111111111111.1111111111111111111111111111.1111111111111111.1111111111111111111111111.11111.111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111.1111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111.1111111111111111111111111111.111111111111111.111111111111.111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111.11111111111.1111111111111111111.111111111.111111111111111111111.111111111111111111111.111111111111111.1111111111111111111111111111111111.11111111111111111.11111111.11111111111111111111111111111111.11111111111111111111111111.111111111.111111111111.111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.1111111.111111111111111111111111111111.111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111.111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111.111111111111111.11111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111.11111.1111111111111111111111111111111111111111111111111.111.1111111111111111111111111111111111.1111111111111111111111111111.1111111111111111111111111111.1111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111.11111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111.111111111111111111.1111111111111111111111111111111111111111111111111111111111.1111111111.111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111.1111111111111111111111111.111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111.1111111111111111111111111111.1111111.11111111111111111111111111111111111111.11111111.11111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111.1.1111111111111111111111111111111111111111111111.111111111111111111111111111111111111111.1111111111111111111111111111111111111111.11111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111.111111111111111.111111111111111111111111111111111111.1111111111111111111111111.111111111111.111111111111111111111.111111111111111111111.1111111111111111111111111111111111111011111111111111111.11111111111111111111111111111111111111.11111111111101111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111.1111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111011111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111110111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111110001111.111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111011111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111011111111111111111111111.1111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111011111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111.1111111111111111.111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111.111111111111111.111111111111111111111111111111111111.1111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111.111111111111.111111111111111.11111111111111111111111111111.1111111111111111111111.111111111111111111.111111111111111111.1111111111111111111111111.11111111111111111111111.1111111111111111111111111111111111111111111111111111111111111.111111111111111011111111111.1111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111.11111111111111111111111111111111111111111111.111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111.11111111111111111111111111111111111.11111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111.111111111111111111111111111111111111.11111111111111111111111111111.111111111111111111111111111.1111111111111.111111111111111111111111111111.111111.11111111111111111111111111111.11111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.1111111111111.1111111111111.111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111.111111.11111111111.1111111.1111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111.1111111111111111111.111111111111111111.11111111111.11111111111111111.111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111.111111.1111111111111111111111.111111111111.111111111111.1111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111.1111111111111111.1111111111111.1111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111.1111.11111.111111111111111111.11111111111111.1111111111111111111111111.11111111111111111111111111111111.111111111111111111111111111111111.1111111111111111111111111.11111111.11111111111.111.111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111.1111.11111111111111111111111111111.1111011111111111111111111111111111111111111111111111111111111111.1111.11111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111.111111111.11111111111111111111111.11111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111.111111111111.111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111.111111111111111111111111.111111111111111111111111111.11111111111111111111111111111111111111111111111.11111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111.1111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111.1111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111.1111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111.111111111111.111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111110111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111.111111111111111111111111111111111111.111111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111.111111111111111111111111111111.11111111111111111.11111111111111111111.111111111111111111.11111111111111111.11111111111111111111.111111111111111111111111.1111111111111111111.11111111111.111.111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111.1111111111.11111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111101111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111.11111111111111111111111111111111111.1111111111111111111111111111111111111.1111111111111111111111110001.11111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111.111111.11111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111.111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111.1.11111111111.1111111111111111111.1111111111111.111111.1111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111.111111111111111111111111111111111111111111111111.1111111111.1111111111111111111111111111111111111111111.11111111111111.11111111111111111111111111111111111111.1111111111111111111111111.1111111111111111.11111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111.111111111111111111111111111.1111111111111111.11111111111111111.1111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111.111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111.1111111111111.1111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111.11111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111.11111111111.11111111111.11111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111.111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111.1.111111111111.111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111.11111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.1111111111111.1111111111111111111111111.111111111111111.1111111111111.11111111111111.111111111111111111.1111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111.11111111.1111111.11111111111111111111.11111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111.11111111111111111111111111111111.1111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111.111111111111111111111111111111111.111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111.11111111111111111111111111111.11111111.111111.1111111111.11111111111.11111111111111111111111111111111111111.1111.111111.1111111111111.11111.111111111111111111111.11111111111111111111111111.11111111111111111111111111.11111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111.11111.11111111111111111111111111111111111111.111111111111111111111.111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111.1111110111111111111111111111111111.111111111111.111111111111111111111111.1111111111111111111111.11111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111.111111111111.11111111111111111111111111111111111.111111111111111111111111111.111111111111111111111111111111111111111.1111111111111111111111111111111111111.11111111111111111.111111111111111111111111111111111111111111111.111111111111111111111.11111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111.11111111111111111111111111111.11111111111111111111111111111111111111111111.111111111111111111.1111111111111111111.1111111111111111.11111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111.111.11111111111111111111.1111111111111111.111111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111111.111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111.1111111.1111111111111.1111111111111111.111111111111111111111.111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.111111111111111.11111111111111111111111.11111.1111.11111111111111111111.11111111111111111111111111111111111111111111111111111111111111111.11111111111.111111111111.111111111111.111111111111111111111111111.111111111111111111111111111111111111111111.11111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111111111111111.111111111111111111111111111111111111111111111111111111111111111111111111.11111111111111111.1111111111111111111111111111.111111111111111111111111111111111.1111111111111111111111111111111.11111111111.1111111.11111111.11111.11111111111111111.11111111.11111111111111111111111111111.1111111111111111111111111111111111111.1111111111111111111111111111111.11111111111111111111.111111111111111111111111111111111111111111111111111111111111.111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111.11110110111.111111111111111111111111111111111111111.1111111111111111111111111111111.111111111111111111111111111111111111111.11111111111111111111111111111111111111111111111111111111111111.1111111111111111111111111111111111111111111111111111111111111.111111111"}};
  // /CITE-BOUNDS
  function mishnahBound(h) {
    var m = h && h.resolved && /^Mishnah (?!Berurah)[A-Z][A-Za-z ]+ (\d+):(\d+)/.exec(h.ref || '');
    if (m && (+m[1] > 30 || +m[2] > 40)) {
      h.resolved = false; h.ref = '';
      h.why = 'These numbers are too large for a chapter of the Mishnah, so this is probably the division of another work and is not linked.';
    }
    return h;
  }
  /* ── checks after the grammar (Nov 2026, from a Sefaria check of all 6,506 linked refs) ──────────
   * Each rule below answers a failure that fetching every ref from Sefaria turned up:
   *  1. a range written short: "Psalms 78:36-7" is 36–37; "Devarim 11:32-12:1" crosses a chapter.
   *  2. "Kitzur Shulḥan Arukh 129:20" is the Kitzur, not the Shulchan Arukh.
   *  3. Even HaEzer has 178 simanim and Yoreh De'ah 403: an inherited section with a larger siman is Oraḥ Ḥayim (240, 451…).
   *  4. "MB ad loc. 33" after "MA 306:15; Birkei Yosef ad loc. 7" is 306:33, not 7:33.
   *  5. a bare commentary number with no siman before it ("MA 604") is the siman, not 604:604.
   *  6. numbers past the end of a book, or a se'if a siman does not have on Sefaria (BOUNDS, Sefaria's own shapes), are a typo or another work's
   *     division ("Megilat Ta'anit 9:2", "Hilkhot Eruvin 4:12" of another author): not linked. */
  var TNK = 'Genesis|Exodus|Leviticus|Numbers|Deuteronomy|Joshua|Judges|I Samuel|II Samuel|I Kings|II Kings|Isaiah|Jeremiah|Ezekiel|Hosea|Joel|Amos|Obadiah|Jonah|Micah|Nahum|Habakkuk|Zephaniah|Haggai|Zechariah|Malachi|Psalms|Proverbs|Job|Song of Songs|Ruth|Lamentations|Ecclesiastes|Esther|Daniel|Ezra|Nehemiah|I Chronicles|II Chronicles';
  var BOUND_V = new RegExp('^(' + TNK + ') (\\d+)(?::(\\d+))?(?:-(\\d+)(?::(\\d+))?)?$');
  var BOUND_M = /^Mishnah (?!Berurah)([A-Z][A-Za-z ]+?) (\d+)(?::(\d+))?(?:-(\d+)(?::(\d+))?)?$/;
  var BOUND_D = /^([A-Z][A-Za-z ]+?) (\d+)([ab])(?:-(\d+)([ab])?)?$/;
  var SA_END = {'Orach Chayim': 697, 'Orach Chaim': 697, "Yoreh De'ah": 403, 'Even HaEzer': 178, 'Choshen Mishpat': 427};
  function counts(s) { return s ? s.split('.').map(Number) : null; }
  // false when the ref names a chapter, verse, mishna or folio the work does not have
  function inBounds(ref) {
    var m, c;
    if ((m = BOUND_V.exec(ref)) && (c = counts(BOUNDS.v[m[1]]))) return chapOk(c, m);
    if ((m = BOUND_M.exec(ref)) && (c = counts(BOUNDS.m[m[1]]))) return chapOk(c, m);
    if ((m = BOUND_D.exec(ref)) && BOUNDS.d[m[1]]) {
      var end = /^(\d+)([ab])$/.exec(BOUNDS.d[m[1]]), last = 2 * +end[1] + (end[2] === 'b' ? 1 : 0);
      return 2 * +m[2] + (m[3] === 'b' ? 1 : 0) <= last && (!m[4] || 2 * +m[4] + (m[5] === 'b' ? 1 : 0) <= last);
    }
    if ((m = /^(.+) (\d+):(\d+)(?:-(\d+))?$/.exec(ref)) && (c = counts(BOUNDS.s[m[1]]))) {
      var n = c[+m[2] - 1];   // se'ifim of that siman on Sefaria (0: Sefaria has none)
      return +m[2] >= 1 && +m[2] <= c.length && +m[3] <= n && (!m[4] || +m[4] <= n);
    }
    // commentaries kept by siman and comment, where Sefaria has some comments and not others: "1" has text, "0" has none
    if ((m = /^(.+) (\d+):(\d+)(?:-(\d+))?$/.exec(ref)) && BOUNDS.z && BOUNDS.z[m[1]] != null) {
      var sims = BOUNDS.z[m[1]].split('.'), row = sims[+m[2] - 1] || '';
      return +m[2] >= 1 && +m[2] <= sims.length && row.charAt(+m[3] - 1) === '1' && (!m[4] || row.charAt(+m[4] - 1) === '1');
    }
    if ((m = /, (Orach Chayim|Orach Chaim|Yoreh De'ah|Even HaEzer|Choshen Mishpat) (\d+)/.exec(ref))) return +m[2] <= SA_END[m[1]];
    if ((m = /^Mishnah Berurah (\d+)/.exec(ref))) return +m[1] <= 697;
    return true;
  }
  function chapOk(c, m) {
    var ch = +m[2], v = m[3] ? +m[3] : 0;
    if (ch < 1 || ch > c.length || v > c[ch - 1]) return false;
    if (m[4]) {   // range end: "-7" (a verse) or "-12:1" (chapter:verse)
      if (m[5] != null) { var ch2 = +m[4]; if (ch2 > c.length || +m[5] > c[ch2 - 1]) return false; }
      else if (v && +m[4] > c[ch - 1]) return false;
    }
    return true;
  }
  /* Meldar's grammar explains an unlinked book in its own working notes ("Named at 6:48. We have not checked
   * whether Sefaria holds Az Nidberu…"). A reader needs one plain sentence. Every book the grammar names but
   * cannot link was checked against Sefaria on 16 Dec 2026 (titles, Hebrew names, the index): these are there,
   * so their sentence says we can't point to the place yet; every other one is not on Sefaria. */
  var ON_SEFARIA = /^(?:Rif|Raavad|Meiri|Ritva|Rosh|Ran|Beit Yosef|Rema|Semag|Biur HaGra|Kesef Mishneh|Sheelat Yaavetz|Sh(?:e|')?['’]?elat Ya['’]?avetz|Radbaz|Bartenura|Eshel Avraham|Sha['’]arei Teshuva|Beit Shmuel|Mishneh Torah|Mishnah Berurah)$/;
  var PLAIN_WHY = [
    [/^Named\b.*this footnote does not give the division/, function (w) { return 'Sefaria has ' + w + ', but this citation does not say which part, so it is not linked.'; }],
    [/Not in Sefaria’s catalogue|not in Sefaria’s catalogue|is not on Sefaria \(checked|not in Sefaria’s catalogue/i, absentWhy],
    [/^Named\b.*We have not checked/, function (w) { return ON_SEFARIA.test(w) ? hasWhy(w) : absentWhy(w); }],
    [/^Named\b/, hasWhy],
    [/location with no book named|chapter but no book named/, function () { return 'This citation does not say which book of the Mishneh Torah, so it is not linked.'; }],
    [/cannot map that book name/, function () { return 'This book name could not be matched to the Mishneh Torah on Sefaria, so it is not linked.'; }],
    [/cannot map that parasha name/, function () { return 'This parasha could not be matched to the Ben Ish Ḥai on Sefaria, so it is not linked.'; }],
    [/BOTH yearly cycles|runs by parasha within two yearly cycles/, function () { return 'The Ben Ish Ḥai has two yearly cycles, and this citation does not say which, so it is not linked.'; }],
    [/^“ad loc\.”/, function () { return 'This “ibid.” has nothing before it to point to, so it is not linked.'; }],
    [/Mapah/, function () { return 'Sefaria prints the Rema inside the Shulchan Arukh, and this citation does not give enough to find the place, so it is not linked.'; }],
    [/Rabbeinu Yonah’s ethical work/, function () { return 'Sefaria has Sha’arei Teshuva only on part of the Shulchan Arukh, and Pearls cannot point to this place in it, so it is not linked.'; }],
    [/^This is the Rosh on|“Rosh on Torah”/, function () { return 'Sefaria has the Rosh, but Pearls cannot point to this place in it yet, so it is not linked.'; }],
    [/five separate volumes/, function () { return 'Sefaria has the Radbaz’s responsa in five volumes, and this citation does not say which, so it is not linked.'; }],
    [/parts IV–VII/, function () { return 'Sefaria has only parts IV–VII of the Rashba’s responsa, so this is not linked.'; }],
    [/^A chapter-and-paragraph division of/, function () { return 'This is another work’s own numbering, not the Mishnah’s, so it is not linked.'; }],
    [/the same absence as the rest of that corpus/, absentWhy]
  ];
  function absentWhy(w) { return (w || 'This book') + ' is not on Sefaria, so this is not linked.'; }
  function hasWhy(w) { return 'Sefaria has ' + (w || 'this book') + ', but Pearls cannot point to this place in it yet, so it is not linked.'; }
  function plainWhy(why, work) {
    if (!why) return why;
    for (var i = 0; i < PLAIN_WHY.length; i++) if (PLAIN_WHY[i][0].test(why)) return PLAIN_WHY[i][1](work);
    return why;
  }

  var OUT_WHY = 'The book on Sefaria is complete, but it has no passage at this number. The number may be a misprint, or it may follow another edition\'s numbering, so it is not linked.';
  var SK_REF = /^(Mishnah Berurah|Beur Halakha|Magen Avraham|Kaf HaChaim|Turei Zahav on Shulchan Arukh, [A-Za-z' ]+|Siftei Kohen on Shulchan Arukh, [A-Za-z' ]+|Arukh HaShulchan, [A-Za-z' ]+|Shulchan Arukh HaRav, [A-Za-z' ]+|Shulchan Arukh, [A-Za-z' ]+) (\d+):(\d+)$/;
  // a citation by siman and se'if (not a verse, a mishna or a folio): its siman is m[1]
  var SIMAN_REF = new RegExp('^(?!Mishnah (?!Berurah))(?!(?:' + TNK + ') )(?!Peninei)[^\\d]+? (\\d+):\\d+');
  var TNK_AT = new RegExp('^(' + TNK + ') (\\d+):(\\d+)$');
  function fixHits(hits, text) {
    var prev = null, last = null;
    hits.forEach(function (h) {
      var before1 = last; last = h;
      // the Kitzur needs no section: "Kitzur Shulḥan Arukh 128:3" in a chapter whose Shulchan Arukh section is unknown
      var kz = !h.ref && !h.internal && h.work === 'Shulchan Arukh' && /\bKit[sz]ur\s+$/.exec(text.slice(0, h.start)),
        kl = kz && /^\D*(\d{1,3}):(\d{1,2})\b/.exec(text.slice(h.start, h.end));
      if (kl) {
        h.start -= kz[0].length; h.text = text.slice(h.start, h.end); h.resolved = true; h.why = '';
        h.ref = 'Kitzur Shulchan Arukh ' + kl[1] + ':' + kl[2]; h.work = 'Kitzur Shulchan Arukh'; delete h.sec; delete h.secBy;
      }
      if (!h.resolved || h.internal || !h.ref) return;
      var after = text.slice(h.end), before = text.slice(0, h.start), m;
      // 0 · the Rid's Tosafot is filed by Sefaria as "Tosafot Rid on …"; a dangling hyphen is not part of a ref
      h.ref = h.ref.replace(/^Tosafot on Rid on /, 'Tosafot Rid on ').replace(/-$/, '');
      // the grammar's Ben Ish Ḥai parashot ("Shelach", a halakha past the parasha's end) checked against Sefaria's
      if ((m = /^Ben Ish Hai, Halachot (1st|2nd) Year, (.+) (\d+)$/.exec(h.ref))) {
        var bih = bihRef(m[2], m[1].charAt(0), +m[3]);
        if (bih) h.ref = bih;
        else { h.resolved = false; h.ref = ''; h.why = 'Sefaria has no halakha ' + m[3] + ' under this parasha in that year of the Ben Ish Ḥai, so it is not linked.'; return; }
      }
      // 0b · French chapter-comma-verse ranges across chapters: "Gn 1, 1 – 2, 3" is 1:1–2:3, not 1:1-2
      if ((m = /(\d+)\s*,\s*(\d+)\s*[–-]\s*(\d+)$/.exec(h.text || text.slice(h.start, h.end))) && /^(.* )\d+:\d+(?:-\d+)?$/.test(h.ref)) {
        var x0 = /^\s*,\s*(\d+)/.exec(after);
        if (x0) {
          h.ref = h.ref.replace(/\d+:\d+(?:-\d+)?$/, m[1] + ':' + m[2] + '-' + m[3] + ':' + x0[1]);
          h.end += x0[0].length; h.text = text.slice(h.start, h.end); after = text.slice(h.end);
        }
      }
      // 1a · a Tanakh range written with a long dash or spaces: "Devarim 11:31–12:1", "Tehilim 90:17–20", "Devarim 1:1 – 6:9"
      h.ref = h.ref.replace(/(\d)–(\d)/g, '$1-$2');
      if ((m = TNK_AT.exec(h.ref))) {
        var tr = /^\s*[–-]\s*(\d{1,3})(?::(\d{1,3}))?(?![\d:])/.exec(after);
        if (tr && (tr[2] ? +tr[1] > +m[2] : +tr[1] > +m[3])) {
          h.ref += '-' + tr[1] + (tr[2] ? ':' + tr[2] : '');
          h.end += tr[0].length; h.text = text.slice(h.start, h.end); after = text.slice(h.end);
        }
      }
      // "II Divrei HaYamim 20": the grammar reads the book without its part, and Sefaria has no such title
      if (/^Divrei HaYamim \d/.test(h.ref)) { h.resolved = false; h.ref = ''; h.why = 'Sefaria divides Divrei HaYamim into two books, and this citation could not be placed in one of them.'; return; }
      // 1 · short and cross-chapter ranges
      if ((m = /^(.*? )(\d+):(\d+)-(\d+)$/.exec(h.ref))) {
        var x = /^\s*:\s*(\d+)/.exec(after), from = m[3], to = m[4];
        if (x && +to > +m[2]) { h.ref = m[1] + m[2] + ':' + from + '-' + to + ':' + x[1]; h.end += x[0].length; h.text = text.slice(h.start, h.end); }
        else if (+to <= +from && to.length < from.length) h.ref = m[1] + m[2] + ':' + from + '-' + from.slice(0, from.length - to.length) + to;
        if (/-(\d+)$/.test(h.ref) && +/-(\d+)$/.exec(h.ref)[1] <= +from && !/-\d+:\d+$/.test(h.ref)) h.ref = m[1] + m[2] + ':' + from;
      }
      // 1b · a Rambam range ("Laws of Shabbat 12:1-4", "שבת יב, א-ד") opens the whole range, not its first halakha (C9)
      if ((m = /^(Mishneh Torah, .+ \d+):(\d+)$/.exec(h.ref))) {
        var mr = /^\s*[-–]\s*(\d{1,3})(?![\d:])/.exec(after) || /^\s*-\s*([א-ת]{1,3})(?![א-ת"״:])/.exec(after),
          mto = mr && (/\d/.test(mr[1]) ? +mr[1] : num(mr[1]));
        if (mto && mto > +m[2] && mto - +m[2] <= 40) { h.ref = m[1] + ':' + m[2] + '-' + mto; h.end += mr[0].length; h.text = text.slice(h.start, h.end); after = text.slice(h.end); }
      }
      // 2 · the Kitzur
      if ((m = /^Shulchan Arukh, Orach Chayim (\d+:\d+(?:-\d+)?)$/.exec(h.ref)) && /\bKit[sz]ur\s+$/.test(before)) {
        var k = /\bKit[sz]ur\s+$/.exec(before);
        h.start -= k[0].length; h.text = text.slice(h.start, h.end);
        h.ref = 'Kitzur Shulchan Arukh ' + m[1]; h.work = 'Kitzur Shulchan Arukh'; delete h.sec; delete h.secBy;
      }
      // 3 · an inherited Even HaEzer or Yoreh De'ah past its last siman is Oraḥ Ḥayim (Kashrut's "SA 451:6" is Pesaḥ)
      if ((m = /, (Even HaEzer|Yoreh De'ah) (\d+)/.exec(h.ref)) && +m[2] > SA_END[m[1]] && h.secBy) {
        // commentaries Sefaria holds only outside Oraḥ Ḥayim: no Oraḥ Ḥayim ref to move to
        if (/^(?:Pitchei Teshuva|Siftei Kohen|Beit Shmuel|Chelkat Mechokek)\b/.test(h.ref)) { h.resolved = false; h.why = OUT_WHY; h.ref = ''; return; }
        h.ref = h.ref.replace(', ' + m[1] + ' ', /^Arukh HaShulchan/.test(h.ref) ? ', Orach Chaim ' : ', Orach Chayim '); h.sec = 'OC';
      }
      var sk = SK_REF.exec(h.ref), pk = prev && SIMAN_REF.exec(prev.ref);
      if (sk && !/:|[א-ת]\s*,\s*[א-ת]/.test(h.text)) {   // Hebrew writes siman, se'if with a comma
        // 4 · "X ad loc. 7; MB ad loc. 33": the grammar took X's 7 for the siman; it is the last linked siman's
        var lastN = before1 && /(?:ad loc\.?|ibid\.?)\s*(\d+)\D*$/i.exec(before1.text);
        if (/ad loc|ibid/i.test(h.text) && lastN && lastN[1] === sk[2] && pk && pk[1] !== sk[2]) h.ref = sk[1] + ' ' + pk[1] + ':' + sk[3];
        // 5 · a bare number read as both siman and se'if
        else if (sk[2] === sk[3] && !/ad loc|ibid/i.test(h.text) && !(pk && pk[1] === sk[2])) h.ref = sk[1] + ' ' + sk[2];
      }
      // 6 · past the end of the work (a range that runs past it keeps its first number)
      if (!inBounds(h.ref)) {
        var one = h.ref.replace(/-[\d:]+$/, '');
        if (one !== h.ref && inBounds(one)) h.ref = one;
        else { h.resolved = false; h.why = OUT_WHY; h.ref = ''; return; }
      }
      prev = h;
    });
    return hits;
  }
  /* ── a commentator in front of a verse, and "Rashi ad loc." ────────────────────────────────────────
   * "Ramban, Shemot 20:8" is the Ramban's comment on the verse, not the verse: the link goes to the
   * commentary and keeps the verse as `base`, so the sheet shows the verse first and the comment under it.
   * "Rashi ad loc." / רש"י שם is linked only where "there" is unambiguous: the citation just before it
   * in the same parenthesis, or else the one Talmud folio named earlier in the paragraph. A paragraph
   * citing two folios, or none, leaves it as plain text. Every title was fetched from Sefaria (17 Nov 2026):
   * Ramban/Sforno/Or HaChaim on Exodus 20:8, Metzudat David on Psalms 68:20, Rashi on Beitzah 16a. */
  var TORAH = {Genesis: 1, Exodus: 1, Leviticus: 1, Numbers: 1, Deuteronomy: 1};
  var NACH_RX = 'Joshua|Judges|I Samuel|II Samuel|I Kings|II Kings|Isaiah|Jeremiah|Ezekiel|Hosea|Joel|Amos|Obadiah|Jonah|Micah|Nahum|Habakkuk|Zephaniah|Haggai|Zechariah|Malachi|Psalms|Proverbs|Job|Song of Songs|Ruth|Lamentations|Ecclesiastes|Esther|Daniel|Ezra|Nehemiah|I Chronicles|II Chronicles';
  var VERSE = new RegExp('^(Genesis|Exodus|Leviticus|Numbers|Deuteronomy|' + NACH_RX + ') \\d+:\\d+(?:-\\d+)?$');
  var FOLIO = /^(?!Mishnah |Jerusalem )(?![A-Za-z ]+ on )[A-Z][A-Za-z ]+ \d+[ab]$/;
  // the passage a citation is about: its base, or the folio under "Tosafot on Ketubot 11a"
  function baseOf(h) { var r = h.base || h.ref || ''; var m = /^[A-Z][A-Za-z ]+? on ([A-Z][A-Za-z ]+ \d+[ab])$/.exec(r); return m ? m[1] : r; }
  // [Sefaria title, English pattern, Hebrew pattern, what it comments on: 'all' | 'torah' | 'nach' | 'tal']
  var COMMS = [
    ['Rashi', 'Rash[ií]', 'רש[״"]י', 'all'],
    ['Ramban', 'Ramb[aá]n|Nachmanides', 'רמב[״"]ן', 'torah'],
    ['Ibn Ezra', 'Ibn Ezra', 'אבן עזרא|ראב[״"]ע', 'torah'],
    ['Sforno', 'S(?:e)?forno', 'ספורנו', 'torah'],
    ['Or HaChaim', 'O(?:h)?r Ha-?(?:[Cc]h|ḥ|Ḥ|[Jj])ay?(?:y)?im', 'אור החיים', 'torah'],
    ['Abarbanel on Torah,', 'Abarbanel|Abravanel|Abrabanel', 'אברבנאל', 'torah'],
    ['Targum Jonathan', 'Targum (?:Yonatan|Jonathan|Jonatán|Yonatán)(?: ben Uziel)?', 'תרגום יונתן', 'all'],
    ['Rashbam', 'Rashbam', 'רשב[״"]ם', 'torah'],
    ['Kli Yakar', 'K(?:e)?li Yakar', 'כלי יקר', 'torah'],
    ['Baal HaTurim', 'Ba[\'’]?al Ha-?[Tt]urim', 'בעל הטורים', 'torah'],
    ['Radak', 'Radak', 'רד[״"]ק', 'nach'],
    ['Metzudat David', 'Metzudat David', 'מצודת דוד', 'nach'],
    ['Malbim', 'Malbim', 'מלבי[״"]ם', 'all'],
    ['Tosafot', 'Tosafot|Tosafos|Tos\\.', 'תוס(?:פות|\'|׳)', 'tal']
  ];
  function fits(kind, ref) {
    if (FOLIO.test(ref) && !VERSE.test(ref)) return kind === 'tal' || kind === 'all';
    if (!VERSE.test(ref)) return false;
    var book = ref.replace(/ \d.*$/, '');
    return kind === 'all' || (kind === 'torah' ? !!TORAH[book] : kind === 'nach' ? !TORAH[book] : false);
  }
  // CITE-COMMENTARY (made by tools/make_cite_commentary.mjs from Sefaria's /api/shape, 2026-12-20)
  var COMMENTED = {"Rashi":{"Genesis":"1-2,4-12,14-16,20-22,24-29,31.2-9,11,13-15,18-25.1,3-9,11-22,24.1-4,7-13,15-20,22-26.1,3,24,28-29,32.2-4,6-7,9,11-14,16-20,22.1-5,7,9,11-14,16-18,20,22-23.1-8,10-14,16-17,19-22.2-7,9-12,14,16-18,20-27.2,8-9,11-14,18-21,25-26.1-10,28-29,31-32.1-3,5-11,13-17,19-20.1-14,16,18.1-7,9-10,12-15,17-24.1-3,5-6,9-20.1-6,8-9,11-16.1-3,5-20,22-26.1-29,31-33.1-5,8-9,11-12,14-22,24-26,28-31,33,36-37.1-2,4-7,9,11-18.1-2,6-12,14-17,20-23,25,30,33-34.1-6,8-9,11-14,17,19-20,23.1-2,4,6,8-11,13,15-18.1-2,7-8,10-11,14,16-25,27-33,36-37,39,42,44-45,47,49-50,52-55,57-58,60,62-67.1,3,5-7,9,11,13,16-32,34.2-5,7-8,10,12-15,17-18,20-22,26,28-29,33-35.1-3,5,7,9,11-12,15,19,21-22,24,27-30,33,35-42,44-46.2-5,7,9-17,20-22.1-3,6-8,10-15,17-18,21,25,27,30,32,34-35.1-3,6,8,10-11,14-17,20-30,32-43.1,3-4,7,10,13-19,22-24,26-27,29-34,36-44,46-47,49-54.2-19,21-27,29-30,32-33.2-5,7-20.1-3,7-8,12-16,21-23,25,27,29-31.1-2,4-5,7-11,13,16-18,22-23,27,29.2-3,5-7,9,12,15,20,24,31,33,35,39-40,43.1-4,7-8,10-15,17-18,20-31,33-36.1-2,5,7-9,11-18,21,23-30.1,3-4,6-7,9-11,14,16-17,19,21-23.1,4-6,10-14,16,20,23.1-8,11-16,19,23,26,30-32,34-36,38-45,47-50,55-57.1-17,19-24,27-28,34-36,38.2-3,7-12,14-16,18,20,23-26,28-34.2,7-8,10,12-16,18-20,22,29,31-33.1-6,8-9,11-12,14-19,23-24,26-28.1-4,6-8,10,15,19,26,28-31,34.2,6-7,9-15,17-31.1-2,4-9,11-14,16-17,19-20,22.1,3-29,33.2-3,5-6,10,12-19,21,23","Exodus":"1,5,7-8,10-13,15-17,19-22.1-3,5-17,20-21,23-25.1-3,5,7,10-12,14-16,18-19,22.2-4,6-11,13-14,16,18-26.1,3-9,11-14,16,18-20,22-23.1-6,8-9,12-14,16,18,20,23,25-30.1-4,9-12,14-19,22-23,25,27-29.2,5-6,8,10-15,17-22,25-28.2-4,8-10,14-15,17-20,22,24,28-33.1-3,5,7-8,10-15,19,21-22,24-26,29.1-2,4-5,7-10.1-23,25,27-49.2-5,8-14,16-22.2-8,10-15,19-21,23-28,30-31.1-27.1-9,13-17,20-23,25-26,28-29,31-33,35-36.2,4-6,8-16.1-2,4-13,15-19,21-23,26-27.1-6,8-25.1-13,15,17-23.1-26,28-37.1-10,12-30.1-3,5-22,24,26-31,33.1-8,10-14,16,18.2-13,15-25,27-35,37-40.1,3-9,12-18,22-26,29-32,35-36.1-5,7-10,13-14,17-21.1,3-8,10-17,20-28,30-43.1-7,9,11-14,16-18,20,22-25,27-33,35-37,40-43,46.1,3-4,6-10,12-16,18-21,23-26,29,31-38.2-8,10-11,13-15,17-18.1-7,9-13,15-22,24-27,29-32,34-35.1-23.1-3,5-11,13-15,18-27,29-35.1-5,11-15,17-19,22-23,26-27,30,34.5-7.1.7-8,18,21-22,24,26-28.1,3,28,31-33,43.3-4,19-20,22,27,29,31-32,35,38","Leviticus":"1-11,14-17.1-9,11-14.1,3-5,7-9,11,17.2-3,5-8,10,12-13,17-20,22-26,31,33,35.1-4,8-13,15-19,21-24.2-11,13-16,19-23.1-3,5-10,12-16,18-20,24,26,30-34,37.2-3,5,8-9,11-13,15-16,22,26,28,34-36.1-2,4,7,11-12,15-17,19-20,22-24.2-6,9-20.1-3,8-13,16-21,23-27,29-30,32-45,47.2,4,7-8.2-6,8,10-12,14-15,18-20,22-24,29-33,35,37-46,48-49,51-52,54-58.2-6,8-14,16,20-21,23,28,34-37,40-41,43-44,46,48,57.2-6,8-13,18-19,23-25,31-33.1-4,6,8-16,18-19,21,23-25,27,32,34.3-5,7-16.2-11,14-15,17-18,21,23,28-30.2-20,22-36.2-5,7,9-10,12-15,17-21,23,25-27.1-12,14-15,17-18,20-24.2-16,18-19,21-25,27-33.2-5,8,10-20,22,24-25,27,30-31,35-37,39-40,42-43.2-4,6-7,9-12,14-17,20-23.1-2,4-36,38-48,50-51,53-55.1-23,25-26,30-39,41-46.2-3,5,7-13,16-22,25-33","Numbers":"1-4,16-18,49-53.2-3,9,17,20.1,4,6-10,12,15-16,21,25-26,29,31-32,38-40,45-46,49-50.2,4-5,7,9-10,12-16,18,20,22,25-27,32,47,49.2,6-10,12-15,17-22,24-28,30-31.2-5,8-13,15,17-21,23-27.1-3,7,9-16,18-24,84-86,89.2-4,6-9,11,16-17,19-20,22,24-26.1-4,6-7,10,14-15,17-18,20,22.2-5,7-8,10-12,17,21,25,28-36.1-2,4-8,10,12,15-18,20-23,25-33.1-6,8-15.2-3,16-23,25-33.1-2,4,9-18,20-25,27-29,32-34,36-38,40-41,43-45.2-6,10-12,15,18,20-25,27,30-36,38-39,41.1,3-12,14-17,19,22,24-25,27-30,34.2-5,11,13,18,20-21,23,25,28.1-2,4-12,18-20,23-24,27-32.2-4,7,9,12-16,19-22.1-3,8,10-20,22-23,25-27,29.1-9,11,13-30,32,34-35.2-13,17-26,28-30,32-37,39-41.3-4,7-10,13-25,27-28.1-10,13-14,16-24.1-8,11-15,17-18.1-5,9-11,13,16,24,36,38-39,42,46,53-56,58-59,62,64.1-5,7,11-23.2-8,10,12,14-15,18-19,24,26,31.6,11,18,35-36,39.1-4,6-11,14-16.2-6,8,10-11,13-14,16-17,19-24,26-27,32,42-43,47-50.3,6-8,12-14,16-17,19,24-25,28,32,36,38-39,41-42.1,4,18,38,40,44,49,51-55.2-11,15,17-18,29.2-4,11-14,16-20,22-23,25,27,29-34.3-4,8,11","Deuteronomy":"1-19,22-33,36-37,40-42,44-46.1,3-12,15-16,18,20,23,25-26,29,31-34,37.1-2,4-6,8-9,11-13,16-18,23-29.2,6,8-10,14,16,19-26,28,31-32,34-35,37-38,41,44-45,47.3-5,7,12,15-19,24.4-9,11-14,16,18-20.1-2,4-5,7-14,17,19-20,22-23.1-2,4,8.1,4-5,9-10,18,20-21,25.1,6-20.2,6-7,10-19,21-23,25-31.2-11,13-28,30-31.1-2,5-10,13-18.1-8,11-13,16-24,26-29.1-12,14-15,17-21,23.1-4,6-13,15-22.1-6,8-9,11,13,16-20.1-6,8-15,20-22.3,5-6,8-9,11,13-21.1-14,17-20.2,4,7-14,17-18,21-23.1-18,20-23,26.1-5,7-16,18-22,24-26.1-10,12-21.1-15,17-19.1-5,9-19.1-2,8-9,12,16-18,24,26.4-7,20,22-25,27-30,32,37-38,40,42,47,49,52-54,56-57,59-69.3,6,9-12,14-20,25,27-28.3,11-12,14-19.1-2,6-7,9-12,14,16-17,19-21,23,26,28-29.1-18,20-44,46-48,50-52.1-29.1-8,10,12"},"Ramban":{"Genesis":"1,3-12,14-16,18,20-22,24,26,28-29,31.1,3-5,7-9,11,17-20,24.6-8,12-16,22.1,3,7-8,11,13,15-17,22-23.1-4.1-4,6,8-10,12-13,17-20,22.1,8,15-16,18,23.1,4-5,9,11,21.3-5,7-8,12,18,20,26.1-2,5,7-9,11,13,15,21.2,28,31-32.1-2,6-11,15,17-19.1,7,10,12-13,17.1-2,6-7,10,15,18-20,22.1-2,4-7,9-18.2-3,6,9,11-12.1,3-4,6,9,14,17-19,22,26.1-3,5-7,10-11,13-15,17-20,23-24,26,28.2-3,5,8-9,12,16-17,24,26,29-32.2,12,16-17.1,7,9,11,14-15,17,20,23,32-33.1-4,9,12,16,20,23-24.1-2,4,8-9,11,13,15,19.1,3,5,7-8,10,14-15,17,22,32,45,61-62,64,67.3,6,8-9,11,17,19,22-23,28,30-31,33-34.1-3,5,7,14,17,20,24,29,32.4,7,12,15,21,28-29,32-33,37,39-42.5,12,17-18,20-21.2,5,9,12,15,21,27,30-31.1-2,5,9,14-15,20,23,27,29-30,32,35,37,40-41.6-8,10,13,19,22-24,33,35-36,42-44,46,48-49.2,4-9,11-14,17,21-23,25-26,30.5,8,10-11,13-15,17-18,20.1-2,7,12-13,21,23.1,4,8,10,12-16,18,22,28.2-3,6-7,9,12,20,22,24-26,31,35,40,43.1-3,7-8,10,14-15,17-18,20,22,25-26,32,35-36.2-3,5,7-8,11-12,15,18,24,26,29.3-4,6,8-10,12,14,19-20.2,5,7-8,10,14-16.1-4,6-7,12,23,27,32-33,36,38,42-43,45,47-48,54,56.1,6-9,11,17,21,25,27,34,37.14,18,20,23.1,5,10,18-19,21-22,24,27,29,32,34.1,6,10-12,16,19,23-24,26-27.1-2,7,15,18,29,32.4-5,7,9,11,14-15,18-19,28-29,31.6-7,9,15-17,20,22.1,3-6,10,12,16-19,21-22,24,29,31,33","Exodus":"1,10-11.1-2,5-6,11,14,16,23,25.2,5-9,12-13,15,18-19.1,3,5,9-11,13-15,17,19-21,27-28.3-4,22.2-4,6-10,12-14,23,28.3,11,16,20,23,25.5-6,14-16,18,25.3,9,11-12,18,26-27,29-31.1-4,6,8,10,14,17,23-25,29.1-4,9-10.2-3,6,8-9,12,16,19-21,23-24,28,30-32,39-40,42-43,45,51.2,5-6,8-9,11-12,16-18,21.4-5,10,13,15,19,21,28,31.1-2,6,9-14,18-20,25-27.1-2,4,6-8,12,14,20,23.1,3,5-6,9,11-12,14,16.1-3,6,10-13,15,19-22.1,3-11,13-14,19-20,22.2-13,15-17,19,21-23.1-4,6-9,11,15-16,18-20,22,24,29-31,34,36.2,6-8,12,15,17,19-22,24,26-28,30.11-13,16,18,20-21,24-25,32-33.1-3,5-6,10-14.1,3,6-7,9-10,12,21,24,29-30,39.17,24,33.20.1-2,5,28,30-31,35,37,41.3,7,9-10,13-14,26,29,31,36,46.1,7,9,12-13,15,19,23,25,33-36.2,10,13,18.1-2,4-7,10-11,16,18,20-22,25-27,32,34-35.6-7,11-12,14-21,23.3,5-6,9,11,15,21,25-28,31.1,3,5,21-22.3,6,8.29.8,21-22,27.3,24,27-28,33,37,42.2-3,10,17,20,27,34","Leviticus":"1-2,4-6,8-10,14-17.1,11,13-14.1,5,9,12.2,14,22,25.1-2,5,7,15.2-4,7,10,18,20,23.8-9,12,14-17,21,25,30,36,38.2,6-7,10-11,15,17,20,22,30,32,35-36.2-3,7,17,19-20,22.2-4,6,9,15-16,19.1-3,6,8-11,13,20,24,32,34-37,40-41,47.2,4,7.1-3,5-6,10,12,29,33,47,52.2,4,9-10,18,34,43,53-54.11.1-4,8,18,21,23,27,29,32,34.2,4,7,11,14.2-4,6-7,9,17-22,25,29.2,4-5,12,14,16-20,23,26,29-30,32.3,5,9,17.1,6,8,10,12-13,15,17-18.2,8,14-15,18,23,28,31-32.2,7-8,10-11,15-17,22,24,27-28,36,39-40,42-44.2,9-10,18,23.1-3,5-7,9-10,12,14,18,20,23-24,29,33,35-36,40,47.1,4,6,8-9,11-12,15-16,41-43,45.1,26-27,29","Numbers":"1,3,18,32,45,47,53.2,4.1,4,14,23,45.6-7,16,20,26-27,32,49.2,6,9-10,15,18-20.11,21,23-24.1,3,13.2-5,25.1,3,10,14-15,19.6,14,17,29,33,35.1,3-6,12,14-17,19,28.3-4,6,16.2,4,19,22,27,29,32.1,3,5,7,9,13-14,17,21,23-24,28,37,41.2,22,25-26,31-32,39.1,4-5,11-13,15-16,19,21,26,29-30,32-33.2,5-6,10,17,25.7,10,20.2-3,14,16-17,20.1,8,10,13-14,19,21,26.1,9,13-14,16,18,21,26,29,34.3-6,13,20,23,31-33,35,41.1,4-5,9-10,16,21,23-24.1,3,7,12,14-15,17-21.1,5,11,18.5,9,13,42,46,54-55,57-59,63-64.3,9,11-12,19.2,7,20.6.1-4,7,14,16.2,6,19,23,28,31,36,49,54.2,19,29,31,33,38,41-42.1,14,41,53,55.2.2,8,14,29,31,33.7","Deuteronomy":"1-2,4,6-9,12-13,17-18,22-23,25,37,41,45.4,6-7,10,20,23-25,34.9,11-13,23-24.2-3,5,9,12,15,21,25,27-28,30,32,41,47.5,12,14-19,23-24,26,28-29.2-5,7,10,13,16,18,20.6-7,9,12-13,15,22,24-25.1-5,7,9-10,18.3-5,8,15,17,19,21-22,25,28.1,5-6,8-10,12,15-16,19,21.1-2,4,6,10,13,15,18,22,24,29,32.4-6,8,20-22,28,30.2,4-5,9,15-16.1,3,21-22.1,3,11.1-2,4,8-9,11-12,18,20-22.1-2,6,8,11,14-16,19-20.1,3,9,13,15-16,20-21.1,8,13-14,18-19.1,6,8-11,18-19.4,11-14,16,18,22-23.1-2,4,6,8,10,13,17,19,22-23.3,5,7,10-11,16,18-20,23.4-5,8-9,12,14-15,18.1,6,17.2-3,14-19.1,3,20,26.9,13-14,18,42.1,5,9,14-15,17-21,25,27-28.1-2,6,11,15.1-2,9,12-19,21,23-24.1-2,4-7,10,12,15-17,19-21,26,28,32,34-35,37-38,40.1-8,11-13,16-18,20,23-25.1,10-12"},"Ibn Ezra":{"Genesis":"1-12,14,16-18,20-22,24,26,29,31.1-12,14-23,25.1,5-6,8-9,11-24.1,3-4,7-23,25-26.1,3,22,24,29.1-4,6-9,11-20.4-5,7,11,16,19,21,23-24.1-3,5,10-13,17,19-22.2-6,8-9,11-18,20-21,23-27.4,8-9,11-14,19-21.1-10,26,28-29.1,3,5-11,13,15,17-20.1-3,5-7,9-13,15,18.1,3-6,9-10,12-14,18,20,22-24.1-2,4,6-7,9-20.2-4,7-8,11-14.1,5,10-12,14,16-17,26-27.1,5-6,10-14,18,20-21,23-29,33.1-2,4-6,8,11-12,14-20,24-26,28-29,31,33,37.2-4,6,9,12-13,16-18.2-3,9,11,14-16,20,23,29-30,33.1-5,11,13-14,16-20.1-4,6-7,9,11-13,16-19.1-8,11-12,14,16,21-23,32-34,41,49,51,53,55,59,61-65,67.1,3,6,8,16,18-32,34.5-7,12-15,19-20,25,28,33-35.2-3,5,7,11-13,19,21,25,27-29,33,35-37,40-42,44-46.9-12,14,16-18,21-22.2-4,6,9,12-15,17,20,27,32,34-35.1-3,6,8,11,13-15,20-21,23,26-28,30,32-33,35-42.1,5,7-9,13,15,18-20,24-25,28-30,32-34,36,39,42-43,45-46,49-53.1-2,4-9,11-12,15,17-18,20-21,23,25-26,33.2,4-5,8,10,12-15,18-20.1-3,5,14,17,19,21-22,25,29-31.2,5,7,10-11,14,16-18,20,22,26,29.1-2,20,24-25,31-32,39-40.1-4,7-8,10-11,13,15-18,21,23,25-28,30,33,35-36.1-2,5,8-9,11-12,14-15,18,23-26,28-29.6,10-11,14,19,21-22.1-6,8,10-13,15-16,19-21,23.1-2,5-11,13-14,16,19,21,23,29,31-32,34-35,38,40-45,48,51,54,56-57.1-2,4,6-7,9,11,16,19,21,23,25-27,33,36-37.8,11-12,14,18,20,23-24,27-30,34.2,5,16,18,20-22,28.1-2,8,11-12,14,17-18,22-24,26,28.3-4,7,10,21,23,27,29,34.1,6,13,15-16,19,21,26-27,29-31.1-2,4,7-8,11-14,16,19-20,22.1,3-29,33.2,5,7,9-10,12,15,17,19-20,23,26","Exodus":"1-22.1-11,13-25.1-22.1-4,6,8-14,17-31.1-23.1-19,21-23,25-29.1-20,22-29.1-28.1-7,9-10,12-25,27-35.1-17,19-29.1-10.1-51.1-22.1-22,24-31.1-19,22-27.1-2,4-23,25-36.1-16.1-15,17-27.1-5,7-25.1-8,12-23.1-31,33-37.1-10,12-20,22,24-28,30.1-8,10-33.1-7,9-18.1-12,15-23,25-33,38,40.1-18,30-31,33,36.1-5,8-10,12,19-21.1-6,9,14,28,30-31,36-37,39,41-43.1-3,5-27,29-46.1-10,12-38.1-3,6-7,10-18.2-6,9-12,14-22,25-35.1-4,6-7,9-12,14,16,18-23.1-15,17-19,21-24,26-33,35.1,3-8,11,13-17,19-23,27,31-32,34.1-9,12,19,33.1.8,12,21-22,24-29.1-2,6,22,28,32-33.2,34-35","Leviticus":"1-9,11,14-17.1-5,7,10-14.1,4,9,11-12,16.2-3,6,12,14-15,21-23,27-28,32,35.1-2,4,7,11,15-17,19,21-22,24-26.2-3,5-7,9-11,13-16,18-23.1,8-10,12-18,20,33,35-38.2-3,6-7,10,13,15-17,22-23,26-27,31-35.1-4,6-10,12,15,20-22,24.1-4,6,8-12,14,16-19.1,3,8-10,13-19,21-27,29,31-45,47.2-4,6-8.1-2,4-6,9-11,13,16,19-21,23-24,28-30,33-34,36,39-41,43,45-46,48-49,51,55,57-59.1-10,14-17,19-21,33-37,40-43,45-47,49,57.1-4,7-11,13-14,16-17,19,23-25,29,31-33.1-4,6,8-12,14-18,21,24-27,29-34.2-3,5,7,11,13-16.2-7,9,11-12,14,16-30.2-5,8-20,22-37.1-3,5-7,9-27.1-15,17-18,20-24.2-5,7-14,16,18,21-25,27-33.2-5,8,10-12,14-19,22-24,27-32,36-40,43-44.2,4-7,9-12,14,16,18-23.1-7,9-14,16-17,20-25,27-29,31-33,35-36,38-39,41-47,49-51,53-55.1-6,8-11,13-46.2-3,8,14,16-21,23-24,26-29,32-34","Numbers":"1-5,10,16-19,45,47,49-54.1-5,9-10,16-17,32-34.1,3-4,6-10,12-13,15,17,21,23,25-26,28-29,31-32,35,38-41,45,49.2-8,10-11,13,15-20,22,24-26,29,47,49.2-4,7-8,10,12-19,21-23,26-28,31.2-7,9,11-14,16,18-19,21,24-27.1-3,48,51,53,72,89.2,4,6-8,11-22,24,26.6-8,10,13-15,18-19,21-23.2-6,8-12,17,21,25,28-31,33,35-36.1-8,10-35.1-4,6-14,16.2,16-20,22-27,30,32-33.1-3,5-6,9-11,13-17,19,21-25,29-30,32-38,41,43-45.2-3,9,11-12,14-16,24-25,27,29-32,34,36,38-41.1-7,9-16,18,21-22,24-28,30,32-35.2-8,10-11,15,17-20,23-24,27.1-4,7-13,15-17,19,21-23,25,27,29-30,32.2-3,5-7,9-18,20-22.1-6,8-10,12-17,19,22,24,26,29.1,4-6,8,10,12-15,17-18,20,23-30,33,35.2-9,12-15,17-19,21-25,28-33,35,37,39,41.1-4,7-11,13,18-24,27-28.1-10,14,16-25.1-8,11-15,17-18.1,3-4,9-12,38,42,55-58,62,64-65.3-4,7-9,11-12,14,16-18,20-21.1-2,4,6-7,10-11,14-16,22,26.1,8,35,39.2-4,6-7,9,11,14-17.3,5-12,14-15,17,19-23,26-28,30,32,47-51,53.1-2,5,7,9,11-14,16-17,19,21-22,24,27,29-32,38-41.1-4,7-8,16,37,40,42,46,49,52,54-55.2-3,5-6,10-11,15,17,28.2,10-11,15,19-20,22-23,25-27,33-34.1,4-5,7-8,11-13","Deuteronomy":"1-3,5-7,9-13,15-19,21-23,25,27,29-30,33,36-39,41,44,46.5-6,9-12,15-16,19-21,23-24,26-29,31,33-34,36-37.3-4,11,14-16,18,23-24,27,29.1-3,5,7,9-12,14,16,19,21,23-29,31-32,34-38,41,46.1-5,14,16,18-19,21,23-30.3-9,11-13,16,19-20,25.1,4-13,16,20-22,24-25.1-5,8-9,13-15,17-18,20.1,3,7,10-11,18-19,21-23,29.1,3,6-11,15-18,20-22.1-6,8,10,12,14-15,17-18,22,26-27,29-31.2-5,7-9,11-13,15,17,20,23,25-30.2,4-7,9-11,15,17-19.1,3-5,8-9,11,20-23,25-28.1-4,6-14,17-22.1-4,6-8,10,12-13,15-16,18-20,22.1-9,11-12,15-20.1,8,10-11,15,19,22.3,5-6,8-9,14-16,18,21.1-3,5-10,12,15-16,19-20.1-18,20,22-23.1-10,12-15,19,21-24,26-28.1-3,6,10-16,18-20,22,24-26.1-10,13,15-16,18-20,22.1-9,11-13,15-16,18-19.1-3,5,7,11-17,19.1-3,8-10,14-17,19,21,25-26.1-9,11-13,20,22-30,32-40,42-44,46-47,49,53-55,57,59,61,63,66,68.1,3-4,8-9,11,13-15,17-19,21-22,25,27-28.4,6,9-20.1-2,5-7,9-10,12,14-19,21-22,24-27,29.1-44,47-48,50-52.1-29.1,5-10,12"},"Sforno":{"Genesis":"1-11,14-16,18,20-22,24-31.1-11,15-19,21-25.1-2,4,6-17,19-24.2,4-9,11,13-15,23-24,26.1,3,22,29.3-6,8-10,12-14,16-18,21.1-2,18,23-24.7-9,13,21-22.4-7,9,11,13-14,16-20,22-27,29.6-11,21,25.2-6,11,31-32.1-2,5-6,8-19.2-3,6-9,11-12,14,17-18.1,3-5,10,12-16,18-20,23-24.1-4,6-9,13-14.2,5-9,12-13,15.1-5,7-9,11,13,16-17,22-23.1-3,5,9-10,12,14-28,30-31,33.1,3,8-11,14-17,24-25,27-31,37.1,3-4,7,9,11-13,16,18.1,5-6,9-10,12-14,19,22-26,30,32-33.1,3-5,12-14,16-18,20,23-24.2-4,6-9,11-13,15-17,20.1,3,5,7,9-10,14-16,19-23,25,29-31,35-37,44-45,49-51,55,57,60-65,67.2,6,8,19-24,26-28,30-34.1-3,5,10,12,14-16,20,24-26,28-29,33-35.1-4,12-13,22-23,27-29,33,35-37,39-40.3-4,6,8,10-18,20-21.1,6-7,9-14,17-18,20-21,26-27,30-35.1-3,6,8,11,13-17,20,22-25,27,29-35,38,40,42-43.1-3,5,14,16,20-21,24,29-32,36,38-39,41,43-45,47-50,53-54.1,3-7,9-13,17,19-22,24-27,29-30,32-33.1,4-5,8-13,18-20.3,5-7,10,12-14,17,19,21,25-27,30-31.1-2,4-5,7-14,17,20,22-23,27.1-2,12,20,31,40.1-8,10-11,13-22,25-28,32,34-35.1,5,7,9,11-12,14,16-19,22-27,29.1-2,4,6-7,9,11-12,14,19.1-2,5,7-8,13-16.1,3,7-9,14-16,19,21,24-25,28,33-34,37,41,43,45-47,49,51,56.1-3,5-9,11-15,18,20-22,24-25,28,36-38.2,8,10-11,13,15-16,21,27-30,32,34.1-2,5,7,10,15-18,20-25,30,32-34.1,3-4,8-9,11-13,16-17,19-20,23-24,26-28.1-5,8,19,28-31.2,6,8-9,12,14,17-19,21,23-24,26,29-31.2,4-12,14-16,18,21-22.1-5,7-15,17,19,22-28,30.3-4,7,9,16-17,19-20,26","Exodus":"1,6-8,10-11,13-15,18-19.2-7,10-11,13-15,17,20-25.1-5,7-16,18-20,22.1-3,8-27.2-3,5,16-17,22-23.1-9,12-14,23,25-28.3-4,6-7,9,12,14-15,17-18,23.3-8,11-12,14,17,19,26,28.7-8,12,14,16,19-21,23-24,29-32,35.1-3,5,10,12,16,21,23,29.1-3,5-6,8-9.2,4,11-13,17,22-23,26-27,29,38-40,42-43.2,4,9,14-15,17-19,21.3,5-11,15-16,18-22,24-25,27-31.1-4,6,8-11,13,15-19,25-27.1,3-10,14,16,20-21,23,25,27-29,35.1-2,5-6,8-9,13-16.1-2,4,6-16,18-19,21-23,25,27.1-6,8-9,11-12,16-17,21,23-25.1-15,17,19-23.1,7-10,13-14,20-21,24,29-30,32.2,4,6-9,12,14,19,21,23-24,26-30.1-2,6-7,11-17,19,21-27,31,33.1,3,6-7,9-12,14,18.2-3,8,12,16,20-23,29,31,37.1,3,6-7,9,15,24,29,35.2,5,8-9,19-20.2-3,5-7,12,14,21-22,27,29-30,32,41.22,24,29,45.1,4,12,18,24-25,31,34-35.2,13-18.4-5,8-9,11,13,15,19,21-22,24-25,27,29-30,32-35.2-3,5,7,11-16,18-21,23.5-11,14-15,17-21,23,26-28,32-33.1-3,5,10,22,26.4-8.29.8,21,24.1,3,5,32-33,42-43.18,33,35-36","Leviticus":"1-2...3,13,21-23,27.17,19,23.2,7,18.7,11,15,19,30,32.2,26,35.4,6,12,15-18.1,3,5-6,10,15-17,19-20.2,43-46.2-5,8.2-5,19,30,39,47.2,7-9,12,20,36,54-57.2,18-19,32-33.1-5,8-9,11-12,15,23-24,29-32,34.2,4,7,13-16.6,17-18,21,24-30.2-5,9,11-12,14-15,18-20,26-27,29-33,35,37.2-3,5,7-9,25,27.1,4-7,12,18-20.2,7,9,16,18-21,23-25,27,29,32-33.2-5,8,14,17,21-22,24,27-28,31,36,39,43.2-3,5,10,15-17,22-23.1-4,8-21,23-24,35-36,38,40,42,48,50-52.1-3,7,9-16,19,25,30-31,33-34,40-43,45-46.34","Numbers":"2,4,18,20,44-45,47,49-50,53.17,33.1-4,6-10,12-13.5,10,16,18-20,24,26-27,49.6,8-10,12-15,19-20,22,28-31.2-3,5-6,8,13,24-26.1-3,5,9-10,13,84,89.2,4,14-20,22.1-2,7,14,17,19-23.2,5-6,11,30-31,33-36.1-2,4,11-15,17,20-23,28-29,31-33,35.2,4,6-10,12-16.2-4,16-20,24,26-28,30-33.2-3,5,7-9,11-14,17-18,20-21,23-24,27-28,33-34,36-37,41,44-45.3,20,22,30,39-41.1,3,5,7,9,11,14-16,21-22,24,26,30,32-33.2-3,6,13,15,24-25.1-11,19,27.2.3,8,13,17-20,26.1,3,8-9,13-16,18-19,25-27,30-32.2-4,6-9,12,20,22-23,28,30,32-36,38,40-41.1,3,7,9-10,12-13,20-24,27.1,5-6,8-12,14,17-21,23.1,4,8,11-14.4,54-56.3,17-20.6,8,11,26.35.2,6,15-16.5-6,15,17,21-23,27,32,50-51,54.3,6-7,17,23,25,28,33.1-2,40,53,56.2.3,8,25.2,4,10,12","Deuteronomy":"1-5,8,12,19,21-27,31,33-34,37,45.7,10,12-13,20,22-23,30.10-11,24-26.1-4,6-9,15-16,19-20,22,24-25,28-30,32,34-41,44-45,47.3-5,12,14,16,24,29-30.1-7,10,12,20-21,24-25.6-9,11-13,15-17,24-26.1-2,5,7,9-10,15-16,19-20.4-8,15,22.1,6,8,11-12,14-17,21.2,4,7-13,17-19,22-23,25-26,29-30.1,5,7,20,22-25,30-31.1,3-6,8-9,11-12,16,18.1-3,21-23.2,4,11,15,18-19.1-5,8-9,11-15,17-18,20-21.2-3,5-6,8,12,14,19.5,8,10,13-15,21-22.2,13,18.1,5,9,15,19-20.4-5,7-10,13,15-16,18,20,23.3,7-8,13,24,26-27.5,15-16,20-22.4,10,16-18,22.2-3,5-6,9,11,14,19.2-6,9-10,13,15-19.1,7,9-10,15,25-26.2,10-11,14-15,68.3-4,8-11,14-15,17-19,22-23,25,28.1-3,6-9,11-16,18-20.1-3,6-7,9,12-13,17-18,21,23-24,26,28-30.2-22,25-43,46,49-50.1-13,16-17,19-29.4,6,8-12"},"Or HaChaim":{"Genesis":"1,6-12,14-17,20-22,24-31.1-5,8,15-16,18,25.1-2,4,6-9,11-17,19-20,22.1-2,4-6,8,15.1,3,5.3,5,7,9-11,13-14,17-18,20.1-2,5,9,23.1-3,5-7,9,16,21.3,7,11..1,30-32.1-4,6-8,11-13,17-18.8,14-15,17.1,12,16,18-24.3,6,13-16,18.5.5,18-20,23.1-5,9-10,13-15,17-18,20-21,23,26,28-33.1-4,13,16-17,20.2-7,9-13,18.1-3,11,14,24,26.1-3,20.1-9,11,13,19.1,3-4,8-10,12,15,17-19,21-24,29-30,45,47,60.6-7,19-23,26,28-31,33-34.2-3,5-6,8,11-12,15-17,24,26-29.1,5-6,8,13,15,19,23-24,27-30,33,36-37,39-46.5-6,8,10-14,16-17,20-22.1-2,6-7,9-10,12-21,23-26,28-32.1-3,15-17,22,32,40-41.2,5,7-8,12,14,16,20,23,30-32,36-39,42-43.2,4-5,7-9,11-12,15,18-19,21,27,30-33.9,15,17-18.1-2,5,7-8,13,16-17,21,25,27,30-31.1-2,5,7,10,12,15,17,23,28.1,20,27,31.1-3,5-8,10-11,13-14,16-18,20-21,23,28-29,33,35.1-2,14,24,26,28-29.2,9,12,14,17,21-22.6-9,14-16,18,23.1-3,7-9,15-16,25,27,29,32-34,36,38-39,43-44,46,48-50,54,56.2-3,5-16,19-26,37-38.2-3,8-9,23-24,26-27.1,5,7,9-10,15-19,21,28,33-34.1,4-5,8,15-17,23-24,26.3-4,6-8,12,30.1,5-7,13-15,18,23-25,27-31.1,4-10,14-16,18-21.3-9,11-12,14,16,19-20,22-23,25,27-29,31-33.1-2,4-5,14-16,19-20","Exodus":"1,5-6,9,11-12,14-20,22.2,5-6,10-11,13,15,20-23,25.1,4-5,7-16,18,21-22.1-3,5,9-11,13-14,17-19,22,24,27.1-6,8,11,22-23.1-10,12-14,26-28.4,6-8,10,14,16-17,20-23,25,27.4-6,8,13,17,19-20,24.1,3,5-6,13-14,16,19,21,24,29-31,34.1-2,6-8,12,22-27.1,4-5,7-10.2-6,8,13-15,17,21,24-25,28,30-32,35-36,39,41-43,48,51.5,8,11,14,16-19,21.2-3,5-6,8,10,13-15,17,19-24,26-31.1-3,5-12,15-16,18,22-24,26.2-11,15-16,19-20,22,25-29,32,35.1-3,5-6,8-9,14.1-9,11-12,15,18,21-23.1-9,12,17-24.1-12,16-17,20.1-4,7-9,11-14,18-23,26-30,33,35-37.3-6,8,10,14,20,22,24-25.2-3,6-7,9-10,12-13,15-16,19-25,27,32-33.1,11.2-3,7-10,15,21,23,27,31,36,38-39.1,15,30,33.1,18,20-21.1-4,9-10,35-36,38,40-42.1,7,9-10,27,33-34,39,43,46.1,12-13,18-19,21,23,32,35,37.2,11-16,18.1-2,4-15,17,19-21,25,27-29,31-32,35.1-3,11-15,17-20,23.6,9,11,15,18,24,28-29,35.1-2,4-5,11-13,20-22,27,29,34.1,3,5,7-8.5,8,17,25.21,24,28.1,24-26,32-33,42-43.2,19,35","Leviticus":"1-3,9-10,13-14,17.1,4,10,14.1,12,17.2-3,7,13,22-23,27,32.1,7,10,21.2,15.5,9,20,25,37.2,4-5,10,28,31.1-3,5-8,15,22-23.1-3,6,16,19-20.1-4,6-7,10,14,21,23-24,29,31,40,43-46.2-3,5,7.2-3,6,8,10,19,29-30,37,44,46-47,50.2,4,7-9,11,21,32,34-37.2-3,18,28.1-4,7,10,26,29,34.3,5,8,10-11,13-15.2,4-5,24-26,28,30.2-4,8-9,11,13,15-19,23,26-30,32-34.2-5,7,9,22,24,26.1-2,8,17,21.3-4,12-14,16.2,5,15,22,27-28,34,37.2,10-11,22-23.1-3,6,14-15,17,19-22,25-29,35,37,39,55.2-11,14-22,24,29-33,36,40-45","Numbers":"1-3,18,20,47,49.3,33.1,3,15,39,41,45,47,51.2-3,19,21,23,30,34,36,49.2-3,6-7,9,12,15,28.2,9,23-26.1,5,10,12-13,18-19,24,30,36,42,48,54,60,66,72,78,84,87,89.2-4,6,19-20.1,6-7,13-14,17-18,20-22.2,6,11,29-32,35.10-12,14-19,21,23-29.1-6,8-11,13-15.1-2,16-20,24,26-28,30-33.1-2,6-11,13-18,20,22-29,31-32,35-38,42-44.2,4,22,30,32,37-39.1,3-5,10-12,14-17,19,21-22,24-28,30-31,33.2-3,5-6,10-13,15,17-18,20,23,26,28.1,3,8,20,24,31.2-3,5,14.1,3-4,8-9,11-14,17,23-24,26.1-2,5-8,12,14,17.2,4-6,8-9,11-16,19-20,22-23,32-36,38-41.1-2,5,7-8,10-13,18-22,24-27.1-3,5-11,14-15,17-23,25.1-2,4,8,10-15,17.1,3-5,9,11,13,16,19,23,26,52-56.1-7,13,15-16,18,21-23.2-3,9,11,17,26.13.1-3,5,13,16.1-3,6,8,16-18,32,49,51,54.1-3,5-7,16-17,19-25,29-31.1-3,5,52-53,55-56.14-15,19.2-3,6.5-6,9-10","Deuteronomy":"1,8-14,16,23-26,32,36-37,43,45.5,8,11,15,20,30-31.3,13,21-29.1,3-4,10,12,21,29,36,39-40,46.1-3,5,12,15,19,24-26,28,30.4-6,25.7,9-10,12,14,16,24.1,3,5,9,18-19.1-6,10,17,21,23.1,5,12,15,17.2,6,8,11-13,17,21-22,26-28,32.1-4,14,20-21,28-29.2,4-9,11,13,18.1,13,21.5,7-8,12,17-18.7,9,18-21.1-2,6,8-10,14,20.1,13-14,16,20.8,11,19.1,4,8,10.10-11,15-16,18,22.1,13,22.4,6,10,21-25.8,15,17.2,5,9,11,16-18.1-3,5,15-18.1,3,14-16,26.1,9,12,15,21,47,59.1,9,11-13,15,17,20-21,28.1-3,6,11,19-20.1-3,7-8,12-14,16-19,27.1-8,10-13,17-18,20,26-28,30-32,34-40,43-44,48,50-52.1-9,11-13,16-18,20-22,24,26,28-29.1,4-8,10-11"},"Rashbam":{"Genesis":"1-6,8-11,14-16,18,20-22,24,26-31.3,23.8,11,21.3,7,20.29,31.3,9..15..9,15.4.3..18.1,16...1,5-10,12-17,20-26.2,4-5,8-9,11-13,15,17,20,24,28,30-31,37.4,7,12-13,16.6-9,12,14,16-17,20-23,33.1-2,6,12-14.1-2,4,6,9,11-12,15-16,18.1-2,4-5,7,9-11,14,16,20-23,25,32-33,35-36,40,42,48-50,53,56-58,60,62-66.1,6,8,12,17-25,27-28,30-34.1,3,5,8,12,14-15,18,22-23,25-26,28-29,33-35.1-3,7,9,12-13,15,19,22,24,27-30,33,36-37,40,45-46.4,6,9-16,18-19,21-22.1-2,10,13-14,16-17,21,25,27,30-32,34.1,8,11,13-14,18,20-21,23-25,30-33,35-42.1,5,7-9,13,15,19,23,29,31-34,38-39,42-43,49,51.2,5,7-13,16-19,21,23,25-27,29,32-33.7-8,11,14,18-20.1,7,9-10,16,19,25,30.2,7-9,15-18,20-23,29.2,6,9,12,15,20,22,24,31,39-40.1-3,8,10-11,13-15,17-24,28,30,32,35-36.2,5,9-10,14-15,17-18,21,23-26,30.1,6,9-10,14.4-5,8,10-11,13-14,16,19,23.1-2,4-6,8,10,12-13,15-16,21,23,25,29-30,32,34-35,38-47,50-51,54,56-57.1,7-9,11-12,21,23-24,28,35.12,14,19,23,25,32-34.3-5,10,15,18-19,21-22,30,32.1-2,5,8,11-13,19,23-24,26-28.1,4,8,15,26,29,32,34.4,6,9,13,21,29,31.1-3,5-9,11,13-22.1,3-28,30,33.2,5,9,11,16,20,23-24,26","Exodus":"1,6-8,10-17,19,21-22.1-3,5-7,9-11,14-16,22-24.1-2,4-5,7-8,10-15,18-19,22.9-10,13-14,16,18-19,24-27.2-4,6-9,11,13,16,22.1-3,9,14,16,18,24-27,30.1-2,5,13-15,17-18,20-21,23,25-27.5-6,10-13,15,17-19,22,25,28.5,8-9,14-17,19,27,30,32-34.1-3,5,7,10-11,19,21-23.1-2,4-10.1-4,7-9,11-12,14,16-17,20-22,26-27,29,32,34,36,38-42,46,48,51.2,4,8-10,12-13,15,17-18,21-22.3,5,7-8,11,16,19-21,24-27,29-31.1-14,16-20,22,25-26.1,3-7,12,14-15,17-18,22-24,26,30-31,33-35.7,11-16.1-2,6,8-15,18-19,21-23,26.2,4-6,8-13,18-19,21-23,25.3,5-8,11,13,15-17,20-23.1-3,6-8,10-11,13,15,18-26,28-29,32-35,37.1-10,12-15,17,19-21,23-28,30.1-3,5,7-8,10-11,13,16-21,23-27,31.1,4-5,7,10-12.1-2,4,6-12,16-20,25,27,29-31,33,35,37-38,40.1,3-4,6,9,13-15,17,22,26,31-33,36.1-5,8-10,12,14,18-20.4,6-8,11-17,22-23,28,30-33,35-38,40-41.2-3,9,27,29-30,35,37,43,46.1,6,10-13,16,23,25,29,32-35,37.6,10,13.1,4,11-12,16,18-20,24-25,27,29,32,34.3-4,7,12-19,23.5,8-10,19,21,23,26-29,32-35.1,3,8,19,21,25,27-28,34.6-8..21,25.29,32.29,35","Leviticus":"1-3,5,8-9,15-16.1-2,11-12,14.1,4,9,17.2-3,12,17,22-23,25,35.2-3,8-9,13,15-18,21,24.2-3,9,11,13-14,20,23.10,12,16,18-19,25-26,35..1,4,13,23-24.1-3,6-7,10,16-19.1,3,8,20-21,24,26-28,32,34,36-37,39-40.2,4,7.2-4,8-10,18,30-31,51-52,55.7,11,37,41,56.2-4,11,19,23-25.1-2,6,10,21,32,34.4-5,13,15-16.5,9,18.2-3,5,7,10-14,16-20,23-26,29,35-36.9-10,17,20.1,4-5,7,9,18,20.2-3,8,10,14,16,23.2,11,16,22,24,27,36,39-40,42-43.2,11,15-16,18,21.1-3,10-12,16,21,24,27,33-34,39,47.1,10,13,18-21,25-26,28,30,32,35-36,39,42-43,45-46.2-3,9,11,20-21,24,26-27,29-30","Numbers":"1-2,19,47.2,17.1,9-10,15,27,49.5,10,15,20,22.2,6-10,12-13,17,21,28,31.3,13,21,23,26.2-3,13,84,88.2,7,13,21,24-26.2.2-3,29,31,33,35.1,7-8,12,20-21,26,28,35.1-2,4,6-7,12.2,16,18-20,22,30,33.9,14,16-17,20-22,33,36,40-41,43-44.20,22-23,30,34,38-39.1-2,4,11-15,22,25,28-30,34.5-6,10-11,13,16,20,23,25,27.1,7-9,12,19,27,32.2,5,13,16,22.1,8,10,13,17.1-2,5,8,11,14,18,27-28,30.1,3-7,14-15,22,25,33.3,7-10,19-21,23.1,3-4,6-8,14,17-24.3-4,6,8.....2-3,11,16.5,12-13,23,49.17.1,49,55-56.2-7.5,11,14,25,31,33.6","Deuteronomy":"1-2,27,41,46.3-5,7,12,14,19-20,23-24,29.4,11,13,24,29.7,11,14,16,19,26,28,37-38,41.5,7,12,19,28.4-5,7.1,5,7,9-12,14,23.2,7,9,20.3-5,17,19,25.6,8.2,7,10,13,21,24-27,30.2,4,8,15,19-20,23,29-30.3-4,7,10.1,23,27-28.2,4-5,8-9,11-12,15,17-19.2,7,9-10,13,18,21-22.3,8,15,18.6,8,11-13,15,22.5-6,8,14.8,16,19-20.5,9,13-14,17-18,23.5-6,8-9,12,15,21,27.1-2,13-15,18,20.6,8-9,12,15-16.6,9,13,15,18.5,10-14,17-18.8,12,15-16,20-21,26.5,8,10,20,22-24,26,37,40,46,56-57,59,65,67,69.3,9,18-19,24,28..19.1-8,10-15,17-19,23-24,26-29,31-44.1-3,18,24"},"Kli Yakar":{"Genesis":"1-3,5-6,8,11,14,20,26,31.3-4,7,9,18,21.1,6,14,16,19-20,23.3,7-9,15-17,19.1,3.5-6,9,11-13,15-18,21-22.1-2,17.11,16,21.2,14,20,23-24..1,31.1-3,5-7,9,17.7,14,17.14,19.1,8-9..4,9,15,19,22,26.1,4,6,9,12,20,27-28.9,14,17..1,10.2,4-5,7,11-14,16-17.1-2,16.1-3,10,12,14,22,39,60,63.1,5,8,11,18-19,22-23,25-28,30-32,34.2,8,10,19.1,3,22,28-29,31,33,36,39-41.10-14,16,20-21.1-2,5,14,30,33-34.2,6,25.1,8,24,41-42.4-8,11,13-14,21,25,27,29,31,33.9-10,18-19.25.2,7,10,13..1-4,7-8,14-15,23-24,26,33,35.18,29.2,5-6,10,12.1,11,23.1-3,5,8,27,50,55.7,9-10,12-14,16,22.8,34.10,18,21.3-4,24,27-28.4,26,30,32-33.8,21,23,27-29,31.4,9,14-16.1,3,5,7-8,13-14,16,19-22,26-27.10,17","Exodus":"1-2,5,7-9,12,15,17,22.1-2,6-7,13-14,23.1-3,5-7,11,14,22.2-4,8-9,13..1-3,6,9,14,26,28.9,17.11,27.14,30.1,5-6,8,10,17,21,24.1-2,4-5.2,7,11,26,41-42,51.14,16-17,19.2,5,12,16,20-22.1-2,4,9,11-12,17-18,20,22-23,26.4,6,15,18.8,12.1-2,12-13,15,21,23.2,4,9,16-17.1-9,12-13,15,17,19,22.1-2,4-5,7,12,21.22,24,26.5,19,25.3,11.1,3,9-11,13,17,22-26,29,31.1,15,31.1,4,20.1,3-4,6,9,15,17,30-31,36,39..1,10-13,23,34.2,13,18.1-2,4-5,7,11,16,25,31.4,12,14,17-18.7,33.1-5,22,27,30...8,21-22.43.2,34","Leviticus":"1-4,7.1,11,13..2,20.17,21,23.2-4,9,18,21.11..1-3,7.1,3,9,19.1,4,13,44-45.2,8.2-3,7,45,47.2,4,9,34..1-4,8,22,30.7,13.3-4,6,24-25.2-4,11,14-15,17-18,23,32..1-2,5,17.27.2,16,22,24,27,39-40,42.10.1-3,8,14,20,25,36,48.3,9,12,18-19,36,40,42-43.2","Numbers":"1-4,49.2-3.1,13,39.22.2,12,15,17.2,11,23-24,26.12.2,6.7.10,29,33,35.1-2,4,10,15,22,29..2-3,16,18,20,22,24,27,30,32.13,34,37-38.24,38.1-2,4-5,9,12,21,23,29,34.5,23..2-3,21.2-4,6,8,14,17.5,17,34.2,4-6,9,20,23,28,41.8-10,14-15,28.3-4,6.11,14,17-18.2,64.7,12,18.4..2-3.2,6,15,17.1-2.1-2,4,49,54..6,25,33.4","Deuteronomy":"1,6,9,13,16,18,22,37.3,16,19,25.23-25.2,5,9,20,25-26,41.24.4.7,12.1,4,9..6,12,14.6,13,21,26-27,30.4,20,25..1,22.4,10.17-19,21.11,15,18.3,8..1,3.1,10-11,18.1-2,7-8.5-6,14,19,22.13,20.2,13.1,3,7,15-16.12.2,4,8,15,54,58.8-9,11,13,18,21.1,11,15,19.1,6-7,11-14,16-17.1-2,4-6,8,10,12-13,20,26,39,44,48.1-3,5-9,12-13,18,20,22-24.12"}};
  // /CITE-COMMENTARY
  /* A Torah commentator comments only on the verses he chose (Sefaria's api/shape: COMMENTED). "Ramban on Leviticus
   * 17:3" is a place that does not exist, while his comments on chapter 17 do. A cited range opens the first verse
   * in it that he comments on; a verse he skips opens his comments on the whole chapter, and the sheet says so. */
  function commentedVerses(name, book, ch) {
    var b = COMMENTED[name] && COMMENTED[name][book]; if (!b) return null;
    var c = b.split('.')[ch - 1]; if (c == null) return null;
    var set = {}; c.split(',').forEach(function (r) { if (!r) return; var p = r.split('-'); for (var i = +p[0]; i <= +(p[1] || p[0]); i++) set[i] = 1; });
    return set;
  }
  function commentOn(name, ref, base) {   // "Rashi on Beitzah 16a" (a folio needs no verse range)
    var plain = ref.replace(/-\d+$/, ''), m = /^(Genesis|Exodus|Leviticus|Numbers|Deuteronomy) (\d+):(\d+)(?:-(\d+))?$/.exec(ref), shown = null;
    if (m && !/,$/.test(name)) {
      var set = commentedVerses(name, m[1], +m[2]);
      if (set && !set[+m[3]]) {
        for (var v = +m[3] + 1; v <= +(m[4] || m[3]); v++) if (set[v]) { plain = m[1] + ' ' + m[2] + ':' + v; break; }
        if (plain === ref.replace(/-\d+$/, '')) {
          if (!Object.keys(set).length) return {resolved: false, ref: '', work: name, base: base, why: name + ' has no comment on ' + m[1] + ' ' + m[2] + ' on Sefaria, so this is not linked.', sec: '', secBy: ''};
          plain = m[1] + ' ' + m[2]; shown = m[1] + ' ' + m[2] + ':' + m[3];
        }
      }
    }
    var r = /,$/.test(name) ? name + ' ' + plain : name + ' on ' + plain;   // "Abarbanel on Torah, Exodus 4:10"
    var out = {resolved: true, ref: r, work: name.replace(/ on Torah,$/, ''), base: base, why: '', sec: '', secBy: ''};
    if (shown) { out.noVerse = shown; out.noVerseBy = name; }
    return out;
  }
  function commentaries(hits, text, he) {
    hits.sort(function (a, b) { return a.start - b.start; });
    var out = [], i;
    // 1 · a commentator just before a verse
    hits.forEach(function (h) {
      if (h.resolved && !h.internal && VERSE.test(h.ref || '')) {
        var before = text.slice(Math.max(0, h.start - 40), h.start);
        for (i = 0; i < COMMS.length; i++) {
          var c = COMMS[i];
          var re = he ? new RegExp('(?:^|[\\s(;,])ו?(' + c[2] + ')[\\s,:]*(?:על\\s+)?$') : new RegExp('\\b(' + c[1] + ')(?:\\s*(?:,|on|to|\\(|sobre|a|al|à|em|en|sur|no|na|ad)\\s*(?:(?:o|a|el|la|le|l[’\'])\\s*)?|\\s+)$');
          var m = re.exec(before);
          if (m && c[3] !== 'tal' && fits(c[3], h.ref)) {
            var s = h.start - before.length + m.index + m[0].indexOf(m[1]);
            var r = commentOn(c[0], h.ref, h.ref); r.start = s; r.end = h.end; r.text = text.slice(s, h.end);
            h = r; break;
          }
        }
      }
      out.push(h);
    });
    // 2 · "Rashi ad loc." / "Tosafot ibid." / רש"י שם
    COMMS.forEach(function (c) {
      var re = he ? new RegExp('(?:^|[\\s(;,])ו?(' + c[2] + ')\\s+שם(?![א-ת])', 'g')
                  : new RegExp('\\b(' + c[1] + ')(?:,?\\s+(?:ad loc\\.?|ibid\\.?|there\\b))', 'g'), m;
      while ((m = re.exec(text))) {
        var s = m.index + m[0].indexOf(m[1]), e = m.index + m[0].length;
        if (out.some(function (h) { return s < h.end && e > h.start; })) continue;
        var prev = out.filter(function (h) { return h.end <= s; }).sort(function (a, b) { return a.end - b.end; }), ante = null;
        var last = prev[prev.length - 1];
        // the citation just before it, in the same parenthesis ("Shabbat 6a; Rashi ad loc.")
        if (last && last.resolved && /^[\s;,]*(?:and\s+|ו)?$/.test(text.slice(last.end, s)) && fits(c[3], baseOf(last))) ante = baseOf(last);
        // else the one Talmud folio earlier in the paragraph
        if (!ante && (c[3] === 'tal' || c[3] === 'all')) {
          var f = {};
          prev.forEach(function (h) { var r = baseOf(h); if (h.resolved && FOLIO.test(r) && !VERSE.test(r)) f[r] = 1; });
          var ks = Object.keys(f); if (ks.length === 1) ante = ks[0];
        }
        if (!ante) continue;
        var r = commentOn(c[0], ante, ante); r.start = s; r.end = e; r.text = text.slice(s, e);
        out.push(r);
      }
    });
    return out.sort(function (a, b) { return a.start - b.start; });
  }

  /* A place number that belongs to another work named just before it: "Knesset Yechezkel 37" is responsa, not Ezekiel 37;
   * "Ein Ayá, Berachot 9:1" is Rav Kook's commentary, not the Mishnah; "Mekhilta… Vayikra 2" without a verse is not a chapter
   * of the Torah. The words stay; they are just not linked to the wrong text. */
  var OTHER_BEFORE = [
    [/\bKn?ess?et\s+$/i, /^Ezekiel /, 'Knesset Yechezkel is a book of responsa, not the book of Ezekiel, so this is not linked.'],
    [/\b(?:Ein|Eyn|E[ií]n)\s+A[yi][aá]h?,?\s*$/i, /^(?:Mishnah |Jerusalem Talmud )?[A-Z][a-z]+ \d/, 'Ein Aya is Rav Kook’s commentary. Sefaria has it, but not numbered by tractate like this, so it is not linked.'],
    [/(?:Tan(?:c?h|ḥ|j)uma|Mekh?ilta|Mejilta|Mechilta|Midrash(?: Rab+a)?|Yalkut(?: Shim[’']?oni)?|Pesikta(?: Rabbati| de-?Rav Kahana)?)[,\s]*\(?\s*$/i, /^(?:Genesis|Exodus|Leviticus|Numbers|Deuteronomy) \d+$/, 'This is a section of the midrash, not a chapter of the Torah, so it is not linked.']
  ];
  function otherWorks(hits, text) {
    return hits.map(function (h) {
      if (!h.resolved || h.internal) return h;
      var before = text.slice(Math.max(0, h.start - 30), h.start);
      for (var i = 0; i < OTHER_BEFORE.length; i++) {
        var o = OTHER_BEFORE[i];
        if (o[0].test(before) && o[1].test(h.ref || '')) return Object.assign({}, h, {resolved: false, ref: '', why: o[2]});
      }
      return h;
    });
  }

  /* "MT" alone is always the Rambam's Mishneh Torah (Curió). Its book is not named, but in two volumes the English
   * edition uses "MT 30:10" for the Rambam's laws of that volume's subject: Laws of Shabbat cites Hilkhot Shabbat (every
   * number fits its 30 chapters; MT 30:10, more than half of Shabbat for Torah and prayer, is Shabbat 30:10) and Laws of
   * the Festivals cites Hilkhot Yom Tov (MT 6:16, all festivals are mikra'ei kodesh). The halakhot per chapter are
   * Sefaria's (api/shape, 17 Dec 2026); a number past them stays unlinked. Elsewhere a bare MT stays unlinked. */
  var MT_VOL = {
    '01': ['Sabbath', 'Hilkhot Shabbat', [19, 25, 22, 6, 21, 25, 9, 16, 20, 25, 17, 19, 22, 24, 22, 24, 36, 28, 26, 14, 36, 33, 28, 13, 26, 23, 17, 19, 29, 15]],
    '12': ['Rest on a Holiday', 'Hilkhot Yom Tov', [24, 18, 17, 26, 20, 24, 25, 22]]
  };
  function mtBook(hits, opts) {
    var v = opts && opts.id && MT_VOL[String(opts.id).slice(0, 2)];
    if (!v) return hits;
    hits.forEach(function (h) {
      var m = !h.ref && !h.internal && h.work === 'Mishneh Torah' && /^MT\b/.test(h.text || '') && /^(\d{1,2}):(\d{1,2})(?:-(\d{1,2}))?$/.exec(h.loc || '');
      if (!m) return;
      var ch = +m[1], n = v[2][ch - 1];
      if (!n || +m[2] < 1 || +m[2] > n || (m[3] && +m[3] > n)) {
        h.why = 'In this book "MT" is the Rambam\'s ' + v[1] + '. ' + v[1] + ' has no ' + h.loc + ' in the complete text on Sefaria. The number may be a misprint, or it may follow another edition\'s numbering, so it is not linked.';
        return;
      }
      h.ref = 'Mishneh Torah, ' + v[0] + ' ' + h.loc; h.resolved = true; h.why = ''; h.mtVol = true;
    });
    return hits;
  }
  /* "Rav Pe’alim 2, Yoreh De’ah 36", "Rav Pe’alim II, Oraḥ Ḥayim 6", "Rav Pealim II YD 36" and "Rav Pe’alim (4, Yoreh De’ah 32)": the volume comes first and the section
   * names its siman, a form the grammar reads as a bare volume ("gives no volume") or misses. Sefaria has volumes
   * I–IV, each with Orach Chayim, Yoreh Deah and Even HaEzer, and Choshen Mishpat in IV (both refs fetched 17 Dec 2026). */
  var RP_SEC = [[/^(?:Ora[cḥ]h? [CḤ]h?a[iy]{1,2}m|OC|OḤ)$/, 'OC', 'Orach Chayim'], [/^(?:Yoreh De[’']?ah|YD)$/, 'YD', 'Yoreh Deah'],
    [/^(?:Even Ha-?Ezer|EH)$/, 'EH', 'Even HaEzer'], [/^(?:[CḤ]h?oshen Mishpat|HM|ḤM|CM)$/, 'HM', 'Choshen Mishpat']];
  var RP_RX = /Rav Pe[’'ʿ]?alim,?\s*\(?\s*(?:vol\.\s*)?([1-4]|IV|I{1,3})(?:\s*,\s*|\s+)(Ora[cḥ]h? [CḤ]h?a[iy]{1,2}m|Yoreh De[’']?ah|Even Ha-?Ezer|[CḤ]h?oshen Mishpat|OC|OḤ|YD|EH|HM|ḤM|CM)\s+(\d{1,3})\b/g;
  var ROM = ['', 'I', 'II', 'III', 'IV'], ARAB = {I: 1, II: 2, III: 3, IV: 4};
  function rpVolume(hits, text) {
    var m, out = hits; RP_RX.lastIndex = 0;
    while ((m = RP_RX.exec(text))) {
      var sec = RP_SEC.filter(function (x) { return x[0].test(m[2]); })[0];
      var v = ARAB[m[1]] || +m[1];
      if (!sec || (sec[1] === 'HM' && v !== 4)) continue;
      var a = m.index, b = m.index + m[0].length;
      out = out.filter(function (h) { return h.end <= a || h.start >= b; });
      out.push({start: a, end: b, text: m[0], ref: 'Responsa Rav Pealim, Volume ' + ROM[v] + ', ' + sec[2] + ' ' + m[3],
        resolved: true, why: '', work: 'Rav Peʿalim', sec: sec[1], secBy: 'cite', loc: v + ':' + m[3]});
    }
    return out === hits ? hits : out.sort(function (x, y) { return x.start - y.start; });
  }
  /* The Rosh, the Rashba and the Bi’ur HaGra by their own numbering (18 Dec 2026). The grammar names them but cannot
   * point into them. A form that says which book it means links when Sefaria has text at that place (RISHONIM, from
   * tools/make_cite_rishonim.mjs): the Rosh after a tractate by chapter and siman ("Rosh (Beitza 2:17)", רא"ש ב"מ ז, ו),
   * his Hilkhot Ketanot (רא"ש ס"ת א), his responsa by klal and siman ("Responsa Rosh 2:4", שו"ת הרא"ש טז, א), and the
   * Rashba's responsa by part and siman ("Rashba 1:413", רשב"א ח"א תיד). A number that could be more than one place
   * (the Gra's: se'if or se'if katan; a bare "Rosh 14:9": a tractate or his responsa) was read against the passage
   * (tools/gra_readings.js prints the Gra's two readings); the clear readings are in RISHON_MAP, by chapter, and the rest stay plain
   * (docs/citation-audit-rishonim.md). Commentaries on the Rosh (Korban Netanel, Pilpula Ḥarifta) and other books with
   * Rosh in their name (Besamim Rosh, Keter Rosh, Tosafot HaRosh) are not the Rosh. */
  var ROMAN1 = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  var TR_SHORT = {mk: 'Moed Katan', bk: 'Bava Kamma', bm: 'Bava Metzia', bb: 'Bava Batra', az: 'Avodah Zarah', rh: 'Rosh Hashanah'};
  var KETANOT_HE = {'סת': 'Sefer Torah', 'ספרתורה': 'Sefer Torah', 'תפילין': 'Tefillin', 'ציצית': 'Tzitzit', 'מזוזה': 'Mezuza', 'מקואות': 'Mikvaot'};
  var HG = '([א-ת]{1,3}["״׳\']?[א-ת]?)';
  function gem(s) {   // a Hebrew number, not a word: letters from the largest down, at most one of each rank (טו, טז)
    var k = String(s || '').replace(/["״׳']/g, '');
    if (!/^(?:ת{0,2}[קרש]?|ת{0,2})(?:[י-צ]?)(?:[א-ט]?)$/.test(k) && !/^(?:ת{0,2}[קרש]?)(?:טו|טז)$/.test(k)) return 0;
    return num(k);
  }
  function bitAt(row, i) { return !!row && i > 0 && row.charAt(i - 1) === '1'; }
  function cell(rows, a, b) { var r = rows && rows.split('.')[a - 1]; return bitAt(r, b); }
  var RESP_EN = /(?:Responsas?|Teshuvot|Respuestas|Respostas|R[ée]ponses|Responsos)\s+(?:(?:of\s+the|del|do|du|de|dos|des)\s+)?(?:Ha-?\s*)?$/i;
  var RESP_HE = /(?:שו["״]ת|תשובו?ת)\s*$/;
  var NOT_ROSH_EN = /\b(Besamim|K[ée]ter|Tosafot|Tosfot)\s+(?:Ha-?\s*)?$/i;
  var NOT_ROSH_HE = /(?:תוס['׳]?[-\s]\s*|תוספות\s+)$/;
  var TOS_ROSH_WHY = 'Sefaria has Tosafot HaRosh only on Berakhot, Kiddushin, Niddah and Horayot, so this is not linked.';
  // a Hebrew name followed by no place ("רשב"א, רא"ה", "הגר"א שעלו לארץ") is a bare name, not a citation: not marked
  var HE_PLACE = /^\(?\s*(?:ח["״][א-ז]|ל?[א-ת"״]{2,8}\s+[א-ת]{1,3}["״׳']?[א-ת]?\s*[,)]|[א-ת]{1,3}["״׳']?[א-ת]?(?:\s*[,;)]|\s*$))/;
  var ON_ROSH = /\b(?:on|sobre|sur|ao|al|em|à)\s+(?:the\s+|el\s+|le\s+|o\s+)?Rosh\s*[,(]?\s*$/i;
  var ON_ROSH_WHY = 'This cites a commentary on the Rosh, not the Rosh himself, so it is not linked.';
  function rishonLink(h, text, s, e, ref, work) {
    h.start = s; h.end = e; h.text = text.slice(s, e); h.ref = ref; h.resolved = true; h.why = ''; h.work = work;
    delete h.sec; delete h.secBy; return h;
  }
  // "Rashba (1:192)": the grammar's span stops before the closing bracket; take it in, so the mark reads as one
  function span(h, text, s, e) {
    if (/\([^()]*$/.test(text.slice(s, e)) && text.charAt(e) === ')') e++;
    h.start = s; h.end = e; h.text = text.slice(s, e); return e;
  }
  function roshTract(h, text, s, e, t, c, n) {
    e = span(h, text, s, e);
    var rows = RISHONIM.rosh[t];
    if (!rows) { h.why = 'Sefaria does not have the Rosh on ' + t + ', so this is not linked.'; return h; }
    if (!cell(rows, c, n)) { h.why = 'Sefaria’s Rosh on ' + t + ' has no siman at ' + c + ':' + n + '. The number may follow another edition, so it is not linked.'; return h; }
    return rishonLink(h, text, s, e, 'Rosh on ' + t + ' ' + c + ':' + n, 'Rosh');
  }
  function roshResp(h, text, s, e, k, n) {
    e = span(h, text, s, e);
    if (!cell(RISHONIM.tr, k, n)) { h.why = 'Sefaria’s responsa of the Rosh have no siman at ' + k + ':' + n + '. The number may follow another edition, so it is not linked.'; return h; }
    return rishonLink(h, text, s, e, 'Teshuvot HaRosh ' + k + ':' + n, 'Teshuvot HaRosh');
  }
  function rashbaResp(h, text, s, e, p, n) {
    e = span(h, text, s, e);
    var row = RISHONIM.rb[p];
    if (!row) { h.why = 'Sefaria has parts I and IV–VII of the Rashba’s responsa, not part ' + ROMAN1[p] + ', so this is not linked.'; return h; }
    if (!bitAt(row, n)) {
      h.why = p === 1 ? 'Of part I of the Rashba’s responsa, Sefaria has only a few, not this one, so it is not linked.'
        : 'Sefaria’s part ' + ROMAN1[p] + ' of the Rashba’s responsa has no responsum ' + n + '. The number may follow another edition, so it is not linked.';
      return h;
    }
    return rishonLink(h, text, s, e, 'Teshuvot haRashba part ' + ROMAN1[p] + ' ' + n, 'Teshuvot haRashba');
  }
  function rashbaFolio(h, text, s, e, t, daf, b) {
    var row = RISHONIM.rbt[t];
    if (!row) return h;
    if (!bitAt(row, (daf - 1) * 2 + (b ? 2 : 1))) { h.why = 'Sefaria’s Rashba on ' + t + ' has nothing on ' + daf + (b ? 'b' : 'a') + ', so it is not linked.'; return h; }
    return rishonLink(h, text, s, e, 'Rashba on ' + t + ' ' + daf + (b ? 'b' : 'a'), 'Rashba');
  }
  /* The Gra's place: "Bi’ur Ha-Gra, YD 331:52", "Gra 649:5", גר"א רכה, ג; a bare number ("Gra 14", "Gra ad loc. 24", גר"א יא)
   * is on the siman of the Shulchan Arukh or its commentary cited just before it. Its number may be a se'if katan or a
   * se'if, so only RISHON_MAP (the readings tested against the passage, tools/gra_readings.js) turns it into a link. */
  var GRA_SEC = {YD: 'YD', 'Y.D.': 'YD', EH: 'EH', 'E.H.': 'EH', 'OḤ': 'OC', OC: 'OC', 'O.C.': 'OC', 'ḤM': 'CM', CM: 'CM',
    'יוד': 'YD', 'אהע': 'EH', 'אוח': 'OC', 'חומ': 'CM'};
  var SA_FAMILY = /^(?:Shulchan Arukh|Turei Zahav on Shulchan Arukh|Siftei Kohen on Shulchan Arukh|Beit Shmuel|Chelkat Mechokek|Pitchei Teshuva on Shulchan Arukh|Be'er Heitev on Shulchan Arukh|Magen Avraham|Mishnah Berurah|Beur Halakha|Eliyah Rabbah on Shulchan Arukh)(?:, (Orach Chayim|Yoreh De'ah|Even HaEzer|Choshen Mishpat))? (\d+)/;
  var SEC_KEY = {'Orach Chayim': 'OC', "Yoreh De'ah": 'YD', 'Even HaEzer': 'EH', 'Choshen Mishpat': 'CM'};
  function secWord(w) {
    var k = String(w || '').replace(/["״\s]/g, '');
    if (GRA_SEC[k]) return GRA_SEC[k];
    if (/^Yoreh/i.test(k)) return 'YD'; if (/^Even/i.test(k)) return 'EH'; if (/^Ora/i.test(k)) return 'OC'; if (/^[ḤC]h?oshen/i.test(k)) return 'CM';
    return '';
  }
  function graPlace(hits, i, text, he) {
    var h = hits[i], at = text.slice(h.start), m, sec = '', s = 0, n = 0, len = 0;
    if (he) {
      m = new RegExp('^(?:ו?ב(?:י)?אור\\s+)?(?:[ובלמכ]?ה?)גר["״]א\\s+(?:(או["״]ח|יו["״]ד|אה["״]ע|חו["״]מ)\\s+)?' + HG + '(?:\\s*,\\s*' + HG + ')?(?![א-ת"״׳\'])').exec(at);
      if (!m || !gem(m[2]) || (m[3] && !gem(m[3]))) return null;
      sec = secWord(m[1]); len = m[0].length;
      if (m[3]) { s = gem(m[2]); n = gem(m[3]); } else n = gem(m[2]);
    } else {
      m = /^(?:Bi[’']?ur\s+Ha-?|Be[’']ur\s+Ha-?)?Gra,?\s*\(?\s*(?:(YD|Y\.D\.|Yoreh De[’']?ah|EH|E\.H\.|Even Ha-?Ezer|OḤ|OC|O\.C\.|Ora[cḥ]h?\s+[ḤCḥ]h?ay?im|ḤM|CM|Ḥoshen Mishpat)[,\s]+)?(ad loc\.?\s*|ibid\.?\s*)?(\d{1,3})(?:\s*:\s*(\d{1,3}))?/.exec(at);
      if (!m) return null;
      sec = secWord(m[1]); len = m[0].length;
      if (m[4]) { s = +m[3]; n = +m[4]; } else n = +m[3];
    }
    if (!s) {   // the siman of the Shulchan Arukh or its commentary just before it
      for (var j = i - 1; j >= 0; j--) {
        var a = hits[j], am = a.resolved && SA_FAMILY.exec(a.ref || '');
        if (h.start - a.end > 200) break;
        if (am) { s = +am[2]; if (!sec) sec = am[1] ? SEC_KEY[am[1]] : 'OC'; break; }
      }
      // or the siman of the Levush or the Pri Ḥadash just before it, which follow the Shulchan Arukh's simanim
      // ("Levush 73:2; Gra 8", "לבוש עג, ב, גר"א ח"); the section is then the map's to say
      if (!s) {
        var pre = text.slice(Math.max(0, h.start - 40), h.start), pm;
        if (he ? (pm = /(?:לבוש|פר["״]ח)\s+([א-ת"״]{1,4}),\s*[א-ת"״]{1,3}\s*[;,]\s*$/.exec(pre)) && gem(pm[1])
          : (pm = /\b(?:Levush|Pri [ḤH]adash|Peri [ḤH]adash)\s+(\d{1,3}):\d{1,3}\s*[;,]\s*$/.exec(pre)))
          s = he ? gem(pm[1]) : +pm[1];
      }
      if (!s) return null;
    }
    return {sec: sec, s: s, n: n, end: h.start + len, key: 'gra ' + s + ':' + n};
  }
  var GRA_LOG = null;   // set by graPlaces(), for tools/gra_readings.js
  var GRA_TITLE = {OC: 'Orach Chayim', YD: "Yoreh De'ah", EH: 'Even HaEzer', CM: 'Choshen Mishpat'};
  function rishonim(hits, text, he, opts) {
    if (!RISHONIM) return hits;
    var map = RISHON_MAP[opts && opts.id] || {};
    var out = hits.map(function (h, i) {
      // a folio straight after the Rashba is his novellae on it: "(Rashba, Yevamot 46a)", רשב"א ע"ז כז, א
      var rb = h.resolved && h.work === 'Babylonian Talmud' && /^([A-Z][A-Za-z ]+?) (\d+)([ab])$/.exec(h.ref || ''),
        rbb = rb && (he ? /(?:^|[\s(;,])ו?ה?רשב["״]א\s+ל?$/ : /\bRashb[aá]\s*[,(]?\s*$/).exec(text.slice(Math.max(0, h.start - 12), h.start));
      if (rbb && RISHONIM.rbt[rb[1]] && bitAt(RISHONIM.rbt[rb[1]], (rb[2] - 1) * 2 + (rb[3] === 'b' ? 2 : 1)))
        return rishonLink(h, text, h.start - rbb[0].length + rbb[0].search(/[רR]/), h.end, 'Rashba on ' + rb[1] + ' ' + rb[2] + rb[3], 'Rashba');
      // and after the Ritva, his: "(Ritva, Pesaḥim 25a)", "Ritva on Makkot 9a", ריטב"א פסחים כה, א (C9)
      var rtb = rb && (he ? /(?:^|[\s(;,])ו?ה?ריטב["״]א\s+ל?$/ : /\bRitv[aá]\s*(?:[,(]\s*|on\s+|sur\s+|sobre\s+)?$/).exec(text.slice(Math.max(0, h.start - 14), h.start));
      if (rtb && RISHONIM.rit && RISHONIM.rit[rb[1]] && bitAt(RISHONIM.rit[rb[1]], (rb[2] - 1) * 2 + (rb[3] === 'b' ? 2 : 1)))
        return rishonLink(h, text, h.start - rtb[0].length + rtb[0].search(/[רR]/), h.end, 'Ritva on ' + rb[1] + ' ' + rb[2] + rb[3], 'Ritva');
      // "Tosafot Ha-Rosh (Nidá 20a)": his Tosafot on that folio, on the four tractates Sefaria has
      var trb = rb && !he && /\bTosafot Ha-?[Rr]osh\s*[,(]?\s*$/.exec(text.slice(Math.max(0, h.start - 20), h.start));
      if (trb && RISHONIM.trh && RISHONIM.trh[rb[1]] && bitAt(RISHONIM.trh[rb[1]], (rb[2] - 1) * 2 + (rb[3] === 'b' ? 2 : 1)))
        return rishonLink(h, text, h.start - trb[0].length + trb[0].search(/T/), h.end, 'Tosafot HaRosh on ' + rb[1] + ' ' + rb[2] + rb[3], 'Tosafot HaRosh');
      // "Tosafot (Yevamot 103a, «Vehá»)": the folio in brackets after Tosafot is theirs (C9), where Sefaria has Tosafot on that amud
      var tsb = rb && !he && /\bTos+[ao]f[oe]?t\s*\(\s*$/.exec(text.slice(Math.max(0, h.start - 14), h.start));
      if (tsb && RISHONIM.tos && RISHONIM.tos[rb[1]] && bitAt(RISHONIM.tos[rb[1]], (rb[2] - 1) * 2 + (rb[3] === 'b' ? 2 : 1)))
        return rishonLink(h, text, h.start - tsb[0].length + tsb[0].search(/T/), h.end, 'Tosafot on ' + rb[1] + ' ' + rb[2] + rb[3], 'Tosafot');
      if (h.resolved || h.internal) return h;
      if (he && /^(?:Rosh|Rashba|Biur HaGra)$/.test(h.work)) {
        var nm = /^(?:ו?ב(?:י)?אור\s+)?(?:[ובלמכש]{0,2}ה?)(?:רא["״]ש|רשב["״]א|גר["״]א)\s*/.exec(text.slice(h.start));
        if (nm && !HE_PLACE.test(text.slice(h.start + nm[0].length))) return null;
        if (h.work === 'Rosh' && !nm) return null;   // "מערכת ראש השנה א, ב" is not the Rosh
      }
      if (h.work === 'Biur HaGra') {
        var gp = graPlace(hits, i, text, he);
        if (GRA_LOG) GRA_LOG.push({place: gp, start: h.start, text: h.text});
        var gr = gp && map[gp.key] && /^(OC|YD|EH|CM) (.+)$/.exec(map[gp.key]);
        return gr ? rishonLink(h, text, h.start, gp.end, 'Beur HaGra on Shulchan Arukh, ' + GRA_TITLE[gr[1]] + ' ' + gr[2], 'Biur HaGra') : h;
      }
      var w = h.work, before = text.slice(Math.max(0, h.start - 60), h.start), at = text.slice(h.start), m, p;
      if (he) {
        if (w === 'Rosh' && (m = /^((?:[ובלמ]?ה?)רא["״]ש)\s*(?:\(\s*)?/.exec(at))) {
          var rest = at.slice(m[0].length), s0 = h.start, lt = /^ל([א-ת"״]{2,8})\s/.exec(rest);
          if (lt && tractHe(lt[1])) return null;   // "רא"ש לנדרים לח, א": his comment on that folio; the folio keeps its own link
          if (NOT_ROSH_HE.test(before)) { h.why = TOS_ROSH_WHY; return h; }
          if ((p = /^(ס["״]ת|ספר\s+תורה|תפילין|ציצית|מזוזה|מקואות)\s+([א-ת]{1,3}["״׳']?[א-ת]?)(?![א-ת"״׳'])/.exec(rest)) && gem(p[2])) {
            var kt = RISHONIM.rk[KETANOT_HE[p[1].replace(/[\s"״]/g, '')]], kn = gem(p[2]);
            if (kt && bitAt(kt[1], kn)) return rishonLink(h, text, s0, s0 + m[0].length + p[0].length, kt[0] + ' ' + kn, 'Rosh');
            return h;
          }
          if ((p = new RegExp('^(?:([א-ת"״]{2,8})\\s+)?' + HG + '\\s*,\\s*' + HG + '(?![א-ת"״׳\'])').exec(rest)) && gem(p[2]) && gem(p[3])) {
            var e0 = s0 + m[0].length + p[0].length, a = gem(p[2]), b = gem(p[3]);
            if (p[1]) { var tt = tractHe(p[1]); return tt && a <= 30 ? roshTract(h, text, s0, e0, tt, a, b) : h; }
            if (RESP_HE.test(before)) return roshResp(h, text, s0, e0, a, b);
            return map['rosh ' + a + ':' + b] ? rishonLink(h, text, s0, e0, map['rosh ' + a + ':' + b], 'Rosh') : h;
          }
          if ((p = new RegExp('^' + HG + '(?![א-ת"״׳\'])(?!\\s*,\\s*[א-ת])').exec(rest)) && gem(p[1]) && map['rosh ' + gem(p[1])])
            return rishonLink(h, text, s0, s0 + m[0].length + p[0].length, map['rosh ' + gem(p[1])], 'Rosh');
          return h;
        }
        if (w === 'Rashba' && (m = /^(?:[ובלמכ]?ה?)רשב["״]א\s+/.exec(at))) {
          var ra = at.slice(m[0].length);
          if ((p = new RegExp('^(?:ח["״]([א-ז])\\s+' + HG + '|([א-ז])\\s*,\\s*' + HG + ')(?![א-ת"״׳\'])').exec(ra))) {
            var pt = p[1] ? num(p[1]) : num(p[3]), sn = gem(p[2] || p[4]);
            if (pt >= 1 && pt <= 7 && sn) return rashbaResp(h, text, h.start, h.start + m[0].length + p[0].length, pt, sn);
          }
          // his novellae on a folio: ורשב"א לשבת סח, א · רשב"א ע"ז כז, א
          if ((p = new RegExp('^ל?([א-ת"״]{2,8}(?:\\s+[א-ת]{2,5})?)\\s+' + HG + '\\s*,\\s*([אב])(?![א-ת])').exec(ra)) && tractHe(p[1]) && gem(p[2]))
            return rashbaFolio(h, text, h.start, h.start + m[0].length + p[0].length, tractHe(p[1]), gem(p[2]), p[3] === 'ב');
          if (/^תו?ה["״]ב\s/.test(ra)) h.why = hasWhy('the Rashba’s Torat HaBayit');
          else if ((p = new RegExp('^' + HG + '\\s*,\\s*([אב])(?![א-ת])').exec(ra)) && gem(p[1]) && map['rashba ' + gem(p[1]) + (p[2] === 'ב' ? 'b' : 'a')])
            return rishonLink(h, text, h.start, h.start + m[0].length + p[0].length, map['rashba ' + gem(p[1]) + (p[2] === 'ב' ? 'b' : 'a')], 'Rashba');
        }
        return h;
      }
      // English, Spanish, Portuguese, French
      if (w === 'Rosh' || w === 'Babylonian Talmud') {
        var tr = w === 'Babylonian Talmud';
        if (tr && !/\bRosh\s*[,(]?\s*$/.test(before)) return h;
        if (ON_ROSH.test(before) || (!tr && ON_ROSH.test(before + 'Rosh'))) { h.why = ON_ROSH_WHY; return h; }
        if (!tr && (m = NOT_ROSH_EN.exec(before))) {
          h.why = /^Tos/i.test(m[1]) ? TOS_ROSH_WHY : absentWhy(/^K/i.test(m[1]) ? 'Keter Rosh' : 'Besamim Rosh');
          return h;
        }
        if (tr) {
          if (!(m = /^(.+?)\s+(\d{1,2}):(\d{1,3})$/.exec(h.text))) return h;
          var t = TR_SHORT[m[1].toLowerCase()] || tractEn(m[1]);
          return t ? roshTract(h, text, h.start, h.end, t, +m[2], +m[3]) : h;
        }
        if ((m = /^Rosh,?\s+(\d{1,3})$/.exec(h.text)) && map['rosh ' + m[1]]) return rishonLink(h, text, h.start, h.end, map['rosh ' + m[1]], 'Rosh');
        if (!(m = /(\d{1,3})\s*:\s*(\d{1,3})$/.exec(h.text))) return h;
        if (RESP_EN.test(before)) return roshResp(h, text, h.start, h.end, +m[1], +m[2]);
        // "Tosafot Shabbat 3a, s.v. “Baba”; Rosh ad loc. 1:1": his chapter and siman on the tractate just cited
        if (/^Rosh,?\s+(?:ad loc\.?|ibid\.?|ib[ií]d\.?)\s*\d/.test(h.text)) {
          var pa = hits[i - 1], ta = pa && pa.resolved && /^(?:Tosafot on |Rashi on )?([A-Z][A-Za-z ]+?) \d+[ab]/.exec(pa.ref || ''),
            gap = pa && text.slice(pa.end, h.start);
          if (ta && RISHONIM.rosh[ta[1]] && /^[^()]{0,60}$/.test(gap) && /;/.test(gap)) return roshTract(h, text, h.start, h.end, ta[1], +m[1], +m[2]);
          return h;
        }
        var key = 'rosh ' + m[1] + ':' + m[2];
        return map[key] ? rishonLink(h, text, h.start, h.end, map[key], 'Rosh') : h;
      }
      if (w === 'Rashba' && (m = /^(\d):(\d{1,4})$/.exec(h.loc || '')) && /:\s*\d+$/.test(h.text) && +m[1] >= 1 && +m[1] <= 7)
        return rashbaResp(h, text, h.start, h.end, +m[1], +m[2]);
      // his novellae: "Rashba ibid. 36a" after "Tosafot Berakhot 37a" in the same parenthesis; "Rashba 51b" in a chapter
      // whose tractate the resolver checked (RISHON_MAP)
      if (w === 'Rashba' && (m = /^Rashb[aá],?\s+(ibid\.?|ibíd\.?|ad loc\.?)?\s*(\d{1,3})([ab])?/.exec(text.slice(h.start)))) {
        var e1 = h.start + m[0].length;
        if (m[1] && m[3]) {
          var pv = hits[i - 1], tm = pv && pv.resolved && /^(?:Tosafot on |Rashi on )?([A-Z][A-Za-z ]+?) (\d+)[ab]/.exec(pv.ref || '');
          if (tm && RISHONIM.rbt[tm[1]] && /^[^()]{0,40}$/.test(text.slice(pv.end, h.start)) && /[;,]/.test(text.slice(pv.end, h.start)))
            return rashbaFolio(h, text, h.start, e1, tm[1], +m[2], m[3] === 'b');
        } else if (m[3] && map['rashba ' + m[2] + m[3]]) return rishonLink(h, text, h.start, e1, map['rashba ' + m[2] + m[3]], 'Rashba');
      }
      return h;
    }).filter(Boolean);
    // a link that took in the place after the name ("ורשב"א לשבת סח, א") covers the grammar's own hit on that place
    return out.filter(function (h) { return !out.some(function (o) { return o !== h && o.start <= h.start && o.end >= h.end && (o.end - o.start) > (h.end - h.start); }); });
  }
  // each reading checked against the passage and read by hand, 18 Dec 2026 (docs/citation-audit-rishonim.md).
  // 'gra S:N' is the Gra's number N on siman S; its value is the comment that fits the passage, as its se'if katan
  // (YD 331:52) or as its se'if (OC 266:12), in Sefaria's numbering (tools/gra_readings.js lists both readings).
  var RISHON_MAP = {
    '01-09': {'rosh 14:9': 'Rosh on Shabbat 14:9'},
    '01-15': {'gra 314:11': 'OC 314:1:11'},
    '01-23': {'gra 266:12': 'OC 266:12'},
    '01-27': {'gra 155:24': 'YD 155:24'},
    '03-10': {'gra 8:6': 'OC 8:2:3'},
    '05-13': {'gra 672:1': 'OC 672:1'},
    '06-03': {'gra 267:161': 'YD 267:161'},
    '07-02': {'gra 225:3': 'OC 225:2:2'},
    '10-05': {'gra 183:7': 'OC 183:4:1'},
    '10-08': {'gra 202:4': 'OC 202:4'},
    '11-01': {'gra 240:14': 'YD 240:14', 'gra 240:34': 'YD 240:34', 'gra 240:36': 'YD 240:36'},
    '11-07': {'gra 75:8': 'OC 75:3:1'},
    '13-02': {'gra 629:11': 'OC 629:7:1'},
    '13-04': {'gra 649:5': 'OC 649:5'},
    '13-05': {'rosh 3:26': 'Rosh on Sukkah 3:26'},
    '14-05': {'gra 1:17': 'EH 1:17'},
    '14-06': {'gra 1:10': 'EH 1:10'},
    '15-01': {'gra 582:24': 'OC 582:9:3'},
    '16-05': {'gra 331:28': 'YD 331:28'},
    '17-02': {'gra 294:17': 'YD 294:17', 'gra 294:37': 'YD 294:37'},
    '17-03': {'gra 295:4': 'YD 295:4'},
    '17-07': {'gra 331:52': 'YD 331:52', 'gra 331:144': 'YD 331:221'},
    '17-09': {'gra 331:95': 'YD 331:95', 'gra 331:125': 'YD 331:125', 'gra 325:8': 'YD 325:8'},
    '17-11': {'gra 328:2': 'YD 328:2', 'gra 331:78': 'YD 331:78'},
    '17-12': {'gra 331:6': 'YD 331:6', 'gra 331:197': 'YD 331:197'},
    '17-15': {'gra 5:25': 'EH 5:25'},
    '17-20': {'gra 33:2': 'YD 33:2', 'gra 55:3': 'YD 55:3'},
    '17-22': {'gra 73:8': 'YD 73:8'},
    '17-23': {'gra 101:17': 'YD 101:17'},
    '17-25': {'rosh 8:51': 'Rosh on Chullin 8:51'},
    '17-29': {'rosh 5:5': 'Rosh on Avodah Zarah 5:5', 'gra 124:31': 'YD 124:31'},
    '17-32': {'gra 95:10': 'YD 95:10'},
    '18-04': {'gra 196:4': 'YD 196:4'},
    '18-10': {'gra 201:30': 'YD 201:30'},
    '19-03': {'gra 44:19': 'EH 44:19'},
    '19-05': {'rosh 4:33': 'Rosh on Yevamot 4:33'},
    '20-02': {'gra 179:13': 'YD 179:13'},
    '20-03': {'gra 146:20': 'YD 146:20', 'gra 268:31': 'YD 268:31'},
    '20-04': {'gra 157:14': 'YD 157:14'},
    '20-10': {'gra 146:2': 'YD 146:2'},
    '20-11': {'rosh 1:1': 'Rosh on Avodah Zarah 1:1', 'rashba 51b': 'Rashba on Avodah Zarah 51b'},
    '20-12': {'gra 150:4': 'YD 150:4'},
    '20-14': {'gra 147:3': 'YD 147:3'},
    '20-15': {'gra 141:31': 'YD 141:31'},
    '20-19': {'gra 179:13': 'YD 179:13'},
    '20-26': {'gra 179:24': 'YD 179:24', 'gra 179:26': 'YD 179:26'},
    '20-27': {'rosh 9:5': 'Rosh on Berakhot 9:5'},
    '20-28': {'gra 178:7': 'YD 178:7'},
    '21-01': {'gra 8:9': 'OC 8:3:3'},
    '21-02': {'gra 11:44': 'OC 11:14:2'},
    '21-03': {'gra 25:7': 'OC 25:7', 'gra 27:17': 'OC 27:6:2', 'gra 38:10': 'OC 38:10'},
    '21-06': {'gra 289:14': 'YD 289:14'},
    '21-08': {'gra 270:4': 'YD 270:4'},
    '21-10': {'gra 32:32': 'OC 32:32'},
    '21-11': {'rosh 16:1': 'Rosh on Shabbat 16:1'},
    '21-12': {'rosh 4:7': 'Rosh on Megillah 4:7'},
    '21-14': {'rosh 4:1': 'Rosh on Megillah 4:1', 'rosh 1': 'Rosh on Megillah 4:1', 'gra 152:1': 'OC 152:1', 'gra 282:28': 'YD 282:28'}
  };

  function find(text, opts) {
    var t = String(text || ''), he = isHebrew(t);
    var hits = mtBook(ownSec(findNorm(text, opts), opts), opts);
    if (!he) hits = rpVolume(hits, t);
    if (!he) hits = continued(hits, t); else hits = heContinued(hits, t);
    return ownSec(ibids(otherWorks(commentaries(rishonim(fixHits(hits.map(mishnahBound), t), t, he, opts), t, he), t), t, he, opts), opts);
  }

  /* A list after a link goes on in the same work: "Rema 17:2 and 38:3", "SA 4:17; 46:1", "MB 408:3, 7, 10",
   * "Shabbat 21b, 22a". A bare number after siman:se'if is another se'if of that siman; a full n:m is another siman.
   * Only numbers that stand alone are read (followed by punctuation, the end, or "and"), so "SA 4:17, 2 Kings 3:1"
   * and "and 3 others" stay plain. Each new link then goes through the same checks as the rest (Sefaria's bounds). */
  var CONT_RE = /^(\s*(?:[;,]\s*(?:and|y|e|et)?|and|y|e|et)\s+|\s*[;,]\s*)(\d{1,4})(?::(\d{1,3}))?([ab])?(?:-(\d{1,3}))?(?=\s*(?:$|[;,.)\]]|(?:and|y|e|et)\s+\d))/;
  function continued(hits, text) {
    hits = hits.slice().sort(function (a, b) { return a.start - b.start; });
    var out = [];
    for (var i = 0; i < hits.length; i++) {
      var h = hits[i]; out.push(h);
      if (!h.resolved || h.internal || h.ibid || !h.ref) continue;
      if (h.zvol) {   // "Zohar I 219b, 62a": the next pages are in the same volume
        var zc = h, zg = 0, zm;
        while (zg++ < 8 && (zm = /^(\s*(?:,|;|and|y|e|et)\s*)(\d{1,3})([ab])(?:\s*[-–]\s*(\d{1,3})?([ab]))?(?![\w:])/.exec(text.slice(zc.end)))) {
          var zs = zc.end + zm[1].length, ze = zc.end + zm[0].length, zn = hits[i + 1];
          if (zn && zn.start < ze) break;
          var zr = zLink(h.zvol, +zm[2], zm[3], zm[5] ? +(zm[4] || zm[2]) : 0, zm[5] || '');
          if (!zr || !zr.resolved) break;
          var zh = {start: zs, end: ze, text: text.slice(zs, ze), resolved: true, ref: zr.ref, work: 'Zohar', sec: '', secBy: '', cont: true, zvol: h.zvol};
          out.push(zh); zc = zh;
        }
        continue;
      }
      var cur = h, guard = 0;
      while (guard++ < 12) {
        var mRef = /^(.* )(\d+):(\d+)(?:-\d+)?$/.exec(cur.ref), mFol = /^(.* )(\d+)([ab])(?:-\d+[ab]?)?$/.exec(cur.ref);
        if (!mRef && !mFol) break;
        // "Gn 1, 1 – 2, 3", "Kaf Ha'haïm 17, 4 et 589, 23": with a comma between chapter and verse, a comma after
        // it is not a list, so nothing goes on from there
        var bt = text.slice(cur.start, cur.end);
        if (/\d\s*,\s*\d+\s*$|[–—]/.test(bt)) break;
        var m = CONT_RE.exec(text.slice(cur.end));
        if (!m) break;
        var ref;
        if (mRef && m[3] && !m[4]) ref = mRef[1] + m[2] + ':' + m[3];
        else if (mRef && !m[3] && !m[4]) ref = mRef[1] + mRef[2] + ':' + m[2];
        else if (mFol && m[4] && !m[3]) ref = mFol[1] + m[2] + m[4];
        else break;
        if (m[5]) ref += '-' + m[5];
        var s = cur.end + m[1].length, e = cur.end + m[0].length;
        var next = hits[i + 1];
        if (next && next.start < e) break;
        var c = {start: s, end: e, text: text.slice(s, e), resolved: true, ref: ref, work: h.work || '', sec: h.sec || '',
          secBy: h.secBy || '', base: h.base, cont: true};
        if (!inBounds(ref)) break;
        out.push(c); cur = c;
      }
    }
    return out;
  }

  /* The same list in Hebrew, inside the brackets that hold the first place: "שו"ע (יו"ד שעב, א; שסט, א)" is a second
   * siman of the same section, "רמ"א (יו"ד קטז, ה; או"ח תנה, א)" one in another section of the Shulchan Arukh.
   * Only a pair (siman, se'if) that closes the bracket or runs on to another pair is read (C3, 20 Dec 2026). */
  var HE_CONT_RE = new RegExp('^(\\s*;\\s*(?:(או["״]ח|יו["״]ד|אה["״]ע|חו["״]מ)\\s+)?)([א-ת]{1,4}(?:["״][א-ת])?)\\s*,\\s*([א-ת]{1,3}(?:["״][א-ת])?)(?![א-ת])(?=\\s*[;)])');
  var SEC_RX = /, (Orach Chayim|Orach Chaim|Yoreh De'ah|Even HaEzer|Choshen Mishpat) (\d+):(\d+)$/;
  function heContinued(hits, text) {
    hits = hits.slice().sort(function (a, b) { return a.start - b.start; });
    var out = [];
    for (var i = 0; i < hits.length; i++) {
      var h = hits[i]; out.push(h);
      if (!h.resolved || h.internal || h.ibid || !h.ref || !/\(/.test(h.text) || !SEC_RX.test(h.ref)) continue;
      var cur = h, guard = 0;
      while (guard++ < 8) {
        var m = HE_CONT_RE.exec(text.slice(cur.end)), mr = SEC_RX.exec(cur.ref);
        if (!m || !mr) break;
        var a = num(m[3]), b = num(m[4]), sec = m[2] ? SEC_EN[secOf(m[2])] : mr[1];
        if (!a || !b || !sec) break;
        if (m[2] && !/^Shulchan Arukh, /.test(cur.ref)) break;   // another section is only safe in the Shulchan Arukh's own spelling
        var ref = cur.ref.slice(0, mr.index) + ', ' + sec + ' ' + a + ':' + b;
        var st = cur.end + /^\s*;\s*/.exec(m[1])[0].length, en = cur.end + m[0].length, next = hits[i + 1];
        if (next && next.start < en) break;
        if (!inBounds(ref)) break;
        var c = {start: st, end: en, text: text.slice(st, en), resolved: true, ref: ref, work: h.work || '', sec: m[2] ? secOf(m[2]) : (h.sec || ''),
          secBy: m[2] ? 'cite' : (h.secBy || ''), cont: true};
        out.push(c); cur = c;
      }
    }
    return out;
  }

  /* ── "ibid." (ibíd., Russian "tam zhe") ──────────────────────────────────────────────────────────────────────
   * A display-only link: the text is never touched, the link points where the author's "ibid." points.
   * It resolves to the nearest citation before it in the same block (one footnote or paragraph), and
   * only when nothing makes that antecedent doubtful:
   *   - the ibid. stands on its own ("(ibid. 29)", "; ibid.", "(see ibid.)"), not after a name ("Rashi
   *     ibid.", "MB ibid.": those belong to the commentary rules above and are left alone here);
   *   - the nearest citation before it is a resolved, ordinary one (not "Rashi on…", not a Peninei
   *     Halakha page, not one we could only name), and the stretch between holds no other parenthesis
   *     with a number in it that we did not link (a citation we could not read may be the real antecedent);
   *   - what follows can be applied to that work: a verse or range inside the same chapter, or
   *     "chapter:verse", for a verse; a folio for a Talmud tractate; "siman:se'if" for the Shulḥan Arukh
   *     and its commentaries; nothing at all (the very same passage) for any of them.
   * A bare number after the Shulḥan Arukh or a Mishnah is a siman in one footnote and a se'if in the next,
   * so it stays unlinked. The result must also lie inside the work (inBounds). Hebrew שם is read by the
   * Hebrew grammar already and is not touched here. */
  var IBID_RE = /(^|[^A-Za-zÀ-\u024F\u0400-\u04FF])(ibid|ibíd|ibidem|ídem|\u0442\u0430\u043C \u0436\u0435)\.?(?:,?\s*(?:vv?\.\s*)?(\d+[ab]?(?::\d+)?(?:\s*[-–]\s*\d+[ab]?(?::\d+)?)?))?/gi;
  var IBID_OK_BEFORE = /(?:^|[(;\[“‘"'—–«]|\b(?:see|See|cf|Cf|and|And|also|Also|voir|Voir|véase|Véase|vea|ver|veja|y|e|et|también|também|aussi|likewise|similarly|igualmente|asimismo|análogamente|de même|ainsi|\d+\))\.?)\s*$/;
  var TNK_RE = new RegExp('^(?:' + TNK + ')$');
  function ibidRef(ref, loc) {
    var m;
    if (!loc) return ref;
    loc = loc.replace(/\s*[-–]\s*/, '-');
    // a Talmud folio: "Shabbat 6a" + "86b" -> "Shabbat 86b"
    if ((m = /^([A-Z][A-Za-z' ]+?) \d+[ab]$/.exec(ref)) && !/^Mishnah /.test(ref) && !VERSE.test(ref)) {
      return /^\d+[ab](?:-\d+[ab]?)?$/.test(loc) ? m[1] + ' ' + loc : '';
    }
    // a verse: "Isaiah 40:28" + "29" or "3-5" -> same chapter; + "20:2" -> that chapter
    // (after a range across chapters, "29" could belong to either, so only "20:2" is read)
    if ((m = /^(.+?) (\d+):\d+(-\d+:\d+|-\d+)?$/.exec(ref)) && TNK_RE.test(m[1])) {
      if (/^\d+(?:-\d+)?$/.test(loc)) return /:/.test(m[3] || '') ? '' : m[1] + ' ' + m[2] + ':' + loc;
      if (/^\d+:\d+(?:-\d+)?$/.test(loc)) return m[1] + ' ' + loc;
      return '';
    }
    // siman:se'if of the Shulḥan Arukh and its commentaries, a Mishnah, the Mishneh Torah: only "x:y" is unambiguous
    if ((m = /^(.+?) \d+:\d+(?:-\d+)?$/.exec(ref)) && /^\d+:\d+(?:-\d+)?$/.test(loc)) return m[1] + ' ' + loc;
    return '';
  }
  function ibids(hits, text, he, opts) {
    if (he) return hits;
    var re = new RegExp(IBID_RE.source, 'gi'), m, add = [], all = hits.slice();
    var NAMED_BEFORE = new RegExp('(?:\\bon|\\bto|' + COMMS.map(function (c) { return c[1]; }).join('|') + ')[\\s,]*\\(?$');
    while ((m = re.exec(text))) {
      var s = m.index + m[1].length, e = m.index + m[0].length;
      if (all.some(function (h) { return s < h.end && e > h.start; })) continue;
      // read by context and search ahead of time (www/ibid-map.js): only entries a person can trust
      var mp = window.PEARLS_IBID_MAP && opts && window.PEARLS_IBID_MAP[opts.ref], mk;
      if (mp) {
        mk = text.slice(Math.max(0, s - 60), s).toLowerCase().replace(/[^a-z0-9\u00e0-\u024f\u0400-\u04ff]/g, '').slice(-36) + '|' + text.slice(s, e).toLowerCase().replace(/[^a-z0-9\u00e0-\u024f\u0400-\u04ff]/g, '');
        if (mp[mk]) {
          var mh = {resolved: true, ref: mp[mk][0], work: mp[mk][1] ? 'Peninei Halakha' : '', why: '', start: s, end: e, text: text.slice(s, e), ibid: true};
          if (mp[mk][1]) mh.internal = true;
          add.push(mh); all.push(mh); continue;
        }
      }
      if (!IBID_OK_BEFORE.test(text.slice(Math.max(0, s - 20), s))) continue;
      var loc = m[3] || '', after = text.slice(e, e + 60), x;
      // "(ibid. 20, 10)": chapter, then verse (or siman, then se'if), the way Har Bracha's French writes every citation
      if (/^\d+$/.test(loc) && (x = /^,\s*(\d+(?:\s*[-–]\s*\d+)?)(?![\d:,]|\s*[-–]?\s*\d)/.exec(after))) { loc = loc + ':' + x[1]; e += x[0].length; after = text.slice(e, e + 60); }
      // "(ibid., verset 17)", "(ídem versículo 19)": a verse of the same chapter, named in words
      else if (!loc && (x = /^,?\s*(?:versets?|vers[íi]culos?|vers\.|verses?)\s*(\d+(?:\s*[-–]\s*\d+)?)(?![\d:])/i.exec(after))) { loc = x[1]; e += x[0].length; after = text.slice(e, e + 60); }
      // "ibid. in the Sifrei", "(ibid., dans le Sifrei)", "(ibid. 16b, dans le Rif)", "ídem Sifrei": it names a work of its own
      if (/^,?\s*(?:(?:in|en|dans|no|na|em|sur|on)\s+(?:the |el |la |le |les |l[’']|o |a |los |las |del |do |da )?\s*[A-ZÀ-ÝḤĤ]|(?:Sifr|Sifra|Mekhil|Mejil|Mechil|Midrash|Tan[ḥhcj]|Tosefta|Yerushalmi|Rif\b|Rosh\b|Zohar|Targum|Onkel))/.test(after)) continue;
      // "(ídem B)": an amud with no folio, which this reading does not follow
      if (!loc && /^\s*\(?[AB]\)?(?![\w\u00c0-\u024f])/.test(after)) continue;
      // "a écrit Rashi (ibid. 14:18)", "Así escribió Rashi (ibid. 12:6)": the commentator's own words, not the page cited before
      if (/(?:a écrit|écrit|a expliqué|explique|a dit|escribió|explicó|escreveu|explicou|wrote|writes|explained)\s+(?:le |la |l[’']|o |a |el |the )?[A-ZÀ-ÝḤĤ][\w\u00c0-\u024f\u1e24\u1e25’'-]+(?:\s+[A-ZÀ-ÝḤĤ][\w\u00c0-\u024f\u1e24\u1e25’'-]+)?\s*,?\s*\($/.test(text.slice(Math.max(0, s - 60), s))) continue;
      // "ídem 118(B)": the number carries its own amud in brackets, which this reading does not follow
      if (m[3] && /^\s*\(/.test(text.slice(e, e + 3))) continue;
      // "ídem Tratado de Shabbat 118b", "ídem Ketuvot 6": it names its own place, which is not the one before
      if (!loc && /^,?\s+(?:Tratado|Tractate|Trait[eé]|[A-ZÀ-ÝḤ][A-Za-zÀ-ÿ’'ḥ]+(?:\s+[A-Za-zÀ-ÿ’'ḥ]+)?\s+\d)/.test(text.slice(e, e + 40))) continue;
      // "the Rambam wrote (ibid. 12:2)", "Nimukei Yosef explained (ibid. 15b)": the author's own work, not the page cited before
      if (/\b[A-Z\u1e24][\w\u2019'\u1e25-]+(?: [A-Z\u1e24][\w\u2019'\u1e25-]+)?,? (?:further |also |likewise |similarly |too )?(?:wrote|writes|explained|explains|ruled|rules|held|holds|said|says|escribi\u00f3|explic\u00f3|escreveu|explicou|a \u00e9crit|explique)(?: similarly)?,? ?\($/.test(text.slice(Math.max(0, s - 60), s)) && !/\b(?:Sages|Sage|Torah|Talmud|Gemara|Mishna|Mishnah|Lord|God|Scripture|Bible|It|He|She|They|Tosefta|Midrash)(?: \w+)? ?(?:wrote|writes|explained|explains|ruled|rules|held|holds|said|says)/.test(text.slice(Math.max(0, s - 40), s))) continue;
      var a = null;
      all.forEach(function (h) { if (h.end <= s && (!a || h.end >= a.end)) a = h; });
      // a citation that is itself a commentator's ("Rashi, Shabbat 6a") is not the work's
      if (a && NAMED_BEFORE.test(text.slice(Math.max(0, a.start - 30), a.start))) continue;
      if (!a || !a.resolved || a.internal || !a.ref || COMMENTARY_REF.test(a.ref) || a.base) continue;
      var between = text.slice(a.end, s);
      // a long quotation may sit between a verse and the "(ibid. 8:3)" that follows it: a verse with a place of its own reaches further
      var reach = TNK_RE.test(a.ref.replace(/ \d+(?::\d+)?(?:-\d+(?::\d+)?)?$/, '')) && m[3] ? 1800 : 600;
      if (between.length > reach || /\([^()]*\d[^()]*\)/.test(between)) continue;
      // "See Sefer Rosh Chodesh 14:19. In footnote 39 (ibid.)": a place we could not read stands between, and may be the one meant
      if (/[A-Z\u00c0-\u00dd\u1e24][\w\u00c0-\u024f\u1e25’'-]+ \d+:\d+/.test(between)) continue;
      var open = between.lastIndexOf('(');
      if (open >= 0 && between.indexOf(')', open) < 0 && /\d/.test(between.slice(open))) continue;
      var ref = ibidRef(a.ref, loc);
      if (!ref || !inBounds(ref)) continue;
      var h = {resolved: true, ref: ref, work: a.work, why: '', start: s, end: e, text: text.slice(s, e), ibid: true};
      if (a.sec) h.sec = a.sec;
      if (a.secBy) h.secBy = a.secBy;
      add.push(h); all.push(h);
    }
    return add.length ? hits.concat(add).sort(function (x, y) { return x.start - y.start; }) : hits;
  }
  var COMMENTARY_REF = / on /;
  function findNorm(text, opts) {
    opts = opts || {};
    var orig = String(text || ''), he = isHebrew(orig);
    // read a rewritten copy (HE_NORM / EN_NORM) and map every link back onto the original text.
    // English: Ĥ/ĥ become Ḥ/ḥ first, and a non-breaking space ("Beitza&nbsp;13b") a plain one;
    // one letter for one, so positions do not move.
    var src = (he ? orig : orig.replace(/ĥ/g, 'ḥ').replace(/Ĥ/g, 'Ḥ')).replace(/\u00a0/g, ' ');
    var n = normalize(src, he ? HE_NORM : EN_NORM);
    if (n.t === orig) return findIn(orig, opts, he);
    return findIn(n.t, opts, he).map(function (h) {
      h.start = n.at(h.start); h.end = n.at(h.end, true); h.text = orig.slice(h.start, h.end); return h;
    }).filter(function (h) { return h.end > h.start; });
  }

  // Works whose bare number after a siman is a se'if katan of THAT siman: "SA 135:1; MA 2; Taz 2; MB 3".
  var SK_WORKS = {'Mishnah Berurah': 1, 'Turei Zahav': 1, 'Siftei Kohen': 1, 'Magen Avraham': 1, 'Kaf HaChaim': 1,
    'Eliya Rabba': 1, 'Pitḥei Teshuva': 1, 'Ḥelkat Meḥokek': 1, 'Beit Shmuel': 1, 'Shaar HaTziyun': 1};
  // Works whose number in brackets is a siman (or a responsum): "the Tur (179)", "Beit Yosef (418)", "Rivash (387)".
  var PAREN_SIMAN = {'Tur': 1, 'Beit Yosef': 1, 'Rivash': 1};
  // "(6)" · "(sec. 549)" · "(siman 270)" · "(§ 2)" · "(ibid.)" right after a work's name: [1] a siman named as one,
  // [2] a bare number, [3] ibid. A range or a second number is a different shape and is left to the grammar.
  var PAREN_PLACE = /^\s?\(\s*(?:(?:sec(?:tion)?\.?|siman|si\.|§)\s*(\d{1,3})|(\d{1,3})|(ibid\.?|ib[ií]d\.?|ad loc\.?))\s*\)/i;

  /* ── Peninei Halakha pointing inside itself: "see below 3, note 4", "above 12:7", "above, halakha 5" ───────────
   * Rabbi Melamed sends the reader on within the same book in every language Pearls shows. Measured across the
   * bundled text (16 Dec 2026): English "above/below C:S" ~700, Spanish "arriba / más adelante" ~600, French
   * "plus haut / plus loin / ci-dessus" ~900, Portuguese "acima / abaixo / adiante" ~700, and Hebrew לעיל / להלן.
   * Notes are numbered through the CHAPTER, not the section (Berakhot 3 runs notes 1–15 over its 12 sections),
   * so "below 3, note 4" is chapter 3, note 4. Every form names its target outright; these are linked:
   *     C:S (or C.S, Zemanim's form) · ch. C · C, note N · C:S, note N · section/halakha S · note N
   * A bare number ("above 2", "adelante 17-19") could be a chapter or a section, so it is NOT linked.
   * A chapter or section the book does not have (opts.phHas) is not linked either. The words are never changed:
   * the link only wraps them. Each hit carries the page ref and, for a note, its number. */
  var XR_LANG = {
    en: {dir: '(?:(?:see|cf\\.?)\\s+)?(?:above|below|earlier|later)(?:\\s+in\\s+this\\s+(?:book|volume|chapter))?',
      lead: '(?:\\s*,)?\\s*(?:in\\s+)?(?:the\\s+)?(?:\\(\\s*)?', ch: 'ch(?:apters?|\\.)\\s*', sec: '(?:sections?|halakh(?:a|ot)|halach(?:a|ot)|§)\\s*',
      note: '(?:(?:the\\s+)?end\\s+of\\s+)?(?:notes?|n\\.)\\s*', and: 'and'},
    es: {dir: '(?:(?:v[eé]ase|ver|vea)\\s+)?(?:m[aá]s\\s+)?(?:arriba|abajo|adelante)|anteriormente|supra|infra',
      lead: '(?:\\s*,)?\\s*(?:en\\s+(?:el|la|los|las)\\s+)?(?:\\(\\s*)?', ch: 'cap(?:[ií]tulo|\\.)\\s*', sec: '(?:halaj(?:[aá]s?|ot)|incisos?|§)\\s*',
      note: '(?:la\\s+)?notas?\\s*', and: 'y'},
    fr: {dir: '(?:(?:voir|cf\\.?)\\s+)?(?:ci-dessus|ci-dessous|ci-après|ci-avant|plus\\s+haut|plus\\s+loin|supra|infra)',
      lead: '(?:\\s*,)?\\s*(?:(?:au|à\\s+la|dans\\s+la|en)\\s+)?(?:\\(\\s*)?', ch: 'chap(?:itre|\\.)\\s*', sec: '(?:halakh(?:a|ot)|§|paragraphes?)\\s*',
      note: '(?:(?:(?:à\\s+)?la\\s+)?fin\\s+de\\s+)?(?:la\\s+)?notes?\\s*', and: 'et'},
    pt: {dir: '(?:(?:ver|veja|cf\\.?)\\s+)?(?:acima|abaixo|adiante|anteriormente)',
      lead: '(?:\\s*,)?\\s*(?:(?:na|no|nas|nos)\\s+)?(?:\\(\\s*)?', ch: 'cap(?:[ií]tulo|\\.)\\s*', sec: '(?:halach(?:[aá]|ot)|§)\\s*',
      note: '(?:(?:no\\s+)?fim\\s+da\\s+)?(?:(?:na|a)\\s+)?notas?\\s*', and: 'e'}
  };
  var XR_N = '(\\d{1,3})(?![\\d:.,]?\\d)';
  function xrRe(L) {
    var R = '\\s*[-–]\\s*\\d{1,3}';
    // C:S (C.S only before punctuation, so "above 3.5 kilos" is not a chapter and a section)
    var cs = '(\\d{1,2})(?::|\\.(?=\\d{1,3}(?:' + R + ')?(?:[)\\];,]|\\.(?:\\s|$)|$)))(\\d{1,3})(?:' + R + ')?';
    var noteTail = '(?:\\s*,?\\s*(?:(?:' + L.and + ')\\s+)?' + L.note + '(\\d{1,3}))?';
    return new RegExp('(^|[^\\wÀ-ÿ-])(' + L.dir + ')' + L.lead + '(?:' +
      '(?:' + L.ch + ')?' + cs + noteTail +                                   // 1 C:S [note N]       -> m3 m4 m5
      '|' + L.ch + '(\\d{1,2})\\s*,?\\s*' + L.sec + '(\\d{1,3})' + noteTail +  // 2 ch. C § S [note N] -> m6 m7 m8
      '|(?:' + L.ch + ')?(\\d{1,2})\\s*,?\\s*' + L.note + '(\\d{1,3})' +      // 3 C, note N          -> m9 m10
      '|' + L.ch + '(\\d{1,2})(?![\\d:]|\\.\\d)' +                                  // 4 ch. C              -> m11
      '|' + L.sec + '(\\d{1,3})(?![\\d:])(?:' + R + ')?' +                     // 5 section S          -> m12
      '|' + L.note + '(\\d{1,3})(?![\\d:])' +                                 // 6 note N             -> m13
      ')', 'gi');
  }
  var XR_RE = {}; Object.keys(XR_LANG).forEach(function (k) { XR_RE[k] = xrRe(XR_LANG[k]); });
  var XR_NOTE = new RegExp('(^|[^\\wÀ-ÿ-])((?:(?:see|cf\\.|v[eé]ase|ver|veja|voir)\\s+(?:(?:in|en\\s+la|na|em|dans|à)\\s+)?|(?:in|en\\s+la|na|em|dans|à)\\s+)' +
    '(?:(?:the|la)\\s+)?(?:(?:end\\s+of|(?:o\\s+)?fim\\s+da|fin\\s+de\\s+la|final\\s+de\\s+la)\\s+)?(?:note|n\\.|nota)\\s*(\\d{1,3})(?![\\d:,.]?\\d)' +
    '(?!\\s*(?:of|to|in|on|de|da|do|du|del)\\b))', 'g');
  // English also puts the direction last: "see 14:5 above", "n. 11 above", "ch. 4 below"
  var XR_EN_POST = /(^|[^\w:.])(?:(?:ch(?:apter|\.)\s*)?(\d{1,2}):(\d{1,3})(?:\s*[-–]\s*\d{1,3})?|(?:notes?|n\.)\s*(\d{1,3})|ch(?:apter|\.)\s*(\d{1,2}))\s+(?:above|below)\b/g;
  // a section of this chapter with no direction word, after "explained": "as explained in section 4", "tal como ya se
  // explicó en la halajá 8", "comme expliqué à la halakha 3", "como explicado na halachá 5" (never "6:9" or "of chapter 3")
  var XR_EXPL = /((?:se explic[óo]u?|explicad[oa]s?|se vio|vimos|explained|expliqu[ée]e?s?|we saw|we learned)(?:\s+(?:in|en|na|à|dans))?(?:\s+(?:la|the))?\s+)((?:halaj[áa]|halach[áa]|halakh?a|section)\s+(\d{1,2}))(?![\d:.,]?\d)(?!\s+(?:of|in|du|de|del|do|da)\s+(?:ch|cap|Pen|[A-Z]))/g;
  // "(above, 4)": the translations' rendering of PH's "(לעיל ד)", a section of this chapter. Only in this exact bracketed
  // form: a bare "above 2" could be a chapter and stays plain text
  var XR_SECBR = /\(((?:above|below), (\d{1,2}))\)/g;
  // Hebrew: "להלן ג, הערה 4" · "לעיל הערה 13" · "לעיל בהלכה ג" · "להלן פרק טו" ("לעיל ג, ד" is in PH_HE_RULES)
  var XR_HE = new RegExp('(?:^|[^א-ת"״\'׳])(?:[ו]?(?:כמבואר\\s+|ראו\\s+|ועי[\'׳]\\s+|עי[\'׳]\\s+|וראו\\s+))?(?:ו?ל?עיל|ו?ל?הלן)\\s+(?:' +
    '(?:פרק\\s+)?' + HP + '\\s*,\\s*(?:וב?|ב)?הערה\\s+(\\d{1,3})' +
    '|(?:ב)?הערה\\s+(\\d{1,3})' +
    '|(?:ב)?הלכה\\s+' + HP +
    '|פרק\\s+' + HP + ')', 'g');
  function xrefs(text, he, opts) {
    var page = pageOf(opts && opts.ref), out = [];
    if (!page) return out;
    var ok = (opts && opts.phHas) || function () { return true; };
    function hit(s, e, c, sec, note) {
      c = c || page.n; sec = sec || 1;
      // "above (ch. 9 n. 7)": the link takes what is inside the bracket, so it never opens one it does not close
      var br = text.slice(s, e).lastIndexOf('(');
      if (br >= 0) { s += br + 1; while (/\s/.test(text.charAt(s))) s++; }
      if (c > 40 || !ok(page.vol, c, note ? 0 : sec, note || 0)) return;
      var h = {start: s, end: e, text: text.slice(s, e), internal: true, resolved: true, work: 'Peninei Halakha',
        ref: 'Peninei Halakhah, ' + page.vol + ' ' + c + ':' + sec, sec: '', secBy: ''};
      if (note) h.note = note;
      out.push(h);
    }
    var m;
    if (he) {
      XR_HE.lastIndex = 0;
      while ((m = XR_HE.exec(text))) {
        var hs = m.index + (/[א-ת]/.test(m[0].charAt(0)) ? 0 : 1), he2 = m.index + m[0].length;
        if (m[2]) hit(hs, he2, num(m[1]), 1, +m[2]);
        else if (m[3]) hit(hs, he2, 0, 1, +m[3]);
        else if (m[4]) hit(hs, he2, 0, num(m[4]));
        else if (m[5]) hit(hs, he2, num(m[5]), 1);
      }
      return out;
    }
    Object.keys(XR_RE).forEach(function (k) {
      var re = XR_RE[k]; re.lastIndex = 0;
      while ((m = re.exec(text))) {
        var s = m.index + m[1].length, e = m.index + m[0].length;
        if (out.some(function (h) { return s < h.end && e > h.start; })) continue;
        // "C.S" is how the Zemanim English writes chapter and section; anywhere else a dotted number is a quantity
        if (m[3] && /\d\.\d/.test(m[0]) && page.vol !== 'Zemanim') continue;
        if (m[3]) hit(s, e, +m[3], +m[4], m[5] ? +m[5] : 0);
        else if (m[6]) hit(s, e, +m[6], +m[7], m[8] ? +m[8] : 0);
        else if (m[9]) hit(s, e, +m[9], 1, +m[10]);
        else if (m[11]) hit(s, e, +m[11], 1);
        else if (m[12]) hit(s, e, 0, +m[12]);
        else if (m[13]) hit(s, e, 0, 1, +m[13]);
      }
    });
    XR_EN_POST.lastIndex = 0;
    while ((m = XR_EN_POST.exec(text))) {
      var ps = m.index + m[1].length, pe = m.index + m[0].length;
      if (out.some(function (h) { return ps < h.end && pe > h.start; })) continue;
      if (m[2]) hit(ps, pe, +m[2], +m[3]);
      else if (m[4]) hit(ps, pe, 0, 1, +m[4]);
      else if (m[5]) hit(ps, pe, +m[5], 1);
    }
    // a note of this chapter with no direction word: "(see n. 18)", "in n. 18", "cf. note 14", "na nota 9", "dans la note 4"
    XR_NOTE.lastIndex = 0;
    while ((m = XR_NOTE.exec(text))) {
      var ns = m.index + m[1].length, ne = m.index + m[0].length;
      if (out.some(function (h) { return ns < h.end && ne > h.start; })) continue;
      hit(ns, ne, 0, 1, +m[3]);
    }
    XR_SECBR.lastIndex = 0;
    while ((m = XR_SECBR.exec(text))) {
      var bs = m.index + 1, be = bs + m[1].length;
      if (out.some(function (h) { return bs < h.end && be > h.start; })) continue;
      hit(bs, be, 0, +m[2]);
    }
    XR_EXPL.lastIndex = 0;
    while ((m = XR_EXPL.exec(text))) {
      var xs = m.index + m[1].length, xe = xs + m[2].length;
      if (out.some(function (h) { return xs < h.end && xe > h.start; })) continue;
      hit(xs, xe, 0, +m[3]);
    }
    return out;
  }

  function heNumeral(tok) {   // קפח, ל, ט"ו, תקס"ג yes; כה"ח, שטוב no
    var t = String(tok).replace(/["״׳']/g, '');
    return /^ת{0,4}[קרש]?(?:[יכלמנסעפצ]?[א-ט]?|טו|טז)$/.test(t) && t.length > 0;
  }
  function findIn(text, opts, he) {
    var cite = C(), out = [];

    // Pearls' own chapters first, so the grammar never reads them as a tractate.
    var masked = text;
    xrefs(text, he, opts).forEach(function (h) {
      out.push(h);
      masked = masked.slice(0, h.start) + new Array(h.end - h.start + 1).join('\u0000') + masked.slice(h.end);
    });
    masked = masked.replace(PH_SELF, function (m, vol, ch, se, note, at) {
      var v = phVol(vol);
      out.push(v ? {start: at, end: at + m.length, text: m, internal: true, resolved: true,
        ref: 'Peninei Halakhah, ' + v + ' ' + ch + ':' + se, work: 'Peninei Halakha', note: note ? +note : undefined}
        : {start: at, end: at + m.length, text: m, resolved: false, ref: '', work: 'Peninei Halakha',
          why: 'This volume of Peninei Halakha is not in Pearls, and Sefaria does not carry it, so it is not linked.'});
      return new Array(m.length + 1).join('\u0000');
    });
    midrash(masked, he, opts).forEach(function (h) {
      out.push(h);
      masked = masked.slice(0, h.start) + new Array(h.end - h.start + 1).join('\u0000') + masked.slice(h.end);
    });

    if (cite) {
      var r = {cites: []};
      try { r = (he ? cite.scanHe : cite.scan)(masked) || r; } catch (e) { r = {cites: []}; }
      var cites = (r.cites || []).slice().sort(function (a, b) { return a.at - b.at; });
      var ctx = ctxFor(opts), prev = null, lastSim = null;
      cites.forEach(function (c, i) {
        var next = i + 1 < cites.length ? cites[i + 1].at : text.length;
        var res = {};
        // "מ"ב ל, כה"ח לח" / "בא"ר ו, שטוב": the grammar can take the next work's abbreviation, or a word, as a second number.
        // A second number must be written as a Hebrew numeral (hundreds, tens, units in order); else only the first counts.
        if (he && /^\d+:\d+$/.test(String(c.loc || ''))) {
          var tail = text.slice(c.at + String(c.lit || '').length, c.at + 60);
          var mm = /^\s*\(?\s*(?:סי(?:מן|')\s*)?[א-ת"״׳']+\s*,\s*(?:סעי(?:ף|')\s*|ס"ק\s*)?([א-ת"״׳']+)/.exec(tail);
          if (mm && !heNumeral(mm[1])) c = Object.assign({}, c, {loc: String(c.loc).split(':')[0], form: 'num1'});
        }
        var w = c.id >= 0 ? cite.WORKS[c.id] : null;
        // The place in brackets right after the name, which the grammar does not read (it reads "MA (564:2)" only):
        // "Mishnah Berurah (6)" is se'if katan 6 of the siman cited before it, "Taz (sec. 549)" names a siman,
        // "Tur (179)" is a siman, "Bi’ur Halachah (ibid.)" is that work on the siman just cited.
        var pl = null, litEnd = c.at + String(c.lit || '').length;
        if (!he && w && !c.loc && (pl = PAREN_PLACE.exec(text.slice(litEnd, litEnd + 30)))) {
          var bySim = w.loc === 'simanSeif' || w.loc === 'secNum';
          if (pl[1] && bySim) { c = Object.assign({}, c, {loc: pl[1], form: 'num1'}); pl.siman = true; }
          else if (pl[2] && SK_WORKS[w.t]) c = Object.assign({}, c, {loc: pl[2], form: 'num1'});
          else if (pl[2] && PAREN_SIMAN[w.t]) { c = Object.assign({}, c, {loc: pl[2], form: 'num1'}); pl.siman = true; }
          // "(ibid.)" only right after the siman it repeats: a few lines on, the discussion may have moved
          // and only for a work not cited just before ("MB 426:11 … MB (ibid.)" keeps its se'if through ibids()).
          else if (pl[3] && bySim && lastSim && c.at - lastSim.at < 300 && !cites.some(function (d) {
            return d !== c && d.id === c.id && d.at < c.at && c.at - d.at < 300 && d.loc;
          })) {
            c = Object.assign({}, c, {loc: lastSim.siman, form: 'num1', sec: c.sec || lastSim.sec || null}); pl.siman = true;
          } else pl = null;
        }
        var bareSK = !!(w && SK_WORKS[w.t] && /^\d{1,3}$/.test(String(c.loc || ''))) && !(pl && pl.siman);
        // "Birkei Yosef 496:7; MB ad loc. 13": "ad loc." is the siman of the citation just before it, even one we cannot link
        if (bareSK && !he) {
          var adl = /ad\s+loc/i.test(text.slice(c.at, c.at + String(c.lit || '').length + 12)) &&
            /(?:^|[^\d:])(\d{1,3}):\d{1,3}[a-z]?\)?\s*[;,]\s*(?:see\s+(?:also\s+)?)?$/.exec(text.slice(Math.max(0, c.at - 40), c.at));
          if (adl) lastSim = {siman: adl[1], sec: (lastSim && lastSim.sec) || null, at: c.at};
        }
        if (bareSK) {
          // a bare number after one of these works is a se'if katan, never a siman
          if (lastSim) {
            var c2 = Object.assign({}, c, {loc: lastSim.siman + ':' + c.loc, form: 'num2', sec: c.sec || lastSim.sec || null});
            try { res = cite.resolve(c2, ctx, prev) || {}; } catch (e) { res = {}; }
          } else res = {resolved: false, why: 'After the ' + w.t + ' a bare number is a se’if katan, and this citation does not say which siman it belongs to, so it is not linked.'};
        } else if (w && w.t === 'Bach' && lastSim && !c.sec && /^\d{1,3}$/.test(String(c.loc || ''))) {
          // "SA YD 139:9; Baḥ 6": the Baḥ's paragraph on that siman, or a siman of its own? The text does not say.
          res = {resolved: false, why: 'After a siman, a bare number after the Baḥ may be its paragraph on that siman, so it is not linked.'};
        } else if (c.id >= 0) { try { res = cite.resolve(c, ctx, prev) || {}; } catch (e) { res = {}; } }
        var sm = String(c.loc || '').match(/^(\d{1,4})(?::|$)/);
        var bareBach = w && w.t === 'Bach' && !res.resolved;
        if (sm && w && !bareSK && !bareBach && (w.loc === 'simanSeif' || w.loc === 'secNum')) {
          prev = {siman: sm[1], sec: c.sec || w.sec || ctx.sec};
        }
        // Beit Yosef is on Sefaria by section and siman. Its section is the citation's own, else the one the
        // previous citation named, else the chapter's. "Hagahot Beit Yosef" is another work (Knesset HaGedola).
        var hagahot = /(?:Hag+ahot|הגהות)\s*$/.test(text.slice(Math.max(0, c.at - 12), c.at));
        if (w && w.t === 'Beit Yosef' && hagahot)
          res = {resolved: false, why: 'Hagahot Beit Yosef is a different work from the Beit Yosef, so this is not linked to it.'};
        else if (w && w.t === 'Beit Yosef' && !res.resolved && sm) {
          var bsec = c.sec || (lastSim && lastSim.sec) || (ctx.secBy ? ctx.sec : null);
          var bby = c.sec ? 'cite' : (lastSim && lastSim.sec) ? 'cite' : ctx.secBy;
          if (bsec && SEC_EN[bsec]) res = {resolved: true, ref: 'Beit Yosef, ' + SEC_EN[bsec] + ' ' + sm[1], sec: bsec, secBy: bby};
          else res = {resolved: false, why: 'Beit Yosef is divided by section of the Tur, and neither this citation nor this chapter says which.'};
        }
        // the section a run of citations has named so far carries to the next one that names none
        if (sm && w && !bareSK && !bareBach && (w.loc === 'simanSeif' || w.loc === 'secNum'))
          lastSim = {siman: sm[1], sec: c.sec || (lastSim && lastSim.sec) || null, at: c.at};
        var end = endOf(text, c, next, he);
        if (pl) end = Math.max(end, Math.min(next, litEnd + pl[0].replace(/\s*\)$/, '').length));
        // "SA 4:17; 46:1; MB 5": a list after the link (continued() links it) moves the siman on for what follows
        if (!he && res.resolved && sm && lastSim && w && (w.loc === 'simanSeif' || w.loc === 'secNum')) {
          var lm = /^(?:\s*(?:[;,]\s*(?:and|y|e|et)?|and|y|e|et)\s*\d{1,4}(?::\d{1,3})?(?:-\d{1,3})?)+/.exec(text.slice(end, next));
          var sims = lm ? lm[0].match(/\d{1,4}(?=:)/g) : null;
          if (sims) { lastSim = {siman: sims[sims.length - 1], sec: lastSim.sec, at: c.at}; if (prev) prev = {siman: lastSim.siman, sec: prev.sec}; }
        }
        if (res.drop) return;
        // A bare name ("Rashi", "the Ran") is how the footnotes credit an opinion, not a reference to a place;
        // marking every one would bury the real links. A located reference that cannot be resolved IS marked.
        if (!res.resolved && !c.loc) return;
        // "the Yerushalmi indicates (Ta'anit 1:4)": a tractate's chapter:halakha read as the Mishnah because
        // the word Yerushalmi stands a few words back. Within one clause, it is the Jerusalem Talmud.
        if (res.resolved && /^Mishnah /.test(res.ref) && !/Mishna/i.test(String(c.lit)) &&
            /(?:Yerushalmi|Jerusalem Talmud)\b[^.;:)]{0,30}$/.test(text.slice(Math.max(0, c.at - 40), c.at)))
          res = {resolved: true, ref: res.ref.replace(/^Mishnah /, 'Jerusalem Talmud ')};
        out.push({start: c.at, end: end, text: text.slice(c.at, end),
          ref: res.resolved ? res.ref : '', resolved: !!res.resolved,
          why: res.resolved ? '' : (plainWhy(res.why, w && w.t) || (c.id < 0 ? 'This abbreviation names more than one work, so it is not linked.' : 'This reference could not be turned into a text address.')),
          work: w ? w.t : (c.tract || c.lit), sec: res.sec || '', secBy: res.secBy || '',
          loc: c.loc || ''});
      });
    }

    if (!he) {
      var sctx = ctxFor(opts);
      SAH_RE.lastIndex = 0;
      var q;
      while ((q = SAH_RE.exec(masked))) {
        var qs = q.index, qe = q.index + q[0].length;
        out = out.filter(function (h) { return !(h.start >= qs && h.end <= qe); });   // drop the grammar's partial read
        if (out.some(function (h) { return qs < h.end && qe > h.start; })) continue;
        var ok = sctx.sec === 'OC' && sctx.secBy;
        out.push({start: qs, end: qe, text: text.slice(qs, qe), resolved: !!ok, work: 'Shulchan Arukh HaRav',
          ref: ok ? 'Shulchan Arukh HaRav, Orach Chayim ' + q[1] + ':' + q[2] + (q[3] ? '-' + q[3] : '') : '',
          why: ok ? '' : 'Shulchan Arukh HaRav is on Sefaria for Orach Chayim only, and this citation does not say it is on Orach Chayim.',
          sec: ok ? 'OC' : '', secBy: ok ? sctx.secBy : ''});
      }
    }

    // English Tanakh names, only where the grammar found nothing at that place.
    if (!he) {
      TANAKH_RE.lastIndex = 0;
      var m;
      while ((m = TANAKH_RE.exec(masked))) {
        var name = m[1], start = m.index + m[0].indexOf(name), end = m.index + m[0].length;
        var book = TANAKH_ALIAS[name] || name;
        if (out.some(function (h) { return start < h.end && end > h.start; })) continue;
        out.push({start: start, end: end, text: text.slice(start, end), resolved: true, work: book,
          ref: book + ' ' + m[2] + ':' + m[3] + (m[4] ? '-' + m[4] : ''), sec: '', secBy: ''});
      }
    }

    // a Pearls page that the book does not have (chapter or section past its end) is left as text
    if (opts && opts.phHas) out = out.filter(function (h) {
      var p = h.internal && /^Peninei Halakhah, (.+) (\d+):(\d+)$/.exec(h.ref || '');
      return !p || opts.phHas(p[1], +p[2], h.note ? 0 : +p[3], h.note || 0);
    });
    out.sort(function (a, b) { return a.start - b.start; });
    // a citation whose literal we could not place (end <= start) is dropped from the page only
    return out.filter(function (h, i) {
      return h.end > h.start && !(i && h.start < out[i - 1].end);
    });
  }

  function sefariaUrl(ref) { return 'https://www.sefaria.org/' + encodeURIComponent(String(ref).replace(/\s+/g, '_')); }
  function meldarUrl(ref) { return 'https://meldar.pages.dev/?ref=' + encodeURIComponent(ref); }

  var SKIP = {A: 1, SCRIPT: 1, STYLE: 1, TEXTAREA: 1, INPUT: 1, BUTTON: 1, CODE: 1};
  // Inline elements a citation may run across: Peninei Halakha italicises the work and not the place,
  // "(<i>Berakhot</i> 32b)", so reading one text node at a time saw "Berakhot" and "32b" apart and linked
  // neither. Anything else (a block, a footnote number in <sup>, a <br>) ends the run, so "32b<sup>3</sup>"
  // never reads as "32b3".
  var INLINE = {I: 1, EM: 1, B: 1, STRONG: 1, U: 1, SPAN: 1, SMALL: 1, FONT: 1, MARK: 1, CITE: 1, Q: 1, ABBR: 1, BDI: 1, BDO: 1};
  function runsOf(root) {
    var runs = [], cur = null;
    function brk() { cur = null; }
    function walk(node) {
      for (var ch = node.firstChild; ch; ch = ch.nextSibling) {
        if (ch.nodeType === 3) {
          if (!cur) { cur = {text: '', parts: []}; runs.push(cur); }
          cur.parts.push({node: ch, at: cur.text.length}); cur.text += ch.nodeValue;
        } else if (ch.nodeType === 1) {
          if (SKIP[ch.nodeName] || (ch.classList && ch.classList.contains('pc-cite'))) { brk(); continue; }
          var inl = INLINE[ch.nodeName];
          if (!inl) brk();
          walk(ch);
          if (!inl) brk();
        }
      }
    }
    walk(root);
    return runs.filter(function (r) { return r.text.length > 2; });
  }
  function pointAt(run, pos, isEnd) {   // a (text node, offset) for a position in the run's joined text
    var parts = run.parts;
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      if (pos > p.at || (pos === p.at && !isEnd) || (pos === p.at && i === 0)) return {node: p.node, off: pos - p.at};
    }
    return {node: parts[0].node, off: 0};
  }
  function linkify(root, opts) {
    opts = opts || {};
    if (!root || !root.ownerDocument && root.nodeType !== 9) return 0;
    var doc = root.ownerDocument || root, n = 0;
    runsOf(root).forEach(function (run) {
      var hits = find(run.text, opts);
      // last first, so splitting a text node never moves the place of a link before it
      for (var k = hits.length - 1; k >= 0; k--) {
        var h = hits[k], a0 = pointAt(run, h.start, false), b0 = pointAt(run, h.end, true);
        var r = doc.createRange();
        r.setStart(a0.node, a0.off); r.setEnd(b0.node, b0.off);
        // a link that covers a whole <i> takes the <i> inside it rather than splitting it
        while (r.startOffset === 0 && r.startContainer !== root && r.startContainer.parentNode !== root &&
               INLINE[r.startContainer.parentNode.nodeName] && r.startContainer.parentNode.firstChild === r.startContainer &&
               r.startContainer.parentNode.contains(r.endContainer) === false) r.setStartBefore(r.startContainer.parentNode);
        while (r.endContainer.nodeType === 3 && r.endOffset === r.endContainer.nodeValue.length && r.endContainer.parentNode !== root &&
               INLINE[r.endContainer.parentNode.nodeName] && r.endContainer.parentNode.lastChild === r.endContainer &&
               !r.endContainer.parentNode.contains(r.startContainer)) r.setEndAfter(r.endContainer.parentNode);
        var a = doc.createElement('a');
        a.className = 'pc-cite' + (h.resolved ? '' : ' pc-cite-named') + (h.internal ? ' pc-cite-internal' : '');
        if (h.resolved) { a.href = h.internal && opts.onInternal ? '#' : sefariaUrl(h.ref); a.setAttribute('data-ref', h.ref); }
        else { a.setAttribute('role', 'button'); a.setAttribute('tabindex', '0'); }
        a.setAttribute('title', shown(h.resolved ? h.ref : h.why));
        if (h.secBy) a.setAttribute('data-secby', h.secBy);
        if (h.noVerse) { a.setAttribute('data-novs', h.noVerse); a.setAttribute('data-novby', h.noVerseBy); }
        if (h.sec) a.setAttribute('data-sec', h.sec);
        if (h.base) a.setAttribute('data-base', h.base);
        if (h.note) a.setAttribute('data-note', h.note);
        (function (h) {
          a.addEventListener('click', function (ev) {
            ev.preventDefault();
            if (h.internal && opts.onInternal) return opts.onInternal(h.ref, h);
            (opts.onOpen || openPopup)(h, ev);
          });
        })(h);
        a.appendChild(r.extractContents());
        r.insertNode(a);
        n++;
      }
    });
    return n;
  }

  /* ── fetching the cited text ──────────────────────────────────────────────── */
  var cache = {};
  function flat(t) { return Array.isArray(t) ? t.flat(Infinity).filter(function (x) { return typeof x === 'string'; }).join(' ') : String(t || ''); }
  function strip(s) { return String(s).replace(/<sup[^>]*>.*?<\/sup>/g, '').replace(/<i class="footnote">[\s\S]*?<\/i>/g, '').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim(); }
  function pick(vs, lang) {
    var cite = C();
    if (cite && cite.pickVersion) { var p = cite.pickVersion(vs, lang); return p && p.v ? p : null; }
    var v = vs.filter(function (x) { return x.language === lang; })[0];
    return v ? {v: v, title: v.versionTitle, licence: v.license} : null;
  }
  /* Every passage opened from a citation is kept on this device (IndexedDB "pearls-cite", one record per ref),
   * so it opens offline next time. A kept copy is shown at once and refreshed quietly when online; a failed
   * fetch never replaces it, and only a real passage is kept (never "could not reach" or "no text"). */
  var idb = null;
  function store() {
    if (idb) return idb;
    idb = new Promise(function (ok) {
      try {
        var rq = indexedDB.open('pearls-cite', 1);
        rq.onupgradeneeded = function () { rq.result.createObjectStore('texts'); };
        rq.onsuccess = function () { ok(rq.result); };
        rq.onerror = rq.onblocked = function () { ok(null); };
      } catch (e) { ok(null); }
    });
    return idb;
  }
  function kept(ref) {
    return store().then(function (db) {
      if (!db) return null;
      return new Promise(function (ok) {
        try { var rq = db.transaction('texts').objectStore('texts').get(ref); rq.onsuccess = function () { ok(rq.result || null); }; rq.onerror = function () { ok(null); }; }
        catch (e) { ok(null); }
      });
    });
  }
  function keep(ref, out) {
    if (!out || out.error) return;
    store().then(function (db) { try { if (db) db.transaction('texts', 'readwrite').objectStore('texts').put(Object.assign({kept: Date.now()}, out), ref); } catch (e) {} });
  }
  function fetchSource(ref) {
    if (cache[ref]) return cache[ref];
    cache[ref] = kept(ref).then(function (old) {
      if (!old) return fromSefaria(ref).then(function (out) { keep(ref, out); if (out.error) delete cache[ref]; return out; });
      if (old.en && !old.enLang) old.enLang = transLang(old.enVersion, old.en);   // kept before the language was read
      if (typeof navigator === 'undefined' || navigator.onLine !== false)   // refresh quietly; the next opening shows it
        fromSefaria(ref).then(function (out) { if (!out.error) { keep(ref, out); cache[ref] = Promise.resolve(out); } });
      return old;
    });
    return cache[ref];
  }
  /* Sefaria files every translation under "en", whatever its language: Pavly's 1898 French Shulchan Arukh is the
   * translation of many Yoreh De'ah simanim (audit of 20 Dec 2026). The language is read from the version title
   * ("… [fr]", "Deutsch", "traduit…") and, failing that, from the text's commonest short words. */
  var LANG_WORDS = {
    en: 'the of and is to that in it he for',
    fr: 'le la les des est et du que une il ne pas',
    es: 'el los las que del por una es y se no lo',
    de: 'der die das und ist nicht mit ein den zu',
    pt: 'o os as que do da não é uma em ao',
    it: 'il che di della non è per una con gli'
  };
  function transLang(title, text) {
    var t = String(title || ''), m = /\[([a-z]{2})\]\s*$/.exec(t);
    if (m) return m[1];
    if (/\bDeutsch\b/i.test(t)) return 'de';
    if (/\btraduit|\bfrançais/i.test(t)) return 'fr';
    if (/\bEspañol\b|\btraducción/i.test(t)) return 'es';
    if (/\bPortuguês\b|\btradução/i.test(t)) return 'pt';
    if (/\bRussian\b/i.test(t)) return 'ru';
    var x = String(text || '').slice(0, 3000);
    if ((x.match(/[\u0400-\u04FF]/g) || []).length > x.length / 4) return 'ru';
    var words = x.toLowerCase().split(/[^a-zà-ÿœç]+/), score = {};
    Object.keys(LANG_WORDS).forEach(function (l) {
      var set = {}; LANG_WORDS[l].split(' ').forEach(function (w) { set[w] = 1; });
      score[l] = words.filter(function (w) { return set[w]; }).length;
    });
    var best = 'en';
    Object.keys(score).forEach(function (l) { if (score[l] > score[best]) best = l; });
    return best !== 'en' && score[best] >= 4 && score[best] > score.en * 1.5 ? best : 'en';
  }
  function fromSefaria(ref) {
    var base = 'https://www.sefaria.org/api/v3/texts/' + encodeURIComponent(String(ref).replace(/\s+/g, '_'));
    var get = function (q) { return fetch(base + q).then(function (r) { return r.json(); }); };
    return get('?version=primary&version=translation&return_format=text_only').then(function (j) {
      var vs = (j && j.versions) || [];
      // an empty answer is not an absent text: ask once more without the version labels (Meldar B1)
      if (!vs.some(function (v) { return v.text && flat(v.text); }))
        return get('?return_format=text_only').then(function (j2) { return [j2, (j2 && j2.versions) || []]; });
      return [j, vs];
    }).then(function (pair) {
      var j = pair[0], vs = pair[1], he = pick(vs, 'he'), en = pick(vs, 'en');
      var enLang = en ? transLang(en.title, flat(en.v.text)) : 'en';
      // not English: ask for an English version Sefaria has at this place, if any
      var other = enLang === 'en' ? [] : ((j && j.available_versions) || []).filter(function (v) {
        return v.language === 'en' && v.versionTitle !== en.title && transLang(v.versionTitle, '') === 'en';
      }).slice(0, 3);
      return other.reduce(function (p, v) {
        return p.then(function (got) {
          if (got) return got;
          return get('?version=' + encodeURIComponent('english|' + v.versionTitle) + '&return_format=text_only').then(function (j3) {
            var w = ((j3 && j3.versions) || []).filter(function (x) { return x.text && flat(x.text); })[0];
            return w && transLang(w.versionTitle, flat(w.text)) === 'en' ? {v: w, title: w.versionTitle, licence: w.license} : null;
          }).catch(function () { return null; });
        });
      }, Promise.resolve(null)).then(function (alt) {
        if (alt) { en = alt; enLang = 'en'; }
        return [j, he, en, enLang];
      });
    }).then(function (q) {
      var j = q[0], he = q[1], en = q[2], enLang = q[3];
      var out = {enLang: enLang, ref: (j && j.ref) || ref, url: sefariaUrl(ref),
        he: he ? strip(flat(he.v.text)) : '', en: en ? strip(flat(en.v.text)) : '',
        heVersion: he ? he.title : '', enVersion: en ? en.title : '',
        heLicence: he ? (he.licence || '') : '', enLicence: en ? (en.licence || '') : ''};
      // a ref that comes back as a whole work is a failure dressed as a success (Meldar F2.0)
      if (out.he.length + out.en.length > 200000) out.error = 'Sefaria answered with far more than one passage, so this reference is not shown.';
      else if (!out.he && !out.en) out.error = 'Sefaria has no text at this reference. The number may be outside its numbering.';
      return out;
    }).catch(function () {
      return {ref: ref, url: sefariaUrl(ref), error: 'Could not reach Sefaria. This text has not been opened on this device before, so it needs a connection the first time.'};
    });
  }

  /* ── the default popup (Pearls can pass its own sheet as opts.onOpen) ────── */
  function el(doc, tag, cls, txt) { var e = doc.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function licLine(v, l) { return v ? v + ' · ' + (l && !/^unknown$/i.test(l) ? l : 'licence not stated by the source') : ''; }
  function openPopup(h) {
    var doc = document, old = doc.getElementById('pc-pop');
    if (old) old.remove();
    var wrap = el(doc, 'div'); wrap.id = 'pc-pop'; wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true');
    var card = el(doc, 'div', 'pc-card');
    var close = el(doc, 'button', 'pc-x', 'Close'); close.setAttribute('aria-label', 'Close');
    close.onclick = function () { wrap.remove(); };
    wrap.onclick = function (e) { if (e.target === wrap) wrap.remove(); };
    card.appendChild(close);
    card.appendChild(el(doc, 'div', 'pc-head', shown(h.resolved ? h.ref : h.text)));
    if (h.noVerse) card.appendChild(el(doc, 'div', 'pc-note', h.noVerseBy + ' has no comment on ' + h.noVerse + ', so this opens his comments on the whole chapter.'));
    if (h.secBy === 'vol' || h.secBy === 'chapter')
      card.appendChild(el(doc, 'div', 'pc-note', 'The siman is the author’s. The section (' + h.sec + ') is our reading of this chapter, because the citation does not name one.'));
    if (!h.resolved) {
      card.appendChild(el(doc, 'p', 'pc-why', h.why));
      if (/not on Sefaria|not in Sefaria|in Sefaria’s catalogue|without text/i.test(h.why || '')) {
        var all = el(doc, 'div', 'pc-links'), a0 = el(doc, 'a', '', 'Books not on Sefaria');
        a0.href = '#missing'; a0.onclick = function () { wrap.remove(); };
        all.appendChild(a0); card.appendChild(all);
      }
    } else {
      var body = el(doc, 'div', 'pc-body', 'Loading from Sefaria…');
      card.appendChild(body);
      body.textContent = '';
      // a comment on a verse or a folio: the passage it comments on first, then the comment
      (h.base ? [h.base, h.ref] : [h.ref]).forEach(function (ref, i, all) {
        var part = el(doc, 'div', 'pc-part', 'Loading from Sefaria…');
        if (all.length > 1) body.appendChild(el(doc, 'div', 'pc-sub', ref));
        body.appendChild(part);
        fetchSource(ref).then(function (s) {
          part.textContent = '';
          if (s.error) { part.appendChild(el(doc, 'p', 'pc-why', s.error)); return; }
          if (s.he) { var hp = el(doc, 'p', 'pc-he', s.he); hp.dir = 'rtl'; hp.lang = 'he'; part.appendChild(hp);
            part.appendChild(el(doc, 'div', 'pc-lic', licLine(s.heVersion, s.heLicence)));
            if (!s.en) part.appendChild(el(doc, 'p', 'pc-note', 'Hebrew only on Sefaria: it has no English translation of this text.')); }
          if (s.en) { var ep = el(doc, 'p', 'pc-en', s.en); ep.lang = s.enLang || 'en'; part.appendChild(ep);
            part.appendChild(el(doc, 'div', 'pc-lic', licLine(s.enVersion, s.enLicence))); }
        });
      });
      var links = el(doc, 'div', 'pc-links');
      var a1 = el(doc, 'a', '', 'Open on Sefaria'); a1.href = sefariaUrl(h.ref); a1.target = '_blank'; a1.rel = 'noopener';
      var a2 = el(doc, 'a', '', 'Open in Meldar'); a2.href = meldarUrl(h.ref); a2.target = '_blank'; a2.rel = 'noopener';
      links.appendChild(a1); if ((window.PEARLS_FEATURES || {}).meldar) links.appendChild(a2); card.appendChild(links);
    }
    wrap.appendChild(card); doc.body.appendChild(wrap);
    close.focus();
  }

  /* ── selftest: offline, on forms taken from Peninei Halakha's footnotes ───── */
  function selftest() {
    var cases = [
      // [text, page ref, expected refs in order ('' = marked but not linked)]
      ['SA 345:2 and MB 345:5', 'Peninei Halakhah, Shabbat 21', ['Shulchan Arukh, Orach Chayim 345:2', 'Mishnah Berurah 345:5']],
      ['SA 345:2', '', ['']],                                                  // no chapter, no section: not guessed
      // a commentator before a verse links the commentary; "ad loc." takes the one folio, or the citation just before it
      ['saving the best for Shabbat (Beitza 16a). Bless God every day (Tehilim 68:20). Thus Hillel (Rashi ad loc.; Ramban, Shemot 20:8)', '', ['Beitzah 16a', 'Psalms 68:20', 'Rashi on Beitzah 16a', 'Ramban on Exodus 20:8']],
      ['(Shemot 20:8; Rashi ad loc.) and (Shabbat 6a; Tosafot ad loc.)', '', ['Exodus 20:8', 'Rashi on Exodus 20:8', 'Shabbat 6a', 'Tosafot on Shabbat 6a']],
      ['(Beitza 16a) and (Shabbat 6a), and later (Rashi ad loc.)', '', ['Beitzah 16a', 'Shabbat 6a']],    // two folios: "there" is ambiguous
      ['(Tosafot Ketubot 11a; Rashi ad loc.)', '', ['Tosafot on Ketubot 11a', 'Rashi on Ketubot 11a']],   // "there" is the folio, not Tosafot
      ['Ramban, Yehoshua 1:8', '', ['Joshua 1:8']],                           // the Ramban has no commentary on Joshua
      ['(Ramban, Vayikra 17:3)', '', ['Ramban on Leviticus 17']],            // he comments on 17:2 and 17:4, not 17:3: his chapter opens
      ['(Sforno, Devarim 22:6-7)', '', ['Sforno on Deuteronomy 22:7']],       // a range opens the first verse in it that he comments on
      ['(Rashi, Devarim 2:16)', '', ['Rashi on Deuteronomy 2:16']],           // a verse he does comment on keeps its own address
      ['(ביצה טז, א). וכתב (רש"י שם; רמב"ן שמות כ, ח)', '', ['Beitzah 16a', 'Rashi on Beitzah 16a', 'Ramban on Exodus 20:8']],
      ['Rambam, Sabbath 14:1; Shabbat 6a', '', ['Mishneh Torah, Sabbath 14:1', 'Shabbat 6a']],
      ['Tosafot Beitza 22a', '', ['Tosafot on Beitzah 22a']],
      ['Tosafot Rid on Shabbat 73a', '', ['Tosafot Rid on Shabbat 73a']],
      ['(Éxodo 20:8; Deuteronômio 6:5; Psaumes 23:1)', '', ['Exodus 20:8', 'Deuteronomy 6:5', 'Psalms 23:1']],  // the AI translations' book names
      ['as it says in Exodus 20:8-11', '', ['Exodus 20:8-11']],
      ['Devarim 6:7', '', ['Deuteronomy 6:7']],
      ['see Peninei Halakha: Shabbat 21:8 below', '', ['Peninei Halakhah, Shabbat 21:8']],
      ['SA 268:1', 'Peninei Halakhah, Giyur 3', ["Shulchan Arukh, Yoreh De'ah 268:1"]],
      ['Shulḥan Arukh Ha-Rav 187:1-3', 'Peninei Halakhah, Berakhot 4', ['Shulchan Arukh HaRav, Orach Chayim 187:1-3']],
      ['SA YD 89:1', 'Peninei Halakhah, Shabbat 21', ["Shulchan Arukh, Yoreh De'ah 89:1"]],   // the citation's own section wins
      // (OC 331 has ten se'ifim on Sefaria, so these read ט; טו is past the end and is no longer linked)
      ['שו"ע או"ח שלא, ט. רמב"ם הל׳ שבת ה, ג', '',
        ['Shulchan Arukh, Orach Chayim 331:9', 'Mishneh Torah, Sabbath 5:3']],
      // works the grammar does not hold, each of which it used to misread as something that fetches clean
      ['As the Sages say (Devarim Rabba 8:1)', '', ['Devarim Rabbah 8:1']],
      ['Yerushalmi Pesachim 10:3', '', ['Jerusalem Talmud Pesachim 10:3']],            // not Mishnah Pesachim
      ['the Yerushalmi indicates (Ta’anit 1:4)', '', ['Jerusalem Talmud Taanit 1:4']],
      ['Yerushalmi, Pe’ah, chapter 2, halachah 4', '', ['Jerusalem Talmud Peah 2:4']],
      ['Zohar Bamidbar 120:2', '', ['Zohar, Bamidbar 7:65-8:73']],                   // volume III page 120b, not Numbers 120:2
      ['Zohar III 103b-104a', '', ['Zohar, Emor 43:270-44:285']],
      ['(Zohar I 219b, 62a)', '', ['Zohar, Vayechi 23:182-26:195', 'Zohar, Noach 9:56-10:63']],
      ['Zohar, parte 3, 147a-b', '', ['Zohar, Nasso 16:164-19:188']],
      ['Zohar 64a', '', ['']],                                                        // no volume
      ['Zohar III 400a', '', ['']],
      ['Yalkut Shimoni, Tehilim 795', '', ['Yalkut Shimoni on Nach 795']],             // not Psalms 795
      ['Sifrei, Re’eh §53; Avot 1:12', '', ['Sifrei Devarim 53', 'Pirkei Avot 1:12']],
      ['תוספתא יומא ד, א', '', ['Tosefta Yoma 4:1']],                                 // not Yoma 4a
      ['ירושלמי שביעית ו, א; ב"ר טז, ד', '', ['Jerusalem Talmud Sheviit 6:1', 'Bereshit Rabbah 16:4']],
      ['תנחומא כי תצא ג', '', ['Midrash Tanchuma, Ki Teitzei 3']],
      ['איכה רבה פתיחתא כד', '', []],                                                 // a petichta, not chapter 418
      // the Hebrew volumes: forms the grammar did not read, or read as something else
      ['כמו שנאמר (שמות כ, ח)', '', ['Exodus 20:8']],
      ['בע"ז כ, א', '', ['Avodah Zarah 20a']],                                         // a prefixed abbreviated tractate
      ['רמב"ם איסו"ב יא, ה', '', ['Mishneh Torah, Forbidden Intercourse 11:5']],
      ['שבלי הלקט מד', '', ['Shibbolei HaLeket 44']],
      ['תרומת הדשן פסקים קכ', '', ['Terumat HaDeshen, Part II 120']],
      ['תשב"ץ ח"ד א', '', ['']],                                                       // part IV: Sefaria has no siman form
      ['שו"ע או"ח קלה, א; ב"י יג', 'Peninei Halakhah, Kashrut 3',
        ['Shulchan Arukh, Orach Chayim 135:1', 'Beit Yosef, Orach Chayim 13']],         // the section named just before wins
      // "ibid." goes to the nearest citation before it, and is left alone when that is doubtful
      ['“He never grows faint” (Yeshayahu 40:28): “He gives strength” (ibid. 29).', '', ['Isaiah 40:28', 'Isaiah 40:29']],
      ['(Shabbat 119a). The Sages also state (ibid. 118a).', '', ['Shabbat 119a', 'Shabbat 118a']],
      ['(Shemot 13:7; ibid. 12:19; ibid.)', '', ['Exodus 13:7', 'Exodus 12:19', 'Exodus 12:19']],
      ['(Shemot 13:7; ídem 12:19; ídem)', '', ['Exodus 13:7', 'Exodus 12:19', 'Exodus 12:19']],
      ['(Shabbat 118b; ídem 119(B))', '', ['Shabbat 118b']],
      ['(SA 340:2; ibid. 5)', 'Peninei Halakhah, Shabbat 21', ["Shulchan Arukh, Orach Chayim 340:2"]],            // a bare number after the SA: siman or se'if?
      ['(Rashi on Shabbat 6a; ibid. 7a)', '', ['Shabbat 6a']],                      // after a commentator, ibid. is not the work's: left alone
      ['(Berakhot 6b; Shabbat 12a). The Rav said (see Beitza 5a (and more); ibid.)', '', ['Berakhot 6b', 'Shabbat 12a', 'Beitzah 5a', 'Beitzah 5a']],
      ['“text” (Mekhilta Yitro 3). He also says (ibid.)', '', ['']],                     // the antecedent was not a citation we could read
      ['Ramban ibid. and (Shemot 20:8)', '', ['Exodus 20:8']],
      ['(Shemot 23:20). « Tu n’y feras aucun travail » (ibid. 20, 10).', '', ['Exodus 23:20', 'Exodus 20:10']],   // French: chapter, verse
      ['(SA 365:3) et de pain (ibid. 365, 1).', 'Peninei Halakhah, Shabbat 21', ['Shulchan Arukh, Orach Chayim 365:3', 'Shulchan Arukh, Orach Chayim 365:1']],
      ['(Devarim 25:17). Souviens-toi (ibid., verset 19).', '', ['Deuteronomy 25:17', 'Deuteronomy 25:19']],       // a verse named in words
      ['(Devarim 6:5). The Sages said (ibid. in the Sifrei).', '', ['Deuteronomy 6:5']],              // it names a work of its own
      ['(Yevamot 62b). « paz » (ídem B).', '', ['Yevamot 62b']],                                       // an amud with no folio
      ['(Bereshit 12:7). Así escribió Rashi (ibid. 12:6).', '', ['Genesis 12:7']],                      // the commentator's words, not the verse
      ['(Yerushalmi Nedarim 3:9; Torah study – Peah 1:1; acts of kindness – ibid.).', '', ['Jerusalem Talmud Nedarim 3:9']],   // an unread place between
      ['כמבואר לעיל ג, ב', 'Peninei Halakhah, Kashrut 3', ['Peninei Halakhah, Kashrut 3:2']],
      // a bare number after the MB, Taz or MA is a se'if katan on the siman just cited, never a siman of its own
      ['SA 135:1; Magen Avraham 2; Taz 2; MB 3', 'Peninei Halakhah, Shabbat 21',
        ['Shulchan Arukh, Orach Chayim 135:1', 'Magen Avraham 135:2', 'Turei Zahav on Shulchan Arukh, Orach Chayim 135:2', 'Mishnah Berurah 135:3']],
      ['MB 9', '', ['']],
      ['Hagahot Beit Yosef 135:1', '', ['']],                                           // a different work
      ['(פר"ח יסה"ת ט, ג)', '', ['Peri Chadash on Mishneh Torah, Foundations of the Torah 9:3']],
      ['(פר"ח קטו, ו)', '', ['']],                                                     // on the SA: not on Sefaria
      ['שבט הלוי ד, רכה; ברכ"י רמב, כא; מנח"י א, ס', '', ['', '', '']],                 // not on Sefaria: named
      // the English and AI-translated volumes
      ['Rambam, Hilkhot Shabbat 5:3', '', ['Mishneh Torah, Sabbath 5:3']],
      ['(Shabat 75a)', '', ['Shabbat 75a']],                                                // Spanish: one b where Sefaria has two
      ['(Kidushin 30b)', '', ['Kiddushin 30b']],
      ['(Remá, Yoré Deá 150:3)', '', ["Shulchan Arukh, Yoreh De'ah 150:3"]],
      ['Hilkhot Avodá Zará 10:4', '', ['Mishneh Torah, Foreign Worship and Customs of the Nations 10:4']],   // an accent in a book name
      ["And so wrote the Or Zarua (Hilkhot Keri'at Shema 1:15)", '', []],
      ['Yad HaKetaná, Hilkhot Mezuzá 3:3', '', []],                                   // the same, with an accent in the author's name
      ['(Beitza\u00a013b)', '', ['Beitzah 13b']],                                       // a non-breaking space before the folio            // another author's Hilkhot, not the Rambam's
      ['as it says (Yehoshua 1:8); II Shmuel 7:12', '', ['Joshua 1:8', 'II Samuel 7:12']],
      ['Berachot 6a', '', ['Berakhot 6a']],                                           // a tractate spelled another way
      ['Arukh Ha-shulḥan 345:2', 'Peninei Halakhah, Shabbat 21', ['Arukh HaShulchan, Orach Chaim 345:2']],
      ['Ḥayei Adam 5:1', 'Peninei Halakhah, Kashrut 3', ['Chayei Adam 5:1']],
      ['Ḥayei Adam 5:1', 'Peninei Halakhah, Shabbat 21', ['']],                       // which of its two parts: not guessed
      ['Ḥavot Yair 184; Meshiv Davar 3:14', '', ['Havot Yair 184', '']],             // volume III has no text on Sefaria
      ["Sha'ar Ha-tziyun 3; Igrot Moshe OḤ 4:74", '', ['', '']],                     // not on Sefaria: named
      ['Peninei Halakha: Shabbat ch. 21', '', ['Peninei Halakhah, Shabbat 21:1']],
      ["Rabbeinu Yona (Sha'arei Teshuva 3:31); Rav Hai Gaon, Sha'arei Teshuva 14; Sha'arei Teshuva 63:4", '',
        ["Sha'arei Teshuvah 3:31", 'Teshuvot HaGeonim (Shaarei Teshuva) 14', '']],     // three works of one name
      // Har Bracha's own Spanish and French citation forms
      ['Talmud Babilonio Tratado de Berajot 35(A)', '', ['Berakhot 35a']],
      ['Talmud Jerosolimitano Tratado de Nedarim 9:4', '', ['Jerusalem Talmud Nedarim 9:4']],
      ['Rambám Hiljot Shejitá 11:6; Rambám Mikvaot 1:9', '', ['Mishneh Torah, Ritual Slaughter 11:6', 'Mishneh Torah, Immersion Pools 1:9']],
      ['según el Rambán (Shemot 18:1)', '', ['Ramban on Exodus 18:1']],
      ['Shulján Aruj Oraj Jaím 206:1', '', ['Shulchan Arukh, Orach Chayim 206:1']],
      ['Pninei Halajá Shabat 21:8', '', ['Peninei Halakhah, Shabbat 21:8']],
      ['Choul\u2018han \u2018Aroukh 206, 1, Michna Beroura 3', 'Peninei Halakhah, Berakhot 6',
        ['Shulchan Arukh, Orach Chayim 206:1', 'Mishnah Berurah 206:3']],
      ['\u2018Houlin 106a; Dt 8, 10', '', ['Chullin 106a', 'Deuteronomy 8:10']],
      ['Ma\u00efmonide (sur Berakhot 6, 3)', '', []],                               // his Mishnah commentary: not guessed
      ['3,648 km', '', []],                                                        // a number, not a citation
      // the checks after the grammar (fixHits), each from a ref Sefaria refused
      ['(Psalms 78:36-7)', '', ['Psalms 78:36-37']],                               // a range written short
      ['(Bereishit 2:1-3)', '', ['Genesis 2:1-3']],                                // a transliterated book keeps its range
      ['(Devarim 11:32-12:1)', '', ['Deuteronomy 11:32-12:1']],                    // a range across chapters
      ['(Kitzur Shulḥan Arukh 129:20)', 'Peninei Halakhah, Days of Awe 3', ['Kitzur Shulchan Arukh 129:20']],
      ['(SA 240:11)', "Peninei Halakhah, Simchat Habayit U'Virkhato 2", ['Shulchan Arukh, Orach Chayim 240:11']],   // EH ends at 178
      ['(SA 451:6; Taz 451:8)', 'Peninei Halakhah, Kashrut 33', ['Shulchan Arukh, Orach Chayim 451:6', 'Turei Zahav on Shulchan Arukh, Orach Chayim 451:8']],   // YD ends at 403
      ["(Peninei Halakha, Pessa'h 10:5; Souccot 4:2)", '', ['Peninei Halakhah, Pesach 10:5']],
      ["(Peninei Halakha, Ha-am Ve-ha'aretz 6:12; Shevi'it Ve-yovel 10:11)", '', ['Peninei Halakhah, The Nation and the Land 6:12']],   // a hyphen in the volume's name
      ['(Peninei Halakha, Chabbat 5:4; Peninei Halakha, Likoutim II 8:6)', '', ['Peninei Halakhah, Shabbat 5:4', 'Peninei Halakhah, Likkutim II 8:6']],
      ['(MA 306:15; Birkei Yosef ad loc. 7; MB ad loc. 33)', 'Peninei Halakhah, Shabbat 22',
        ['Magen Avraham 306:15', '', 'Mishnah Berurah 306:33']],                   // "ad loc." is the siman, not the 7
      ['(Peninei Halakha: Mo’adim 10:3; Peninei Halachah Likutim I, 4:6)', '',
        ['Peninei Halakhah, Festivals 10:3', 'Peninei Halakhah, Likkutim I 4:6']],
      ['(Peninei Halakha: Collected Essays III 6:16)', '', ['']],                  // not in Pearls, not on Sefaria
      ['(Avoda Zara 86a; Megilat Ta’anit 9:2; Yehoshua 2:44)', '', ['', '', '']]   // past the end of the work
    ];
    var pass = 0, fail = 0, failures = [];
    cases.forEach(function (k) {
      var hits = find(k[0], {ref: k[1]}), got = hits.map(function (h) { return h.ref; });
      var ok = got.length === k[2].length && got.every(function (g, i) { return g === k[2][i]; })
        && hits.every(function (h) { return k[0].slice(h.start, h.end) === h.text && h.text.length > 0; });
      if (ok) pass++; else { fail++; failures.push({text: k[0], want: k[2], got: got, spans: hits.map(function (h) { return h.text; })}); }
    });
    // the link must cover the location, not just the work's name
    var span = find('SA 345:2 and MB 345:5', {ref: 'Peninei Halakhah, Shabbat 21'}).map(function (h) { return h.text; }).join('|');
    if (span === 'SA 345:2|MB 345:5') pass++; else { fail++; failures.push({spans: span, want: 'SA 345:2|MB 345:5'}); }
    return {pass: pass, fail: fail, failures: failures};
  }

  window.PEARLS_CITE = {find: find, linkify: linkify, fetchSource: fetchSource,
    sefariaUrl: sefariaUrl, meldarUrl: meldarUrl, transLang: transLang, openPopup: openPopup, isHebrew: isHebrew, selftest: selftest,
    // every Biur HaGra place in a text, linked or not, for tools/gra_resolve.js
    rishonMap: RISHON_MAP,
    graPlaces: function (t, o) { GRA_LOG = []; try { find(t, o); return GRA_LOG; } finally { GRA_LOG = null; } },
    // the Sefaria titles of GEN_WORKS, for tools/make_cite_works.mjs
    workTitles: function () { var t = []; GEN_WORKS.forEach(function (w) { (typeof w[2] === 'string' ? [w[2]] : Object.keys(w[2]).map(function (k) { return w[2][k]; })).forEach(function (x) { t.push(x); }); }); return t; }};
})();
