// node test_cite_links.js  -> must end "cite links: 185/185"
global.window = global;
global.localStorage = {getItem: () => null, setItem() {}, removeItem() {}, key: () => null, length: 0};
require('./www/meldar-cite.js');
require('./www/zohar-daf.js');
require('./www/pearls-cite-links.js');
const r = PEARLS_CITE.selftest();
// Hebrew footnote must use the Hebrew scanner even though it starts with a digit and Latin punctuation
const he = PEARLS_CITE.find('2. שו"ע או"ח שלא, ט', {}).map(h => h.ref);
const okHe = he.length === 1 && he[0] === 'Shulchan Arukh, Orach Chayim 331:9';
if (!okHe) r.failures.push({hebrew: he});
// ibid-map.js: an entry read ahead of time by context and search is linked; the same words in another chapter are not
global.window.PEARLS_IBID_MAP = {'Peninei Halakhah, Shabbat 5': {'hemustrepeattheamidafromthebeginning|ibid5': ['Shulchan Arukh, Orach Chayim 268:5']}};
const mt = 'he must repeat the Amida from the beginning (ibid. 5).';
const m1 = PEARLS_CITE.find(mt, {ref: 'Peninei Halakhah, Shabbat 5'}).map(h => h.ref), m2 = PEARLS_CITE.find(mt, {ref: 'Peninei Halakhah, Shabbat 6'}).map(h => h.ref);
const okMap = m1.length === 1 && m1[0] === 'Shulchan Arukh, Orach Chayim 268:5' && m2.length === 0;
if (!okMap) r.failures.push({map: [m1, m2]});
// the 30 ibid. links corrected after the full check of 11 Dec 2026 (pearls-audit ibid-full-check.md), against the real map
const IBID_FIXED = [
[
"Peninei Halakhah, Zemanim 4",
"o life (Megillah 14a). This is what the Rabbis relied on when establishing Chanukah as well (Ritva, ibid.). The Chatam Sofer ",
"Ritva on Megillah 14a"
],
[
"Peninei Halakhah, Family 2",
"fulfill it is considered like one who killed his children before they were born. Rabbi Yaakov said (ibid.): “Whoever does not",
"Yevamot 63b"
],
[
"Peninei Halakhah, Kashrut 20",
"t a lung that was perforated and afterwards the hole was sealed is kosher. According to the Ramban (ibid. 76a) the reason for the",
"Chiddushei Ramban on Chullin 76a"
],
[
"Peninei Halakhah, Kashrut 36",
"eech.” So wrote the Rambam, Hilkhot Rotze’aḥ 11:6, and the Rema YD 116:5. However, the Sages added (ibid.) and warned not to ",
"Avodah Zarah 12b"
],
[
"Peninei Halakhah, Emunah Umitzvoteha 3",
"or it is forbidden to burn them, yet on the other hand it is forbidden to derive benefit from them (ibid. 11-15).",
"Mishneh Torah, Foreign Worship and Customs of the Nations 4:11-15"
],
[
"Peninei Halakhah, Emunah Umitzvoteha 20",
"permitted using them in order to settle the mind of the sick person (Rambam, Hilkhot Shabbat 19:14; ibid., Hilkhot Avoda Zara",
"Mishneh Torah, Foreign Worship and Customs of the Nations 11:11"
],
[
"Peninei Halakhah, Emunah Umitzvoteha 24",
" 11:4-5), Radak (I Shmuel 14:9) and Me’iri (Sanhedrin 68a). On the other hand, according to Rambam (ibid.), a sign concerning",
"Mishneh Torah, Foreign Worship and Customs of the Nations 11:4-5"
],
[
"Peninei Halakhah, Family 2",
"en no la cumple es considerado como quien mató a sus hijos antes de que nacieran. Rabí Yaakov dijo (ibid.): «Todo el que no s",
"Yevamot 63b"
],
[
"Peninei Halakhah, Days of Awe 10",
"uras». Otro tanto debía hacer al cambiar su vestimenta blanca por la de oro, tal como está escrito (ídem 16:23-4): «Y entrará Aharón",
"Leviticus 16:23-24"
],
[
"Peninei Halakhah, Kashrut 13",
" que el hombre es el árbol del campo- para que entre por tu causa en el asedio». El Rambán explicó (ídem) que la prohibición",
"Ramban on Deuteronomy 20:19"
],
[
"Peninei Halakhah, Family 2",
"e quem não o cumpre é considerado como quem matou seus filhos antes de nascerem. Rabi Yaakov disse (ibid.): “Todo aquele que ",
"Yevamot 63b"
],
[
"Peninei Halakhah, Giyur 4",
"juízes ordenados somente nas leis cuja necessidade é frequente (Guitin 88b). Explicaram os Tosafot (ibid., s.v. “bemilta”) qu",
"Tosafot on Gittin 88b"
],
[
"Peninei Halakhah, Giyur 8",
"mpriu com eles o preceito de peru urevu. Esta é a opinião do Rambam (Ishut 15:6), do Maguid Mishné (ibid.); do Meiri (Yevamot",
"Maggid Mishneh on Mishneh Torah, Marriage 15:6"
],
[
"Peninei Halakhah, Emunah Umitzvoteha 3",
"ardados na guenizá, pois queimá-los é proibido, e, por outro lado, é proibido tirar proveito deles (ibid. 11-15).",
"Mishneh Torah, Foreign Worship and Customs of the Nations 4:11-15"
],
[
"Peninei Halakhah, Emunah Umitzvoteha 5",
"rostrarás diante deles e não os servirás, pois Eu, HaShem teu D’us, sou um D’us zeloso…”. O Ramban (ibid.) explicou que esse ",
"Ramban on Exodus 20:2-5"
],
[
"Peninei Halakhah, Emunah Umitzvoteha 20",
" os sábios permitiram usá-los para tranquilizar o espírito do doente (Rambam, Hilchot Shabat 19:14; ibid., Hilchot Avodá Zará",
"Mishneh Torah, Foreign Worship and Customs of the Nations 11:11"
],
[
"Peninei Halakhah, Family 2",
"t considéré comme celui qui a fait mourir ses enfants avant qu’ils ne naissent. Rabbi Yaakov a dit (ibid.) : « Quiconque ne s",
"Yevamot 63b"
],
[
"Peninei Halakhah, Simchat Habayit U'Virkhato 8",
"se modifier son mazal, ou s’il ne le peut que dans des cas exceptionnels (cf. Tossephot sur Chabbat ibid. ; Ritva et Ran sur ",
"Tosafot on Shabbat 156a"
],
[
"Peninei Halakhah, Kashrut 13",
"r l’homme est-il l’arbre des champs, pour entrer devant toi dans le siège ? » Le Ramban a expliqué (ibid.) que l’interdit a é",
"Ramban on Deuteronomy 20:19"
],
[
"Peninei Halakhah, Kashrut 20",
"poumon qui a été perforé et dont la perforation s’est ensuite refermée est cacher. Selon le Ramban (ibid. 76a), la raison de la p",
"Chiddushei Ramban on Chullin 76a"
],
[
"Peninei Halakhah, Kashrut 36",
"si l’ont écrit le Rambam, Hilkhot Rotze’aḥ 11:6, et le Rema YD 116:5. Certes, nos sages ont ajouté (ibid.) et mis en garde de",
"Avodah Zarah 12b"
],
[
"Peninei Halakhah, Giyur 4",
"ges ayant reçu la semikha que dans les lois dont le besoin est fréquent (Gittin 88b) ? Les Tosafot (ibid., « Be-milta ») ont ",
"Tosafot on Gittin 88b"
],
[
"Peninei Halakhah, Giyur 8",
"r eux la mitsva de croître et multiplier. Tel est l’avis du Rambam (Ishut 15:6), du Maggid Mishneh (ibid.) ; du Méïri (Yevamo",
"Maggid Mishneh on Mishneh Torah, Marriage 15:6"
],
[
"Peninei Halakhah, Emunah Umitzvoteha 3",
" en gueniza, car il est interdit de les brûler et, d’autre part, il est interdit d’en tirer profit (ibid. 11-15).",
"Mishneh Torah, Foreign Worship and Customs of the Nations 4:11-15"
],
[
"Peninei Halakhah, Emunah Umitzvoteha 5",
"leur enseigna que l’Éternel est le Dieu des dieux, et par là ils furent sauvés. Le Malbim a ajouté (ibid. 28-41) que, puisque les f",
"Malbim on II Kings 17:28-41"
],
[
"Peninei Halakhah, Emunah Umitzvoteha 5",
"vant elles et tu ne les serviras pas, car Je suis l’Éternel ton Dieu, un Dieu jaloux… ». Le Ramban (ibid.) a expliqué que cet",
"Ramban on Exodus 20:2-5"
],
[
"Peninei Halakhah, Emunah Umitzvoteha 12",
"il y a danger à s’abstenir de boire, c’est interdit. Ainsi ont écrit le Rashba et le Nimukei Yosef (ibid.). Ainsi a écrit le ",
"Rashba on Avodah Zarah 12a"
],
[
"Peninei Halakhah, Emunah Umitzvoteha 13",
"e est la source ? – Rabbi ‘Hanin a dit : Ne vous tournez pas de votre propre esprit ». Les Tosafot (ibid. « Vediokni ») ont o",
"Tosafot on Shabbat 149a"
],
[
"Peninei Halakhah, Emunah Umitzvoteha 16",
" de moi et le lion te frappera ; il s’en alla d’auprès de lui, et le lion le trouva et le frappa » (ibid. 20:35-36 ; Kli Yakar de Lani",
"I Kings 20:35-36"
],
[
"Peninei Halakhah, Emunah Umitzvoteha 24",
"a Zara 11:4-5), du Radak (Shmuel I 14:9) et du Méïri (Sanhedrin 68a). En revanche, selon le Rambam (ibid.), même un signe pou",
"Mishneh Torah, Foreign Worship and Customs of the Nations 11:4-5"
]
];
require('./www/ibid-map.js');
const fixBad = IBID_FIXED.filter(([chap, text, ref]) => !PEARLS_CITE.find(text, {ref: chap}).some(h => h.ibid && h.ref === ref));
const okFix = fixBad.length === 0;
if (!okFix) r.failures.push({ibidFixed: fixBad.map(x => x[0] + ' -> ' + x[2])});
global.window.PEARLS_IBID_MAP = undefined;
// Peninei Halakha pointing inside itself: [text, page, [link text -> target (#note)]]. Notes run through the chapter.
const has = (vol, c, s) => vol !== 'Berakhot' || (c <= 18 && (!s || s <= 14));   // Berakhot has 18 chapters
const XREF = [
  ['(SA 213:2-3; and see below 3, note 4, regarding one who spoke; and below 12:7).', 'Peninei Halakhah, Berakhot 1',
    ['see below 3, note 4 -> Berakhot 3:1#4', 'below 12:7 -> Berakhot 12:7']],
  ['see above, ch. 3, end of n. 1; above, section 5; (see above n.3); as I wrote above (ch. 9 n. 7), and', 'Peninei Halakhah, Berakhot 7',
    ['see above, ch. 3, end of n. 1 -> Berakhot 3:1#1', 'above, section 5 -> Berakhot 7:5', 'see above n.3 -> Berakhot 7:1#3', 'ch. 9 n. 7 -> Berakhot 9:1#7']],
  ['(see 14:5 above and 28:8 below; n. 11 above)', 'Peninei Halakhah, Shabbat 17', ['14:5 above -> Shabbat 14:5', '28:8 below -> Shabbat 28:8', 'n. 11 above -> Shabbat 17:1#11']],
  ['(see above 8.13); about 3.5 kilos above 2.5 kilos', 'Peninei Halakhah, Zemanim 9', ['see above 8.13 -> Zemanim 8:13']],
  ['(see above 8.13)', 'Peninei Halakhah, Shabbat 9', []],                           // dotted chapter.section is the Zemanim English's form only
  ['as explained below in chapter 7. And below 40:2 and above 2 and below, 19:20', 'Peninei Halakhah, Berakhot 3',
    ['below in chapter 7 -> Berakhot 7:1']],                                          // no chapter 40, a bare 2, no section 20: not linked
  ['ver más adelante capítulo 2 incisos 10 y 11; más arriba 3, nota 4; (arriba halajá 5); arriba 9', 'Peninei Halakhah, Shabbat 1',
    ['ver más adelante capítulo 2 incisos 10 -> Shabbat 2:10', 'más arriba 3, nota 4 -> Shabbat 3:1#4', 'arriba halajá 5 -> Shabbat 1:5']],
  ['(cf. ci-dessus chap. 1 § 16 ; plus haut 3:2, note 5) ; ci-dessus, paragraphe 2 ; plus haut, fin de la note 4', 'Peninei Halakhah, Shabbat 5',
    ['cf. ci-dessus chap. 1 § 16 -> Shabbat 1:16', 'plus haut 3:2, note 5 -> Shabbat 3:2#5', 'ci-dessus, paragraphe 2 -> Shabbat 5:2', 'plus haut, fin de la note 4 -> Shabbat 5:1#4']],
  ['Ver acima, 1, nota 8; (acima, halachá 3); abaixo, 2:4; acima, 2', 'Peninei Halakhah, Giyur 3',
    ['Ver acima, 1, nota 8 -> Giyur 1:1#8', 'acima, halachá 3 -> Giyur 3:3', 'abaixo, 2:4 -> Giyur 2:4']],
  ['נחשבת הפסק (לעיל הערה 13). וראו להלן ג, הערה 4 ועוד לעיל בהלכה ג וגם להלן פרק טו', 'Peninei Halakhah, Berakhot 1',
    ['לעיל הערה 13 -> Berakhot 1:1#13', 'וראו להלן ג, הערה 4 -> Berakhot 3:1#4', 'לעיל בהלכה ג -> Berakhot 1:3', 'להלן פרק טו -> Berakhot 15:1']],
  ['see below 3, note 4', '', []]                                                      // no page: nothing to point inside
];
const xrBad = XREF.filter(([text, page, want]) => {
  const got = PEARLS_CITE.find(text, {ref: page, phHas: has}).filter(h => h.internal)
    .map(h => h.text + ' -> ' + h.ref.replace('Peninei Halakhah, ', '') + (h.note ? '#' + h.note : ''));
  if (JSON.stringify(got) === JSON.stringify(want)) return false;
  r.failures.push({xref: text, want, got}); return true;
});
// works the grammar does not know, linked by their own Sefaria shape (sweep of 16 Dec 2026); [text, refs] in every language
const WORKS = [
 ['(Maharal, Netiv Ha-avoda 16)', ["Netivot Olam, Netiv Ha'Avodah 16"]],
 ['(Maharal, Netiv HaAvodá cap. 4)', ["Netivot Olam, Netiv Ha'Avodah 4"]],
 ['(עי\' מהר"ל נתיב העבודה טז)', ["Netivot Olam, Netiv Ha'Avodah 16"]],
 ['Sefer Ha-ikkarim 4:1', ['Sefer HaIkkarim, Maamar 4 1']],
 ['(Nefesh Ha-ḥayim 1:12)', ['Nefesh HaChayim, Gate I 12']],
 ['(נפש החיים ג, יב)', ['Nefesh HaChayim, Gate III 12']],
 ['(Sefer Jasidim 770)', ['Sefer Chasidim 770']],
 ['Halakhot Ketanot 2:163', ['Halakhot Ketanot, Part II 163']],
 ['(Ha-elef Lekha Shlomo OḤ 93)', ['HaElef Lekha Shlomo, Orach Chayim 93']],
 ['Shabbat Ha-Aretz, Kuntres Aḥaron 9', ['Shabbat HaAretz, Kuntres Acharon 9']],
 ['(Shulḥan Arukh Ha-Rav, Hilkhot Talmud Torah 1:5)', ['Hilkhot Talmud Torah 1:5']],
 ['(Avkat Rokhel (siman 26))', ['Avkat Rokhel 26']],
 ['Megilla 23b and Sofrim 10:7', ['Megillah 23b', 'Tractate Soferim 10:7']],
 ['(Kin’at Soferim 118)', []],
 ['(Divrei Sofrim 14)', []],
 ['(Tiferet Yisrael 40)', []],
 ['(Maharal, Tiferet Yisrael ch. 40)', ['Tiferet Yisrael 40']],
 ['(Mahari Bruna 5)', []],
 // the name-blind audit of 16 Dec 2026: a Mishnah, Tosefta or Yerushalmi in any form, and the places no name rule caught
 ['the Mishna (Eduyot 5:6)', ['Mishnah Eduyot 5:6']],
 ['(Michna Edouyot 5:6)', ['Mishnah Eduyot 5:6']],
 ['(Mishná Pe’a 1:1-2)', ['Mishnah Peah 1:1-2']],
 ['(Mishna, Ohalot 2:3)', ['Mishnah Oholot 2:3']],
 ['Rash and Ra’av commentaries on the Mishna Shabbat 2:1', ['Mishnah Shabbat 2:1']],
 ['(במשנה עדויות ה, ו)', ['Mishnah Eduyot 5:6']],
 ['(הכסף משנה ס"ת י, א)', []],
 ['Talmud de Jerusalém (Shabat 1:4)', ['Jerusalem Talmud Shabbat 1:4']],
 ['Jerusalem Talmud (Yerushalmi Berakhot 4:4)', ['Jerusalem Talmud Berakhot 4:4']],
 ['(Tossefta Shabat 8:11)', ['Tosefta Shabbat 8:11']],
 ['(MT, Laws of Ḥametz and Matza 1:4)', ['Mishneh Torah, Leavened and Unleavened Bread 1:4']],
 ['(Rambám (Tefilá 7:9); Leyes del Sefer Torá 7:1)', ['Mishneh Torah, Prayer and the Priestly Blessing 7:9', 'Mishneh Torah, Tefillin, Mezuzah and the Torah Scroll 7:1']],
 ['(see M.B. 489:5 and Sh.A., O.C. 489:7)', ['Mishnah Berurah 489:5', 'Shulchan Arukh, Orach Chayim 489:7']],
 ['(sa oĥ 696:3; mb 551:6; bhl 551:2)', ['Shulchan Arukh, Orach Chayim 696:3', 'Mishnah Berurah 551:6', 'Beur Halakha 551:2']],
 ['(הרמב"ם (מלכים ח, י); רמב"ם (מאכ"א ז, ה))', ['Mishneh Torah, Kings and Wars 8:10', 'Mishneh Torah, Forbidden Foods 7:5']],
 ['הרמב"ם בהל\' עבדים ח, ט. ובהל\' ע"ז י, ד', ['Mishneh Torah, Slaves 8:9', 'Mishneh Torah, Foreign Worship and Customs of the Nations 10:4']],
 ['(שו"ע הרב הל\' ת"ת א, ה)', []],
 ['אבל בשו"ע (רא, ג) לא; ערוה"ש (טו, י); ובאו"ה קכח, לה', ['Shulchan Arukh, Orach Chayim 201:3', 'Arukh HaShulchan, Orach Chaim 15:10', 'Beur Halakha 128:35']],
 ['(ברא"ר א, א; במדב"ר ח, ב)', ['Bereshit Rabbah 1:1', 'Bamidbar Rabbah 8:2']],
];
// a book Sefaria does not have is said so in one plain sentence, never in the grammar's working notes
const WHY = [['(Az Nidberu 6:48)', 'Az Nidberu is not on Sefaria, so this is not linked.'],
 ['(Igrot Moshe OḤ 1:168)', 'Igrot Moshe is not on Sefaria, so this is not linked.'],
 ['(Rambam 4:11)', 'This citation does not say which book of the Mishneh Torah, so it is not linked.']];
