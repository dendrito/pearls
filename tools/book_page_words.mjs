// The words of the page for each book (/read/<lang>/<book>/, 24 Dec 2026), used by tools/make_chapter_pages.mjs, so a
// search for "peninei halakha shabbat" has one page to find. Nothing here teaches halakha: a book's introduction is one
// sentence naming its subject and a few of its own chapter titles (Har Bracha's conditions: no halakhic content of ours).
// The subject may carry one other spelling people type (hilchot Shabbat); never a list of spellings.
// The names themselves are the app's (PH_VOL_XL in www/data.js); G is only for a <title>, where people's spelling helps.

const and = { en: " and ", es: " y ", pt: " e ", fr: " et ", he: " ו" };
/* "a; b; c" -> "a, b and c" in the page's language */
export const list = (lang, s, max = 99) => { const a = s.split("; ").slice(0, max), z = a.pop(); return a.length ? a.join(", ") + (lang === "es" && /^h?i(?!e)/i.test(z) ? " e " : and[lang]) + z : z; };

/* Other spellings of the series' name that people type into Google (Curió, 24 Dec 2026). Pearls itself always writes "Peninei Halakha";
   these stand in one small line at the foot of the /read pages and in their data for search engines (alternateName). They are
   never hidden text, which Google's spam policy forbids and can remove a site for. */
const ALSO = { en: ["Peninei Halacha", "Pninei Halacha"], es: ["Peninei Halajá", "Pninei Halajá", "Peninei Halacha"], pt: ["Peninei Halachá", "Pninei Halachá", "Peninei Halacha"],
  fr: ["Peninei Halacha", "Pniné Halakha", "Pniné Halacha"], he: [] };
const ALSO_SAY = { en: ["Also spelled ", " or "], es: ["También se escribe ", " o "], pt: ["Também se escreve ", " ou "], fr: ["S’écrit aussi ", " ou "] };
export const alsoLine = lang => { const a = ALSO[lang], w = ALSO_SAY[lang]; return a.length ? `<p class="credit">${w[0]}${a.slice(0, -1).join(", ")}${w[1]}${a.at(-1)}.</p>` : ""; };
export const alsoNames = (lang, tail = "") => ALSO[lang].length ? { alternateName: ALSO[lang].map(n => n + tail) } : {};

