/* How-to guides (2.9): step-by-step, drawn guides to the rites of Shabbat (and, in time, the festivals), each step linked to the
   Peninei Halakha section it comes from. One engine, many guides: a guide has rites; a rite has a flat drawing whose parts
   (<g data-k>) take a state per step (on, off, up, tilt, set, dim), steps, berakhot (Hebrew, transliteration, translation), a
   "Before you start" list and, where his rulings differ or add something, a note on Rav Ovadia Yosef's view as Halacha Yomit
   gives it, restated in our own words and linked, never quoted. Anything the linked sections don't say is marked †.
   Ḥanuka keeps its own card (light.js); the index links to it. The 39 melakhot are a rite of their own: a list, not a drawing.
   app.js renders a rite (PEARLS_GUIDES.html), runs its steps (run) and shows one step when tapped (show); nothing is stored here.
   Berakhot follow the Edot Ha-mizraḥ siddur (Sefaria, Shaliehsaboo edition, CC0); the Name is ה' in Hebrew and Adonai in the
   transliteration, as in light.js. The guides are in English; another reading language sees the English with a note. */
(() => {
const HEAD = "Barukh ata Adonai Eloheinu Melekh ha-olam, ", HEAD_T = "Blessed are You, Lord our God, King of the universe, ";
const HE_HEAD = "בָּרוּךְ אַתָּה ה' אֱלֹהֵינוּ מֶלֶךְ הָעוֹלָם, ";
const HY = id => `https://halachayomit.co.il/en/ReadHalacha.aspx?HalachaID=${id}`;
const HYPDF = id => `https://halachayomit.co.il/en/pdf/${id}.pdf`;

/* ---- the drawings: 100x100, flat, coloured from the cover's own variables like covers.js (m1 ground, m2 motif, m3 shade,
   mk cream, mf flame). g(key) wraps a part the steps move. ---- */
const k = (cls, s) => s.replace(/<(rect|circle|ellipse|path|polygon)\b/g, `<$1 class="${cls}"`);
const m1 = s => k("m1", s), m2 = s => k("m2", s), m3 = s => k("m3", s), ink = s => k("mk", s), fl = s => k("mf", s);
const tear = (x, y, s = 1) => `<path d="M${x} ${y}c${2.6 * s} ${3.2 * s} ${3.6 * s} ${5.8 * s} ${3.6 * s} ${8 * s}a${3.6 * s} ${3.6 * s} 0 0 1 ${-7.2 * s} 0c0-${2.2 * s} ${1 * s}-${4.8 * s} ${3.6 * s}-${8 * s}z"/>`;
const g = (st, key, inner) => `<g data-k="${key}" data-s="${st[key] || "on"}">${inner}</g>`;
const wrap = body => `<svg class="cv" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false"><rect class="m1" width="100" height="100"/>${body}</svg>`;
const cup = (x, y) => ink(`<path d="M${x} ${y}h22c0 14-5 20-11 20s-11-6-11-20z"/><rect x="${x + 9}" y="${y + 19}" width="4" height="10"/><rect x="${x + 3}" y="${y + 28}" width="16" height="4" rx="1"/>`);
const wine = (x, y) => m2(`<path d="M${x + 1.6} ${y + 3}h18.8c-.6 9-4.2 14.4-9.4 14.4s-8.8-5.4-9.4-14.4z"/>`);

const ART = {
  candles: st => wrap(
    m3('<rect x="62" y="10" width="30" height="28"/>') + g(st, "sun", fl('<circle cx="77" cy="30" r="6"/>')) + m1('<rect x="62" y="36" width="30" height="2"/>') +
    ink('<circle cx="20" cy="50" r="8"/><path d="M6 92c0-18 6-28 14-28s14 10 14 28z"/>') +
    g(st, "hands", m2('<rect x="10" y="45" width="20" height="7" rx="3.5"/>')) +
    m2('<rect x="0" y="80" width="100" height="5"/>') + m3('<rect x="41" y="76" width="11" height="4"/><rect x="58" y="76" width="11" height="4"/>') +
    ink('<rect x="44" y="56" width="5" height="20"/><rect x="61" y="56" width="5" height="20"/>') +
    g(st, "flames", fl(tear(46.5, 43.5) + tear(63.5, 43.5)))),
  kiddush: st => wrap(
    m2('<rect x="0" y="82" width="100" height="5"/>') +
    m3('<ellipse cx="66" cy="74" rx="10" ry="7"/><ellipse cx="84" cy="74" rx="10" ry="7"/>') +
    g(st, "cover", ink('<rect x="53" y="62" width="44" height="20" rx="6"/>') + m3('<rect x="53" y="70" width="44" height="2"/>')) +
    g(st, "cup", cup(16, 48) + g(st, "wine", wine(16, 48)))),
  meal: st => wrap(
    m2('<rect x="0" y="84" width="100" height="5"/><rect x="52" y="76" width="44" height="5"/>') +
    g(st, "natla", ink('<rect x="16" y="14" width="16" height="20" rx="2"/><rect x="12" y="18" width="4" height="10" rx="2"/><rect x="32" y="18" width="4" height="10" rx="2"/>')) +
    g(st, "water", m3('<circle cx="21" cy="40" r="1.6"/><circle cx="25" cy="44" r="1.6"/><circle cx="22" cy="48" r="1.6"/>')) +
    g(st, "hands", ink('<rect x="14" y="54" width="20" height="8" rx="4"/>')) +
    g(st, "towel", m3('<rect x="38" y="44" width="10" height="22" rx="1"/>') + m1('<rect x="38" y="60" width="10" height="2"/>')) +
    g(st, "challa", m3('<ellipse cx="64" cy="70" rx="10" ry="6"/><ellipse cx="84" cy="70" rx="10" ry="6"/>') + m1('<rect x="60" y="66" width="1.5" height="8"/><rect x="67" y="66" width="1.5" height="8"/><rect x="80" y="66" width="1.5" height="8"/><rect x="87" y="66" width="1.5" height="8"/>')) +
    g(st, "knife", ink('<rect x="58" y="50" width="18" height="3" rx="1.5"/><rect x="76" y="49.5" width="8" height="4" rx="2"/>'))),
  havdala: st => wrap(
    m2('<rect x="0" y="86" width="100" height="5"/>') + m3('<ellipse cx="28" cy="84" rx="20" ry="3"/>') +
    g(st, "spill", m2('<circle cx="18" cy="83" r="1.6"/><circle cx="37" cy="83" r="1.4"/>')) +
    g(st, "cup", cup(17, 52) + g(st, "wine", wine(17, 52))) +
    ink('<rect x="62" y="44" width="9" height="42"/>') + m2('<rect x="62" y="48" width="9" height="2" transform="rotate(-24 66.5 49)"/><rect x="62" y="57" width="9" height="2" transform="rotate(-24 66.5 58)"/><rect x="62" y="66" width="9" height="2" transform="rotate(-24 66.5 67)"/><rect x="62" y="75" width="9" height="2" transform="rotate(-24 66.5 76)"/>') +
    g(st, "flame", fl(tear(66.5, 28, 1.6))) +
    g(st, "spice", m2('<rect x="80" y="70" width="13" height="16"/>') + ink('<path d="M78 70l8.5-9 8.5 9z"/><rect x="85" y="76" width="3" height="5"/>')) +
    g(st, "hand", ink('<rect x="44" y="36" width="12" height="8" rx="4"/><rect x="40" y="38" width="6" height="4" rx="2"/>')))
};
/* the 39 melakhot as tiles, row by row in the Mishna's order (bread 11, cloth 13, hides and writing 9, building and fire 6) */
const GROUPS = [11, 13, 9, 6];
function melArt() {
  let i = 0, out = "";
  GROUPS.forEach((n, gi) => { const y = 12 + gi * 21, x0 = (100 - n * 7) / 2 + .5;
    for (let j = 0; j < n; j++, i++) out += `<rect class="${gi % 2 ? "m3" : "m2"}" data-tg="${gi + 1}" x="${x0 + j * 7}" y="${y}" width="6" height="14" rx="1"/>`; });
  return wrap(out + ink('<rect x="10" y="94" width="80" height="2"/>'));
}

/* ---- Shabbat (Peninei Halakha, Shabbat; washing and ha-motzi from Berakhot) ---- */
const SH = "01";
const s = (ch, sec, book = SH) => [`${book}-${String(ch).padStart(2, "0")}`, sec];
const RITES = [
  { id: "candles", name: "Shabbat lights", eyebrow: "How to light the Shabbat lights", ch: ["01-03", "01-04"],
    intro: "Two lights for Shabbat, lit before sunset where you will eat, with one berakha.",
    custom: { label: "When is the berakha said?", def: "first",
      opts: [["first", "Before lighting"], ["after", "After lighting"]],
      notes: { first: "The Shulḥan Arukh's ruling (263:5), kept by Rav Ovadia Yosef and many Sephardim.",
        after: "The Rema's custom, kept by Ashkenazim and by Sephardim who follow the Ben Ish Ḥai (Baghdad, Morocco, Iraq)." } },
    init: { sun: "on", flames: "off", hands: "off" },
    steps: [
      { id: "time", t: "Light before sunset (shki’a). Lighting a little earlier adds a few minutes to Shabbat (tosefet Shabbat).", cap: "Before sunset", src: [s(3, 1), s(3, 2)] },
      { id: "place", t: "Set out the lights where you will eat: two, one for Zakhor and one for Shamor. Olive oil is best; candles are fine.", cap: "Two lights, where you eat", src: [s(4, 2), s(4, 3)] },
      { id: "bless", only: "first", t: "Say the berakha below.", cap: "Say the berakha", src: [s(4, 4)] },
      { id: "light", only: "first", t: "Light the lights at once, without talking in between.", cap: "Light", src: [s(4, 4)], set: { flames: "on", sun: "set" } },
      { id: "light2", only: "after", t: "Light the lights.", cap: "Light", src: [s(4, 4)], set: { flames: "on", sun: "set" } },
      { id: "cover", only: "after", t: "Cover your eyes with your hands, so that you don't yet enjoy the light, and say the berakha below.", cap: "Cover your eyes, say the berakha", src: [s(4, 4)], set: { hands: "on" } },
      { id: "look", only: "after", t: "Uncover your eyes and look at the lights.", cap: "Look at the lights", src: [s(4, 4)], set: { hands: "off" } },
      { id: "pray", t: "Many women then pray, in their own words, for their children to grow up loving Torah.", cap: "A prayer, in your own words", src: [s(4, 1)] }
    ],
    bless: [{ he: HE_HEAD + "אֲשֶׁר קִדְּשָׁנוּ בְּמִצְוֹתָיו וְצִוָּנוּ לְהַדְלִיק נֵר שֶׁל שַׁבָּת.",
      tl: HEAD + "asher kiddeshanu be-mitzvotav ve-tzivanu lehadlik ner shel Shabbat.",
      tr: HEAD_T + "Who has sanctified us with His mitzvot and commanded us to light the Shabbat light.", src: [s(4, 4)] }],
    before: [
      ["When", "Before sunset. Shabbat begins at sunset (shki’a), and a woman usually takes Shabbat on when she lights and says the berakha.", [s(3, 1), s(3, 3)]],
      ["Who", "The wife lights for the household; a man who lives alone lights with the berakha himself.", [s(4, 2)]],
      ["With what", "Olive oil with a wick is best; candles are fine. Two lights is the custom, and some add more.", [s(4, 3)]],
      ["Only electric lights?", "Where there is no flame, electric lights can do, with conditions.", [s(4, 5)]]
    ],
    ovadia: { t: "Halacha Yomit, which follows Rav Ovadia Yosef's rulings, says the berakha comes first and then the lighting, as the Shulḥan Arukh rules and as most of the Rishonim held. A woman whose family blesses after lighting may keep her custom. It also says to switch on the electric lights you want before saying the berakha.",
      links: [["The berakha before lighting", HYPDF(5486)], ["Electric lights before lighting", HY(3056)], ["Lighting as a guest", HY(4096)]] } },

  { id: "kiddush", name: "Kiddush", eyebrow: "How to make Kiddush on Friday night", ch: ["01-06"],
    intro: "Kiddush over a full cup of wine, at the table where you will eat, before eating anything.",
    init: { cover: "on", cup: "on", wine: "off" },
    steps: [
      { id: "cover", t: "Cover the challot. They stay covered until after Kiddush.", cap: "Cover the challot", src: [s(6, 8)] },
      { id: "fill", t: "Fill a whole, clean cup that holds a revi’it (75 ml) with wine, right to the top.", cap: "Fill the cup", src: [s(6, 5), s(6, 6)], set: { wine: "on" } },
      { id: "lift", t: "Take the cup in both hands, then hold it in your right hand, a tefaḥ (about 8 cm) above the table, and look at it.", cap: "Lift the cup", src: [s(6, 6)], set: { cup: "up" } },
      { id: "stand", t: "Sephardim stand for Kiddush (Shulḥan Arukh 271:10, following the Arizal); many Ashkenazim sit.", cap: "Stand", src: [s(6, 8)] },
      { id: "say", t: "Say Va-yekhulu, then the two berakhot. Everyone listening answers amen and says nothing until they have tasted the wine.", cap: "Va-yekhulu and the berakhot", src: [s(6, 2), s(6, 7)] },
      { id: "drink", t: "Sit and drink at least a cheekful (melo lugmav): most of a revi’it, about 50 ml.", cap: "Drink", src: [s(6, 5)], set: { cup: "on" } },
      { id: "share", t: "Give some to everyone at the table.", cap: "Share the wine", src: [s(6, 7)] }
    ],
    bless: [
      { label: "Va-yekhulu", text: true, he: "יוֹם הַשִּׁשִּׁי. וַיְכֻלּוּ הַשָּׁמַיִם וְהָאָרֶץ וְכָל צְבָאָם. וַיְכַל אֱלֹהִים בַּיּוֹם הַשְּׁבִיעִי מְלַאכְתּוֹ אֲשֶׁר עָשָׂה, וַיִּשְׁבֹּת בַּיּוֹם הַשְּׁבִיעִי מִכָּל מְלַאכְתּוֹ אֲשֶׁר עָשָׂה. וַיְבָרֶךְ אֱלֹהִים אֶת יוֹם הַשְּׁבִיעִי וַיְקַדֵּשׁ אֹתוֹ, כִּי בוֹ שָׁבַת מִכָּל מְלַאכְתּוֹ אֲשֶׁר בָּרָא אֱלֹהִים לַעֲשׂוֹת.",
        tr: "The sixth day. The heaven and the earth were finished, and all their array. On the seventh day God finished the work that He had been doing, and He ceased on the seventh day from all the work that He had done. And God blessed the seventh day and declared it holy, because on it God ceased from all the work of creation that He had done.", src: [s(6, 2)] },
      { label: "Savri maranan", text: true, he: "סַבְרִי מָרָנָן. — לְחַיִּים!", tl: "Savri maranan. — Le-ḥayim!", tr: "With your attention, my masters. — To life! (The Sephardi wording; those listening answer.)" },
      { he: HE_HEAD + "בּוֹרֵא פְּרִי הַגֶּפֶן.", tl: HEAD + "borei peri ha-gefen.", tr: HEAD_T + "Who creates the fruit of the vine.", src: [s(6, 3)] },
      { he: HE_HEAD + "אֲשֶׁר קִדְּשָׁנוּ בְּמִצְוֹתָיו וְרָצָה בָנוּ, וְשַׁבַּת קָדְשׁוֹ בְּאַהֲבָה וּבְרָצוֹן הִנְחִילָנוּ, זִכָּרוֹן לְמַעֲשֵׂה בְרֵאשִׁית. תְּחִלָּה לְמִקְרָאֵי קֹדֶשׁ, זֵכֶר לִיצִיאַת מִצְרָיִם. וְשַׁבַּת קָדְשְׁךָ בְּאַהֲבָה וּבְרָצוֹן הִנְחַלְתָּנוּ. בָּרוּךְ אַתָּה ה', מְקַדֵּשׁ הַשַּׁבָּת.",
        tl: HEAD + "asher kiddeshanu be-mitzvotav ve-ratza vanu, ve-Shabbat kodsho be-ahava u-v-ratzon hinḥilanu, zikkaron le-ma’aseh vereshit. Teḥilla le-mikra’ei kodesh, zekher li-tziat Mitzrayim. Ve-Shabbat kodshekha be-ahava u-v-ratzon hinḥaltanu. Barukh ata Adonai, mekaddesh ha-Shabbat.",
        tr: HEAD_T + "Who has sanctified us with His mitzvot and taken pleasure in us, and has given us His holy Shabbat as an inheritance, in love and favour, a remembrance of the work of creation. It is the first of the holy days, a remembrance of the Exodus from Egypt. And You have given us Your holy Shabbat as an inheritance, in love and favour. Blessed are You, Lord, Who sanctifies Shabbat.", src: [s(6, 1), s(6, 3)] }
    ],
    nusach: "The berakhot are in the Edot Ha-mizraḥ wording; your siddur may differ slightly.",
    before: [
      ["Not before Kiddush", "From sunset, eat and drink nothing, not even water, until you have heard Kiddush.", [s(6, 9)]],
      ["Where", "Make Kiddush where you are about to eat the meal.", [s(6, 10)]],
      ["The wine", "Wine or grape juice. Which wines are fit for Kiddush.", [s(6, 3), s(6, 4)]]
    ],
    ovadia: { t: "Halacha Yomit, following Rav Ovadia Yosef, puts a revi’it at 81 ml and has the cup rinsed inside and out. The cup is held in the right hand alone, a tefaḥ above the table; Kiddush is said standing, as the Sephardi custom is, and then one sits and drinks at least most of a revi’it (about 44 ml). The others at the table taste it too.",
      links: [["Kiddush", HY(3057)]] } },

  { id: "meal", name: "Washing and ha-motzi", eyebrow: "Washing the hands and ha-motzi", ch: ["01-07"],
    intro: "Before eating bread, wash the hands from a vessel; then say ha-motzi over two whole loaves.",
    init: { natla: "on", water: "off", hands: "on", towel: "on", challa: "on", knife: "off" },
    steps: [
      { id: "fill", t: "Fill a cup or natla (a washing cup) with water.", cap: "Fill the cup", src: [s(2, 7, "10"), s(2, 8, "10")] },
      { id: "wash", t: "Pour on your right hand twice, then on your left hand twice, each time over the whole hand.", cap: "Right twice, left twice", src: [s(2, 11, "10")], set: { natla: "tilt", water: "on" } },
      { id: "bless", t: "Raise your hands and say the berakha al netilat yadayim, before drying them.", cap: "Al netilat yadayim", src: [s(2, 13, "10")], set: { natla: "on", water: "off" } },
      { id: "dry", t: "Dry your hands well. Don't talk until you have said ha-motzi and eaten.", cap: "Dry; no talking", src: [s(2, 13, "10"), s(2, 14, "10")], set: { towel: "dim" } },
      { id: "hold", t: "Uncover the challot and hold both loaves (leḥem mishneh) as you say ha-motzi.", cap: "Two loaves, ha-motzi", src: [s(7, 3), s(3, 1, "10")], set: { challa: "up" } },
      { id: "cut", t: "Cut one loaf and eat at once. On Shabbat, don't cut into it before the berakha.", cap: "Cut and eat", src: [s(7, 3), s(3, 3, "10")], set: { challa: "on", knife: "on" } }
    ],
    bless: [
      { he: HE_HEAD + "אֲשֶׁר קִדְּשָׁנוּ בְּמִצְוֹתָיו וְצִוָּנוּ עַל נְטִילַת יָדַיִם.", tl: HEAD + "asher kiddeshanu be-mitzvotav ve-tzivanu al netilat yadayim.",
        tr: HEAD_T + "Who has sanctified us with His mitzvot and commanded us concerning washing the hands.", src: [s(2, 13, "10")] },
      { he: HE_HEAD + "הַמּוֹצִיא לֶחֶם מִן הָאָרֶץ.", tl: HEAD + "ha-motzi leḥem min ha-aretz.", tr: HEAD_T + "Who brings forth bread from the earth.", src: [s(3, 1, "10")] }
    ],
    before: [
      ["Nothing on the hands", "Take off rings and anything that would come between the water and the hand.", [s(2, 10, "10")]],
      ["Which loaf to cut", "Customs differ: the lower loaf (Shulḥan Arukh), the upper one (Arizal), or the lower at night and the upper by day (Rema).", [s(7, 3)]],
      ["Salt", "Whether to dip the bread in salt.", [s(3, 5, "10")]]
    ] },

  { id: "havdala", name: "Havdala", eyebrow: "How to make Havdala", ch: ["01-08"],
    intro: "When Shabbat ends: a cup of wine, fragrance and a flame, and four berakhot.",
    init: { wine: "off", spill: "off", cup: "on", flame: "off", spice: "on", hand: "off" },
    steps: [
      { id: "fill", t: "Fill the cup with wine until a little runs over, a sign of blessing.", cap: "Fill the cup to overflowing", src: [s(8, 3)], set: { wine: "on", spill: "on" } },
      { id: "light", t: "Light a candle with more than one wick, such as a braided one, or hold two matches together.", cap: "Light a braided candle", src: [s(8, 6)], set: { flame: "on" } },
      { id: "verses", t: "Take the cup in your right hand and say the opening verses in your siddur.", cap: "Cup in the right hand", src: [s(8, 2), s(8, 3)], set: { cup: "up" } },
      { id: "gafen", t: "Say borei peri ha-gefen.", cap: "Ha-gefen", src: [s(8, 2)] },
      { id: "spice", t: "Set the cup down or move it to your left hand. Say the berakha on fragrance and smell it; everyone listening smells it too.", cap: "Fragrance", src: [s(8, 3), s(8, 5)], set: { cup: "on", spice: "up" } },
      { id: "fire", t: "Say borei me’orei ha-esh, then look at your fingernails and the lines of your palm in the light.", cap: "The flame: look at your nails", src: [s(8, 6)], set: { spice: "on", hand: "on" } },
      { id: "mavdil", t: "Take the cup again and say ha-mavdil.", cap: "Ha-mavdil", src: [s(8, 2)], set: { hand: "off", cup: "up" } },
      { id: "drink", t: "Drink the wine; a revi’it lets you say the berakha after it. Those listening stay silent until you drink.", cap: "Drink", src: [s(8, 3)], set: { cup: "on", wine: "off" } }
    ],
    bless: [
      { he: HE_HEAD + "בּוֹרֵא פְּרִי הַגֶּפֶן.", tl: HEAD + "borei peri ha-gefen.", tr: HEAD_T + "Who creates the fruit of the vine.", src: [s(8, 2)] },
      { label: "Fragrance: one of these", alts: [
        ["Fragrant wood or shrub (myrtle, rosemary)", "בּוֹרֵא עֲצֵי בְשָׂמִים.", "borei atzei vesamim.", "Who creates fragrant trees."],
        ["Fragrant herbs", "בּוֹרֵא עִשְׂבֵי בְשָׂמִים.", "borei isvei vesamim.", "Who creates fragrant herbs."],
        ["Fruit (a lemon, an etrog)", "הַנּוֹתֵן רֵיחַ טוֹב בַּפֵּרוֹת.", "ha-noten rei’aḥ tov ba-peirot.", "Who gives a good scent to fruit."],
        ["Anything else, or when unsure (Ashkenazim always say this)", "בּוֹרֵא מִינֵי בְשָׂמִים.", "borei minei vesamim.", "Who creates kinds of fragrances."]
      ], src: [s(8, 5)] },
      { he: HE_HEAD + "בּוֹרֵא מְאוֹרֵי הָאֵשׁ.", tl: HEAD + "borei me’orei ha-esh.", tr: HEAD_T + "Who creates the lights of fire.", src: [s(8, 6)] },
      { he: HE_HEAD + "הַמַּבְדִּיל בֵּין קֹדֶשׁ לְחוֹל, וּבֵין אוֹר לְחֹשֶׁךְ, וּבֵין יִשְׂרָאֵל לָעַמִּים, וּבֵין יוֹם הַשְּׁבִיעִי לְשֵׁשֶׁת יְמֵי הַמַּעֲשֶׂה. בָּרוּךְ אַתָּה ה', הַמַּבְדִּיל בֵּין קֹדֶשׁ לְחוֹל.",
        tl: HEAD + "ha-mavdil bein kodesh le-ḥol, u-vein or le-ḥoshekh, u-vein Yisrael la-ammim, u-vein yom ha-shevi’i le-sheshet yemei ha-ma’aseh. Barukh ata Adonai, ha-mavdil bein kodesh le-ḥol.",
        tr: HEAD_T + "Who distinguishes between holy and ordinary, between light and darkness, between Israel and the nations, between the seventh day and the six days of work. Blessed are You, Lord, Who distinguishes between holy and ordinary.", src: [s(8, 2)] }
    ],
    nusach: "Sitting or standing: the Shulḥan Arukh sits for Havdala (296:6); the Rema stands. The berakhot are in the Edot Ha-mizraḥ wording.",
    before: [
      ["Who", "Women are obliged in Havdala as men are.", [s(8, 1)]],
      ["Not before Havdala", "Once Shabbat is out, don't eat or do melakha until you have made Havdala (saying “barukh ha-mavdil” allows melakha).", [s(8, 8)]],
      ["No wine?", "Which other drinks may be used.", [s(8, 4)]],
      ["How late", "The latest time to make Havdala.", [s(8, 7)]]
    ],
    ovadia: { t: "Halacha Yomit, following Rav Ovadia Yosef: Sephardim say the berakha that fits the fragrance in hand, not minei besamim for everything. Strictly, the Shulḥan Arukh does not require you to go looking for fragrance or a flame, but it is better to have both; Rav Ovadia once used a lemon, with ha-noten rei’aḥ tov ba-peirot.",
      links: [["Berakhot on fragrance", HY(3047)], ["Havdala without fragrance or a flame", HY(4422)]] } },

  { id: "melakhot", name: "The 39 melakhot", eyebrow: "The 39 melakhot", ch: ["01-09"], list: true,
    intro: "The Torah forbids melakha on Shabbat. The Sages learned which acts count from the work of building the Mishkan: 39 kinds, listed in the Mishna (Shabbat 7:2). Tap one to see what it covers today.",
    src: [s(9, 1), s(9, 2)] }
];
/* [name, Hebrew, what it is, what it covers today, sources]; the four groups follow the Mishna's order */
const MEL = [
  ["Bread", [
    ["Zore’a", "זורע", "Sowing", "Planting, and watering plants.", [s(19, 3), s(19, 4)]],
    ["Ḥoresh", "חורש", "Plowing", "Loosening or levelling earth; dragging a heavy chair across soil.", [s(19, 1), s(19, 2)]],
    ["Kotzer", "קוצר", "Reaping", "Detaching anything from where it grows: picking fruit or flowers; using a tree.", [s(19, 6), s(19, 7)]],
    ["Me’amer", "מעמר", "Gathering", "Gathering produce together where it grew.", [s(19, 11)]],
    ["Dash", "דש", "Threshing", "Freeing food from its natural shell; squeezing fruit for its juice.", [s(11, 17), s(12, 8)]],
    ["Zoreh", "זורה", "Winnowing", "Separating with the wind; one of the four melakhot of separating.", [s(11, 1)]],
    ["Borer", "בורר", "Selecting", "Separating what you don't want from what you do. Take the food from the waste, by hand, to eat now, and it is permitted.", [s(11, 1), s(11, 5), s(11, 6), s(11, 7)]],
    ["Toḥen", "טוחן", "Grinding", "Breaking something into small pieces; chopping vegetables very finely.", [s(12, 1), s(12, 2)]],
    ["Meraked", "מרקד", "Sifting", "Sifting flour; straining liquids.", [s(11, 1), s(11, 11)]],
    ["Lash", "לש", "Kneading", "Binding small pieces with a liquid into one mass, as in dough or a thick dip.", [s(12, 3), s(12, 4), s(12, 5)]],
    ["Ofeh", "אופה", "Baking (cooking)", "Cooking and baking. Reheating cooked dry food differs from cooking; Sephardim do not reheat a cooked liquid that has cooled.", [s(10, 2), s(10, 3), s(10, 5)]]
  ]],
  ["Cloth", [
    ["Gozez", "גוזז", "Shearing", "Removing hair or wool; cutting hair or nails.", [s(14, 1), s(14, 2)]],
    ["Melaben", "מלבן", "Laundering", "Washing clothes; soaking them in water; removing stains.", [s(13, 3), s(13, 4), s(13, 8)]],
    ["Menapetz", "מנפץ", "Combing fibres", "Combing out raw wool or cotton.", [s(13, 2)]],
    ["Tzove’a", "צובע", "Dyeing", "Giving something a lasting colour; applying makeup.", [s(18, 5), s(14, 4)]],
    ["Toveh", "טווה", "Spinning", "Spinning fibres into thread.", [s(13, 2)]],
    ["Meisekh", "מיסך", "Warping", "Setting up threads on a loom.", [s(13, 2)]],
    ["Oseh shtei batei nirin", "עושה שתי בתי נירין", "Making two loops", "Making the heddles of a loom.", [s(13, 2)]],
    ["Oreg", "אורג", "Weaving", "Weaving two threads.", [s(13, 2)]],
    ["Potze’a", "פוצע", "Unravelling", "Separating two woven threads.", [s(13, 2)]],
    ["Kosheir", "קושר", "Tying", "Tying a lasting knot. Bow knots and single knots have their own rules.", [s(13, 13), s(13, 14), s(13, 15)]],
    ["Matir", "מתיר", "Untying", "Untying a lasting knot.", [s(13, 13)]],
    ["Tofer", "תופר", "Sewing", "Sewing two stitches; joining things with tape, as with diapers, bandages and sticky notes.", [s(13, 10), s(13, 12)]],
    ["Kore’a", "קורע", "Tearing", "Tearing in order to sew.", [s(13, 11)]]
  ]],
  ["Hides and writing", [
    ["Tzad", "צד", "Trapping", "Catching an animal, including insects and pests.", [s(20, 6), s(20, 10)]],
    ["Shoḥet", "שוחט", "Slaughtering", "Taking a life; drawing blood (wounding) is related.", [s(20, 8), s(20, 9)]],
    ["Mafshit", "מפשיט", "Skinning", "Removing a hide.", [s(18, 6)]],
    ["Me’abed", "מעבד", "Tanning", "Salting and tanning a hide.", [s(18, 6)]],
    ["Mesartet", "משרטט", "Scoring lines", "Marking lines to cut or write along.", [s(18, 6)]],
    ["Memaḥek", "ממחק", "Smoothing", "Scraping or smoothing a surface.", [s(18, 6)]],
    ["Meḥatekh", "מחתך", "Cutting to size", "Cutting something to a measure; opening bags and wrappers.", [s(15, 10), s(15, 12)]],
    ["Kotev", "כותב", "Writing", "Writing two letters; temporary writing and word games.", [s(18, 1), s(18, 2), s(18, 4)]],
    ["Moḥek", "מוחק", "Erasing", "Erasing in order to write.", [s(18, 1)]]
  ]],
  ["Building and fire", [
    ["Boneh", "בונה", "Building", "Building; putting up a tent or awning; assembling things.", [s(15, 1), s(15, 4), s(15, 7)]],
    ["Soter", "סותר", "Demolishing", "Taking down in order to build.", [s(15, 1)]],
    ["Mekhabeh", "מכבה", "Extinguishing", "Putting out a flame. Where life may be in danger, put it out.", [s(16, 5), s(16, 7)]],
    ["Mav’ir", "מבעיר", "Kindling", "Lighting a fire; switching on electric lights and appliances.", [s(16, 1), s(17, 1)]],
    ["Makeh be-fatish", "מכה בפטיש", "The final blow", "Finishing an object or fixing a broken one.", [s(15, 1), s(15, 8)]],
    ["Hotza’ah", "הוצאה", "Carrying", "Carrying between a private and a public domain. An eruv makes carrying possible.", [s(21, 1), s(21, 2), s(29, 1)]]
  ]]
];
/* a small flat picture for each melakha, on a 40x40 grid, in the same order as MEL: [the still part, the part that moves, how it moves].
   The moving part plays when the row is opened (CSS .gd-mv.k-<kind>); with reduced motion it stays still. */
const MI = [
  /* bread */
  [m3('<rect x="0" y="29" width="40" height="11"/>') + m2('<rect x="27" y="19" width="2" height="10"/><ellipse cx="31.5" cy="19" rx="4" ry="2" transform="rotate(-30 31.5 19)"/><ellipse cx="24.5" cy="21" rx="4" ry="2" transform="rotate(30 24.5 21)"/>'), ink('<circle cx="11" cy="12" r="1.8"/><circle cx="15" cy="19" r="1.8"/><circle cx="20" cy="11" r="1.8"/>'), "fall"],
  [m3('<rect x="0" y="29" width="40" height="11"/>') + m2('<rect x="22" y="32" width="18" height="2"/><rect x="22" y="36" width="18" height="2"/>'), ink('<path d="M8 22h14l-5 7h-6z"/><rect x="18" y="6" width="3" height="20" transform="rotate(35 19.5 16)"/>'), "push"],
  [m2('<rect x="22" y="14" width="2" height="24"/><rect x="27" y="12" width="2" height="26"/><rect x="32" y="15" width="2" height="23"/><ellipse cx="23" cy="12" rx="2" ry="4"/><ellipse cx="28" cy="10" rx="2" ry="4"/><ellipse cx="33" cy="13" rx="2" ry="4"/>'), ink('<path d="M5 9a13 13 0 0 1 17 9l-3 1a10 10 0 0 0-13-7z"/><rect x="4" y="11" width="3" height="12" rx="1"/>'), "chop"],
  [m2('<rect x="19" y="10" width="2" height="26" transform="rotate(-14 20 23)"/><rect x="19" y="10" width="2" height="26"/><rect x="19" y="10" width="2" height="26" transform="rotate(14 20 23)"/><ellipse cx="15" cy="9" rx="2" ry="4" transform="rotate(-14 15 9)"/><ellipse cx="20" cy="7" rx="2" ry="4"/><ellipse cx="25" cy="9" rx="2" ry="4" transform="rotate(14 25 9)"/>'), fl('<rect x="15" y="22" width="10" height="4" rx="1"/>'), "grow"],
  [m2('<rect x="9" y="4" width="2" height="12"/><ellipse cx="10" cy="17" rx="4" ry="7"/>') + m3('<path d="M17 20l6-3 1 2-6 3z"/><path d="M26 24l6-2 .5 2-6 2z"/>'), fl('<circle cx="10" cy="29" r="1.6"/><circle cx="14" cy="33" r="1.6"/><circle cx="8" cy="35" r="1.6"/><circle cx="20" cy="31" r="1.6"/>'), "fall"],
  [ink('<rect x="4" y="22" width="16" height="3" rx="1.5" transform="rotate(-25 12 23)"/><path d="M19 15l5-2 2 6-5 2z"/>') + fl('<circle cx="22" cy="30" r="1.6"/><circle cx="25" cy="35" r="1.6"/><circle cx="19" cy="36" r="1.6"/>'), m3('<rect x="26" y="8" width="10" height="2" rx="1"/><rect x="28" y="13" width="9" height="2" rx="1"/><circle cx="31" cy="20" r="1"/><circle cx="35" cy="24" r="1"/>'), "blow"],
  [m3('<path d="M5 22h30c0 9-7 14-15 14s-15-5-15-14z"/>') + m2('<circle cx="13" cy="25" r="2"/><circle cx="22" cy="27" r="2"/><circle cx="28" cy="24" r="2"/>') + fl('<circle cx="18" cy="24" r="2"/><circle cx="25" cy="30" r="2"/>'), fl('<circle cx="20" cy="9" r="2.6"/>') + ink('<rect x="19" y="12" width="2" height="7"/><path d="M16 15l4 5 4-5z"/>'), "lift"],
  [m2('<rect x="5" y="15" width="30" height="7"/><ellipse cx="20" cy="22" rx="15" ry="5"/>') + m3('<ellipse cx="20" cy="34" rx="12" ry="3"/>') + ink('<ellipse cx="20" cy="15" rx="15" ry="5"/>'), m1('<rect x="9" y="13.5" width="4" height="3"/>'), "turn"],
  [ink('<circle cx="15" cy="24" r="1.3"/><circle cx="21" cy="28" r="1.3"/><circle cx="26" cy="23" r="1.3"/><circle cx="18" cy="33" r="1.3"/>'), ink('<ellipse cx="20" cy="14" rx="15" ry="5"/>') + m1('<ellipse cx="20" cy="14" rx="12" ry="3.5"/>') + m3('<rect x="9" y="12" width="22" height="1"/><rect x="9" y="15" width="22" height="1"/><rect x="15" y="11" width="1" height="6"/><rect x="24" y="11" width="1" height="6"/>'), "shake"],
  [m2('<path d="M4 24h32l-4 12H8z"/>'), ink('<path d="M9 24c0-8 5-12 11-12s11 4 11 12z"/>') + m3('<rect x="15" y="17" width="2" height="5" rx="1"/><rect x="21" y="16" width="2" height="6" rx="1"/>'), "knead"],
  [m2('<path d="M7 16h26v12a6 6 0 0 1-6 6H13a6 6 0 0 1-6-6z"/><rect x="4" y="16" width="32" height="3" rx="1.5"/>') + ink('<rect x="17" y="10" width="6" height="3" rx="1.5"/>'), fl('<path d="M14 36c2 2 3 3 3 4h-6c0-1 1-2 3-4zM20 35c2 2 3 4 3 5h-6c0-1 1-3 3-5zM26 36c2 2 3 3 3 4h-6c0-1 1-2 3-4z"/>'), "flicker"],
  /* cloth */
  [m3('<circle cx="27" cy="25" r="7"/><circle cx="33" cy="21" r="5"/><circle cx="21" cy="30" r="5"/><circle cx="32" cy="30" r="5"/>'), ink('<circle cx="7" cy="13" r="3.5"/><circle cx="7" cy="23" r="3.5"/><path d="M9 12l14 7-2 2zM9 24l14-6 1 2z"/>') + m1('<circle cx="7" cy="13" r="1.5"/><circle cx="7" cy="23" r="1.5"/>'), "push"],
  [m2('<path d="M4 20h32l-3 15H7z"/>') + m3('<rect x="4" y="20" width="32" height="3"/>'), ink('<path d="M12 10l4-3h8l4 3-2 4h-2v10H16V14h-2z"/>'), "dip"],
  [m3('<circle cx="14" cy="28" r="7"/><circle cx="22" cy="31" r="6"/><circle cx="29" cy="28" r="6"/>'), ink('<rect x="8" y="9" width="24" height="5" rx="1"/><rect x="10" y="14" width="2" height="7"/><rect x="15" y="14" width="2" height="7"/><rect x="20" y="14" width="2" height="7"/><rect x="25" y="14" width="2" height="7"/><rect x="30" y="14" width="1.6" height="7"/>'), "push"],
  [m2('<path d="M6 20h28v10a6 6 0 0 1-6 6H12a6 6 0 0 1-6-6z"/>') + fl('<rect x="8" y="20" width="24" height="3"/>'), ink('<rect x="16" y="5" width="8" height="19" rx="1"/>') + fl('<rect x="16" y="16" width="8" height="8"/>'), "dip"],
  [fl('<path d="M21 6c6 2 10 5 13 10l-1 1c-3-5-7-8-12-9z"/>'), ink('<rect x="19" y="3" width="2" height="34"/><circle cx="20" cy="37" r="1.4"/>') + m2('<ellipse cx="20" cy="27" rx="7" ry="2.5"/>') + m3('<ellipse cx="20" cy="17" rx="4" ry="7"/>'), "twirl"],
  [m2('<rect x="5" y="5" width="3" height="30"/><rect x="32" y="5" width="3" height="30"/><rect x="5" y="5" width="30" height="3"/><rect x="5" y="32" width="30" height="3"/>'), ink('<rect x="11" y="8" width="1.2" height="24"/><rect x="15" y="8" width="1.2" height="24"/><rect x="19" y="8" width="1.2" height="24"/><rect x="23" y="8" width="1.2" height="24"/><rect x="27" y="8" width="1.2" height="24"/>'), "grow"],
  [ink('<rect x="13" y="4" width="1.4" height="32"/><rect x="26" y="4" width="1.4" height="32"/>') + m2('<rect x="5" y="18" width="30" height="2"/>'), fl('<ellipse cx="13.7" cy="19" rx="3" ry="4.5"/><ellipse cx="26.7" cy="19" rx="3" ry="4.5"/>') + m1('<ellipse cx="13.7" cy="19" rx="1.5" ry="3"/><ellipse cx="26.7" cy="19" rx="1.5" ry="3"/>'), "grow"],
  [m2('<rect x="10" y="6" width="5" height="28"/><rect x="25" y="6" width="5" height="28"/>'), ink('<rect x="6" y="10" width="28" height="5"/><rect x="6" y="26" width="28" height="5"/>') + m2('<rect x="10" y="10" width="5" height="5"/><rect x="25" y="26" width="5" height="5"/>') + m3('<rect x="17" y="18" width="6" height="5"/>'), "grow"],
  [ink('<path d="M4 12h14c4 0 6 4 10 6l8 2v2l-9-2c-4-1-6-5-9-5H4z"/>'), m2('<path d="M4 26h14c4 0 6-4 10-6l8-2v2l-9 2c-4 1-6 5-9 5H4z"/>'), "tug"],
  [m2('<rect x="3" y="18" width="13" height="4" rx="2"/><rect x="24" y="18" width="13" height="4" rx="2"/>'), ink('<circle cx="20" cy="20" r="6"/>') + m1('<circle cx="20" cy="20" r="2.6"/>') + m2('<path d="M17 14c2-3 5-3 7 0l-2 1c-1-2-2-2-3 0z"/>'), "grow"],
  [m2('<rect x="3" y="18" width="13" height="4" rx="2"/><path d="M16 18c3-6 7-6 9-2l-2 1c-2-3-4-2-5 2z"/>'), m2('<rect x="25" y="24" width="12" height="4" rx="2"/><path d="M25 24c-2 4-4 4-6 2l1-2c1 1 2 1 3-1z"/>'), "tug"],
  [m3('<rect x="3" y="20" width="34" height="14"/>') + fl('<rect x="7" y="25" width="4" height="2"/><rect x="14" y="25" width="4" height="2"/><rect x="21" y="25" width="4" height="2"/>'), ink('<rect x="27" y="10" width="2" height="18" rx="1" transform="rotate(45 28 19)"/>') + m1('<circle cx="34" cy="13.5" r=".8"/>'), "stitch"],
  [m3('<path d="M4 8h14l-3 6 4 5-4 5 3 5-3 6H4z"/>'), m3('<path d="M36 8H22l-3 6 4 5-4 5 3 5-3 6h17z"/>'), "tear"],
  /* hides and writing */
  [m2('<path d="M6 34V20a14 14 0 0 1 28 0v14z"/>') + m1('<path d="M9 34V20a11 11 0 0 1 22 0v14z"/>') + fl('<ellipse cx="20" cy="29" rx="4" ry="2.5"/>') + m2('<rect x="3" y="34" width="34" height="3"/>'), ink('<rect x="12" y="12" width="1.2" height="22"/><rect x="17" y="9" width="1.2" height="25"/><rect x="22" y="9" width="1.2" height="25"/><rect x="27" y="12" width="1.2" height="22"/>'), "drop"],
  [m3('<rect x="3" y="32" width="34" height="3"/>'), ink('<path d="M5 26l22-8 2 4-22 7z"/><rect x="27" y="18" width="9" height="5" rx="2" transform="rotate(-20 31 20)"/>'), "chop"],
  [m3('<path d="M12 6h16l3 6 5 2-3 6 3 6-5 2-3 6H12l-3-6-5-2 3-6-3-6 5-2z"/>'), m1('<path d="M15 12h10v16H15z"/>') + m3('<rect x="18" y="12" width="4" height="16"/>'), "peel"],
  [m2('<rect x="4" y="4" width="32" height="2.5"/><rect x="4" y="33.5" width="32" height="2.5"/><rect x="4" y="4" width="2.5" height="32"/><rect x="33.5" y="4" width="2.5" height="32"/>') + m3('<path d="M11 9h18l2 5-2 6 2 6-2 5H11l-2-5 2-6-2-6z"/>'), ink('<circle cx="15" cy="15" r="1"/><circle cx="23" cy="13" r="1"/><circle cx="19" cy="21" r="1"/><circle cx="25" cy="25" r="1"/><circle cx="15" cy="27" r="1"/>'), "fall"],
  [m3('<rect x="6" y="5" width="24" height="31"/>') + ink('<rect x="30" y="4" width="4" height="30" transform="rotate(8 32 19)"/>'), m2('<rect x="9" y="11" width="18" height="1.2"/><rect x="9" y="16" width="18" height="1.2"/><rect x="9" y="21" width="18" height="1.2"/><rect x="9" y="26" width="10" height="1.2"/>'), "draw"],
  [m3('<rect x="3" y="26" width="34" height="9"/>') + m2('<rect x="5" y="29" width="7" height="1"/><rect x="28" y="29" width="7" height="1"/>'), ink('<path d="M10 14h18l2 10H8z"/><rect x="15" y="8" width="8" height="6" rx="2"/>'), "push"],
  [m3('<rect x="4" y="12" width="32" height="20"/>') + m1('<rect x="4" y="22" width="32" height="1"/>') + fl('<rect x="6" y="21.5" width="3" height="2"/><rect x="11" y="21.5" width="3" height="2"/><rect x="16" y="21.5" width="3" height="2"/>'), ink('<path d="M20 22l12-14 3 2-11 13z"/>'), "push"],
  [m3('<rect x="4" y="8" width="28" height="28"/>'), m2('<rect x="8" y="15" width="16" height="2"/><rect x="8" y="23" width="9" height="2"/>') + ink('<path d="M22 30l13-24 3 2-13 24-4 2z"/>'), "draw"],
  [m3('<rect x="4" y="8" width="32" height="26"/>') + m2('<rect x="8" y="16" width="8" height="2"/><rect x="24" y="16" width="8" height="2"/>'), ink('<rect x="14" y="20" width="14" height="8" rx="2" transform="rotate(-20 21 24)"/>') + m2('<rect x="14" y="24" width="7" height="4" transform="rotate(-20 21 24)"/>'), "push"],
  /* building and fire */
  [m2('<rect x="4" y="28" width="15" height="7"/><rect x="21" y="28" width="15" height="7"/><rect x="12" y="20" width="15" height="7"/><rect x="4" y="20" width="7" height="7"/><rect x="28" y="20" width="8" height="7"/>'), m3('<rect x="8" y="12" width="15" height="7"/>'), "drop"],
  [m2('<rect x="4" y="28" width="15" height="7"/><rect x="21" y="28" width="15" height="7"/><rect x="4" y="20" width="10" height="7"/>'), m3('<rect x="22" y="14" width="12" height="7" transform="rotate(25 28 17)"/><rect x="14" y="6" width="10" height="6" transform="rotate(-18 19 9)"/>'), "fall"],
  [ink('<rect x="16" y="18" width="8" height="18"/>') + m2('<rect x="12" y="35" width="16" height="3"/>'), m3('<path d="M20 15c-3-3 2-5-1-9 4 2 5 5 2 8z"/><path d="M24 9c-2-2 1-4 0-6 3 2 3 4 1 6z"/>'), "rise"],
  [ink('<rect x="16" y="20" width="8" height="16"/>') + m2('<rect x="12" y="35" width="16" height="3"/>'), fl('<path d="M20 4c5 5 7 9 7 12a7 7 0 0 1-14 0c0-3 2-7 7-12z"/>') + m1('<path d="M20 11c2 2 3 4 3 5.5a3 3 0 0 1-6 0c0-1.5 1-3.5 3-5.5z"/>'), "flicker"],
  [m3('<rect x="4" y="30" width="32" height="6"/>') + ink('<rect x="22" y="22" width="2" height="8"/>') + fl('<path d="M27 21l3-2-1 3 3 1-3 1z"/>'), ink('<rect x="6" y="10" width="20" height="3" rx="1.5" transform="rotate(-30 16 11.5)"/><rect x="18" y="4" width="7" height="10" rx="1" transform="rotate(-30 21.5 9)"/>'), "chop"],
  [m2('<path d="M3 34V16l11-9 11 9v18z"/>') + m1('<rect x="10" y="22" width="8" height="12"/>') + fl('<path d="M19 28h6v-3l4 4-4 4v-3h-6z"/>'), ink('<rect x="28" y="25" width="9" height="9" rx="1"/>'), "carry"]
];
const miSvg = i => { const m = MI[i]; return m ? `${m[0]}<g class="gd-mv k-${m[2]}">${m[1]}</g>` : ""; };
const BEYOND = [
  ["The rabbinic prohibitions", "Acts the Sages forbade to guard the melakhot.", [s(9, 3)]],
  ["Muktzeh", "Things not to be moved on Shabbat.", [s(23, 1), s(23, 2)]],
  ["Electricity", "Lights, appliances, timers, fridges and lifts.", [s(17, 1), s(17, 6)]],
  ["Weekday activities", "Business, preparing for after Shabbat, and keeping the day's character.", [s(22, 1), s(22, 15)]],
  ["Asking a non-Jew", "When a non-Jew may do a melakha for you.", [s(25, 1)]],
  ["Teḥum Shabbat", "How far one may walk beyond a town.", [s(30, 1)]]
];
const GUIDES = [{ id: "shabbat", name: "Shabbat", he: "שבת", vol: SH, rites: RITES }];

const MARK = "Steps marked † are the usual practice; the sections linked here don't spell them out.";
const FOOT = "A short guide drawn from Peninei Halakha, not Rabbi Melamed's own words. Tap a section to read him.";
const NOT_EN = "This guide is in English for now.";

const guide = id => GUIDES.find(x => x.id === id);
const rite = (gid, rid) => { const gd = guide(gid); return gd && (gd.rites.find(r => r.id === rid) || gd.rites[0]); };
const stepsFor = (r, custom) => (r.steps || []).filter(x => !x.only || x.only === (custom || (r.custom && r.custom.def)));
/* the drawing's state after step i (-1: before the first) */
function stateAt(r, custom, i) {
  const st = Object.assign({}, r.init || {}); stepsFor(r, custom).slice(0, i + 1).forEach(x => Object.assign(st, x.set || {})); return st;
}
const lastState = (r, custom) => stateAt(r, custom, stepsFor(r, custom).length - 1);

/* c: {gid, rid, custom, lang, animate, still, R, esc, ext, play, style, src(id, sec) → button html, fold} from app.js */
function html(c) {
  const r = rite(c.gid, c.rid); if (!r) return "";
  const esc = c.esc, R = c.R, srcs = list => (list || []).map(([id, sec]) => c.src(id, sec)).join("");
  const head = `<div class="lc-head"><div class="eyebrow">${esc(R(r.eyebrow))}</div></div>`;
  const notEn = c.lang && c.lang !== "en" ? `<p class="lc-note">${esc(NOT_EN)}</p>` : "";
  if (r.list) return melHTML(c, r, head + notEn, srcs);
  const custom = r.custom ? (r.custom.opts.some(o => o[0] === c.custom) ? c.custom : r.custom.def) : null;
  const steps = stepsFor(r, custom);
  const stepLis = steps.map((x, i) => `<li data-step="${x.id}"><button class="gd-n" data-act="guidestep" data-i="${i}" aria-label="Show step ${i + 1}">${i + 1}</button><span class="lc-tx">${esc(R(x.t))}${x.mark ? "<sup>†</sup>" : ""}</span><span class="lc-srcs">${srcs(x.src)}</span></li>`).join("");
  const cust = r.custom ? `<div class="gd-custom"><span class="lc-nl" id="gd-cl-${r.id}">${esc(r.custom.label)}</span>
      <div class="seg" role="radiogroup" aria-labelledby="gd-cl-${r.id}">${r.custom.opts.map(([v, l]) => `<button role="radio" aria-checked="${v === custom}" class="${v === custom ? "on" : ""}" data-act="guidecustom" data-v="${v}">${esc(l)}</button>`).join("")}</div>
      <p class="lc-note">${esc(R(r.custom.notes[custom]))}</p></div>` : "";
  const bless = (r.bless || []).map((b, i) => {
    const num = `<div class="lc-bn"><b>${i + 1}</b>${b.label ? `<span class="lc-only">${esc(R(b.label))}</span>` : ""}</div>`;
    if (b.alts) return `<div class="lc-b">${num}${b.alts.map(([l, he, tl, tr]) => `<div class="gd-alt"><span class="gd-altl">${esc(R(l))}</span>
        <p class="lc-he" lang="he" dir="rtl">${esc(HE_HEAD + he)}</p><p class="lc-tl"><i>${esc(R(HEAD + tl))}</i></p><p class="lc-tr">${esc(R(HEAD_T + tr))}</p></div>`).join("")}
        <span class="lc-srcs">${srcs(b.src)}</span></div>`;
    return `<div class="lc-b">${num}<p class="lc-he" lang="he" dir="rtl">${esc(b.he)}</p>${b.tl ? `<p class="lc-tl"><i>${esc(R(b.tl))}</i></p>` : ""}<p class="lc-tr">${esc(R(b.tr))}</p>${b.src ? `<span class="lc-srcs">${srcs(b.src)}</span>` : ""}</div>`;
  }).join("");
  const st = c.animate ? Object.assign({}, r.init || {}) : lastState(r, custom);
  const ov = r.ovadia ? `<div class="lc-ovadia"><h3>Rav Ovadia Yosef</h3><p>${esc(R(r.ovadia.t))}</p><div class="lc-hy">${r.ovadia.links.map(([l, u]) => `<a class="tool" href="${u}" target="_blank" rel="noopener">${c.ext}<span>${esc(R(l))}</span></a>`).join("")}</div></div>` : "";
  return `<section class="panel lightcard guidecard" data-gid="${c.gid}" data-rite="${r.id}" data-custom="${custom || ""}">
    ${head}${notEn}
    <div class="lc-art tint gd-art" style="${c.style}" role="img" aria-label="${esc(R(r.intro))}">${ART[r.id] ? ART[r.id](st) : ""}</div>
    <p class="lc-cap" aria-live="polite">${esc(R(r.intro))}</p>
    ${cust}
    ${c.still ? "" : `<div class="lc-ctl"><button class="btn gold lc-play" data-act="guideplay">${c.play}Show me</button><span class="lc-note">or tap a step's number</span></div>`}
    <ol class="lc-steps gd-steps">${stepLis}</ol>
    ${bless ? `<div class="lc-bless"><h3>${r.bless.length > 1 ? "The berakhot" : "The berakha"}</h3>${bless}${r.nusach ? `<p class="lc-note">${esc(R(r.nusach))}</p>` : ""}</div>` : ""}
    ${r.before ? `<details class="lc-before"${c.fold ? "" : " open"}><summary>Before you start</summary><dl>${r.before.map(([h, t, src]) => `<div><dt>${esc(R(h))}</dt><dd>${esc(R(t))} <span class="lc-srcs">${srcs(src)}</span></dd></div>`).join("")}</dl></details>` : ""}
    ${ov}
    ${steps.some(x => x.mark) ? `<p class="lc-foot">${esc(MARK)}</p>` : ""}
    <p class="lc-foot">${esc(FOOT)}</p>
  </section>`;
}
function melHTML(c, r, head, srcs) {
  const esc = c.esc, R = c.R, gsel = +c.custom || 0;
  let n = 0;
  const pic = (i, cls) => `<span class="${cls} tint" style="${c.style}" aria-hidden="true"><svg class="cv" viewBox="0 0 40 40" focusable="false"><rect class="m1" width="40" height="40"/>${miSvg(i)}</svg></span>`;
  const icon = i => pic(i, "gd-mi");
  const groups = MEL.map(([gname, list], gi) => `<div class="gd-grp" data-g="${gi + 1}"><h3>${esc(gname)} <span class="gd-cnt">${list.length}</span></h3>
    ${list.map(([name, he, what, today, src]) => `<details class="gd-mel" data-i="${n}"><summary>${icon(n)}<b>${esc(R(name))}</b><span class="gd-he" lang="he" dir="rtl">${esc(he)}</span><span class="gd-what">${esc(what)}</span></summary>
      ${pic(n++, "gd-big")}<p>${esc(R(today))}</p><span class="lc-srcs">${srcs(src)}</span></details>`).join("")}</div>`).join("");
  const segs = [["0", "All 39"]].concat(MEL.map(([n, l], i) => [String(i + 1), `${n} (${l.length})`]));
  return `<section class="panel lightcard guidecard melcard" data-gid="${c.gid}" data-rite="${r.id}" data-g="${gsel}">
    ${head}
    <div class="lc-art tint gd-art" style="${c.style}" role="img" aria-label="The 39 melakhot in four groups">${melArt()}</div>
    <p class="lc-note">${esc(R(r.intro))} <span class="lc-srcs">${srcs(r.src)}</span></p>
    <div class="seg gd-groups" role="radiogroup" aria-label="Show a group">${segs.map(([v, l]) => `<button role="radio" aria-checked="${+v === gsel}" class="${+v === gsel ? "on" : ""}" data-act="guidecustom" data-v="${v}">${esc(l)}</button>`).join("")}</div>
    <div class="gd-list">${groups}</div>
    <div class="lc-before gd-beyond"><h3>Beyond the 39</h3><dl>${BEYOND.map(([h, t, src]) => `<div><dt>${esc(R(h))}</dt><dd>${esc(R(t))} <span class="lc-srcs">${srcs(src)}</span></dd></div>`).join("")}</dl></div>
    <p class="lc-foot">The four groups follow the order of the Mishna. ${esc(FOOT)}</p>
  </section>`;
}
/* the drawing and the list at step i */
function apply(root, st) { root.querySelectorAll(".gd-art [data-k]").forEach(el => { el.dataset.s = st[el.dataset.k] || "on"; }); }
function show(root, c, i) {
  const r = rite(c.gid, c.rid); if (!root || !r || r.list) return;
  const steps = stepsFor(r, root.dataset.custom || c.custom), x = steps[i]; if (!x) return;
  stop(); apply(root, stateAt(r, root.dataset.custom, i));
  root.querySelectorAll(".gd-steps li").forEach((li, j) => li.classList.toggle("now", j === i));
  const cap = root.querySelector(".lc-cap"); if (cap) cap.textContent = c.R(x.cap);
}
let timers = [];
function stop() { timers.forEach(clearTimeout); timers = []; }
const STEP = 2.8;   // seconds per step
function run(root, c) {
  stop(); const r = rite(c.gid, c.rid); if (!root || !r || r.list) return;
  const steps = stepsFor(r, root.dataset.custom || c.custom), cap = root.querySelector(".lc-cap");
  apply(root, Object.assign({}, r.init || {}));
  root.querySelectorAll(".gd-steps li").forEach(li => li.classList.remove("now"));
  steps.forEach((x, i) => timers.push(setTimeout(() => {
    apply(root, stateAt(r, root.dataset.custom, i));
    root.querySelectorAll(".gd-steps li").forEach((li, j) => li.classList.toggle("now", j === i));
    if (cap) cap.textContent = c.R(x.cap);
  }, Math.round((.4 + i * STEP) * 1000))));
  timers.push(setTimeout(() => { root.querySelectorAll(".gd-steps li").forEach(li => li.classList.remove("now")); if (cap) cap.textContent = c.R(r.intro); },
    Math.round((.4 + steps.length * STEP) * 1000)));
}
/* the small drawing for a tile on Home and the index: the rite's last state */
function thumb(gid, rid) { const r = rite(gid, rid); return !r ? "" : r.list ? melArt() : ART[r.id] ? ART[r.id](lastState(r)) : ""; }
/* which rite has a fold in a chapter */
function forChapter(id) { for (const gd of GUIDES) for (const r of gd.rites) if ((r.ch || []).includes(id)) return { gid: gd.id, rid: r.id, name: r.name }; return null; }
window.PEARLS_GUIDES = { GUIDES, MEL, MI, html, run, stop, show, thumb, forChapter, guide, rite, stepsFor, STEP };
})();