let worksBad = WORKS.filter(([t, want]) => JSON.stringify(PEARLS_CITE.find(t, {ref: 'Peninei Halakhah, Shabbat 1'}).filter(h => h.resolved).map(h => h.ref)) !== JSON.stringify(want));
WHY.forEach(([t, want]) => { const h = PEARLS_CITE.find(t, {ref: 'Peninei Halakhah, Shabbat 1'})[0]; if (!h || h.why !== want) worksBad.push([t + ' (why: ' + (h && h.why) + ')', []]); });
const okWorks = worksBad.length === 0;
if (!okWorks) r.failures.push({works: worksBad.map(([t]) => t + ' -> ' + JSON.stringify(PEARLS_CITE.find(t, {ref: 'Peninei Halakhah, Shabbat 1'}).map(h => h.ref)))});
// Rav Pe'alim with the volume first (21-02 "II, Oraḥ Ḥayim 6"; "Rav Pe’alim 2, Yoreh De’ah 36", 21-07; "(4, Yoreh De’ah 32)", 21-08; es/pt/fr forms)
const RP = [['(Rav Pe’alim 2, Yoreh De’ah 36). Refrigeration', 'Responsa Rav Pealim, Volume II, Yoreh Deah 36'],
 ['Rav Pe’alim (4, Yoreh De’ah 32) he forbade', 'Responsa Rav Pealim, Volume IV, Yoreh Deah 32'],
 ['Rav Pe’alim (4, YD 32) proibiu', 'Responsa Rav Pealim, Volume IV, Yoreh Deah 32'],
 ['Rav Pe’alim II, YD 36). Les', 'Responsa Rav Pealim, Volume II, Yoreh Deah 36'],
 ['(Rav Pe’alim, vol. 2, YD 36). Câmaras', 'Responsa Rav Pealim, Volume II, Yoreh Deah 36'],
 ['Rav Pe’alim II, Oraḥ Ḥayim 6); and some', 'Responsa Rav Pealim, Volume II, Orach Chayim 6'],   // 21-02
 ['depósito (Rav Pealim II YD 36). La', 'Responsa Rav Pealim, Volume II, Yoreh Deah 36'],   // es 21-07, no comma
 ['Rav Pe’alim (3, Ḥoshen Mishpat 2)', '']];   // Choshen Mishpat is only in volume IV
