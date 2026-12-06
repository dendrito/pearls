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
      tl: HEAD + "asher kideshanu be-mitzvotav ve-tzivanu lehadlik ner shel Shabbat.",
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
      { id: "cover", t: "Cover the ḥallot. They stay covered until after Kiddush.", cap: "Cover the ḥallot", src: [s(6, 8)] },
      { id: "fill", t: "Fill a whole, clean cup that holds a revi’it (75 ml) with wine, right to the top.", cap: "Fill the cup", src: [s(6, 5), s(6, 6)], set: { wine: "on" } },
      { id: "lift", t: "Take the cup in both hands, then hold it in your right hand, a tefaḥ (about 8 cm) above the table, and look at it.", cap: "Lift the cup", src: [s(6, 6)], set: { cup: "up" } },
      { id: "stand", t: "Sephardim stand for Kiddush, following the Arizal; the Shulḥan Arukh (271:10) has Va-yekhulu said standing. Many Ashkenazim sit.", cap: "Stand", src: [s(6, 8)] },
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
        tl: HEAD + "asher kideshanu be-mitzvotav ve-ratza vanu, ve-Shabbat kodsho be-ahava u-v-ratzon hinḥilanu, zikaron le-ma’aseh vereshit. Teḥilla le-mikra’ei kodesh, zekher li-tziat Mitzrayim. Ve-Shabbat kodshekha be-ahava u-v-ratzon hinḥaltanu. Barukh ata Adonai, mekaddesh ha-Shabbat.",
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
      { id: "hold", t: "Uncover the ḥallot and hold both loaves (leḥem mishneh) as you say ha-motzi.", cap: "Two loaves, ha-motzi", src: [s(7, 3), s(3, 1, "10")], set: { challa: "up" } },
      { id: "cut", t: "Cut one loaf and eat at once. On Shabbat, don't cut into it before the berakha.", cap: "Cut and eat", src: [s(7, 3), s(3, 3, "10")], set: { challa: "on", knife: "on" } }
    ],
    bless: [
      { he: HE_HEAD + "אֲשֶׁר קִדְּשָׁנוּ בְּמִצְוֹתָיו וְצִוָּנוּ עַל נְטִילַת יָדַיִם.", tl: HEAD + "asher kideshanu be-mitzvotav ve-tzivanu al netilat yadayim.",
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
    ovadia: { t: "Halacha Yomit, following Rav Ovadia Yosef: Sephardim say the berakha that fits the fragrance in hand, not minei vesamim for everything. Strictly, the Shulḥan Arukh does not require you to go looking for fragrance or a flame, but it is better to have both; Rav Ovadia once used a lemon, with ha-noten rei’aḥ tov ba-peirot.",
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
/* ---------- the festivals (2.10) ---------- */
const sheaf = (x, y) => m3(`<rect x="${x + 4}" y="${y}" width="2" height="20"/><rect x="${x}" y="${y + 2}" width="2" height="16" transform="rotate(-12 ${x + 1} ${y + 10})"/><rect x="${x + 8}" y="${y + 2}" width="2" height="16" transform="rotate(12 ${x + 9} ${y + 10})"/>`) + ink(`<rect x="${x + 1}" y="${y + 12}" width="8" height="2"/>`);
const candle = (x, y, h = 20) => ink(`<rect x="${x}" y="${y}" width="5" height="${h}"/>`);
const dots = (x, y, n, gap) => Array.from({ length: n }, (_, i) => `<circle cx="${x + i * gap}" cy="${y}" r="1.7"/>`).join("");
Object.assign(ART, {
  /* the search: a single-wick candle, the ten wrapped pieces, the bag */
  bedika: st => wrap(
    m2('<rect x="0" y="84" width="100" height="16"/>') + m3('<rect x="8" y="14" width="34" height="26"/>') + m1('<rect x="24" y="14" width="2" height="26"/><rect x="8" y="26" width="34" height="2"/>') +
    g(st, "crumbs", m3('<rect x="12" y="78" width="7" height="5" rx="1"/><rect x="58" y="79" width="6" height="4" rx="1"/><rect x="80" y="62" width="7" height="5" rx="1"/><rect x="48" y="50" width="6" height="4" rx="1"/>')) +
    g(st, "candle", candle(66, 40, 16) + ink('<rect x="62" y="56" width="13" height="4" rx="2"/>') + g(st, "flame", fl(tear(68.5, 28, 1.3)))) +
    g(st, "bag", ink('<path d="M14 64h18l-2 20h-14z"/>') + m3('<rect x="20" y="60" width="6" height="5"/>'))),
  /* the burning: a fire in a bin, the bread, and the morning sun */
  biur: st => wrap(
    m2('<rect x="0" y="86" width="100" height="14"/>') + g(st, "sun", fl('<circle cx="80" cy="20" r="8"/>')) +
    ink('<path d="M30 62h40l-4 24h-32z"/>') + m1('<rect x="30" y="68" width="40" height="2"/>') +
    g(st, "bread", m3('<ellipse cx="43" cy="58" rx="9" ry="5"/><ellipse cx="58" cy="57" rx="7" ry="4"/>')) +
    g(st, "fire", fl(tear(41, 30, 2.2) + tear(53, 36, 1.6) + tear(60, 42, 1.1)))),
  /* the Seder table: the plate and three matzot, the cup, karpas, maror, the afikoman, the door */
  seder: st => wrap(
    m2('<rect x="0" y="84" width="100" height="16"/>') +
    g(st, "door", m3('<rect x="72" y="8" width="22" height="40"/>') + ink('<rect x="74" y="10" width="18" height="38"/>') + m1('<circle cx="89" cy="30" r="1.6"/>')) +
    m3('<ellipse cx="52" cy="76" rx="28" ry="6"/>') +
    g(st, "matzot", m1('<rect x="32" y="62" width="40" height="4"/>') + g(st, "mid", m1('<rect x="32" y="56" width="40" height="4"/>')) + m1('<rect x="32" y="50" width="40" height="4"/>') + ink(dots(36, 52, 6, 6.4) + dots(36, 64, 6, 6.4))) +
    g(st, "karpas", m3('<path d="M38 74c2-8 8-8 10 0z"/>')) + g(st, "maror", m3('<path d="M58 74c0-7 4-9 6-9s6 2 6 9z"/>')) +
    g(st, "afik", ink('<path d="M80 70l12-6v14l-12 6z"/>') + m1('<rect x="83" y="70" width="6" height="1.6"/>')) +
    g(st, "water", m3('<circle cx="16" cy="44" r="1.6"/><circle cx="20" cy="48" r="1.6"/><circle cx="17" cy="52" r="1.6"/>')) +
    g(st, "cup", cup(6, 52) + g(st, "wine", wine(6, 52)))),
  /* counting the Omer: the moon, a sheaf, seven weeks of seven */
  omer: st => wrap(
    g(st, "moon", m3('<circle cx="18" cy="18" r="8"/>') + m1('<circle cx="22" cy="15" r="7"/>')) + sheaf(78, 8) +
    m2('<rect x="16" y="38" width="68" height="54" rx="2"/>') +
    ["w1", "w2", "w3", "w4", "w5", "w6", "w7"].map((w, i) => g(st, w, m3(Array.from({ length: 7 }, (_, j) => `<rect x="${20 + j * 9}" y="${42 + i * 7}" width="6" height="5"/>`).join("")))).join("")),
  /* the sukka: walls, sekhakh, stars through it, the table and the lamp */
  sukka: st => wrap(
    m2('<rect x="0" y="88" width="100" height="12"/>') +
    g(st, "stars", m3('<circle cx="20" cy="10" r="1.6"/><circle cx="46" cy="6" r="1.4"/><circle cx="70" cy="11" r="1.6"/><circle cx="88" cy="5" r="1.2"/>')) +
    g(st, "walls", ink('<rect x="12" y="34" width="4" height="54"/><rect x="84" y="34" width="4" height="54"/>') + m3('<rect x="16" y="40" width="68" height="48"/>') + m1('<rect x="16" y="40" width="68" height="2"/>')) +
    g(st, "sekhakh", m3('<rect x="8" y="26" width="84" height="5" rx="2"/>') + ink('<rect x="14" y="22" width="2" height="12" transform="rotate(30 15 28)"/><rect x="34" y="21" width="2" height="12" transform="rotate(-25 35 27)"/><rect x="56" y="22" width="2" height="12" transform="rotate(28 57 28)"/><rect x="76" y="21" width="2" height="12" transform="rotate(-30 77 27)"/>')) +
    g(st, "lamp", fl(tear(48.5, 46, 1.1)) + ink('<rect x="47" y="56" width="5" height="4"/>')) +
    g(st, "table", ink('<rect x="28" y="66" width="44" height="4"/><rect x="32" y="70" width="3" height="18"/><rect x="65" y="70" width="3" height="18"/>') + m1('<ellipse cx="42" cy="63" rx="7" ry="3"/>'))),
  /* the four species: the lulav bundle and the etrog */
  lulav: st => wrap(
    m2('<rect x="0" y="90" width="100" height="10"/>') +
    g(st, "bundle", ink('<rect x="44" y="8" width="5" height="82"/>') + m3('<rect x="38" y="44" width="4" height="34" rx="2"/><rect x="51" y="44" width="4" height="34" rx="2"/>') +
      m2('<rect x="34" y="40" width="3" height="30" rx="1.5"/><rect x="56" y="40" width="3" height="30" rx="1.5"/>') + m1('<rect x="40" y="66" width="13" height="3"/><rect x="40" y="74" width="13" height="3"/>')) +
    g(st, "etrog", fl('<ellipse cx="74" cy="66" rx="11" ry="9"/>') + ink('<rect x="72.5" y="54" width="3" height="4"/><rect x="73" y="75" width="2" height="3"/>'))),
  /* the shofar and its three sounds: teki'a, shevarim, teru'a */
  shofar: st => wrap(
    ink('<path d="M8 70c12 2 30-4 44-18 6-6 14-10 24-10h8v14h-8c-8 0-14 4-20 10-16 14-36 20-48 16z"/>') + m3('<rect x="84" y="40" width="4" height="18" rx="2"/>') +
    g(st, "tk", m3('<rect x="20" y="14" width="64" height="5" rx="2.5"/>')) +
    g(st, "sh", m3('<rect x="20" y="24" width="16" height="5" rx="2.5"/><rect x="44" y="24" width="16" height="5" rx="2.5"/><rect x="68" y="24" width="16" height="5" rx="2.5"/>')) +
    g(st, "tr", m3(dots(22, 37, 9, 7.7)))),
  /* the simanim: the ḥalla with honey, dates, apple, pomegranate, a fish head */
  simanim: st => wrap(
    m2('<rect x="0" y="84" width="100" height="16"/>') + m3('<ellipse cx="50" cy="76" rx="40" ry="7"/>') +
    g(st, "halla", m3('<ellipse cx="24" cy="66" rx="12" ry="7"/>') + m1('<rect x="18" y="62" width="1.5" height="8"/><rect x="26" y="62" width="1.5" height="8"/>')) +
    g(st, "honey", ink('<rect x="38" y="54" width="12" height="16" rx="2"/>') + fl('<rect x="40" y="60" width="8" height="8"/>')) +
    g(st, "dates", ink('<ellipse cx="58" cy="70" rx="3" ry="4.6"/><ellipse cx="64" cy="71" rx="3" ry="4.6"/>')) +
    g(st, "apple", fl('<circle cx="76" cy="66" r="7"/>') + ink('<rect x="75" y="56" width="2" height="4"/>')) +
    g(st, "pom", ink('<circle cx="88" cy="70" r="5"/>') + m3('<rect x="86.5" y="63" width="3" height="3"/>'))),
  /* Yom Kippur: two lights, the shoes set aside, the gates of Ne'ila, the closing shofar */
  kippur: st => wrap(
    m2('<rect x="0" y="86" width="100" height="14"/>') +
    g(st, "gates", m3('<rect x="58" y="10" width="34" height="50"/>') + ink('<rect x="60" y="12" width="14" height="48"/><rect x="76" y="12" width="14" height="48"/>')) +
    candle(16, 58, 28) + candle(28, 58, 28) + g(st, "flames", fl(tear(18.5, 46) + tear(30.5, 46))) +
    g(st, "shoes", ink('<path d="M50 80h16c4 0 6 2 6 6h-22z"/><path d="M74 80h14c4 0 6 2 6 6h-20z"/>')) +
    g(st, "shofar", ink('<path d="M44 34c10 0 16-8 26-8h4v6h-4c-8 0-14 8-26 8z"/>'))),
  /* the Megilla: the scroll unrolled */
  megilla: st => wrap(
    m2('<rect x="0" y="88" width="100" height="12"/>') +
    ink('<rect x="12" y="20" width="10" height="60" rx="5"/>') +
    g(st, "scroll", m3('<rect x="22" y="24" width="56" height="52"/>') + ink('<rect x="28" y="30" width="44" height="2"/><rect x="28" y="36" width="40" height="2"/><rect x="28" y="42" width="44" height="2"/><rect x="28" y="48" width="38" height="2"/><rect x="28" y="54" width="44" height="2"/>')) +
    g(st, "sons", ink('<rect x="28" y="62" width="10" height="2"/><rect x="62" y="62" width="10" height="2"/><rect x="28" y="67" width="10" height="2"/><rect x="62" y="67" width="10" height="2"/>')) +
    ink('<rect x="78" y="20" width="10" height="60" rx="5"/>')),
  /* the day of Purim: a gift for the poor, a parcel of two foods, the meal */
  purimday: st => wrap(
    m2('<rect x="0" y="86" width="100" height="14"/>') +
    g(st, "coins", fl('<circle cx="16" cy="30" r="6"/><circle cx="30" cy="34" r="6"/>') + ink('<rect x="14" y="28" width="4" height="4"/><rect x="28" y="32" width="4" height="4"/>')) +
    g(st, "manot", ink('<rect x="54" y="20" width="34" height="24" rx="2"/>') + m3('<circle cx="64" cy="18" r="6"/><rect x="74" y="10" width="8" height="12" rx="2"/>')) +
    g(st, "meal", m3('<ellipse cx="40" cy="76" rx="22" ry="6"/>') + ink('<ellipse cx="40" cy="72" rx="12" ry="5"/>') + cup(66, 54) + wine(66, 54))),
  /* Yom Tov lights: two candles and the match set down to burn out */
  ytcandles: st => wrap(
    m2('<rect x="0" y="80" width="100" height="20"/>') + m3('<rect x="33" y="76" width="11" height="4"/><rect x="56" y="76" width="11" height="4"/>') +
    candle(36, 54, 22) + candle(59, 54, 22) + g(st, "flames", fl(tear(38.5, 41.5) + tear(61.5, 41.5))) +
    g(st, "match", ink('<rect x="12" y="60" width="16" height="2" transform="rotate(-20 20 61)"/>') + fl('<circle cx="12" cy="64" r="2.4"/>')) +
    g(st, "cup", cup(74, 54) + wine(74, 54))),
  /* eruv tavshilin: bread and a cooked egg, kept for Shabbat */
  eruv: st => wrap(
    m2('<rect x="0" y="84" width="100" height="16"/>') + m3('<ellipse cx="50" cy="78" rx="34" ry="6"/>') +
    g(st, "food", m3('<ellipse cx="40" cy="68" rx="16" ry="9"/>') + m1('<rect x="32" y="62" width="1.6" height="10"/><rect x="40" y="61" width="1.6" height="12"/><rect x="48" y="62" width="1.6" height="10"/>') + fl('<ellipse cx="68" cy="68" rx="7" ry="9"/>')) +
    g(st, "shabbat", candle(78, 22, 16) + candle(88, 22, 16) + fl(tear(80.5, 10) + tear(90.5, 10))))
});
const MH = "אֲשֶׁר קִדְּשָׁנוּ בְּמִצְוֹתָיו וְצִוָּנוּ ", MTL = "asher kideshanu be-mitzvotav ve-tzivanu ", MTR = "Who has sanctified us with His mitzvot and commanded us ";
const B = (he, tl, tr, src, label) => ({ he: HE_HEAD + he, tl: HEAD + tl, tr: HEAD_T + tr, src, label });
const BM = (he, tl, tr, src, label) => B(MH + he, MTL + tl, MTR + tr, src, label);
const SHE = (src, label) => B("שֶׁהֶחֱיָנוּ וְקִיְּמָנוּ וְהִגִּיעָנוּ לַזְּמַן הַזֶּה.", "she-heḥeyanu ve-kiyemanu ve-higi’anu la-zeman ha-zeh.", "Who has given us life, sustained us and brought us to this time.", src, label);
const PS = (ch, sec) => s(ch, sec, "04"), ZM = (ch, sec) => s(ch, sec, "05"), FE = (ch, sec) => s(ch, sec, "12"), SK = (ch, sec) => s(ch, sec, "13"), YN = (ch, sec) => s(ch, sec, "15");

const PESAH = [
  { id: "bedika", name: "The search for ḥametz", eyebrow: "How to search for ḥametz", ch: ["04-04"],
    intro: "On the night of the 14th of Nisan, the night before Pesaḥ, search the home for ḥametz by the light of a candle.",
    init: { crumbs: "off", candle: "on", flame: "off", bag: "off" },
    steps: [
      { id: "hide", t: "Before the search, many hide ten small pieces of bread, each one wrapped, for the search to find. The Arizal did so.", cap: "Ten pieces, hidden", src: [PS(4, 9)], set: { crumbs: "on" } },
      { id: "light", t: "At nightfall, light a wax candle with a single wick. A torch of several wicks is not used; a flashlight is allowed.", cap: "A candle, one wick", src: [PS(4, 1), PS(4, 5)], set: { flame: "on" } },
      { id: "bless", t: "Say the berakha al bi’ur ḥametz. Don't talk between the berakha and the start of the search.", cap: "Al bi’ur ḥametz", src: [PS(4, 3)] },
      { id: "search", t: "Search everywhere ḥametz may have been brought: the kitchen, where you eat, rooms, porches and storage, the car, and children's pockets and closets.", cap: "Search every corner", src: [PS(4, 4)], set: { candle: "up" } },
      { id: "keep", t: "Put what you find, with the ten pieces, in a bag to be burned in the morning.", cap: "Into the bag, for the morning", src: [PS(5, 4)], set: { crumbs: "off", bag: "on", candle: "on" } },
      { id: "bitul", t: "Then say the first bitul, over the ḥametz you didn't find.", cap: "Bitul, for what you didn't find", src: [PS(5, 1)], set: { flame: "off" } }
    ],
    bless: [
      BM("עַל בִּעוּר חָמֵץ.", "al bi’ur ḥametz.", "concerning the removal of ḥametz.", [PS(4, 3)]),
      { label: "Bitul at night", text: true, he: "כָּל חֲמִירָא וַחֲמִיעָא דְּאִכָּא בִרְשׁוּתִי, דְּלָא חֲזִתֵּהּ וּדְלָא בִעַרְתֵּהּ, לִבָּטֵל וְלֶהֱוֵי הֶפְקֵר כְּעַפְרָא דְאַרְעָא.",
        tl: "Kol ḥamira ve-ḥami’a de-ika bi-rshuti, de-lo ḥazitei u-delo bi’artei, li-vtil u-lehavi hefker ke-afra de-ar’a.",
        tr: "All ḥametz and leaven in my possession that I have not seen and have not removed shall be nullified and become ownerless, like the dust of the earth.", src: [PS(5, 1)] }
    ],
    nusach: "The bitul is in the Aramaic Peninei Halakha gives (the Ashkenazi wording). It can also be said in Hebrew; the Sephardi wording names only ḥametz and only nullification.",
    before: [
      ["When", "At nightfall, the start of the 14th of Nisan. Some activities are not begun shortly before it.", [PS(4, 1), PS(4, 2)]],
      ["The cleaning", "Rooms cleaned for Pesaḥ still need the search; what the cleaning covers.", [PS(4, 8)]],
      ["Travelling", "If you will be away, how to search before you go.", [PS(4, 10)]]
    ],
    ovadia: { t: "Halacha Yomit, following Rav Ovadia Yosef, has the search by the light of a wax candle, a small flashlight if there is no candle, about twenty minutes after sunset, through every room that ḥametz may have reached, balconies and cars included. The bitul must be said in a language you understand.",
      links: [["Searching for and renouncing ḥametz", HY(1930)]] } },

  { id: "biur", name: "Burning the ḥametz", eyebrow: "How to burn and renounce ḥametz", ch: ["04-05"],
    intro: "On the morning of the 14th, finish eating ḥametz, burn what is left, and renounce all of it, before the time runs out.",
    init: { sun: "on", bread: "on", fire: "off" },
    steps: [
      { id: "eat", t: "Ḥametz may be eaten during the first four seasonal hours of the morning; from the fifth it may not be eaten.", cap: "Eat until the fifth hour", src: [PS(3, 6)] },
      { id: "burn", t: "Burn the ḥametz from the night's search and whatever is left. Any way of destroying it fulfils the mitzva; burning is the custom.", cap: "Burn it", src: [PS(5, 4)], set: { fire: "on" } },
      { id: "kezayit", t: "Once a kezayit has burned, the mitzva of burning is done.", cap: "A kezayit has burned", src: [PS(5, 4)], set: { bread: "off" } },
      { id: "bitul", t: "Say the second bitul, over all your ḥametz, before the fifth seasonal hour ends.", cap: "The second bitul", src: [PS(5, 1)], set: { fire: "dim" } },
      { id: "sixth", t: "From the sixth hour no benefit at all may be had from ḥametz.", cap: "From the sixth hour, no benefit", src: [PS(3, 6)], set: { fire: "off" } }
    ],
    bless: [
      { label: "Bitul in the morning", text: true, he: "כָּל חֲמִירָא וַחֲמִיעָא דְּאִכָּא בִרְשׁוּתִי, דַּחֲזִתֵּהּ וּדְלָא חֲזִתֵּהּ, דְּבִעַרְתֵּהּ וּדְלָא בִעַרְתֵּהּ, לִבָּטֵל וְלֶהֱוֵי הֶפְקֵר כְּעַפְרָא דְאַרְעָא.",
        tl: "Kol ḥamira ve-ḥami’a de-ika bi-rshuti, de-ḥazitei u-delo ḥazitei, de-bi’artei u-delo bi’artei, li-vtil u-lehavi hefker ke-afra de-ar’a.",
        tr: "All ḥametz and leaven in my possession, whether I have seen it or not, whether I have removed it or not, shall be nullified and become ownerless, like the dust of the earth.", src: [PS(5, 1)] }
    ],
    nusach: "No berakha is said over the burning or the bitul; the berakha of the night's search covers them.",
    before: [
      ["The hours", "Seasonal hours divide the daylight into twelve; your calendar gives the times for eating and for burning.", [PS(3, 6)]],
      ["Ḥametz in the bin", "Ḥametz thrown in the rubbish before the time.", [PS(5, 5)]],
      ["Found later", "Ḥametz found after the prohibition has begun, or on Pesaḥ.", [PS(5, 6)]]
    ] },

  { id: "seder", name: "The Seder", eyebrow: "The order of the Seder, Kadesh to Nirtza", ch: ["04-16"],
    intro: "Kadesh, Urḥatz, Karpas, Yaḥatz, Magid, Raḥtza, Motzi, Matza, Maror, Korekh, Shulḥan orekh, Tzafun, Barekh, Hallel, Nirtza.",
    init: { cup: "on", wine: "off", water: "off", matzot: "on", mid: "on", afik: "off", karpas: "on", maror: "on", door: "off" },
    steps: [
      { id: "kadesh", t: "Kadesh: fill everyone's cup and make Kiddush. Everyone drinks most of the cup, reclining to the left: the first of the four cups.", cap: "Kadesh: Kiddush, the first cup", src: [PS(16, 5), PS(16, 9), PS(16, 11)], set: { wine: "on", cup: "up" } },
      { id: "urhatz", t: "Urḥatz: wash the hands from a cup, without a berakha.", cap: "Urḥatz: wash, no berakha", src: [PS(16, 14)], set: { cup: "on", water: "on" } },
      { id: "karpas", t: "Karpas: dip a little vegetable, less than a kezayit, in salt water or vinegar. Say borei peri ha-adama, meaning it for the maror too. No need to recline.", cap: "Karpas", src: [PS(16, 15)], set: { water: "off", karpas: "up" } },
      { id: "yahatz", t: "Yaḥatz: break the middle matza. Wrap the larger piece for the afikoman and put it away; the smaller goes back between the two whole matzot.", cap: "Yaḥatz: break the middle matza", src: [PS(16, 16)], set: { karpas: "off", mid: "dim", afik: "on" } },
      { id: "magid", t: "Magid: lift the matzot for Ha laḥma anya, take the plate away, pour the second cup and tell the story, from Ma nishtana to the first part of Hallel. Drink the second cup.", cap: "Magid: tell the story", src: [PS(16, 17), PS(16, 18), PS(16, 21)], set: { matzot: "up", wine: "on" } },
      { id: "rahtza", t: "Raḥtza: wash the hands again, now with the berakha al netilat yadayim.", cap: "Raḥtza: wash, with the berakha", src: [PS(16, 26)], set: { matzot: "on", water: "on" } },
      { id: "matza", t: "Motzi, Matza: hold all three matzot and say ha-motzi; put down the bottom one and say al akhilat matza. Eat a kezayit from the top and one from the middle together, reclining.", cap: "Motzi, Matza", src: [PS(16, 26), PS(16, 23)], set: { water: "off", matzot: "up" } },
      { id: "maror", t: "Maror: touch a kezayit of maror (lettuce is best) to the ḥaroset and shake it off. Say al akhilat maror and eat.", cap: "Maror", src: [PS(16, 27)], set: { matzot: "on", maror: "up" } },
      { id: "korekh", t: "Korekh: a kezayit of maror in a kezayit of matza, dipped in ḥaroset. Say zekher le-Mikdash ke-Hillel and eat it reclining. Don't talk between the matza's berakha and korekh.", cap: "Korekh: Hillel's sandwich", src: [PS(16, 28)], set: { maror: "off" } },
      { id: "shulhan", t: "Shulḥan orekh: the festive meal. Most Sephardim and all Ashkenazim eat no roasted meat tonight.", cap: "Shulḥan orekh: the meal", src: [PS(16, 32)] },
      { id: "tzafun", t: "Tzafun: eat a kezayit of the afikoman, still wanting to eat, in one place, before midnight if you can. After it, only water.", cap: "Tzafun: the afikoman", src: [PS(16, 33), PS(16, 31)], set: { afik: "up" } },
      { id: "barekh", t: "Barekh: fill the third cup, say Birkat ha-mazon over it, and drink.", cap: "Barekh: the third cup", src: [PS(16, 6)], set: { afik: "off", cup: "up" } },
      { id: "hallel", t: "Hallel: pour the fourth cup. Say Shefokh ḥamatkha (some open the door), the rest of Hallel and the Great Hallel. Drink the fourth cup, then say al ha-gefen.", cap: "Hallel: the fourth cup", src: [PS(16, 35)], set: { door: "on" } },
      { id: "nirtza", t: "Nirtza: the songs. Some drink the fourth cup only after a few of them; keep your family's custom.", cap: "Nirtza", src: [PS(16, 35)], set: { cup: "on", wine: "off" } }
    ],
    bless: [
      B("בּוֹרֵא פְּרִי הָאֲדָמָה.", "borei peri ha-adama.", "Who creates the fruit of the earth.", [PS(16, 15)], "Over the karpas"),
      BM("עַל נְטִילַת יָדָיִם.", "al netilat yadayim.", "concerning the washing of the hands.", [PS(16, 26)], "Raḥtza"),
      B("הַמּוֹצִיא לֶחֶם מִן הָאָרֶץ.", "ha-motzi leḥem min ha-aretz.", "Who brings forth bread from the earth.", [PS(16, 26)], "Holding all three matzot"),
      BM("עַל אֲכִילַת מַצָּה.", "al akhilat matza.", "concerning the eating of matza.", [PS(16, 26)], "The bottom matza put down"),
      BM("עַל אֲכִילַת מָרוֹר.", "al akhilat maror.", "concerning the eating of maror.", [PS(16, 27)])
    ],
    nusach: "Kiddush, the Hagada and Hallel are in your Hagada. The berakhot here are in the Edot Ha-mizraḥ wording.",
    before: [
      ["The plate", "Three matzot, covered during Kiddush, with the foods of the Seder plate; how to arrange it.", [PS(16, 3), PS(16, 4)]],
      ["Reclining", "Lean to the left, even if you are left-handed, for the matza, korekh, the afikoman and the four cups.", [PS(16, 10), PS(16, 11)]],
      ["The cups", "A cup of at least a revi’it (75 ml); drink at least most of it.", [PS(16, 8), PS(16, 9)]],
      ["By midnight", "Eat the matza and the maror before midnight, and if you can, the afikoman too.", [PS(16, 31)]],
      ["Hard to eat matza?", "What to do if eating all that matza is hard.", [PS(16, 29)]]
    ],
    ovadia: { t: "Halacha Yomit, following Rav Ovadia Yosef, puts a kezayit of maror at about 27 g of lettuce, from the part that grew above the ground. For korekh the kezayit of matza is taken from the third matza. One reclines for the matza, korekh, the afikoman and the four cups, and three kezeitim of matza in all are the obligation.",
      links: [["Maror, korekh, the meal and tzafun", HY(1939)], ["How much matza", HY(1941)], ["Reclining", HY(4711)]] } },

  { id: "omer", name: "Counting the Omer", eyebrow: "How to count the Omer", ch: ["05-02"],
    intro: "Forty-nine days from the second night of Pesaḥ to Shavu’ot, counted each night in days and in weeks.",
    init: { moon: "off", w1: "dim", w2: "dim", w3: "dim", w4: "dim", w5: "dim", w6: "dim", w7: "dim" },
    steps: [
      { id: "night", t: "Count at night, from the second night of Pesaḥ (the 16th of Nisan). Best at the start of the night, after Ma’ariv.", cap: "At night", src: [ZM(2, 5)], set: { moon: "on" } },
      { id: "stand", t: "Stand, say the berakha, and count.", cap: "Stand, say the berakha", src: [ZM(2, 3)], set: { w1: "on" } },
      { id: "count", t: "Count the days and the weeks: on the tenth night, “Today is ten days, which are one week and three days, of the Omer.”", cap: "Days and weeks", src: [ZM(2, 3)], set: { w2: "on" } },
      { id: "missed", t: "Missed a whole day? Keep counting on the nights after, without the berakha, and hear it from the ḥazan.", cap: "A missed day: count on, no berakha", src: [ZM(2, 7)], set: { w3: "on", w4: "off" } },
      { id: "doubt", t: "Not sure whether you counted? Go on counting with the berakha.", cap: "In doubt, count with the berakha", src: [ZM(2, 8)], set: { w4: "on", w5: "on", w6: "on", w7: "on" } }
    ],
    bless: [
      BM("עַל סְפִירַת הָעֹמֶר.", "al sefirat ha-omer.", "concerning the counting of the Omer.", [ZM(2, 3)]),
      { label: "On the seventh night, for example", text: true, he: "הַיּוֹם שִׁבְעָה יָמִים לָעֹמֶר, שֶׁהֵם שָׁבוּעַ אֶחָד.", tl: "Ha-yom shiv’a yamim la-omer, she-hem shavu’a eḥad.", tr: "Today is seven days of the Omer, which are one week.", src: [ZM(2, 3)] }
    ],
    nusach: "Some say la-omer, some ba-omer, before or after the weeks; every version fulfils the mitzva.",
    before: [
      ["Until when", "Until when you can count, and counting by day.", [ZM(2, 6)]],
      ["Women", "Women and the Omer count.", [ZM(2, 9)]]
    ],
    ovadia: { t: "Halacha Yomit, following Rav Ovadia Yosef: one who forgot to count at night counts by day without the berakha and goes on counting with the berakha. One who missed a whole day goes on without the berakha. One who is unsure goes on with the berakha.",
      links: [["Counting the Omer", HY(2486)], ["Unsure whether you counted", HY(1947)]] } }
];

const SUKKOT = [
  { id: "sukka", name: "The sukka", eyebrow: "How to build and dwell in a sukka", ch: ["13-02", "13-03"],
    intro: "A temporary home: walls of anything, a roof of sekhakh, and your meals inside it for the seven days.",
    init: { walls: "off", sekhakh: "off", stars: "off", table: "off", lamp: "off" },
    steps: [
      { id: "walls", t: "Put up the walls. Any material will do; three walls are enough, four are better.", cap: "Walls", src: [SK(2, 6), SK(2, 7)], set: { walls: "on" } },
      { id: "sky", t: "Build it under the open sky, not under a tree, a balcony above or a roof.", cap: "Under the open sky", src: [SK(2, 9)] },
      { id: "sekhakh", t: "Cover it with sekhakh: plant material, cut from the ground, that is not a utensil. Branches, reeds or mats made for sekhakh.", cap: "Sekhakh", src: [SK(2, 2), SK(2, 4)], set: { sekhakh: "on" } },
      { id: "shade", t: "Lay enough that the shade is more than the sun; it is best if stars show through it.", cap: "More shade than sun", src: [SK(2, 3)], set: { stars: "on" } },
      { id: "first", t: "On the first night, after nightfall and before midnight, eat bread in the sukka: at least half a kebeitza, and more than a kebeitza is admirable. Leishev ba-sukka is said in Kiddush.", cap: "The first night: bread in the sukka", src: [SK(3, 3), FE(2, 5)], set: { table: "on", lamp: "on" } },
      { id: "week", t: "All week, eat your meals in the sukka. Say leishev ba-sukka when you eat a meal there.", cap: "Seven days: meals in the sukka", src: [SK(3, 4), SK(3, 5)] }
    ],
    bless: [BM("לֵישֵׁב בַּסֻּכָּה.", "leishev ba-sukka.", "to dwell in the sukka.", [SK(3, 5)])],
    nusach: "Sephardim say it over a little more than a kebeitza of bread, or over other grain food eaten as a meal; Ashkenazim over smaller amounts too.",
    before: [
      ["Not well, or it rains?", "Who is exempt: one who is ill or uncomfortable in the sukka.", [SK(3, 8), SK(3, 9)]],
      ["Decorations", "Decorations and what hangs under the sekhakh.", [SK(2, 10), SK(2, 15)]],
      ["Sleeping", "Sleeping in the sukka.", [SK(3, 7), SK(3, 10)]]
    ],
    ovadia: { t: "Halacha Yomit, following Rav Ovadia Yosef, says leishev ba-sukka over a kebeitza of bread, about 54 g; over cake only when one eats a meal's worth. It is said before sitting down. One who sits in the sukka when exempt, as in the rain, does not say it.",
      links: [["Eating in the sukka", HY(2722)], ["The first night", HY(2720)]] } },

  { id: "lulav", name: "The four species", eyebrow: "How to take the lulav", ch: ["13-05"],
    intro: "The lulav, three hadasim and two aravot bundled together, and the etrog beside them, taken and shaken each day of Sukkot but Shabbat.",
    init: { bundle: "on", etrog: "on" },
    steps: [
      { id: "bind", t: "Bind the lulav with three hadasim and two aravot, its spine a tefaḥ above them. The etrog is not bound with them.", cap: "Bind the lulav", src: [SK(5, 2)] },
      { id: "when", t: "Take them by day, from sunrise. The custom is just before Hallel.", cap: "By day, before Hallel", src: [SK(5, 1), SK(5, 3)] },
      { id: "hold", t: "Stand. The lulav in your right hand, the etrog in your left, held as they grow; nothing between your hands and them. Hold the etrog upside down for now.", cap: "Lulav right, etrog upside down", src: [SK(5, 3)], set: { etrog: "flip" } },
      { id: "bless", t: "Say al netilat lulav; on the first day add she-heḥeyanu.", cap: "Al netilat lulav", src: [SK(5, 3)] },
      { id: "turn", t: "Turn the etrog the right way up and hold it next to the lulav.", cap: "Turn the etrog", src: [SK(5, 3)], set: { etrog: "on" } },
      { id: "shake", t: "Shake toward each direction three times, out and back, the tip always up: Sephardim follow the Arizal, south, north, east, up, down, west.", cap: "Shake in six directions", src: [SK(5, 4)], set: { bundle: "shake" } },
      { id: "hallel", t: "Shake again in Hallel, at Hodu and at Ana Adonai hoshi’a na.", cap: "Again in Hallel", src: [SK(5, 5)], set: { bundle: "on" } }
    ],
    bless: [BM("עַל נְטִילַת לוּלָב.", "al netilat lulav.", "concerning the taking of the lulav.", [SK(5, 3)]), SHE([SK(5, 3)], "The first day")],
    nusach: "The berakhot are in the Edot Ha-mizraḥ wording.",
    before: [
      ["Kosher species", "What makes each of the four species unfit.", [SK(4, 4), SK(4, 5), SK(4, 8), SK(4, 9), SK(4, 11)]],
      ["Women and children", "Women and children and the four species.", [SK(5, 6)]],
      ["Hoshanot", "Circling with the lulav each day.", [SK(5, 10)]]
    ],
    ovadia: { t: "Halacha Yomit, following Rav Ovadia Yosef, has the species waved to the four directions and up and down, each time out from the chest and back, and when waving down the lulav is not turned over.",
      links: [["Some laws of the four species", HY(2723)]] } }
];

const AWE = [
  { id: "shofar", name: "The shofar", eyebrow: "How the shofar is blown", ch: ["15-04"],
    intro: "On Rosh Ha-shana the mitzva is to hear the shofar: thirty blasts before Musaf, a hundred by the end.",
    init: { tk: "dim", sh: "dim", tr: "dim" },
    steps: [
      { id: "bless", t: "The one who blows says lishmo’a kol shofar and she-heḥeyanu. Sephardim say she-heḥeyanu on the first day only.", cap: "The berakhot", src: [YN(4, 5)] },
      { id: "intent", t: "Listen with the intent to fulfil the mitzva, and hear each blast from start to end.", cap: "Listen, with intent", src: [YN(4, 5), YN(4, 7)] },
      { id: "tashrat", t: "Three times tashrat: teki’a, shevarim-teru’a, teki’a.", cap: "Teki’a, shevarim-teru’a, teki’a", src: [YN(4, 2)], set: { tk: "go", sh: "go", tr: "go" } },
      { id: "tashat", t: "Three times tashat: teki’a, shevarim, teki’a.", cap: "Teki’a, shevarim, teki’a", src: [YN(4, 2)], set: { tr: "dim" } },
      { id: "tarat", t: "Three times tarat: teki’a, teru’a, teki’a. Thirty blasts in all.", cap: "Teki’a, teru’a, teki’a", src: [YN(4, 2)], set: { sh: "dim", tr: "go" } },
      { id: "silent", t: "No talking until all the blasts are done, those in Musaf too; the blasts bring the count to a hundred.", cap: "Silence, to a hundred", src: [YN(4, 7), YN(4, 4)], set: { tk: "on", sh: "on", tr: "on" } }
    ],
    bless: [BM("לִשְׁמֹעַ קוֹל שׁוֹפָר.", "lishmo’a kol shofar.", "to hear the sound of the shofar.", [YN(4, 5)]), SHE([YN(4, 5)], "Sephardim: the first day only")],
    nusach: "The berakhot are in the Edot Ha-mizraḥ wording.",
    before: [
      ["Teki’a", "One long, smooth sound, as long as the teru’a of its set.", [YN(4, 12)]],
      ["Shevarim", "Three medium blasts, like sighs.", [YN(4, 11)]],
      ["Teru’a", "Nine short, broken sounds, like sobbing.", [YN(4, 11)]],
      ["When", "By day; on Shabbat the shofar is not blown.", [YN(4, 6), YN(4, 10)]]
    ],
    ovadia: { t: "Halacha Yomit, following Rav Ovadia Yosef: by the Torah nine blasts would be enough; thirty are blown to remove every doubt. One may not talk between the sets. The mitzva can be fulfilled all day, from sunrise to sunset, and Sephardim say she-heḥeyanu only on the first day, which covers the second.",
      links: [["Blowing the shofar", HY(2727)], ["Shofar blowing", HY(4816)]] } },

  { id: "simanim", name: "The simanim", eyebrow: "The symbolic foods of Rosh Ha-shana", ch: ["15-03"],
    intro: "Foods whose names or nature speak of a good year, each with a short prayer, at the Rosh Ha-shana meal.",
    init: { halla: "on", honey: "on", dates: "on", apple: "on", pom: "on" },
    steps: [
      { id: "bread", t: "After Kiddush, wash and say ha-motzi over the ḥalla; many dip it in honey.", cap: "Ha-motzi, ḥalla in honey", src: [YN(3, 13)], set: { halla: "up" } },
      { id: "dates", t: "Begin with the dates: say borei peri ha-etz over them, eat a little, then say the Yehi ratzon.", cap: "Dates first, ha-etz", src: [YN(3, 13)], set: { halla: "on", dates: "up" } },
      { id: "each", t: "Then each food with its Yehi ratzon: one person says it aloud, everyone answers amen and eats. Leek, black-eyed peas, beet, pumpkin, apple in honey, pomegranate, the head of a fish.", cap: "Each with its Yehi ratzon", src: [YN(3, 12), YN(3, 13)], set: { dates: "on", apple: "up" } },
      { id: "pray", t: "The foods are a prompt to pray and to return to God.", cap: "A prompt to pray", src: [YN(3, 12)], set: { apple: "on", pom: "up" } }
    ],
    bless: [
      B("בּוֹרֵא פְּרִי הָעֵץ.", "borei peri ha-etz.", "Who creates the fruit of the tree.", [YN(3, 13)], "Over the dates; it covers the other fruit"),
      { label: "Over the dates", text: true, he: "יְהִי רָצוֹן מִלְּפָנֶיךָ ה' אֱלֹהֵינוּ וֵאלֹהֵי אֲבוֹתֵינוּ שֶׁיִּתַּמּוּ אוֹיְבֵינוּ.", tl: "Yehi ratzon mi-lefanekha Adonai Eloheinu ve-Elohei avoteinu she-yitammu oyeveinu.", tr: "May it be Your will, Lord our God and God of our fathers, that our enemies come to an end.", src: [YN(3, 12)] }
    ],
    nusach: "Each community has its own list of foods and wording of the prayers; your maḥzor has them.",
    before: [
      ["Only the first night?", "Some eat the simanim on the first night only, many on both nights.", [YN(3, 13)]],
      ["More customs", "Other symbolic customs of the day.", [YN(3, 14)]]
    ] },

  { id: "kippur", name: "Yom Kippur", eyebrow: "How Yom Kippur begins and ends", ch: ["15-07", "15-09"],
    intro: "A full day without food or drink, washing, anointing, leather shoes or marital relations, from before sunset to nightfall.",
    init: { flames: "off", shoes: "on", gates: "on", shofar: "off" },
    steps: [
      { id: "eat", t: "On Erev Yom Kippur eat well, above all at the last meal before the fast.", cap: "Eat well before", src: [YN(5, 9)] },
      { id: "light", t: "Light candles in honour of the day, with the berakha lehadlik ner shel Yom Ha-kippurim.", cap: "Light the candles", src: [YN(7, 9)], set: { flames: "on" } },
      { id: "accept", t: "Take on the day before sunset. Women usually take it on with the lighting and say she-heḥeyanu then; in the synagogue it is said with Kol Nidrei.", cap: "She-heḥeyanu: the day begins", src: [YN(7, 9), YN(7, 10)] },
      { id: "shoes", t: "Take off leather shoes. From now: no eating or drinking, washing, anointing, leather shoes or marital relations.", cap: "Leather shoes off", src: [YN(9, 1), YN(9, 5)], set: { shoes: "off" } },
      { id: "kolnidrei", t: "Kol Nidrei, then Ma’ariv. Vidui is said in every Amida of the day.", cap: "Kol Nidrei", src: [YN(7, 10), YN(7, 5)] },
      { id: "neila", t: "Ne’ila closes the day. At its end, the declarations of faith and the shofar.", cap: "Ne’ila and the shofar", src: [YN(7, 17), YN(7, 18)], set: { gates: "dim", shofar: "on" } },
      { id: "havdala", t: "After nightfall, Ma’ariv, then Havdala over wine and a flame that burned all through the day, without spices. Only then eat.", cap: "Havdala, then eat", src: [YN(7, 19), YN(7, 20)], set: { flames: "on", shoes: "on" } }
    ],
    bless: [
      BM("לְהַדְלִיק נֵר שֶׁל יוֹם הַכִּפּוּרִים.", "lehadlik ner shel Yom Ha-kippurim.", "to light the lights of Yom Kippur.", [YN(7, 9)]),
      SHE([YN(7, 9)], "After lighting")
    ],
    nusach: "On Shabbat the berakha ends lehadlik ner shel Shabbat ve-shel Yom Ha-kippurim.",
    before: [
      ["Ill, pregnant or nursing?", "Who must eat, and how: small amounts at intervals.", [YN(8, 2), YN(8, 3), YN(8, 5), YN(8, 8)]],
      ["Children", "Children and the fast.", [YN(9, 8)]],
      ["Before the day", "Asking forgiveness, and the annulment of vows.", [YN(5, 5), YN(5, 11)]]
    ],
    ovadia: { t: "Halacha Yomit, following Rav Ovadia Yosef, has the berakha before lighting; then the leather shoes come off, and only then she-heḥeyanu, since with it the day is taken on. The five deprivations begin before sunset.",
      links: [["Erev Yom Kippur", HY(5410)], ["Some laws of Yom Kippur", HY(2726)]] } }
];

const PURIM = [
  { id: "megilla", name: "The Megilla", eyebrow: "How to hear the Megilla", ch: ["05-15"],
    intro: "The Megilla is read at night and again by day, from a kosher scroll, and every word must be heard.",
    init: { scroll: "dim", sons: "dim" },
    steps: [
      { id: "when", t: "Hear it at night, after Ma’ariv, and again by day, after Shaḥarit. The day reading matters more. Don't eat beforehand.", cap: "Night and day", src: [ZM(15, 6)] },
      { id: "bless", t: "Before the night reading, three berakhot: al mikra megilla, she-asa nisim, she-heḥeyanu. Sephardim don't repeat she-heḥeyanu by day.", cap: "Three berakhot", src: [ZM(15, 12)], set: { scroll: "on" } },
      { id: "every", t: "Hear every word, from the scroll itself.", cap: "Every word", src: [ZM(15, 10), ZM(15, 11)] },
      { id: "sons", t: "The ten sons of Haman are read in one breath.", cap: "Haman's sons, in one breath", src: [ZM(15, 13)], set: { sons: "on" } },
      { id: "harav", t: "Roll the scroll back up; with ten present, say Ha-rav et rivenu.", cap: "Ha-rav et rivenu", src: [ZM(15, 12)], set: { scroll: "dim", sons: "dim" } }
    ],
    bless: [
      BM("עַל מִקְרָא מְגִלָּה.", "al mikra megilla.", "concerning the reading of the Megilla.", [ZM(15, 12)]),
      B("שֶׁעָשָׂה נִסִּים לַאֲבוֹתֵינוּ בַּיָּמִים הָהֵם בַּזְּמַן הַזֶּה.", "she-asa nisim la-avoteinu ba-yamim ha-hem ba-zeman ha-zeh.", "Who performed miracles for our ancestors in those days, at this time.", [ZM(15, 12)]),
      SHE([ZM(15, 12)], "Have the day's other mitzvot in mind")
    ],
    nusach: "The berakhot are in the Edot Ha-mizraḥ wording.",
    before: [
      ["Women", "Women hear the Megilla too.", [ZM(15, 7)]],
      ["Walled cities", "In Jerusalem Purim is a day later.", [ZM(15, 4), ZM(17, 2)]],
      ["The scroll", "What makes a Megilla kosher.", [ZM(15, 9)]]
    ] },

  { id: "purimday", name: "The day of Purim", eyebrow: "The mitzvot of Purim day", ch: ["05-16"],
    intro: "Gifts to the poor, food to a friend, and a festive meal, all by day.",
    init: { coins: "off", manot: "off", meal: "off" },
    steps: [
      { id: "gifts", t: "Matanot la-evyonim: give at least one gift each to two poor people, money or food, enough for a simple meal.", cap: "Two gifts to two poor people", src: [ZM(16, 3)], set: { coins: "on" } },
      { id: "manot", t: "Mishlo’aḥ manot: send two kinds of food to one friend.", cap: "Two foods to a friend", src: [ZM(16, 4), ZM(16, 5)], set: { manot: "on" } },
      { id: "day", t: "Both by day, on Purim itself.", cap: "By day", src: [ZM(16, 7)] },
      { id: "more", t: "Better to spend more on the poor than on mishlo’aḥ manot and the meal together.", cap: "More for the poor", src: [ZM(16, 8)], set: { coins: "up" } },
      { id: "seuda", t: "The se’uda: a festive meal by day, with bread, meat if you can, and wine. Most begin after Minḥa, early enough to eat most of it in daylight.", cap: "The se’uda", src: [ZM(16, 9), ZM(16, 13)], set: { coins: "on", meal: "on" } }
    ],
    before: [
      ["Who", "Who must give mishlo’aḥ manot and matanot la-evyonim.", [ZM(16, 6)]],
      ["Drinking", "The mitzva to drink, and its limits.", [ZM(16, 10), ZM(16, 11)]],
      ["Costumes", "Costumes on Purim.", [ZM(16, 16)]]
    ],
    ovadia: { t: "Halacha Yomit, following Rav Ovadia Yosef: mishlo’aḥ manot is two different foods, or a food and a drink, to one person, who must know who sent them; clothes don't count. Gifts to the poor may be money, and may be given anonymously.",
      links: [["Mishlo’aḥ manot", HY(1899)], ["Matanot la-evyonim", HY(1900)]] } }
];

const YOMTOV = [
  { id: "ytcandles", name: "Yom Tov lights and Kiddush", eyebrow: "How to light for Yom Tov", ch: ["12-02"],
    intro: "As on Shabbat, lights in honour of the festival, and Kiddush over wine.",
    init: { flames: "off", match: "off", cup: "on" },
    steps: [
      { id: "time", t: "Light before sunset, at the time on your calendar. On the second day, and the second day of Rosh Ha-shana, light only after nightfall, from a flame already burning.", cap: "Before sunset", src: [FE(2, 2)] },
      { id: "bless", t: "On Yom Tov, say the berakha first, then light.", cap: "The berakha first", src: [FE(2, 2)], set: { match: "on" } },
      { id: "light", t: "Light at least two. Don't blow the match out: put it down to burn out by itself.", cap: "Light; put the match down", src: [FE(2, 2)], set: { flames: "on", match: "dim" } },
      { id: "kiddush", t: "Kiddush: ha-gefen, the berakha of the day, ending mekaddesh Yisrael ve-ha-zemanim, then she-heḥeyanu (except on the seventh day of Pesaḥ).", cap: "Kiddush", src: [FE(2, 5)], set: { match: "off", cup: "up" } }
    ],
    bless: [
      BM("לְהַדְלִיק נֵר שֶׁל יוֹם טוֹב.", "lehadlik ner shel Yom Tov.", "to light the lights of Yom Tov.", [FE(2, 2)]),
      SHE([FE(2, 5)], "At Kiddush")
    ],
    nusach: "When Yom Tov falls on Shabbat: lehadlik ner shel Shabbat ve-shel Yom Tov.",
    before: [
      ["Fire on Yom Tov", "A flame may be moved but not newly made.", [FE(5, 1), FE(5, 3)]],
      ["Havdala", "Havdala at the end of Yom Tov.", [FE(2, 11)]]
    ],
    ovadia: { t: "Halacha Yomit, following Rav Ovadia Yosef, says the berakha lehadlik ner shel Yom Tov over the lights and prefers she-heḥeyanu not be added when lighting.",
      links: [["Lighting for Yom Tov", HY(1998)]] } },

  { id: "eruv", name: "Eruv tavshilin", eyebrow: "How to make an eruv tavshilin", ch: ["12-08"],
    intro: "When Yom Tov runs into Shabbat, food set aside before Yom Tov lets you cook on Yom Tov for Shabbat.",
    init: { food: "off", shabbat: "off" },
    steps: [
      { id: "when", t: "On the day before a Yom Tov that runs into Shabbat.", cap: "The day before Yom Tov", src: [FE(8, 1)] },
      { id: "food", t: "Take a cooked food that is eaten with bread (a hard-boiled egg is common), at least a kezayit, and preferably a kebeitza of bread too.", cap: "An egg and bread", src: [FE(8, 2)], set: { food: "on" } },
      { id: "bless", t: "Holding them, say al mitzvat eruv.", cap: "Al mitzvat eruv", src: [FE(8, 3)], set: { food: "up" } },
      { id: "declare", t: "Then say the declaration, in Aramaic or in your own language.", cap: "The declaration", src: [FE(8, 3)] },
      { id: "keep", t: "Keep them until Shabbat; many eat them at a Shabbat meal. Cooking for Shabbat should be done early enough on Friday.", cap: "Keep them for Shabbat", src: [FE(8, 2), FE(8, 1)], set: { food: "on", shabbat: "on" } }
    ],
    bless: [
      BM("עַל מִצְוַת עֵרוּב.", "al mitzvat eruv.", "concerning the mitzva of eruv.", [FE(8, 3)]),
      { label: "The declaration", text: true, he: "בְּדֵין עֵרוּבָא יְהֵא שָׁרֵא לָנָא לַאֲפוּיֵי וּלְבַשּׁוּלֵי וּלְאַטְמוּנֵי וּלְאַדְלוּקֵי שְׁרָגָא וּלְמֶעְבַּד כָּל צָרְכָּנָא מִיּוֹמָא טָבָא לְשַׁבְּתָא.",
        tl: "Be-dein eruva yehei sharei lana la-afuyei u-levashulei u-le-atmunei u-le-adlukei shraga u-lme’bad kol tzorkana mi-yoma tava le-shabbeta.",
        tr: "With this eruv it shall be permitted to us to bake, cook, keep food hot, light a flame and do all we need on Yom Tov for Shabbat.", src: [FE(8, 3)] }
    ],
    nusach: "The declaration is in the siddur in Aramaic; Peninei Halakha gives it in English too.",
    before: [
      ["Forgot?", "The local rabbi's eruv, and what to do without one.", [FE(8, 4), FE(8, 5)]]
    ],
    ovadia: { t: "Halacha Yomit, following Rav Ovadia Yosef: the custom is bread of about 54 g and a hard-boiled egg, with the berakha and then the declaration; they are kept and eaten on Shabbat. One who forgot may rely on the local rabbi's eruv.",
      links: [["The eruv tavshilin", HY(2181)]] } }
];

/* ---- kashrut ---- */
const clock = (x, y, r = 9) => ink(`<circle cx="${x}" cy="${y}" r="${r}"/>`) + m1(`<circle cx="${x}" cy="${y}" r="${r - 2}"/>`) + ink(`<rect x="${x - .8}" y="${y - r + 3}" width="1.6" height="${r - 3}"/><rect x="${x}" y="${y - .8}" width="${r - 4}" height="1.6"/>`);
Object.assign(ART, {
  /* meat and milk: a plate of meat, a glass of milk, a wall between them; the clock for the wait */
  meatmilk: st => wrap(
    m2('<rect x="0" y="84" width="100" height="16"/>') + ink('<rect x="49" y="44" width="2" height="40"/>') +
    g(st, "meat", ink('<ellipse cx="26" cy="78" rx="20" ry="5"/>') + m3('<ellipse cx="22" cy="71" rx="10" ry="6"/>') + ink('<rect x="30" y="66" width="10" height="3" rx="1.5" transform="rotate(-25 35 67)"/>')) +
    g(st, "milk", m3('<path d="M64 52h18l-2 30h-14z"/>') + ink('<path d="M65.6 58h14.8l-1.6 22h-11.6z"/>')) +
    g(st, "bread", m3('<ellipse cx="50" cy="34" rx="9" ry="5"/>')) +
    g(st, "clock", clock(50, 18, 10))),
  /* kashering: the utensil into a boiling pot; a grill glowing over the fire */
  kasher: st => wrap(
    m2('<rect x="0" y="86" width="100" height="14"/>') +
    g(st, "fire", fl(tear(28, 76, .8) + tear(38, 76, .8) + tear(48, 76, .8))) +
    g(st, "spoon", ink('<rect x="36" y="10" width="3" height="26"/><ellipse cx="37.5" cy="38" rx="5" ry="7"/>')) +
    m2('<rect x="20" y="52" width="36" height="6"/>') + ink('<path d="M18 50h40v22c0 3-2 5-5 5h-30c-3 0-5-2-5-5z"/><rect x="12" y="52" width="6" height="3"/><rect x="58" y="52" width="6" height="3"/>') +
    g(st, "boil", m1('<circle cx="28" cy="55" r="2"/><circle cx="38" cy="54" r="2.4"/><circle cx="48" cy="55" r="2"/>')) +
    g(st, "flame2", fl(tear(76, 70, .8) + tear(86, 70, .8))) +
    g(st, "grill", ink('<rect x="68" y="62" width="26" height="2"/><rect x="68" y="58" width="26" height="2"/><rect x="68" y="54" width="26" height="2"/>')) +
    g(st, "clock", clock(80, 22))),
  /* checking produce: a leaf soaking, the tap, the lens */
  bugs: st => wrap(
    m2('<rect x="0" y="86" width="100" height="14"/>') +
    ink('<rect x="10" y="8" width="26" height="5"/><rect x="31" y="8" width="5" height="12"/>') +
    g(st, "stream", m2('<rect x="32" y="20" width="3" height="40"/>')) +
    ink('<path d="M12 60h54v2c-2 13-13 20-27 20s-25-7-27-20z"/>') + m1('<path d="M16 63h46c-2 10-11 15-23 15s-21-5-23-15z"/>') +
    g(st, "water", m2('<path d="M16 63h46c-2 10-11 15-23 15s-21-5-23-15z"/>')) +
    g(st, "leaf", m3('<path d="M22 58c6-16 22-24 40-22-4 16-20 26-40 22z"/>') + ink('<rect x="26" y="52" width="30" height="1.4" transform="rotate(-22 41 52)"/>')) +
    g(st, "bug", ink('<ellipse cx="44" cy="47" rx="1.8" ry="1.2"/>')) +
    g(st, "lens", ink('<circle cx="76" cy="40" r="11"/><rect x="83" y="49" width="4" height="16" transform="rotate(-40 85 57)"/>') + m1('<circle cx="76" cy="40" r="8"/>'))),
  /* ḥalla: the dough, a piece taken, the fire */
  halla: st => wrap(
    m2('<rect x="0" y="86" width="100" height="14"/>') +
    g(st, "dough", m3('<ellipse cx="38" cy="62" rx="24" ry="10"/>')) +
    ink('<path d="M10 62h56c0 14-12 22-28 22s-28-8-28-22z"/>') +
    g(st, "piece", m3('<circle cx="44" cy="40" r="5"/>')) +
    g(st, "fire", ink('<rect x="72" y="76" width="20" height="4"/>') + fl(tear(78, 60) + tear(86, 62, .8)))),
  /* terumot and ma'asrot: the produce, the portion set apart, the coin, the bin */
  terumot: st => wrap(
    m2('<rect x="0" y="86" width="100" height="14"/>') + ink('<rect x="8" y="76" width="50" height="6" rx="2"/>') +
    g(st, "pile", m3('<circle cx="18" cy="70" r="6"/><circle cx="30" cy="70" r="6"/><circle cx="42" cy="70" r="6"/><circle cx="24" cy="60" r="6"/><circle cx="36" cy="60" r="6"/>') + fl('<circle cx="30" cy="51" r="6"/>')) +
    g(st, "part", m3('<circle cx="70" cy="70" r="4"/>')) +
    g(st, "coin", fl('<circle cx="72" cy="30" r="7"/>') + ink('<rect x="70" y="28" width="4" height="4"/>')) +
    g(st, "bin", ink('<path d="M80 60h14l-2 24h-10z"/><rect x="78" y="56" width="18" height="3"/>'))),
  /* immersing a new vessel: the pot, its label, the mikveh */
  tevila: st => wrap(
    m2('<rect x="0" y="58" width="100" height="42"/>') + ink('<rect x="0" y="56" width="18" height="4"/><rect x="82" y="56" width="18" height="4"/>') +
    g(st, "pot", ink('<path d="M34 22h32v20c0 3-2 5-5 5h-22c-3 0-5-2-5-5z"/><rect x="28" y="24" width="6" height="3"/><rect x="66" y="24" width="6" height="3"/>') +
      g(st, "label", m3('<rect x="44" y="30" width="12" height="8"/>'))) +
    m1('<rect x="22" y="70" width="56" height="2"/><rect x="30" y="80" width="40" height="2"/>')),
  /* salting meat: the meat on a sloping board, salt, the blood running off, the rinse */
  salting: st => wrap(
    m2('<rect x="0" y="86" width="100" height="14"/>') +
    g(st, "water", m2('<rect x="64" y="58" width="30" height="18"/>') + ink('<path d="M62 56h34v22h-34z" fill="none"/><rect x="62" y="56" width="2" height="22"/><rect x="94" y="56" width="2" height="22"/><rect x="62" y="76" width="34" height="2"/>')) +
    ink('<polygon points="6,66 56,74 56,78 6,70"/><rect x="8" y="70" width="3" height="16"/><rect x="50" y="77" width="3" height="9"/>') +
    g(st, "meat", m3('<ellipse cx="30" cy="62" rx="16" ry="7" transform="rotate(9 30 62)"/>')) +
    g(st, "salt", ink('<circle cx="22" cy="58" r="1"/><circle cx="28" cy="56" r="1"/><circle cx="34" cy="58" r="1"/><circle cx="40" cy="60" r="1"/><circle cx="26" cy="62" r="1"/><circle cx="36" cy="64" r="1"/>')) +
    g(st, "drip", m2('<circle cx="57" cy="80" r="1.6"/><circle cx="57" cy="84" r="1.2"/>')) +
    g(st, "clock", clock(78, 24)))
});
const KS = (ch, sec) => s(ch, sec, "17");

const KASHRUT = [
  { id: "meatmilk", name: "Meat and milk", eyebrow: "How to keep meat and milk apart", ch: ["17-25", "17-26"],
    intro: "Meat and milk are never cooked or eaten together; separate dishes, a clean table between meals, and a wait from meat to milk keep them apart.",
    init: { meat: "on", milk: "on", bread: "off", clock: "off" },
    steps: [
      { id: "dishes", t: "Keep two sets of pots, plates and cutlery, one for meat and one for milk, looking different and kept in their own places.", cap: "Two sets of dishes", src: [KS(25, 7)] },
      { id: "table", t: "Between a meat meal and a dairy one, clear the table of the other kind's remnants: wash a cloth tablecloth, wipe a plastic one.", cap: "A clean table", src: [KS(25, 6)], set: { meat: "off" } },
      { id: "pareve", t: "Pareve food is best cooked in the pot of the meal it goes with. When needed, a clean metal or glass meat pot may cook pareve food for a dairy meal.", cap: "Pareve food", src: [KS(25, 8)] },
      { id: "aftermilk", t: "Meat after milk: eat something firm, like bread, and drink to rinse the mouth (brushing the teeth is even better), and check your hands are clean.", cap: "Wipe, rinse, check your hands", src: [KS(26, 1)], set: { milk: "dim", bread: "on" } },
      { id: "wait", t: "Milk after meat: wait six hours, counted from when you finished eating the meat. When needed, five and a half are enough.", cap: "Six hours", src: [KS(26, 2), KS(26, 3)], set: { milk: "off", bread: "off", meat: "on", clock: "on" } },
      { id: "dish", t: "A dish cooked with meat, even with no meat in it, also needs the six hours. Food only served at a meat meal does not.", cap: "A dish cooked with meat", src: [KS(26, 5)], set: { meat: "dim" } },
      { id: "cheese", t: "Hard cheese: by the law of most poskim no wait is needed before meat beyond that after ordinary cheese; the meticulous wait an hour.", cap: "Hard cheese", src: [KS(26, 6)], set: { clock: "off", meat: "on", milk: "on" } }
    ],
    before: [
      ["Mistakes", "A spoon in the wrong pot, and what to do.", [KS(25, 11)]],
      ["Sinks and dishwashers", "One sink, two sinks, one dishwasher.", [KS(25, 12)]],
      ["Stoves and ovens", "Stovetops, ovens and microwaves.", [KS(25, 13), KS(25, 14), KS(25, 15)]]
    ],
    ovadia: { t: "Halacha Yomit, following Rav Ovadia Yosef: wait six full hours, after poultry too; in great need five and a half are enough. After a dish only cooked with meat the wait is the same.",
      links: [["Waiting six hours", HY(2826)], ["Dairy after poultry", HY(2837)], ["More details", HY(4666)]] } },

  { id: "kasher", name: "Kashering utensils", eyebrow: "How to kasher a utensil", ch: ["17-32", "17-33"],
    intro: "As a utensil absorbed, so it expels: what was used cold is rinsed, what cooked is put in boiling water (hagala), what was used in fire is heated in fire (libun).",
    init: { fire: "off", spoon: "on", boil: "off", flame2: "off", grill: "on", clock: "off" },
    steps: [
      { id: "rule", t: "Find how the utensil was used: cold food needs only a rinse, cooking needs hagala, use in fire needs libun.", cap: "As it absorbs, so it expels", src: [KS(33, 1), KS(33, 2)] },
      { id: "what", t: "Metal can be kashered. Earthenware cannot. Glass is disputed: see below.", cap: "Metal, not earthenware", src: [KS(32, 4), KS(32, 5)] },
      { id: "clean", t: "Clean it thoroughly first, handles too.", cap: "Clean it first", src: [KS(33, 4)] },
      { id: "wait", t: "Don't use it for 24 hours before the hagala.", cap: "Wait a day", src: [KS(33, 5)], set: { clock: "on" } },
      { id: "boil", t: "Bring water to the boil in a clean pot.", cap: "Boiling water", src: [KS(33, 6)], set: { clock: "off", fire: "on", boil: "go" } },
      { id: "dip", t: "Put the utensil in the boiling water for about three seconds. If it stops boiling, wait for the bubbles to come back. A utensil too big may go in half at a time.", cap: "Into the boiling water", src: [KS(33, 6)], set: { spoon: "dip" } },
      { id: "rinse", t: "Rinse it in cold water afterwards. That is the custom, not a requirement.", cap: "Rinse in cold water", src: [KS(33, 6)], set: { spoon: "on", fire: "off", boil: "off" } },
      { id: "libun", t: "Skewers, grills and baking pans used in fire are kashered by libun: heated in the fire until they glow.", cap: "Libun: heat until it glows", src: [KS(33, 7)], set: { flame2: "on", grill: "go" } }
    ],
    before: [
      ["A whole kitchen", "A guide to kashering a kitchen.", [KS(33, 10)]],
      ["Pots in between", "Utensils between hagala and libun.", [KS(33, 8)]]
    ],
    ovadia: { t: "Halacha Yomit, following Rav Ovadia Yosef and the Shulḥan Arukh: glass does not absorb, so Sephardim wash glassware well instead of kashering it, and one set of glasses may serve meat and milk.",
      links: [["Glassware", HY(4336)], ["Glassware and Pyrex", HY(4337)]] } },

  { id: "bugs", name: "Checking produce", eyebrow: "How to check produce for insects", ch: ["17-23"],
    intro: "Insects the eye can see are forbidden; produce in which they are common is cleaned and checked before eating.",
    init: { stream: "off", water: "off", leaf: "on", bug: "on", lens: "off" },
    steps: [
      { id: "know", t: "Food usually infested must be checked. Food often infested (a common minority) should be checked; if you can't, you may eat it. Food rarely infested needs no check.", cap: "What needs checking", src: [KS(23, 5)] },
      { id: "soak", t: "Leafy vegetables: soak about four minutes in water with salt, vinegar or, better, soap.", cap: "Soak four minutes", src: [KS(23, 10)], set: { water: "on" } },
      { id: "rinse", t: "Then rinse them under running water.", cap: "Rinse under the tap", src: [KS(23, 10)], set: { water: "off", stream: "on", bug: "off" } },
      { id: "look", t: "Look at them with an ordinary eye, and remove any insect you see.", cap: "Look", src: [KS(23, 10)], set: { stream: "off", lens: "on" } },
      { id: "florets", t: "Cauliflower and broccoli: by the law, rinse them well. The stringent eat only the stalks, or produce grown without insects.", cap: "Cauliflower and broccoli", src: [KS(23, 11)], set: { lens: "off" } },
      { id: "grain", t: "Grain, rice and legumes of reliable companies from clean shops need no check, unless the bag looks wrong; then check a sample.", cap: "Grain and rice", src: [KS(23, 14)] }
    ],
    before: [
      ["Fruit", "Fruits that raise a concern.", [KS(23, 13)]],
      ["Corn, strawberries, green onions", "What to do with each.", [KS(23, 12)]],
      ["Flour", "Sifting flour today.", [KS(23, 15), KS(23, 16)]]
    ],
    ovadia: { t: "Halacha Yomit, following Rav Ovadia Yosef, is stricter about leafy greens: use those grown free of insects, or checked by experts under good supervision. What the naked eye can see is forbidden; what only a microscope shows is not.",
      links: [["Leafy greens", HY(3378)], ["Seen under a microscope", HY(2850)]] } },

  { id: "halla", name: "Separating ḥalla", eyebrow: "How to separate ḥalla", ch: ["17-11"],
    intro: "From a large dough of the five grains, a piece is set apart as ḥalla, the gift once given to the kohen.",
    init: { dough: "off", piece: "off", fire: "off" },
    steps: [
      { id: "measure", t: "With a berakha only when there is enough flour: 2.16 litres, or by weight 1.550 kg of white flour or spelt (1.650 kg of wholewheat). From 1.250 kg of white flour, separate without a berakha.", cap: "Enough flour", src: [KS(11, 6)] },
      { id: "knead", t: "Separate from the dough once flour and water are mixed, best when kneading is done; not from the flour.", cap: "The kneaded dough", src: [KS(11, 5)], set: { dough: "on" } },
      { id: "bless", t: "Say the berakha.", cap: "The berakha", src: [KS(11, 5)] },
      { id: "take", t: "Take a piece of any size. Many say harei zo ḥalla.", cap: "Take a piece", src: [KS(11, 5)], set: { piece: "up" } },
      { id: "burn", t: "It may not be eaten: burn it, or wrap it and put it in the bin.", cap: "Burn it", src: [KS(11, 5)], set: { piece: "off", fire: "on" } },
      { id: "forgot", t: "Forgot? Separate a piece from the baked bread.", cap: "If you forgot", src: [KS(11, 5)] }
    ],
    bless: [
      BM("לְהַפְרִישׁ חַלָּה תְּרוּמָה.", "lehafrish ḥalla teruma.", "to separate ḥalla as teruma.", [KS(11, 5)]),
      { label: "After taking it", text: true, he: "הֲרֵי זוֹ חַלָּה.", tl: "Harei zo ḥalla.", tr: "This is ḥalla.", src: [KS(11, 5)] }
    ],
    nusach: "Others say lehafrish ḥalla (Yemenite and some Ashkenazi communities) or lehafrish ḥalla min ha-isa (many Ashkenazi and North African communities).",
    before: [
      ["Which doughs", "Bread, cooked doughs and batters.", [KS(11, 10), KS(11, 11), KS(11, 12)]],
      ["Doughs together", "When doughs and baked goods combine.", [KS(11, 7)]]
    ],
    ovadia: { t: "Halacha Yomit, following Rav Ovadia Yosef: separate with a berakha from 1,560 grams of flour, the Rambam's measure. Only the flour counts, not the other ingredients.",
      links: [["How much flour", HY(6434)]] } },

  { id: "terumot", name: "Terumot and ma’asrot", eyebrow: "How to separate terumot and ma’asrot", ch: ["17-10"],
    intro: "Produce grown in the Land of Israel is not eaten until terumot and ma’asrot are separated from it.",
    init: { pile: "on", part: "off", coin: "off", bin: "off" },
    steps: [
      { id: "when", t: "For produce of the Land of Israel from which they were not separated, or may not have been.", cap: "Produce of the Land", src: [KS(8, 1), KS(10, 1)] },
      { id: "bless", t: "If it was certainly not separated, say the berakha; if in doubt, no berakha.", cap: "The berakha, if certain", src: [KS(10, 1)] },
      { id: "take", t: "Take a little more than one percent and set it apart.", cap: "A little over one percent", src: [KS(10, 1)], set: { part: "on" } },
      { id: "say", t: "Say the text, understanding it: it names terumah gedola, ma’aser rishon, terumat ma’aser and ma’aser sheni or ma’aser ani, each at a place on the produce. The full text is in Peninei Halakha.", cap: "Say the text", src: [KS(10, 1), KS(10, 3)], set: { part: "up" } },
      { id: "redeem", t: "Redeem the ma’aser sheni on a peruta of a coin set aside for it, with its own berakha when certain.", cap: "Redeem on a coin", src: [KS(10, 1)], set: { coin: "on" } },
      { id: "wrap", t: "Wrap the portion set apart and put it in the bin.", cap: "Wrap it and put it in the bin", src: [KS(10, 1)], set: { part: "off", bin: "on" } }
    ],
    bless: [
      BM("לְהַפְרִישׁ תְּרוּמוֹת וּמַעַשְׂרוֹת.", "lehafrish terumot u-ma’asrot.", "to separate terumot and ma’asrot.", [KS(10, 1)]),
      BM("לִפְדּוֹת מַעֲשֵׂר שֵׁנִי.", "lifdot ma’aser sheni.", "to redeem ma’aser sheni.", [KS(10, 1)], "Redeeming ma’aser sheni")
    ],
    before: [
      ["Who may separate", "Who is fit, an agent, the mashgiaḥ.", [KS(10, 2), KS(10, 3)]],
      ["Shabbat and Yom Tov", "Separating on Shabbat and Yom Tov.", [KS(10, 4)]]
    ] },

  { id: "tevila", name: "Immersing new utensils", eyebrow: "How to immerse a new utensil", ch: ["17-31"],
    intro: "A food utensil of metal or glass bought from a non-Jew is immersed in a mikveh before it is used.",
    init: { pot: "on", label: "on" },
    steps: [
      { id: "which", t: "Metal utensils by Torah law, glass by the Sages'. Earthenware, porcelain, stone, wood and plastic need none.", cap: "Metal and glass", src: [KS(31, 2), KS(31, 3)] },
      { id: "prep", t: "Take off the price label and its glue, and anything stuck to it. If it also needs kashering, kasher it first.", cap: "Off with the label", src: [KS(31, 4)], set: { label: "off" } },
      { id: "mikveh", t: "Take it to a kosher mikveh; many have one set aside for utensils.", cap: "A kosher mikveh", src: [KS(31, 4), KS(31, 5)] },
      { id: "bless", t: "Say the berakha: al tevilat keli for one, al tevilat kelim for more.", cap: "The berakha", src: [KS(31, 5)] },
      { id: "dip", t: "Put it all under at once, handle included; fill a bottle inside too. Loosen your grip for a moment, or wet your hand first, so the water reaches where you hold it.", cap: "All of it, at once", src: [KS(31, 4)], set: { pot: "dip" } },
      { id: "use", t: "Now it may be used.", cap: "Ready to use", src: [KS(31, 1)], set: { pot: "on" } }
    ],
    bless: [
      BM("עַל טְבִילַת כֵּלִים.", "al tevilat kelim.", "concerning the immersion of vessels.", [KS(31, 5)])
    ],
    nusach: "For one utensil: al tevilat keli (עַל טְבִילַת כְּלִי).",
    before: [
      ["Children and non-Jews", "Who may immerse.", [KS(31, 5)]],
      ["Electrical appliances", "Kettles, toasters and the like.", [KS(31, 10)]],
      ["Disposable", "Foil pans and disposables.", [KS(31, 9)]]
    ],
    ovadia: { t: "Halacha Yomit, following Rav Ovadia Yosef: earthenware glazed with glass on both sides, as china and many ceramic mugs are, is immersed with a berakha; glazed inside only, without one. Glass is immersed by rabbinic law, so in a doubt one may be lenient.",
      links: [["Immersing vessels", HY(2868)], ["Which vessels", HY(2869)]] } },

  { id: "salting", name: "Salting meat", eyebrow: "How to salt meat", ch: ["17-22"],
    intro: "Blood is drawn from meat by salting: rinse, salt, rinse.",
    init: { water: "off", meat: "on", salt: "off", drip: "off", clock: "off" },
    steps: [
      { id: "cut", t: "Salt within three days of the sheḥita. Cut open the large blood vessels first.", cap: "Within three days", src: [KS(22, 4)] },
      { id: "soak", t: "Soak the meat in water for half an hour; when pressed, a good rinse.", cap: "Soak half an hour", src: [KS(22, 5)], set: { water: "on" } },
      { id: "salt", t: "Cover every side with medium-coarse salt. A bird is salted inside too, its organs separately.", cap: "Salt every side", src: [KS(22, 6)], set: { water: "off", salt: "on" } },
      { id: "drain", t: "Lay it on a perforated or sloping board so the blood runs off.", cap: "On a sloping board", src: [KS(22, 6)], set: { drip: "go" } },
      { id: "wait", t: "Leave it an hour; when needed, eighteen minutes.", cap: "An hour", src: [KS(22, 6)], set: { clock: "on" } },
      { id: "rinse", t: "Rinse it three times in fresh water, or under the tap until no blood or salt is left.", cap: "Rinse three times", src: [KS(22, 7)], set: { salt: "off", drip: "off", clock: "off", water: "on" } },
      { id: "liver", t: "Liver is not salted: it is roasted.", cap: "Liver is roasted", src: [KS(22, 12)], set: { water: "off" } }
    ],
    before: [
      ["Roasting", "Kashering by roasting.", [KS(22, 10), KS(22, 11)]],
      ["Special organs", "Organs that need their own care.", [KS(22, 8)]]
    ] }
];

/* ---- the rest of the year ---- */
const moon = (x, y, r) => ink(`<circle cx="${x}" cy="${y}" r="${r}"/>`) + m1(`<circle cx="${x + r * .45}" cy="${y - r * .2}" r="${r * .85}"/>`);
const stars = (pts) => ink(pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.2"/>`).join(""));
Object.assign(ART, {
  /* Shavu'ot night: the open book by the lamp, dawn, the tablets, milk and honey */
  tikkun: st => wrap(
    m2('<rect x="0" y="84" width="100" height="16"/>') +
    g(st, "night", stars([[12, 12], [30, 20], [52, 10], [86, 16]])) +
    g(st, "sun", fl('<circle cx="80" cy="30" r="9"/>')) +
    ink('<path d="M10 74l20-6 20 6v4l-20-6-20 6z"/><path d="M50 74l20-6v4l-20 6z"/>') + m3('<path d="M12 72l18-5 18 5-18-3z"/>') +
    g(st, "lamp", candle(56, 52, 16) + fl(tear(58.5, 40))) +
    g(st, "tablets", ink('<path d="M66 56v-14a6 6 0 0 1 12 0v14z"/><path d="M80 56v-14a6 6 0 0 1 12 0v14z"/>') + m3('<rect x="69" y="46" width="6" height="1.4"/><rect x="69" y="50" width="6" height="1.4"/><rect x="83" y="46" width="6" height="1.4"/><rect x="83" y="50" width="6" height="1.4"/>')) +
    g(st, "dairy", ink('<rect x="14" y="40" width="12" height="16" rx="2"/>') + fl('<path d="M32 46h12v10h-12z"/>') + m3('<rect x="32" y="44" width="12" height="3"/>'))),
  /* a fast day: dawn to the stars */
  fastday: st => wrap(
    m2('<rect x="0" y="70" width="100" height="30"/>') +
    g(st, "sun", fl('<path d="M30 70a12 12 0 0 1 24 0z"/>')) +
    g(st, "stars", stars([[60, 16], [76, 26], [88, 12]]) + moon(20, 22, 7)) +
    ink('<ellipse cx="50" cy="86" rx="20" ry="4"/>') + m1('<ellipse cx="50" cy="85" rx="14" ry="2.4"/>') +
    g(st, "cup", cup(72, 52) + wine(72, 52))),
  /* Tish'a B'Av: the low seat, Eikha by a dim light, the shoes put aside, the last meal */
  tishabeav: st => wrap(
    m2('<rect x="0" y="86" width="100" height="14"/>') +
    g(st, "lamp", candle(80, 40, 22) + fl(tear(82.5, 28))) +
    g(st, "meal", m3('<ellipse cx="18" cy="80" rx="12" ry="4"/>') + ink('<ellipse cx="14" cy="74" rx="5" ry="6"/>') + m3('<ellipse cx="24" cy="76" rx="5" ry="3.5"/>')) +
    g(st, "shoes", ink('<path d="M64 80h10c4 0 6 2 6 6h-16z"/><path d="M82 80h8c4 0 6 2 6 6h-14z"/>')) +
    g(st, "seat", ink('<rect x="36" y="70" width="24" height="4"/><rect x="38" y="74" width="3" height="12"/><rect x="55" y="74" width="3" height="12"/>')) +
    g(st, "eikha", ink('<rect x="14" y="20" width="6" height="34" rx="3"/><rect x="40" y="20" width="6" height="34" rx="3"/>') + m3('<rect x="20" y="23" width="20" height="28"/>'))),
  /* Rosh Ḥodesh: the new moon, the siddur, the festive table */
  roshhodesh: st => wrap(
    m2('<rect x="0" y="84" width="100" height="16"/>') +
    g(st, "moon", moon(76, 24, 12)) +
    g(st, "book", ink('<path d="M14 50l16-4 16 4v26l-16-4-16 4z"/>') + m3('<rect x="29" y="47" width="2" height="25"/>')) +
    g(st, "meal", m3('<ellipse cx="72" cy="80" rx="18" ry="5"/>') + ink('<ellipse cx="72" cy="74" rx="10" ry="5"/>') + cup(52, 56) + wine(52, 56))),
  /* the blessing of the moon: the night sky, a passing cloud, one standing */
  levana: st => wrap(
    m2('<rect x="0" y="86" width="100" height="14"/>') + stars([[14, 14], [40, 8], [56, 22], [90, 40]]) +
    g(st, "moon", moon(70, 26, 13)) +
    g(st, "cloud", m3('<rect x="50" y="24" width="40" height="12" rx="6"/><rect x="58" y="18" width="20" height="12" rx="6"/>')) +
    g(st, "person", ink('<circle cx="28" cy="48" r="7"/><path d="M18 86v-24c0-5 4-8 10-8s10 3 10 8v24z"/>'))),
  /* the berakhot over fruit: the seven species of the Land, then the rest */
  fruits: st => wrap(
    m2('<rect x="0" y="84" width="100" height="16"/>') + ink('<rect x="4" y="78" width="92" height="4" rx="2"/>') +
    g(st, "olive", m3('<ellipse cx="12" cy="72" rx="4" ry="5.5"/>')) +
    g(st, "date", fl('<ellipse cx="25" cy="70" rx="4" ry="7.5"/>')) +
    g(st, "grape", m3('<circle cx="37" cy="64" r="3.2"/><circle cx="43" cy="64" r="3.2"/><circle cx="40" cy="69" r="3.2"/><circle cx="37" cy="74" r="3.2"/><circle cx="43" cy="74" r="3.2"/>')) +
    g(st, "fig", m3('<path d="M56 62c6 4 8 8 8 11a8 8 0 0 1-16 0c0-3 2-7 8-11z"/>')) +
    g(st, "pom", fl('<circle cx="72" cy="70" r="8"/>') + ink('<rect x="70" y="59" width="4" height="4"/>')) +
    g(st, "apple", ink('<circle cx="88" cy="71" r="7"/>') + m3('<rect x="87.4" y="61" width="1.4" height="5"/>')))
});
const BR = (ch, sec) => s(ch, sec, "10");
const ETZ = (src, label) => B("בּוֹרֵא פְּרִי הָעֵץ.", "borei peri ha-etz.", "Who creates the fruit of the tree.", src, label);

const SHAVUOT = [
  { id: "tikkun", name: "Shavu’ot night and day", eyebrow: "How to keep Shavu’ot night", ch: ["12-13"],
    intro: "The night of the giving of the Torah, kept awake in study, and the day of the Ten Commandments.",
    init: { night: "on", sun: "off", lamp: "off", tablets: "off", dairy: "off" },
    steps: [
      { id: "learn", t: "Many stay up all night studying Torah, as the Zohar tells of R. Shimon bar Yoḥai and his companions.", cap: "Learning all night", src: [FE(13, 8)], set: { lamp: "on" } },
      { id: "what", t: "Study either the Tikkun Leil Shavu’ot of the kabbalists (the first and last verses of every parasha and book, mishnayot, the 613 mitzvot) or ordinary study. Both are fine.", cap: "What to study", src: [FE(13, 9)] },
      { id: "dawn", t: "From dawn, eat and drink nothing but water; in the half hour before dawn, don't sit down to a meal.", cap: "Dawn", src: [FE(13, 10)], set: { night: "dim", sun: "dim" } },
      { id: "berakhot", t: "Those awake all night still say Birkhot ha-shaḥar and, after dawn, Birkhot ha-Torah. The meticulous hear Birkhot ha-Torah, Elokai neshama and Ha-ma’avir sheina from someone who slept. Sephardim wash their hands without a berakha.", cap: "The morning berakhot", src: [FE(13, 10)] },
      { id: "vatikin", t: "Begin Pesukei de-zimra 30 to 40 minutes before sunrise, so as to reach the Amida at sunrise.", cap: "Pray at sunrise", src: [FE(13, 10)], set: { night: "off", sun: "on", lamp: "off" } },
      { id: "tablets", t: "The reading is the giving of the Torah and the Ten Commandments. Ashkenazim and some Sephardim stand for them.", cap: "The Ten Commandments", src: [FE(13, 11)], set: { tablets: "on" } },
      { id: "rut", t: "The Book of Rut is read.", cap: "Megillat Rut", src: [FE(13, 12)] },
      { id: "dairy", t: "Many eat dairy and honey. If meat follows, eat bread or brush your teeth, rinse your mouth, and clear the table.", cap: "Milk and honey", src: [FE(13, 14)], set: { dairy: "on" } }
    ],
    before: [
      ["The days after", "The six days following Shavu’ot.", [FE(13, 15)]],
      ["Decorating the synagogue", "Greenery and flowers.", [FE(13, 13)]]
    ],
    ovadia: { t: "Halacha Yomit, following Rav Ovadia Yosef: there is no need to stand for the Ten Commandments, and Rav Ovadia himself stayed seated.",
      links: [["The night of Shavu’ot", HY(2536)], ["More on the night", HY(2538)], ["And the day", HY(2540)], ["Standing for the reading", HY(4451)]] } }
];

const FASTS = [
  { id: "fastday", name: "A minor fast", eyebrow: "How to keep a minor fast", ch: ["05-07"],
    intro: "The Tenth of Tevet, the Seventeenth of Tammuz and the Fast of Gedalya: no food or drink from dawn until the stars come out.",
    init: { sun: "off", stars: "off", cup: "on" },
    steps: [
      { id: "when", t: "The fast runs from dawn to nightfall, and only eating and drinking are forbidden.", cap: "Dawn to the stars", src: [ZM(7, 2), ZM(7, 3)] },
      { id: "before", t: "To eat if you wake before dawn, decide so before going to sleep. Drinking is more lenient.", cap: "Before dawn", src: [ZM(7, 4)] },
      { id: "dawn", t: "From dawn, no food or drink.", cap: "The fast begins", src: [ZM(7, 3)], set: { sun: "on", cup: "dim" } },
      { id: "mouth", t: "Don't rinse your mouth, unless it is unpleasant; then take care not to swallow.", cap: "Rinsing the mouth", src: [ZM(7, 5)] },
      { id: "aneinu", t: "Add Aneinu in Shome’a tefilla at Shaḥarit and Minḥa (most Sephardim); the ḥazan says it as its own berakha in the repetition.", cap: "Aneinu", src: [ZM(7, 10)] },
      { id: "exempt", t: "The sick, and pregnant and nursing women, do not fast.", cap: "Who does not fast", src: [ZM(7, 7), ZM(7, 8)] },
      { id: "end", t: "The fast ends when three stars are out.", cap: "Three stars", src: [ZM(7, 3)], set: { sun: "off", stars: "on", cup: "on" } }
    ],
    before: [
      ["Why we fast", "The four fasts for the Destruction.", [ZM(6, 1)]],
      ["Forgot?", "One who ate by mistake.", [ZM(7, 6)]]
    ],
  },

  { id: "tishabeav", name: "Tish’a B’Av", eyebrow: "How to keep Tish’a B’Av", ch: ["05-09", "05-10"],
    intro: "The day of mourning for the Temple: a full fast, from sunset to the stars, with the five afflictions of Yom Kippur.",
    init: { lamp: "on", meal: "off", shoes: "off", seat: "on", eikha: "off" },
    steps: [
      { id: "meal", t: "The last meal: one cooked dish, no meat or wine. Many eat a hard-boiled egg, or lentils, with bread, sitting on the floor and apart.", cap: "The last meal", src: [ZM(9, 1), ZM(9, 2), ZM(9, 3)], set: { meal: "on" } },
      { id: "sunset", t: "At sunset five things are forbidden: eating and drinking, washing, anointing, leather shoes and marital relations.", cap: "Sunset", src: [ZM(10, 2), ZM(9, 3)], set: { meal: "off", shoes: "on" } },
      { id: "sit", t: "Sit low, by custom: on the floor, a cushion or a low bench.", cap: "Sit low", src: [ZM(10, 13)], set: { seat: "dim" } },
      { id: "eikha", t: "After Ma’ariv, Eikha is read in a darkened synagogue, the curtain taken off the ark. Sephardim read it without a berakha.", cap: "Eikha", src: [ZM(10, 15), ZM(10, 17)], set: { eikha: "on", lamp: "dim" } },
      { id: "tefillin", t: "Shaḥarit without tallit and tefillin; they are put on at Minḥa.", cap: "Tefillin at Minḥa", src: [ZM(10, 17)], set: { eikha: "off", lamp: "on" } },
      { id: "tenth", t: "On the tenth of Av, no meat or wine: Sephardim all day, Ashkenazim until midday.", cap: "The tenth of Av", src: [ZM(10, 19)], set: { shoes: "off", seat: "on" } }
    ],
    before: [
      ["The Three Weeks", "Their customs.", [ZM(8, 1)]],
      ["Pregnant, nursing and sick", "Who is exempt.", [ZM(10, 3), ZM(10, 4)]],
      ["Torah study", "What may be studied.", [ZM(10, 10)]]
    ],
    ovadia: { t: "Halacha Yomit, following Rav Ovadia Yosef: the five afflictions begin at sunset on the eve; shoes of imitation leather may be worn, as they are too common to raise suspicion.",
      links: [["Laws of Tish’a B’Av", HY(2668)], ["Leather shoes", HY(5363)], ["The tenth of Av", HY(2092)]] } }
];

const TUBISHVAT = [
  { id: "fruits", name: "Berakhot over fruit", eyebrow: "How to bless over fruit", ch: ["10-08", "10-09"],
    intro: "Tu bi-Shvat is a day for fruit. Which berakha comes first, and why the fruits the Land is praised for lead.",
    init: { olive: "on", date: "on", grape: "on", fig: "on", pom: "on", apple: "on" },
    steps: [
      { id: "kinds", t: "Over fruit of a tree say borei peri ha-etz; over fruit of the ground, borei peri ha-adama.", cap: "Ha-etz, ha-adama", src: [BR(8, 1)] },
      { id: "order", t: "With foods of different berakhot, the order is mezonot, wine, ha-etz, ha-adama, she-hakol.", cap: "The order of berakhot", src: [BR(9, 8)] },
      { id: "seven", t: "With fruits of the same berakha, bless first over the seven species, in the order of the verse: olive, date, grape, fig, pomegranate. One berakha covers the rest.", cap: "Olive first", src: [BR(9, 10)], set: { olive: "up", date: "dim", grape: "dim", fig: "dim", pom: "dim", apple: "dim" } },
      { id: "new", t: "A fruit new this season: she-heḥeyanu.", cap: "A new fruit", src: [BR(17, 14), BR(17, 15)], set: { olive: "on", date: "on", grape: "on", fig: "on", pom: "up", apple: "on" } },
      { id: "after", t: "After eating: from the seven species, the me’ein shalosh berakha (al ha-etz); from other fruit, borei nefashot.", cap: "The berakha after", src: [BR(10, 2), BR(10, 4)], set: { pom: "on" } }
    ],
    bless: [
      ETZ([BR(8, 1)], "Fruit of a tree"),
      B("בּוֹרֵא פְּרִי הָאֲדָמָה.", "borei peri ha-adama.", "Who creates the fruit of the ground.", [BR(8, 1)], "Fruit of the ground"),
      SHE([BR(17, 14)], "Over a new fruit")
    ],
    before: [
      ["Peels and seeds", "Unripe fruit, juice, cooked fruit.", [BR(8, 5), BR(8, 14), BR(8, 15)]],
      ["Same berakha, different fruit", "Precedence among identical berakhot.", [BR(9, 9)]]
    ],
    ovadia: { t: "Halacha Yomit, following Rav Ovadia Yosef, sets out the same order of precedence, and the customs of the day.",
      links: [["Precedence of berakhot", HY(2884)], ["More on precedence", HY(2893)], ["Tu bi-Shvat customs", HY(1804)]] } }
];

const HODESH = [
  { id: "roshhodesh", name: "Rosh Ḥodesh", eyebrow: "How to keep Rosh Ḥodesh", ch: ["05-01"],
    intro: "The new month: added prayers, Hallel, a festive spirit.",
    init: { moon: "on", book: "off", meal: "off" },
    steps: [
      { id: "yaaleh", t: "Say Ya’aleh ve-yavo in the Amida, in Retzeh. Forgot it at Shaḥarit or Minḥa? Repeat the Amida.", cap: "Ya’aleh ve-yavo", src: [ZM(1, 10)], set: { book: "on" } },
      { id: "hallel", t: "Half Hallel. Sephardim of the Land of Israel say it without a berakha; Ashkenazim with one.", cap: "Half Hallel", src: [ZM(1, 12)] },
      { id: "torah", t: "Four are called to the Torah, then Musaf.", cap: "Torah and Musaf", src: [ZM(1, 14)] },
      { id: "meal", t: "It is a day to rejoice, not to fast: a festive meal is a merit, not an obligation.", cap: "A festive meal", src: [ZM(1, 6)], set: { book: "off", meal: "on" } },
      { id: "mazon", t: "Ya’aleh ve-yavo in Birkat ha-mazon too; forgot it there, no need to repeat.", cap: "In Birkat ha-mazon", src: [ZM(1, 11)] }
    ],
    before: [
      ["Women's custom", "Refraining from work.", [ZM(1, 7)]],
      ["Yom Kippur Katan", "The eve of Rosh Ḥodesh.", [ZM(1, 9)]]
    ],
    ovadia: { t: "Halacha Yomit, following Rav Ovadia Yosef: Sephardim say Hallel on Rosh Ḥodesh without a berakha.",
      links: [["Hallel on Rosh Ḥodesh", HY(2336)], ["Forgot Ya’aleh ve-yavo", HY(3146)]] } },

  { id: "levana", name: "Blessing the moon", eyebrow: "How to bless the new moon", ch: ["05-01"],
    intro: "Birkat ha-levana: once a month, standing under the new moon.",
    init: { moon: "on", cloud: "off", person: "on" },
    steps: [
      { id: "when", t: "Sephardim from the seventh of the month, Ashkenazim after three days; the custom is a Saturday night, in good clothes.", cap: "From the seventh", src: [ZM(1, 18)] },
      { id: "sky", t: "At night, when the moon gives light. Not when it is covered by cloud; a thin cloud you can see it through is fine.", cap: "When it gives light", src: [ZM(1, 17)], set: { cloud: "on", moon: "dim" } },
      { id: "look", t: "Look at the moon for a moment first; don't look at it while blessing.", cap: "Look, then bless", src: [ZM(1, 17)], set: { cloud: "off", moon: "on" } },
      { id: "stand", t: "Stand, preferably with a minyan or a group, and say the berakha.", cap: "Stand", src: [ZM(1, 16)], set: { person: "up" } },
      { id: "last", t: "Missed it? Until the end of the night of the fifteenth.", cap: "Until the fifteenth", src: [ZM(1, 18)], set: { person: "on" } }
    ],
    bless: [
      B("אֲשֶׁר בְּמַאֲמָרוֹ בָּרָא שְׁחָקִים וּבְרוּחַ פִּיו כָּל צְבָאָם, חֹק וּזְמַן נָתַן לָהֶם שֶׁלֹּא יְשַׁנּוּ אֶת תַּפְקִידָם. שָׂשִׂים וּשְׂמֵחִים לַעֲשׂוֹת רְצוֹן קוֹנָם, פּוֹעֵל אֱמֶת שֶׁפְּעֻלָּתוֹ אֱמֶת. וְלַלְּבָנָה אָמַר שֶׁתִּתְחַדֵּשׁ עֲטֶרֶת תִּפְאֶרֶת לַעֲמוּסֵי בָטֶן, שֶׁגַּם הֵם עֲתִידִים לְהִתְחַדֵּשׁ כְּמוֹתָהּ וּלְפָאֵר לְיוֹצְרָם עַל שֵׁם כְּבוֹד מַלְכוּתוֹ. בָּרוּךְ אַתָּה ה', מְחַדֵּשׁ חֳדָשִׁים.",
        "asher be-ma’amaro bara sheḥakim u-ve-ruaḥ piv kol tzeva’am, ḥok u-zman natan lahem she-lo yeshanu et tafkidam. Sasim u-semeḥim la’asot retzon konam, po’el emet she-pe’ulato emet. Ve-la-levana amar she-titḥadesh, ateret tiferet la-amusei vaten, she-gam hem atidim lehitḥadesh kemotah u-lefa’er le-yotzram al shem kevod malkhuto. Barukh ata Adonai, meḥadesh ḥodashim.",
        "Who by His word created the heavens, and by the breath of His mouth all their host; He gave them a law and a time, that they not change their task. They rejoice to do their Maker’s will, the Worker of truth whose work is truth. He told the moon to renew itself, a crown of glory for those borne from the womb, who will one day be renewed like it and glorify their Maker for the glory of His kingdom. Blessed are You, Lord, who renews the months.", [ZM(1, 15), ZM(1, 16)])
    ],
    nusach: "The siddur adds verses and greetings before and after the berakha.",
    before: [
      ["Why we bless", "The meaning of the berakha.", [ZM(1, 15)]]
    ]
  }
];

const GUIDES = [
  { id: "shabbat", name: "Shabbat", he: "שבת", vol: SH, rites: RITES },
  { id: "pesah", name: "Pesaḥ", he: "פסח", vol: "04", cal: ["pesach", "omer"], rites: PESAH },
  { id: "shavuot", name: "Shavu’ot", he: "שבועות", vol: "12", cal: ["shavuot"], rites: SHAVUOT },
  { id: "sukkot", name: "Sukkot", he: "סוכות", vol: "13", cal: ["sukkot", "hoshana-rabba", "shemini-atzeret"], rites: SUKKOT },
  { id: "awe", name: "Rosh Ha-shana and Yom Kippur", he: "ימים נוראים", vol: "15", cal: ["elul", "rosh-hashana", "ten-days", "yom-kippur"], rites: AWE },
  { id: "purim", name: "Purim", he: "פורים", vol: "05", cal: ["adar", "taanit-esther", "purim"], rites: PURIM },
  { id: "fasts", name: "Fast days", he: "תעניות", vol: "05", cal: ["asara-be-tevet", "tammuz", "tisha-beav"], rites: FASTS },
  { id: "tubishvat", name: "Tu bi-Shvat", he: "ט״ו בשבט", vol: "10", cal: ["tu-bishvat"], rites: TUBISHVAT },
  { id: "yomtov", name: "Yom Tov", he: "יום טוב", vol: "12", cal: ["pesach", "shavuot", "rosh-hashana", "sukkot", "shemini-atzeret"], rites: YOMTOV },
  { id: "hodesh", name: "Rosh Ḥodesh and the moon", he: "ראש חודש", vol: "05", cal: [], rites: HODESH },
  { id: "kashrut", name: "Kashrut", he: "כשרות", vol: "17", cal: [], rites: KASHRUT }
];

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