export const BOOK = {
  en: { in: "in English", h: "Peninei Halakha: ", about: (n, s, l) => `<i>Peninei Halakha ${n}</i> is Rabbi Eliezer Melamed’s book of halakha (halacha, Jewish law) on ${s}. Its subjects include ${l}.`,
    desc: (g, l) => `Peninei Halakha ${g} in English, by Rabbi Eliezer Melamed: ${l}.`, free: "Free to read and listen in Pearls.",
    open: "Open this book in Pearls", ch: "The chapters", others: "More books of Peninei Halakha", langs: "This book in other languages", onph: "This book on ph.yhb.org.il", all: "All the books",
    mixed: "Har Bracha’s official translation, licensed CC BY 4.0. The chapters marked “AI translation” are translated by AI from the Hebrew.",
    older: (x, only) => `Har Bracha has replaced this book with a newer one, ${x}${only ? ", which is only in Hebrew for now" : ""}. This is the older version.`,
    olderSome: (x, only) => `Har Bracha has rewritten chapters 1 to 3 in a newer book, ${x}${only ? ", which is only in Hebrew for now" : ""}. Here you can read the older version.` },
  es: { in: "en español", h: "Peninei Halakha: ", about: (n, s, l) => `<i>Peninei Halakha ${n}</i> es el libro de halajá (ley judía) del Rav Eliezer Melamed sobre ${s}. Entre sus temas están: ${l}.`,
    desc: (g, l) => `Peninei Halakha ${g} en español, del Rav Eliezer Melamed: ${l}.`, free: "Para leer y escuchar gratis en Pearls.",
    open: "Abrir este libro en Pearls", ch: "Los capítulos", others: "Más libros de Peninei Halakha", langs: "Este libro en otros idiomas", onph: "Este libro en ph.yhb.org.il", all: "Todos los libros",
    mixed: "Traducción oficial de Har Bracha, con licencia CC BY 4.0. Los capítulos marcados «Traducción con IA» están traducidos con IA a partir del hebreo.",
    older: (x, only) => `Har Bracha ha reemplazado este libro por uno más nuevo, ${x}${only ? ", que por ahora solo está en hebreo" : ""}. Esta es la versión anterior.`,
    olderSome: (x, only) => `Har Bracha ha reescrito los capítulos 1 a 3 en un libro más nuevo, ${x}${only ? ", que por ahora solo está en hebreo" : ""}. Aquí está la versión anterior de esos capítulos.` },
  pt: { in: "em português", h: "Peninei Halakha: ", about: (n, s, l) => `<i>Peninei Halakha ${n}</i> é o livro de halachá (lei judaica) do Rav Eliezer Melamed sobre ${s}. Entre os temas estão: ${l}.`,
    desc: (g, l) => `Peninei Halakha ${g} em português, do Rav Eliezer Melamed: ${l}.`, free: "Para ler e ouvir de graça no Pearls.",
    open: "Abrir este livro no Pearls", ch: "Os capítulos", others: "Mais livros de Peninei Halakha", langs: "Este livro em outros idiomas", onph: "Este livro em ph.yhb.org.il", all: "Todos os livros",
    mixed: "",
    older: (x, only) => `A Har Bracha substituiu este livro por um mais novo, ${x}${only ? ", que por enquanto só existe em hebraico" : ""}. Esta é a versão anterior.`,
    olderSome: (x, only) => `A Har Bracha reescreveu os capítulos 1 a 3 em um livro mais novo, ${x}${only ? ", que por enquanto só existe em hebraico" : ""}. Aqui você lê a versão anterior.` },
  fr: { in: "en français", h: "Peninei Halakha : ", about: (n, s, l) => `<i>Peninei Halakha ${n}</i> est le livre de halakha (loi juive) du Rav Eliézer Melamed sur ${s}. Parmi ses sujets : ${l}.`,
    desc: (g, l) => `Peninei Halakha ${g} en français, du Rav Eliézer Melamed : ${l}.`, free: "À lire et à écouter gratuitement dans Pearls.",
    open: "Ouvrir ce livre dans Pearls", ch: "Les chapitres", others: "Autres livres de Peninei Halakha", langs: "Ce livre dans d’autres langues", onph: "Ce livre sur ph.yhb.org.il", all: "Tous les livres",
    mixed: "Traduction officielle de Har Bracha, sous licence CC BY 4.0. Les chapitres marqués « Traduction par IA » sont traduits par IA à partir de l’hébreu.",
    older: (x, only) => `Har Bracha a remplacé ce livre par un autre, plus récent, ${x}${only ? ", qui n’existe pour l’instant qu’en hébreu" : ""}. Ceci est l’ancienne version.`,
    olderSome: (x, only) => `Har Bracha a réécrit les chapitres 1 à 3 dans un livre plus récent, ${x}${only ? ", qui n’existe pour l’instant qu’en hébreu" : ""}. Vous lisez ici l’ancienne version.` },
  he: { in: "", h: "פניני הלכה: ", about: (n, s, l) => `<i>פניני הלכה ${n}</i> הוא ספרו של הרב אליעזר מלמד על ${s}. בין הנושאים: ${l}.`,
    desc: (g, l) => `פניני הלכה ${g} מאת הרב אליעזר מלמד: ${l}.`, free: "לקריאה ולהאזנה בחינם ב־Pearls.",
    open: "לפתיחת הספר ב־Pearls", ch: "הפרקים", others: "ספרים נוספים של פניני הלכה", langs: "הספר הזה בשפות אחרות", onph: "הספר באתר פניני הלכה", all: "כל הספרים",
    mixed: "", he: "הטקסט המקורי בעברית, של הרב אליעזר מלמד.", older: () => "", olderSome: () => "" }
};