const rpBad = RP.filter(([t, want]) => (PEARLS_CITE.find(t, {id: '21-07'}).filter(h => h.resolved).map(h => h.ref)[0] || '') !== want);
const okRp = rpBad.length === 0;
if (!okRp) r.failures.push({ravPealim: rpBad.map(([t]) => t)});
// the Rosh, the Rashba and the Gra (rishonim(): explicit forms, and the Gra's numbers read against the passage in RISHON_MAP)
const RS = [['Rosh (Beitza 2:17)', '', 'Rosh on Beitzah 2:17'],
 ['רא"ש ב"מ ז, ו', '', 'Rosh on Bava Metzia 7:6'],
 ['Responsa Rosh 2:4', '', 'Teshuvot HaRosh 2:4'],
 ['(שו"ת הרא"ש טז, א)', '', 'Teshuvot HaRosh 16:1'],
 ['רא"ש לנדרים לח, א', '', 'Nedarim 38a'],   // the Rosh on the tractate just named: the folio is the link
 ['Rashba 1:413', '', 'Teshuvot haRashba part I 413'],
 ['Rashba 51b', '20-11', 'Rashba on Avodah Zarah 51b'],
 ['(Vilna Gaon, Bi’ur Ha-Gra, YD 331:52)', '17-07', "Beur HaGra on Shulchan Arukh, Yoreh De'ah 331:52"],   // his se'if katan
 ['(MA 629:9; Pri Megadim, Eshel Avraham, ad loc. 9; Bi’ur Ha-Gra ad loc. 11; MB ad loc. 25)', '13-02', 'Beur HaGra on Shulchan Arukh, Orach Chayim 629:7:1'],
 ['(Levush 73:2; Gra 8)', '17-22', "Beur HaGra on Shulchan Arukh, Yoreh De'ah 73:8"],   // the siman from the Levush beside him
 ['(SA 141:8), for in this manner too it is fit (Shakh 36; Gra 39; Ḥakham Tzvi 60)', '20-15', ''],   // not read: stays plain
 ['the Rashba (1:192) and', '10-02', '', 'Rashba (1:192)', 'Of part I of the Rashba’s responsa, Sefaria has only a few, not this one, so it is not linked.']];
