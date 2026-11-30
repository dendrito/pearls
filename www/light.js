/* How to light the ḥanukiya (2.9): a small teaching card for Home (before and during Ḥanuka), the Ḥanuka chapters and #light.
   Pick a night (1-8) and the drawing (covers.js) sets tonight's lights out from the right, lights the shamash, holds for the
   berakhot, then carries the shamash to the newest light (the leftmost) and on to the right, with each light's place in the
   order on a numbered disc. One caption line follows the drawing; each step links to the Peninei Halakha section it comes from.
   The rulings are Peninei Halakha's (Zemanim 12-13). Where Rav Ovadia Yosef's school is cited it is Halacha Yomit (which
   follows his rulings), restated in our own words and linked, never quoted. Anything those sections don't say is marked †.
   The card speaks English, Spanish, Portuguese or French (the reading language); the three translations are AI and say so.
   app.js renders it (PEARLS_LIGHT.html) and starts the captions (PEARLS_LIGHT.run); nothing here is stored. */
(() => {
const NB = " ";   // French puts a no-break space before : and ;
/* the steps, in the order the drawing does them. src: [chapter of Zemanim, section] */
const STEPS = [
  { id: "place", src: [[12, 12]] },
  { id: "shamash", src: [[12, 11]], mark: true },
  { id: "bless", src: [[12, 5]] },
  { id: "first", src: [[12, 12]] },
  { id: "right", src: [[12, 12], [12, 5]], from: 2 },
  { id: "back", src: [[12, 11]] }
];
const BEFORE = [{ id: "what", src: [[12, 7]] }, { id: "when", src: [[13, 4]] }, { id: "where", src: [[13, 1], [13, 2]] }, { id: "who", src: [[12, 3], [12, 4]] }];
/* Halacha Yomit articles (halachayomit.co.il), each restated in the text, not quoted */
const HY = id => `https://halachayomit.co.il/en/ReadHalacha.aspx?HalachaID=${id}`;
const HY_LINKS = [["oil", 2330], ["order", 2329], ["who", 5187], ["time", 1695], ["women", 1692]];

const S = {
  en: {
    eyebrow: "How to light the ḥanukiya", night: "Night", show: "Show me", nightAria: n => `Night ${n}`,
    tonight: n => `Night ${n}: ${n} light${n > 1 ? "s" : ""} and the shamash${n > 1 ? ", lit from the newest, on the left, to the right" : ""}`,
    step: {
      place: "Set out tonight's lights: a cup of olive oil with a wick for each. The first night's stands on the far right; each night, add one to its left.",
      shamash: "Light the shamash, the helper light. It stands apart and higher, so it isn't counted with the lights.",
      bless: n => `Say the ${n === 1 ? "three" : "two"} berakhot below. Then light, without talking in between.`,
      first: "Light the newest light first: the one on the left. Stand on the left, so it's the nearest.",
      right: "Move right, one light at a time. Let each flame take hold of the wick before the next.",
      back: "Put the shamash back in its place, apart from the lights."
    },
    cap: { place: "Set out the lights, from the right", shamash: "Light the shamash", bless: "Say the berakhot",
      first: "Start with the newest light, on the left", right: "Move right", back: "Put the shamash back" },
    halalu: "After the first light it is customary to say Ha-nerot halalu, while lighting the rest or once you finish.",
    before: "Before you start", what: "What to light", when: "When",
    whatT: "Olive oil with a wick is best: its light is clear and it recalls the miracle of the oil. Any oil and wick that will burn for half an hour is valid, and so are candles.", where: "Where", who: "Who",
    whenT: "At nightfall (tzeit ha-kokhavim), about 20 minutes after sunset in Israel.",
    whereT: "At the front door, on the left as you come in, or in a window facing the street.",
    whoT: "Sephardim: one person lights for the whole home. Ashkenazim: everyone lights their own, a little apart.",
    bless: "The berakhot", bless3: "Tonight: all three.", bless2: "Tonight: the first two. She-heḥeyanu is said on the first night only.",
    only1: "First night only",
    nusach: "Sephardim end the first berakha lehadlik ner Ḥanuka, as the Shulḥan Arukh writes (676:1); Ashkenazim say ner shel Ḥanuka.",
    ovadia: "Rav Ovadia Yosef",
    ovadiaT: "Halacha Yomit, which follows Rav Ovadia Yosef's rulings, gives the same order: one person lights for the home, the berakhot first (She-heḥeyanu on the first night only), the newest light first, each flame lit well. It prefers olive oil with cotton wicks; wax candles are valid when oil is costly. It puts nightfall at about 15 minutes after sunset. Women are obligated too; when the husband lights, his wife and daughters are included.",
    hy: { oil: "Oil and wicks", order: "The order of lighting", who: "Who lights", time: "The time to light", women: "Women" },
    mark: "† Lighting the shamash first and lighting the others with it is the usual practice; the sections linked here don't spell that order out.",
    foot: "A short guide drawn from Peninei Halakha, not Rabbi Melamed's own words. Tap a section to read him.",
    ai: "", src: (v, ch, s) => `${v} ${ch}:${s}`, srcAria: (v, ch, s) => `Read Peninei Halakha, ${v} ${ch}:${s}`
  },
  es: {
    eyebrow: "Cómo encender la janukiá", night: "Noche", show: "Muéstramelo", nightAria: n => `Noche ${n}`,
    tonight: n => `Noche ${n}: ${n} ${n > 1 ? "luces" : "luz"} y el shamash${n > 1 ? ", encendidas desde la nueva, a la izquierda, hacia la derecha" : ""}`,
    step: {
      place: "Coloca las luces de esta noche: un vaso de aceite de oliva con mecha para cada una. La de la primera noche va a la derecha del todo; cada noche se añade una a su izquierda.",
      shamash: "Enciende el shamash, la luz auxiliar. Está aparte y más alto, para que no se cuente con las luces.",
      bless: n => `Di las ${n === 1 ? "tres" : "dos"} bendiciones de abajo. Luego enciende, sin hablar entre medio.`,
      first: "Enciende primero la luz nueva: la de la izquierda. Ponte a la izquierda, para que sea la más cercana.",
      right: "Avanza hacia la derecha, luz por luz. Deja que cada llama prenda bien la mecha antes de la siguiente.",
      back: "Devuelve el shamash a su sitio, aparte de las luces."
    },
    cap: { place: "Coloca las luces, desde la derecha", shamash: "Enciende el shamash", bless: "Di las bendiciones",
      first: "Empieza por la luz nueva, a la izquierda", right: "Avanza hacia la derecha", back: "Devuelve el shamash" },
    halalu: "Tras la primera luz se acostumbra decir Hanerot Halalu, mientras enciendes las demás o al terminar.",
    before: "Antes de empezar", what: "Con qué encender", when: "Cuándo", where: "Dónde", who: "Quién",
    whenT: "Al anochecer (tzet hakojavim), unos 20 minutos después de la puesta del sol en Israel.",
    whereT: "En la puerta de casa, a la izquierda al entrar, o en una ventana que dé a la calle.",
    whoT: "Sefaradíes: una persona enciende por toda la casa. Ashkenazíes: cada uno enciende las suyas, un poco separadas.",
    bless: "Las bendiciones", bless3: "Esta noche: las tres.", bless2: "Esta noche: las dos primeras. Shehejeyanu se dice solo la primera noche.",
    only1: "Solo la primera noche",
    nusach: "Los sefaradíes terminan la primera bendición lehadlik ner Janucá, como escribe el Shulján Aruj (676:1); los ashkenazíes dicen ner shel Janucá.",
    ovadia: "Rav Ovadia Yosef",
    ovadiaT: "Halacha Yomit, que sigue las decisiones de Rav Ovadia Yosef, da el mismo orden: una persona enciende por la casa, primero las bendiciones (Shehejeyanu solo la primera noche), primero la luz nueva y cada llama bien encendida. Prefiere aceite de oliva con mechas de algodón; las velas de cera son válidas cuando el aceite es caro. Sitúa el anochecer unos 15 minutos después de la puesta del sol. Las mujeres también están obligadas; cuando el marido enciende, su esposa y sus hijas quedan incluidas.",
    whatT: "Lo mejor es aceite de oliva con mecha: su luz es clara y recuerda el milagro del aceite. Cualquier aceite y mecha que ardan media hora son válidos, y también las velas.",
    hy: { oil: "Aceite y mechas", order: "El orden del encendido", who: "Quién enciende", time: "La hora de encender", women: "Las mujeres" },
    mark: "† Encender primero el shamash y encender con él las demás es la práctica habitual; las secciones enlazadas aquí no detallan ese orden.",
    foot: "Una guía breve basada en Peninei Halakha; no son palabras del propio Rav Melamed. Toca una sección para leerlo.",
    ai: "Guía traducida por IA.", src: (v, ch, s) => `${v} ${ch}:${s}`, srcAria: (v, ch, s) => `Leer Peninei Halakha, ${v} ${ch}:${s}`
  },
  pt: {
    eyebrow: "Como acender a chanukiá", night: "Noite", show: "Mostre-me", nightAria: n => `Noite ${n}`,
    tonight: n => `Noite ${n}: ${n} ${n > 1 ? "luzes" : "luz"} e o shamash${n > 1 ? ", acesas da nova, à esquerda, para a direita" : ""}`,
    step: {
      place: "Coloque as luzes desta noite: um copinho de azeite com pavio para cada uma. A da primeira noite fica na ponta direita; a cada noite, acrescente uma à esquerda dela.",
      shamash: "Acenda o shamash, a luz auxiliar. Ele fica à parte e mais alto, para não ser contado com as luzes.",
      bless: n => `Diga as ${n === 1 ? "três" : "duas"} bênçãos abaixo. Depois acenda, sem falar no meio.`,
      first: "Acenda primeiro a luz nova: a da esquerda. Fique do lado esquerdo, para que ela seja a mais próxima.",
      right: "Siga para a direita, uma luz de cada vez. Deixe cada chama pegar bem no pavio antes da próxima.",
      back: "Coloque o shamash de volta no lugar, separado das luzes."
    },
    cap: { place: "Coloque as luzes, a partir da direita", shamash: "Acenda o shamash", bless: "Diga as bênçãos",
      first: "Comece pela luz nova, à esquerda", right: "Siga para a direita", back: "Coloque o shamash de volta" },
    halalu: "Depois da primeira luz, costuma-se dizer Hanerot Halalu, enquanto se acendem as outras ou ao terminar.",
    before: "Antes de começar", what: "Com o que acender", when: "Quando", where: "Onde", who: "Quem",
    whenT: "Ao anoitecer (tset hacochavim), cerca de 20 minutos após o pôr do sol em Israel.",
    whereT: "Na porta de casa, à esquerda de quem entra, ou em uma janela voltada para a rua.",
    whoT: "Sefaradim: uma pessoa acende por toda a casa. Ashkenazim: cada um acende as suas, um pouco separadas.",
    bless: "As bênçãos", bless3: "Esta noite: as três.", bless2: "Esta noite: as duas primeiras. Shehecheyanu só se diz na primeira noite.",
    only1: "Só na primeira noite",
    nusach: "Os sefaradim terminam a primeira bênção com lehadlik ner Chanucá, como escreve o Shulchan Aruch (676:1); os ashkenazim dizem ner shel Chanucá.",
    ovadia: "Rav Ovadia Yosef",
    ovadiaT: "O Halacha Yomit, que segue as decisões do Rav Ovadia Yosef, dá a mesma ordem: uma pessoa acende pela casa, primeiro as bênçãos (Shehecheyanu só na primeira noite), primeiro a luz nova e cada chama bem acesa. Prefere azeite de oliva com pavios de algodão; velas de cera são válidas quando o azeite é caro. Situa o anoitecer cerca de 15 minutos após o pôr do sol. As mulheres também são obrigadas; quando o marido acende, a esposa e as filhas estão incluídas.",
    whatT: "O melhor é azeite de oliva com pavio: sua luz é clara e lembra o milagre do azeite. Qualquer óleo e pavio que queimem meia hora são válidos, e também as velas.",
    hy: { oil: "Azeite e pavios", order: "A ordem do acendimento", who: "Quem acende", time: "A hora de acender", women: "As mulheres" },
    mark: "† Acender primeiro o shamash e acender as outras com ele é a prática comum; as seções indicadas aqui não detalham essa ordem.",
    foot: "Um guia breve baseado no Peninei Halakha; não são palavras do próprio Rav Melamed. Toque em uma seção para lê-lo.",
    ai: "Guia traduzido por IA.", src: (v, ch, s) => `${v} ${ch}:${s}`, srcAria: (v, ch, s) => `Ler Peninei Halakha, ${v} ${ch}:${s}`
  },
  fr: {
    eyebrow: "Comment allumer la ‘hanoukia", night: "Soir", show: "Montrez-moi", nightAria: n => `Soir ${n}`,
    tonight: n => `Soir ${n}${NB}: ${n} lumière${n > 1 ? "s" : ""} et le chamach${n > 1 ? ", allumées de la nouvelle, à gauche, vers la droite" : ""}`,
    step: {
      place: `Disposez les lumières de ce soir${NB}: un godet d’huile d’olive avec une mèche pour chacune. Celle du premier soir se place tout à droite${NB}; chaque soir, on en ajoute une à sa gauche.`,
      shamash: "Allumez le chamach, la lumière auxiliaire. Il est placé à part et plus haut, pour ne pas être compté avec les lumières.",
      bless: n => `Dites les ${n === 1 ? "trois" : "deux"} bénédictions ci-dessous. Puis allumez, sans parler entre les deux.`,
      first: `Allumez d’abord la nouvelle lumière${NB}: celle de gauche. Placez-vous à gauche, pour qu’elle soit la plus proche.`,
      right: "Avancez vers la droite, une lumière à la fois. Laissez chaque flamme bien prendre la mèche avant la suivante.",
      back: "Reposez le chamach à sa place, à l’écart des lumières."
    },
    cap: { place: "Disposez les lumières, depuis la droite", shamash: "Allumez le chamach", bless: "Dites les bénédictions",
      first: "Commencez par la nouvelle lumière, à gauche", right: "Avancez vers la droite", back: "Reposez le chamach" },
    halalu: "Après la première lumière, on a coutume de dire Hanérot halalou, en allumant les autres ou une fois fini.",
    before: "Avant de commencer", what: "Avec quoi allumer", when: "Quand", where: "Où", who: "Qui",
    whenT: "À la tombée de la nuit (tsét hakokhavim), environ 20 minutes après le coucher du soleil en Israël.",
    whereT: "À la porte d’entrée, à gauche en entrant, ou à une fenêtre donnant sur la rue.",
    whoT: `Séfarades${NB}: une seule personne allume pour toute la maison. Ashkénazes${NB}: chacun allume les siennes, un peu à l’écart.`,
    bless: "Les bénédictions", bless3: `Ce soir${NB}: les trois.`, bless2: `Ce soir${NB}: les deux premières. Chéhé‘héyanou ne se dit que le premier soir.`,
    only1: "Le premier soir seulement",
    nusach: `Les Séfarades terminent la première bénédiction par lehadliq ner ‘Hanouka, comme l’écrit le Choul‘han ‘Aroukh (676:1)${NB}; les Ashkénazes disent ner chel ‘Hanouka.`,
    ovadia: "Rav ‘Ovadia Yossef",
    ovadiaT: `Halacha Yomit, qui suit les décisions de Rav ‘Ovadia Yossef, donne le même ordre${NB}: une seule personne allume pour la maison, d’abord les bénédictions (Chéhé‘héyanou le premier soir seulement), d’abord la nouvelle lumière, chaque flamme bien allumée. Il préfère l’huile d’olive avec des mèches de coton${NB}; les bougies de cire sont valables quand l’huile est chère. Il situe la tombée de la nuit environ 15 minutes après le coucher du soleil. Les femmes sont aussi obligées${NB}; quand le mari allume, son épouse et ses filles sont incluses.`,
    whatT: `Le mieux est l’huile d’olive avec une mèche${NB}: sa lumière est claire et elle rappelle le miracle de l’huile. Toute huile et toute mèche qui brûlent une demi-heure sont valables, de même que les bougies.`,
    hy: { oil: "Huile et mèches", order: "L’ordre de l’allumage", who: "Qui allume", time: "L’heure de l’allumage", women: "Les femmes" },
    mark: `† Allumer d’abord le chamach et allumer les autres avec lui est l’usage courant${NB}; les sections indiquées ici ne précisent pas cet ordre.`,
    foot: "Un court guide tiré de Peninei Halakha, et non les mots de Rav Melamed lui-même. Touchez une section pour le lire.",
    ai: "Guide traduit par IA.", src: (v, ch, s) => `${v} ${ch}:${s}`, srcAria: (v, ch, s) => `Lire Peninei Halakha, ${v} ${ch}:${s}`
  }
};

/* The three berakhot, Sephardic wording (lehadlik ner Ḥanuka, Shulḥan Arukh 676:1, as Peninei Halakha 12:5 n. 3 notes). In a
   text to recite the Name is transliterated Adonai (Pearls' rule); Spanish, Portuguese and French follow Har Bracha's own forms
   (Ad-onai / Ado-naï, Eloh-einu / Elo-hénou), the transliteration first and the translation after it. The English of the second
   berakha is Peninei Halakha's own (12:5). */
const HEAD = { en: "Barukh ata Adonai Eloheinu Melekh ha-olam, ", es: "Baruj Atá Ad-onai Eloh-einu Melej Haolám, ",
  pt: "Baruch Atá Ad-onai Eloh-ênu Mélech HaOlam, ", fr: "Baroukh Ata, Ado-naï, Elo-hénou, Mélekh ha‘olam, " };
const HEAD_T = { en: "Blessed are You, Lord our God, King of the universe, ", es: "Bendito eres Tú, HaShem, nuestro D’s, Rey del universo, ",
  pt: "Bendito és Tu, HaShem, nosso D’us, Rei do universo, ", fr: "Béni sois-Tu, Éternel, notre Dieu, Roi de l’univers, " };
const BLESS = [
  { he: "בָּרוּךְ אַתָּה ה' אֱלֹהֵינוּ מֶלֶךְ הָעוֹלָם, אֲשֶׁר קִדְּשָׁנוּ בְּמִצְוֹתָיו וְצִוָּנוּ לְהַדְלִיק נֵר חֲנֻכָּה.",
    tl: { en: "asher kiddeshanu be-mitzvotav ve-tzivanu lehadlik ner Ḥanuka.", es: "asher kideshanu bemitzvotav vetzivanu lehadlik ner Janucá.",
      pt: "asher kideshánu bemitsvotav vetsivánu lehadlik ner Chanucá.", fr: "acher qidechanou bemitsvotav vetsivanou lehadliq ner ‘Hanouka." },
    tr: { en: "Who has sanctified us with His mitzvot and commanded us to light the Ḥanuka light.",
      es: "que nos santificaste con Tus preceptos y nos ordenaste encender la luz de Janucá.",
      pt: "que nos santificou com Seus preceitos e nos ordenou acender a luz de Chanucá.",
      fr: "qui nous as sanctifiés par Ses commandements et nous as ordonné d’allumer la lumière de ‘Hanouka." } },
  { he: "בָּרוּךְ אַתָּה ה' אֱלֹהֵינוּ מֶלֶךְ הָעוֹלָם, שֶׁעָשָׂה נִסִּים לַאֲבוֹתֵינוּ בַּיָּמִים הָהֵם בַּזְּמַן הַזֶּה.",
    tl: { en: "she-asa nisim la-avoteinu ba-yamim ha-hem ba-zeman ha-zeh.", es: "sheasá nisim laavotenu bayamim hahem bazmán hazé.",
      pt: "sheassá nissim laavotênu bayamim hahem bazman hazé.", fr: "ché‘assa nissim laavoténou bayamim hahem bazman hazé." },
    tr: { en: "Who performed miracles for our ancestors in those days, at this time.",
      es: "que hiciste milagros a nuestros padres en aquellos días, en esta época.",
      pt: "que fez milagres para nossos pais naqueles dias, nesta época.",
      fr: "qui a fait des miracles pour nos pères en ces jours-là, à cette époque." } },
  { he: "בָּרוּךְ אַתָּה ה' אֱלֹהֵינוּ מֶלֶךְ הָעוֹלָם, שֶׁהֶחֱיָנוּ וְקִיְּמָנוּ וְהִגִּיעָנוּ לַזְּמַן הַזֶּה.", first: true,
    tl: { en: "she-heḥeyanu ve-kiyyemanu ve-higgiyanu la-zeman ha-zeh.", es: "shehejeyanu vekiyemanu vehiguiyanu lazmán hazé.",
      pt: "shehecheyanu vekiyemánu vehiguiyánu lazman hazé.", fr: "chéhé‘héyanou véqiyemanou véhiguiyanou lazman hazé." },
    tr: { en: "Who has given us life, sustained us and brought us to this time.",
      es: "que nos diste vida, nos sostuviste y nos hiciste llegar a esta época.",
      pt: "que nos deu vida, nos manteve e nos fez chegar a esta época.",
      fr: "qui nous as fait vivre, nous as maintenus et nous as fait parvenir à cette époque." } }
];
const PAUSE = 3;   // seconds the drawing holds still on the lit shamash while the berakhot are said

const strings = lang => S[lang] || S.en;
const nightOf = n => Math.max(1, Math.min(8, Math.round(+n) || 1));
/* c: {lang, night, animate, still, style, svg(lit, o), src(ch, sec, label, aria), esc, R, ext, play} from app.js */
function html(c) {
  const L = S[c.lang] ? c.lang : "en", T = strings(L), n = nightOf(c.night), esc = c.esc, R = L === "en" ? c.R : (s => s);
  const srcs = list => list.map(([ch, s]) => c.src(ch, s, T.src(c.vol, ch, s), T.srcAria(c.vol, ch, s))).join("");
  const steps = STEPS.filter(s => !s.from || n >= s.from).map(s => {
    const txt = typeof T.step[s.id] === "function" ? T.step[s.id](n) : T.step[s.id];
    return `<li data-step="${s.id}"><span class="lc-tx">${esc(R(txt))}${s.mark ? "<sup>†</sup>" : ""}</span><span class="lc-srcs">${srcs(s.src)}</span></li>`;
  }).join("");
  const bless = BLESS.map((b, i) => `<div class="lc-b${b.first && n > 1 ? " off" : ""}">
      <div class="lc-bn"><b>${i + 1}</b>${b.first ? `<span class="lc-only">${esc(T.only1)}</span>` : ""}</div>
      <p class="lc-he" lang="he" dir="rtl">${esc(b.he)}</p>
      <p class="lc-tl"${L !== "en" ? ` lang="${L}"` : ""}><i>${esc(R(HEAD[L] + b.tl[L]))}</i></p>
      <p class="lc-tr">${esc(R(HEAD_T[L] + b.tr[L]))}</p>
      <span class="lc-srcs">${srcs([[12, 5]])}</span></div>`).join("");
  const nights = Array.from({ length: 8 }, (_, i) => i + 1).map(k => `<button role="radio" aria-checked="${k === n}" class="${k === n ? "on" : ""}" data-act="lightnight" data-n="${k}" aria-label="${esc(T.nightAria(k))}">${k}</button>`).join("");
  const hy = HY_LINKS.map(([k, id]) => `<a class="tool" href="${HY(id)}" target="_blank" rel="noopener">${c.ext}<span>${esc(T.hy[k])}</span></a>`).join("");
  return `<section class="panel lightcard" data-night="${n}" data-lang="${L}"${L !== "en" ? ` lang="${L}"` : ""}>
    <div class="lc-head"><div class="eyebrow">${esc(R(T.eyebrow))}</div>${T.ai ? '<span class="aitag sm" lang="en">AI translation</span>' : ""}</div>
    <div class="lc-art tint" style="${c.style}" role="img" aria-label="${esc(R(T.tonight(n)))}">${c.svg(n, { animate: c.animate, place: true, badges: true, pause: PAUSE })}</div>
    <p class="lc-cap" aria-live="polite">${esc(R(T.tonight(n)))}</p>
    <div class="lc-ctl"><span class="lc-nl" id="lc-nl">${esc(T.night)}</span>
      <div class="seg lc-nights" role="radiogroup" aria-labelledby="lc-nl">${nights}</div>
      ${c.still ? "" : `<button class="btn gold lc-play" data-act="lightplay">${c.play}${esc(T.show)}</button>`}</div>
    <ol class="lc-steps">${steps}</ol>
    <p class="lc-note">${esc(R(T.halalu))} <span class="lc-srcs">${srcs([[12, 5]])}</span></p>
    <div class="lc-bless"><h3>${esc(T.bless)}</h3><p class="lc-tonight">${esc(R(n === 1 ? T.bless3 : T.bless2))}</p>${bless}
      <p class="lc-note">${esc(R(T.nusach))} <span class="lc-srcs">${srcs([[12, 5]])}</span></p></div>
    <details class="lc-before" open><summary>${esc(T.before)}</summary><dl>${BEFORE.map(b => `<div><dt>${esc(T[b.id])}</dt><dd>${esc(R(T[b.id + "T"]))} <span class="lc-srcs">${srcs(b.src)}</span></dd></div>`).join("")}</dl></details>
    <div class="lc-ovadia"><h3>${esc(T.ovadia)}</h3><p>${esc(R(T.ovadiaT))}</p><div class="lc-hy">${hy}</div></div>
    <p class="lc-foot">${esc(T.mark)}</p>
    <p class="lc-foot">${esc(T.foot)}${T.ai ? " " + esc(T.ai) : ""}</p>
  </section>`;
}
/* the captions and the step being done, timed off the same plan the drawing uses (covers.js hplan) */
let timers = [];
function stop() { timers.forEach(clearTimeout); timers = []; }
function run(root, c) {
  stop(); if (!root || !window.PEARLS_COVERS || !PEARLS_COVERS.hplan) return;
  const L = S[c.lang] ? c.lang : "en", T = strings(L), n = nightOf(c.night), R = L === "en" ? c.R : (s => s);
  const p = PEARLS_COVERS.hplan(n, { place: true, pause: PAUSE });
  const cap = root.querySelector(".lc-cap");
  const at = (t, id) => timers.push(setTimeout(() => {
    root.querySelectorAll(".lc-steps li").forEach(li => li.classList.toggle("now", li.dataset.step === id));
    if (cap) cap.textContent = id ? R(T.cap[id]) : R(T.tonight(n));
  }, Math.round(t * 1000)));
  at(0, "place"); at(p.placeEnd, "shamash"); at(p.shOn + .6, "bless"); at(p.lift - .35, "first");
  if (n > 1) at(p.arr(0) + p.DW, "right");
  at(p.tail, "back"); at(p.end + .4, null);
}
window.PEARLS_LIGHT = { html, run, stop, langs: Object.keys(S), STEPS, BLESS, S, PAUSE };
})();