/* the name in a <title> where it differs from the app's: the spelling people type (Curió, 24 Dec 2026) */
export const G = {
  en: { "04": "Pesach", "06": "The Nation and the Land", 14: "Simchat Habayit", 21: "Hafetzei Kodesh" },
  es: {},
  pt: { "01": "Shabbat" },
  fr: { "04": "Pessah", 14: "Simhat Habayit", 16: "Cheviit", 18: "Taharat Hamichpaha", 21: "Hafetsé Kodech" },
  he: { 17: "כשרות" }
};

/* book -> language -> [what it is about, a few of its chapters' subjects] */
export const ABOUT = {
  "01": {
    en: ["the laws of Shabbat (hilchot Shabbat)", "lighting candles; Kiddush; Havdala; cooking; electricity; muktzeh; children; eruvin"],
    es: ["las leyes de Shabat (hiljot Shabat)", "el encendido de las velas; el Kidush; la Havdalá; cocinar; la electricidad; muktzé; eruvín"],
    pt: ["as leis do Shabat (hilchot Shabbat)", "o acendimento das velas; o Kidush; a Havdalá; cozinhar; a eletricidade; muktsé; eruvin"],
    fr: ["les lois du Chabbat (hilkhot Chabbat)", "l’allumage des veilleuses; le Qidouch; la Havdala; la cuisson; l’électricité; le mouqtsé; l’érouv"],
    he: ["הלכות שבת", "הדלקת נרות; קידוש; הבדלה; בישול; חשמל; מוקצה; עירובין"] },
  "02": {
    en: ["the laws of prayer (hilchot tefilla)", "the minyan; the morning blessings; Keriat Shema; the Amidah; Kaddish; Torah reading; Minchah; Ma’ariv"],
    es: ["las leyes de la oración (hiljot tefilá)", "el minián; las bendiciones matinales; el Shemá; la Amidá; el Kadish; la lectura de la Torá; Minjá; Arvit"],
    pt: ["as leis da oração (hilchot tefilá)", "o minián; as bênçãos da manhã; o Shemá; a Amidá; o Kadish; a leitura da Torá; Minchá; Maariv"],
    fr: ["les lois de la prière (hilkhot téfila)", "le minyan; les bénédictions du matin; le Chéma; la ‘Amida; le Qaddich; la lecture de la Torah; Min’ha; Arvit"],
    he: ["הלכות תפילה", "המניין; ברכות השחר; קריאת שמע; תפילת עמידה; קדיש; קריאת התורה; מנחה; מעריב"] },
  "03": {
    en: ["the laws of women’s prayer", "the mitzva of prayer for women; the morning blessings; the Amida; the Shema; praying with a minyan; Kiddush"],
    es: ["las leyes de la oración de la mujer", "el precepto de rezar; las bendiciones matinales; la Amidá; el Shemá; el rezo con minián; el Kidush en Shabat"],
    pt: ["as leis da oração da mulher", "a mitsvá da tefilá para as mulheres; as bênçãos da manhã; a Amidá; o Shemá; a oração com minián; o Kidush no Shabat"],
    fr: ["les lois de la prière des femmes", "la mitsva de la prière; les bénédictions du matin; la ‘Amida; le Chéma; la prière en minyan; le Qidouch de Chabbat"],
    he: ["הלכות תפילת נשים", "מצוות תפילה לנשים; ברכות השחר; תפילת עמידה; קריאת שמע; תפילה במניין; קידוש בשבת"] },
  "04": {
    en: ["the laws of Pesaḥ (Pesach, Passover)", "searching for ḥametz; selling ḥametz; kitniyot; kashering the kitchen; matza; the Hagada; the Seder night"],
    es: ["las leyes de Pesaj", "la búsqueda del jametz; la venta del jametz; kitniot; la kasherización de la cocina; la matzá; la Hagadá; la noche del Seder"],
    pt: ["as leis de Pessach (a Páscoa judaica)", "a verificação do chamets; a venda do chamets; as leguminosas; a casherização da cozinha; a matsá; a Hagadá; a noite do Seder"],
    fr: ["les lois de Pessa‘h (Pessah, la Pâque juive)", "la recherche du ‘hamets; la vente du ‘hamets; les kitniot; la cachérisation de la cuisine; la matsa; la Haggada; la soirée du séder"],
    he: ["הלכות פסח", "בדיקת חמץ; מכירת חמץ; קטניות; הכשרת המטבח; מצה; ההגדה; ליל הסדר"] },
  "05": {
    en: ["special times in the Jewish year", "Rosh Ḥodesh; counting the Omer; Yom Ha-atzma’ut; the fasts; Tish’a B’Av; Ḥanuka; Purim"],
    es: ["las fechas especiales del año judío", "Rosh Jodesh; el conteo del Omer; Yom Haatzmaut; los ayunos; el 9 de Av; Janucá; Purim"],
    pt: ["as datas especiais do ano judaico", "Rosh Chodesh; a contagem do Ômer; Yom Haatsmaut; os jejuns; Tishá BeAv; Chanucá; Purim"],
    fr: ["les temps particuliers de l’année juive", "Roch ‘hodech; le compte de l’omer; Yom Ha’atsmaout; les jeûnes; le 9 av; ‘Hanouka; Pourim"],
    he: ["זמנים מיוחדים בשנה היהודית", "ראש חודש; ספירת העומר; יום העצמאות; הצומות; תשעה באב; חנוכה; פורים"] },
  "06": {
    en: ["the people of Israel and the land of Israel", "settling the land; the army and war; the state; mutual responsibility; remembering the Temple"],
    es: ["el pueblo de Israel y la tierra de Israel", "el asentamiento de la tierra; el ejército y la guerra; el Estado; la garantía mutua; el recuerdo del Templo"],
    pt: ["o povo de Israel e a terra de Israel", "o povoamento da terra; o exército e a guerra; o Estado; a responsabilidade mútua; a lembrança do Templo"],
    fr: ["le peuple d’Israël et la terre d’Israël", "le peuplement de la terre; l’armée et la guerre; l’État; la responsabilité mutuelle; le souvenir du Temple"] },
  "07": {
    en: ["Torah study and the kohanim", "the laws of Torah study; education for Torah; upholding Torah; kohanim"],
    es: ["el estudio de la Torá y los cohanim", "las leyes del estudio de la Torá; la educación para la Torá; el mantenimiento de la Torá; los cohanim"],
    pt: ["o estudo da Torá e os cohanim", "as halachot do estudo da Torá; a educação para a Torá; o cumprimento da Torá; os cohanim"],
    fr: ["l’étude de la Torah et les cohanim", "les lois de l’étude de la Torah; l’éducation à la Torah; l’accomplissement de la Torah; les cohanim"],
    he: ["דיני כהנים", "קדושת הכהן; המצווה לכבד כהן; כהנים ולויים תומכי לחימה"] },
  "08": {
    en: ["how people treat one another and on saving life", "telling the truth; theft; lending; tzedaka; hospitality; careful driving; organ transplants; caring for the dying"],
    es: ["las relaciones entre las personas y el cuidado de la vida", "decir la verdad; el robo; el préstamo; la tzedaká; la hospitalidad; la conducción cuidadosa; el trasplante de órganos"],
    pt: ["as relações entre as pessoas e o cuidado com a vida", "dizer a verdade; o furto; o empréstimo; a tsedacá; a hospitalidade; a direção cuidadosa; o transplante de órgãos"],
    fr: ["les relations entre les personnes et la préservation de la vie", "dire la vérité; le vol; le prêt; la tsédaqa; l’hospitalité; la conduite prudente; la greffe d’organes"],
    he: ["דינים שבין אדם לחבירו ושמירת הנפש", "אמירת אמת; גניבה; הלוואה; צדקה; הכנסת אורחים; נהיגה זהירה; השתלת איברים"] },
  10: {
    en: ["the laws of berakhot (blessings, brachot)", "washing hands for a meal; Birkat Ha-mazon; zimun; the berakhot over wine and fruit; Birkat Ha-gomel; the Traveler’s Prayer"],
    es: ["las leyes de las bendiciones (berajot)", "el lavado de manos para la comida; Birkat Hamazón; el zimún; la bendición del vino; la bendición de los frutos; la plegaria del viajero"],
    pt: ["as leis das bênçãos (berachot)", "Netilat Yadayim para a refeição; Bircat Hamazon; o zimun; a bênção do vinho; a bênção dos frutos; Tefilat HaDerech"],
    fr: ["les lois des bénédictions (berakhot)", "l’ablution des mains avant le repas; Birkat hamazon; le zimoun; la bénédiction du vin; la bénédiction des fruits; la prière du voyageur"],
    he: ["הלכות ברכות", "נטילת ידיים לסעודה; ברכת המזון; זימון; ברכת היין; ברכת הפירות; ברכת הגומל; תפילת הדרך"] },
  11: {
    en: ["the laws of family life", "honoring parents; marriage; the wedding; brit mila; redemption of the firstborn; mourning"],
    es: ["las leyes de la vida familiar", "honrar a los padres; el matrimonio; la boda; el brit milá; el pidión bejorot; el duelo"],
    pt: ["as leis da vida em família", "honrar os pais; o casamento; o brit milá; o resgate dos primogênitos; o luto"],
    fr: ["les lois de la vie de famille", "le respect des parents; le mariage; la brit mila; le rachat des premiers-nés; le deuil"],
    he: ["הלכות משפחה", "כיבוד הורים; נישואין; החתונה ומנהגיה; ברית מילה; פדיון בכורות; אבלות"] },
  12: {
    en: ["the laws of the festivals (Yom Tov)", "cooking and fire on Yom Tov; eruv tavshilin; the second day of Yom Tov; Ḥol Ha-mo’ed; Shavu’ot"],
    es: ["las leyes de las festividades (Yom Tov)", "las labores de los alimentos; el fuego y la electricidad; eruv tavshilín; el segundo día festivo; Jol HaMo’ed; Shavu’ot"],
    pt: ["as leis das festas (Yom Tov)", "as melachot dos alimentos; o fogo e a eletricidade; eruv tavshilin; o segundo dia festivo; Chol Hamoed; Shavuot"],
    fr: ["les lois des fêtes (Yom tov)", "les travaux relatifs aux aliments; le feu et l’électricité; l’érouv tavchilin; le second jour de fête; ‘Hol hamo’ed; Chavou’ot"],
    he: ["הלכות המועדים", "מלאכות המאכלים; הבערה וחשמל; עירוב תבשילין; יום טוב שני; חול המועד; חג השבועות"] },
  13: {
    en: ["the laws of Sukkot", "building and dwelling in the sukka; the four species; taking the lulav; Hoshana Rabba; Simḥat Torah"],
    es: ["las leyes de Sucot", "la sucá; las cuatro especies; el lulav; Hoshaná Rabá; Sheminí Atzeret; Hakhel"],
    pt: ["as leis de Sucot", "a sucá; as quatro espécies; o lulav; Hoshaná Rabá; Shemini Atsêret; Hakhel"],
    fr: ["les lois de Souccot", "la souka; les quatre espèces; le loulav; Hocha’na rabba; Chemini ‘atséret; le Haqhel"],
    he: ["הלכות סוכות", "הסוכה; ארבעת המינים; נטילת לולב; הושענא רבה; שמיני עצרת; הקהל"] },
  14: {
    en: ["marital life", "the mitzva of ona; sanctity and intention; having children; infertility"],
    es: ["la vida conyugal", "el precepto de oná; santidad e intención; tener hijos; la esterilidad"],
    pt: ["a vida conjugal", "a mitsvá de oná; santidade e intenção; ter filhos; a esterilidade"],
    fr: ["la vie conjugale", "la mitsva de ‘ona; la sainteté et l’intention; avoir des enfants; la stérilité"],
    he: ["חיי הנישואין", "מצוות עונה; קדושה וכוונה; פרו ורבו; קשיים ועקרות"] },
  15: {
    en: ["the Days of Awe (Yamim Nora’im, the High Holidays)", "Seliḥot; Rosh Ha-shana; the shofar; the Ten Days of Repentance; Yom Kippur; the fast"],
    es: ["los Yamim Noraim (las Altas Fiestas)", "Selijot; Rosh HaShaná; el shofar; los diez días de teshuvá; Yom Kipur; el ayuno"],
    pt: ["os Yamim Noraim (as Grandes Festas)", "Selichot; Rosh Hashaná; o shofar; os Dez Dias de Teshuvá; Yom Kipur; o jejum"],
    fr: ["les Jours redoutables (Yamim Noraïm)", "les Seli’hot; Roch hachana; le chofar; les dix jours de pénitence; Yom Kipour; le jeûne"],
    he: ["הלכות הימים הנוראים", "סליחות; ראש השנה; מצוות השופר; עשרת ימי תשובה; יום הכיפורים; התענית"] },
  16: {
    en: ["the sabbatical year (Shevi’it, shemitta) and the Yovel", "resting the land; the fruit of Shevi’it; the release of debts; the heter mekhira; otzar beit din"],
    es: ["el año sabático (Sheviit, shemitá) y el Yovel", "el descanso de la tierra; los frutos de la Sheviit; la remisión de las deudas; el heter hamejirá; otzar beit din"],
    pt: ["o ano sabático (Sheviit, shemitá) e o Yovel", "o descanso da terra; os frutos da Sheviit; a remissão das dívidas; o heter mechirá; o otsar bet din"],
    fr: ["l’année sabbatique (Chévi‘it, chemita) et le Yovel", "le repos de la terre; les fruits de la Chévi‘it; la remise des dettes; le permis de vente; l’otsar beit din"],
    he: ["הלכות שביעית (שמיטה) ויובל", "מצוות השביתה; פירות השביעית; שמיטת כספים; היתר המכירה; אוצר בית דין"] },
  17: {
    en: ["the laws of kashrut (keeping kosher)", "ḥalla; terumot and ma’asrot; eating meat; meat and milk; food of non-Jews; immersing vessels; kashering the kitchen"],
    es: ["las leyes de la kashrut (comida kosher)", "la jalá; las ofrendas y los diezmos; comer carne; la carne con leche; la inmersión de utensilios; la kasherización de la cocina"],
    pt: ["as leis da kashrut (comida casher, kosher)", "a chalá; terumot e dízimos; comer carne; carne com leite; a imersão de utensílios; tornar casher a cozinha"],
    fr: ["les lois de la cacheroute (nourriture cachère)", "la ‘hala; les teroumot et ma’asserot; la viande; la viande avec le lait; l’immersion des ustensiles; la cachérisation de la cuisine"],
    he: ["הלכות כשרות", "חלה; תרומות ומעשרות; אכילת בשר; בשר בחלב; טבילת כלים; הכשרת כלים ומטבח"] },
  18: {
    en: ["the laws of family purity (taharat ha-mishpaḥa, nidda)", "the prohibitions of distancing; the seven clean days; immersion; the bride; the woman after childbirth; mikva’ot"],
    es: ["las leyes de la pureza familiar (taharat hamishpajá)", "las prohibiciones de alejamiento; los siete días limpios; la inmersión; la novia; la parturienta; las mikvaot"],
    pt: ["as leis da pureza familiar (taharat hamishpachá)", "as proibições de afastamento; os sete dias limpos; a imersão; a noiva; a parturiente; os mikvaot"],
    fr: ["les lois de la pureté familiale (taharat hamichpa‘ha)", "les interdits d’éloignement; les sept jours propres; l’immersion; la fiancée; l’accouchée; les miqvaot"],
    he: ["הלכות טהרת המשפחה", "איסורי הרחקה; שבעה נקיים; טבילת טהרה; כלה; יולדת; מקוואות"] },
  19: {
    en: ["the laws of conversion (giyur)", "righteous converts; the beit din; conversion in practice; the conversion of minors; the status of the convert"],
    es: ["las leyes de la conversión (guiur)", "los guerei tzédek; el beit din; el guiur en la práctica; la conversión de menores; el estatus del prosélito"],
    pt: ["as leis da conversão (guiur)", "os convertidos sinceros; o tribunal; a conversão na prática; a conversão de menores; o estatuto do guer"],
    fr: ["les lois de la conversion (guiyour)", "les prosélytes justes; le beit din; la conversion en pratique; la conversion des enfants; le statut du converti"],
    he: ["הלכות גיור", "גרי הצדק; בית הדין; הגיור למעשה; גיור קטנים; מעמד הגר"] },
  20: {
    en: ["emuna (faith) and its mitzvot", "idolatry; other religions; prophecy; nature and miracle; sorcery; astrology; the evil eye; dreams"],
    es: ["la emuná (la fe) y sus preceptos", "la idolatría; las otras religiones; la profecía; naturaleza y milagro; la hechicería; la astrología; el mal de ojo; los sueños"],
    pt: ["a emuná (a fé) e suas mitsvot", "a idolatria; as outras religiões; a profecia; natureza e milagre; a feitiçaria; a astrologia; o mau-olhado; os sonhos"],
    fr: ["la émouna (la foi) et ses mitsvot", "l’idolâtrie; les autres religions; la prophétie; nature et miracle; la sorcellerie; l’astrologie; le mauvais œil; les rêves"],
    he: ["האמונה ומצוותיה", "עבודה זרה; דתות אחרות; נבואה; טבע ונס; כישוף; אסטרולוגיה; עין הרע; חלומות"] },
  21: {
    en: ["sacred objects", "tzitzit; tefillin; the kippa; mezuza; writing a Torah scroll; sacred books; the synagogue; the Torah reading"],
    es: ["los objetos sagrados", "tzitzit; tefilín; la kipá; la mezuzá; la escritura de la Torá; los libros sagrados; la sinagoga; la lectura de la Torá"],
    pt: ["os objetos sagrados", "tsitsit; tefilin; a kipá; a mezuzá; escrever a Torá; os livros sagrados; a sinagoga; a leitura da Torá"],
    fr: ["les objets sacrés", "les tsitsit; les téfilines; la kippa; la mézouza; l’écriture de la Torah; les livres sacrés; la synagogue; la lecture de la Torah"],
    he: ["חפצי קודש", "ציצית; תפילין; כיפה; מזוזה; כתיבת התורה; ספרי קודש; בית הכנסת; קריאת התורה"] },
  22: {
    he: ["תלמוד תורה, עם ישראל וארץ ישראל", "תורה ומדע; חינוך הילדים לתורה; מצוות יישוב הארץ; גבולות הארץ; צבא ומלחמה; הלכות מדינה"] }
};