const rsBad = RS.filter(([t, id, want, mark, why]) => {
  const hs = PEARLS_CITE.find(t, id ? {id} : {}), got = hs.filter(h => h.resolved && /Rosh|Rashba|Gra|Talmud|Nedarim/.test(h.work + h.ref)).map(h => h.ref)[0] || '';
  if (got !== want) return true;
  if (mark) { const h = hs.find(x => x.text === mark); return !h || h.why !== why; }
  return false;
});
if (rsBad.length) r.failures.push({rishonim: rsBad.map(([t]) => t + ' -> ' + JSON.stringify(PEARLS_CITE.find(t, {}).map(h => [h.text, h.ref || h.why])))});
// the place in brackets after a name: a se'if katan, a siman, a responsum or "ibid." (05-06, 05-07)
const PREF = id => 'Peninei Halakhah, ' + ({'05': 'Zemanim', '20': 'The Nation and the Land'})[id.slice(0, 2)] + ' ' + +id.slice(3);
const PAREN = [
 ['as the Magen Avraham (564:2) and Mishnah Berurah (6) write. Kaf HaChayim (10) cites several Acharonim', '05-07', ['Magen Avraham 564:2', 'Mishnah Berurah 564:6', 'Kaf HaChaim 564:10']],
 ['The Taz (sec. 549), however, dismisses his words, as does the Bi’ur Halachah (ibid.), based on the Ritva', '05-06', ['Turei Zahav on Shulchan Arukh, Orach Chayim 549', 'Beur Halakha 549']],
 ['so wrote the Tur (siman 270) and the Rivash (387).', '05-01', ['Tur, Orach Chayim 270', 'Teshuvot HaRivash 387']],
 ['Choul’han ‘Aroukh (252, 5) et Michna Beroura (272, 23)', '05-01', ['Shulchan Arukh, Orach Chayim 252:5', 'Mishnah Berurah 272:23']],
 ['therefore it is fitting (MB 426:11). Nonetheless, the Mishnah Berurah (ibid.) and other Acharonim', '05-10', ['Mishnah Berurah 426:11', 'Mishnah Berurah 426:11']],
 ['see Responsa Maharil (196) and She’iltot (165).', '20-01', ['Teshuvot Maharil 196', "Sheiltot d'Rav Achai Gaon 165"]],
 ['the Netziv, She’iltot 147, and Responsa Maharil HaChadashot 6', '20-01', []],   // his commentary on them; the New Responsa are another book
 ['The Taz (2) agrees.', '05-07', []]];   // no siman before it: stays plain
const parBad = PAREN.filter(([t, id, want]) => JSON.stringify(PEARLS_CITE.find(t, {id, ref: PREF(id)}).filter(h => h.resolved).map(h => h.ref)) !== JSON.stringify(want));
if (parBad.length) r.failures.push({paren: parBad.map(([t, id]) => t.slice(0, 60) + ' -> ' + JSON.stringify(PEARLS_CITE.find(t, {id, ref: PREF(id)}).filter(h => h.resolved).map(h => h.ref)))});
// responsa by volume (C1, audit of 20 Dec 2026): each volume opens that volume, checked against Sefaria's text
const RESP = [['Tashbetz 1:21', 'Sefer HaTashbetz, Part I 21'], ['Tashbetz (2:271)', 'Sefer HaTashbetz, Part II 271'], ['Tashbetz 3:179', 'Sefer HaTashbetz, Part III 179'],
 ['Maharsham 1:197', 'Teshuvot Maharsham Volume I 197'], ['Maharsham 2:184', 'Teshuvot Maharsham Volume II 184'], ['Maharsham 3:337', 'Teshuvot Maharsham Volume III 337'],
 ['Melamed Le-ho’il 1:33', "Melamed Leho'il Part I 33"], ['Melamed Le-ho’il 2:32', "Melamed Leho'il Part II 32"], ['Melamed Le-ho’il 3:8', "Melamed Leho'il Part III 8"],
 ['She’ilat Ya’avetz 1:67', 'Sheilat Yaavetz, Volume I 67'], ['She’ilat Ya’avetz 2:5', 'Sheilat Yaavetz, Volume II 5'],
 ['Meshiv Davar 1:26', 'Teshuvot Meshiv Davar, Volume I 26'], ['Meshiv Davar 2:31', 'Teshuvot Meshiv Davar, Volume II 31'],
 ['Rashba 4:278', 'Teshuvot haRashba part IV 278']];