/* Har Bracha's own page for the book, checked 24 Dec 2026: in the page's language where they have the book in it, else the
   Hebrew. A book with none (06, taken off their site) gets the site itself. */
const HE = { "01": "שבת", "02": "תפילה", "03": "תפילת-נשים", "04": "פסח", "05": "זמנים", "07": "ליקוטים-א", "08": "ליקוטים-ב", 10: "ברכות", 11: "משפחה", 12: "מועדים", 13: "סוכות", 14: "שמחת-הבית-וברכתו",
  15: "ימים-נוראים", 16: "שביעית-ויובל", 17: "כשרות-א-הצומח-והחי", 18: "טהרת-המשפחה", 19: "גיור", 20: "אמונה-ומצוותיה", 21: "21", 22: "22" };
const own = (s, odd = {}) => Object.assign(Object.fromEntries(s.split(" ").map(b => [b, b])), odd);
const CAT = { en: own("01 03 12 13 14 15", { "02": "tefila", "04": "pesah", "05": "zemanim" }), es: own("01 03 04 05 10 12 13 14 15 17 18", { "02": "tefila-plegaria" }), fr: own("01 02 03 04 05 10 12 13 14 15") };
export const phBook = (book, lang) => (CAT[lang] || {})[book] ? `https://ph.yhb.org.il/${lang}/category/${CAT[lang][book]}/` : HE[book] ? `https://ph.yhb.org.il/category/${encodeURI(HE[book])}/` : "https://ph.yhb.org.il/";