const respBad = RESP.filter(([t, want]) => (PEARLS_CITE.find(t, {}).filter(h => h.resolved).map(h => h.ref)[0] || '') !== want);
if (respBad.length) r.failures.push({responsa: respBad.map(([t]) => t + ' -> ' + JSON.stringify(PEARLS_CITE.find(t, {}).map(h => h.ref || h.why)))});
// the audit of 20 Dec 2026 (C3–C9): Hebrew work (section n, n), Spanish Tur sections, transliterated Tanakh, other
// spellings, the Noda Bi-Yehuda by edition, the Maharik, a Rambam range, the Ritva, Tosafot and Tosafot HaRosh on a folio,
// Torat HaBayit; every target read against Sefaria's text
const AUD = [['כמבואר בשולחן ערוך (יו"ד שעב, א; שסט, א)', '', ["Shulchan Arukh, Yoreh De'ah 372:1", "Shulchan Arukh, Yoreh De'ah 369:1"]],
 ['כמבואר בשולחן ערוך (חו"מ קסג, א)', '', ['Shulchan Arukh, Choshen Mishpat 163:1']],
 ['(Tur Ioré Deá 87)', '', ["Tur, Yoreh De'ah 87"]],
 ['(Vayikrá 19:18; Ishaiahu 58:13; Yéhezkel 44:22; Melajim I 8:2; Shemuel II 6:14; Dvarim 6:7)', '',
  ['Leviticus 19:18', 'Isaiah 58:13', 'Ezekiel 44:22', 'I Kings 8:2', 'II Samuel 6:14', 'Deuteronomy 6:7']],
 ['(Kohelet Rabá 1:4; Vayikrá Rabá 34:3)', '', ['Kohelet Rabbah 1:4', 'Vayikra Rabbah 34:3']],
 ['(Zohar Bemidbar 120:2)', '', ['Zohar, Bamidbar 7:65-8:73']],   // the Zohar's page, not Numbers 120
 ['(Pitchei Teshuvá YD 179:3)', '', ["Pitchei Teshuva on Shulchan Arukh, Yoreh De'ah 179:3"]],
 ['Noda Bi-Yehuda (parte 2, YD 210)', '', ['Noda BiYehudah II, Yoreh Deah 210']],
 ['Noda Bi-Yehuda (Kamma YD 46)', '', ['Noda BiYehudah I, Yoreh Deah 46']],
 ['(Noda BiYehudá, YD, Segunda Edição, 180)', '', ['Noda BiYehudah II, Yoreh Deah 180']],
 ['(Maharik, Shoresh 88)', '', ['Teshuvot Maharik 88']],
 ['(Maharik 148)', '', ['Teshuvot Maharik 148']],
 ['(Maharik 177)', '', []],   // Sefaria's numbering runs two behind from about 150
 ['(Rambam, Laws of Shabbat 12:1-4)', '', ['Mishneh Torah, Sabbath 12:1-4']],
 ['(רמב"ם שבת יב, א-ד)', '', ['Mishneh Torah, Sabbath 12:1-4']],
 ['(Ritva, Pesaḥim 25a)', '', ['Ritva on Pesachim 25a']],
 ['(Tosafot (Yevamot 103a, «Vehá»)', '', ['Tosafot on Yevamot 103a']],
 ['(Tosafot HaRosh (Nidá 20a)', '', ['Tosafot HaRosh on Niddah 20a']],
 ['(Torat Ha-bayit He-arokh 4:1)', '', ['Torat HaBayit HaAroch, The Fourth House, The First Gate']],
 ['(Torat Ha-bayit Ha-katzar 3:7)', '', ['Torat HaBayit HaKatzar, The Third House, The Seventh Gate']],
 // the Hebrew names the Portuguese translations use (22 Dec 2026), and ranges with a long dash
 ['(Yoná 1:3; Eichá 3:23; Tsefania 3:9; Zecharia 14:9; Nechemia 8:5; Nachum 1:2)', '', ['Jonah 1:3', 'Lamentations 3:23', 'Zephaniah 3:9', 'Zechariah 14:9', 'Nehemiah 8:5', 'Nahum 1:2']],
 ['(II Melachim 23:3; I Shmuel 2:3; II Divrei HaYamim 20:3)', '', ['II Kings 23:3', 'I Samuel 2:3', 'II Chronicles 20:3']],
 ['(Hilchot Melachim 5:1)', '', ['Mishneh Torah, Kings and Wars 5:1']],   // the Rambam's laws, not the book of Kings
 ['(Benei Yoná 2:3; Rabenu Yoná 3:2)', '', []],                            // authors, not the prophet
 ['(Devarim 11:31–12:1; Devarim 1:1 – 6:9)', '', ['Deuteronomy 11:31-12:1', 'Deuteronomy 1:1-6:9']],
 ['(II Divrei HaYamim 20)', '', []],                                       // the grammar's ref has no such title on Sefaria
 ['(Torat Ha-bayit 4:1)', '', []]];   // long or short: not said
const AUD_WHY = [['(Shmirat Shabat Kehiljatá 42:1)', 'Shmirat Shabat Kehiljatá is not on Sefaria, so this is not linked.'],
 ['(SSK ch. 42)', 'Shemirat Shabbat Ke-Hilkhata is not on Sefaria, so this is not linked.'],
 ['(Maamar Mordechai 1:2)', 'Maamar Mordechai is not on Sefaria, so this is not linked.'],
 ['(Asé Lejá Rav 1:2)', 'Asé Lejá Rav is not on Sefaria, so this is not linked.'],
 ['(Igrot Moshé Oraj Jaím 4:74)', 'Igrot Moshé is not on Sefaria, so this is not linked.']];
const audBad = AUD.filter(([t, id, want]) => JSON.stringify(PEARLS_CITE.find(t, id ? {id} : {}).filter(h => h.resolved).map(h => h.ref)) !== JSON.stringify(want))
  .concat(AUD_WHY.filter(([t, want]) => { const h = PEARLS_CITE.find(t, {})[0]; return !h || h.why !== want; }));
if (audBad.length) r.failures.push({audit: audBad.map(([t]) => t + ' -> ' + JSON.stringify(PEARLS_CITE.find(t, {}).map(h => h.ref || h.why)))});
// no name may be declared twice in the module's scope: with var the later one silently wins everywhere (C1, C8)
const src = require('fs').readFileSync(__dirname + '/www/pearls-cite-links.js', 'utf8'), names = {}, dupes = [];
src.split('\n').forEach(l => { const m = /^  (?:var|function) ([A-Za-z_$][\w$]*)/.exec(l); if (m) { if (names[m[1]]) dupes.push(m[1]); names[m[1]] = 1; } });
src.split('\n').forEach(l => { const m = /^  var ([A-Za-z_$][\w$]* = [^;]*?(?:, ([A-Za-z_$][\w$]*) = ))/.exec(l); if (m && m[2]) { if (names[m[2]] && !dupes.includes(m[2])) dupes.push(m[2]); names[m[2]] = 1; } });
if (dupes.length) r.failures.push({declaredTwice: dupes});
// the notes read in the interface language, book names too (ui-words.js, ui-lang.js)
global.document = {documentElement: {classList: {toggle() {}}, lang: 'en', setAttribute() {}, getAttribute() { return null; }}, body: null, addEventListener() {}, querySelectorAll() { return []; }};
require('./www/ui-words.js'); require('./www/ui-lang.js');
const UI = [['es', 'licence not stated by the source', 'licencia no indicada por la fuente'],
 ['he', 'licence not stated by the source', 'הרישיון לא צוין במקור'],
 ['pt', 'Sefaria has no English translation of this text. The one it has is in French.', 'O Sefaria não tem tradução para o inglês deste texto. A que ele tem está em francês.'],
 ['fr', 'Sefaria has no English translation of this text. The one it has is in French.', 'Sefaria n’a pas de traduction anglaise de ce texte. Celle qu’il propose est en français.'],
 ['he', 'Igrot Moshe is not on Sefaria, so this is not linked.', 'אגרות משה אינו בספריא, ולכן אין קישור.'],
 ['he', 'Sefaria has Biur HaGra, but Pearls cannot point to this place in it yet, so it is not linked.', 'בספריא יש את ביאור הגר״א, אבל Pearls עדיין לא יכול להצביע על המקום הזה, ולכן אין קישור.'],
 ['he', 'Sefaria has parts I and IV–VII of the Rashba’s responsa, not part III, so this is not linked.', 'בספריא יש את חלקים א ו־ד–ז של שו״ת הרשב״א, ולא את חלק ג, ולכן אין לזה קישור.'],
 ['he', 'Sefaria’s Rashba on Avodah Zarah has nothing on 52b, so it is not linked.', 'בחידושי הרשב״א על מסכת עבודה זרה שבספריא אין דבר על דף נ״ב ע״ב, ולכן אין לו קישור.'],
 ['es', 'Of part I of the Rashba’s responsa, Sefaria has only a few, not this one, so it is not linked.', 'De la parte I de las respuestas del Rashbá, Sefaria solo tiene unas pocas, y no esta, por eso no tiene enlace.']];
const uiBad = UI.filter(([l, en, want]) => { window.PEARLS_UI.set(l); const got = window.PEARLS_UI.t(en); window.PEARLS_UI.set('en'); return got !== want; });
if (uiBad.length) r.failures.push({uiNotes: uiBad.map(([l, en]) => { window.PEARLS_UI.set(l); const g = window.PEARLS_UI.t(en); window.PEARLS_UI.set('en'); return l + ': ' + g; })});
const pass = r.pass + (okHe ? 1 : 0) + (okMap ? 1 : 0) + (okFix ? 1 : 0) + (okWorks ? 1 : 0) + (okRp ? 1 : 0) + XREF.length - xrBad.length + RS.length - rsBad.length + PAREN.length - parBad.length + UI.length - uiBad.length + RESP.length - respBad.length + AUD.length + AUD_WHY.length - audBad.length + (dupes.length ? 0 : 1),
  total = r.pass + r.fail + 5 + XREF.length + RS.length + PAREN.length + UI.length + RESP.length + AUD.length + AUD_WHY.length + 1;
if (r.failures.length) console.log(JSON.stringify(r.failures, null, 1));
console.log('cite links: ' + pass + '/' + total);
process.exit(pass === total ? 0 : 1);
