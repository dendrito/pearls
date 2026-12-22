/* Pearls — an English home for Peninei Halakha with the original Hebrew audio.
   Plain JS, no build step. Works in the Android WebView shell and in any modern browser. */
(() => {
"use strict";

/* ---------- storage ---------- */
const store = {
  get(k, d) { try { const v = localStorage.getItem("pearls:" + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem("pearls:" + k, JSON.stringify(v)); } catch {} syncTouched(k); }
};
/* The second site (edition.js, PEARLS_EDITION "study") has its own look and an easier Home: html[data-edition="study"]
   switches study.css on, and the Study skin is its default. The main site and the apps are unchanged. */
const STUDY = window.PEARLS_EDITION === "study";
if (STUDY) document.documentElement.dataset.edition = "study";
/* The third edition, for Yeshivat Har Bracha's review (Curió, 15 Dec 2026): Cloudflare Pages project "pearls-review", private,
   PEARLS_EDITION=review. It shows only our own how-to guides and "How to light the ḥanukiya", with HB.ownHalakha turned on for
   this site alone; nothing else of the app is reachable (render() below). The main site and the apps keep ownHalakha off. */
const REVIEW = window.PEARLS_EDITION === "review";
if (REVIEW) document.documentElement.dataset.edition = "review";
/* The release candidate (Curió, 16 Dec 2026): the whole of Pearls as the main site has it, with the illustrated guides and
   How to light switched on, on a private Pages project of its own (PEARLS_EDITION=candidate) so Har Bracha can audit them
   in place. Nothing else differs from "main", so it follows main on every deploy. */
const CANDIDATE = window.PEARLS_EDITION === "candidate";
if (CANDIDATE) { document.documentElement.dataset.edition = "candidate"; document.addEventListener("DOMContentLoaded", () => { const b = document.createElement("div"); b.className = "rc-bar"; b.textContent = "Release candidate for Yeshivat Har Bracha's review: shows the illustrated guides, which are not on pearlsph.com yet."; document.body.prepend(b); }); }
const state = {
  plays: store.get("plays", {}),          // id -> {sec, pos, done, n, last}
  likes: new Set(store.get("likes", [])),
  skips: store.get("skips", {}),          // id -> count
  mine: store.get("mine", []),            // [{id,name,tracks:[ids],created}]
  interests: store.get("interests", null),// array of tags, null = not onboarded
  measured: store.get("measured", {}),    // id -> seconds measured from audio
  speed: store.get("speed", 1),
  lastQueue: store.get("lastQueue", null),
  read: store.get("read", {}),            // chapter id -> ts marked done by reading
  days: store.get("days", {}),            // YYYY-MM-DD -> {min, ch:[ids]}
  saved: store.get("saved", []),          // [{ref, id, sec, title, note, at}]
  plan: store.get("plan", null),          // {book:"01"|"all", per:1, start:ts}
  lists: Object.assign({ review: [], later: [] }, store.get("lists", {})),   // review: [{id, at, due, step}], later: [{id, part, pos, at}]
  prefs: Object.assign({ size: 1, hc: false, tint: false, skin: STUDY ? "study" : "classic", read: "en", mode: (STUDY || store.get("prefs", null)) ? undefined : "auto", meldar: "https://meldar.pages.dev/?ref={ref}" }, store.get("prefs", {})),
  speedBy: store.get("speedBy", {}),
  where: store.get("where", null),        // {id, sec, at}: the section you were reading last
  history: store.get("history", []),      // [{id, sec, at}]: chapters opened, newest first, one row each, kept on this device only (not synced)
  pearls: store.get("pearls", {})         // "id:sec" -> {at, how: "read"|"heard", s: a sentence of the section, k: "o"|"a"}: kept on this device only
};
const save = {
  plays: () => store.set("plays", Object.fromEntries(Object.entries(state.plays).map(([k, v]) => { const o = { ...v }; delete o._t; return [k, o]; }))), likes: () => store.set("likes", [...state.likes]),
  skips: () => store.set("skips", state.skips), mine: () => store.set("mine", state.mine),
  interests: () => store.set("interests", state.interests), measured: () => store.set("measured", state.measured),
  read: () => store.set("read", state.read), days: () => store.set("days", state.days), saved: () => store.set("saved", state.saved),
  plan: () => store.set("plan", state.plan), pearls: () => store.set("pearls", state.pearls), prefs: () => store.set("prefs", state.prefs), lists: () => store.set("lists", state.lists)
};
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
function logDay(minutes, chId) {
  const k = dayKey(), d = state.days[k] || (state.days[k] = { min: 0, ch: [] });
  if (minutes) d.min = Math.round((d.min + minutes) * 100) / 100;
  if (chId && !d.ch.includes(chId)) d.ch.push(chId);
  save.days(); markStudied();
}
const isDone = id => !!((state.plays[id] || {}).done || state.read[id]);
/* The study record is Meldar's own engine (meldar-record.js, decision D-013): opt-in, device-only,
   "days studied" as the headline, a run that Shabbat and Yom Tov pause, no loss language. */
const REC = window.MELDAR_RECORD;
const recView = () => REC && REC.view ? REC.view() : null;
function streak() { const v = recView(); return v ? v.run : 0; }
function markStudied() { const k = dayKey(), d = state.days[k]; if (REC && d && (d.min >= 5 || d.ch.length)) REC.mark("read"); }

/* ---------- catalog ---------- */
const CAT = window.PH_CATALOG || { volumes: [] };
const META = window.PH_META, DUR = window.PH_DUR;
const VOLS = CAT.volumes.filter(v => META[v.book]).map(v => ({ ...v, ...META[v.book], title: v.title }))
  .concat(((window.PH_CATALOG_HE || {}).volumes || []).filter(v => META[v.book]).map(v => ({ ...v, ...META[v.book], title: v.title, he: true })));
const TRACKS = [];          // every chapter = one audio track
const BYID = {};
const TOPIC_LABEL = { shabbat:"Shabbat", prayer:"Prayer", women:"Women", pesach:"Pesaḥ", festival:"Festivals", calendar:"Calendar",
  sukkot:"Sukkot", home:"Home", marriage:"Marriage", "high-holidays":"High Holidays", teshuva:"Teshuva", candles:"Candles", kiddush:"Kiddush",
  havdala:"Havdala", food:"Food & eating", melakhot:"Melakhot", rain:"Rain", "torah-reading":"Torah reading", kohanim:"Birkat Kohanim",
  chametz:"Ḥametz", seder:"Seder", kashering:"Kashering", omer:"Omer", hanukkah:"Ḥanuka", purim:"Purim", fasts:"Fast days",
  "rosh-chodesh":"Rosh Ḥodesh", israel:"Israel", "yom-tov":"Yom Tov", sukkah:"Sukkah", "four-species":"Four species",
  "simchat-torah":"Simḥat Torah", blessings:"Blessings", kashrut:"Kashrut", "family-purity":"Family purity", giyur:"Giyur", emuna:"Emuna", shemitah:"Shemitah", "sacred-objects":"Sacred objects", "rosh-hashana":"Rosh Hashana", "yom-kippur":"Yom Kippur", family:"Family", foundations:"Foundations", health:"Illness & medicine" };
/* ח in Pearls' own words follows the book they stand next to, spelled as Har Bracha spell it there (Curió, 11 Dec 2026;
   measured in docs/har-bracha-het-spelling.md): ĥ in Shabbat, Women's Prayer and Zemanim 8 and 11–17; ch in Prayer and
   Zemanim 1–7, 9 and 10 (their older translation); ḥ in every other book and in our AI translations, as in Har Bracha's
   newer English. A label over chapters spelled more than one way (a mixed topic playlist, Search, onboarding) keeps ḥ. Their own text and titles are never touched. */
const HET_CH = { "Ḥanuka": "Chanukah", "Pesaḥ": "Pesach", "Ḥametz": "Chametz", "Rosh Ḥodesh": "Rosh Chodesh", "Seliḥot": "Selichot",
  "Simḥat Torah": "Simchat Torah", "Ḥol Ha-mo’ed": "Chol HaMo’ed" };   // the forms those chapters use
function hetOf(t) {
  if (!t || !t.official && t.he) return "ḥ";
  const b = t.id.slice(0, 2), n = +t.id.slice(3);
  if (b === "01" || b === "03") return "ĥ";
  if (b === "02") return "ch";
  if (b === "05") return [1, 2, 3, 4, 5, 6, 7, 9, 10].includes(n) ? "ch" : "ĥ";
  return "ḥ";
}
function hetLabel(s, t) {
  if (!s) return s;
  s = String(s).replace(/ĥ/g, "ḥ").replace(/Ĥ/g, "Ḥ");
  const h = hetOf(t); if (h === "ḥ") return s;
  if (h === "ĥ") return String(s).replace(/ḥ/g, "ĥ").replace(/Ḥ/g, "Ĥ");
  return Object.entries(HET_CH).reduce((a, [k, v]) => a.split(k).join(v), String(s)).replace(/ḥ/g, "ch").replace(/Ḥ/g, "Ch");
}
const topicFor = (g, t) => hetLabel(TOPIC_LABEL[g] || g, t);
for (const v of VOLS) {
  for (const c of v.chapters) {
    const id = `${v.book}-${String(c.n).padStart(2, "0")}`;
    const tags = new Set(v.tags), secs = c.sectionTitles || [];
    for (const [re, tag, books, titleOnly] of window.PH_TAGRULES)
      if ((!books || books.includes(v.book)) && (re.test(c.title || "") || (!titleOnly && secs.filter(s => re.test(s)).length >= 2))) tags.add(tag);
    const t = { id, vol: v, n: c.n, title: c.title || c.titleHe || `Chapter ${c.n}`, translated: c.translated !== false, official: !!c.official, he: !!v.he || !!c.he, titleHe: c.titleHe || null, sections: c.sections || 0, sectionTitles: c.sectionTitles || [],
      tags: [...tags] };
    TRACKS.push(t); BYID[id] = t;
  }
}
/* A chapter of a Hebrew-only book, read from books/ (AI translation, or Hebrew for now), or one Har Bracha left out of its
   English edition of a book (catalog.js: he, e.g. 14-10 and most forewords), read in Hebrew. When Har Bracha publishes its own
   English of a chapter in such a book (catalog_he: official), that chapter reads like any official English chapter. */
const heVol = t => t.he && !t.official;
/* a chapter that is only in Hebrew so far is offered by itself (recommendations, playlists by topic, running on to the next
   book) only to a Hebrew reader: nobody gets a language they did not choose. In Books and Search everyone finds it, marked. */
const offered = t => langPref() === "he" || (isXl(langPref()) ? !!xlOf(t) : !heVol(t) || t.translated || !!xlOf(t));   // es, pt, fr: a chapter with no translation is never passed over to in English either
const dur = t => DUR[t.id] || state.measured[t.id] || null;
const fmt = s => { if (!s && s !== 0) return "–"; s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(x).padStart(2, "0")}` : `${m}:${String(x).padStart(2, "0")}`; };
const mins = s => s ? `${Math.max(1, Math.round(s / 60))} min` : "";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const $ = (s, el = document) => el.querySelector(s);

/* ---------- Har Bracha's conditions (Avishai Greenstein, Yeshivat Har Bracha, by email, 8 Dec 2026) ----------
   Permission to use Peninei Halakha comes with three conditions: (1) credit Peninei Halakha, Rabbi Eliezer Melamed and
   Yeshivat Har Bracha wherever the text or recordings appear, with a link to the page on ph.yhb.org.il; (2) show the
   official texts as published, with no halakhic content of our own and no AI editing of the text; (3) limit printing of
   whole chapters or books and downloading of the recordings, so people still buy the books. These switches carry them out.
   They are the publisher's terms, not reader settings, so nothing in Settings changes them.
   asPublished  true: Har Bracha's text is shown exactly as it comes (no respelling, no ĥ→ḥ, no "Peninei Halakha" or
                Ḥanuka spelling fixes, no stray footnote copies dropped). Our AI translations and app text may still be respelled.
   spelling     false: no spelling schemes at all (Neo-Classic S&P is gone from Settings and the chapter page); every text keeps
                the spelling it was written in. Leandro, 8 Dec 2026: remove the Sephardic content we added.
   ownHalakha   false: our own how-to guides and "How to light the ḥanukiya" are hidden (Leandro's call, pending).
   print        "limited": one section, or up to PRINT_MAX sections of one chapter, never a whole chapter or book;
                "off": no printing at all; "full": as before (whole chapters, books, playlists).
   downloads    "one": the recordings of one chapter on the device at a time; downloading another removes it, and smart
                downloads are off; "off": no downloads (any already on the device are removed); "full": as before. */
const HB = window.PEARLS_HB = Object.assign({ asPublished: true, spelling: false, ownHalakha: REVIEW || CANDIDATE, print: "off", downloads: "off" }, window.PEARLS_HB || {});   // a test may set window.PEARLS_HB first
const PRINT_MAX = 3;
const PRINT_WEEK = 12;   // Har Bracha's condition 3, Curió 14 Dec: at most this many sections printed per device in any 7 days
const PRINT_LOG = "pearls.printLog";   // [{at, n}] on this device only: never synced, never sent, no names
/* Har Bracha's own pages, in the reader's language where they have one (checked 22 Dec 2026). Where they don't, the English
   page, and the link says so: hbNote(). Portuguese has none; the Hebrew site has no donations page. */
const HB_PAGES = {
  shop: { en: "https://shop.yhb.org.il/en/product-category/translated-books/peninei-halakha-in-english/", es: "https://shop.yhb.org.il/product-category/translated/pninei-halaja-en-espanol/",
    fr: "https://shop.yhb.org.il/product-category/translated/francais/", he: "https://shop.yhb.org.il/product-category/peninei-halachah/" },
  home: { en: "https://ph.yhb.org.il/en/", es: "https://ph.yhb.org.il/es/", fr: "https://ph.yhb.org.il/fr/", he: "https://ph.yhb.org.il/" },
  donate: { en: "https://ph.yhb.org.il/en/donations/", es: "https://ph.yhb.org.il/es/donations/", fr: "https://ph.yhb.org.il/fr/donations/" },
  series: { en: "https://ph.yhb.org.il/en/about-2/", es: "https://ph.yhb.org.il/es/about-2/", fr: "https://ph.yhb.org.il/fr/about-2/", he: "https://yhb.org.il/peniney-halacha/" },
  author: { en: "https://ph.yhb.org.il/en/about-the-author/", es: "https://ph.yhb.org.il/es/about-the-author/", fr: "https://ph.yhb.org.il/fr/about-the-author/",
    he: "https://yhb.org.il/" + encodeURI("ישיבת-הר-ברכה/הרב-אליעזר-מלמד-ראש-הישיבה") + "/" }
};
const hbPage = k => HB_PAGES[k][uiLang()] || HB_PAGES[k].en;
const hbNote = k => HB_PAGES[k][uiLang()] ? "" : ` <span class="inen">(in English)</span>`;   // after the link's words
const shopUrl = () => hbPage("shop");
/* the strings that are Har Bracha's own: every book's name, and the titles of the chapters and sections they translated */
const OFFICIAL_TXT = new Set();
for (const v of VOLS) [v.title, v.short].forEach(x => x && OFFICIAL_TXT.add(x));
for (const t of TRACKS) if (!t.he || t.official) [t.title, ...(t.sectionTitles || [])].forEach(x => x && OFFICIAL_TXT.add(x));
/* the page on ph.yhb.org.il for a section (sec, 1-based) or a chapter (sec null: its first section), in a language the
   site has (en, es, fr, ru, else the Hebrew original) */
function phPage(t, sec, lang, from) {   // from: the edition whose numbering sec is in (the one on screen, if not said)
  if (!t || TAKEN(t)) return "https://ph.yhb.org.il/";   // a chapter taken off the site has no page of its own
  const site = ["en", "es", "fr", "ru"].includes(lang), ed = site ? lang : "he";
  const k = secMove(t, sec || 1, from || edShown(t), ed) || 1;
  const n = (ed === "he" ? heNos(t) : (ED.no[t.id] || {})[ed] || (t.n === 0 ? [0] : []))[k - 1];
  return `https://ph.yhb.org.il/${site ? lang + "/" : ""}${t.id}-${String(n == null ? k : n).padStart(2, "0")}/`;
}
/* the language a chapter is on screen in, for its link back: Har Bracha's own translation where that is what shows, else
   the Hebrew original (behind every AI translation, and Hebrew reading) */
function phLangOf(t) {
  const l = typeof xlOf === "function" && xlOf(t);
  if (l) return XL.ch[t.id][l].o ? l : "he";
  if (xlLang() && xlStandIn[xlLang()] !== "en") return "he";   // not in the reader's language, and they haven't asked for the English
  return (t.he && !t.official) || (state.prefs.read || "en") === "he" ? "he" : "en";
}
/* a guide step's source, on Peninei Halakha's own site, beside the in-app link */
const phSrc = (t, sec) => t ? `<a class="lc-ph" href="${phPage(t, sec, phLangOf(t), "en")}" target="_blank" rel="noopener" aria-label="This section on ph.yhb.org.il">ph ↗</a>` : "";
/* condition 1: the credit and link, on every chapter page (and, shorter, on Now Playing) */
function phCredit(t, sec, lang) {
  const url = phPage(t, sec, lang || phLangOf(t));
  return `<p class="phcredit">From <i>Peninei Halakha</i> by Rabbi Eliezer Melamed, Yeshivat Har Bracha · <a href="${url}" target="_blank" rel="noopener">${TAKEN(t) ? "Peninei Halakha" : sec ? "This section" : "This chapter"} on ph.yhb.org.il ↗</a></p>`;
}

/* ---------- spelling schemes ----------
   The English text is published in the translators' own romanization (and it varies: Ĥametz / Ḥametz,
   Minĥa / Minchah; each book spells ח its own way and it is shown as published). A scheme re-spells the Hebrew terms it knows; everything else is left as published. */
const SCHEMES = {
  source: { name: "Original", sub: "Peninei Halakha's own spelling, as published: Ḥametz, Kiddush, Shabbat" },
  house:  { name: "Neo-Classic S&P", sub: "The London Spanish & Portuguese spelling of de Sola and Gaster, with ḥ and ḳ added: Ḥaméts, Ḳiddúsh, Shabbath" }
};
let scheme = store.get("scheme", "source"); if (!SCHEMES[scheme] || !HB.spelling) scheme = "source";
// "Use English words where the book does": Neo-Classic S&P only, off by default. Shabbath -> Sabbath, Pesaḥ -> Passover,
// Succóth -> Tabernacles, as the London S&P books print them (the `en` column of translit.js).
let enWords = HB.spelling && store.get("enWords", false) === true;
const LEX = window.PH_TRANSLIT || [];
const LEXMAP = new Map();
for (const e of LEX) for (const s of e.src) if (!LEXMAP.has(s.toLowerCase())) LEXMAP.set(s.toLowerCase(), e);
const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const LEXRE = LEX.length ? new RegExp(`(?<![\\p{L}\\p{M}’'])(?:${[...LEXMAP.keys()].sort((x, y) => y.length - x.length).map(escRe).join("|")})(?![\\p{L}\\p{M}])`, "giu") : null;
const caseLike = (src, out) => {
  const first = [...src].find(ch => /\p{L}/u.test(ch)) || "";
  return first && first === first.toLowerCase() && first !== first.toUpperCase() ? out.replace(/\p{L}/u, ch => ch.toLowerCase()) : out;
};
const WORKS = new RegExp(["Peninei Hala[kc]h(?:a|ah)", "Mishn(?:a|ah) Berur(?:a|ah)", "Shul[ĥḥ]an [’']?Arukh", "Shul[ĥḥ]an Aruch", "Shulchan Aruch",
  "Arukh Ha-?shul[ĥḥ]an", "Kitzur Shul[ĥḥ]an Arukh", "[ĤḤH]ayei Adam", "Kaf Ha-?[ĥḥ]ayim", "Beit Yosef", "Magen Avraham", "Yalkut Yosef",
  "Ye[ĥḥ]aveh Da[’']at", "Yabi[’']a Omer", "Igrot Moshe", "Sefer Ha-?[ĥḥ]inukh", "Seder Hayom", "Ben Ish [ĤḤ]ai", "Mishneh Torah", "Tur",
  "Hilkhot Shabbat", "Hilkhot [A-Z][\\p{L}’'-]+", "Masekhet [A-Z][\\p{L}’'-]+", "Tractate [A-Z][\\p{L}’'-]+",
  "Ashkenaz(?:im|i)?"].join("|"), "gu");   // named exceptions keep their usual spelling: Ashkenaz, never "Ascenaz"
// The series is spelled "Peninei Halakha" everywhere Pearls shows or says it, whatever spelling the source used
// (some official chapters print "Peninei Halachah"; Sefaria's catalogue writes "Peninei Halakhah"). Display only:
// Sefaria references keep Sefaria's spelling, because that is how they are looked up.
const PH_NAME_RE = /\bPeninei\s+Hala(?:kh|ch|k)(?:a|ah)\b/gi;
const phName = s => String(s).replace(PH_NAME_RE, "Peninei Halakha");
function phNameTree(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) { PH_NAME_RE.lastIndex = 0; if (PH_NAME_RE.test(n.nodeValue)) n.nodeValue = phName(n.nodeValue); }
}
const rcache = new Map();
function R(text) {
  if (HB.asPublished && text && OFFICIAL_TXT.has(text)) return text;   // Har Bracha's own titles stay as published
  if (!text || scheme === "source" || !LEXRE) return text;
  const k = scheme + (enWords ? "+en" : "") + "\u0001" + text; if (rcache.has(k)) return rcache.get(k);
  // House rule: names of works and citations keep their catalogue spelling, so they can be looked up.
  const str = String(text), keep = [];
  for (const m of str.matchAll(WORKS)) keep.push([m.index, m.index + m[0].length]);
  const inKept = i => keep.some(([s, e]) => i >= s && i < e);
  const out = str.replace(LEXRE, (m, off, whole) => {
    if (inKept(off)) return m;
    if (/^\s+\d+[ab]\b/.test(whole.slice(off + m.length, off + m.length + 8))) return m;   // tractate + folio: Berakhot 26b
    const e = LEXMAP.get(m.toLowerCase()); if (!e || !e[scheme]) return m;
    return caseLike(m, scheme === "house" && enWords && e.en ? e.en : e[scheme]);
  });
  rcache.set(k, out); return out;
}
const Rof = text => HB.asPublished ? text : R(text);   // text known to be Har Bracha's (an official section's title)
function respellTree(root) {
  if (scheme === "source") return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); const nodes = [];
  while (w.nextNode()) nodes.push(w.currentNode);
  for (const n of nodes) { const v = R(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; }
}
function setScheme(s) { scheme = s; store.set("scheme", s); rcache.clear(); for (const k in textCache) delete textCache[k]; }
function setEnWords(on) { enWords = !!on; store.set("enWords", enWords); rcache.clear(); for (const k in textCache) delete textCache[k]; }
const enWordsOpt = () => `<button class="opt" data-enwords aria-pressed="${enWords}"><span class="radio ${enWords ? "on" : ""}"></span><span style="flex:1;min-width:0"><b>Use English words where the book does</b><br><span class="note">With Neo-Classic S&amp;P: Sabbath, Passover and Tabernacles, as the London Spanish &amp; Portuguese prayer books print them, instead of Shabbath, Pesaḥ and Succóth.</span></span></button>`;


/* ---------- Sefaria references (the key Meldar and Sefaria share) ---------- */
const SEF = window.PH_SEFARIA || {};
function sefRef(t, sec) {           // sec: 1-based section number or null
  const m = SEF[t.vol.book]; if (!m || t.n === 0) return null;
  const exact = !m.exact || m.exact.includes(t.n);
  if (sec) sec = secMove(t, sec, edShown(t), "en");   // Sefaria's sections are the English edition's
  return `Peninei Halakhah, ${m.t} ${t.n}${sec && exact ? ":" + sec : ""}`;
}
const sefUrl = ref => ref ? "https://www.sefaria.org/" + encodeURIComponent(ref.replace(/ (?=\d)/, ".").replace(/:/g, ".").replace(/ /g, "_")).replace(/%2C/g, ",") : null;
/* ONE switch for every Meldar link in the app (chapter More fold, section bar, citation sheet, Settings, study log).
   Off for now; to bring them back set meldar:true. */
/* quiz: Har Bracha's own question under a Hebrew section (quiz.js; on since 22 Dec 2026, they have a quiz of their own).
   A test may set window.PEARLS_FEATURES first. */
const STUDY_EDITION = window.PEARLS_EDITION === "study";
/* sync across devices is off (Curió, 13 Dec 2026) until readers can sync without sharing anything personal; the code
   stays. Turning it on also needs SYNC_ON on the server (functions/_middleware.js). */
const FEATURES = window.PEARLS_FEATURES = Object.assign({ meldar: false, quiz: true, sync: false,
  /* Off until Har Bracha answer (Curió, 21 Dec 2026): we asked Avishai whether the Friday stop is a problem for them */
  sunStop: false,
  /* practice.js: four ways to go back over a chapter made from its own text (22 Dec 2026), the study site first */
  practice: STUDY_EDITION,
  ankiExport: false,   // Flashcards → "Export for Anki": a file of Har Bracha's text, so off until they agree (no downloads, 15 Dec 2026)
  /* the second site (edition.js, PEARLS_EDITION "study"): word-by-word transliteration and translation under the Hebrew */
  interlinear: STUDY_EDITION }, window.PEARLS_FEATURES);
/* Word by word (interlinear.js): the reader turns on the transliteration, the meaning, or both, under every Hebrew word.
   English only for now (Curió, 13 Dec 2026: English first, other languages after he has checked it). */
const IL_LANG = "en";
/* chapters whose word-by-word layer is written (www/il/BB-CC.js); Home offers them first (Curió, 13 Dec 2026) */
const IL_READY = ["01-04"];
const ilOn = () => !!(FEATURES.interlinear && window.PEARLS_IL && (state.prefs.ilTr || state.prefs.ilGl));
function ilApply(el, t) {
  if (!FEATURES.interlinear || !window.PEARLS_IL || !el || !t) return;
  if (ilOn()) PEARLS_IL.apply(el, { id: t.id, sec: el.dataset.sec, lang: IL_LANG, tr: !!state.prefs.ilTr, gl: !!state.prefs.ilGl });
  else PEARLS_IL.unwrap(el);
}
function ilRow() {
  if (!FEATURES.interlinear) return "";
  const b = (k, l) => `<button class="${state.prefs[k] ? "on" : ""}" aria-pressed="${!!state.prefs[k]}" data-act="iltog" data-k="${k}">${l}</button>`;
  return `<div class="segrow ilrow"><span class="seglabel">Word by word</span><div class="seg" role="group" aria-label="Under each Hebrew word">${b("ilTr", "Transliteration")}${b("ilGl", "Translation")}</div></div>
    <p class="note" style="margin:0">Under each Hebrew word. <span class="aitag sm">AI translation</span> English for now; the Hebrew stays exactly as Har Bracha publishes it.</p>`;
}
function ilToggle(k) {
  state.prefs[k] = !state.prefs[k]; save.prefs();
  document.querySelectorAll(`[data-act="iltog"][data-k="${k}"]`).forEach(x => { x.classList.toggle("on", !!state.prefs[k]); x.setAttribute("aria-pressed", !!state.prefs[k]); });
  const m = location.hash.match(/^#ch-(\d\d-\d\d)/), t = m && BYID[m[1]], r = $("#reader");
  if (!t || !r) return;
  r.querySelectorAll(".hebslot, .heb-orig").forEach(el => { if (el.innerHTML.trim()) { PEARLS_IL.unwrap(el); ilApply(el, t); } });
  applyReadLang(t, r);
}
const meldarUrl = ref => FEATURES.meldar && ref && state.prefs.meldar ? state.prefs.meldar.replace("{ref}", encodeURIComponent(ref)).replace("{sefaria}", encodeURIComponent(ref.replace(/ /g, "_"))) : null;
function copyText(text) {
  const done = () => toast("Copied");
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).then(done).catch(() => fallback());
  fallback();
  function fallback() { const ta = document.createElement("textarea"); ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); done(); } catch { toast("Couldn't copy on this device"); } ta.remove(); }
}
/* skins: Classic is app.css itself; the rest re-set its tokens in skins.css. `light` is the skin's own (designed) mode;
   modes.css holds each skin's counterpart palette, switched on by body[data-alt] when Appearance asks for the other mode. */
/* the skins offered first in Settings; the rest sit under "More skins". Night & Pearl (direction G) is the default. */
/* motion: the reader's "reduce motion" setting, or the Calm skin, keeps everything still and jumps instead of gliding */
function stillMotion() { return !!((window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) || (document.body && document.body.dataset.skin === "calm")); }
function smooth() { return stillMotion() ? "auto" : "smooth"; }
const DEF_SKIN = STUDY ? "study" : "classic";
const MAIN_SKINS = (STUDY ? ["study"] : []).concat(["classic", "calm", "nightpearl"]);
const SKINS = [
  { id: "classic", name: "Classic", bg: "#0b0f1a", acc: "#e2b65c", alt: "#f6f3ec" },
  { id: "pearl", name: "Pearl Minimal", bg: "#f5f5f2", acc: "#ff4f00", light: true, alt: "#0b0b0c" },
  { id: "sand", name: "Sand", bg: "#efe9dd", acc: "#c2410c", light: true, alt: "#15120e" },
  { id: "ice", name: "Ice", bg: "#eef2f6", acc: "#2b59ff", light: true, alt: "#0b1018" },
  { id: "night", name: "Night Gold", bg: "#0a0a0a", acc: "#e2b65c", alt: "#f7f5f0" },
  { id: "mint", name: "Terminal Mint", bg: "#0b1210", acc: "#3ddc97", alt: "#eef6f2" },
  { id: "illuminated", name: "Illuminated", note: "vellum, lapis and vermilion, like a manuscript", bg: "#f3ead6", acc: "#1f3a93", light: true, alt: "#1a140d" },
  { id: "tekhelet", name: "Tekhelet", note: "deep sea blue with threads of light", bg: "#04121f", acc: "#3fa9ff", alt: "#eef5fb" },
  { id: "brutal", name: "Brutal", note: "paper, black ink, hard shadows, acid yellow", bg: "#f4f1ea", acc: "#e6ff00", light: true, alt: "#111111" },
  { id: "parchment", name: "Parchment", note: "warm paper and a book typeface; reading first", bg: "#f6f0e4", acc: "#b0622a", light: true, alt: "#17130e" },
  { id: "studio", name: "Studio", note: "dark and audio-first, lime accent", bg: "#0e0e10", acc: "#c6f36b", alt: "#f4f4f2" },
  { id: "daf", name: "Daf", note: "a printed page: black ink, Garamond, Hebrew and English side by side", bg: "#fbfaf7", acc: "#1d1b18", light: true, alt: "#121110" },
  { id: "clear", name: "Clear", note: "black and white, very large type and buttons", bg: "#ffffff", acc: "#ffd400", light: true, alt: "#000000" },
  { id: "calm", name: "Calm", note: "easy on the eyes: soft paper, a clear typeface, more space, nothing moves or flashes", bg: "#F2EEE7", acc: "#7A5C15", light: true, alt: "#16140F" },
  { id: "nightpearl", name: "Night & Pearl", note: "night and bone; each volume's colour on its hero, a big serif title with the Hebrew beneath", bg: "#12110F", acc: "#EFE7D8", alt: "#F6F1E7" },
  { id: "nacre", name: "Nacre", note: "warm ink and bone, a pearl's sheen on what's playing", bg: "#12110F", acc: "#E9E4EC", alt: "#F6F1E7" },
  { id: "folio", name: "Folio", note: "paper, black type and one vermilion; square and editorial", bg: "#F7F4EE", acc: "#C2311A", light: true, alt: "#111111" },
  { id: "sunlit", name: "Sunlit", note: "warm cream and terracotta, rounded and friendly", bg: "#FFF6E9", acc: "#C8461F", light: true, alt: "#1A1512" },
  { id: "ner", name: "Ner", note: "Jerusalem stone, olive and candle gold, with arches", bg: "#E8DDC8", acc: "#3D4A2C", light: true, alt: "#1C1A15" },
  { id: "azulejo", name: "Azulejo", note: "cobalt and ochre tiles on white, flat", bg: "#F7F5EF", acc: "#1F4FA0", light: true, alt: "#0E1A30" },
  { id: "cutpaper", name: "Cut Paper", note: "layered paper arches: sand, terracotta and slate", bg: "#EFE4CF", acc: "#A84A34", light: true, alt: "#1C1A17" },
  { id: "riso", name: "Riso", note: "two spot colours, pink and teal, printed flat", bg: "#F6F2EA", acc: "#D02F67", light: true, alt: "#141414" },
  { id: "boneink", name: "Bone & Ink", note: "the logo's two colours only, thin rules", bg: "#EFE7D8", acc: "#12110F", light: true, alt: "#12110F" },
  { id: "mizrah", name: "Mizraḥ Arches", note: "olive and saffron arch windows", bg: "#F4EEDC", acc: "#4F5B2E", light: true, alt: "#171A12" },
  { id: "thread", name: "Thread", note: "tzitzit strings and tallit stripes in blue", bg: "#F3F6F9", acc: "#2B5D8C", light: true, alt: "#0B1826" }
].concat(STUDY ? [{ id: "study", name: "Study", note: "the second site's own: midnight and tekhelet, each book in its own colour, the text on a paper sheet", bg: "#0B1018", acc: "#58A8E6", light: false, alt: "#FBFAF6" }] : []);
/* the word for the device the app runs on: the Apple and Windows apps say what they are (PEARLS_SHELL, set by apple/ and windows/);
   Android and the web ask the browser (webDevice): Android phone, Mac, Windows PC… */
const SHELL_WORD = { ipad: "iPad", mac: "Mac", ios: "iPhone", windows: "Windows PC" }[window.PEARLS_SHELL] || webDevice();
/* On the web (and Android, whose shell sets no word) the browser says what it runs on. An iPad's Safari calls itself a Mac,
   so a "Mac" with a touch screen is an iPad. A computer must not be called a phone: the voice advice depends on it. */
function webDevice() {   // named, so the reader can see it was recognised; "device" only when the browser gives no clue
  const ua = navigator.userAgent || "", touch = (navigator.maxTouchPoints || 0) > 1;
  if (/Android/i.test(ua)) return /Mobile/.test(ua) ? "Android phone" : "Android tablet";
  if (/iPhone|iPod/.test(ua)) return "iPhone";
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && touch)) return "iPad";
  if (/Macintosh|Mac OS X/.test(ua)) return "Mac";
  if (/Windows/.test(ua)) return "Windows PC";
  if (/CrOS/.test(ua)) return "Chromebook";
  if (/X11|Linux/.test(ua)) {   // Chrome on Android with "Desktop site" says Linux x86_64: touch plus an Android hint means it is an Android device
    const uad = navigator.userAgentData, hint = uad && /Android/i.test(uad.platform || "");
    if (hint) return uad.mobile ? "Android phone" : "Android tablet";
    if (touch && /Android/i.test(navigator.platform || "")) return "Android tablet";
    return "Linux computer";
  }
  return "device";
}
const MODES = [["design", "As designed"], ["light", "Light"], ["dark", "Dark"], ["auto", "Match " + SHELL_WORD]];
/* 2.3: the three Pearl Minimal entries became one skin with modes */
if (state.prefs.skin === "pearl-dark") { state.prefs.skin = "pearl"; state.prefs.mode = state.prefs.mode || "dark"; save.prefs(); }
if (STUDY && !state.prefs.studyLook) { state.prefs.studyLook = 1; state.prefs.skin = "study"; save.prefs(); }
if (state.prefs.skin === "pearl-auto") { state.prefs.skin = "pearl"; state.prefs.mode = state.prefs.mode || "auto"; save.prefs(); }
const darkMQ = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
function wantLight(sk) {   // the effective mode: the skin's own unless Appearance says otherwise
  const m = state.prefs.mode || "design";
  if (m === "light") return true;
  if (m === "dark") return false;
  if (m === "auto") return !(darkMQ && darkMQ.matches);
  return !!sk.light;
}
function applySkin() {
  const id = state.prefs.hc ? "classic" : (state.prefs.skin || DEF_SKIN), sk = SKINS.find(x => x.id === id) || SKINS.find(x => x.id === DEF_SKIN) || SKINS[0];
  const light = state.prefs.hc ? false : wantLight(sk), alt = light !== !!sk.light;
  if (sk.id === "classic") delete document.body.dataset.skin; else document.body.dataset.skin = sk.id;
  if (alt) document.body.dataset.alt = light ? "light" : "dark"; else delete document.body.dataset.alt;
  document.body.classList.toggle("light", light);
  const tb = document.getElementById("themeBtn");   // the header switch shows the setting now in force; a tap moves light, dark, match this device
  if (tb) { const cur = state.prefs.mode === "auto" ? "auto" : (light ? "light" : "dark"); tb.dataset.cur = cur;
    tb.setAttribute("aria-label", { light: "Appearance: light. Tap for dark", dark: "Appearance: dark. Tap to match this " + SHELL_WORD, auto: "Appearance: matches this " + SHELL_WORD + ". Tap for light" }[cur]); }
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = getComputedStyle(document.body).getPropertyValue("--ink").trim() || (alt ? sk.alt : sk.bg);
  const bar = (m && /^#[0-9a-f]{6}$/i.test(m.content)) ? m.content : (alt ? sk.alt : sk.bg);   // Android: status and navigation bars follow the skin
  if (window.PearlsNative && window.PearlsNative.setBars) try { window.PearlsNative.setBars(bar, light); } catch {}
}
if (darkMQ && darkMQ.addEventListener) darkMQ.addEventListener("change", () => { if (state.prefs.mode === "auto") applySkin(); });
const HEB_FONTS = [
  { id: "david", name: "David Libre", note: "the default; a classic book face with clear vowels", css: '"David Libre","Frank Ruhl Libre","Noto Serif Hebrew",serif' },
  { id: "frank", name: "Frank Ruhl Libre", note: "a classic Israeli book face", css: '"Frank Ruhl Libre","Noto Serif Hebrew","David",serif' },
  { id: "shofar", name: "Shofar", note: "in the style of Koren, as in the Koren siddur and Tanakh", css: '"Shofar","Frank Ruhl Libre",serif' },
  { id: "keter", name: "Keter YG", note: "after the Aleppo Codex, a manuscript feel", css: '"Keter YG","Frank Ruhl Libre",serif' }
];
function applyHebFont() {
  const f = HEB_FONTS.find(x => x.id === state.prefs.hefont) || HEB_FONTS[0];
  document.body.style.setProperty("--f-heb", f.css);
  document.body.dataset.hefont = f.id;
}
/* the interface follows the reading language (www/ui-lang.js); Both and Side by side follow the language beside the Hebrew */
const uiLang = () => { const r = state.prefs.read || "en", l = r === "both" || r === "side" ? pairLang() : r; return window.PEARLS_UI && PEARLS_UI.LANGS.includes(l) ? l : "en"; };
/* Titles follow the interface language too, so a page never mixes them. Hebrew: Har Bracha's own Hebrew titles
   (www/titles-he.js, via ph.yhb.org.il and Sefaria's Peninei Halakha index). Español and Français: Har Bracha's own
   translations where they publish one, else ours (labelled AI on the chapter page), from the language index
   (www/xl/index.js). Português: ours for the Hebrew-only books; Har Bracha has no Portuguese, so a chapter only in
   English keeps its English title until it has one. Book names: VOL_XL below. Any other interface: English. */
const VOL_XL = {   // book -> {lang: [title, short]}; Hebrew from titles-he.js
  "01": { es: ["Leyes de Shabat", "Shabat"], pt: ["Leis do Shabat", "Shabat"], fr: ["Lois du Chabbat", "Chabbat"] },
  "02": { es: ["Leyes de la oración", "Oración"], pt: ["Leis da oração", "Oração"], fr: ["Lois de la prière", "Prière"] },
  "03": { es: ["Leyes de la oración de la mujer", "Oración de la mujer"], pt: ["Leis da oração da mulher", "Oração da mulher"], fr: ["Lois de la prière des femmes", "Prière des femmes"] },
  "04": { es: ["Leyes de Pesaj", "Pesaj"], pt: ["Leis de Pessach", "Pessach"], fr: ["Lois de Pessa‘h", "Pessa‘h"] },
  "05": { es: ["Zemanim", "Zemanim"], pt: ["Zemanim", "Zemanim"], fr: ["Zemanim", "Zemanim"] },
  "06": { es: ["La nación y la tierra", "Nación y tierra"], pt: ["A nação e a terra", "Nação e terra"], fr: ["La nation et la terre", "Nation et terre"] },
  "07": { es: ["Likutim I", "Likutim I"], pt: ["Likutim I", "Likutim I"], fr: ["Likoutim I", "Likoutim I"] },
  "08": { es: ["Likutim II", "Likutim II"], pt: ["Likutim II", "Likutim II"], fr: ["Likoutim II", "Likoutim II"] },
  "10": { es: ["Berajot", "Berajot"], pt: ["Berachot", "Berachot"], fr: ["Berakhot", "Berakhot"] },
  "11": { es: ["Familia", "Familia"], pt: ["Família", "Família"], fr: ["Famille", "Famille"] },
  "12": { es: ["Leyes de las festividades", "Festividades"], pt: ["Leis das festas", "Festas"], fr: ["Lois des fêtes", "Fêtes"] },
  "13": { es: ["Leyes de Sucot", "Sucot"], pt: ["Leis de Sucot", "Sucot"], fr: ["Lois de Souccot", "Souccot"] },
  "14": { es: ["Simjat HaBait UVirjató", "Simjat HaBait"], pt: ["Simchat HaBait UVircható", "Simchat HaBait"], fr: ["Sim‘hat Habayit Ouvirkhato", "Sim‘hat Habayit"] },
  "15": { es: ["Leyes de Yamim Noraim", "Yamim Noraim"], pt: ["Leis de Yamim Noraim", "Yamim Noraim"], fr: ["Lois des Jours redoutables", "Jours redoutables"] },
  "16": { es: ["Sheviit y Yovel", "Sheviit"], pt: ["Sheviit e Yovel", "Sheviit"], fr: ["Chévi‘it et Yovel", "Chévi‘it"] },
  "17": { es: ["Kashrut", "Kashrut"], pt: ["Kashrut", "Kashrut"], fr: ["Cacheroute", "Cacheroute"] },
  "18": { es: ["Taharat HaMishpajá", "Taharat HaMishpajá"], pt: ["Taharat HaMishpachá", "Taharat HaMishpachá"], fr: ["Taharat hamichpa‘ha", "Taharat hamichpa‘ha"] },
  "19": { es: ["Guiur", "Guiur"], pt: ["Guiur", "Guiur"], fr: ["Guiyour", "Guiyour"] },
  "20": { es: ["La emuná y sus preceptos", "Emuná"], pt: ["A emuná e suas mitsvot", "Emuná"], fr: ["La émouna et ses mitsvot", "Émouna"] },
  "21": { es: ["Jafetzei Kodesh", "Jafetzei Kodesh"], pt: ["Chafetzei Kodesh", "Chafetzei Kodesh"], fr: ["‘Hafetsé Kodech", "‘Hafetsé Kodech"] },
  "22": { es: ["Torá, Am VaAretz", "Torá, Am VaAretz"], pt: ["Torá, Am VaArets", "Torá, Am VaArets"], fr: ["Torah, peuple et terre", "Torah, peuple et terre"] }
};
function uiTitles(l) {
  const H = l === "he" && window.PH_TITLES_HE, X = (window.PH_XL || {}).ch || {};
  for (const v of VOLS) { if (!v._en) v._en = { title: v.title, short: v.short };
    const h = H ? H.vols[v.book] : ((VOL_XL[v.book] || {})[l]);
    v.title = (H ? h : h && h[0]) || v._en.title; v.short = (H ? h : h && h[1]) || v._en.short; }
  for (const t of TRACKS) { if (!t._en) t._en = { title: t.title, sectionTitles: t.sectionTitles };
    let h = H ? H.ch[t.id] : l !== "en" && X[t.id] && X[t.id][l];
    t._aiTitles = !h && l === "pt" && !!(window.PH_TITLES_PT || {})[t.id];   // Har Bracha has no Portuguese: our titles, marked AI
    if (t._aiTitles) h = PH_TITLES_PT[t.id];
    t.title = (h && h.t) || t._en.title;
    t.sectionTitles = h && h.s && h.s.length === t._en.sectionTitles.length ? h.s : t._en.sectionTitles; }
}
const uiLoc = () => ({ es: "es", pt: "pt-BR", fr: "fr", he: "he" })[uiLang()] || "en-GB";   // dates in the interface language
const uiTime = () => uiLang() === "en" ? [] : uiLoc();   // times too ("10:30 AM" is English); an English reader keeps the device's own form
let uiWas = "";
const uiT = s => (window.PEARLS_UI && PEARLS_UI.t(s)) || s;   // a string that never reaches the page (the tab's title, the lock screen)
const PAGE_TITLE = document.title;
const applyUiLang = () => { if (!window.PEARLS_UI) return;
  // the words and titles of a language not loaded yet (a language set without setLang: an import): load them first
  const L = window.PEARLS_LAZY, need = L ? L.forLang(state.prefs.read, state.prefs.pair) : [];
  if (need.length && !L.ready(need)) { L.need(need).then(() => need.includes("xl") ? xlIndex() : null).then(applyUiLang, () => {}); return; }
  const l = uiLang(); PEARLS_UI.set(l);
  if (l !== uiWas) { const first = !uiWas; uiWas = l; uiTitles(l); document.title = uiT(PAGE_TITLE); const v = document.getElementById("view"); if (!first && v && v.innerHTML) try { render(); } catch (_) {} } };
function applyPrefs() {
  applySkin(); applyHebFont(); applyUiLang();
  document.documentElement.style.setProperty("--read-scale", state.prefs.size);
  document.body.classList.toggle("hc", !!state.prefs.hc);
  document.body.classList.toggle("tint", !!state.prefs.tint);
  document.body.classList.toggle("wide", !!state.prefs.wide);
  document.body.classList.toggle("rclear", state.prefs.rfont === "clear");
  document.body.classList.toggle("lfocus", !!(state.prefs.focus || studying()));
  document.body.classList.toggle("lh1", state.prefs.lh === 1);
  document.body.classList.toggle("lh2", state.prefs.lh === 2);
  if (state.prefs.focus) ruler.place();
  wakeSync();
}
/* Line focus: a reading ruler. Everything above and below a two-line band is dimmed with a flat veil (no blur), so the
   eye keeps its line. The band follows the mouse; on a phone it stays a third of the way down and the text scrolls
   through it, and a tap on the text moves it there. Only on a chapter page. */
const ruler = (() => {
  let y = null, el = null;
  const make = () => { if (el) return el; el = document.createElement("div"); el.id = "ruler"; el.setAttribute("aria-hidden", "true"); el.innerHTML = `<i class="rt"></i><i class="rb"></i>`; document.body.appendChild(el); return el; };
  function place(at) {
    if (!(state.prefs.focus || studying())) return; make();
    if (at != null) y = at;
    const r = document.querySelector("#reader"), cy = y == null ? innerHeight * .36 : y;
    let top = cy - 24, bot = cy + 24;
    const caret = r && document.caretRangeFromPoint && document.caretRangeFromPoint(r.getBoundingClientRect().left + 24, cy);
    const blk = caret && caret.startContainer.parentElement && caret.startContainer.parentElement.closest("#reader p, #reader li, #reader h3");
    if (blk) {   // snap to whole lines: the line under the ruler and the one after it
      const lh = parseFloat(getComputedStyle(blk).lineHeight) || 30, rc = caret.getBoundingClientRect(), mid = rc.height ? rc.top + rc.height / 2 : cy;
      top = mid - lh / 2; bot = mid + lh * 1.5;
    }
    el.style.setProperty("--ry-top", Math.max(0, top) + "px"); el.style.setProperty("--ry-bot", Math.min(innerHeight, bot) + "px");
  }
  addEventListener("pointermove", e => { if ((state.prefs.focus || studying()) && e.pointerType === "mouse" && document.body.classList.contains("onch")) place(e.clientY); }, { passive: true });
  addEventListener("click", e => { if ((state.prefs.focus || studying()) && e.pointerType !== "mouse" && e.target.closest("#reader p, #reader li") && !e.target.closest("a,button")) place(e.clientY); });
  addEventListener("resize", () => place());
  let raf = 0; addEventListener("scroll", () => { if ((state.prefs.focus || studying()) && !raf) raf = requestAnimationFrame(() => { raf = 0; place(); }); }, { passive: true });
  return { place };
})();
/* the six letter pairs beginners confuse most; each member gets its own tint when the option is on */
const PAIRS = [["ב", "כ"], ["ד", "ר"], ["ה", "ח"], ["ו", "ז"], ["ג", "נ"], ["ס", "ם"]];
const TINT = {}; PAIRS.forEach(([x, y], i) => { TINT[x] = `t${i}a`; TINT[y] = `t${i}b`; });
function tintHebrew(root) {
  if (!state.prefs.tint) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); const nodes = [];
  while (w.nextNode()) if (/[א-ת]/.test(w.currentNode.nodeValue)) nodes.push(w.currentNode);
  for (const n of nodes) {
    const span = document.createElement("span");
    span.innerHTML = esc(n.nodeValue).replace(/[בכדרהחוזגנסם]/g, ch => `<i class="${TINT[ch]}">${ch}</i>`);
    n.replaceWith(span);
  }
}

/* ---------- Hebrew calendar & seasons ---------- */
function hebToday(d = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat("en-u-ca-hebrew", { day: "numeric", month: "long", year: "numeric" }).formatToParts(d);
    const g = k => (parts.find(p => p.type === k) || {}).value;
    return { day: +g("day"), month: g("month"), year: g("year") || g("relatedYear") };
  } catch { return null; }
}
const SEASONS = {
  Tishri:   d => d < 11 ? { label: "Days of Awe", tags: ["yom-kippur", "teshuva", "high-holidays"] } : { label: "Sukkot", tags: ["sukkah", "four-species", "simchat-torah", "sukkot"] },
  Heshvan:  () => ({ label: "Rainy season", tags: ["rain", "prayer"] }),
  Kislev:   d => d > 15 ? { label: "Ĥanuka is coming", tags: ["hanukkah"] } : { label: "Rainy season", tags: ["rain", "prayer"] },
  Tevet:    d => d < 3 ? { label: "Ĥanuka", tags: ["hanukkah"] } : { label: "Tenth of Tevet", tags: ["fasts"] },
  Shevat:   () => ({ label: "Toward Adar", tags: ["calendar", "shabbat"] }),
  Adar:     d => d < 15 ? { label: "Purim season", tags: ["purim"] } : { label: "Pesaḥ prep begins", tags: ["chametz", "kashering", "pesach"] },
  "Adar I": () => ({ label: "Toward Purim", tags: ["purim"] }),
  "Adar II":d => d < 15 ? { label: "Purim season", tags: ["purim"] } : { label: "Pesaḥ prep begins", tags: ["chametz", "kashering", "pesach"] },
  Nisan:    d => d < 22 ? { label: "Pesaḥ", tags: ["seder", "chametz", "pesach", "yom-tov"] } : { label: "Counting the Omer", tags: ["omer"] },
  Iyar:     () => ({ label: "Counting the Omer", tags: ["omer", "israel"] }),
  Sivan:    () => ({ label: "Shavuot", tags: ["yom-tov", "festival"] }),
  Tamuz:    d => d > 16 ? { label: "The Three Weeks", tags: ["fasts"] } : { label: "Summer Shabbatot", tags: ["shabbat", "melakhot"] },
  Av:       d => d <= 9 ? { label: "The Nine Days", tags: ["fasts"] } : { label: "Comfort & marriage", tags: ["marriage", "home"] },
  Elul:     () => ({ label: "Elul", tags: ["teshuva", "rosh-hashana", "high-holidays"] })
};
/* ?preview=hanuka&night=N (1-8) acts as that night of Ḥanuka; ?preview=pre-hanuka acts as ten days before it. For looking at the
   lighting animation out of season. It changes nothing stored, and without the parameter nothing here runs. */
const PREVIEW = (() => { try {
  const q = new URLSearchParams(location.search), mode = q.get("preview"); if ((mode !== "hanuka" && mode !== "pre-hanuka") || !window.PH_CAL) return null;
  const n = Math.min(8, Math.max(1, Math.round(+q.get("night")) || 1)), h = window.PH_CAL.upcoming().find(o => o.id === "hanuka"); if (!h) return null;
  const d = new Date(h.date); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - (mode === "pre-hanuka" ? 10 : 2 - n)); return d;   // tonight's lights = night n
} catch { return null; } })();
const HEB = hebToday(PREVIEW || undefined);
const SEASON = (HEB && SEASONS[HEB.month] ? SEASONS[HEB.month](HEB.day) : { label: "This week", tags: ["shabbat"] });
/* the calendar (calendar.js): festivals and fasts with their chapters; an event is "in its study window" from `lead`
   days before (30 for the festivals) until it ends. It drives the "On the calendar" shelf, #calendar and recommend(). */
const CAL = (window.PH_CAL ? (() => { try { return window.PH_CAL.upcoming(PREVIEW || new Date()); } catch { return []; } })() : [])
  .map(o => ({ ...o, ids: [...new Set(o.ids)].filter(id => BYID[id]) })).filter(o => o.ids.length);
const CAL_NOW = CAL.filter(o => o.inWindow);
const calWhen = o => window.PH_CAL.when(o);
const CAL_TRACK = {};   // chapter id -> the soonest event in its study window that lists it
for (const o of CAL_NOW) for (const id of o.ids) if (!CAL_TRACK[id]) CAL_TRACK[id] = o;
const calPl = o => ({ id: "cal-" + o.id, kind: "auto", cal: o, name: o.name, tracks: o.ids,
  blurb: `${o.hd} ${o.hm} · ${o.date.toLocaleDateString(uiLoc(), { weekday: "short", day: "numeric", month: "short" })} · ${calWhen(o)}.${o.note ? " " + o.note : ""}${o.extra.length ? " " + o.extra.join(". ") + "." : ""}` });

/* ---------- recommendation engine ----------
   score = taste similarity (tag profile, recency-decayed) + continuation + season + length fit + novelty
   Every score carries a human reason so the UI can say why. */
const DAY = 864e5;
function profile() {
  const w = {};
  const add = (t, x) => { for (const g of t.tags) w[g] = (w[g] || 0) + x / Math.sqrt(t.tags.length); };
  for (const g of state.interests || []) w[g] = (w[g] || 0) + 2.5;
  const now = Date.now();
  for (const [id, p] of Object.entries(state.plays)) {
    const t = BYID[id]; if (!t) continue;
    const decay = Math.pow(.5, (now - (p.last || now)) / (14 * DAY));
    add(t, decay * ((p.done ? 2 : 0) + Math.min(1.5, (p.sec || 0) / 300)));
  }
  for (const id of state.likes) if (BYID[id]) add(BYID[id], 3);
  for (const [id, n] of Object.entries(state.skips)) if (BYID[id]) add(BYID[id], -0.6 * n);
  return w;
}
function cosine(w, tags) {
  let dot = 0, nw = 0; for (const v of Object.values(w)) nw += v * v;
  if (!nw) return 0; for (const g of tags) dot += (w[g] || 0);
  return dot / (Math.sqrt(nw) * Math.sqrt(tags.length));
}
function typicalSession() {
  const s = Object.values(state.plays).map(p => p.sec || 0).filter(x => x > 120).sort((a, b) => a - b);
  return s.length >= 3 ? s[Math.floor(s.length / 2)] : null;
}
function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; }
function recommend(limit = 12, opts = {}) {
  const w = profile(), sess = typicalSession(), today = new Date().toDateString();
  // continuation: the chapter after the furthest finished one in each volume you've been listening to
  const nextUp = {};
  for (const [id, p] of Object.entries(state.plays)) {
    const t = BYID[id]; if (!t) continue;
    const nxt = BYID[`${t.vol.book}-${String(t.n + 1).padStart(2, "0")}`];
    if (nxt && (p.done || (p.sec || 0) > 240) && !(state.plays[nxt.id] || {}).done) {
      if (!nextUp[nxt.id] || nextUp[nxt.id].last < p.last) nextUp[nxt.id] = { from: t, last: p.last || 0 };
    }
  }
  const scored = TRACKS.filter(t => offered(t) && (!opts.exclude || !opts.exclude.has(t.id))).map(t => {
    const p = state.plays[t.id] || {}; const reasons = [];
    let s = cosine(w, t.tags) * 1.4;
    if (s > .35) { const top = t.tags.filter(g => w[g] > 0).sort((a, b) => w[b] - w[a])[0]; if (top) reasons.push(["taste", `More ${topicFor(top, t)}`]); }
    if (nextUp[t.id]) { s += .9; reasons.unshift(["next", `Next after “${nextUp[t.id].from.title}”`]); }
    const ce = CAL_TRACK[t.id];
    if (ce) { s += .75 + (ce.start <= 7 ? .25 : 0); reasons.unshift(["season", `${ce.name} ${calWhen(ce)}`]); }
    else if (!CAL_NOW.length && t.tags.some(g => SEASON.tags.includes(g))) { s += .55; reasons.push(["season", `In season · ${hetLabel(SEASON.label, t)}`]); }
    const d = dur(t);
    if (sess && d) { const fit = Math.exp(-Math.pow(Math.log(d / sess), 2) / .5); s += .3 * fit; if (fit > .8) reasons.push(["fit", `Fits your ~${mins(sess)} sessions`]); }
    if (state.likes.has(t.id)) s -= .3;
    if (p.done) s -= .9; else if (p.part || p.pos > 30) { s += .35; reasons.unshift(["resume", `Resume at section ${(p.part || 0) + 1}`]); }
    if (!p.n) s += .12;
    if (t.n === 1 && !Object.keys(state.plays).some(id => id.startsWith(t.vol.book))) s += .08;
    s += hash(t.id + today) * .18;   // gentle daily rotation
    return { t, s, why: (reasons[0] || ["", ""])[1] };
  }).sort((a, b) => b.s - a.s);
  // diversity: at most 3 from the same volume in the top list
  const out = [], perVol = {};
  for (const r of scored) { const k = r.t.vol.book; if ((perVol[k] || 0) >= (opts.perVol || 3)) continue; perVol[k] = (perVol[k] || 0) + 1; out.push(r); if (out.length >= limit) break; }
  return out;
}
function similar(t, limit = 6) {
  return TRACKS.filter(x => x.id !== t.id && (offered(x) || x.vol === t.vol)).map(x => {
    let s = 0; const shared = x.tags.filter(g => t.tags.includes(g) && !x.vol.tags.includes(g));
    s += shared.length * .5 + (x.vol === t.vol ? .3 : 0) + (x.vol === t.vol && Math.abs(x.n - t.n) === 1 ? .6 : 0);
    if ((state.plays[x.id] || {}).done) s -= .4;
    return { t: x, s, why: shared[0] ? `Also about ${topicFor(shared[0], x)}` : (x.vol === t.vol ? "Same book" : "") };
  }).sort((a, b) => b.s - a.s).slice(0, limit);
}

/* ---------- playlists ---------- */
function presetTracks(p) {
  const k = p.pick;
  let list = TRACKS;
  if (k.book) list = list.filter(t => t.vol.book === k.book);
  if (k.chapters) list = list.filter(t => k.chapters.includes(t.n));
  if (k.tag) list = list.filter(t => t.tags.includes(k.tag));
  if (k.maxSec) list = list.filter(t => dur(t) && dur(t) <= k.maxSec);
  return list.map(t => t.id);
}
const PRESETS = window.PH_PRESETS.map(p => ({ ...p, kind: "preset", tracks: presetTracks(p) })).filter(p => p.tracks.length);
/* 2.8 default playlists: every book, and every topic that runs through several chapters, built from the catalogue
   so they never go stale. A topic counts a chapter only when the chapter itself carries the tag (not just its book),
   so "Kiddush" is the kiddush chapters across the books, not the whole of Laws of Shabbat. */
const bookPls = () => VOLS.map(v => ({ id: `book-${v.book}`, kind: "preset", group: "book", vol: v.book, name: R(v.title),
  blurb: `Every chapter of ${R(v.title)}, in order${v.he ? ". Chapters without an English recording play in the AI voice or in Hebrew" : ""}.`,
  tracks: volTracks(v).map(t => t.id) })).filter(p => p.tracks.length);
const topicPls = () => Object.keys(TOPIC_LABEL).map(g => {
  const ts = TRACKS.filter(t => t.tags.includes(g) && !t.vol.tags.includes(g) && offered(t)), books = new Set(ts.map(t => t.vol.book)).size;
  const hs = new Set(ts.map(hetOf)), name = hs.size === 1 ? topicFor(g, ts[0]) : TOPIC_LABEL[g];   // one spelling among its chapters: theirs
  return { id: `topic-${g}`, kind: "preset", group: "topic", tag: g, name,
    blurb: books > 1 ? `The chapters on ${name.toLowerCase()} from ${books} books, in the order of the books.` : `The chapters on ${name.toLowerCase()}, in order.`,
    tracks: ts.map(t => t.id) };
}).filter(p => p.tracks.length >= 3).sort((a, b) => b.tracks.length - a.tracks.length);
function madeForYou() {
  const daily = recommend(8).map(r => r.t.id);
  const seasonIds = TRACKS.filter(t => offered(t) && t.tags.some(g => SEASON.tags.includes(g))).slice(0, 12).map(t => t.id);
  const sess = typicalSession() || 1200;
  const quick = recommend(40, { perVol: 4 }).filter(r => dur(r.t) && dur(r.t) <= Math.min(sess, 1200)).slice(0, 8).map(r => r.t.id);
  const out = [{ id: "daily-mix", kind: "auto", name: "Your Daily Mix", blurb: "Rebuilt every day from what you finish, like and skip.", tracks: daily }];
  if (CAL_NOW.length) out.push(calPl(CAL_NOW[0]));
  else if (seasonIds.length) out.push({ id: "season-mix", kind: "auto", name: SEASON.label, blurb: `What the calendar is pointing at${HEB ? ` · ${HEB.day} ${HEB.month}` : ""}.`, tracks: seasonIds });
  if (quick.length >= 3) out.push({ id: "quick-mix", kind: "auto", name: "Fits one sitting", blurb: "Chapters about as long as you usually listen.", tracks: quick });
  const liked = [...state.likes].filter(id => BYID[id]);
  if (liked.length) out.push({ id: "liked", kind: "auto", name: "Liked Pearls", blurb: "Chapters you tapped ♥ on.", tracks: liked });
  return out;
}
function rankedPresets(list = PRESETS) {
  const w = profile();
  return list.map(p => ({ p, s: p.tracks.reduce((a, id) => a + cosine(w, BYID[id].tags) + (BYID[id].tags.some(g => SEASON.tags.includes(g)) ? .4 : 0), 0) / p.tracks.length
    - p.tracks.filter(id => (state.plays[id] || {}).done).length / p.tracks.length * .6 }))
    .sort((a, b) => b.s - a.s).map(x => x.p);
}
function findPlaylist(id) { if (id === "review" || id === "later" || id === "liked") return listPl(id); return state.mine.find(p => p.id === id) || PRESETS.find(p => p.id === id) || bookPls().find(p => p.id === id) || topicPls().find(p => p.id === id) || (id.startsWith("cal-") && CAL.map(calPl).find(p => p.id === id)) || madeForYou().find(p => p.id === id); }
/* "On the calendar": what's in its study window, then what's next */
function calCard(o) {
  const done = o.ids.filter(isDone).length, now = o.inWindow;
  return `<button class="calcard ${now ? "now" : ""}" data-act="playlist" data-id="cal-${o.id}">
    <span class="cd"><b>${o.hd}</b><i>${esc(o.hm)}</i></span>
    <span class="ct"><em>${esc(calWhen(o))}${now && o.start > 0 ? " · a good time to learn it" : ""}</em><b>${esc(R(o.name))}</b>
      <span>${o.ids.length} chapter${o.ids.length > 1 ? "s" : ""}${mins(plDur(o.ids)) ? ` · ${mins(plDur(o.ids))}` : ""}${done ? ` · ${done} read` : ""}</span></span></button>`;
}
function calShelf() {
  if (!CAL.length) return "";
  const list = CAL_NOW.concat(CAL.filter(o => !o.inWindow).slice(0, Math.max(2, 5 - CAL_NOW.length)));
  return `<section><div class="sec-h"><h2>On the calendar</h2><button class="more" data-go="calendar">The year</button></div>
    <div class="shelf">${list.map(calCard).join("")}</div></section>`;
}
function vCalendar() {
  setTop("Calendar"); setTab("");
  const byMonth = [];
  for (const o of CAL) { const k = `${o.hm} ${o.hy}`; let g = byMonth.find(x => x.k === k); if (!g) byMonth.push(g = { k, list: [] }); g.list.push(o); }
  view.innerHTML = `<div class="view">
    <div><div class="eyebrow">${HEB ? `${HEB.day} ${esc(HEB.month)} ${esc(HEB.year)}` : "The calendar"}</div>
      <h1 class="hello">Learn the laws <em>before</em> the day.</h1>
      <p class="sub">"We ask and expound the laws of Pesaḥ thirty days before Pesaḥ" (Pesachim 6a; Shulchan Arukh, Orach Chayim 429:1). Pearls starts recommending each festival's chapters 30 days ahead, a week ahead for fast days, and a few days ahead for Rosh Chodesh and the smaller days. Dates follow the calendar in Israel; outside Israel, Pesaḥ, Shavu'ot and Sukkot have a second festival day (Laws of the Festivals, chapter 9). A Hebrew date begins at nightfall the evening before.</p></div>
    ${byMonth.map(g => `<section><div class="sec-h"><h2>${esc(g.k)}</h2></div><div class="list">${g.list.map(o => {
      const done = o.ids.filter(isDone).length;
      return `<button class="calrow ${o.inWindow ? "now" : ""}" data-act="playlist" data-id="cal-${o.id}">
        <span class="cd"><b>${o.hd}</b><i>${esc(o.hm)}</i></span>
        <span class="ct"><b>${esc(R(o.name))}</b>${state.prefs.read === "he" ? "" : `<span lang="he" dir="rtl" class="hn">${esc(o.he)}</span>`}
          <span class="m">${esc(o.date.toLocaleDateString(uiLoc(), { weekday: "short", day: "numeric", month: "short", year: "numeric" }))} · <span>${esc(calWhen(o))}${o.inWindow && o.start > 0 ? " · a good time to learn it" : ""}</span></span>
          <span class="m">${o.ids.length} chapter${o.ids.length > 1 ? "s" : ""}${done ? ` · ${done} read` : ""}${o.extra.length ? ` · ${esc(o.extra.join("; "))}` : ""}</span></span></button>`; }).join("")}</div></section>`).join("")}
  </div>`;
}
const plDur = ids => ids.reduce((a, id) => a + (dur(BYID[id]) || 0), 0);

/* ---------- audio engine ----------
   Har Bracha now publishes one recording per section (cdn1.yhb.org.il/mp3/BB-CC-SS.mp3, English readings at
   mp3/en/en-BB-CC-SS.mp3). A chapter is still one track in the app; it plays its sections in order. */
const AUDIO_BASE = "https://cdn1.yhb.org.il/mp3";
let audioLang = store.get("audioLang", "auto");   // "auto" = English reading where one exists, unless you read in Hebrew
/* Editions (Curió, 21 Dec 2026). The Hebrew is the original; each translation, Har Bracha's or ours, is an edition of it with
   its own list of sections, and none of them stands in for another. Har Bracha's translations sometimes divide or order a
   chapter differently from the Hebrew, so "section 5" belongs to one edition. editions.js (made by make_xl_books.py from
   src/editions.json) says which Hebrew sections stand behind each section where they differ; a chapter that isn't in it has
   the same sections in every edition. An edition is "he", "en" or another reading language ("es"…),
   or "rec": six chapters' Hebrew recordings read the earlier Hebrew that the translations were made from, so they follow the
   English edition's sections, not today's Hebrew pages (ED.rec: how many recordings). */
const ED = window.PEARLS_ED || { he: {}, ht: {}, no: {}, map: {}, rec: {} };
const heNos = t => ED.he[t.id] || (t.n === 0 ? [0] : Array.from({ length: Math.max(1, t.sections || 1) }, (_, i) => i + 1));   // the numbers of the Hebrew pages (and recordings)
const edShown = t => xlOf(t) || (readMode(t) === "he" || !xlHasEn(t) ? "he" : "en");   // the edition on screen
const edPlay = (t, lang) => lang === "he" ? (ED.rec[t.id] ? "rec" : "he") : lang === "en" ? "en" : xlListen(t) || (xlHasEn(t) ? "en" : "he");   // the edition a recording or voice reads
const playEd = t => P.edId === t.id && P.ed ? P.ed : edPlay(t, listenLang(t));
const edLen = (t, ed) => ed === "rec" ? ED.rec[t.id] : ed === "he" ? heNos(t).length : isXl(ed) && XL.ch[t.id] && XL.ch[t.id][ed] ? XL.ch[t.id][ed].s.length : Math.max(1, t.sections || 1);
const nSections = t => edLen(t, edShown(t));                                       // sections of the chapter on screen
const nParts = (t, lang) => edLen(t, lang ? edPlay(t, lang) : playEd(t));          // sections of the chapter as it is played
const edMap = (t, ed) => (ED.map[t.id] || {})[ed === "rec" ? "en" : ed];
/* the positions, in the Hebrew's own list, of what a section translates; none when the two editions can't be matched */
const hebSecs = (t, sec, ed = edShown(t)) => { const m = edMap(t, ed); return m === 0 ? [] : m ? [].concat(m[sec - 1] || []) : [sec]; };
/* the same passage in another edition: its section number there, or null when that edition has none */
function secMove(t, sec, from, to) {
  if (!sec || from === to || !ED.map[t.id]) return sec;
  const a = edMap(t, from), b = edMap(t, to);
  if (from !== "he" && to !== "he" && JSON.stringify(a) === JSON.stringify(b)) return sec <= edLen(t, to) ? sec : null;
  const h = hebSecs(t, sec, from)[0]; if (!h || b === 0) return null;
  if (!b) return h <= edLen(t, to) ? h : null;
  const i = b.findIndex(x => [].concat(x).includes(h)); return i < 0 ? null : i + 1;
}
const nowSec = t => secMove(t, P.part + 1, playEd(t), edShown(t));                 // the section on screen that is being read aloud, or null
/* the body on screen of the section being read aloud, only where it is the very text being read (its paragraphs match) */
const nowBody = t => { if (!t || location.hash !== `#ch-${t.id}`) return null; const n = nowSec(t);
  return n && (!ED.map[t.id] || playEd(t) === edShown(t)) ? $(`#sec-${n} .en-body, #sec-${n} .ai-sec`) : null; };
const shownTitles = t => { const ed = edShown(t); return isXl(ed) ? XL.ch[t.id][ed].s.map(x => String(x || "").replace(/<\/?i>/g, "")) : ed === "he" && ED.ht[t.id] || t.sectionTitles; };
const whereSec = t => { const w = state.where; return w && t && w.id === t.id ? secMove(t, w.sec, w.ed || edShown(t), edShown(t)) || 0 : 0; };   // where reading stopped, in the edition on screen
const partUrl = (t, i, lang) => {
  const ss = String(lang === "he" && !ED.rec[t.id] ? heNos(t)[i] ?? i + 1 : i + 1).padStart(2, "0");
  return lang === "en" ? `${AUDIO_BASE}/en/en-${t.id}-${ss}.mp3` : `${AUDIO_BASE}/${t.id}-${ss}.mp3`;
};
const AUD = window.PH_AUDIO || {};
const hasHe = t => !AUD[t.id] || !!AUD[t.id][0], hasEn = t => !!(AUD[t.id] && AUD[t.id][1]);
/* One language for reading and listening (state.prefs.read: en, he, both or side; "both" and "side" listen in English,
   because the English column is the one read along and the AI voice can only read English).
   English plays Har Bracha's English recording where there is one, and the AI voice where there isn't. */
const langPref = () => state.prefs.read || "en";
/* Other reading languages: AI translations from the Hebrew into Spanish, Portuguese and French, built by
   make_xl_books.py into xl/<lang>/BB-CC.js (loaded when a chapter opens) and xl/index.js (PH_XL: which chapters have
   which language, with their translated titles). Listen follows the reading language: a chapter that has it is read by
   an AI voice in that language (xlListen), even where there is an English recording, which stays a labelled choice. */
// xl/index.js loads at startup only for a reader using one of these languages (lazy.js); until then the names of the
// languages come from xl/langs.js, and xlIndex() fills in the rest when it is needed
const XL = window.PH_XL || { langs: window.PH_XL_LANGS || {}, ch: {} };
window.PEARLS_XL_TAKE = () => { if (window.PH_XL && XL !== window.PH_XL) Object.assign(XL, window.PH_XL); };
const xlIndex = () => !window.PEARLS_LAZY ? Promise.resolve() : PEARLS_LAZY.need("xl").then(() => { if (window.PH_XL && XL !== window.PH_XL) Object.assign(XL, window.PH_XL); });
const isXl = v => !!(v && XL.langs[v]);
/* "Both" and "Side by side" put the Hebrew next to one translation: English unless the reader picked Español, Português
   or Français beside it (prefs.pair, set from the small "Hebrew with" row under the language control). */
const isPaired = () => langPref() === "both" || langPref() === "side";
const pairLang = () => isXl(state.prefs.pair) ? state.prefs.pair : "en";   // setLangNow() keeps the language you were reading
const pairName = l => l === "en" ? "English" : (XL.langs[l] || { name: l }).name;
/* the small "Hebrew with" row under a language control: always in the page, hidden unless Both or Side by side is on */
function pairRow(opts) {   // opts: [[lang, name]] the translations to offer beside the Hebrew
  if (opts.length < 2) return "";
  const cur = opts.some(([v]) => v === pairLang()) ? pairLang() : "en";
  return `<div class="segrow stack pairrow" data-pairrow ${isPaired() ? "" : "hidden"}><span class="seglabel">Hebrew with</span><div class="seg" role="radiogroup" aria-label="Which language goes beside the Hebrew">
    ${opts.map(([v, l]) => `<button role="radio" aria-checked="${cur === v}" class="${cur === v ? "on" : ""}" data-act="setpair" data-v="${v}" ${isXl(v) ? `lang="${v}"` : ""}>${l}</button>`).join("")}</div></div>`;
}
const xlLang = () => isXl(langPref()) ? langPref() : isPaired() && pairLang() !== "en" ? pairLang() : null;   // the other language in use, if any
const xlOf = t => { const l = xlLang(); return l && t && XL.ch[t.id] && XL.ch[t.id][l] ? l : null; };   // ...and this chapter has it
const xlOfficial = t => { const l = xlOf(t); return !!(l && XL.ch[t.id][l].o); };   // ...in Har Bracha's own translation, not ours
/* a translated title for the page: made safe, except the <i>…</i> some AI titles carry around a Hebrew word (the AI
   Portuguese writes "<i>cohanim</i>"), which is shown in italics rather than as the tag */
const xlText = s => esc(s || "").replace(/&lt;(\/?)i&gt;/g, "<$1i>");
/* A section's title in the reading language when the chapter has one there, as plain text */
const secTitle = (t, i) => { const x = shownTitles(t)[i] || ""; return isXl(edShown(t)) ? x : R(x); };
const nowTitle = t => { const n = nowSec(t); return n ? secTitle(t, n - 1) : ""; };   // ...of the section being read aloud
/* A chapter's title in the reading language when it has one there, as HTML (the players show it like the lists do) */
const titleHTML = t => { const l = xlOf(t); return l && XL.ch[t.id][l].t ? `<span lang="${l}">${xlText(XL.ch[t.id][l].t)}</span>` : esc(R(t.title)); };
const wantsEnglish = t => hasEn(t) && (!hasHe(t) || langPref() !== "he");
const aiVoiceOn = () => state.prefs.aiVoice !== false && (canSpeak() || (typeof neuralReady === "function" && neuralReady()));
function listenLang(t) {
  if (xlListen(t)) return "tts";   // the reading language comes before Har Bracha's English recording
  const en = langPref() !== "he" || !hasHe(t);
  if (en && hasEn(t)) return "en";
  if (en && enText(t) && aiVoiceOn()) return "tts";
  return hasHe(t) ? "he" : hasEn(t) ? "en" : "tts";
}
/* Nobody hears English unasked: a Hebrew reader where there is no Hebrew recording, or a Spanish, Portuguese or French reader
   who turned the AI voice off or whose language the chapter isn't in, is asked first (askEnglish), and the answer is kept for that language (prefs.listenEn). */
const wantsEnFirst = t => { if (!t || listenLang(t) === "he") return ""; const l = langPref() === "he" ? "he" : xlLang();
  return l && !xlWant(t) && !listenEn(l) && !enOk.has(t.id) ? l : ""; };
const enOk = new Set();   // chapters with no translation in the reader's language that they said yes to in English, in this visit only
/* The same the other way round (22 Dec 2026): Hebrew never plays for a reader of another language who didn't ask for it. It
   used to where a chapter has no English recording and the AI voice is off or won't start. prefs.listenHe keeps a yes; for a
   book that is only in Hebrew so far, the yes holds for that book in this visit (heOk). */
const heOk = new Set();
const hebrewOk = t => langPref() === "he" || isPaired() || !!(state.prefs.listenHe || {})[langPref()] || !!t && heOk.has(t.vol.book);
const wantsHeFirst = t => !!t && listenLang(t) === "he" && !hebrewOk(t) && !xlNeedsVoice(t);
/* A chapter that would play in a language its reader hasn't chosen: nothing starts it before the reader has answered */
const mustAsk = t => !!(t && (xlNeedsVoice(t) || wantsEnFirst(t) || wantsHeFirst(t)));
const askListen = (t, play) => xlNeedsVoice(t) ? askXlVoice(t, play) : wantsEnFirst(t) ? askEnglish(t, play) : askHebrew(t, play);
const playable = t => !!t && (hasHe(t) || hasEn(t) || ((enText(t) || xlOf(t)) && aiVoiceOn()));
const LANG_NAME = { en: "English", he: "Hebrew", tts: "English · AI voice" };
const listenName = t => { const x = xlListen(t) || xlNeedsVoice(t); return x ? `${XL.langs[x].name} · AI voice` : LANG_NAME[listenLang(t)]; };
/* ---------- AI voice: the device reads the English aloud ----------
   Har Bracha recorded English for some chapters only. Every other chapter with English text (the official
   translation or an AI translation) is read by the device's own speech engine (speechSynthesis), section by section,
   in the voice chosen in Settings → Voice. It plays through the same player as a recording: Speaker below has the
   parts of an <audio> element the player uses, and `audio` hands each call to whichever of the two is playing.
   Labelled "AI voice" everywhere, like the AI translations. Nothing leaves the device. */
const canSpeak = () => typeof window.speechSynthesis !== "undefined" && typeof window.SpeechSynthesisUtterance === "function";
const enText = t => !!t && (!heVol(t) || !!t.translated);   // the chapter has English to read
/* Apple's novelty and Eloquence character voices (Albert, Zarvox, Eddy, Grandpa…) sound robotic and are never offered; Rishi and Tessa (en-IN, en-ZA) are left out at Curió's request */
const NOVELTY_VOICE = /^(Rishi|Tessa|Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Good News|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Fred|Junior|Ralph|Kathy|Princess|Deranged|Hysterical|Pipe Organ|Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley)\b/i;
function voices() { return canSpeak() ? speechSynthesis.getVoices().filter(v => /^en(-|_|$)/i.test(v.lang) && !NOVELTY_VOICE.test(v.name) && !/eloquence|speech\.synthesis/i.test(v.voiceURI || "")) : []; }
/* the speech engines don't say which voices are male, so by name: Apple's, Microsoft's and Google's English male voices */
const MALE_VOICE = /\b(male|Daniel|Alex|Arthur|Aaron|Gordon|Oliver|Tom|Evan|Nathan|Jamie|Lee|Malcolm|David|Mark|George|Guy|Ryan|Christopher|Eric|Roger|Steffan|Brian|Andrew|William|Thomas|Liam|Connor|Mitchell|Prabhat|Ravi)\b/i;
function pickVoice() {
  const vs = voices(); if (!vs.length) return null;
  const want = state.prefs.voice;
  const en = v => /en-(US|GB)/i.test(v.lang), good = v => /premium|enhanced|siri/i.test(v.name), male = v => MALE_VOICE.test(v.name);
  /* nothing chosen: a male English voice if this device has one (Pearls' default voices are male), the best first */
  return vs.find(v => v.voiceURI === want) || vs.find(v => good(v) && en(v) && male(v)) || vs.find(v => v.localService && en(v) && male(v))
    || vs.find(v => en(v) && male(v)) || vs.find(v => good(v) && en(v))
    || vs.find(v => v.localService && en(v)) || vs.find(v => v.default) || vs[0];
}
function voiceLabel(v) { return v ? `${v.name.replace(/\s*\(.*\)$/, "")} · ${v.lang.replace("_", "-")}` : "Device voice"; }
if (canSpeak()) { try { speechSynthesis.getVoices(); speechSynthesis.addEventListener("voiceschanged", () => { if (typeof refreshVoiceUI === "function") refreshVoiceUI(); }); } catch {} }
/* the words to say for one section: title, then each paragraph; footnotes, citations in brackets and Hebrew script left out */
function speechParas(html, title, lang) {
  const d = inertDiv(html);
  const hr = d.querySelector("hr"); if (hr) { let n = hr; while (n) { const x = n.nextSibling; n.remove(); n = x; } }
  d.querySelectorAll("sup,script,style,.footnotes,.fn").forEach(e => e.remove());
  /* PEARLS_SAY.hebrew: ḥ and ĥ become kh, and the Hebrew words the books spell with "ch" (berachah) too (pearls-say.js) */
  const say = XL_VOICE_LANGS.includes(lang) ? s => sayXl(lang, s) : s => (window.PEARLS_SAY ? PEARLS_SAY.hebrew(s || "") : s || "").normalize("NFD").replace(/ḥ|ḥ/g, "kh").replace(/Ḥ|Ḥ/g, "Kh")
    .replace(/\([^()]*\d[^()]*\)/g, "").replace(/\[[^\]]*\]/g, "").replace(/[֐-׿]+/g, "")
    .replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").replace(/\s+([,.;:!?])/g, "$1").trim();
  const out = [];
  if (title) out.push({ p: -1, s: say(String(title).replace(/^\d+\.\s*/, "")) });
  const blocks = d.querySelectorAll("p, li, h2, h3, h4");
  (blocks.length ? [...blocks] : [d]).forEach((b, i) => { const s = say(b.textContent); if (s) out.push({ p: i, s }); });
  return out.filter(x => x.s);
}
/* Brazilian Portuguese already has a guttural sound: eSpeak's pt-br rules (like most of Brazil) say rr between vowels
   and r at the start of a word as [x]. So for the Portuguese voices ḥ, kh and the "ch" of Hebrew words (halachá,
   berachá, Shulchan; never chegar or chamado: the list in say-words-pt.js, from tools/make_say_words_pt.py) become
   r or rr, and the voice says them from the throat. Accents stay: Portuguese needs them. */
function ptGuttural(w) {
  const V = /[aeiouáéíóúâêôãõàAEIOUÁÉÍÓÚÂÊÔ]/;
  return w.replace(/([ḤḥĥĤ]|[KkCc]h)/gu, (m, x, i, all) => {
    const up = m[0] === m[0].toUpperCase() && m[0] !== m[0].toLowerCase();
    if (i === 0) return up ? "R" : "r";
    return V.test(all[i - 1]) ? "rr" : "r";
  });
}
function sayPt(s) {
  const W = window.PEARLS_SAY_PT || {};
  return String(s || "").normalize("NFC").replace(/\([^()]*\d[^()]*\)/g, "").replace(/\[[^\]]*\]/g, "").replace(/[֐-׿]+/g, "")
    .replace(/[ʿʾ]/g, "").replace(/[ḳḲ]/g, m => m === "ḳ" ? "k" : "K")
    .replace(/[\p{L}’']+/gu, w => /[ḤḥĥĤ]|kh/i.test(w) || W[w.toLowerCase()] ? ptGuttural(w) : w)
    .replace(/(?<=\p{L})([tT])(?![\p{L}’'])/gu, "$1h")   // Brazilian eSpeak says a final t as "tchi" (Shabbat -> Shabatchi); "th" keeps a pure t (Curió, 16 Dec 2026)
    .replace(/\s+/g, " ").replace(/\s+([,.;:!?])/g, "$1").trim();
}
/* Spanish already has the guttural: its j (Janucá, Pesaj, halajá) is said from the throat, so only ḥ and kh become j */
function sayEs(s) { return sayPlain(s).replace(/[ḤĤ]|K[Hh]/g, "J").replace(/[ḥĥ]|kh/g, "j"); }
/* French has no ḥ, but its r is made at the back of the throat, close to it, and French Jews often say ח that way.
   So ḥ, kh and the 'h of Har Bracha's French spelling (Pessa'h, Choul'han, 'Hanouka) become r. The elided l', d', qu'
   before an h (l'homme, d'habitude) are left alone. */
function sayFr(s) {
  const EL = /^(?:l|d|j|s|n|m|t|c|qu|jusqu|lorsqu|puisqu|quoiqu)$/i;
  return sayPlain(s).replace(/[ḤĤ]|K[Hh]/g, "R").replace(/[ḥĥ]|kh/g, "r")
    .replace(/[\p{L}’']+/gu, w => w.replace(/(^|[\p{L}]+)[’']([Hh])/gu, (m, pre, h) => pre && EL.test(pre) ? m : pre + (h === "H" || !pre ? "R" : "r")));
}
function sayPlain(s) {
  return String(s || "").normalize("NFC").replace(/\([^()]*\d[^()]*\)/g, "").replace(/\[[^\]]*\]/g, "").replace(/[֐-׿]+/g, "")
    .replace(/[ʿʾ]/g, "").replace(/[ḳḲ]/g, m => m === "ḳ" ? "k" : "K").replace(/\s+/g, " ").replace(/\s+([,.;:!?])/g, "$1").trim();
}
const sayXl = (l, s) => l === "pt" ? sayPt(s) : l === "es" ? sayEs(s) : l === "fr" ? sayFr(s) : sayPlain(s);
function speechChunks(paras) {   // short utterances: some engines stop a long one after ~15 seconds
  const out = [];
  for (const { p, s } of paras) {
    const parts = s.match(/[^.!?;:]+[.!?;:]*["”’)]*\s*/g) || [s];
    let buf = "";
    for (const x of parts) { if ((buf + x).length > 220 && buf) { out.push({ p, s: buf.trim() }); buf = ""; } buf += x; }
    if (buf.trim()) out.push({ p, s: buf.trim() });
  }
  return out;
}
/* the device's voices and Light speak only English: Hebrew words with kh written out so they say be-ra-kha, not
   "buh-RACK-uh" (PEARLS_SAY.english). The natural voice says them itself, sound by sound. */
const sayEnglish = s => window.PEARLS_SAY ? PEARLS_SAY.english(s) : s;
const WPS = 2.6;   // words a second at 1×, to estimate a duration (speech engines report none)
const Speaker = (() => {
  const L = {}, emit = ty => (L[ty] || []).slice().forEach(f => { try { f({ type: ty }); } catch (e) { console.error(e); } });
  let fast = 0, src = "", chunks = [], secs = [], total = 0, i = 0, paused = true, rate = 1, ready = false, want = false, utt = null, began = 0, timer = null, job = 0;
  const startOf = k => secs.slice(0, k).reduce((a, b) => a + b, 0);
  function stopSpeech() { utt = null; try { speechSynthesis.cancel(); } catch {} }
  function speak() {
    stopSpeech();
    if (i >= chunks.length) { paused = true; clearInterval(timer); emit("ended"); return; }
    const u = new SpeechSynthesisUtterance(chunks[i].s), v = pickVoice();
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = "en-US";
    u.rate = Math.max(0.5, Math.min(2, rate));
    /* an engine with no voice "finishes" every sentence at once: two of those in a row is a failure, not speech */
    const done = () => { if (Date.now() - began < 150 && secs[i] > 1) { if (++fast >= 2) { paused = true; clearInterval(timer); stopSpeech(); emit("error"); return; } } else fast = 0; i++; speak(); };
    u.onend = () => { if (utt !== u || paused) return; done(); };
    u.onerror = e => { if (utt !== u || paused) return; if (e.error === "interrupted" || e.error === "canceled") return; done(); };
    u.onboundary = e => { if (utt === u && e.charIndex > 0) { said = e.charIndex; paintSpoken(); } };
    utt = u; began = Date.now(); said = 0; paintSpoken();
    speechSynthesis.speak(u);
  }
  let said = 0;   // letters of chunk i already said, from the engine's boundary events (where it sends them)
  const wc = s => (s.match(/[\p{L}\p{N}]+/gu) || []).length;
  function frac() {   // how far through its paragraph the voice is, by words: boundary events where the engine sends them, else time
    const c = chunks[i]; if (!c) return 0;
    let before = 0, all = 0; chunks.forEach((x, k) => { if (x.p !== c.p) return; const w = wc(x.s); all += w; if (k < i) before += w; });
    const w = wc(c.s), into = said ? wc(c.s.slice(0, said)) : paused || !utt ? 0 : w * Math.min(1, (Date.now() - began) / 1000 * rate / (secs[i] || 1));
    return all ? Math.min(1, (before + into) / all) : 0;
  }
  function paintSpoken() { if (typeof paintSpokenPara === "function") paintSpokenPara(chunks[i] ? chunks[i].p : null, frac()); }
  async function load(v) {
    const my = ++job; src = v; ready = false; chunks = []; secs = []; total = 0; i = 0;
    const [, id, part] = v.split(":"), t = BYID[id];
    try {
      const d = await fetchSections(t), k = +part;
      const sec = Array.isArray(d) ? d[k] && { html: d[k].content.rendered, title: d[k].title.rendered } : d.sections[k] && { html: d.sections[k].body_en, title: d.sections[k].title_en };
      if (my !== job) return;
      if (!sec || !sec.html) throw new Error("no text");
      chunks = speechChunks(speechParas(sec.html, sec.title).map(x => ({ ...x, s: sayEnglish(x.s) })));
      if (!chunks.length) throw new Error("no text");
    } catch (e) { if (my === job) emit("error"); return; }
    secs = chunks.map(c => c.s.split(/\s+/).length / WPS); total = secs.reduce((a, b) => a + b, 0);
    ready = true; emit("loadedmetadata");
    if (want) { want = false; play(); }
  }
  function play() {
    if (!canSpeak()) return Promise.reject(new Error("no speech"));
    if (!ready) { want = true; return Promise.resolve(); }
    if (!paused) return Promise.resolve();
    paused = false; fast = 0; speak(); clearInterval(timer); timer = setInterval(() => { emit("timeupdate"); paintSpoken(); }, 400); emit("play");
    return Promise.resolve();
  }
  function pause() { want = false; if (paused) return; paused = true; clearInterval(timer); stopSpeech(); emit("pause"); }
  return {
    addEventListener(ty, f) { (L[ty] || (L[ty] = [])).push(f); },
    removeEventListener(ty, f) { if (L[ty]) L[ty] = L[ty].filter(x => x !== f); },
    get src() { return src; }, set src(v) { pause(); load(String(v)); },
    get paused() { return paused; },
    get duration() { return ready ? total / rate : NaN; },
    get currentTime() { if (!ready) return 0; const into = paused || !utt ? 0 : Math.min(secs[i] || 0, (Date.now() - began) / 1000 * rate); return (startOf(i) + into) / rate; },
    set currentTime(s) { if (!ready) return; let x = Math.max(0, s * rate), k = 0; while (k < chunks.length - 1 && x >= secs[k]) { x -= secs[k]; k++; } i = k; if (!paused) speak(); else { paintSpoken(); emit("timeupdate"); } },
    get playbackRate() { return rate; }, set playbackRate(r) { if (r === rate) return; const at = this.currentTime; rate = r; if (!paused) { this.currentTime = at; } },
    placeAt(p, f) {   // start from the piece holding paragraph p, f of the way through its words
      if (!ready) return false; const of = chunks.map((c, j) => j).filter(j => chunks[j].p === p); if (!of.length) return false;
      const ws = of.map(j => wc(chunks[j].s)), all = ws.reduce((x, y) => x + y, 0); let acc = 0, k = 0;
      for (; k < of.length - 1; k++) { acc += ws[k]; if (f * all < acc) break; }
      i = of[k]; if (!paused) speak(); else { paintSpoken(); emit("timeupdate"); } return true;
    },
    play, pause,
    stop() { want = false; job++; const was = !paused; paused = true; clearInterval(timer); stopSpeech(); src = ""; ready = false; if (typeof paintSpokenPara === "function") paintSpokenPara(null); return was; },
  };
})();
/* ---------- the natural voices, made on this device (Estante's engine: its workers) ----------
   Kokoro ("Natural", ~370 MB once, the most natural, says the guttural ḥ) and Piper ("Light", ~93 MB, any device,
   more robotic). Both run here; nothing is sent anywhere. Downloaded only when you ask, on Wi-Fi unless you say
   otherwise, and removable. voice.js and the workers are Estante's files, shipped unmodified: upgrade them by copying
   Estante's, never by editing them here. Pearls talks to the workers itself (NE below), for two reasons found on an
   iPad: the full Kokoro model can run the iPad's WebGPU out of memory, so NE steps down (full model on the GPU → the
   half-precision model on the GPU → the full model on the processor) and remembers what worked; and each piece is
   played as a WAV through an <audio> element, like the recordings, rather than through Web Audio, which an iPad
   could leave silent. Neural has the parts of an <audio> element the player uses, like Speaker. */
const VX = () => window.Voice || null;
const vlog = (...a) => { if (window.PEARLS_LOG) try { window.PEARLS_LOG("voice:", ...a); } catch {} };   // Xcode's console in the Apple app
/* device | natural | piper. Nothing chosen: the natural voice once it is on the device (Curió: the iPad's Premium
   voices do not beat Kokoro), else the device's own voice */
const engineChoice = () => { if (state.prefs.voiceEngine) return state.prefs.voiceEngine; try { return naturalHas() ? "natural" : "device"; } catch { return "device"; } };
/* Kokoro's speakers, male first; Reuben (bm_george) is the default (Curió: default voices are male). The first four of KOKORO_CORE
   come with the model; the others are a small file each (about 0.5 MB), downloaded only when the reader asks for one. */
/* Curió, 16 Dec 2026: every reader has a Jewish name in its own language, and
   (22 Dec 2026) a name no other voice has, in any language or engine. Only the names changed; the keys (the model's
   own speaker ids) stay, so a reader keeps the voice they chose. */
const KOKORO_VOICES = { bm_george: "Reuben · UK", bm_lewis: "Asher · UK", am_michael: "Ezra · US", am_fenrir: "Gideon · US",
  bf_emma: "Hannah · UK", af_heart: "Miriam · US", af_bella: "Esther · US", af_nicole: "Naomi · US" };
/* Kokoro's speakers in the other reading languages (Curió, 17 Dec 2026: "get kokoro for the other languages too"):
   the same model, a small file each (about 0.5 MB), read through eSpeak NG in that language. Two men and a woman where
   Kokoro has them; French has one speaker, a woman (SIWIS corpus, CC BY 4.0, Kokoro's grade B-). Spanish and Portuguese
   are not graded by Kokoro. Model names: em_alex, em_santa, ef_dora; pm_alex, pm_santa, pf_dora; ff_siwis. */
const KOKORO_XL = {
  em_alex: { name: "Elia", xl: "es", espeak: "es" }, em_santa: { name: "Rafael", xl: "es", espeak: "es" }, ef_dora: { name: "Gracia", xl: "es", espeak: "es" },
  pm_alex: { name: "Eliezer", xl: "pt", espeak: "pt-br" }, pm_santa: { name: "Samuel", xl: "pt", espeak: "pt-br" }, pf_dora: { name: "Branca", xl: "pt", espeak: "pt-br" },
  ff_siwis: { name: "Rivka", xl: "fr", espeak: "fr-fr" },
};
const kName = v => KOKORO_VOICES[v] ? KOKORO_VOICES[v].split(" · ")[0] : KOKORO_XL[v] ? KOKORO_XL[v].name : v;
const KOKORO_CORE = ["bm_george", "bf_emma", "am_michael", "af_heart"], KOKORO_DEFAULT = "bm_george";
/* taken off the list: Daniel (bm_daniel) and Adam (am_adam), which Curió found poor, and (Curió, 5 Nov: only the best voices)
   Fable, Puck, Isabella and Lily, the weakest by Kokoro's own grades. The app deletes their files itself. */
/* Piper's English voices (rhasspy/piper-voices), each its own download, nothing in bulk. Curió (5 Nov): only the best
   voices, and only those whose rights are clear, so the list is the four public-domain audiobook readers; Norman is the
   default (male). Ryan and Hi-Fi (non-commercial) and Northern English Male are off the list: a copy already downloaded
   stays listed, marked, until it is removed. Licences, from each MODEL_CARD:
   Ryan CC BY-NC-SA 4.0 (RyanSpeech), Northern English Male CC BY-SA 4.0 (OpenSLR 83), Hi-Fi Male and Female CC BY-NC-SA 4.0
   (NICT's Hi-Fi-CAPTAIN corpus), LJSpeech, Cori, Norman and John public domain (Norman and John: LibriVox audiobooks).
   Added 16 Dec 2026 (Curió): Joe CC0 (trained with Piper 1.5: its vowel pairs need Estantes' piper-worker.js of 16 Dec 2026), Bryce and Kristin public domain, Mike and Kathleen CC0, Alba CC BY 4.0 (CSTR, Edinburgh),
   Jenny's own licence (commercial use allowed; she must be named "Jenny (Dioco)"). Faber, Cadu and Jeff (Brazil) CC0
   (English Qur'an recordings plus Persian), Sam Apache 2.0.
   Left out: Lessac (its recordings are licensed for research only) and Alan (all rights reserved). Reza Ibrahim was
   offered on 16 Dec and withdrawn the same day (release audit, Curió "drop reza"): its model card says it was fine-tuned
   from Lessac. Male first; Mike is the default (Norman until 16 Dec 2026). Medium quality: Piper runs here on one processor core (ONNX Runtime Web without threads), where an iPad made
   the "high" voices at 0.7× real time (Ryan high: 17.8 s of speech in 24.5 s), so reading stalled; the medium ones keep
   up about five times over. Voices already downloaded under an earlier list (Lessac medium, the high ones) stay listed,
   marked, and keep working until they are removed. */
const PIPER_VOICES = {   // male first (Curió: default voices are male)
  /* Curió, 16 Dec 2026: "final list of piper english speakers: mike, thomas, cori". Mike is the default; Mike and
     Thomas are Piper 1.5 voices (fine-tuned with MRD and SDP from one clean single-speaker base) */
  "en_US-mike-medium": { name: "Joshua", note: "US · newer model", mb: 63 },
  /* British man from VCTK (CSTR, University of Edinburgh; CC BY 4.0): one model of 109 speakers; "#p243" names the
     speaker (Curió, 16 Dec 2026: "do you have male uk voice?") */
  "en_GB-vctk-medium#p243": { name: "Benjamin", note: "London · newer model", mb: 77 },
  "en_GB-cori-medium": { name: "Leah", note: "UK · an audiobook reader", mb: 64 },
  /* the other reading languages (Curió, 16 Dec 2026: two men and a woman each, newer training where there is one).
     xl: the reading language a voice reads; it reads chapters shown in that language, never the English.
     Brazilian Portuguese: Faber, Cadu, Jeff, all CC0, Piper 1.5; the woman is Ilana (Dii, CC BY-NC-ND 4.0, below).
     Jacó is Piper's one voice from Portugal (CC0, Piper 1.5). Its file name is an insult in Brazil, so the app
     only ever calls it by its display name (Jacó since 22 Dec 2026). Display names: Miguel (faber), David José (cadu),
     Leo (jeff), Jacó (Portugal); Spanish Moisés (davefx), Gabriel (ald), Raquel (sharvard F); French Yehouda (MLS 1590),
     Nathan (MLS 753), Sarah (siwis); English Joshua (mike), Benjamin (VCTK p243), Leah (cori). */
  "pt_BR-faber-medium": { name: "Miguel", note: "Brazil · newer model", mb: 63, xl: "pt" },
  "pt_BR-cadu-medium": { name: "David José", note: "Brazil · newer model", mb: 63, xl: "pt" },
  "pt_BR-jeff-medium": { name: "Leo", note: "Brazil · newer model", mb: 63, xl: "pt" },
  "pt_PT-tug\u00e3o-medium": { name: "Jacó", note: "Portugal · newer model", mb: 63, xl: "pt" },
  /* Ilana (Curió, 22 Dec 2026) is Dii, TigreGotico Lda's Brazilian woman (OpenVoiceOS), the first Brazilian woman's
     Light voice: CC BY-NC-ND 4.0, so she is credited, Pearls stays free, and the file is used as published */
  "pt_BR-dii-ovos": { name: "Ilana", note: "Brazil", mb: 61, xl: "pt" },
  /* Spanish: Moisés (davefx, CC0) and Gabriel (ald, Unlicense) are men; the woman is speaker F of the Sharvard corpus
     (CC BY 3.0), one of the model's two speakers. All Piper 1.5 */
  "es_ES-davefx-medium": { name: "Moisés", note: "Spain · newer model", mb: 63, xl: "es" },
  "es_MX-ald-medium": { name: "Gabriel", note: "Mexico · newer model", mb: 63, xl: "es" },
  "es_ES-sharvard-medium#F": { name: "Raquel", note: "Spain · newer model", mb: 77, xl: "es" },
  /* French: Siwis (a woman, CC BY 4.0, newer training). The men are two LibriVox readers of the MLS model (Multilingual
     LibriSpeech, CC BY 4.0, trained from scratch): 125 speakers in one download; "#1590" and "#753" were picked for the
     lowest voices among them. Excluded: Tom is AGPL, UPMC Pierre share-alike, and Gilles and MLS 1840 were fine-tuned
     from Ryan, whose recordings are NC-SA */
  "fr_FR-mls-medium#1590": { name: "Yehouda", note: "France · an audiobook reader", mb: 77, xl: "fr" },
  "fr_FR-mls-medium#753": { name: "Nathan", note: "France · an audiobook reader", mb: 77, xl: "fr" },
  "fr_FR-siwis-medium": { name: "Sarah", note: "France · newer model", mb: 63, xl: "fr" },
};
const PIPER_OLD = "en_US-lessac-medium", PIPER_DEFAULT = "en_US-mike-medium";
for (const [v, n, note] of [["en_US-ryan-medium", "Ryan", "US"], ["en_US-hfc_male-medium", "Hi-Fi Male", "US"],
  ["en_US-hfc_female-medium", "Hi-Fi Female", "US"], ["en_GB-northern_english_male-medium", "Northern English Male", "UK"],
  ["en_US-reza_ibrahim-medium", "Reza Ibrahim", "US"], ["en_US-norman-medium", "Norman", "US"],
  ["en_US-john-medium", "John", "US"], ["en_US-joe-medium", "Joe", "US"], ["en_US-bryce-medium", "Bryce", "US"],
  ["en_US-ljspeech-medium", "LJSpeech", "US"],
  ["en_GB-vctk-medium#p232", "Oliver", "Southern English"], ["en_US-sam-medium", "Sam", "US"],
  ["en_US-kristin-medium", "Kristin", "US"], ["en_US-kathleen-medium", "Kathleen", "US"], ["en_GB-alba-medium", "Alba", "Scottish"],
  ["en_GB-jenny_dioco-medium", "Jenny (Dioco)", "Irish"], ["en_GB-vctk-medium#p225", "Emily", "Southern English"],
  ["en_GB-vctk-medium#p228", "Charlotte", "Southern English"], ["en_GB-vctk-medium#p229", "Lucy", "Southern English"]])
  PIPER_VOICES[v] = { name: n, note: `${note} · no longer offered`, mb: v.includes("#") ? 77 : 63, old: true };
PIPER_VOICES[PIPER_OLD] = { name: "Lessac", note: "US · the earlier default", mb: 63, old: true };
for (const [v, n] of [["en_US-ryan-high", "Ryan"], ["en_US-ljspeech-high", "LJSpeech"], ["en_GB-cori-high", "Cori"]])
  PIPER_VOICES[v] = { name: `${n}, high quality`, note: "too slow to keep up on most devices", mb: v.includes("ryan") ? 121 : 114, old: true };
/* which voices are on this device: kept between launches (so Read aloud knows before anything answers) and checked again
   against the device store (web) or the app (Apple app) */
const VHAVE = (() => {
  const K = "pearls.voicesHave";
  let have = (() => { try { return new Set(JSON.parse(localStorage.getItem(K)) || []); } catch { return new Set(); } })();
  const keep = () => { try { localStorage.setItem(K, JSON.stringify([...have])); } catch {} };
  const set = (id, on) => { if (on) have.add(id); else have.delete(id); keep(); };
  return { has: id => have.has(id), set };
})();
const kokoroHas = v => KOKORO_CORE.includes(v) || VHAVE.has("k:" + v);
const kokoroChoice = () => { const v = state.prefs.kokoroVoice; return KOKORO_VOICES[v] && kokoroHas(v) ? v : KOKORO_DEFAULT; };
const piperHas = v => v === PIPER_OLD ? VHAVE.has("p:" + v) || (!!VX() && !VX().needsDownload("piper", "eng")) : VHAVE.has("p:" + v);
const piperListed = () => Object.keys(PIPER_VOICES).filter(v => !PIPER_VOICES[v].xl && !PIPER_VOICES[v].old);   // old voices: never listed (checkVoices removes them)
const piperChoice = () => { const v = state.prefs.piperVoice; return PIPER_VOICES[v] && !PIPER_VOICES[v].xl && piperHas(v) ? v : piperListed().find(piperHas) || PIPER_DEFAULT; };
/* the voices of the other reading languages: a chapter shown in Português, Español or Français is read in that
   language once one of its voices is on this device (prefs.xlVoice[lang]; prefs.ptVoice was the Portuguese one) */
const XL_VOICE_LANGS = ["pt", "es", "fr"];
const XL_VOICE_NAME = { pt: "Português", es: "Español", fr: "Français" };
const xlVoices = l => Object.keys(PIPER_VOICES).filter(v => PIPER_VOICES[v].xl === l);
const xlKokoro = l => Object.keys(KOKORO_XL).filter(v => KOKORO_XL[v].xl === l);
const xlLangOf = v => (PIPER_VOICES[v] || KOKORO_XL[v] || {}).xl || "";
const xlName = v => PIPER_VOICES[v] ? PIPER_VOICES[v].name : kName(v);
/* a Natural (Kokoro) voice of another language needs the Natural model and its own small file */
const xlHas = v => KOKORO_XL[v] ? naturalHas() && kokoroHas(v) : piperHas(v);
const xlChoice = l => { const v = (state.prefs.xlVoice || {})[l] || (l === "pt" ? state.prefs.ptVoice : ""); return xlLangOf(v) === l && xlHas(v) ? v : xlVoices(l).find(piperHas) || xlKokoro(l).find(xlHas) || ""; };
/* Listen follows the reading language (21 Dec 2026). xlWant: the other language a chapter could be read aloud in (the
   one it is shown in, alone or beside the Hebrew). listenEn: the reader chose to hear it in English instead
   (prefs.listenEn[lang]). xlListen: the language a voice reads it in now. xlNeedsVoice: no voice for it is on
   this device yet, so tapping Listen asks first (askXlVoice) rather than playing English unasked. */
const xlWant = t => { const l = xlOf(t); return l && XL_VOICE_LANGS.includes(l) && !!VX() && state.prefs.aiVoice !== false ? l : ""; };
const listenEn = l => !!(state.prefs.listenEn || {})[l];
const setListenEn = (l, on) => { state.prefs.listenEn = { ...(state.prefs.listenEn || {}), [l]: on }; save.prefs(); };
const xlListen = t => { const l = xlWant(t); return l && !listenEn(l) && xlChoice(l) ? l : ""; };
const xlNeedsVoice = t => { const l = xlWant(t); return l && !listenEn(l) && !xlChoice(l) ? l : ""; };
async function voiceFilesModule() { return [await import("./voice-store.js"), await import("./voice-files.js")]; }
async function checkVoices() {   // what is really on this device
  try {
    const [store, files] = await voiceFilesModule();
    for (const v of Object.keys(PIPER_VOICES)) { const f = files.piperVoice(v); VHAVE.set("p:" + v, (await store.has(f[0])) && (await store.has(f[1]))); }
    const kall = Object.keys(KOKORO_VOICES).concat(Object.keys(KOKORO_XL));
    if (NK.on()) { const s = await NK.status(); for (const v of kall) if (!KOKORO_CORE.includes(v)) VHAVE.set("k:" + v, (s.voices || []).includes(v)); }
    else for (const v of kall) if (!KOKORO_CORE.includes(v)) VHAVE.set("k:" + v, await store.has(files.kokoroVoice(v)));
    /* voices no longer offered are not listed at all (Curió, 17 Dec 2026: "remove these names"), so their downloads are
       removed here, to free the space nobody could free any more. A file shared with a voice still offered (the VCTK
       model behind Benjamin) stays. A reader who had one chosen gets the default Light voice, or the device's own
       voice until that is downloaded. */
    for (const v of Object.keys(PIPER_VOICES)) {
      if (!PIPER_VOICES[v].old || !VHAVE.has("p:" + v) || piperSiblings(v).some(w => !PIPER_VOICES[w].old)) continue;
      try { for (const u of files.piperVoice(v).slice(0, 2)) await store.remove(u); VHAVE.set("p:" + v, false); vlog("removed a voice no longer offered:", v); }
      catch (e) { vlog("could not remove", v, e.message); }
    }
  } catch (e) { vlog("could not check the voices:", e.message); }
}
let neuralFailed = false;   // the natural voice would not start this session: the device voice reads instead
/* In the Apple app the app runs Kokoro itself (apple/Pearls/KokoroNative.swift): no WebKit graphics-memory cap, Core ML
   where it takes the graph. The page only makes the phonemes (pearls-phonemes.js) and plays the WAV the app returns. */
/* a query for the app's own pages: spaces as %20, never "+". URLSearchParams writes a space as "+", which Swift's
   URLComponents keeps as a literal plus: the iPad voices then said "plus" between words, and Kokoro's phonemes lost
   their word breaks (an unknown "+" is dropped), so its words ran together. */
const qs = o => Object.entries(o).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join("&");
const NK = (() => {
  const base = "pearls://app/native/kokoro/";
  /* the last status the app gave, kept so the first Read aloud after a launch knows the voice is here
     before the app answers (without it the device voice started and Kokoro took over only later) */
  const KEEP = "pearls.kokoroHas";
  let st = (() => { try { return localStorage.getItem(KEEP) === "1" ? { downloaded: true } : null; } catch { return null; } })();
  let pw = null, seq = 0, on = null;
  const keep = x => { try { localStorage.setItem(KEEP, x && x.downloaded ? "1" : "0"); } catch {} return x; };
  const wait = new Map();
  const isOn = () => { if (on === null) { try { on = !!(window.PearlsNative && JSON.parse(PearlsNative.info()).kokoro); } catch { on = false; } } return on; };
  async function get(p) {
    const r = await fetch(base + p), j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || `the app answered ${r.status}`);
    return j;
  }
  async function status() { st = keep(await get("status")); return st; }
  function phon(text, lang) {
    if (!pw) {
      pw = new Worker("pearls-phonemes.js", { type: "module" });
      pw.onmessage = ({ data: m }) => { const x = wait.get(m.id); if (!x) return; wait.delete(m.id); m.error ? x.rej(new Error(m.error)) : x.res(m.phonemes); };
      pw.onerror = e => { for (const x of wait.values()) x.rej(new Error(e.message || "the phonemes could not be made")); wait.clear(); pw = null; };
    }
    return new Promise((res, rej) => {
      const id = ++seq;
      const t = setTimeout(() => { if (wait.delete(id)) rej(new Error("eSpeak gave no phonemes in 30 s (pearls-phonemes.js)")); }, 30000);
      wait.set(id, { res: x => { clearTimeout(t); res(x); }, rej: e => { clearTimeout(t); rej(e); } });
      pw.postMessage({ id, text, lang: lang || "" });
    });
  }
  async function download(wifiOnly, onBytes) {
    await get("download?wifi=" + (wifiOnly ? 1 : 0));
    for (;;) {
      await new Promise(r => setTimeout(r, 600));
      const s = await status();
      if (s.progress && onBytes) onBytes({ url: "kokoro", loaded: s.progress.loaded, total: s.progress.total });
      if (!s.downloading) { if (s.error) throw new Error(s.error); if (!s.downloaded) throw new Error("the download stopped"); return s; }
    }
  }
  async function say(phonemes, voice, speed) {
    vlog("phonemes for the app:", phonemes.slice(0, 120));
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), 120000);
    let r;
    try { r = await fetch(base + "say?" + qs({ ph: phonemes, v: voice, s: String(speed || 1) }), { signal: ac.signal }); }
    catch (e) { throw new Error(ac.signal.aborted ? "the app made no sound in 2 minutes" : e.message); }
    finally { clearTimeout(t); }
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.error || `the app answered ${r.status}`); }
    const blob = await r.blob();
    return { blob, dur: Math.max(0, blob.size - 44) / 2 / 24000, genS: +r.headers.get("X-Gen-Seconds") || 0.01 };
  }
  const SIZE_MB = 330;   // model 326 MB, four voices, eSpeak NG
  const voice = (v, wifiOnly) => get("voice?" + new URLSearchParams({ v, wifi: wifiOnly ? 1 : 0 })).then(x => (st = keep(x)));
  const voiceRemove = v => get("voice-remove?" + new URLSearchParams({ v })).then(x => (st = keep(x)));
  return { on: isOn, status, phon, download, say, voice, voiceRemove, SIZE_MB, load: () => get("load"), remove: () => get("remove").then(x => (st = keep(x))),
    get has() { return !!(st && st.downloaded); }, get bytes() { return st ? st.bytes : 0; } };
})();
vlog("app runs Kokoro:", NK.on());
if (NK.on()) NK.status().then(x => {
  vlog("app Kokoro status", x);
  if (typeof refreshEngines === "function") refreshEngines();
  /* if the device voice started reading before the app answered, hand over to the voice you chose */
  if (audio.speaking && !audio.neural && neuralReady()) { vlog("the natural voice is here: switching from the device voice"); reloadVoice(); }
}).catch(() => {});
/* In the Apple app the device's voices come from the app (apple/Pearls/AppleVoice.swift): there the page's own
   speechSynthesis lists only the compact voices, never the Premium and Enhanced ones the reader installed. Each piece
   comes back as a WAV and plays through Neural's two players, like the natural voices, so pause, the lock screen, the
   paragraph highlight and the reading speed work the same. The Android app does the same through TextToSpeech
   (android/…/DeviceVoice.java, served at /native/device-voice/): its WebView has no speechSynthesis that speaks.
   The web keeps speechSynthesis (Speaker). */
const AV = (() => {
  const KEEP = "pearls.appleVoices";
  let on = null, base = "", android = false, loaded = false, list = (() => { try { return (JSON.parse(localStorage.getItem(KEEP)) || []).filter(v => !NOVELTY_VOICE.test(String(v.name||""))); } catch { return []; } })();
  const isOn = () => {
    if (on === null) {
      try { const i = window.PearlsNative ? JSON.parse(PearlsNative.info()) : {}; android = !i.appleVoices && !!i.deviceVoices;
        base = i.appleVoices ? "pearls://app/native/apple-voice/" : android ? "/native/device-voice/" : ""; on = !!base; } catch { on = false; }
    }
    return on;
  };
  async function refresh() {
    if (!isOn()) return [];
    try { list = (await (await fetch(base + "list")).json()).filter(v => !NOVELTY_VOICE.test(String(v.name||""))); loaded = true; localStorage.setItem(KEEP, JSON.stringify(list)); } catch {}
    return list;
  }
  async function say(text, id, speed) {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), 90000);
    let r;
    try { r = await fetch(base + "say?" + qs({ text, id, rate: String(speed || 1) }), { signal: ac.signal }); }
    catch (e) { throw new Error(ac.signal.aborted ? "the device voice made no sound" : e.message); }
    finally { clearTimeout(t); }
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.error || `the app answered ${r.status}`); }
    const blob = await r.blob(), rate = new DataView(await blob.slice(0, 44).arrayBuffer()).getUint32(24, true) || 22050;
    return { blob, dur: Math.max(0, blob.size - 44) / 2 / rate, genS: +r.headers.get("X-Gen-Seconds") || 0.01 };
  }
  return { on: isOn, refresh, say, get list() { return list; }, get android() { isOn(); return android; }, get loaded() { return loaded; } };
})();
const QUALITY = { premium: "Premium", enhanced: "Enhanced", veryhigh: "Very high quality", high: "High quality" };
const avName = v => v.name.replace(/\s*\((Premium|Enhanced)\)$/, "");   // the quality is shown apart
/* the voice chosen, else the best one: the app lists them best first and male first, so a Premium voice is picked by
   itself once it is installed, unless the reader chose another */
const appleChoice = () => { const L = AV.list, want = state.prefs.voice; return (L.find(v => v.id === want) || L[0] || {}).id || ""; };
if (AV.on()) {
  const fresh = () => AV.refresh().then(L => {
    vlog("device voices:", L.map(v => `${v.name} (${v.quality}${v.gender ? ", " + v.gender : ""})`).join(", "));
    if (typeof refreshEngines === "function") refreshEngines();
    if (audio.speaking && !audio.neural && neuralReady()) { vlog("the device voices are listed: switching to them"); reloadVoice(); }
  });
  fresh(); document.addEventListener("visibilitychange", () => { if (!document.hidden) fresh(); });   // a voice installed meanwhile
}
/* Estante's status counts Natural as downloaded only with the full model (over 300 MB), so the compact model's presence is
   checked here: the 8-bit model, eSpeak and the speaker in use, all in the voice store. kokoroFiles() refreshes it. */
let Q8HAVE = false;
const KOKORO_Q8_URL = "https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/onnx/model_quantized.onnx";
async function kokoroFiles() {
  try { const [store, f] = await voiceFilesModule(); const was = Q8HAVE;
    Q8HAVE = await store.has(KOKORO_Q8_URL) && (await Promise.all(f.PHONEMIZER.map(u => store.has(u)))).every(Boolean);
    if (was !== Q8HAVE && typeof refreshEngines === "function") refreshEngines(); } catch {}
  return Q8HAVE;
}
const fullKokoroHas = () => !!VX() && !VX().needsDownload("natural", "eng");
const naturalHas = () => NK.on() ? NK.has : fullKokoroHas();   // compact boots from the full model's neighbours too: it fetches its own 92 MB file then
const engineHas = id => id === "natural" ? naturalHas() : id === "piper" ? !!VX() && piperHas(piperChoice()) : !!VX() && !VX().needsDownload(id, "eng");
const neuralReady = () => { const V = VX(), e = engineChoice(); if (neuralFailed || !V) return false; return e === "device" ? AV.on() && AV.list.length > 0 : engineHas(e); };
const ENGINE_NAME = { natural: "Natural (Kokoro)", piper: "Light (Piper)" };
function currentVoiceLabel() {
  if (typeof cur === "function" && xlListen(cur())) { const l = xlListen(cur()); const c = xlChoice(l); return `${KOKORO_XL[c] ? ENGINE_NAME.natural : ENGINE_NAME.piper}, ${xlName(c)} (${XL.langs[l].name})`; }
  if (neuralReady() && engineChoice() === "device") { const v = AV.list.find(x => x.id === appleChoice()); return v ? `${avName(v)}${QUALITY[v.quality] ? ` (${QUALITY[v.quality]})` : ""} · ${v.lang}` : "Device voice"; }
  if (neuralReady()) return engineChoice() === "natural" ? `${ENGINE_NAME.natural}, ${KOKORO_VOICES[kokoroChoice()]}` : `${ENGINE_NAME.piper}, ${PIPER_VOICES[piperChoice()].name}`;
  return voiceLabel(pickVoice());
}
/* the short name of the voice reading now, for the player bar's pill: "Reuben · Natural", "Joshua · Light", "Daniel · Device" */
function shortVoiceLabel() {
  const e = engineChoice();
  if (typeof cur === "function" && xlListen(cur())) { const l = xlListen(cur()); return `${xlName(xlChoice(l))} · ${l.toUpperCase()}`; }
  if (neuralReady() && e === "device") { const v = AV.list.find(x => x.id === appleChoice()); return `${v ? avName(v) : "Voice"} · Device`; }
  if (neuralReady()) return e === "natural" ? `${KOKORO_VOICES[kokoroChoice()].split(" · ")[0]} · Natural` : `${PIPER_VOICES[piperChoice()].name} · Light`;
  const v = pickVoice(); return `${v ? v.name.replace(/\s*\(.*\)$/, "") : "Voice"} · Device`;
}
function wav(samples, rate) {   // 16-bit mono WAV
  const n = samples.length, b = new ArrayBuffer(44 + n * 2), v = new DataView(b), w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); w(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) { const x = Math.max(-1, Math.min(1, samples[i])); v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true); }
  return new Blob([b], { type: "audio/wav" });
}
const SILENT = URL.createObjectURL(wav(new Float32Array(2400), 24000));
const RTF_KEY = "pearls.voiceRtf", KDEV_KEY = "pearls.kokoroRun", KGPU_KEY = "pearls.kokoroNoGpu";   // measured speed; how Kokoro last ran here; the graphics chip froze this device
/* Kokoro on the graphics chip shares that chip with the screen. A Mac (and an iPhone) draws everything with it, so a
   long piece made there held back every frame of every app until it was done: the whole machine froze, and the sound
   repeated while it did. So on the graphics chip the natural voice works in small, spaced steps (shorter pieces, one
   ahead, a breath between them), and a page that stops ticking for over FREEZE_MS while a piece is made counts as a
   freeze: the voice then moves to the processor on this device, slower but out of the screen's way, and stays there
   until the reader moves it back (Settings → Voice). It stays the natural voice either way. */
const FREEZE_MS = 1200, GPU_REST_MS = 250;
/* The full Kokoro model is 326 MB and, running, takes about 1 GB more; in a browser already holding several GB (other
   tabs, extensions) that pushed a Mac into swap, which froze it. The compact model (8-bit, about 92 MB, the same voices,
   very slightly less polished) takes about a quarter of that and runs on the processor, out of the screen's way. It is
   the website's default; Settings → Voice → Model brings back the full one. The app's own Kokoro (NK) is unaffected. */
const KOKORO_Q8_MB = 92;
/* The compact model was withdrawn the same day (Curió, 15 Dec 2026, "compact is really never an option"): a website
   runs it on ONE processor core, and on a Mac it took about 77 seconds for one six-second sentence; phones are slower
   still. Natural is the full model (on the graphics chip where there is one); a device that can't keep up is pointed
   to Light. A compact file already downloaded can still be removed (Q8HAVE, data-q8rm). */
/* navigator.gpu only says the browser knows WebGPU, not that there is a graphics chip behind it: ask once for an adapter.
   None, or the browser's software stand-in (isFallbackAdapter), means no chip to run Natural on, so Light is advised. */
let GPU_ADAPTER = null;   // null: not known yet; true / false once the browser has answered
if (navigator.gpu && navigator.gpu.requestAdapter) navigator.gpu.requestAdapter().then(ad => { GPU_ADAPTER = !!ad && !ad.isFallbackAdapter; }, () => { GPU_ADAPTER = false; }).then(() => refreshEngines());   // the lists on screen follow the answer
const gpuThere = () => !!navigator.gpu && GPU_ADAPTER !== false;
const gpuComputer = () => gpuThere() && !/Android|iPhone|iPad|Mobi/i.test(navigator.userAgent)
  && !(navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform)) && !localStorage.getItem(KGPU_KEY);
const kokoroModel = () => "full";
/* what downloading Natural costs here: the Apple app's native model, else the website's chosen model (compact: its own
   8-bit file plus the runtime, a voice and the phonemizer; full: Estante's measured size). Every button that offers it says this. */
const naturalMb = () => NK.on() ? NK.SIZE_MB : (VX() ? VX().SIZE_MB : 370);
const kokoroOnGpu = () => kokoroModel() === "full" && !(window.PearlsNative && PearlsNative.info && (() => { try { return JSON.parse(PearlsNative.info()).kokoro; } catch { return false; } })())
  && !!navigator.gpu && !localStorage.getItem(KGPU_KEY) && !/^wasm/.test(localStorage.getItem(KDEV_KEY) || "");   // measured speed; how Kokoro last ran here
const rtfs = () => { try { return JSON.parse(localStorage.getItem(RTF_KEY)) || {}; } catch { return {}; } };
const makeNE = () => {
  let w = null, kind = "", ready = null, pending = null, seq = 0, cb = null, q = Promise.resolve(), how = "", pvoice = "", busy = 0, idleT = 0;
  const wait = new Map();
  function stop() { clearTimeout(idleT); if (w) w.terminate(); if (ptw) { ptw.terminate(); ptw = null; for (const x of ptWait.values()) x({ error: "stopped" }); ptWait.clear(); } w = null; kind = ""; ready = null; how = ""; for (const x of wait.values()) x.rej(new Error("stopped")); wait.clear(); }
  /* A loaded model holds a lot of memory (Kokoro: the 326 MB model plus what it works in, on the graphics chip or the
     processor), and a Mac shares it with everything else open. Left loaded for good, it pressed the whole machine into
     swap, which froze it and made the sound stutter and repeat. So a web worker that has made nothing for IDLE_MS is
     closed; the next piece loads it again in a few seconds. The app's own Kokoro (NK) unloads itself the same way. */
  const IDLE_MS = 180000;
  function idle() { clearTimeout(idleT); if (!w || native(kind)) return; idleT = setTimeout(() => { if (busy || pending || !w) return; vlog(kind, "idle: closing it to free memory"); stop(); }, IDLE_MS); }
  function boot(k, msg) {
    stop(); kind = k;
    w = new Worker(k === "natural" ? "voice-worker.js" : "piper-worker.js", { type: "module" });
    w.onmessage = ({ data: m }) => {
      if (m.type === "bytes") { if (cb) cb(m); }
      else if (m.type === "ready") { const p = pending; pending = null; if (p) p.res(m); }
      else if (m.id && wait.has(m.id)) { const x = wait.get(m.id); wait.delete(m.id); m.type === "error" ? x.rej(new Error(m.message)) : x.res(m); }
      else if (m.type === "error") { const p = pending; pending = null; if (p) p.rej(new Error(m.message)); }
    };
    /* a worker that dies after it started (the browser took its memory back) leaves nothing to answer: fail what was
       waiting and forget it, so the next piece starts a fresh one instead of waiting for ever */
    w.onerror = e => { const p = pending; pending = null; const why = new Error(e.message || "the voice could not start"); if (p) p.rej(why);
      else { vlog(kind, "worker died:", why.message); for (const x of wait.values()) x.rej(why); wait.clear(); if (w) w.terminate(); w = null; ready = null; kind = ""; } };
    return new Promise((res, rej) => { pending = { res, rej }; w.postMessage(msg); });
  }
  /* Portuguese for the Light voices goes through pearls-pt-phonemes.js, which writes eSpeak's sounds the way these voices
     learned them ("seja", not "seje"). If that ever fails, the voice reads the text as before rather than stopping. */
  let ptw = null; const ptWait = new Map();
  function ptIpa(text, voice) {
    if (!ptw) {
      ptw = new Worker("pearls-pt-phonemes.js", { type: "module" });
      ptw.onmessage = ({ data: m }) => { const x = ptWait.get(m.id); if (x) { ptWait.delete(m.id); x(m); } };
      ptw.onerror = e => { for (const x of ptWait.values()) x({ error: e.message || "the worker stopped" }); ptWait.clear(); if (ptw) ptw.terminate(); ptw = null; };
    }
    return new Promise(res => {
      const id = ++seq, t = setTimeout(() => { if (ptWait.delete(id)) res({ error: "no answer in 15 s" }); }, 15000);
      ptWait.set(id, m => { clearTimeout(t); res(m); });
      ptw.postMessage({ id, text, voice: /^pt_PT/.test(voice) ? "pt" : "pt-br" });
    }).then(m => { if (m.error) vlog("Portuguese sounds:", m.error); return m.ipa || ""; });
  }
  const ask = msg => new Promise((res, rej) => { const id = ++seq; wait.set(id, { res, rej }); w.postMessage({ ...msg, id }); });
  const FP16_URL = "https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/onnx/model_fp16.onnx";
  const hasFile = async u => { try { return await (await import("./voice-store.js")).has(u); } catch { return false; } };
  const RUNS = [["webgpu", "fp32"], ["webgpu", "fp16"], ["wasm", "fp32"]];
  async function bootKokoro(net) {
    const voices = Object.keys(KOKORO_VOICES).concat(Object.keys(KOKORO_XL)).filter(kokoroHas);   // asking for one not on the device would fail the load
    let runs = RUNS.filter(([d]) => d !== "webgpu" || navigator.gpu && !localStorage.getItem(KGPU_KEY));
    const saved = localStorage.getItem(KDEV_KEY); if (saved) runs = runs.filter(r => r.join(":") === saved).concat(runs.filter(r => r.join(":") !== saved));
    let last = null;
    for (const [device, dtype] of runs) {
      /* the half-precision model is a second download (~163 MB): only when downloading is allowed now */
      const extra = dtype === "fp16" && !(await hasFile(FP16_URL));
      if (extra) { const ok = VX().mayDownload(163); if (!ok.ok) continue; toast("The full model doesn't fit this graphics chip: fetching the half-size one (about 163 MB, once)…"); }
      try {
        const r = await boot("natural", { type: "load", device, dtype, net: net || extra || device === "wasm" && navigator.onLine, voices });
        how = `${device === "webgpu" ? "graphics chip" : "processor"}${dtype === "fp16" ? ", half precision" : ""}`;
        try { localStorage.setItem(KDEV_KEY, device + ":" + dtype); } catch {}
        return r;
      } catch (e) { last = e; if (/not downloaded/.test(e.message)) throw e; }
    }
    throw last || new Error("no way to run the natural voice here");
  }
  async function bootNative(net, onBytes) {
    if (net) await NK.download(VX() ? VX().wifiOnly() : true, onBytes);
    else if (!(await NK.status()).downloaded) throw new Error("the natural voice is not downloaded on this device");
    const r = await NK.load(); how = r.how || "app"; vlog("app Kokoro loaded:", how); return r;
  }
  const native = k => k === "natural" && NK.on();
  function load(k, { net = false, onBytes, voice } = {}) {
    const pv = k === "piper" ? voice || piperChoice() : "";
    if (ready && kind === k && !net && pv === pvoice) return ready;
    pvoice = pv;
    cb = onBytes || null;
    if (native(k)) { if (w) stop(); kind = k; ready = bootNative(net, onBytes); const mine = ready; ready.catch(() => { if (ready === mine) { ready = null; kind = ""; } }); return ready; }
    ready = k === "piper" ? boot("piper", { type: "load", voice: pv, net }).then(r => { how = "processor"; return r; }) : bootKokoro(net);
    const mine = ready; ready.then(() => { vlog(k, "loaded on the", how); idle(); }, e => { vlog(k, "did not load:", e.message); if (ready === mine) { ready = null; kind = ""; } });
    return ready;
  }
  const HEB_WORD = /[A-Za-zḤḥĥĤ'’]*(?:[ḥĥḤĤ]|[Kk]h)[A-Za-zḤḥĥĤ'’]*(?:-[A-Za-zḤḥĥĤ'’]+)*|[A-Za-z]+-[A-Za-zḤḥĥĤ'’]*(?:[ḥĥḤĤ]|kh)[A-Za-zḤḥĥĤ'’]*/g;
  async function phonemes(text, nat, lang) {   // English (or lang) through eSpeak, Hebrew words sound by sound (as voice.js does)
    const eng = async t => nat ? NK.phon(t, lang) : lang ? (await ask({ type: "phonemize", text: t, espeak: lang })).phonemes : (await ask({ type: "english", text: t })).phonemes;
    const out = []; let pos = 0;
    for (const m of text.matchAll(HEB_WORD)) {
      if (m.index > pos) out.push(await eng(text.slice(pos, m.index)));
      out.push(VX().hebIpa(m[0])); pos = m.index + m[0].length;
    }
    if (pos < text.length) out.push(await eng(text.slice(pos)));
    return out.map(x => x.trim()).filter(Boolean).join(" ").replace(/\s+([;:,.!?])/g, "$1");
  }
  /* one piece at a time: the worker runs one model. alive(), when given, is asked again when the piece's turn comes: a
     piece nobody wants any more (another section opened, the speed changed, the reader stopped) is dropped there
     instead of being made. Before, every skipped section left its pieces in the queue, and the voice went on making
     them, at full power, long after they could be heard. */
  let lastEnd = 0;
  function gpuFroze(ms) {
    vlog("natural: the page stood still", Math.round(ms) + " ms while a piece was made on the graphics chip: moving it to the processor");
    try { localStorage.setItem(KGPU_KEY, "1"); localStorage.setItem(KDEV_KEY, "wasm:fp32"); } catch {}
    toast(`The natural voice was slowing your ${DEVICE}, so it now runs on the processor. You can change this in Settings → Listening.`);
    q = q.then(() => { if (kind === "natural" && !busy) stop(); });   // after what is queued now; the next piece loads it on the processor
  }
  function say(k, text, voice, speed, alive, ipa) {   // ipa: Piper reads text as sounds, not spelling (#saytry)
    const sp = Math.min(2, Math.max(0.5, +speed || 1));   // made at this speed: stretching a made piece afterwards sounds robotic
    const run = async () => {
      if (alive && !alive()) throw new Error("cancelled");
      const gpu = k === "natural" && !native(k) && /graphics/.test(how);
      if (gpu) { const wait = lastEnd + GPU_REST_MS - performance.now(); if (wait > 0) await new Promise(r => setTimeout(r, wait)); if (alive && !alive()) throw new Error("cancelled"); }
      busy++; clearTimeout(idleT);
      let tick = performance.now(), worst = 0;
      const dog = gpu ? setInterval(() => { const now = performance.now(); worst = Math.max(worst, now - tick); tick = now; }, 100) : 0;
      try { return await make(); }
      finally {
        busy--; lastEnd = performance.now();
        if (dog) { clearInterval(dog); worst = Math.max(worst, performance.now() - tick); if (worst > FREEZE_MS) gpuFroze(worst); }
        idle();
      }
    };
    const make = async () => {
      if (k === "device") {
        const a = await AV.say(text, voice || appleChoice(), sp);
        vlog("device voice made", a.dur.toFixed(1) + "s in", a.genS.toFixed(2) + "s,", a.blob.size, "bytes");
        a.speed = sp; return a;
      }
      await load(k, { voice: k === "piper" && PIPER_VOICES[voice] && piperHas(voice) ? voice : undefined });
      const v = (KOKORO_VOICES[voice] || KOKORO_XL[voice]) && kokoroHas(voice) ? voice : kokoroChoice(), lang = KOKORO_XL[v] ? KOKORO_XL[v].espeak : "";
      let a;
      if (native(k)) a = await NK.say(await phonemes(text, true, lang), v, sp);
      else {
        const pt = k === "piper" && !ipa && (PIPER_VOICES[pvoice] || {}).xl === "pt" ? await ptIpa(text, pvoice) : "";
        a = k === "piper" ? await ask({ type: "say", text: pt || text, rate: sp, ipa: !!(ipa || pt) }) : await ask({ type: "say", phonemes: await phonemes(text, false, lang), voice: v, speed: sp });
        a = { blob: wav(a.samples, a.rate), dur: a.samples.length / a.rate, genS: a.genS };
      }
      const r = rtfs(); r[k] = a.dur / Math.max(0.01, a.genS); try { localStorage.setItem(RTF_KEY, JSON.stringify(r)); } catch {}
      vlog(k, "made", a.dur.toFixed(1) + "s in", a.genS.toFixed(2) + "s,", a.blob.size, "bytes");
      a.speed = sp; return a;   // {blob: a WAV, dur: seconds, genS, speed}
    };
    const p = q.then(run, run); q = p.catch(e => { if (e.message !== "cancelled") vlog(k, "could not say it:", e.message); }); return p;
  }
  return { load, say, stop, get kind() { return kind; }, get how() { return how; }, get loaded() { return !!ready; }, get voice() { return pvoice; } };
};
const NE = makeNE();
const lexCache = {};
async function voiceLex(name) {   // the same lexicon voice.js uses, so its pieces read the same
  if (lexCache[name]) return lexCache[name];
  let rows = [];
  /* Piper and the device voices also get Pearls' own list (tools/make_piper_lexicon.py): the Hebrew words in the books,
     respelled the Sephardi way, which eSpeak's English rules otherwise say as English ("be-RACK-a", "PEN-eye-nye").
     Estante's file comes first and keeps its words; it ships unmodified. */
  const files = [`voice/lexicon-${name}.tsv`].concat(name === "piper" ? ["pearls-lexicon-piper.tsv"] : []);
  for (const f of files) try { rows = rows.concat((await (await fetch(f)).text()).split("\n").filter(l => l.trim() && !l.startsWith("#") && l.includes("\t")).map(l => l.split("\t").map(x => x.trim()))); } catch {}
  const qq = x => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return (lexCache[name] = rows.flatMap(([a, b]) => [[a, b], [a[0].toUpperCase() + a.slice(1), b[0].toUpperCase() + b.slice(1)]])
    .map(([a, b]) => [new RegExp(`(?<![\\w-])${qq(a)}(?![\\w-])`, "g"), b]).sort((x, y) => y[0].source.length - x[0].source.length));
}
/* a paragraph in pieces for the natural voices. voice.js's pieces() starts every text with a 40-letter phrase so the
   first sound comes quickly; called per paragraph, that cut the opening sentence of EVERY paragraph mid-phrase, and
   each cut is a new piece: a pause, and the voice starting its intonation over. Here only the first piece of a
   section is short, every later piece is whole sentences, and a sentence is broken (at a comma) only past 400 letters. */
/* Piper and the device voices read through eSpeak's English rules, which SPELL OUT a word holding a letter they don't
   know (ḥ, ĥ, é…): "Ḥanukka" came out as letters (Curió, 15 Dec 2026, Norman "spelling words instead of
   pronouncing"). For them every accent is taken off after the lexicon has had its turn; Kokoro keeps the ḥ, which
   Pearls' own phoneme rule turns into the guttural sound. */
function forEngine(engine, t) { return engine === "natural" ? t : t.normalize("NFD").replace(/\p{M}/gu, "").normalize("NFC"); }
function speechPieces(text, first, max = 400) {
  const out = []; let cur = "";
  /* short first, then growing (120, then 200, then the full size): the first sound comes quickly and each later piece
     has the earlier ones' playing time to be made in, so a buffer builds up. Streaming voice services ramp the same way. */
  const lim = () => first && out.length < 2 ? Math.min(max, [120, 200][out.length]) : max;
  for (let s of text.split(/(?<=[.!?…;:])\s+(?=["“‘'A-Z0-9(])/)) {
    if (cur && cur.length + s.length + 1 > lim()) { out.push(cur); cur = ""; }
    while (s.length > lim()) {
      const L = lim(), c = s.lastIndexOf(", ", L), sp = s.lastIndexOf(" ", L), at = c > L / 3 ? c + 1 : sp > L / 3 ? sp : L;
      if (cur) { out.push(cur); cur = ""; }
      out.push(s.slice(0, at).trim()); s = s.slice(at).trim();
    }
    cur = (cur + " " + s).trim();
  }
  if (cur) out.push(cur);
  return out.filter(p => /[\p{L}\p{N}]/u.test(p));
}
/* two players taking turns: while one speaks a piece, the other already holds the next, so it starts the moment the
   first ends (one player loading each piece after "ended" left a small silence at every join) */
const neuralEls = [new Audio(), new Audio()]; neuralEls.forEach(e => { e.preload = "auto"; });
const AHEAD_S = 40, AHEAD_MAX = 8;   // how much reading the natural voice keeps made ahead, on the processor
const PARA_GAP = 0.3;   // seconds of quiet after a paragraph, like a reader taking a breath; none inside one
async function padWav(blob, secs) {   // the canonical 44-byte-header WAVs that wav() and the app make, with quiet added at the end
  const b = await blob.arrayBuffer(), v = new DataView(b);
  const add = Math.round(secs * v.getUint32(24, true)) * v.getUint16(22, true) * (v.getUint16(34, true) / 8);
  const out = new Uint8Array(b.byteLength + add); out.set(new Uint8Array(b)); const w = new DataView(out.buffer);
  w.setUint32(4, out.byteLength - 8, true); w.setUint32(40, out.byteLength - 44, true);
  return new Blob([out], { type: "audio/wav" });
}
const Neural = (() => {
  const L = {}, emit = ty => (L[ty] || []).slice().forEach(f => { try { f({ type: ty }); } catch (e) { console.error(e); } });
  let src = "", parts = [], paraOf = [], secs = [], total = 0, idx = 0, paused = true, ready = false, want = false,
    rate = 1, made = 1, job = 0, turn = 0, live = false, timer = null, cache = new Map(), cur = 0, next = null,   // next: {i, r} loaded in the other player
    eng = "", ev = "";   // the engine and voice this reading uses (a Portuguese chapter: Light, in a Brazilian voice)
  const el = () => neuralEls[cur], other = () => neuralEls[1 - cur];
  const startOf = k => secs.slice(0, k).reduce((a, b) => a + b, 0);
  const wc = s => (s.match(/[\p{L}\p{N}]+/gu) || []).length;
  function frac() {   // how far through its paragraph the voice is, by words, from the piece's own clock
    const p = paraOf[idx]; let before = 0, all = 0;
    parts.forEach((x, k) => { if (paraOf[k] !== p) return; const w = wc(x); all += w; if (k < idx) before += w; });
    const e = el(), d = live && e.duration > 0 && isFinite(e.duration) ? e.duration : 0, into = d ? wc(parts[idx] || "") * Math.min(1, e.currentTime / d) : 0;
    return all ? Math.min(1, (before + into) / all) : 0;
  }
  const paint = () => { if (typeof paintSpokenPara === "function") paintSpokenPara(paraOf[idx] ?? null, frac()); };
  /* a piece dropped from the cache is also dropped from the voice's queue (NE.say's alive), so it is never made */
  const drop = (k, p) => { p.dead = true; p.then(r => URL.revokeObjectURL(r.url), () => {}); cache.delete(k); };
  function clear() { for (const [k, p] of [...cache]) drop(k, p); cache = new Map(); next = null; }
  function gen(i) {
    if (!cache.has(i)) {
      const endsPara = i + 1 < parts.length && paraOf[i + 1] !== paraOf[i];
      let p;
      p = NE.say(eng, parts[i], ev, rate, () => !p.dead).then(async a => {
        const blob = endsPara ? await padWav(a.blob, PARA_GAP) : a.blob, sp = a.speed || 1;
        return { url: URL.createObjectURL(blob), dur: a.dur + (endsPara ? PARA_GAP : 0), speed: sp };
      });
      p.catch(() => {}); cache.set(i, p);
    }
    return cache.get(i);
  }
  function unlock() { if (!live) for (const e of neuralEls) { e.src = SILENT; e.play().catch(() => {}); } }   // inside the tap, so later pieces may play, from either player
  function ahead(i) {   // make the next two pieces, and load the very next one into the other player
    /* on the processor, keep making pieces until about AHEAD_S seconds of reading are ready (at most AHEAD_MAX pieces):
       two pieces ahead was too little where a short piece is followed by a long one, so the long one was still being made
       when the short one ended, and every join waited (Curió, 15 Dec 2026: "each sentence is taking too long").
       On the graphics chip, one at a time (see FREEZE_MS). */
    if (eng === "natural" && /graphics/.test(NE.how)) { if (i + 1 < parts.length) gen(i + 1); }
    else for (let k = 1, got = 0; k <= AHEAD_MAX && i + k < parts.length && (k <= 2 || got < AHEAD_S); k++) { gen(i + k); got += secs[i + k] || 0; }
    if (i + 1 >= parts.length) return;
    const my = turn;
    gen(i + 1).then(r => {
      if (my !== turn || idx !== i || paused) return;
      const o = other(); o.pause(); o.src = r.url; o.load(); next = { i: i + 1, r };
    }, () => {});
  }
  function begin(r, my) {   // the current player has piece idx: play it
    secs[idx] = r.dur * r.speed; total = secs.reduce((a, b) => a + b, 0); made = r.speed;
    live = true; el().playbackRate = rate / made;
    const fail = e => { vlog("play() refused:", e.name, e.message); if (my === turn) { Neural.lastError = e.message; paused = true; emit("error"); } };
    /* an interrupted play() (AbortError: the audio session was taken a moment, or the element was reset) is tried once
       more before the voice is given up for the session */
    el().play().catch(e => { if (e.name !== "AbortError" || my !== turn) return fail(e); vlog("play() interrupted: trying again"); setTimeout(() => { if (my === turn && !paused) el().play().catch(fail); }, 250); });
    /* pieces already heard are let go (all but the one before, for a quick step back): a long section kept every
       piece's sound in memory until the section ended. Going back further makes them again. */
    for (const [k, p] of [...cache]) if (k < idx - 1) drop(k, p);
    ahead(idx);
  }
  async function playAt(i) {
    const my = ++turn; idx = i; live = false; next = null; other().pause(); paint(); emit("timeupdate");
    let r; try { r = await gen(i); }
    catch (e) {
      if (my !== turn) return;
      /* once more before giving up: one failed piece (the worker restarting, a busy moment) used to hand the whole
         section to the device voice, which started it again from the top */
      vlog("a piece failed (", e.message, "): trying it once more");
      const p = cache.get(i); if (p) drop(i, p);
      try { r = await gen(i); } catch (e2) { if (my === turn) { Neural.lastError = e2.message; paused = true; clearInterval(timer); emit("error"); } return; }
    }
    if (my !== turn || paused) return;
    el().src = r.url; begin(r, my);
  }
  function ended(e) {
    if (e.target !== el() || !live || paused) return;
    if (idx + 1 >= parts.length) { live = false; paused = true; clearInterval(timer); emit("ended"); return; }
    if (next && next.i === idx + 1) {   // already loaded in the other player: start it now, no gap
      const r = next.r, my = ++turn; next = null; cur = 1 - cur; idx++; paint(); emit("timeupdate"); begin(r, my);
    } else playAt(idx + 1);
  }
  for (const e of neuralEls) {
    e.addEventListener("ended", ended);
    e.addEventListener("error", () => { if (e === el() && live) vlog("the player refused a piece:", e.error && e.error.code, e.error && e.error.message); });
  }
  async function load(v) {
    const my = ++job; turn++; clear(); src = v; ready = false; live = false; parts = []; secs = []; total = 0; idx = 0;
    const [, id, part, lang] = v.split(":"), t = BYID[id], V = VX(), xl = XL_VOICE_LANGS.includes(lang) ? lang : "";
    eng = xl ? (KOKORO_XL[xlChoice(xl)] ? "natural" : "piper") : engineChoice();
    ev = xl ? xlChoice(xl) : eng === "piper" ? piperChoice() : eng === "device" ? appleChoice() : kokoroChoice();
    try {
      if (!V) throw new Error("no engine");
      const k = +part;
      let sec;
      if (xl) { const x = await loadXl(t, xl), s = x && x.sections && x.sections[k]; sec = s && { html: s.body, title: s.title }; }
      else {
        const d = await fetchSections(t);
        sec = Array.isArray(d) ? d[k] && { html: d[k].content.rendered, title: d[k].title.rendered } : d.sections[k] && { html: d.sections[k].body_en, title: d.sections[k].title_en };
      }
      if (!sec || !sec.html) throw new Error("no text");
      const paras = xl ? speechParas(sec.html, sec.title, xl) : speechParas(sec.html, sec.title).map(x => eng === "natural" ? x : { ...x, s: sayEnglish(x.s) });
      const lex = xl ? [] : await voiceLex(eng === "natural" ? "kokoro" : "piper");   // plain English respellings for Piper and the device voices
      if (my !== job) return;
      /* pieces as voice.js makes them (a sentence or two, short at first so the first is ready quickly), each mapped to its paragraph */
      parts = []; paraOf = [];
      /* Kokoro's working memory grows with the length of a piece, so its pieces stop at 300 letters (still whole
         sentences; a longer sentence is broken at a comma), the others at 400 */
      const max = eng === "natural" ? (kokoroOnGpu() ? 180 : 300) : 400;
      /* every paragraph opens with a short piece (up to 120 letters), not only the section's first: tapping a paragraph,
         Read along or a step back starts there, and a short piece is made in a fraction of the time of a 300-letter one,
         so the voice starts almost at once and makes the rest while it speaks (Curió, 15 Dec 2026: too slow to start) */
      const stop = s => /[.!?…:;]["”’)]*$/.test(s) ? s : s + ".";
      for (const x of paras) for (const pc of speechPieces(xl ? stop(x.s) : forEngine(eng, V.prepare(stop(x.s), "eng", lex)), true, max)) { parts.push(pc); paraOf.push(x.p); }
      if (!parts.length) throw new Error("no text");
    } catch (e) { if (my === job) { Neural.lastError = e.message; emit("error"); } return; }
    secs = parts.map(pc => pc.split(/\s+/).length / WPS); total = secs.reduce((a, b) => a + b, 0);
    ready = true; emit("loadedmetadata");
    gen(0);
    if (want) { want = false; play(); }
  }
  function play() {
    if (!VX()) return Promise.reject(new Error("no engine"));
    if (!ready) { want = true; unlock(); return Promise.resolve(); }
    if (!paused) return Promise.resolve();
    paused = false;
    if (live && el().src && !el().ended) el().play().catch(() => {}); else { unlock(); playAt(idx); }
    clearInterval(timer); timer = setInterval(() => { emit("timeupdate"); paint(); }, 400); emit("play");
    return Promise.resolve();
  }
  function pause() { want = false; if (paused) return; paused = true; clearInterval(timer); el().pause(); emit("pause"); }
  return {
    lastError: "",
    get media() { return live && !paused ? el() : null; },
    /* where the voice is, as text (paragraph, and piece within it), not as time: time is estimated from word counts
       until a piece has been made, so a new voice put "at the same time" landed a piece or two earlier and read them
       again. The same text always splits into the same pieces for the same engine. */
    placeAt(p, f) {   // start from the piece holding paragraph p, f of the way through its words
      if (!ready) return false; const of = parts.map((_, j) => j).filter(j => paraOf[j] === p); if (!of.length) return false;
      const ws = of.map(j => wc(parts[j])), all = ws.reduce((x, y) => x + y, 0); let acc = 0, k = 0;
      for (; k < of.length - 1; k++) { acc += ws[k]; if (f * all < acc) break; }
      this.place = { p, k }; return true;
    },
    get place() { if (!ready) return null; const p = paraOf[idx]; let k = 0; for (let j = 0; j < idx; j++) if (paraOf[j] === p) k++; return { p, k }; },
    set place(pl) {
      if (!ready || !pl) return;
      const of = parts.map((_, j) => j).filter(j => paraOf[j] === pl.p); if (!of.length) return;
      const target = of[Math.min(pl.k, of.length - 1)];
      for (const [k, p] of [...cache]) if (k !== target) drop(k, p);   // piece 0, made ahead in case, is not wanted now
      if (!paused) playAt(target); else { turn++; idx = target; live = false; next = null; for (const e of neuralEls) e.pause(); gen(target).catch(() => {}); paint(); emit("timeupdate"); }
    },
    addEventListener(ty, f) { (L[ty] || (L[ty] = [])).push(f); },
    removeEventListener(ty, f) { if (L[ty]) L[ty] = L[ty].filter(x => x !== f); },
    get src() { return src; }, set src(v) { pause(); load(String(v)); },
    get paused() { return paused; },
    get duration() { return ready ? total / rate : NaN; },
    get currentTime() { if (!ready) return 0; return (startOf(idx) + (live ? Math.min(secs[idx] || 0, (el().currentTime || 0) * made) : 0)) / rate; },
    set currentTime(s) { if (!ready) return; let x = Math.max(0, s * rate), k = 0; while (k < parts.length - 1 && x >= secs[k]) { x -= secs[k]; k++; } if (!paused) playAt(k); else { turn++; idx = k; live = false; next = null; for (const e of neuralEls) e.pause(); paint(); emit("timeupdate"); } },
    get playbackRate() { return rate; }, set playbackRate(r) {
      if (r === rate) return; rate = r; el().playbackRate = r / made; next = null;   // only until the next piece, which is made at the new speed
      for (const [k, p] of [...cache]) if (k > idx) drop(k, p);
      if (ready && !paused && live) ahead(idx);
    },
    play, pause,
    stop() { want = false; job++; turn++; const was = !paused; paused = true; clearInterval(timer); for (const e of neuralEls) { e.pause(); e.removeAttribute("src"); } live = false; clear(); src = ""; ready = false; if (typeof paintSpokenPara === "function") paintSpokenPara(null); return was; },
  };
})();
const audioEl = new Audio(); audioEl.preload = "metadata";
/* the player's audio: a recording through audioEl, or the AI voice through Speaker (src "speech:<id>:<section>") */
const audio = (() => {
  const L = {}; let on = audioEl;
  ["timeupdate", "play", "pause", "ended", "error", "loadedmetadata"].forEach(ty => [audioEl, Speaker, Neural].forEach(b => b.addEventListener(ty, e => {
    if (b === on) (L[ty] || []).slice().forEach(f => f.call(a, e)); })));
  const a = {
    addEventListener(ty, f) { (L[ty] || (L[ty] = [])).push(f); },
    removeEventListener(ty, f) { if (L[ty]) L[ty] = L[ty].filter(x => x !== f); },
    get src() { return on.src; },
    set src(v) {
      if (String(v).startsWith("speech:")) {
        const nx = neuralReady() || /:(pt|es|fr)$/.test(v) ? Neural : Speaker;
        vlog("reading", v, "with", nx === Neural ? engineChoice() : "the device voice", "(engine", engineChoice() + ", ready", neuralReady() + ", failed", neuralFailed + ")");
        if (on === audioEl) { audioEl.pause(); audioEl.removeAttribute("src"); } else if (on !== nx) on.stop();
        on = nx; nx.src = v;
      }
      else { if (on !== audioEl) on.stop(); on = audioEl; audioEl.src = v; }
    },
    get speaking() { return on !== audioEl; },
    get media() { return on === audioEl ? audioEl : on === Neural ? Neural.media : null; },   // the <audio> really sounding (none for the device voice)
    get neural() { return on === Neural; },
    get paused() { return on.paused; },
    get duration() { return on.duration; },
    get currentTime() { return on.currentTime; }, set currentTime(s) { on.currentTime = s; },
    get playbackRate() { return on.playbackRate; }, set playbackRate(r) { audioEl.playbackRate = r; Speaker.playbackRate = r; Neural.playbackRate = r; },
    get preload() { return audioEl.preload; }, set preload(v) { audioEl.preload = v; },
    play() { return on.play(); }, pause() { on.pause(); },
    load() { if (on === audioEl) audioEl.load(); },
    getAttribute(n) { return on === audioEl ? audioEl.getAttribute(n) : (n === "src" ? on.src || null : null); },
    removeAttribute(n) { if (on !== audioEl) on.stop(); audioEl.removeAttribute(n); on = audioEl; },
  };
  return a;
})();
const P = { queue: [], idx: -1, ctx: null, sleepAt: null, sleepEnd: false, sleepSec: 0, part: 0, lang: "he", fails: 0 };
const cur = () => BYID[P.queue[P.idx]];
/* Playback order (Now Playing → the order pill). Smart downloads follow it: they fetch what will actually play next. */
const PLAY_MODES = [
  ["next", "In order", "The queue in order; when it ends, a recommendation", "order"],
  ["book", "Continue the book", "After each chapter, the next one in the book; at the end of a book, the next book", "book"],
  ["shuffle", "Shuffle", "The rest of the queue in random order", "shuffle"],
  ["repeat1", "Repeat chapter", "Hear this chapter again and again", "repeat1"],
  ["repeatAll", "Repeat queue", "Back to the first chapter when the queue ends", "repeat"],
  ["repeatSec", "Repeat section", "Loop the current section, to learn it by heart (ḥazara)", "repeat1"]
];
// default: through the book, then the next book. Pearls FM (ctx "radio") always runs on through the book while it plays,
// without touching the saved order; picking an order during it (P.ownMode) ends that.
const playMode = () => (P.ctx === "radio" && !P.ownMode) ? "book" : state.prefs.playMode || "book";
function nextInOrder(t) {   // the next chapter with a recording, in book order; after a book's last chapter, the next book
  const ts = TRACKS.filter(x => x.vol === t.vol).sort((a, b) => a.n - b.n);
  const ok = x => playable(x) && !wantsEnFirst(x) && !wantsHeFirst(x);   // running on by itself never drifts into English
  for (const x of ts) if (x.n > t.n && ok(x)) return x;
  for (let i = VOLS.indexOf(t.vol) + 1; i < VOLS.length; i++) { const f = TRACKS.filter(x => x.vol === VOLS[i]).sort((a, b) => a.n - b.n).find(x => ok(x) && (offered(x) || !offered(t))); if (f) return f; }
  return null;
}
function shuffleRest() {   // keep what's playing; shuffle what comes after it, remembering the order to go back to
  if (P.idx < 0) return; P.unshuffled = P.queue.slice();
  const rest = P.queue.slice(P.idx + 1);
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  P.queue = P.queue.slice(0, P.idx + 1).concat(rest);
}
function setPlayMode(m) {
  const was = playMode(); state.prefs.playMode = m; P.ownMode = true; save.prefs();
  if (m === "shuffle" && was !== "shuffle") shuffleRest();
  if (was === "shuffle" && m !== "shuffle" && P.unshuffled) { const id = P.queue[P.idx]; P.queue = P.unshuffled; P.idx = Math.max(0, P.queue.indexOf(id)); P.unshuffled = null; }
  store.set("lastQueue", { ids: P.queue, idx: P.idx, ctx: P.ctx }); syncNP(true); smartSoon(500);
}
/* what plays after the current chapter, in this mode (for smart downloads and "Up next") */
function upcoming(n) {
  const t = cur(); if (!t) return [];
  const m = playMode(), out = [];
  if (m === "repeat1" || m === "repeatSec") return [t.id];
  if (m === "book") { let x = t; while (out.length < n && (x = nextInOrder(x))) out.push(x.id); return out; }
  for (let k = P.idx + 1; out.length < n && k < P.queue.length; k++) out.push(P.queue[k]);
  if (m === "repeatAll") for (let k = 0; out.length < n && k < P.idx; k++) out.push(P.queue[k]);
  return out;
}
/* AD8: iPhone Safari only lets speechSynthesis start from a tap, and the device voice's first piece is spoken after an await,
   outside it. So the tap itself speaks one silent, empty utterance, once per page: the real ones may start later. */
let speechUnlocked = false;
function unlockSpeech() {
  if (speechUnlocked || !canSpeak()) return; speechUnlocked = true;
  try { const u = new SpeechSynthesisUtterance(""); u.volume = 0; speechSynthesis.speak(u); } catch {}
}
/* AD9: ask the browser to keep this site's storage (progress, lists, downloaded voices). Safari deletes a site's storage after
   7 days without a visit unless it is kept or on the Home Screen. Quiet: after a voice download the reader asked for, or from an
   installed app, where browsers answer without a prompt; never on a plain visit, because Firefox would ask. */
const installedApp = () => !!(navigator.standalone || (window.matchMedia && matchMedia("(display-mode: standalone)").matches));
let keepAsked = 0;
function keepStorage(afterDownload) {
  if (keepAsked || !navigator.storage || !navigator.storage.persist || NATIVE) return;
  if (!afterDownload && !installedApp()) return;
  keepAsked = 1;
  try { navigator.storage.persisted().then(has => has || navigator.storage.persist()).catch(() => {}); } catch {}
}
function playQueue(ids, start = 0, ctx = null, part = null, ed = null) {   // part: a section (from 0) of the edition on screen, or of ed
  unlockSpeech();
  if (mustAsk(BYID[ids[start]])) { askListen(BYID[ids[start]], () => playQueue(ids, start, ctx, part, ed)); return; }   // no voice for the reading language yet, or only another language: ask first
  const first = ids[start]; ids = ids.filter(id => playable(BYID[id]));
  if (!ids.length) { toast("No recording of this yet. The text is here to read."); return; }
  if (NATIVE && !online()) {                 // offline: only what's on the phone can play
    const have = ids.filter(id => dlState(BYID[id]).s === "done" || (dlState(BYID[id]).s === "loading" && localSrc(BYID[id], 0, DL.idx[id].lang)));
    // (with Har Bracha's downloads off nothing can be on the device, so the message doesn't talk about downloads)
    if (!have.length) { toast(dlOn() ? "You're offline and these chapters aren't downloaded." : "You're offline. Reconnect to listen."); return; }
    if (BYID[first] && !have.includes(first)) { toast(dlOn() ? `You're offline and “${R(BYID[first].title)}” isn't downloaded.` : "You're offline. Reconnect to listen."); return; }
    if (have.length < ids.length) toast(`Offline: playing the ${have.length} downloaded chapter${have.length > 1 ? "s" : ""}`);
    ids = have;
  }
  start = Math.max(0, ids.indexOf(first)); P.queue = ids; P.idx = Math.max(0, Math.min(start, P.queue.length - 1)); P.ctx = ctx; P.unshuffled = null; P.ownMode = false;
  if (playMode() === "shuffle") shuffleRest();
  if (ctx && state.speedBy[ctx]) state.speed = state.speedBy[ctx];
  store.set("lastQueue", { ids: P.queue, idx: P.idx, ctx }); load(true, true);
  if (part != null && cur() && cur().id === first) {
    const k = (secMove(cur(), part + 1, ed || edShown(cur()), P.ed) || 1) - 1;
    if (k !== P.part) { P.part = Math.max(0, Math.min(k, nParts(cur()) - 1)); load(true); }
  }
}
/* a kept place ({part, ed}: the section, and the edition it was counted in) in the edition playing now */
const keptPart = (t, p) => Math.max(0, Math.min((secMove(t, (p.part || 0) + 1, p.ed || P.ed, P.ed) || 1) - 1, nParts(t) - 1));
function load(autoplay, fresh) {
  const t = cur(); if (!t) return;
  P.wants = !!autoplay; P.idleFail = false; P.pausedAt = 0;
  const p = state.plays[t.id];
  const wasEd = P.edId === t.id ? P.ed : null;
  P.lang = playLang(t); P.ed = edPlay(t, P.lang); P.edId = t.id;
  if (!fresh && wasEd && wasEd !== P.ed) P.part = (secMove(t, P.part + 1, wasEd, P.ed) || 1) - 1;   // another language: the same passage, not the same number
  if (fresh) { P.part = p && !p.done ? keptPart(t, p) : 0; P.fails = 0; P.fin = null; }
  if (fresh) { const L = state.lists.later.find(x => x.id === t.id), k = L && L.part ? keptPart(t, L) : 0; if (k && (!p || p.done || keptPart(t, p) < k)) P.part = k; }
  audio.src = srcFor(t, P.part, P.lang); audio.playbackRate = state.speed;
  if (fresh) smartSoon(2500);
  const dz = P.dozed && P.dozed.id === t.id && P.dozed.part === P.part && (!P.dozed.ed || P.dozed.ed === P.ed) ? P.dozed.to : null;
  const resumeAt = dz != null ? dz : fresh && p && !p.done && p.part === P.part && (!p.ed || p.ed === P.ed) ? p.pos : 0;
  audio.addEventListener("loadedmetadata", function once() {
    audio.removeEventListener("loadedmetadata", once);
    if (resumeAt > 5 && resumeAt < audio.duration - 5) audio.currentTime = resumeAt;
    const sk = P.seekTo; if (sk && sk.id === t.id && sk.part === P.part) { P.seekTo = null; if (sk.t < audio.duration) audio.currentTime = sk.t; }
    audio.playbackRate = state.speed; levelWant();
  });
  /* the next chapter, a changed language or a removed voice can land here on its own: another language never starts by itself */
  if (autoplay && mustAsk(t)) { autoplay = P.wants = false; audio.pause(); toast("Paused: press play to choose how to listen to this chapter."); }
  if (autoplay) { stopTrial(); audio.play().catch(() => {}); }
  mediaSession(t); renderMini(); refreshPlaying(); syncNP(); pushMedia();
}
function playLang(t) {                        // the language a chapter plays in; offline, whatever was downloaded
  const want = listenLang(t), e = DL.idx[t.id];
  return e && e.lang !== want && !online() && localSrc(t, 0, e.lang) ? e.lang : want;
}
function toggle() { if (!cur()) return; audio.paused ? resume() : audio.pause(); }
/* Play from paused. A queue restored at start (or by sync) that failed to load is loaded again now, with the fallbacks
   and skips that only make sense once the reader has asked for sound. */
function resume() {
  stopTrial(); unlockSpeech();
  if (mustAsk(cur())) { if (!document.hidden) askListen(cur(), resume); return; }   // a place kept from before: the same question as playQueue (on the lock screen it waits)
  if (P.idleFail) { load(true); return; }
  if (betweenMode() !== "off") actxWarm();
  stepBack();
  P.wants = true; audio.play().catch(() => {});
}
function nextTrack(skipped) {
  const t = cur(); if (t && skipped && audio.currentTime < 60 && P.part === 0) { state.skips[t.id] = (state.skips[t.id] || 0) + 1; save.skips(); }
  const m = playMode();
  if (m === "book" && t) {   // the next chapter of this book comes next, whatever the queue holds
    const nx = nextInOrder(t);
    if (nx) { if (nx.vol !== t.vol) toast(`Next book: ${R(nx.vol.title)}`); if (P.queue[P.idx + 1] !== nx.id) P.queue.splice(P.idx + 1, 0, nx.id); P.idx++; store.set("lastQueue", { ids: P.queue, idx: P.idx, ctx: P.ctx }); load(true, true); return; }
  }
  if (m === "repeatAll" && P.idx >= P.queue.length - 1 && P.queue.length) { P.idx = 0; store.set("lastQueue", { ids: P.queue, idx: P.idx, ctx: P.ctx }); load(true, true); toast("From the top"); return; }
  const ahead = P.queue.findIndex((id, i) => i > P.idx && playable(BYID[id]) && !mustAsk(BYID[id]));   // a chapter only in another language is passed over
  if (P.idx < P.queue.length - 1) { P.idx = ahead > 0 ? ahead : P.idx + 1; store.set("lastQueue", { ids: P.queue, idx: P.idx, ctx: P.ctx }); load(true, true); }
  else { // queue ran out: keep going with a recommendation (like radio)
    const r = recommend(1, { exclude: new Set(P.queue) })[0];
    if (r) { P.queue.push(r.t.id); P.idx++; load(true, true); toast(`Up next: ${R(r.t.title)}`); } else audio.pause();
  }
}
function next(skipped) {           // next section, then next chapter
  const t = cur(); if (!t) return;
  if (P.part < nParts(t) - 1) { P.part++; P.fails = 0; load(true); }
  else if (playMode() === "repeat1" && !skipped) { P.part = 0; P.fails = 0; P.fin = null; load(true); }
  else nextTrack(skipped);
}
function prev() {
  if (audio.currentTime > 5) { audio.currentTime = 0; return; }
  if (P.part > 0) { P.part--; load(true); return; }
  if (P.idx > 0) { P.idx--; const t = cur(); P.part = nParts(t) - 1; load(true); } else audio.currentTime = 0;
}
let tick = 0;
audio.addEventListener("timeupdate", () => {
  const t = cur(); if (!t) return;
  if (!(audio.duration > 0)) { updateProgress(); return; }   // nothing loaded yet: a 0 here would overwrite the saved (or synced) place
  const p = state.plays[t.id] || (state.plays[t.id] = { sec: 0, pos: 0, part: 0, done: false, n: 0, last: Date.now() });
  const now = Date.now();
  if (!audio.paused && p._t) { const dt = Math.min(2, (now - p._t) / 1000); p.sec += dt * state.speed; if (tick % 8 === 0) logDay(dt * 8 / 60); }
  p._t = now; p.pos = audio.currentTime; p.part = P.part; p.ed = P.ed; p.last = now;
  if (P.part === nParts(t) - 1 && audio.duration && audio.currentTime / audio.duration > .92 && P.fin !== t.id) {
    P.fin = t.id; if (!p.done) { p.done = true; p.n = (p.n || 0) + 1; } else p.n = (p.n || 0) + 1;
    logDay(0, t.id); studied(t.id); smartSoon(5000); }
  if (++tick % 8 === 0) { save.plays(); keepStorage(false); }
  if (tick % 4 === 0) positionState();
  updateProgress();
});
/* Follow along for Har Bracha's own English recordings: where a chapter has word timings (www/align/BB-CC.js, made by
   tools/align/align_ph.py with a free, local forced aligner), the sentence being read is marked as it is for the AI
   voice. Elsewhere the recording shows only the section playing. */
const ALIGN = {}; let alignIdx = null;
window.PEARLS_ALIGN_LOAD = (id, d) => { ALIGN[id] = d; };
/* A missing timings file is asked for once per chapter per visit (AD4, 20 Dec 2026): ALIGN[id] = false means "asked, not there",
   and the estimate is used. Before, every timeupdate asked again, about four times a second. */
function alignWant(id) {
  if (ALIGN[id] || ALIGN[id] === 0 || ALIGN[id] === false) return;
  const go = () => {
    if (!alignIdx || !alignIdx.includes(id)) return; ALIGN[id] = 0;
    const s = document.createElement("script"); s.src = `align/${id}.js`;
    s.onload = () => s.remove(); s.onerror = () => { s.remove(); if (ALIGN[id] === 0) ALIGN[id] = false; };
    document.head.appendChild(s);
  };
  if (alignIdx) return go();
  if (alignIdx === false) return;
  alignIdx = false; const s = document.createElement("script"); s.src = "align/index.js";
  s.onload = () => { alignIdx = window.PEARLS_ALIGNED || []; s.remove(); go(); }; s.onerror = () => { alignIdx = []; s.remove(); }; document.head.appendChild(s);
}
/* Sections whose timings do not fit their recording (the aligner's own confidence under 0.2: 02-08, parts of 05-03 and 05-08;
   window.PEARLS_ALIGN_DOUBT, in align/index.js, listed in docs/align-doubtful.md for someone to listen to). The timings stay in
   the files; the app does not use them there, and the even estimate marks the place instead of a confident wrong word. */
const alignDoubt = (id, sec) => { const d = window.PEARLS_ALIGN_DOUBT && window.PEARLS_ALIGN_DOUBT[id]; return !!(d && d.includes(+sec)); };
const alignSec = (id, sec) => (ALIGN[id] && !alignDoubt(id, sec)) ? ALIGN[id][sec] : null;
function alignAt(id, sec, time) {   // [paragraph, fraction of its tokens said, token index, token count] at this time, or null
  const d = alignSec(id, sec); if (!d) return null;
  const cs = time * 100; let hit = null;
  for (const [p, ts] of d) { if (ts[0] <= cs + 30) hit = [p, ts]; else break; }
  if (!hit) return null;
  const [p, ts] = hit; let k = 0; while (k < ts.length - 1 && ts[k + 1] <= cs + 30) k++;
  return [p, (k + .5) / ts.length, k, ts.length];
}
/* The timings count every whitespace token of a paragraph, references included; the sentence band counts only spoken words
   (references and [bracketed] asides left out). So the token the recording is on is turned into a fraction of SPOKEN words
   here, with the same masking sentenceRanges uses, or the band drifts ahead of or behind the voice (AD2). */
function tokenFrac(p, k, fallback) {
  const t = cur(), box = nowBody(t), npb = $("#npText"), body = box || (npb && npb.querySelector(".en-body"));
  const el = body && blocksIn(body)[p]; if (!el) return fallback;
  let text = ""; const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest("sup, .fn, .footnotes") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
  for (let n; (n = tw.nextNode());) text += n.data;
  const blank = m => " ".repeat(m.length), masked = text.replace(/\([^()]*\d[^()]*\)/g, blank).replace(/\[[^\]]*\]/g, blank);
  const wordRe = /[\p{L}\p{N}]+/gu, isSpoken = x => !/[֐-׿]/.test(x), count = str => (str.match(wordRe) || []).filter(isSpoken).length;
  const toks = [...text.matchAll(/\S+/g)]; if (!toks.length) return fallback;
  const m = toks[Math.min(k, toks.length - 1)], total = count(masked); if (!total) return fallback;
  const before = count(masked.slice(0, m.index)), own = count(masked.slice(m.index, m.index + m[0].length));
  return Math.min(.999, Math.max(0, (own ? before + .5 : before - .5) / total));
}
audio.addEventListener("timeupdate", () => {
  const t = cur(); if (!t || audio.speaking || P.lang !== "en" || followMode() === "off") return;
  alignWant(t.id);
  const al = alignAt(t.id, P.part + 1, audio.currentTime);
  const a = al ? [al[0], tokenFrac(al[0], al[2], al[1])] : (ALIGN[t.id] === 0 ? null : estimateAt(audio.currentTime, audio.duration));
  if (a) paintSpokenPara(a[0], a[1]);
});
audio.addEventListener("play", () => { if (cur()) { const p = state.plays[cur().id]; if (p) p._t = Date.now(); } bedtimeCheck(); renderMini(); refreshPlaying(); syncNP(); pushMedia(); });
audio.addEventListener("pause", () => { P.pausedAt = Date.now(); if (document.getElementById("stillBar")) { stillBar(false); setVol(1); } renderMini(); refreshPlaying(); syncNP(); save.plays(); pushMedia(); });
/* Headphones (Android app). The shell calls PEARLS_MEDIA("noisy") when the audio output is about to switch to the
   phone's speaker (Bluetooth earbuds disconnected, wired headphones unplugged), and "play"/"pause"/"next"/"prev" for
   earbud buttons and in-ear detection. Pausing on disconnect is a setting (Settings → Pause when headphones disconnect). */
window.PEARLS_MEDIA = cmd => {
  if (cmd === "noisy") {
    if (state.prefs.unplugPause !== false && !audio.paused) { audio.pause(); toast("Paused: headphones disconnected"); }
  } else if (cmd === "pause") audio.pause();
  else if (cmd === "play") { if (cur()) resume(); }
  else if (cmd === "next") { if (cur()) next(true); }
  else if (cmd === "prev") { if (cur()) prev(); }
};
function pushMedia() {                         // tell Android what's playing, so earbud buttons come to Pearls
  const N = window.PearlsNative; if (!N || typeof N.mediaState !== "function") return;
  const t = cur();
  try { N.mediaState(JSON.stringify(t ? { playing: !audio.paused, title: R(t.title), artist: `Peninei Halakha · ${R(t.vol.short)} · ${uiT("Rabbi Eliezer Melamed, Yeshivat Har Bracha")}`,
    pos: Math.round((audio.currentTime || 0) * 1000), speed: state.speed || 1 } : { playing: false })); } catch {}
}
audio.addEventListener("ended", () => {
  const t = cur(); if (!t) return;
  { const n = nowSec(t); if (n) keepPearl(t, n, "heard"); }
  if (P.sleepEnd && P.part >= nParts(t) - 1) { P.sleepEnd = false; toast("Sleep timer: stopped after the chapter"); renderMini(); return; }
  if (P.sleepSec && !--P.sleepSec) { if (P.part < nParts(t) - 1) { P.part++; load(false); } toast("Sleep timer: stopped after the section"); renderMini(); return; }
  if (playMode() === "repeatSec") { audio.currentTime = 0; audio.play().catch(() => {}); return; }
  next(false); betweenCue();
});
/* ---------- Listening extras (17 Dec 2026; Curió picked all eleven ideas borrowed from other listening apps) ----------
   The sleep timer fades out and can be extended with a tap (or a shake), can stop after 2 or 3 sections, starts by
   itself at bedtime and (on hold, FEATURES.sunStop) stops before sunset on Fridays; after the timer, Play starts from the paragraph where you
   fell asleep; after an ordinary pause it steps back a few seconds. Skip lengths are a choice. Car mode, a chime
   between sections, even volume and shorter pauses for Har Bracha's recordings (worked out on the device while
   playing; the recording itself is untouched), and Save this moment. Everything here stays on the device. */
const FADE_MS = 30000, EXTEND_MIN = 10;
let fadeVol = 1;
const skipB = () => +state.prefs.skipBack || 15, skipF = () => +state.prefs.skipFwd || 30;
function skipIc(d) { const n = d === "b" ? skipB() : skipF(); return (d === "b" ? I.back15 : I.fwd30).replace(/>(15|30)<\/text>/, `>${n}</text>`); }
function setVol(v) {   // the fade times even volume, on whatever is sounding now
  fadeVol = v; const m = audio.media; if (m) try { m.volume = Math.max(0, Math.min(1, v * evenVol())); } catch {}
}
function sleepSet(m, auto) {
  P.sleepAt = null; P.sleepEnd = false; P.sleepSec = 0; setVol(1); stillBar(false);
  if (m === "end") P.sleepEnd = true; else if (/^s\d$/.test(m)) P.sleepSec = +m[1]; else if (m !== "off") P.sleepAt = Date.now() + m * 60000;
  const say = m === "off" ? "Sleep timer off" : P.sleepAt ? `Pauses in ${m} minutes` : sleepLabel();
  toast(auto ? `Bedtime: ${say.charAt(0).toLowerCase() + say.slice(1)}. Tap the moon to change it.` : say);
  syncNP(true); renderMini();
}
function sleepTick() {
  if (!P.sleepAt) return;
  const left = P.sleepAt - Date.now();
  if (left <= 0) { sleepStop(); return; }
  if (audio.paused) return;
  if (left <= FADE_MS) { setVol(Math.max(.08, left / FADE_MS)); stillBar(true); }
  else if (fadeVol < 1) { setVol(1); stillBar(false); }
}
function sleepStop() {   // the minutes ran out: pause, and remember the paragraph to start from next time
  P.sleepAt = null; stillBar(false);
  const t = cur(), was = !audio.paused;
  if (t && was) { audio.pause(); markDozed(t); }
  setVol(1);
  if (was) toast("Sleep timer: paused. Play starts again from the beginning of that paragraph.");
  renderMini(); syncNP(true);
}
function sleepExtend() { P.sleepAt = Date.now() + EXTEND_MIN * 60000; setVol(1); stillBar(false); toast(`${EXTEND_MIN} more minutes`); renderMini(); syncNP(true); }
function sleepDialog() {
  const o = (m, label, ic = I.moon) => `<button class="opt" data-m="${m}">${ic}<b>${label}</b></button>`;
  dialog(`<h3>Sleep timer</h3>${[10, 20, 30, 45, 60].map(m => o(m, `${m} minutes`)).join("")}
    ${o("s1", "End of this section")}${o("s2", "After 2 sections")}${o("s3", "After 3 sections")}${o("end", "End of this chapter")}${sleepOn() ? o("off", "Turn off", I.x) : ""}
    <p class="note">A timer in minutes fades the sound over its last 30 seconds; tap the screen then for ${EXTEND_MIN} more minutes. Next time, Play starts again from the paragraph you were hearing.</p>
    <p class="note">${FEATURES.sunStop ? "A sleep timer that starts by itself at bedtime, and a stop before sunset on Fridays: Settings → Listening." : "A sleep timer that starts by itself at bedtime: Settings → Listening."}</p>`, (s, close) => {
    s.querySelectorAll("[data-m]").forEach(b => b.onclick = () => { close(); sleepSet(b.dataset.m); });
  });
}
const touchy = () => matchMedia("(pointer: coarse)").matches;
let stillRelease = null;
function stillBar(on) {   // the last 30 seconds: one big target, as a half-asleep listener needs
  let b = document.getElementById("stillBar");
  if (!on) { if (b) b.remove(); if (stillRelease) { const r = stillRelease; stillRelease = null; r(); } motionOff(); return; }
  if (b) return;
  b = document.createElement("div"); b.id = "stillBar"; b.className = "stillov"; b.setAttribute("role", "alertdialog"); b.setAttribute("aria-modal", "true"); b.setAttribute("aria-label", "Still listening?");
  b.innerHTML = `<button class="still-go" type="button">${I.moon}<b>Still listening?</b><span>Tap anywhere for ${EXTEND_MIN} more minutes${touchy() && typeof DeviceMotionEvent !== "undefined" && state.prefs.shake !== false ? `, or shake your ${DEVICE}` : ""}.</span></button>
    <button class="still-stop" type="button">Stop now</button>`;
  b.querySelector(".still-go").onclick = sleepExtend; b.querySelector(".still-stop").onclick = sleepStop;
  document.body.appendChild(b); stillRelease = holdFocus(b, { start: ".still-go" }); motionOn();
}
let motionH = null;
function motionOn() {
  if (motionH || typeof DeviceMotionEvent === "undefined" || !touchy() || state.prefs.shake === false) return; let last = 0;
  motionH = e => { const a = e.acceleration; if (!a) return; if (Math.hypot(a.x || 0, a.y || 0, a.z || 0) > 12 && Date.now() - last > 1500) { last = Date.now(); sleepExtend(); } };
  addEventListener("devicemotion", motionH);
}
function motionOff() { if (motionH) removeEventListener("devicemotion", motionH); motionH = null; }
setInterval(sleepTick, 250);

/* Where you dozed off: the start of the paragraph being read (from the recording's word timings, where it has
   them), else 45 seconds back. Kept on the device, so it survives closing Pearls. */
P.dozed = (() => { try { return JSON.parse(localStorage.getItem("pearls:dozed")); } catch { return null; } })();
function paraStartAt(t, at) {
  if (P.lang !== "en" || audio.speaking) return null;
  const d = ALIGN[t.id] && ALIGN[t.id][P.part + 1]; if (!d) return null;
  let s = null; for (const [, ts] of d) { if (ts[0] / 100 <= at + .3) s = ts[0] / 100; else break; }
  return s;
}
function markDozed(t) {
  const at = audio.currentTime || 0, s = paraStartAt(t, at);
  P.dozed = { id: t.id, part: P.part, ed: P.ed, to: Math.max(0, s != null ? s : at - 45) };
  try { localStorage.setItem("pearls:dozed", JSON.stringify(P.dozed)); } catch {}
}
function stepBack() {   // on Play: back to the dozed paragraph, or a little back after a pause
  const t = cur(), d = P.dozed;
  if (d) { P.dozed = null; try { localStorage.removeItem("pearls:dozed"); } catch {} }
  if (t && d && d.id === t.id && d.part === P.part && (!d.ed || d.ed === P.ed)) { audio.currentTime = d.to; P.pausedAt = 0; toast("From the beginning of the paragraph where you fell asleep"); return; }
  const gap = P.pausedAt ? Date.now() - P.pausedAt : 0; P.pausedAt = 0;
  if (state.prefs.backAfterPause === false || gap < 1500 || !(audio.currentTime > 4)) return;
  audio.currentTime = Math.max(0, audio.currentTime - (gap > 60000 ? 10 : 3));
}

/* Bedtime: from the chosen time until 5 in the morning, Play starts the chosen sleep timer, once a night. */
const BED_OPTS = [["20", "20 minutes"], ["30", "30 minutes"], ["45", "45 minutes"], ["s1", "End of the section"], ["end", "End of the chapter"]];
function bedtimeCheck() {
  const b = state.prefs.bedtime; if (!b || !b.on || sleepOn()) return;
  const now = new Date(), [h, mi] = String(b.at || "22:00").split(":").map(Number), mins = now.getHours() * 60 + now.getMinutes(), from = h * 60 + (mi || 0);
  const inWin = from >= 300 ? (mins >= from || mins < 300) : (mins >= from && mins < 300); if (!inWin) return;
  const night = new Date(now - 5 * 3600e3).toDateString(); if (P.bedNight === night) return;
  P.bedNight = night; sleepSet(b.m || "30", true);
}

/* Fridays: stop a chosen number of minutes before sunset. No location is ever asked for (Curió, 20 Dec 2026): the reader
   picks a city from a list that ships with the app (cities.js, loaded only when the picker opens), with Popular, Recent
   and Favorites. Sunset comes from KosherJava's NOAA calculator (kosher-zmanim, loaded only when this is on), at sea
   level, in the city's own time zone, worked out on the device with no network. Only the city name, its rounded
   coordinates and its time zone are kept, in `pearls:sunPlace`, on this device only (never synced). No candle-lighting
   time is shown or implied: only sunset, and the number of minutes before it is the reader's own. */
const SUNP = (() => { try { const o = JSON.parse(localStorage.getItem("pearls:sunPlace")); return o && typeof o === "object" ? o : {}; } catch { return {}; } })();
SUNP.fav = Array.isArray(SUNP.fav) ? SUNP.fav : []; SUNP.recent = Array.isArray(SUNP.recent) ? SUNP.recent : [];
try { localStorage.removeItem("pearls:sunLoc"); } catch {}   // an earlier test version kept the device's own location: it is removed
const sunSave = () => { try { localStorage.setItem("pearls:sunPlace", JSON.stringify({ city: SUNP.city || null, fav: SUNP.fav, recent: SUNP.recent })); } catch {} };
const SUN = { loc: SUNP.city || null, kz: null, day: "", at: 0 };
let sunOther = false;
const SUN_MIN = [14, 18, 40], SUN_LO = 5, SUN_HI = 120;
const sunKey = c => c.lat + "," + c.lon;
function kzLoad() {
  return SUN.kz || (SUN.kz = new Promise((ok, no) => {
    if (window.KosherZmanim) return ok(window.KosherZmanim);
    const s = document.createElement("script"); s.src = "kosher-zmanim-0.9.0.min.js";
    s.onload = () => window.KosherZmanim ? ok(window.KosherZmanim) : no(new Error("no calculator")); s.onerror = () => { SUN.kz = null; no(new Error("not loaded")); };
    document.head.appendChild(s);
  }));
}
/* the date and weekday in the city itself (0 = Sunday), which is not always the device's */
function cityDay(z, at) {
  try {
    const p = {}; new Intl.DateTimeFormat("en-US", { timeZone: z, year: "numeric", month: "numeric", day: "numeric", weekday: "short" }).formatToParts(at == null ? new Date() : new Date(at)).forEach(x => p[x.type] = x.value);
    return { y: +p.year, m: +p.month, d: +p.day, wd: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday) };
  } catch { const d = new Date(at == null ? Date.now() : at); return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate(), wd: d.getDay() }; }
}
/* sunset in a city on a given calendar day: milliseconds, or 0 when there is none (polar summer) */
async function sunsetOn(c, day) {
  const KZ = await kzLoad(), tz = c.z || "UTC";
  const k = new KZ.ComplexZmanimCalendar(new KZ.GeoLocation(c.n || "city", c.lat, c.lon, 0, tz));
  k.setDate(KZ.Luxon.DateTime.fromObject({ year: day.y, month: day.m, day: day.d }, { zone: tz }));
  const s = k.getSeaLevelSunset(), ms = s ? (typeof s.toMillis === "function" ? s.toMillis() : +s) : 0;
  return isFinite(ms) ? ms : 0;
}
async function sunsetToday() {
  if (!SUN.loc) return 0;
  const day = cityDay(SUN.loc.z), key = SUN.loc.z + day.y + "-" + day.m + "-" + day.d + sunKey(SUN.loc); if (SUN.day === key) return SUN.at;
  const at = await sunsetOn(SUN.loc, day); SUN.day = key; SUN.at = at; return at;
}
/* the coming Friday's sunset in the chosen city (today, if it is Friday there), for the line under the city */
async function sunsetNextFriday() {
  const c = SUN.loc; if (!c) return 0;
  const now = Date.now(), wd = cityDay(c.z, now).wd; let n = (5 - wd + 7) % 7, at = 0;
  for (let i = 0; i < 2; i++, n += 7) { at = await sunsetOn(c, cityDay(c.z, now + n * 864e5)); if (at > now - 3600e3) break; }
  return at;
}
const hhmm = (ms, z) => { try { return new Date(ms).toLocaleTimeString(uiTime(), { hour: "2-digit", minute: "2-digit", timeZone: z || undefined }); } catch { return new Date(ms).toLocaleTimeString(uiTime(), { hour: "2-digit", minute: "2-digit" }); } };
const sunMinWords = m => m === 60 ? "an hour" : m + " minutes";
function fridayCheck() {
  if (!FEATURES.sunStop) return;
  const m = +state.prefs.sunStop || 0;
  if (!m || audio.paused || !SUN.loc) return;
  const day = cityDay(SUN.loc.z), today = day.y + "-" + day.m + "-" + day.d;
  if (day.wd !== 5 || P.sunDone === today) return;
  sunsetToday().then(at => {
    if (!at || audio.paused || P.sunDone === today) return; const now = Date.now();
    if (now >= at - m * 60000 && now < at + 4 * 3600e3) { P.sunDone = today; audio.pause(); toast(`Paused ${sunMinWords(m)} before sunset (${hhmm(at, SUN.loc.z)}). Shabbat shalom.`); }
  }).catch(() => {});
}
setInterval(fridayCheck, 20000);

/* the city list: ["name|CC|lat|lon|zone|people", …] from cities.js, with a plain-letter copy of each name to search */
/* Popular cities (agreed with Curió, 20 Dec 2026): about 8, Jerusalem and Har Bracha first, then the cities of the reader's own
   language, then Israel's, then the English ones. Search finds every other city. */
const POP_IL = [["Jerusalem", "IL"], ["Har Bracha", "IL"], ["Tel Aviv", "IL"], ["Bnei Brak", "IL"], ["Haifa", "IL"], ["Bet Shemesh", "IL"], ["Netanya", "IL"]];
const POP_BY = {
  en: [["New York City", "US"], ["Los Angeles", "US"], ["Miami", "US"], ["Toronto", "CA"], ["London", "GB"], ["Manchester", "GB"], ["Melbourne", "AU"], ["Johannesburg", "ZA"]],
  fr: [["Paris", "FR"], ["Marseille", "FR"], ["Lyon", "FR"], ["Strasbourg", "FR"], ["Nice", "FR"], ["Montréal", "CA"], ["Brussels", "BE"], ["Genève", "CH"], ["Bordeaux", "FR"]],
  es: [["Buenos Aires", "AR"], ["Mexico City", "MX"], ["Madrid", "ES"], ["Barcelona", "ES"], ["Panamá", "PA"], ["Santiago", "CL"], ["Montevideo", "UY"]],
  pt: [["São Paulo", "BR"], ["Rio de Janeiro", "BR"], ["Porto Alegre", "BR"], ["Lisbon", "PT"], ["Porto", "PT"], ["Belém", "BR"], ["Recife", "BR"], ["Belmonte", "PT"], ["Viana do Castelo", "PT"]],
  he: []
};
const CITY_EG = { en: "Jerusalem, London, New York…", es: "Buenos Aires, Madrid, Jerusalén…", pt: "São Paulo, Lisboa, Jerusalém…", fr: "Paris, Genève, Jérusalem…", he: "ירושלים, תל אביב, חיפה…" };
const cityEg = () => CITY_EG[uiLang()] || CITY_EG.en;
const POP_N = 8;   // at least this many; a language with more cities of its own shows them all
function popularList() {
  const l = uiLang(), own = POP_BY[l] || [], seen = {};
  const mine = l === "he" ? POP_IL : POP_IL.slice(0, 2).concat(own, POP_IL.slice(2), POP_BY.en);
  return mine.filter(x => { const k = x.join(); if (seen[k]) return false; return seen[k] = true; }).slice(0, Math.max(POP_N, 2 + own.length));
}
/* spellings people type that GeoNames writes another way */
const CITY_ALIAS = { "Jerusalem": "ירושלים Yerushalayim", "Har Bracha": "הר ברכה Har Brakha Har Berakha", "Tel Aviv": "תל אביב", "Bnei Brak": "בני ברק", "Haifa": "חיפה", "Netanya": "נתניה", "Bet Shemesh": "בית שמש Beit Shemesh", "Petah Tiqwa": "Petah Tikva", "Rishon LeZiyyon": "Rishon LeZion", "Beersheba": "Beer Sheva Be'er Sheva", "Bet Shemesh": "Beit Shemesh", "Holon": "Holon", "Rehovot": "Rehovot", "Modi’in Makkabbim Re’ut": "Modiin Modi'in", "Modiin Ilit": "Modi'in Illit", "Jaffa": "Yafo", "Acre": "Akko", "New York City": "NYC New York", "Kyiv": "Kiev", "Mumbai": "Bombay", "Zürich": "Zurich", "Antwerpen": "Antwerp", "Montréal": "Montreal", "Genève": "Geneva Geneve" };
let CITIES = null;
const plain = t => String(t).normalize("NFD").replace(/[\u0300-\u036f\u1ab0-\u1aff\u20d0-\u20ff]/g, "").replace(/[’‘'`\u02bb\u02bc]/g, "").replace(/\bqiryat\b/gi, "kiryat").toLowerCase();
const cityOf = r => ({ n: r[0], cc: r[1], lat: +r[2], lon: +r[3], z: CITIES.z[+r[4]], pop: +r[5] });
function citiesLoad() {
  return (CITIES ? Promise.resolve(CITIES) : (window.PEARLS_LAZY ? PEARLS_LAZY.need("cities") : Promise.resolve()).then(() => {
    const D = window.PEARLS_CITIES; if (!D) throw new Error("no cities");
    CITIES = { z: D.z, rows: D.c.split("\n").map(l => l.split("|")) };
    CITIES.find = CITIES.rows.map(r => plain(r[0] + " " + (CITY_ALIAS[r[0]] || "") + " " + r[1]));
    return CITIES;
  }));
}
const regionName = cc => { try { return new Intl.DisplayNames([uiLoc()], { type: "region" }).of(cc) || cc; } catch { return cc; } };
const CITY_HE = { Jerusalem: "ירושלים", "Har Bracha": "הר ברכה", "Tel Aviv": "תל אביב", "Bnei Brak": "בני ברק", Haifa: "חיפה", "Bet Shemesh": "בית שמש", Netanya: "נתניה" };   // Hebrew readers see these in Hebrew
const cityName = c => (uiLang() === "he" && c.cc === "IL" && CITY_HE[c.n]) || c.n;
const cityLabel = c => c ? cityName(c) + ", " + regionName(c.cc) : "";
function citySearch(q) {
  const t = plain(q).trim().split(/\s+/).filter(Boolean); if (!t.length) return [];
  const out = [];
  CITIES.find.forEach((f, i) => {
    let sc = 0; for (const w of t) { const at = f.indexOf(w); if (at < 0) { sc = -1; break; } sc += (at === 0 || f[at - 1] === " ") ? 2 : 1; }
    if (sc >= 0) out.push([sc, i]);
  });
  out.sort((a, b) => b[0] - a[0] || +CITIES.rows[b[1]][5] - +CITIES.rows[a[1]][5]);
  return out.slice(0, 40).map(x => cityOf(CITIES.rows[x[1]]));
}
function cityPopular() {
  return popularList().map(([n, cc]) => CITIES.rows.find(r => r[0] === n && r[1] === cc)).filter(Boolean).map(cityOf);
}
function cityPick(c) {
  const k = sunKey(c); SUNP.city = SUN.loc = { n: c.n, cc: c.cc, lat: c.lat, lon: c.lon, z: c.z }; SUN.day = "";
  SUNP.recent = [SUNP.city].concat(SUNP.recent.filter(x => sunKey(x) !== k)).slice(0, 6); sunSave();
}
function cityFavToggle(c) {
  const k = sunKey(c), had = SUNP.fav.some(x => sunKey(x) === k);
  SUNP.fav = had ? SUNP.fav.filter(x => sunKey(x) !== k) : SUNP.fav.concat([{ n: c.n, cc: c.cc, lat: c.lat, lon: c.lon, z: c.z }]); sunSave(); return !had;
}
function cityDialog(onPick) {
  if (document.getElementById("cityList")) return;
  dialog(`<h3>Choose a city</h3>
    <div class="field"><label for="cityQ">Search for a city</label><input id="cityQ" type="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${cityEg()}"></div>
    <p class="note" style="margin:0 0 8px">Sunset is worked out on your device from the city you choose.</p>
    <div id="cityList" class="citylist" aria-live="polite"></div>
    <div style="display:flex;justify-content:flex-end;margin-top:10px"><button class="btn line" data-x>Close</button></div>`, (s, close) => {
    const q = $("#cityQ", s), list = $("#cityList", s); $("[data-x]", s).onclick = close; setTimeout(() => q.focus(), 50);
    const row = c => { const fav = SUNP.fav.some(x => sunKey(x) === sunKey(c));
      return `<div class="cityrow"><button class="opt" data-pick="${esc(sunKey(c))}"><span style="flex:1"><b>${esc(cityName(c))}</b><br><span class="note">${esc(regionName(c.cc))}</span></span></button>
        <button class="iconbtn cityfav" data-fav="${esc(sunKey(c))}" aria-pressed="${fav}" aria-label="${fav ? "Remove from favorites" : "Add to favorites"}">${fav ? "★" : "☆"}</button></div>`; };
    const sect = (title, cs) => cs.length ? `<h4 class="citysec">${title}</h4>${cs.map(row).join("")}` : "";
    let shown = [];
    const draw = () => {
      const v = q.value.trim();
      if (v) { const r = citySearch(v); shown = r; list.innerHTML = r.length ? r.map(row).join("") : `<p class="note">No city matches “${esc(v)}”. Try another spelling, or a bigger city nearby.</p>`; }
      else { const pop = cityPopular(); shown = SUNP.fav.concat(SUNP.recent, pop); list.innerHTML = sect("Favorites", SUNP.fav) + sect("Recent", SUNP.recent) + sect("Popular", pop) ; }
    };
    list.innerHTML = `<p class="note">Loading the cities…</p>`;
    citiesLoad().then(draw, () => { list.innerHTML = `<p class="note">The city list couldn’t be loaded. Check your connection and try again.</p>`; });
    q.oninput = () => { if (CITIES) draw(); };
    list.onclick = e => {
      const f = e.target.closest("[data-fav]"), p = e.target.closest("[data-pick]");
      if (f) { const c = shown.find(x => sunKey(x) === f.dataset.fav) || SUNP.fav.find(x => sunKey(x) === f.dataset.fav); if (c) { const was = $("[data-pick]:focus,[data-fav]:focus", list); cityFavToggle(c); draw(); const again = list.querySelector(`[data-fav="${CSS.escape(f.dataset.fav)}"]`); if (again) again.focus(); } return; }
      if (p) { const c = shown.find(x => sunKey(x) === p.dataset.pick); if (c) { cityPick(c); close(); onPick && onPick(c); } }
    };
  });
}

/* Car mode: three big buttons and nothing else. The screen stays on while it is open, where the browser allows. */
let wake = null;
let carRelease = null;
function carMode(on) {
  let el = document.getElementById("carmode");
  if (!on) { if (el) el.remove(); if (carRelease) { const r = carRelease; carRelease = null; r(); } try { if (wake) wake.release(); } catch {} wake = null; return; }
  if (!cur()) return;
  if (!el) { el = document.createElement("div"); el.id = "carmode"; el.className = "carmode"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Car mode"); document.body.appendChild(el);
    paintCar(); carRelease = holdFocus(el, { start: ".car-play", onEscape: () => carMode(false) }); }
  else paintCar();
  try { if (navigator.wakeLock) navigator.wakeLock.request("screen").then(w => { wake = w; }).catch(() => {}); } catch {}
}
function paintCar() {
  const el = document.getElementById("carmode"), t = cur(); if (!el) return; if (!t) { carMode(false); return; }
  const st = nowTitle(t);
  keepFocusIn(el, () => el.innerHTML = `<div class="car-h"><div class="car-t"><b>${esc(R(t.title))}</b><span>Section ${P.part + 1} of ${nParts(t)}${st ? ` · ${esc(st)}` : ""}</span></div><button class="car-x" data-act="carclose">Close</button></div>
    <div class="car-b"><button data-act="b15">${skipIc("b")}<span>Back ${skipB()} s</span></button>
      <button class="car-play" data-act="toggle" aria-label="${audio.paused ? "Play" : "Pause"}">${audio.paused ? I.play : I.pause}<span>${audio.paused ? "Play" : "Pause"}</span></button>
      <button data-act="next" aria-label="Next section">${I.next}<span>Next section</span></button></div>
    <div class="car-f">${playCredit(t)}</div>`, ".car-play");
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && document.getElementById("carmode") && !wake) carMode(true); });

/* Between sections: a soft two-note chime, and the new section's name if the reader wants it. */
let actx = null;
function actxWarm() { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === "suspended") actx.resume(); } catch {} }
function chime() {
  try { actxWarm(); if (!actx) return; const t0 = actx.currentTime + .03;
    [[660, 0], [880, .17]].forEach(([f, d]) => { const o = actx.createOscillator(), g = actx.createGain(); o.type = "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(0, t0 + d); g.gain.linearRampToValueAtTime(.12, t0 + d + .02); g.gain.exponentialRampToValueAtTime(.0005, t0 + d + .5);
      o.connect(g).connect(actx.destination); o.start(t0 + d); o.stop(t0 + d + .55); });
  } catch {}
}
const BETWEEN = [["off", "Nothing"], ["chime", "A soft chime"], ["name", "A chime, and the section's name on screen"]];
const betweenMode = () => state.prefs.between || "chime";
function betweenCue() {
  const v = betweenMode(), t = cur(); if (v === "off" || !t) return;
  chime(); if (v === "name") { const st = nowTitle(t); toast(`Section ${P.part + 1}${st ? `: ${st}` : ""}`); }
}

/* Even volume and shorter pauses, for Har Bracha's recordings. Each section is measured once on the device (fetched
   and decoded as the Spectrum does): how loud its speech is, and where its silences of 0.8 s or more fall. Even
   volume turns a loud section down to the others' level (a page can only lower a recording's volume, never raise
   it); shorter pauses play those silences at triple speed. The words keep their speed. */
const LEVEL = (() => {
  const SR = 8000, F = 400, cache = new Map(), busy = new Set();
  function measure(pcm, sr = SR) {
    const fr = Math.round(sr / 20), n = Math.floor(pcm.length / fr), db = new Float32Array(n);
    for (let f = 0; f < n; f++) { let e = 0; for (let i = f * fr; i < f * fr + fr; i++) e += pcm[i] * pcm[i]; db[f] = 10 * Math.log10(e / fr + 1e-12); }
    const speech = n ? Float32Array.from(db).sort()[Math.floor(n * .8)] : -60, quiet = speech - 28, sil = [];
    for (let f = 0, s = -1; f <= n; f++) { const q = f < n && db[f] < quiet; if (q && s < 0) s = f; if (!q && s >= 0) { const a = s * fr / sr, b = f * fr / sr; if (b - a >= .8) sil.push([a + .3, b - .25]); s = -1; } }
    return { speech, sil };
  }
  async function analyse(url) {
    const buf = await (await fetch(url, /^(blob:|file:)/.test(url) || url.startsWith(location.origin) ? {} : { mode: "cors" })).arrayBuffer();
    return measure((await new OfflineAudioContext(1, 1, SR).decodeAudioData(buf)).getChannelData(0), SR);
  }
  function get(url) {
    if (!url || url.startsWith("speech:")) return null;
    if (cache.has(url)) return cache.get(url);
    if (!busy.has(url)) { busy.add(url); analyse(url).then(d => { cache.set(url, d); setVol(fadeVol); }, () => cache.set(url, null)).finally(() => { busy.delete(url); if (cache.size > 40) cache.delete(cache.keys().next().value); }); }
    return null;
  }
  return { get, measure, F };
})();
const EVEN_TARGET = -24;
function evenVol() {
  if (!state.prefs.evenVol || audio.speaking) return 1;
  const d = LEVEL.get(audioEl.currentSrc || audioEl.src); if (!d) return 1;
  return Math.max(.35, Math.min(1, Math.pow(10, (EVEN_TARGET - d.speech) / 20)));
}
setInterval(() => {   // shorter pauses: 20 times a second while a recording plays
  const on = state.prefs.shortPause && !audio.paused && !audio.speaking;
  if (!on) { if (P.fastSil) { P.fastSil = false; audioEl.playbackRate = state.speed; } return; }
  const d = LEVEL.get(audioEl.currentSrc || audioEl.src); if (!d) return;
  const x = audioEl.currentTime, inSil = d.sil.some(([a, b]) => x >= a && x < b);
  if (inSil !== !!P.fastSil) { P.fastSil = inSil; audioEl.playbackRate = inSil ? Math.min(4, state.speed * 3) : state.speed; }
}, 50);
function levelWant() { if ((state.prefs.evenVol || state.prefs.shortPause) && !audio.speaking) { LEVEL.get(audioEl.currentSrc || audioEl.src); } setVol(fadeVol); }

/* Save this moment: the section and the second, in Saved passages, with a button that plays from there. */
function saveMoment() {
  const t = cur(); if (!t) return;
  const sec = nowSec(t) || P.part + 1, at = Math.max(0, Math.floor(audio.currentTime || 0)), id = `${t.id}-${String(sec).padStart(2, "0")}@${at}`;
  if (state.saved.some(s => s.id === id)) { toast("This moment is already saved"); return; }
  state.saved.unshift({ id, ch: t.id, sec, ref: sefRef(t, sec), title: nowTitle(t) || `${t.title} §${sec}`, note: "", at: Date.now(), t: at, part: P.part, ed: P.ed });
  save.saved(); toast(`Saved: section ${sec} at ${fmt(at)}. Find it in Playlists → Saved passages.`);
}
/* the same passage in another language's recording or voice, when this one fails; false where that edition doesn't have it */
function playInstead(t, lang) {
  const ed = edPlay(t, lang), k = secMove(t, P.part + 1, playEd(t), ed); if (!k) return false;
  P.part = k - 1; P.lang = lang; P.ed = ed; P.edId = t.id; audio.src = srcFor(t, P.part, lang); audio.play().catch(() => {}); renderMini(); return true;
}
audio.addEventListener("error", () => {
  const t = cur(); if (!t || !audio.getAttribute("src")) return;
  /* a queue restored paused (at start, or from another device) that won't load: leave the place as it is and try again on Play */
  if (!P.wants) { P.idleFail = true; renderMini(); return; }
  if (DL.dir && audio.src.startsWith(DL.dir)) {   // a downloaded file that won't play: stream it instead
    const n = dlName(t, P.part, P.lang); DL.files.delete(n);
    if (online()) { audio.src = partUrl(t, P.part, P.lang); audio.play().catch(() => {}); return; }
  }
  if (P.lang !== "tts" && !online() && !localSrc(t, P.part, P.lang)) {
    const nx = P.queue.slice(P.idx + 1).findIndex(id => isDownloaded(BYID[id]));
    if (nx >= 0) { P.idx += nx + 1; load(true, true); toast("Offline: skipped to the next downloaded chapter"); }
    else { audio.pause(); toast(NATIVE && dlOn() ? "You're offline and this chapter isn't downloaded." : "You're offline. Reconnect to listen."); }
    return;
  }
  if (P.lang === "en" && enText(t) && aiVoiceOn() && playInstead(t, "tts")) { toast("The English recording didn't load: the AI voice is reading this section"); return; }
  if (P.lang === "en" && hasHe(t) && hebrewOk(t) && playInstead(t, "he")) { toast("No English reading for this section — playing the Hebrew"); return; }
  if (P.lang === "tts" && xlListen(t)) {   // its voice failed: stop and say so, rather than go on in English or Hebrew
    keepPlace(); audio.pause(); P.wants = false; P.idleFail = true; renderMini(); toast("This voice didn't start. Press play to try again, or choose another voice in Settings → Listening."); return; }
  if (P.lang === "tts" && audio.neural && canSpeak()) { neuralFailed = true; const why = Neural.lastError && uiLang() === "en" ? ` (${Neural.lastError.slice(0, 120)})` : ""; keepPlace(); audio.src = srcFor(t, P.part, "tts"); audio.play().catch(() => {}); renderMini(); toast(`The ${engineChoice() === "natural" ? "natural voice" : engineChoice() === "piper" ? "light voice" : "voice you chose"} didn't start${why}, so your ${DEVICE}'s own voice is reading. To try again: Settings → Listening.`); return; }
  if (P.lang === "tts") { if (hasHe(t) && hebrewOk(t) && playInstead(t, "he")) { toast("The AI voice couldn't read this section — playing the Hebrew"); return; }
    toast("The AI voice couldn't read this section."); P.fails++; if (P.fails <= 2 && P.part < nParts(t) - 1) { P.part++; load(true); } return; }
  // a missing section file: skip it, but only when the connection is there (offline, every section would fail the same way)
  if (!P.fails) P.failFrom = P.part;
  P.fails++;
  if (online() && P.fails <= 2 && P.part < nParts(t) - 1) { P.part++; load(true); return; }
  // giving up: the place goes back to the section that failed first, not two sections on
  if (P.failFrom != null) P.part = P.failFrom;
  P.failFrom = null; P.fails = 0; P.wants = false; P.idleFail = true;   // Play tries this section again
  try { audio.pause(); } catch {}   // nothing is playing, so the player must not keep showing Pause
  renderMini();
  toast(`Couldn't load the audio for “${R(t.title)}”. Check your connection.`);
});
function mediaSession(t) {
  if (!("mediaSession" in navigator)) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({ title: R(t.title), artist: uiT("Rabbi Eliezer Melamed, Yeshivat Har Bracha"), album: `Peninei Halakha · ${R(t.vol.title)}`,
      artwork: [{ src: "icon-512.png", sizes: "512x512", type: "image/png" }] });
    const ms = navigator.mediaSession;
    ms.setActionHandler("play", resume); ms.setActionHandler("pause", () => audio.pause());
    ms.setActionHandler("nexttrack", () => next(true)); ms.setActionHandler("previoustrack", prev);
    ms.setActionHandler("seekbackward", () => audio.currentTime -= skipB()); ms.setActionHandler("seekforward", () => audio.currentTime += skipF());
    ms.setActionHandler("seekto", d => { if (d && isFinite(d.seekTime)) audio.currentTime = d.seekTime; });   // the lock-screen bar can be scrubbed (AD10)
  } catch {}
}
/* The lock-screen / notification bar's position (AD10). Recordings and the Natural/Light voices play through an <audio>
   element, which keeps going with the screen locked. The device voice (speechSynthesis) does not: iOS and Android stop it
   when the page is hidden, and a web page cannot prevent that. So when the reader comes back and it has stopped, Pearls pauses
   cleanly and says so (below), rather than showing Pause over silence. */
function positionState() {
  if (!("mediaSession" in navigator) || !navigator.mediaSession.setPositionState) return;
  const d = audio.duration, c = audio.currentTime;
  try { if (isFinite(d) && d > 0 && isFinite(c) && c >= 0 && c <= d) navigator.mediaSession.setPositionState({ duration: d, position: c, playbackRate: state.speed || 1 }); } catch {}
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden || NATIVE || !audio.speaking || audio.neural || audio.paused || !canSpeak()) return;
  setTimeout(() => { if (!document.hidden && audio.speaking && !audio.neural && !audio.paused && !speechSynthesis.speaking && !speechSynthesis.pending) { audio.pause(); toast("Paused: the device voice reads only while Pearls is open"); } }, 600);
});

/* ---------- downloads (Android app): audio for offline listening, smart downloads ----------
   Files are fetched by Android's DownloadManager (PearlsNative, see android/java) into the app's files folder as
   BB-CC-SS-he.mp3 / -en.mp3 and played from there. dl.idx remembers which chapters were downloaded, in which
   language, and whether smart downloads fetched them (those may be deleted automatically; yours never are). */
/* The word for the device in "saved on this phone" (SHELL_WORD, above: iPad, Mac, iPhone, Windows PC, Android phone… else device). */
const DEVICE = SHELL_WORD;
const A_DEVICE = (/^[aeiou]/i.test(DEVICE) ? "an " : "a ") + DEVICE;   // "an iPad", "a Mac"
const DESKTOP = window.PEARLS_SHELL === "windows";   // a computer: no mobile data, so no "Wi-Fi only"
const NATIVE = window.PearlsNative || null;
// a phone or tablet (the web on a computer has no mobile data, so "Wi-Fi only" means nothing there; an iPad says it is a Mac)
const PHONEISH = /Android|iPhone|iPad/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform));
/* The privacy policy (www/privacy.html). On the website it is the page beside the app; the apps hand the hosted copy to
   the browser, so the reader never leaves the app's own page in its web view. */
const PRIVACY_URL = /(^|\.)(pearls\.pages\.dev|pearlsph\.com)$/.test(location.hostname) ? "privacy.html" : "https://pearlsph.com/privacy.html";
/* Where the apps look for content updates (contentSync). Set window.PEARLS_SITE first to point them elsewhere. */
const PEARLS_SITE = window.PEARLS_SITE || "https://pearls.pages.dev";
const CONTENT_GLOBALS = ["catalog.js", "catalog_he.js", "audio.js", "updates.js", "xl/index.js"];   // applied at start (content-apply.js)
const cuKey = p => "cu_" + p.replace(/\//g, "_");
function keptFile(p) {
  const u = window.PEARLS_CONTENT_UPD; if (!NATIVE || !u || !u.files || !u.files[p]) return null;
  try { return NATIVE.readText(cuKey(p)) || null; } catch { return null; }
}   // the Android app's bridge (android/java/.../PearlsBridge.java)
const DL = {
  ok: false, dir: "", free: 0, files: new Map(), active: new Map(), timer: null,
  idx: store.get("dlIdx", {}),                 // chapter id -> { lang, auto, at }
  failed: store.get("dlFailed", {}),           // file name -> time it failed (missing on the server)
  prefs: Object.assign({ wifiOnly: true, smart: true, ahead: 3, autoDelete: true, limitMB: 2048 }, store.get("dlPrefs", {}))
};
const saveDl = () => { store.set("dlIdx", DL.idx); store.set("dlFailed", DL.failed); store.set("dlPrefs", DL.prefs); };
const dlName = (t, i, lang) => `${t.id}-${String(i + 1).padStart(2, "0")}-${lang}.mp3`;
const dlNames = (t, lang) => Array.from({ length: nParts(t, lang) }, (_, i) => dlName(t, i, lang));
const online = () => navigator.onLine !== false;
function dlRefresh() {
  if (!NATIVE) return;
  try {
    const i = JSON.parse(NATIVE.info()); DL.ok = !!i.ok; DL.dir = i.dir || ""; DL.free = i.free || 0;
    const st = JSON.parse(NATIVE.status());
    DL.active = new Map((st.active || []).map(a => [a.name, a]));
    (st.failed || []).forEach(f => { DL.failed[f.name] = Date.now(); });
    if ((st.failed || []).length) saveDl();
    DL.files = new Map(JSON.parse(NATIVE.list()).map(f => [f.n, f.s]));
  } catch {}
}
/* "none" | "loading" | "waiting" (queued for Wi-Fi or a connection) | "done" */
function dlState(t) {
  const e = DL.idx[t.id]; if (!e) return { s: "none" };
  const names = dlNames(t, e.lang); let have = 0, gone = 0, done = 0, total = 0, act = 0, waiting = 0;
  for (const n of names) {
    if (DL.files.has(n)) { have++; continue; }
    const a = DL.active.get(n);
    if (a) { act++; done += a.done || 0; total += a.total > 0 ? a.total : 0; if (a.status !== "running") waiting++; continue; }
    if (DL.failed[n]) gone++;
  }
  if (have && have + gone >= names.length) return { s: "done", lang: e.lang };
  if (act) return { s: waiting === act ? "waiting" : "loading", lang: e.lang, pct: Math.round(100 * (have + (total ? act * done / total : 0)) / names.length) };
  if (have) return { s: "loading", lang: e.lang, pct: Math.round(100 * have / names.length), stalled: true };
  return { s: "none" };
}
const isDownloaded = t => dlState(t).s === "done";
const localSrc = (t, i, lang) => { const n = dlName(t, i, lang); return DL.files.has(n) && DL.dir ? DL.dir + n : null; };
const srcFor = (t, i, lang) => lang === "tts" ? `speech:${t.id}:${i}${xlListen(t) ? ":" + xlListen(t) : ""}` : localSrc(t, i, lang) || partUrl(t, i, lang);
function dlBytes(t, lang) {                    // what a chapter will take: Hebrew 64 kbit/s, English ~107 kbit/s
  const e = DL.idx[t.id]; if (e && e.lang === lang) { const s = dlNames(t, lang).reduce((a, n) => a + (DL.files.get(n) || 0), 0); if (s) return s; }
  const d = dur(t); return d ? d * (lang === "en" ? 16000 : 8000) : nParts(t, lang) * 2e6;
}
const dlUsed = () => [...DL.files.values()].reduce((a, b) => a + b, 0);
const fmtMB = b => b >= 1e9 ? `${(b / 1e9).toFixed(1)} GB` : `${Math.max(1, Math.round(b / 1e6))} MB`;
function dlLang(t) { return wantsEnglish(t) ? "en" : "he"; }
/* Har Bracha's condition 3 (HB.downloads): "one" keeps a single chapter's recordings on the device, "off" none. Anything
   beyond that is removed: other chapters' files, finished or still downloading, and files no chapter claims. */
const dlOn = () => HB.downloads !== "off";
const dlOne = () => HB.downloads === "one";
function dlEnforce(keepId) {
  if (!NATIVE || HB.downloads === "full") return;
  if (!dlOn()) keepId = null;
  else if (keepId === undefined) keepId = Object.entries(DL.idx).sort((a, b) => (b[1].at || 0) - (a[1].at || 0)).map(x => x[0])[0] || null;
  let gone = 0;
  for (const id in DL.idx) if (id !== keepId) { const t = BYID[id]; try { if (t) NATIVE.remove(JSON.stringify(dlNames(t, DL.idx[id].lang))); } catch {} delete DL.idx[id]; gone++; }
  const keep = keepId && DL.idx[keepId] && BYID[keepId] ? new Set(dlNames(BYID[keepId], DL.idx[keepId].lang)) : new Set();
  const stray = [...DL.files.keys(), ...DL.active.keys()].filter(n => !keep.has(n));
  if (stray.length) { try { NATIVE.remove(JSON.stringify(stray)); } catch {} gone++; }
  if (gone) { saveDl(); dlRefresh(); }
}
function downloadTrack(t, opts = {}) {
  if (!NATIVE || !DL.ok || !t || !(hasHe(t) || hasEn(t)) || !dlOn()) return false;
  if (dlOne() && opts.auto) return false;   // smart downloads are off when only one chapter may be kept
  const lang = opts.lang || dlLang(t), prev = DL.idx[t.id];
  if (prev && prev.lang !== lang) { try { NATIVE.remove(JSON.stringify(dlNames(t, prev.lang))); } catch {} }
  const jobs = dlNames(t, lang).map((name, i) => ({ url: partUrl(t, i, lang), name, title: `${R(t.title)} (${i + 1}/${nParts(t, lang)})` }))
    .filter(j => !DL.files.has(j.name));
  jobs.forEach(j => delete DL.failed[j.name]);
  DL.idx[t.id] = { lang, auto: !!opts.auto && (!prev || prev.auto), at: Date.now() };
  saveDl();
  if (dlOne()) dlEnforce(t.id);   // a new chapter replaces the one kept before
  if (jobs.length) { try { NATIVE.enqueue(JSON.stringify(jobs), !DESKTOP && !!DL.prefs.wifiOnly); } catch {} }
  hebrewPosts(t).catch(() => {});             // keep the Hebrew text too, for reading offline
  dlPoll(); return true;
}
function removeDownload(t) {
  const e = DL.idx[t.id]; if (!e || !NATIVE) return;
  try { NATIVE.remove(JSON.stringify(dlNames(t, e.lang))); } catch {}
  delete DL.idx[t.id]; saveDl(); dlRefresh(); dlPaint();
}
function dlPoll() {                            // while anything is downloading, refresh every 2.5 s
  if (!NATIVE) return;
  clearTimeout(DL.timer);
  dlRefresh(); dlPaint();
  if (DL.active.size) DL.timer = setTimeout(dlPoll, 2500);
}
/* Smart downloads: keep the chapter you're on and the next few in your queue (or the ones you're partway through)
   on the phone, delete what smart downloads fetched once you've heard it, and stay under the storage limit. */
function smartRun() {
  if (!NATIVE || !DL.ok) return;
  dlRefresh();
  if (HB.downloads !== "full") { dlEnforce(); dlPaint(); return; }   // Har Bracha's limit: no smart downloads
  const p = DL.prefs, now = cur();
  /* what to keep, most important first:
     1. the chapter playing and what the playback order will play next (repeat keeps this one; shuffle and
        "continue the book" look at their own next chapters; heard chapters count when they'll play again);
     2. chapters you're partway through;
     3. Review chapters due within a day and the top of Study later (two at most). */
  const want = [];
  const take = (t, again) => { if (t && !want.includes(t) && (hasHe(t) || hasEn(t)) && (again || !isDone(t.id))) want.push(t); };
  if (now) take(now, true);
  const again = playMode() === "repeatAll" || playMode() === "repeat1" || playMode() === "repeatSec";
  for (const id of upcoming(p.ahead)) { if (want.length >= p.ahead + 1) break; take(BYID[id], again); }
  Object.entries(state.plays).filter(([id, x]) => BYID[id] && !x.done && (x.part || x.pos > 30)).sort((a, b) => b[1].last - a[1].last)
    .slice(0, 2).forEach(([id]) => { if (want.length < p.ahead + 1) take(BYID[id]); });
  const extra = state.lists.review.filter(r => r.due <= Date.now() + DAY).sort((a, b) => a.due - b.due).map(r => r.id)
    .concat(state.lists.later.map(x => x.id)).map(id => BYID[id]).filter(Boolean).slice(0, 2);
  for (const t of extra) take(t, true);
  if (p.autoDelete) for (const id in DL.idx) {   // smart downloads you've heard go, unless they're about to play again
    const e = DL.idx[id], t = BYID[id];
    if (t && e.auto && isDone(id) && !want.includes(t)) { try { NATIVE.remove(JSON.stringify(dlNames(t, e.lang))); } catch {} delete DL.idx[id]; }
  }
  if (!p.smart || !online()) { saveDl(); dlPaint(); return; }
  const limit = p.limitMB ? p.limitMB * 1e6 : Infinity;
  let used = dlUsed() + [...DL.active.values()].reduce((a, x) => a + Math.max(0, (x.total || 0) - (x.done || 0)), 0);
  for (const t of want) {
    if (DL.idx[t.id]) continue;
    const need = dlBytes(t, dlLang(t));
    if (used + need > limit) {                 // make room: smart downloads you've heard, then the oldest ones not wanted now
      const victims = Object.entries(DL.idx).filter(([id, e]) => e.auto && BYID[id] && !want.includes(BYID[id]))
        .sort((a, b) => (isDone(b[0]) - isDone(a[0])) || (a[1].at - b[1].at));
      const freeable = victims.reduce((a, [id, e]) => a + dlBytes(BYID[id], e.lang), 0);
      if (used - freeable + need > limit) break;   // wouldn't fit even then: delete nothing
      for (const [id, e] of victims) { if (used + need <= limit) break; used -= dlBytes(BYID[id], e.lang);
        try { NATIVE.remove(JSON.stringify(dlNames(BYID[id], e.lang))); } catch {} delete DL.idx[id]; }
      if (used + need > limit) break;
    }
    downloadTrack(t, { auto: true }); used += need;
  }
  saveDl(); dlPaint();
}
let smartT = null;
const smartSoon = (ms = 1500) => { if (!NATIVE) return; clearTimeout(smartT); smartT = setTimeout(smartRun, ms); };
/* buttons and badges that show a chapter's download state; dlPaint() updates them in place */
const DLI = {
  get: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10.5l5 5 5-5M5 19.5h14"/></svg>',
  done: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M8.2 12.3l2.5 2.5 5-5.2"/></svg>',
  wait: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
  wifi: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M3.5 9a12.5 12.5 0 0 1 17 0M6.5 12.3a8 8 0 0 1 11 0M9.5 15.5a3.6 3.6 0 0 1 5 0"/><circle cx="12" cy="18.6" r="1" fill="currentColor"/></svg>'
};
function dlLabel(t) {
  const st = dlState(t), L = st.lang === "en" ? "English" : "Hebrew";
  if (st.s === "done") return { cls: "on", icon: DLI.done, text: `Downloaded · ${L}` };
  if (st.s === "waiting") return { cls: "wait", icon: DLI.wifi, text: !online() ? "Waiting for a connection" : DL.prefs.wifiOnly && !DESKTOP ? "Waiting for Wi-Fi" : "Queued" };
  if (st.s === "loading") return { cls: "busy", icon: DLI.wait, text: `Downloading ${st.pct || 0}%` };
  return { cls: "", icon: DLI.get, text: "Download" };
}
function dlButton(t) {
  if (!NATIVE || !dlOn() || !(hasHe(t) || hasEn(t))) return "";
  const l = dlLabel(t);
  return `<button class="btn line dlbtn ${l.cls}" data-act="dl" data-id="${t.id}" data-dl="${t.id}">${l.icon}<span>${l.text}</span></button>`;
}
function dlBadge(t) {
  if (!NATIVE) return "";
  const st = dlState(t);
  return `<span class="dlb ${st.s}" data-dlb="${t.id}">${st.s === "done" ? DLI.done : st.s === "none" ? "" : DLI.wait}</span>`;
}
function dlPaint() {
  document.querySelectorAll("[data-dl]").forEach(b => { const t = BYID[b.dataset.dl]; if (!t) return; const l = dlLabel(t);
    b.className = `btn line dlbtn ${l.cls}`; b.innerHTML = `${l.icon}<span>${l.text}</span>`; });
  document.querySelectorAll("[data-dlb]").forEach(b => { const t = BYID[b.dataset.dlb]; if (!t) return; const st = dlState(t);
    b.className = `dlb ${st.s}`; b.innerHTML = st.s === "done" ? DLI.done : st.s === "none" ? "" : DLI.wait; });
  const many = document.querySelectorAll("[data-dlmany]"); many.forEach(b => { b.innerHTML = dlManyLabel(b.dataset.ids.split(",")); });
  if (location.hash === "#downloads" && !document.querySelector(".scrim")) { const y = window.scrollY; vDownloads(); window.scrollTo(0, y); }
}
function dlManyLabel(ids) {
  const ts = ids.map(id => BYID[id]).filter(t => t && (hasHe(t) || hasEn(t)));
  const done = ts.filter(isDownloaded).length, busy = ts.filter(t => ["loading", "waiting"].includes(dlState(t).s)).length;
  if (ts.length && done === ts.length) return `${DLI.done}<span>All downloaded</span>`;
  if (busy) return `${DLI.wait}<span>Downloading ${done}/${ts.length}</span>`;
  return `${DLI.get}<span>Download${done ? ` the rest (${ts.length - done})` : " all"}</span>`;
}
function dlManyButton(ids) {
  if (!NATIVE || HB.downloads !== "full") return "";
  const ok = ids.filter(id => BYID[id] && (hasHe(BYID[id]) || hasEn(BYID[id]))); if (!ok.length) return "";
  return `<button class="btn line dlbtn" data-act="dlmany" data-ids="${ok.join(",")}" data-dlmany>${dlManyLabel(ok)}</button>`;
}
function dlMany(ids) {
  if (HB.downloads !== "full") return toast(dlOn() ? "Pearls keeps one chapter at a time on this " + DEVICE : "Downloads aren't available in this version");
  const ts = ids.map(id => BYID[id]).filter(t => t && (hasHe(t) || hasEn(t)) && !isDownloaded(t) && dlState(t).s === "none");
  if (!ts.length) { toast("Already downloaded"); return; }
  const bytes = ts.reduce((a, t) => a + dlBytes(t, dlLang(t)), 0);
  dialog(`<h3>Download ${ts.length} chapter${ts.length > 1 ? "s" : ""}?</h3>
    <p class="note" style="margin:0">About ${fmtMB(bytes)}${DL.free ? `; ${fmtMB(DL.free)} free on this ${DEVICE}` : ""}. Each chapter downloads in the language it plays in (${langPref() === "he" ? "Hebrew" : "English where recorded, otherwise Hebrew"}).
    ${DESKTOP ? "" : DL.prefs.wifiOnly ? "Downloads wait for Wi-Fi; you can change that in Downloads." : "Downloads use mobile data too."}</p>
    <div style="display:flex;gap:10px;justify-content:flex-end"><button class="btn line" data-x>Cancel</button><button class="btn gold" data-ok>Download</button></div>`, (s, close) => {
    $("[data-x]", s).onclick = close;
    $("[data-ok]", s).onclick = () => { close(); ts.forEach(t => downloadTrack(t)); toast(`Downloading ${ts.length} chapter${ts.length > 1 ? "s" : ""}`); };
  });
}

/* ---------- icons ---------- */
const I = {
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6l-1 6 4 4H6l4-4zM12 13v8"/></svg>',
  wave: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2"/></svg>',
  flag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>',
  print: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M7 9V3.5h10V9M7 17H4.5A1.5 1.5 0 0 1 3 15.5v-5A1.5 1.5 0 0 1 4.5 9h15a1.5 1.5 0 0 1 1.5 1.5v5a1.5 1.5 0 0 1-1.5 1.5H17"/><path d="M7 14h10v6.5H7z"/></svg>',
  lang: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h10M8 3v2M5.5 5c.8 3.4 3 6 6.5 7.5M10.5 5c-.9 3.9-3.4 6.9-7 8.5M13 21l4-9 4 9M14.4 18h5.2"/></svg>',
  order: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M5 7h14M5 12h14M5 17h9"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z"/></svg>',
  repeat1: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11.5V10a4 4 0 0 1 4-4h11M16 3l3 3-3 3M20 12.5V14a4 4 0 0 1-4 4H5M8 21l-3-3 3-3"/><path d="M11.2 10.4 12.5 9.6v5" stroke-width="1.6"/></svg>',
  repeat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11.5V10a4 4 0 0 1 4-4h11M16 3l3 3-3 3M20 12.5V14a4 4 0 0 1-4 4H5M8 21l-3-3 3-3"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3.5h12M6 20.5h12M7.5 3.5c0 4.5 4.5 5.5 4.5 8.5s-4.5 4-4.5 8.5M16.5 3.5c0 4.5-4.5 5.5-4.5 8.5s4.5 4 4.5 8.5"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6.5" y="5" width="4" height="14" rx="1.2"/><rect x="13.5" y="5" width="4" height="14" rx="1.2"/></svg>',
  next: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 6.2v11.6a1 1 0 0 0 1.5.86L15 13.5V17a1 1 0 0 0 2 0V7a1 1 0 0 0-2 0v3.5L6.5 5.34A1 1 0 0 0 5 6.2Z"/></svg>',
  prev: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M19 6.2v11.6a1 1 0 0 1-1.5.86L9 13.5V17a1 1 0 0 1-2 0V7a1 1 0 0 1 2 0v3.5l8.5-5.16A1 1 0 0 1 19 6.2Z"/></svg>',
  back15: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4"/><text x="12" y="15.5" font-size="7.5" text-anchor="middle" fill="currentColor" stroke="none" font-family="sans-serif" font-weight="700">15</text></svg>',
  fwd30: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M20 12a8 8 0 1 1-2.4-5.7M20 4v4h-4"/><text x="12" y="15.5" font-size="7.5" text-anchor="middle" fill="currentColor" stroke="none" font-family="sans-serif" font-weight="700">30</text></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20Z"/></svg>',
  heartOn: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20Z"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  follow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16v12H11l-4 4v-4H4z"/><path d="M8 8h8M8 12h5"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>',
  more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>',
  backArrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="22" height="22"><path d="M15 5l-7 7 7 7"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="24" height="24"><path d="M6 9l6 6 6-6"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 10.5 12 4l8 6.5V20h-5v-6H9v6H4z"/></svg>',
  books: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 5h4v15H4zM10 5h4v15h-4zM16 6l3.5-.8 2.6 14.6-3.5.8z"/></svg>',
  lists: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h11M4 12h11M4 17h7"/><circle cx="18" cy="16" r="2.5"/><path d="M20.5 16V6l-3 1"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg>',
  car: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" width="18" height="18"><path d="M5 16V11l2-5h10l2 5v5M3 16h18v3H3zM5 11h14"/><path d="M7 19v2M17 19v2"/></svg>',
  mark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" width="18" height="18"><path d="M6 3h12v18l-6-5-6 5z"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" width="18" height="18"><path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5Z"/></svg>',
  queue: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" width="18" height="18"><path d="M4 7h16M4 12h16M4 17h10"/></svg>',
  up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18"><path d="M6 15l6-6 6 6"/></svg>',
  dn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18"><path d="M6 9l6 6 6-6"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" width="18" height="18"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  here: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/></svg>',   // where it is reading (Curió's pick A, 16 Dec)
  read: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 5.5h6.5A2.5 2.5 0 0 1 12 8v12a2 2 0 0 0-2-2H3zM21 5.5h-6.5A2.5 2.5 0 0 0 12 8v12a2 2 0 0 1 2-2h7z"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M6 3h12v18l-6-4-6 4z"/></svg>',
  bookOn: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 3h12v18l-6-4-6 4z"/></svg>',
  share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>',
  ext: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
  heb: '<svg viewBox="0 0 24 24"><text x="12" y="17" text-anchor="middle" font-size="15" fill="currentColor" font-family="serif">א</text></svg>',
  shuffle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h3.5c4 0 5 10 9 10H20M4 17h3.5c1.6 0 2.7-1.6 3.6-3.6M14.5 8.6C15.2 7.6 16 7 17 7h3M17.5 4.5 20 7l-2.5 2.5M17.5 14.5 20 17l-2.5 2.5"/></svg>'
};
// every icon is decoration: the button around it carries the words (the skip icons hold a number a screen reader would read twice)
for (const k in I) if (typeof I[k] === "string" && I[k].startsWith("<svg") && !/^<svg[^>]*aria-hidden/.test(I[k])) I[k] = I[k].replace("<svg", "<svg aria-hidden=\"true\" focusable=\"false\"");

/* ---------- small render helpers ---------- */
const coverStyle = v => `--c1:${v.c1};--c2:${v.c2};--c3:${v.c3}`;
/* covers.js draws a flat scene for each book; a book without one keeps the old circles */
/* a chapter that is about one festival draws that festival (covers.js, 2.9); otherwise its book's scene */
const coverArt = (v, t) => (window.PEARLS_COVERS && ((t && PEARLS_COVERS.chapter(t.id)) || PEARLS_COVERS.svg(v.slug))) || "";
const cover = (v, cls = "") => { const a = coverArt(v);
  return `<div class="cover ${a ? "drawn" : ""} ${cls}" style="${coverStyle(v)}">${a || '<div class="ring"></div>'}<div class="glyph">${v.glyph}</div><div class="cap">${esc(R(v.short))}</div></div>`; };
const artVol = (v, t) => { const a = coverArt(v, t); return `<div class="art ${a ? "drawn" : ""}" style="${coverStyle(v)}">${a || `<span>${v.glyph}</span>`}</div>`; };
const art = t => artVol(t.vol, t);
/* ---------- what is translated: official English · AI translation · Hebrew only ---------- */
const KINDS_EN = [
  { id: "official", label: "Official English", tag: "Official", h: "Official English translation",
    desc: "Translated by Yeshivat Har Bracha and published by them." },
  { id: "ai", label: "AI translation", tag: "AI", h: "AI translation",
    desc: "No official English edition yet. AI translation from Rabbi Melamed's Hebrew; not reviewed by Har Bracha or a rabbi." },
  { id: "he", label: "Hebrew only", tag: "Hebrew", h: "Hebrew only",
    desc: "Not translated yet. The text is Rabbi Melamed's Hebrew." } ];
/* Reading in Spanish, Portuguese or French, a chapter is tagged by what it shows in that language: Har Bracha's own
   translation, ours by AI, or Official English where neither exists yet (Portuguese, on the official-English books). */
const KINDS_XL = [
  { id: "official", label: "Official translation", tag: "Official", h: "Har Bracha's own translation",
    desc: "Translated by Yeshivat Har Bracha and published by them." },
  { id: "en", label: "Official English", tag: "English", h: "Official English translation",
    desc: "Not in this language yet. The chapter asks whether to open in English or Hebrew." },
  { id: "ai", label: "AI translation", tag: "AI", h: "AI translation",
    desc: "No translation by Har Bracha in this language yet. AI translation from Rabbi Melamed's Hebrew; not reviewed by Har Bracha or a rabbi." },
  KINDS_EN[2] ];
const KINDS = () => xlLang() ? KINDS_XL : KINDS_EN;
const KIND_EN = Object.fromEntries(KINDS_EN.map(k => [k.id, k])), KIND_XL = Object.fromEntries(KINDS_XL.map(k => [k.id, k]));
const KIND = () => xlLang() ? KIND_XL : KIND_EN;
const kindOf = t => !heVol(t) ? "official" : t.translated ? "ai" : "he";
// what the reader is shown: by the reading language when it is Spanish, Portuguese or French
const kindShown = t => { const l = xlOf(t); return l ? (XL.ch[t.id][l].o ? "official" : "ai") : xlLang() && kindOf(t) === "official" ? "en" : kindOf(t); };
// a foreword that is only in Hebrew doesn't split its book in two on the Books page: it is listed with the chapters, with its own tag
const bookKind = t => { const c = t.n ? [] : TRACKS.filter(x => x.vol === t.vol && x.n > 0); return c.length ? kindShown(c.find(x => kindShown(x) === kindShown(t)) || c[0]) : kindShown(t); };
const volTracks = (v, k) => TRACKS.filter(x => x.vol === v && (!k || bookKind(x) === k));
const volKinds = v => KINDS().map(k => k.id).filter(k => volTracks(v, k).length);
const kindTag = k => `<span class="kindtag k-${k === "en" ? "official" : k}">${KIND()[k].tag}</span>`;
// a Portuguese title we translated (Har Bracha has no Portuguese) sits beside the kind of the text; say the title is AI
const aiTitleTag = t => t._aiTitles ? ` <span class="kindtag k-ai">AI title</span>` : "";
const kindCounts = (ts, of = kindShown) => { const c = { all: ts.length }; for (const t of ts) c[of(t)] = (c[of(t)] || 0) + 1; return c; };
// a remembered filter counts only while a chapter is of that kind: once a language has every chapter, "Hebrew only" is empty
const kindOn = p => KIND()[p] && TRACKS.some(t => kindShown(t) === p) ? p : "all";
const kindChips = (on, counts, attr = "kind") => {   // a filter that holds a single chapter is no filter: it is left out (the chapter stays under All)
  const cs = [["all", "All"]].concat(KINDS().map(k => [k.id, k.label])).filter(([id]) => id === "all" || counts[id] > 1 || (counts[id] && on === id));
  return cs.length < 3 && !cs.some(([id]) => id === on && id !== "all") ? "" : `<div class="chips kindchips" role="group" aria-label="Translation">${cs.map(([id, l]) => `<button class="chip ${on === id ? "on" : ""}" data-${attr}="${id}" aria-pressed="${on === id}">${l} <small>${counts[id]}</small></button>`).join("")}</div>`; };
/* "ch. 3" / "Chapter 3"; a book's foreword or preface (chapter 0) is called what its title calls it, never "ch. 0" */
const chNo = (t, long) => t.n ? `${long ? "Chapter" : "ch."} ${t.n}` : /^Foreword/i.test((t._en || t).title) ? "Foreword" : "Preface";
function trackRow(t, o = {}) {
  const p = state.plays[t.id] || {}, d = dur(t), pct = !p.done && (p.part || p.pos > 30) ? Math.min(100, ((p.part || 0) + .5) / (p.ed ? edLen(t, p.ed) : nSections(t)) * 100) : 0;
  const playing = cur() && cur().id === t.id;
  return `<div class="trk ${o.top ? "top" : ""} ${playing ? "playing" : ""} ${playing && audio.paused ? "paused" : ""}" data-id="${t.id}">
    <button class="trk-play" data-act="play" data-id="${t.id}" aria-label="Play ${esc(R(t.title))}">${art(t)}</button>
    <button class="txt" data-act="${o.openChapter === false ? "play" : "chapter"}" data-id="${t.id}" style="text-align:left">
      ${o.top ? `<div class="eyebrow">Top result</div>` : ""}<div class="t">${playing ? '<span class="eq"><i></i><i></i><i></i></span>' : ""}${xlOf(t) && XL.ch[t.id][xlOf(t)].t ? `<span lang="${xlOf(t)}">${xlText(XL.ch[t.id][xlOf(t)].t)}</span>` : esc(R(t.title))}${dlBadge(t)}</div>
      <div class="m">${o.why ? `<span class="why">${esc(o.why)}</span> · ` : ""}${o.inBook ? "" : `${kindTag(kindShown(t))}${aiTitleTag(t)} ${esc(R(t.vol.short))} · `}${o.inBook && o.mixed ? `${kindTag(kindShown(t))}${aiTitleTag(t)} ` : ""}${chNo(t, o.inBook)}${d ? ` · ${mins(d)}` : ""}${p.done ? " · ✓ heard" : ""}${newerOf(t).length ? `<span class="nv-tag sm">New version</span>` : ""}</div>
      ${pct ? `<div class="bar"><i style="width:${pct}%"></i></div>` : ""}
    </button>
    <div class="end">${o.top && playable(t) ? `<button class="topplay" data-act="play" data-id="${t.id}" aria-label="Play ${esc(R(t.title))}">${I.play}</button>` : ""}${o.end || `<button class="iconbtn" style="background:none" data-act="trackmenu" data-id="${t.id}" aria-label="More options">${I.more}</button>`}</div>
  </div>`;
}
function plArt(pl) {
  const vols = [...new Set(pl.tracks.map(id => BYID[id] && BYID[id].vol).filter(Boolean))];
  if (vols.length === 1 && coverArt(vols[0])) return `<div class="plart one"><i class="drawn" style="${coverStyle(vols[0])}">${coverArt(vols[0])}</i><div class="shade"></div><div class="badge">${esc(pl.name)}</div></div>`;
  const four = [0, 1, 2, 3].map(i => vols[i % Math.max(1, vols.length)] || VOLS[i]);
  return `<div class="plart">${four.map((v, i) => { const a = coverArt(v); return a ? `<i class="drawn" style="${coverStyle(v)}">${a}</i>` : `<i style="--c1:${v.c1};background:${i % 3 ? v.c1 : v.c2}" data-g="${v.glyph}"></i>`; }).join("")}<div class="shade"></div><div class="badge">${esc(pl.name)}</div></div>`;
}
const nCh = n => n === 1 ? "1 chapter" : `${n} chapters`;   // "1 chapter", never "1 chapters"
const plCard = pl => `<button class="plcard" data-act="playlist" data-id="${pl.id}">${plArt(pl)}<span>${nCh(pl.tracks.length)} · ${mins(plDur(pl.tracks)) || "no recordings"}</span></button>`;
// what "Play the book" can start with: never a foreword nobody can hear, or one that isn't in the reader's language, when a chapter is
const playFirst = ts => { const c = ts.filter(playable), o = c.filter(offered); return o.length ? o : c; };
const volCard = (v, k) => { if (!KIND()[k]) k = null;   // also called as .map(volCard), so k may be an index
  const all = volTracks(v), ts = k ? volTracks(v, k) : all, ks = volKinds(v), heard = ts.filter(t => (state.plays[t.id] || {}).done).length;
  const n = ts.length < all.length ? `${ts.length} of ${all.length} chapters` : nCh(all.length);
  const audible = playFirst(all), next = audible.find(t => !(state.plays[t.id] || {}).done) || audible[0];
  return `<div class="volwrap"><button class="volcard" data-act="vol" data-id="${v.book}${k && ks.length > 1 ? `-${k}` : ""}">${cover(v)}<div><b style="font-weight:600;font-size:15px">${esc(R(v.title))}</b><div class="meta"><span class="kinds">${(k ? [k] : ks).map(kindTag).join("")}</span>${n}${heard ? ` · ${heard} heard` : ""}</div></div></button>${next ? `<button class="volplay" data-act="playvol" data-id="${v.book}" data-start="${all.indexOf(next)}" aria-label="${heard ? "Continue" : "Play"} ${esc(R(v.title))}">${I.play}</button>` : ""}</div>`; };

/* ---------- views ---------- */
const view = $("#view"), topTitle = $("#topTitle"), backBtn = $("#backBtn"), brand = $("#brand");
function setTop(title) {
  langBtnSync(false);
  const isRoot = !title; brand.hidden = !isRoot; topTitle.hidden = isRoot; backBtn.hidden = isRoot; topTitle.textContent = title || "";
}
function setTab(name) { document.querySelectorAll(".tabs button").forEach(b => b.classList.toggle("on", b.dataset.tab === name)); }

/* Home: the reading and listening language is one small globe button in the header (Home only). Tapping it lets the flags
   out underneath it, one per language; Settings sits at the end of the row. Nothing else on Home carries a language strip. */
const homeLang = () => "";
const FLAG_BODY = {
  he: `<rect width="44" height="44" fill="#fff"/><rect y="7" width="44" height="5" fill="#0038b8"/><rect y="32" width="44" height="5" fill="#0038b8"/><g fill="none" stroke="#0038b8" stroke-width="1.8" stroke-linejoin="round"><path d="M22 14.5l6.5 11.2h-13z"/><path d="M22 29.5l-6.5-11.2h13z"/></g>`,
  en: `<rect width="44" height="44" fill="#1f3a7a"/><path d="M0 0l44 44M44 0L0 44" stroke="#fff" stroke-width="8"/><path d="M0 0l44 44M44 0L0 44" stroke="#c8102e" stroke-width="3"/><path d="M22 0v44M0 22h44" stroke="#fff" stroke-width="12"/><path d="M22 0v44M0 22h44" stroke="#c8102e" stroke-width="7"/>`,
  es: `<rect width="44" height="44" fill="#c60b1e"/><rect y="11" width="44" height="22" fill="#ffc400"/>`,
  pt: `<rect width="44" height="44" fill="#009c3b"/><path d="M22 6L40 22 22 38 4 22z" fill="#ffdf00"/><circle cx="22" cy="22" r="8" fill="#002776"/>`,
  fr: `<rect width="44" height="44" fill="#fff"/><rect width="15" height="44" fill="#0055a4"/><rect x="29" width="15" height="44" fill="#ef4135"/>`
};
let flagN = 0;
function flagSvg(v) {
  const k = ++flagN;   // clip ids unique per drawing: several flags share a page
  const body = v === "both" ? `<g clip-path="url(#fcb${k})">${FLAG_BODY[pairLang() === "he" ? "en" : pairLang()] || FLAG_BODY.en}</g><g clip-path="url(#fch${k})">${FLAG_BODY.he}</g><path d="M30 0L14 44" stroke="var(--ink,#111)" stroke-width="2"/>`
    : FLAG_BODY[v] || `<rect width="44" height="44" fill="#5b6177"/><text x="22" y="27" text-anchor="middle" font-size="14" fill="#fff" font-family="sans-serif">${esc(v.toUpperCase())}</text>`;
  return `<svg viewBox="0 0 44 44" width="44" height="44" aria-hidden="true"><defs><clipPath id="fc${v}${k}"><circle cx="22" cy="22" r="21"/></clipPath>${v === "both" ? `<clipPath id="fcb${k}"><path d="M0 0H30L14 44H0z"/></clipPath><clipPath id="fch${k}"><path d="M30 0H44V44H14z"/></clipPath>` : ""}</defs><g clip-path="url(#fc${v}${k})">${body}</g><circle cx="22" cy="22" r="21" fill="none" stroke="currentColor" stroke-opacity=".28" stroke-width="1.5"/></svg>`;
}
function langBtnSync(show) {
  const b = document.getElementById("langBtn"); if (!b) return;
  b.hidden = !show; const l = b.querySelector("b");
  if (l) l.textContent = langShort();   // the Settings gear stays in the header on every view
  b.setAttribute("aria-label", `${langShort()}: language ${READ_LABEL[state.prefs.read || "en"] || (XL.langs[state.prefs.read] || {}).name || "English"}. Change`);
  if (!show) flagsClose(true);
}
function flagsClose(now) {
  const pop = document.querySelector(".flagpop"), b = document.getElementById("langBtn");
  if (b) b.setAttribute("aria-expanded", "false");
  if (!pop) return;
  document.removeEventListener("keydown", flagsKey, true); document.removeEventListener("pointerdown", flagsAway, true);
  if (now || stillMotion()) { pop.remove(); return; }
  pop.classList.add("out"); setTimeout(() => pop.remove(), 260);
}
const flagsKey = e => { if (e.key === "Escape") { flagsClose(); const b = document.getElementById("langBtn"); if (b) b.focus(); } };
const flagsAway = e => { if (!e.target.closest(".flagpop, #langBtn")) flagsClose(); };
function flagsOpen() {
  if (document.querySelector(".flagpop:not(.out)")) { flagsClose(); return; }
  document.querySelectorAll(".flagpop").forEach(x => x.remove());
  const r = state.prefs.read || "en", btn = document.getElementById("langBtn"); if (!btn) return;
  const opts = [["en", "English"], ["he", "עברית"], ["both", "Both"]].concat(Object.entries(XL.langs).map(([l, x]) => [l, x.name]));
  const pop = document.createElement("div"); pop.className = "flagpop"; pop.setAttribute("role", "radiogroup"); pop.setAttribute("aria-label", "Reading and listening language");
  pop.innerHTML = `<div class="fp-flags">${opts.map(([v, l], i) => `<button role="radio" aria-checked="${r === v}" class="fp-f${r === v ? " on" : ""}" style="--i:${i}" data-act="flagpick" data-v="${v}"${v === "he" || isXl(v) ? ` lang="${v}"` : ""}>${flagSvg(v)}<span>${esc(l)}</span></button>`).join("")}</div>
    <button class="fp-set" data-act="flagset"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>Settings: ${HB.spelling ? "spelling, " : ""}voice, text size</button>`;
  document.body.appendChild(pop);
  btn.setAttribute("aria-expanded", "true");
  document.addEventListener("keydown", flagsKey, true); document.addEventListener("pointerdown", flagsAway, true);
  const f = pop.querySelector(".fp-f.on") || pop.querySelector(".fp-f"); if (f) f.focus({ preventScroll: true });
}
/* ---------- Home's saying card: a saying from Peninei Halakha, one per app open (sayings.js) ----------
   Greeting (Curió, 16 Dec 2026): "Hey Pearl!" and its translations are gone everywhere (¡Hola, Perla! and Olá, Pérola!
   read as offensive in Spanish and Portuguese). SAY_HI is also the welcome screen's heading.
   Every text is copied word for word from a section Pearls carries, in the reading language where we have it (Español,
   Português, Français; English otherwise, Hebrew readers included, since the Hebrew isn't bundled). AI stays marked AI,
   and the credit and link back are on the card (Har Bracha's conditions). It picks once per open and avoids the ones
   shown lately (kept on this device only). Curió, 13 Dec 2026: only Har Bracha's own translations open Home, and only
   short ones (one glance on a phone), so the AI sayings stay in sayings.js unshown and Português gets the English. */
const SAY_MAX = { en: 140 };   // characters; Spanish and French run longer for the same sentence, so 160 there
const SAY_HI = { en: "A pearl for you", es: "Una perla para ti", pt: "Uma pérola para você", fr: "Une perle pour vous", he: "פנינה בשבילכם" };   // offers a pearl, never calls the reader one (Curió)
const SAY = Object.fromEntries(Object.entries(window.PEARLS_SAYINGS || {}).map(([l, a]) => [l, a.filter(e => e[3] === "o" && e[2].length <= (SAY_MAX[l] || 160))]));
const sayLang = () => { const l = uiLang(); return SAY[l] && SAY[l].length ? l : l === "en" ? "en" : ""; };   // never a saying in another language than the page
const sayPicked = {};   // lang -> index, for this app open
function sayPick(l, fresh) {
  const list = SAY[l] || [];
  if (!list.length) return -1;
  if (!fresh && sayPicked[l] != null) return sayPicked[l];
  const seen = store.get("sayseen", {}), recent = (seen[l] || []).filter(i => i < list.length);
  const keep = Math.min(recent.length, Math.floor(list.length * 0.6)), skip = new Set(recent.slice(-keep));
  if (sayPicked[l] != null) skip.add(sayPicked[l]);
  const pool = list.map((_, i) => i).filter(i => !skip.has(i)), i = pool.length ? pool[Math.floor(Math.random() * pool.length)] : 0;
  seen[l] = recent.filter(x => x !== i).concat(i).slice(-120); store.set("sayseen", seen);
  return (sayPicked[l] = i);
}
function sayingCard() {
  const l = sayLang(), i = sayPick(l), e = i >= 0 && SAY[l][i], t = e && BYID[e[0]];
  if (!t) return "";
  const [, sec, text, by] = e, ai = by === "a", hi = SAY_HI[l] || SAY_HI.en;
  const phl = ai ? "he" : l;   // Har Bracha's own text links to their page in that language; AI to the Hebrew behind it
  const tag = ai ? `<span class="kindtag k-ai">AI translation</span>` : l === "en" ? "" : `<span class="kindtag k-official">Official translation</span>`;
  return `<section class="panel saying" aria-label="A saying from Peninei Halakha">
    <div class="say-hi" lang="${l}"><b class="say-hey">${esc(hi)}</b><button class="say-next" data-act="saynext" aria-label="Another one" title="Another one"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12a7 7 0 1 1-2.1-5M19 4v4h-4"/></svg></button></div>
    <blockquote class="say-q" lang="${l}" dir="ltr"><p>${esc(text)}</p></blockquote>
    <div class="say-src"><button class="say-ref" data-act="resumeread" data-id="${t.id}" data-sec="${sec}" aria-label="${esc(R(t.vol.short))} ${t.n}:${sec} · ${esc(R(t.title))}. Read it">${esc(R(t.vol.short))} ${t.n}:${sec} · ${esc(R(t.title))} <span aria-hidden="true">›</span></button>${tag}</div>
    ${phCredit(t, sec, phl)}</section>`;
}
function vHome() {
  setTop(null); setTab("home");
  if (!state.interests) return vOnboard();
  langBtnSync(true);
  const recs = recommend(10), hero = recs[0];
  const resumeList = Object.entries(state.plays).filter(([id, p]) => BYID[id] && !p.done && (p.part || p.pos > 30)).sort((a, b) => b[1].last - a[1].last).slice(0, 6).map(([id]) => BYID[id]);
  const readHere = state.where && BYID[state.where.id] && !state.read[state.where.id] && whereSec(BYID[state.where.id]) > 1 ? BYID[state.where.id] : null;
  const hr = new Date().getHours(), greet = hr < 12 ? "Boker tov" : hr < 18 ? "Good afternoon" : "Erev tov";
  if (STUDY) return studyHome(greet, hero, recs, readHere, resumeList);
  const chip = homeChip(), pinned = pinnedPls();
  // somewhere to go back to: it opens Home, above the saying, so a returning reader starts where they stopped (learner audit 2.3)
  const back = chip === "all" && (readHere || cur() || resumeList.length || pinned.length) ? jumpBack(readHere, resumeList, recs, pinned) : "";
  const books = `<section><div class="sec-h"><h2>The books</h2><button class="more" data-go="books">See all</button></div>
      <div class="shelf">${VOLS.map(volCard).join("")}</div></section>`;
  const shelf = (h, list, more) => list.length ? `<section><div class="sec-h"><h2>${h}</h2>${more || ""}</div><div class="shelf">${list.map(plCard).join("")}</div></section>` : "";
  const allPls = `<button class="more" data-go="library">All playlists</button>`;
  const body = {
    all: () => `${posterCard(greet, hero).replace('class="poster', 'class="poster slim')}
    ${back ? "" : jumpBack(readHere, resumeList, recs, pinned)}
    ${todayShelf()}
    ${calShelf()}
    ${shelf("Made for you", madeForYou(), allPls)}
    ${books}`,
    read: () => `${jumpBack(readHere, [], recs, [], "read")}
    ${dailyCard()}
    ${shabbatPrintCard()}
    ${todayCard()}
    ${books}
    <section><div class="sec-h"><h2>Recommended chapters</h2><button class="more" data-act="playrecs">Play all</button></div>
      <div class="list">${recs.slice(1, 7).map(r => trackRow(r.t, { why: r.why })).join("")}</div></section>`,
    listen: () => `${radioCard()}
    ${jumpBack(null, resumeList, recs, pinned, "listen")}
    ${shelf("Made for you", madeForYou(), allPls)}
    ${shelf("Curated playlists", rankedPresets())}
    ${shelf("Playlists by topic", rankedPresets(topicPls()), allPls)}
    ${shelf("The whole book", bookPls())}`,
    playlists: () => `${shelf("Pinned playlists", pinned)}
    ${shelf("Your playlists", state.mine, `<button class="more" data-act="newpl">New</button>`)}
    ${shelf("Made for you", madeForYou())}
    ${shelf("Curated", rankedPresets())}
    ${shelf("By topic", rankedPresets(topicPls()))}
    ${shelf("By book", bookPls())}
    <button class="panel progresslink" data-go="library"><span><b>Your playlists and lists</b><br><span class="note">Your lists, saved passages and every playlist · pin the ones you use most</span></span><span class="dur">›</span></button>`,
    guides: () => `${guidesShelf()}${calShelf()}`
  };
  view.innerHTML = `
  <div class="view">
    ${homeChipRow(chip)}
    ${back}
    ${chip === "all" ? newVersionCard() : ""}
    ${chip === "all" ? installCard() : ""}
    ${chip === "all" ? sayingCard() : ""}
    ${editionCard()}
    ${chip === "all" ? offlineCard() : ""}
    ${(body[chip] || body.all)()}
    ${chip === "all" ? betaCard() : ""}
    ${aboutFoot()}
  </div>`;
  /* the cards build their drawings up once per app open (app.css .cvplay); returning to Home shows them drawn */
  if (!window.PEARLS_CV_PLAYED) { window.PEARLS_CV_PLAYED = true; const v0 = view.querySelector(".view"); if (v0) v0.classList.add("cvplay"); }
}
/* The second site's Home (study.css styles it). One question per band, in the order a learner asks them: where was I,
   what is today's, how does word by word work, which book. Everything else (Pearls FM, the quiz, guides, playlists,
   recommendations) is one tap away under "More ways to learn", which remembers whether it was open. Nothing is removed. */
function studyHome(greet, hero, recs, readHere, resumeList) {
  const more = state.prefs.homeMore ? " open" : "", hist = !!(cur() || readHere || resumeList.length);   // a way back first, else today's poster
  view.innerHTML = `
  <div class="view study-home">
    <header class="sh-hello"><h1 class="hello">${greet}</h1>
      <p class="sub">Peninei Halakha by Rabbi Eliezer Melamed, to read, to hear, and word by word.</p></header>
    ${homeLang()}
    ${newVersionCard()}
    ${installCard()}
    ${offlineCard()}
    ${hist ? jumpBack(readHere, resumeList, recs) + posterCard(greet, hero) : posterCard(greet, hero) + jumpBack(readHere, resumeList, recs)}
    ${studyHowTo()}
    ${shabbatPrintCard()}
    ${dailyCard()}
    <section><div class="sec-h"><h2>The books</h2><button class="more" data-go="books">See all</button></div>
      <div class="shelf">${VOLS.map(volCard).join("")}</div></section>
    ${calShelf()}
    <details class="moremod"${more}><summary><span class="mm-t">More ways to learn</span><span class="mm-s">Pearls FM, how-to guides, playlists and chapters picked for you</span></summary>
      <div class="view mm-in">
        ${radioCard()}
        ${todayCard()}
        ${guidesShelf()}
        <section><div class="sec-h"><h2>Made for you</h2><button class="more" data-go="library">All playlists</button></div>
          <div class="shelf">${madeForYou().map(plCard).join("")}</div></section>
        <section><div class="sec-h"><h2>Recommended chapters</h2><button class="more" data-act="playrecs">Play all</button></div>
          <div class="list">${recs.slice(1, 7).map(r => trackRow(r.t, { why: r.why })).join("")}</div></section>
        <section><div class="sec-h"><h2>Curated playlists</h2></div>
          <div class="shelf">${rankedPresets().map(plCard).join("")}</div></section>
        <section><div class="sec-h"><h2>Playlists by topic</h2><button class="more" data-go="library">All playlists</button></div>
          <div class="shelf">${rankedPresets(topicPls()).map(plCard).join("")}</div></section>
      </div></details>
    ${betaCard()}
    ${aboutFoot()}
  </div>`;
  const d = view.querySelector(".moremod"); if (d) d.addEventListener("toggle", () => { state.prefs.homeMore = d.open; save.prefs(); });
}
/* word by word, in three steps, with what is whose underneath */
function studyHowTo() {
  if (!FEATURES.interlinear) return "";
  /* a live sample: the opening words of Ḥafetzei Kodesh 1:1 as Har Bracha prints them, with the AI word-by-word lines */
  const W = [["מצווה", "mitsvá", "it is a mitzva"], ["על", "ngal", "on"], ["כל", "kol", "every"], ["איש", "ish", "man"], ["ישראל", "Yisraél", "of Israel"]];
  return `<section class="howto" aria-labelledby="howto-h">
    <div class="ht-top"><span class="ht-kick">New on this site</span><h2 id="howto-h">Read the Hebrew,<br>word by word</h2>
      <p class="sub">Under every Hebrew word, its reading and its meaning. Turn it on in any chapter.</p></div>
    <figure class="ht-demo" aria-label="Sample: the first words of Ḥafetzei Kodesh 1:1, word by word">
      <div class="ht-words" dir="rtl">${W.map((w, i) => `<span class="ht-w" style="--i:${i}"><b lang="he">${w[0]}</b><i>${w[1]}</i><em>${w[2]}</em></span>`).join("")}</div>
      <figcaption><span class="aitag sm">AI translation</span> Ḥafetzei Kodesh 1:1. The Hebrew is Har Bracha's, unchanged.</figcaption>
    </figure>
    <ol class="steps"><li><b>Open a chapter</b></li><li><b>Tap ${I.lang} Language</b></li><li><b>Turn on Transliteration or Translation</b></li></ol>
    <p class="note whose">Where Har Bracha has translated a chapter you read their official translation; where they haven't, Pearls shows an AI translation and says so. The word-by-word lines are always AI translation, in English for now.</p></section>`;
}
/* 2.9 the poster's art for a calendar event: its own scene (a ḥanukkiya lit for tonight, a seder plate, a shofar...), else the book's */
function festArt(c, v) {
  /* lights lit: tonight's count during Ḥanuka (the first night is the eve of the 25th); before it, all eight, as on the last night */
  const lit = c.id === "hanuka" ? (c.start > 1 ? 8 : Math.max(0, Math.min(8, 2 - c.start))) : 0;
  /* the first time Home opens the shamash is carried from light to light, the newest (the leftmost) first and on to the right (Shulḥan Arukh OḤ 676:5),
     and the lights stay lit. Once per app open, and never under reduced motion, which shows the lit state. The order it acts out is
     guidance of ours, so it goes with the guides (HB.ownHalakha). */
  const still = stillMotion();
  const animate = HB.ownHalakha && lit > 0 && !still && (PREVIEW || !window.PEARLS_LIT_PLAYED); if (animate) window.PEARLS_LIT_PLAYED = true;
  return (window.PEARLS_COVERS && PEARLS_COVERS.scene(c.id, { lit, animate })) || coverArt(v);
}
/* 2.9 How to light the ḥanukiya (light.js): Home before and during Ḥanuka, a fold in the Ḥanuka chapters, and #light.
   The night shown starts at tonight's during Ḥanuka (else the first); the card speaks the reading language where it has it. */
const LIGHT_CH = ["05-11", "05-12", "05-13"];
let lightNight = null;
function lightCtx(animate) {
  const h = CAL.find(o => o.id === "hanuka");
  if (lightNight == null) lightNight = h && h.start <= 1 && h.end >= 0 ? Math.max(1, Math.min(8, 2 - h.start)) : 1;
  const L = langPref(), lang = isXl(L) ? L : isPaired() && isXl(pairLang()) ? pairLang() : "en", t = BYID["05-12"];
  const still = stillMotion();
  return { night: lightNight, lang, animate: animate && !still, still, R, esc, ext: I.ext, play: I.play, vol: R(t.vol.short), style: coverStyle(t.vol),
    svg: (n, o) => (window.PEARLS_COVERS && PEARLS_COVERS.scene("hanuka", { ...o, lit: n })) || "",
    src: (ch, sec, label, aria) => `<button class="lc-src" data-act="lightsrc" data-id="05-${ch}" data-sec="${sec}" aria-label="${esc(aria)}">${esc(label)}</button>${phSrc(BYID[`05-${ch}`], sec)}` };
}
function lightCard() { return window.PEARLS_LIGHT && BYID["05-12"] ? PEARLS_LIGHT.html(lightCtx(false)) : ""; }
function lightRedraw(b, animate) {   // a new night or "Show me": draw the card again and, when it moves, run its captions
  const old = b.closest(".lightcard"); if (!old) return;
  const c = lightCtx(animate), tmp = document.createElement("div"); tmp.innerHTML = PEARLS_LIGHT.html(c);
  const card = tmp.firstElementChild, ob = old.querySelector(".lc-before"), nb = card.querySelector(".lc-before");
  if (ob && nb) nb.open = ob.open;   // keep "Before you start" as the reader left it
  old.replaceWith(card);
  if (c.animate) PEARLS_LIGHT.run(card, c); else PEARLS_LIGHT.stop();
  const f = card.querySelector(b.dataset.act === "lightnight" ? `[data-act="lightnight"][data-n="${lightNight}"]` : ".lc-play"); if (f) f.focus({ preventScroll: true });
}
function vLight() {
  setTop("How to light"); setTab("home");
  if (!guidesOn()) return guidesOff();
  if (!window.PEARLS_LIGHT || !BYID["05-12"]) { view.innerHTML = `<div class="view"><p class="note">Not available in this version.</p></div>`; return; }
  const c = lightCtx(true);   // arriving here (from the ḥanukiya on Home) shows the lighting once
  view.innerHTML = `<div class="view">${PEARLS_LIGHT.html(c)}</div>`;
  if (c.animate) PEARLS_LIGHT.run(view.querySelector(".lightcard"), c); else PEARLS_LIGHT.stop();
}
/* 2.9 How-to guides (guides.js): Shabbat's rites step by step, and the 39 melakhot. A page per rite (#guide-shabbat-kiddush),
   an index (#guides), a fold in each rite's chapters and a Home shelf. Settings → How-to guides (prefs.guides, on unless turned off)
   hides all of them, the Ḥanuka card (light.js) included. */
const guidesOn = () => HB.ownHalakha && state.prefs.guides !== false;   // HB.ownHalakha false: hidden, whatever Settings says
const guideCustom = {};   // the custom picked per rite (berakha before or after lighting; a group of melakhot), this session
function guideCtx(gid, rid, animate, fold) {
  const G = window.PEARLS_GUIDES, gd = G && G.guide(gid), r = gd && G.rite(gid, rid); if (!r) return null;
  const v = VOLS.find(x => x.book === gd.vol), L = langPref(), lang = isXl(L) ? L : isPaired() && isXl(pairLang()) ? pairLang() : "en";
  const still = stillMotion();
  return { gid, rid: r.id, custom: guideCustom[`${gid}-${r.id}`], lang, animate: animate && !still, still, fold: !!fold, R, esc, ext: I.ext, play: I.play,
    style: v ? coverStyle(v) : "",
    src: (id, sec) => { const t = BYID[id]; if (!t) return ""; const l = `${R(t.vol.short)} ${t.n}:${sec}`;
      return `<button class="lc-src" data-act="lightsrc" data-id="${id}" data-sec="${sec}" aria-label="Read Peninei Halakha, ${esc(l)}">${esc(l)}</button>${phSrc(t, sec)}`; } };
}
function guideRedraw(card, animate, b) {   // a custom picked or "Show me": draw the card again and, when it moves, run its steps
  const c = guideCtx(card.dataset.gid, card.dataset.rite, animate, !!card.closest(".lightfold")); if (!c) return;
  const tmp = document.createElement("div"); tmp.innerHTML = PEARLS_GUIDES.html(c);
  const nc = tmp.firstElementChild, ob = card.querySelector(".lc-before"), nb = nc.querySelector(".lc-before");
  if (ob && nb && ob.tagName === "DETAILS") nb.open = ob.open;
  card.replaceWith(nc);
  if (c.animate) PEARLS_GUIDES.run(nc, c); else PEARLS_GUIDES.stop();
  const f = nc.querySelector(b && b.dataset.act === "guidecustom" ? `[data-act="guidecustom"][data-v="${b.dataset.v}"]` : ".lc-play"); if (f) f.focus({ preventScroll: true });
}
function guideFold(t) {
  const G = window.PEARLS_GUIDES, f = guidesOn() && G && G.forChapter(t.id); if (!f) return "";
  return `<details class="lightfold guidefold"><summary><span>${esc(R(f.name.includes(G.guide(f.gid).name) ? f.name : `${G.guide(f.gid).name}: ${f.name}`))}, step by step</span><span class="more">Open</span></summary>${G.html(guideCtx(f.gid, f.rid, false, true))}</details>`;
}
/* the guides, the festival nearest on the calendar first (Shabbat always first) */
function guidesByDate() {
  const G = window.PEARLS_GUIDES; if (!G) return [];
  const near = gd => { if (!gd.cal) return -1; if (!gd.cal.length) return 1000; const i = CAL.findIndex(o => gd.cal.includes(o.id)); return i < 0 ? 999 : i; };
  return G.GUIDES.slice().sort((a, b) => near(a) - near(b));
}
const riteTile = (gd, r) => { const v = VOLS.find(x => x.book === gd.vol);
  return { href: `#guide-${gd.id}-${r.id}`, name: r.name, sub: gd.name, art: PEARLS_GUIDES.thumb(gd.id, r.id), style: v ? coverStyle(v) : "" }; };
function lightTile() {
  return window.PEARLS_LIGHT && BYID["05-12"] ? { href: "#light", name: "Lighting the ĥanukiya", sub: "Ĥanuka", style: coverStyle(BYID["05-12"].vol),
    art: (window.PEARLS_COVERS && PEARLS_COVERS.scene("hanuka", { lit: 8 })) || "" } : null;
}
/* Home: the nearest festival's guides (Ḥanuka's when it is nearest), then Shabbat's */
function guideTiles() {
  const G = window.PEARLS_GUIDES; if (!G) return [];
  const all = guidesByDate(), shab = all.find(gd => !gd.cal), fest = all.find(gd => gd.cal && gd.cal.length), light = lightTile();
  const hi = CAL.findIndex(o => o.id === "hanuka"), fi = fest ? CAL.findIndex(o => fest.cal.includes(o.id)) : -1;
  const lightFirst = light && hi >= 0 && (fi < 0 || hi < fi);
  const tiles = [];
  if (lightFirst) tiles.push(light); else if (fest) fest.rites.forEach(r => tiles.push(riteTile(fest, r)));
  if (shab) shab.rites.forEach(r => tiles.push(riteTile(shab, r)));
  if (lightFirst && fest) fest.rites.forEach(r => tiles.push(riteTile(fest, r))); else if (light) tiles.push(light);
  return tiles;
}
const guideTile = x => `<a class="gtile" href="${x.href}"><span class="gtile-art tint" style="${x.style}">${x.art}</span><span class="gtile-tx"><b>${esc(R(x.name))}</b><small>${esc(R(x.sub))}</small></span></a>`;
function guidesShelf() {
  if (!guidesOn()) return ""; const tiles = guideTiles(); if (!tiles.length) return "";
  return `<section><div class="sec-h"><h2>How-to guides</h2><button class="more" data-go="guides">See all</button></div><div class="shelf">${tiles.map(guideTile).join("")}</div></section>`;
}
function guidesOff() {
  if (!HB.ownHalakha) { view.innerHTML = `<div class="view"><section class="panel"><p style="margin:0 0 10px">The how-to guides aren't available in this version. Pearls shows Peninei Halakha as Yeshivat Har Bracha publishes it.</p><a class="btn gold" href="#">Home</a></section></div>`; return; }
  view.innerHTML = `<div class="view"><section class="panel"><p style="margin:0 0 10px">How-to guides are turned off.</p><button class="btn gold" data-act="guideson">Turn them on</button></section></div>`;
}
function vGuides() {
  setTop("How-to guides"); setTab("home");
  if (!guidesOn()) return guidesOff();
  const G = window.PEARLS_GUIDES, light = lightTile();
  const groups = guidesByDate().map(gd => `<section class="gd-idx"><h2>${esc(R(gd.name))} <span class="gd-ihe" lang="he" dir="rtl">${esc(gd.he)}</span></h2>
    <div class="gtiles">${gd.rites.map(r => guideTile(riteTile(gd, r))).join("")}</div></section>`);
  if (light) groups.push(`<section class="gd-idx"><h2>Ĥanuka <span class="gd-ihe" lang="he" dir="rtl">חנוכה</span></h2><div class="gtiles">${guideTile(light)}</div></section>`);
  view.innerHTML = `<div class="view"><p class="note" style="margin:0">Step by step, with the berakhot and the Peninei Halakha section behind each step. The festival nearest on the calendar comes first.</p>
    ${groups.join("")}
    <p class="note">You can hide the guides in Settings → How-to guides.</p></div>`;
}
/* The review site's only Home (REVIEW): says what this is, then every guide and the lighting page, in the order guides.js lists
   them (not by today's date, so a reviewer always finds them in the same place), Ĥanuka last. */
function vReviewHome() {
  setTop(null); setTab("home");
  const G = window.PEARLS_GUIDES, light = lightTile();
  const groups = G ? G.GUIDES.map(gd => `<section class="gd-idx"><h2>${esc(R(gd.name))} <span class="gd-ihe" lang="he" dir="rtl">${esc(gd.he)}</span></h2>
    <div class="gtiles">${gd.rites.map(r => guideTile(riteTile(gd, r))).join("")}</div></section>`) : [];
  if (light) groups.push(`<section class="gd-idx"><h2>Ĥanuka <span class="gd-ihe" lang="he" dir="rtl">חנוכה</span></h2><div class="gtiles">${guideTile(light)}</div></section>`);
  view.innerHTML = `<div class="view"><section class="panel rv-intro"><h2 style="margin:0 0 6px">For Yeshivat Har Bracha's review</h2>
    <p class="note" style="margin:0 0 8px">A private preview of the step-by-step guides and the page on lighting the ĥanukiya, with their animations. Each step names its berakha where there is one and links the Peninei Halakha section it comes from (on this page, and on ph.yhb.org.il). Nothing here is published in Pearls: the main site and the apps do not show these pages.</p>
    <p class="note" style="margin:0">Open any guide, press "Show me" to play it, and tell us what to change. We will update this site as the guides change, and add new ones here first.</p></section>
    ${groups.join("")}</div>`;
}
function vGuide(path) {
  const G = window.PEARLS_GUIDES, m = /^([a-z]+)(?:-([a-z0-9]+))?$/.exec(path || ""), gd = G && m && G.guide(m[1]);
  if (!gd) return vGuides();
  setTop(gd.name); setTab("home");
  if (!guidesOn()) return guidesOff();
  const r = G.rite(gd.id, m[2]), c = guideCtx(gd.id, r.id, true);
  view.innerHTML = `<div class="view"><nav class="chips gd-tabs" aria-label="${esc(R(gd.name))} guides">${gd.rites.map(x => `<a class="chip${x.id === r.id ? " on" : ""}" href="#guide-${gd.id}-${x.id}"${x.id === r.id ? ' aria-current="page"' : ""}>${esc(R(x.name))}</a>`).join("")}</nav>
    ${G.html(c)}<p class="note"><a href="#guides" style="color:var(--gold-2)">All how-to guides</a></p></div>`;
  if (c.animate) G.run(view.querySelector(".guidecard"), c); else G.stop();
}
/* The poster's headline: "Get ready for" only before the festival; during Ḥanuka, tonight's night (the first night is the eve of the 25th) */
function posterHead(c) {
  const name = R(c.name);
  if (c.id === "hanuka" && c.start <= 1) { const n = 2 - c.start; return n <= 8 ? `${name}: night ${n} tonight` : `${name}: the last day`; }
  return c.start > 0 ? `Get ready for ${name.replace(/^The /, "the ")}` : name;
}
/* 2.8 the poster at the top of Home: what's coming on the calendar, else the chapter Pearls recommends, drawn with its book's art */
function posterCard(greet, hero) {
  const when = `${HEB ? `<span class="hebdate">${HEB.day} ${esc(HEB.month)} ${esc(HEB.year)}</span><span> · </span>` : ""}${esc(CAL_NOW.length ? `${R(CAL_NOW[0].name)} ${calWhen(CAL_NOW[0])}` : SEASON.label)}${PREVIEW ? ' · preview' : ''}`;
  const c = CAL_NOW.find(o => o.ids.some(id => BYID[id]));
  if (c) {
    const ids = c.ids.filter(id => BYID[id]), v = BYID[ids[0]].vol, d = plDur(ids);
    /* Ḥanuka: the ḥanukiya is the way in to "How to light" (#light) */
    const art = c.id === "hanuka" && window.PEARLS_LIGHT && guidesOn()
      ? `<a class="poster-art poster-tap" href="#light" aria-label="How to light the ĥanukiya, night by night">${festArt(c, v)}<span class="poster-hint" aria-hidden="true">How to light ›</span></a>`
      : `<div class="poster-art">${festArt(c, v)}</div>`;
    return `<section class="poster tint" style="${coverStyle(v)}">${art}
      <div class="poster-body"><div class="eyebrow">${when}</div>
        <h1 class="hello">${esc(posterHead(c))}</h1>
        <div class="row"><button class="btn gold" data-act="playpl" data-id="cal-${c.id}">${I.play}Play ${ids.length} chapter${ids.length > 1 ? "s" : ""}${mins(d) ? ` · ${mins(d)}` : ""}</button>
          <button class="btn ghost" data-act="playlist" data-id="cal-${c.id}">${I.read}Read</button></div></div></section>`;
  }
  if (!hero) return `<section class="poster"><div class="poster-body"><div class="eyebrow">${when}</div><h1 class="hello">${greet}. <em>One pearl</em> at a time.</h1></div></section>`;
  const t = hero.t;
  return `<section class="poster tint" style="${coverStyle(t.vol)}"><div class="poster-art">${coverArt(t.vol, t)}</div>
    <div class="poster-body"><div class="eyebrow">${when}</div>
      <h1 class="hello">${esc(R(t.title))}</h1>${t.titleHe ? `<div class="hesub" lang="he" dir="rtl">${esc(t.titleHe)}</div>` : ""}
      <div class="why">${esc(hero.why || `${R(t.vol.title)} · chapter ${t.n}`)}${dur(t) ? ` · ${mins(dur(t))}` : ""}</div>
      <div class="row">${hasHe(t) || hasEn(t) ? `<button class="btn gold" data-act="play" data-id="${t.id}">${I.play}Listen</button>` : ""}
        <button class="btn ghost" data-act="chapter" data-id="${t.id}">${I.read}${heVol(t) && !t.translated ? "Read the Hebrew" : "Read"}</button></div></div></section>`;
}
/* Home is built like a music app's (Curió, 14 Dec 2026): filter chips at the top reshape the page (All, Read, Listen,
   Playlists, and Guides where the guides are on); a quick grid of what you were last in; then short shelves you swipe
   sideways, so the page stays short on a phone. The chip is remembered on this device (prefs.homeChip). */
const HOME_CHIPS = () => [["all", "All"], ["read", "Read"], ["listen", "Listen"], ["playlists", "Playlists"]].concat(guidesOn() ? [["guides", "Guides"]] : []);
const homeChip = () => { const c = state.prefs.homeChip; return HOME_CHIPS().some(([k]) => k === c) ? c : "all"; };
const homeChipRow = c => `<div class="homechips" role="group" aria-label="Show on Home">${HOME_CHIPS().map(([k, l]) => `<button aria-pressed="${c === k}" class="chip${c === k ? " on" : ""}" data-act="homechip" data-v="${k}">${l}</button>`).join("")}</div>`;
/* pinned playlists (Library and every playlist page have Pin): first in the quick grid and in Playlists */
const pinnedPls = () => (state.prefs.pins || []).map(findPlaylist).filter(Boolean);
const isPinned = id => (state.prefs.pins || []).includes(id);
function togglePin(id) {
  const pins = (state.prefs.pins || []).filter(x => x !== id);
  if (!isPinned(id)) pins.unshift(id);
  state.prefs.pins = pins.slice(0, 12); save.prefs();
  toast(isPinned(id) ? "Pinned to Home and your library" : "Unpinned");
}
/* "Today": square cards for what the day holds. The Daily Pearl, Pearls FM, Print for Shabbat (Thursday and Friday), your plan */
const sqCard = (o) => `<button class="sqcard${o.cls ? " " + o.cls : ""}" ${o.act}><span class="sq-art${o.style ? " tint" : ""}"${o.style ? ` style="${o.style}"` : ""}>${o.art || ""}</span><b>${esc(o.title)}</b><small>${esc(o.eye)}</small></button>`;
function todayShelf() {
  const tiles = [], d = DAILY && DAILY.forDate(new Date());
  if (d) { const first = dpItems(d.parts).find(x => x.t);
    if (first) tiles.push(sqCard({ art: art(first.t), title: dpRef(d.parts), eye: "Today's Pearl · two halakhot", act: `data-act="resumeread" data-id="${first.t.id}" data-sec="${first.sec}"` })); }
  const live = onAir(), t = live ? cur() : null;
  tiles.push(sqCard({ cls: "sq-fm", art: `<svg viewBox="0 0 24 24" width="54" height="54" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="13" r="2"/><path d="M8.5 9.5a5 5 0 0 0 0 7M15.5 9.5a5 5 0 0 1 0 7M5.6 6.6a9 9 0 0 0 0 12.8M18.4 6.6a9 9 0 0 1 0 12.8"/></svg><i>FM</i>`,
    title: live ? R(t.title) : "Tune in", eye: live ? (audio.paused ? "Pearls FM · paused" : "Pearls FM · on air") : "Pearls FM · one tap and listen", act: live ? `data-act="np"` : `data-act="radio"` }));
  if (shabbatPrintCard()) tiles.push(sqCard({ cls: "sq-ic", art: I.print, title: "Print for Shabbat", eye: gbDate(comingShabbat()), act: `data-act="printshabbat"` }));
  const plan = state.plan && todayItems().map(id => BYID[id]).find(x => x && !isDone(x.id));
  tiles.push(plan ? sqCard({ art: art(plan), title: R(plan.title), eye: "Your daily plan", act: `data-act="chapter" data-id="${plan.id}"` })
    : sqCard({ cls: "sq-ic", art: I.clock, title: "Set a daily plan", eye: "A little every day", act: `data-act="plan"` }));
  return `<section><div class="sec-h"><h2>Today</h2>${d ? `<button class="more" data-go="daily">This week</button>` : ""}</div><div class="shelf">${tiles.join("")}</div></section>`;
}
/* "Jump back in": what's in the player, where you stopped reading, what you were partway through, then recommendations */
function jumpBack(readHere, resumeList, recs, pins = [], mode) {
  const seen = new Set(), tiles = [];
  pins.slice(0, 2).forEach(pl => { if (tiles.length < 6) tiles.push(`<button class="jb jb-pl" data-act="playlist" data-id="${pl.id}">${plArt(pl).replace(/<div class="badge">.*?<\/div>/, "")}<span><b>${esc(R(pl.name))}</b><small>Pinned · ${nCh(pl.tracks.length)}</small></span></button>`); });
  const add = (t, act, sec, sub) => { if (!t || seen.has(t.id) || tiles.length >= 6) return; seen.add(t.id);
    tiles.push(`<button class="jb" data-act="${act}" data-id="${t.id}"${sec ? ` data-sec="${sec}"` : ""}>${art(t)}<span><b>${esc(R(t.title))}</b><small>${esc(sub)}</small></span></button>`); };
  const c = mode === "read" ? null : cur(); if (c) add(c, "readalong", 0, audio.paused ? "In the player" : "Listening now");
  if (readHere) add(readHere, "resumeread", whereSec(readHere), `Reading · section ${whereSec(readHere)}`);
  resumeList.forEach(t => add(t, "chapter", 0, `${R(t.vol.short)} ${t.n} · partway`));
  if (mode === "read") Object.entries(state.plays).filter(([id, p]) => BYID[id] && !p.done).sort((a, b) => b[1].last - a[1].last).forEach(([id]) => add(BYID[id], "chapter", 0, `${R(BYID[id].vol.short)} ${BYID[id].n}`));
  // a way back holds only what the reader played, opened or pinned; suggestions stay under "For you", never mixed in
  // (learner audit 15 and 18 Dec: a stranger's chapter beside your own looks like something you started)
  const hist = tiles.length > 0;
  if (!hist) { recs.slice(1).forEach(r => add(r.t, "chapter", 0, `${R(r.t.vol.short)} ${r.t.n}`)); if (tiles.length < 2) return ""; if (tiles.length % 2) tiles.pop(); }
  return `<section><div class="sec-h"><h2>${!hist ? "For you" : mode === "read" ? "Keep reading" : mode === "listen" ? "Keep listening" : "Jump back in"}</h2></div><div class="jbgrid">${tiles.join("")}</div></section>`;
}
/* ---------- the Daily Pearl: Peninei Halakha's own two halakhot a day (daily-pearl.js) ---------- */
const DAILY = window.PH_DAILY;
// (the schedule is the Hebrew's, so its section numbers are moved to the edition on screen)
const dpGo = (t, n) => secMove(t, n, "he", edShown(t));
const dpHalakha = (t, n) => { const k = t && dpGo(t, n), st = k && secTitle(t, k - 1); return st || `Halakha ${n}`; };
function dpItems(parts) {   // [{t, sec}] for every halakha that day, in order
  const out = [];
  for (const p of parts) {
    const t = BYID[`${p.book}-${String(p.ch).padStart(2, "0")}`];
    const to = p.to == null ? (t && edLen(t, "he") || p.from) : p.to;
    for (let n = p.from; n <= to; n++) out.push({ t, book: p.book, ch: p.ch, sec: n });
  }
  return out;
}
function dpRef(parts) {   // "Kashrut 11:12–13", "Days of Awe 10:18 · Kashrut 1:1"
  const vol = b => { const v = VOLS.find(x => x.book === b); return v ? R(v.short) : `Book ${b}`; };
  const out = []; let i = 0;
  while (i < parts.length) {
    const a = parts[i], b = parts[i + 1];
    if (b && b.book === a.book && a.to == null) { out.push(`${vol(a.book)} ${a.ch}:${a.from}–${b.ch}:${b.to}`); i += 2; }
    else { out.push(`${vol(a.book)} ${a.ch}:${a.from}${a.to != null && a.to !== a.from ? `–${a.to}` : ""}`); i++; }
  }
  return out.join(" · ");
}
const dpRow = it => it.t
  ? `<button class="dprow" data-act="resumeread" data-id="${it.t.id}" data-sec="${dpGo(it.t, it.sec) || 1}"><span class="n">${it.ch}:${it.sec}</span><span class="tx"><b dir="auto">${esc(dpHalakha(it.t, it.sec))}</b><span class="m" dir="auto">${esc(R(it.t.title))}</span></span><span class="dur">›</span></button>`
  : `<div class="dprow"><span class="n">${it.ch}:${it.sec}</span><span class="tx"><b>Halakha ${it.sec}</b><span class="m">Not in Pearls yet</span></span></div>`;
function dailyCard() {
  if (!DAILY) return "";
  const d = DAILY.forDate(new Date());
  if (!d) return `<section class="panel daily"><div class="eyebrow">The Daily Pearl · <span lang="he" dir="rtl">הפנינה היומית</span></div>
    <p class="note" style="margin:0">Peninei Halakha's daily study runs on a schedule they publish each year. Pearls has it up to ${esc(new Date(DAILY.last() + "T12:00:00").toLocaleDateString(uiLoc(), { day: "numeric", month: "long", year: "numeric" }))}; the next one isn't in this version yet.${window.PEARLS_PROXY ? " Pearls looks for it on Peninei Halakha's site once a day and adds it when it's out." : ""}</p>
    <div><a class="btn line" href="${DAILY.page}" target="_blank" rel="noopener">${I.ext}The Daily Pearl on Peninei Halakha</a></div></section>`;
  const items = dpItems(d.parts), first = items.find(x => x.t), kinds = [...new Set(items.filter(x => x.t).map(x => kindOf(x.t)))];
  const dv = first && first.t.vol, da = dv ? coverArt(dv, first.t) : "";
  return `<section class="panel daily${da ? " tint" : ""}"${da ? ` style="${coverStyle(dv)}"` : ""}>${da ? `<div class="daily-art" aria-hidden="true">${da}</div>` : ""}<div class="sec-h"><div class="eyebrow">The Daily Pearl · <span lang="he" dir="rtl" style="white-space:nowrap">הפנינה היומית</span></div></div>
    <div class="dphead"><b>${esc(dpRef(d.parts))}</b><span class="kinds">${kinds.map(kindTag).join("")}</span></div>
    <div class="list">${items.map(dpRow).join("")}</div>
    ${first ? `<div class="row"><button class="btn gold" data-act="resumeread" data-id="${first.t.id}" data-sec="${first.sec}">${I.read}${kindOf(first.t) === "he" ? "Read the Hebrew" : "Read today's halakhot"}</button><button class="btn line" data-go="daily">This week</button></div>` : `<div class="row"><button class="btn line" data-go="daily">This week</button></div>`}
    <p class="note" style="margin:0">Two halakhot a day, the order Peninei Halakha's own study follows.</p></section>`;
}
/* Pearls FM: one tap, nothing to choose. Today's Daily Pearl chapters first, then the book on in order ("Continue the book").
   Plays the recordings from Har Bracha's site as everywhere else; nothing is rebroadcast. The card shows today's line-up
   before you tune in, and what is on air (with Pause and Skip) while it plays. */
function radioIds() {
  const d = DAILY && DAILY.forDate(new Date()), ids = [];
  if (d) for (const it of dpItems(d.parts)) if (it.t && playable(it.t) && !ids.includes(it.t.id)) ids.push(it.t.id);
  if (!ids.length) { const f = TRACKS.filter(playable).sort((a, b) => VOLS.indexOf(a.vol) - VOLS.indexOf(b.vol) || a.n - b.n).find(t => !(state.plays[t.id] || {}).done); if (f) ids.push(f.id); }
  return ids;
}
function radioStart() {
  const ids = radioIds();
  if (!ids.length) { toast("No recording to play yet."); return; }
  playQueue(ids, 0, "radio");   // Continue the book for this listen only (playMode); the saved order stays
}
const onAir = () => P.ctx === "radio" && !!cur();
function fmDial(live) {   // a flat tuning strip: ticks, and the needle on the station
  const ticks = Array.from({ length: 41 }, (_, i) => `<i style="--h:${i % 5 ? 30 : 60}%"></i>`).join("");
  return `<div class="fm-dial${live ? " live" : ""}" aria-hidden="true"><div class="fm-ticks">${ticks}</div><b class="fm-needle"></b><span class="fm-nums"><span>88</span><span>94</span><span>100</span><span>106</span></span></div>`;
}
/* The spectrum is one tap to show and one tap to hide, right where it plays (and still the Spectrum pill in Now Playing). */
function specBlock(cls) {
  return state.prefs.spectrum
    ? `<button class="spec-tap" data-act="spectrum" aria-pressed="true" aria-label="Hide the sound"><canvas class="spec ${cls}" aria-hidden="true"></canvas><span class="spec-hint">Tap to hide</span></button>${cls === "np-spec" ? `<span class="spec-note" hidden></span>` : ""}`
    : `<button class="spec-show" data-act="spectrum" aria-pressed="false">${I.wave}Show the sound</button>`;
}
function radioCard() {
  const live = onAir(), t = live ? cur() : null, playing = live && !audio.paused;
  let body;
  if (live) {
    const nx = upcoming(2).filter(i => i !== t.id).map(i => BYID[i]).filter(Boolean)[0];
    body = `<div class="fm-now"><button class="iconbtn fm-wave ${state.prefs.spectrum ? "on" : ""}" data-act="spectrum" aria-pressed="${!!state.prefs.spectrum}" aria-label="${state.prefs.spectrum ? "Hide" : "Show"} the sound" title="${state.prefs.spectrum ? "Hide" : "Show"} the sound">${I.wave}</button><span class="fm-air${playing ? " on" : ""}">${playing ? "On air" : "Paused"}</span>
        <b class="fm-title">${esc(R(t.title))}</b><span class="note">${esc(R(t.vol.title))} · chapter ${t.n} · section ${P.part + 1}</span>
        ${nx ? `<span class="note fm-next">Next: ${esc(R(nx.title))}</span>` : ""}</div>
      ${state.prefs.spectrum ? `<button class="spec-tap" data-act="spectrum" aria-pressed="true" aria-label="Hide the sound"><canvas class="spec fm-spec" aria-hidden="true"></canvas></button>` : ""}
      <div class="row fm-btns"><button class="fm-play" data-act="toggle" aria-label="${playing ? "Pause" : "Play"}">${playing ? I.pause : I.play}</button>
        <button class="btn line" data-act="next">${I.next}Skip</button><button class="btn line" data-act="np">Now playing</button>${P.lang === "tts" ? `<button class="btn line" data-act="voice">Voice</button>` : ""}</div>`;
  } else {
    const ids = radioIds().slice(0, 3).map(i => BYID[i]).filter(Boolean);
    body = `<p class="note" style="margin:0">One tap and listen: today's Daily Pearl first, then the book carries on, chapter after chapter.</p>
      ${ids.length ? `<ol class="fm-line">${ids.map((x, i) => `<li><span class="fm-k">${i ? "Then" : "First"}</span>${esc(R(x.title))}<span class="note"> · ${esc(R(x.vol.title))} ${x.n}</span></li>`).join("")}<li><span class="fm-k">After</span>the book carries on</li></ol>` : ""}
      <div class="row fm-btns"><button class="fm-play" data-act="radio" aria-label="Tune in">${I.play}</button><b class="fm-cta">Tune in</b></div>`;
  }
  return `<section class="panel fmcard${live ? " live" : ""}" data-fm><div class="fm-head"><div class="eyebrow">Pearls FM</div>${fmDial(playing)}</div>${body}</section>`;
}
let fmLast = "";
function paintFM() { const c = $(".fmcard[data-fm]"); if (!c) return; const h = radioCard(); if (h === fmLast && c.isConnected && c.dataset.k === "1") return; fmLast = h; c.outerHTML = h; const n = $(".fmcard[data-fm]"); if (n) n.dataset.k = "1"; SPEC.wire(); }
/* The spectrum (Now Playing → Spectrum; prefs.spectrum): the real sound of what is playing, drawn as it plays. Nothing is
   faked or animated for show: the audio is decoded on the device (at 8 kHz, the range of a voice), cut into 30 frames a
   second, and each frame's energy in 28 bands from 80 Hz to 4 kHz is drawn when the player reaches it. It never touches
   the playback path (no Web Audio routing, which an iPad left silent and which stops a locked phone's audio), so it can't
   change what you hear. It works for the AI voice and for recordings on this device; a stream from Har Bracha's site is
   measured only if their server lets a page read it (CORS), otherwise the card says so. The device voice gives no sound
   a page can measure. */
const SPEC = (() => {
  const FPS = 30, SR = 8000, N = 256, B = 28, cache = new Map(), fail = new Set();
  let raf = 0, busy = null;
  const win = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1)));
  const edges = Array.from({ length: B + 1 }, (_, i) => Math.round(80 * Math.pow(4000 / 80, i / B) / (SR / N)));
  function fft(re, im) {   // in place, radix 2
    for (let i = 1, j = 0; i < N; i++) { let bit = N >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
    for (let len = 2; len <= N; len <<= 1) { const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
      for (let i = 0; i < N; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const u = i + k, v = u + len / 2, tr = re[v] * cr - im[v] * ci, ti = re[v] * ci + im[v] * cr;
        re[v] = re[u] - tr; im[v] = im[u] - ti; re[u] += tr; im[u] += ti; const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr; } } }
  }
  async function analyse(url) {
    const buf = await (await fetch(url, url.startsWith("blob:") || url.startsWith(location.origin) ? {} : { mode: "cors" })).arrayBuffer();
    const pcm = (await new OfflineAudioContext(1, 1, SR).decodeAudioData(buf)).getChannelData(0);
    const hop = SR / FPS, n = Math.max(1, Math.floor((pcm.length - N) / hop)), out = new Float32Array(n * B), re = new Float32Array(N), im = new Float32Array(N);
    for (let f = 0; f < n; f++) {
      const o = Math.round(f * hop); for (let i = 0; i < N; i++) { re[i] = (pcm[o + i] || 0) * win[i]; im[i] = 0; }
      fft(re, im);
      for (let b = 0; b < B; b++) { let e = 0; const lo = edges[b], hi = Math.max(lo + 1, edges[b + 1]); for (let k = lo; k < hi; k++) e += re[k] * re[k] + im[k] * im[k]; out[f * B + b] = 10 * Math.log10(e / (hi - lo) + 1e-9); }
      if (f % 3000 === 2999) await new Promise(r => setTimeout(r));
    }
    const sorted = Float32Array.from(out).sort(), top = sorted[Math.floor(sorted.length * .985)], floor = top - 50;   // the loudest moments reach the top
    const v = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) v[i] = Math.max(0, Math.min(255, (out[i] - floor) / (top - floor) * 255));
    return { n, v };
  }
  function frames(url) {
    if (cache.has(url)) return cache.get(url);
    if (fail.has(url) || busy === url) return null;
    busy = url; analyse(url).then(d => { if (cache.size > 24) cache.delete(cache.keys().next().value); cache.set(url, d); }, () => fail.add(url)).finally(() => { busy = null; });
    return null;
  }
  const ink = (c, v, d) => getComputedStyle(c).getPropertyValue(v).trim() || d;
  /* Strings of pearls: the voice's low notes sit in the middle and the high ones spread outward, mirrored left and right,
     and each string lights from the centre line up and down. A brighter pearl marks where a string last reached and
     sinks slowly back. Flat circles only (the flat rule): no gradient, no blur, no glow. */
  function pearls(c, f, d, still) {
    const w = c.clientWidth, h = c.clientHeight, dpr = devicePixelRatio || 1; if (!w || !h) return;
    if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const g = c.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const pitch = Math.max(6, Math.min(9, h / 10)), r = pitch * .36, half = Math.max(2, Math.floor((h / 2 - r) / pitch));
    let cols = Math.floor(w / pitch); if (!(cols % 2)) cols--;
    const mid = (cols - 1) / 2, x0 = (w - (cols - 1) * pitch) / 2, cy = h / 2;
    if (!c._v || c._v.length !== cols) { c._v = new Float32Array(cols); c._pk = new Float32Array(cols); c._hold = new Uint8Array(cols); }
    const V = c._v, PK = c._pk, H = c._hold, gold = ink(c, "--gold-2", "#c9a45c"), lit = ink(c, "--pearl", "#f4eee2");
    for (let i = 0; i < cols; i++) {
      const k = Math.abs(i - mid), lo = Math.floor(k / (mid + 1) * B), hi = Math.max(lo + 1, Math.floor((k + 1) / (mid + 1) * B));
      let t = 0; if (f >= 0) for (let b = lo; b < hi && b < B; b++) t = Math.max(t, d.v[f * B + b] / 255);
      t *= 1 - .25 * k / (mid + 1);   // the edges of the necklace stay a little quieter
      V[i] = Math.max(t, V[i] * (still ? 0 : .84));
      if (V[i] >= PK[i]) { PK[i] = V[i]; H[i] = 14; } else if (H[i]) H[i]--; else PK[i] = Math.max(0, PK[i] - .035);
    }
    g.fillStyle = gold;
    for (let i = 0; i < cols; i++) {   // the string itself: every pearl there, faintly
      const x = x0 + i * pitch, n = Math.round(V[i] * half), p = Math.round(PK[i] * half);
      for (let j = 0; j <= half; j++) for (const s of j ? [-1, 1] : [1]) {
        const on = j <= n, pk = j === p && p > n;
        g.globalAlpha = on ? 1 : pk ? 1 : .16; g.fillStyle = pk ? lit : gold;
        g.beginPath(); g.arc(x, cy + s * j * pitch, on ? r : pk ? r * .8 : r * .62, 0, 2 * Math.PI); g.fill();
      }
    }
    g.globalAlpha = 1;
  }
  function draw() {
    raf = 0;
    const cs = [...document.querySelectorAll("canvas.spec")]; if (!cs.length || !state.prefs.spectrum) return;
    const m = audio.media, url = m && (m.currentSrc || m.src), d = url && frames(url);
    const note = !audio.speaking || audio.neural ? (url && fail.has(url) ? "Har Bracha's server doesn't let a page measure this stream. Download the chapter to see its spectrum." : "") : "The device voice gives no sound a page can measure. A natural voice (Settings → Voice) or a recording shows it.";
    document.querySelectorAll(".spec-note").forEach(e => { e.textContent = note; e.hidden = !note; });
    const f = d && m && !m.paused ? Math.min(d.n - 1, Math.floor(m.currentTime * FPS)) : -1;
    const still0 = stillMotion();
    for (const c of cs) pearls(c, f, d, still0);
    const still = stillMotion();
    if (m && !m.paused) raf = still ? setTimeout(() => requestAnimationFrame(draw), 250) && 1 : requestAnimationFrame(draw);
    else if (cs.some(c => c._v && (c._v.some(x => x > .01) || c._pk.some(x => x > .01)))) raf = requestAnimationFrame(draw);
  }
  return { wire() { if (!raf) raf = requestAnimationFrame(draw); }, frames, analyse };
})();
["play", "pause", "timeupdate", "loadedmetadata"].forEach(ty => audio.addEventListener(ty, () => SPEC.wire()));
/* The second site says once, on Home, what is whose: Har Bracha's text and translations as published, AI where there is none. */
function editionCard() {
  if (!FEATURES.interlinear) return "";
  return `<section class="panel fmcard"><div class="eyebrow">Word by word</div>
    <p class="note" style="margin:0">In any chapter, open Language and turn on <b>Transliteration</b> or <b>Translation</b>: each Hebrew word gets its reading and its meaning underneath. The Hebrew is Har Bracha's text, unchanged.</p>
    ${IL_READY.filter(id => BYID[id]).map(id => { const t = BYID[id]; return `<div class="row" style="margin:12px 0"><button class="btn gold" data-act="ilopen" data-id="${id}">${I.read}Try it: ${esc(t.vol.short || t.vol.title)} ${t.n}</button><span class="note">${esc(R(t.title))}</span></div>`; }).join("")}
    <p class="note" style="margin:0">Ready so far: ${IL_READY.length === 1 ? "this chapter" : IL_READY.length + " chapters"}. In other chapters the Hebrew shows with a note that the word-by-word lines aren't ready yet.</p>
    <p class="note" style="margin:0">What is whose: chapters Har Bracha has translated show their official translation. Where they haven't, Pearls shows an AI translation and says so. The word-by-word layer is always <span class="aitag sm">AI translation</span>, in English for now.</p></section>`;
}
function vDaily() {
  setTop("The Daily Pearl"); setTab("");
  const today = new Date(); today.setHours(12, 0, 0, 0);
  const days = [];
  for (let k = -2; k <= 7; k++) { const dt = new Date(today.getTime() + k * 864e5), d = DAILY && DAILY.forDate(dt); if (d) days.push({ dt, k, d }); }
  const ys = DAILY ? DAILY.years() : [], dt0 = DAILY && DAILY.forDate(today);
  const dpYear = (dt0 && ys.find(y => y.year === dt0.year)) || ys[ys.length - 1];
  view.innerHTML = `<div class="view">
    <div><div class="eyebrow"><span lang="he" dir="rtl">הפנינה היומית</span> · Peninei Halakha</div>
      <h1 class="hello">Two halakhot <em>a day</em>.</h1>
      <p class="sub">The Daily Pearl is Peninei Halakha's own daily study: two halakhot every day, about two minutes, sent each morning by Yeshivat Har Bracha on WhatsApp, email and Telegram. It goes through the books in order and turns to the laws of each festival in the weeks before it. Pearls follows the schedule Peninei Halakha prints on its study bookmark for ${DAILY ? DAILY.years().map(y => y.year).join(", ") : ""} (the Hebrew program), and opens each halakha in the English or AI translation where Pearls has one.${window.PEARLS_PROXY ? " When a year's schedule nears its end, Pearls looks for the next bookmark on Peninei Halakha's site and reads it, and uses it only if every day and every halakha in it checks out." : ""}</p></div>
    ${days.map(({ dt, k, d }) => `<section><div class="sec-h"><h2>${k === 0 ? "Today" : k === 1 ? "Tomorrow" : k === -1 ? "Yesterday" : esc(dt.toLocaleDateString(uiLoc(), { weekday: "long" }))}</h2><span class="note">${esc(dt.toLocaleDateString(uiLoc(), { day: "numeric", month: "short" }))} · ${esc(dpRef(d.parts))}</span></div>
      <div class="list">${dpItems(d.parts).map(dpRow).join("")}</div></section>`).join("") || `<p class="note">Pearls doesn't have this year's schedule yet.</p>`}
    <section class="panel dpget"><div class="eyebrow">Get it from Peninei Halakha</div>
      <p class="note" style="margin:0">Sign up for the messages, in English or Hebrew, on Peninei Halakha's site. The English group may follow its own order; the days above are the Hebrew program's.</p>
      <div class="row"><a class="btn gold" href="${DAILY ? DAILY.page : "https://ph.yhb.org.il/pninayomit-en/"}" target="_blank" rel="noopener">${I.ext}The Daily Pearl in English</a>
        <a class="btn line" href="${DAILY ? DAILY.pageHe : "https://ph.yhb.org.il/pninayomit/"}" target="_blank" rel="noopener">${I.ext}In Hebrew</a>
        ${dpYear ? `<a class="btn line" href="${dpYear.source}" target="_blank" rel="noopener">${I.ext}The ${dpYear.year} schedule (PDF)</a>` : ""}</div>
      ${dpYear && dpYear.found ? `<p class="note" style="margin:0">Pearls read the ${dpYear.year} schedule from Peninei Halakha's bookmark by itself on ${esc(new Date(dpYear.found + "T12:00:00").toLocaleDateString(uiLoc(), { day: "numeric", month: "long", year: "numeric" }))}. If a day looks wrong, the PDF is the authority.</p>` : ""}</section>
    ${reminderPanel()}
  </div>`;
  reminderWire();
}
/* Next year's schedule: from two months before this one ends, look for Peninei Halakha's new bookmark once a day
   (daily-pearl.js does the reading and checking; pdf-text.js, loaded only then, reads the PDF). Needs the proxy. */
function dailyLook() {
  if (!DAILY || !window.PEARLS_PROXY || !DAILY.due()) return;
  const get = (u, as) => fetch(net(u)).then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return as === "bytes" ? r.arrayBuffer() : r.text(); });
  const lib = window.PDF_TEXT ? Promise.resolve() : new Promise((ok, bad) => { const s = document.createElement("script"); s.src = "pdf-text.js"; s.onload = ok; s.onerror = bad; document.head.appendChild(s); });
  lib.then(() => DAILY.update(get)).then(y => {
    if (!y) return;
    toast(`The Daily Pearl: Peninei Halakha's ${y.year} schedule is in`);
    const h = location.hash.slice(1); if (!h || h === "daily") render();
  }).catch(() => { /* offline or no PDF reader: try again tomorrow */ });
}
/* ---------- read along: the text of what's playing is one tap away ---------- */
function alongCard() {
  const t = cur(); if (!t) return "";
  const n = nParts(t), st = nowTitle(t);
  return `<section class="panel along"><div class="along-txt"><div class="eyebrow">${audio.paused ? "In the player" : "Listening now"}</div>
      <b>${esc(R(t.title))}</b><span class="note">${esc(R(t.vol.short))} · ${chNo(t)} · section ${P.part + 1} of ${n}${st ? `: ${esc(st)}` : ""}</span></div>
    <button class="btn line" data-act="readalong" data-id="${t.id}">${I.read}Read along</button></section>`;
}
/* sections view (prefs.secView): "all" scrolls the whole chapter (the default); "one" shows a single section at a time, chosen from the sections list */
function secMode() { return state.prefs.secView === "one" ? "one" : "all"; }
function secShow(n) {
  const r = $("#reader"); if (!r) return; n = +n; window._secOne = n;
  const all = r.querySelectorAll(":scope > section[id^='sec-']"); if (!all.length) return;
  r.classList.toggle("one", secMode() === "one");
  all.forEach(x => x.classList.toggle("secon", x.id === `sec-${n}`));
  const pg = $(".secpager"); if (pg) { pg.hidden = secMode() !== "one"; const pv = pg.querySelector("[data-d='-1']"), nx = pg.querySelector("[data-d='1']"); pv.disabled = n <= 1; nx.disabled = n >= all.length; }
  document.querySelectorAll(".seclist button").forEach(b => { const on = b.dataset.sec === String(n); b.classList.toggle("cur", on); if (on) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
}
function secEl(n) { const s = document.getElementById(`sec-${n}`); if (s && secMode() === "one") secShow(n); return s; }
function secApplyMode() {   // after the sections arrive, or the switch is flipped
  const r = $("#reader"); if (!r) return; const one = secMode() === "one";
  r.classList.toggle("one", one); document.querySelectorAll(".secmode button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.secmode === secMode())));
  const pg = $(".secpager"); if (pg) pg.hidden = !one;
  if (one) secShow(window._secOne || 1); else r.querySelectorAll(":scope > section.secon").forEach(x => x.classList.remove("secon"));
}
function goSection(id, sec, exact) {   // open a chapter and bring section `sec` (1-based) into view once its text has loaded; with `exact`, the very sentence being read (or its paragraph)
  const t = BYID[id]; if (!t) return;
  if (location.hash !== `#ch-${id}`) go(`ch-${id}`);
  const where = () => {   // the block and sentence the voice is on, from the player (a recording's place is worked out here when Follow along is off)
    const body = $(`#sec-${sec} .en-body, #sec-${sec} .ai-sec`); if (!body) return null;
    let p = null, f = 0;
    if (audio.speaking) { if (spokenAt.at === `${id}:${P.part}` && sec === nowSec(t)) { p = spokenAt.p; f = spokenAt.f; } }   // a voice's place counts only if it was reported for this very section
    else if (sec === nowSec(t)) { const a = (P.lang === "en" && alignAt(id, P.part + 1, audio.currentTime)) || estimateAt(audio.currentTime, audio.duration); if (a) [p, f] = a; }
    const e = p != null && p !== "" ? blocksIn(body)[+p] : null; if (!e) return null;
    const b = bandAt(e, f); return { e, p, f, rc: (b ? b.r : e).getBoundingClientRect() };
  };
  let n = 0; const seek = () => { const s = secEl(sec); if (s) {
      const w = exact && cur() && cur().id === id ? where() : null;
      if (w) { paintSpokenPara(w.p, w.f); const w2 = where() || w; scrollBy({ top: w2.rc.top - innerHeight * .3, behavior: smooth() }); }
      else { s.scrollIntoView({ behavior: smooth(), block: "start" }); s.classList.add("flash"); setTimeout(() => s.classList.remove("flash"), 1600); }
    } else if (n++ < 60) setTimeout(seek, 100); };
  setTimeout(seek, 50);
}
function readAlong() {   // from the player: the chapter playing, at the section playing
  const t = cur(); if (!t) return;
  closeNP(); if (history.state && history.state.np) history.replaceState(null, "", location.href);
  goSection(t.id, nowSec(t) || 1, true);
}
/* in the chapter view, mark the section the player is on; if you were reading the one before, follow it */
let nowSecShown = null;
/* the "Playing now · Go there" bar shows only while the section playing is off the screen: where you can see it, the bar
   would only cover the text above it */
const nowSecInView = on => { const s = document.getElementById(`sec-${on}`); if (!s) return false; const rc = s.getBoundingClientRect(); return rc.top < innerHeight * .75 && rc.bottom > 120; };
let nowBarRaf = 0;
addEventListener("scroll", () => { if (nowBarRaf) return; nowBarRaf = requestAnimationFrame(() => { nowBarRaf = 0;
  const bar = document.getElementById("nowbar"), on = nowSecShown && +nowSecShown.split(":")[1]; if (bar) bar.hidden = !on || nowSecInView(on); hereSync(); }); }, { passive: true });
/* the floating "Where it is reading" chip shows only when it helps: on another chapter's page while something plays. On the
   chapter that is playing, the "Playing now · Go there" bar does that job when the section is off screen, and nothing is needed
   when it is on screen (learner audit 18 Dec: the chip covered the text it pointed to). */
function hereSync() {
  const hb = document.getElementById("herebtn"); if (!hb) return; const t = cur();
  hb.hidden = !(t && location.hash.startsWith("#ch-")) || location.hash === `#ch-${t.id}`;
}
function paintNowSec() {
  const r = $("#reader"), t = cur();
  const on = r && t && location.hash === `#ch-${t.id}` ? nowSec(t) : null;
  const was = nowSecShown; nowSecShown = on ? `${t.id}:${on}` : null;
  document.querySelectorAll(".reader section.nowsec").forEach(s => { if (!on || s.id !== `sec-${on}`) s.classList.remove("nowsec"); });
  document.querySelectorAll(".toc button.nowsec").forEach(b => { if (!on || b.dataset.sec !== String(on)) b.classList.remove("nowsec"); });
  const bar = $("#nowbar"); if (bar) bar.hidden = !on || nowSecInView(on);
  { let hb = $("#herebtn");   // the same jump, always in reach: a chip above the player on every chapter page while something plays
    if (!hb && t && location.hash.startsWith("#ch-")) { hb = document.createElement("button"); hb.id = "herebtn"; hb.className = "herebtn"; hb.dataset.act = "tonowsec"; hb.innerHTML = `${I.here}<span>Where it is reading</span>`; hb.setAttribute("aria-label", "Go to where it is reading"); document.body.appendChild(hb); }
    hereSync(); }
  if (!on) return;
  const s = $(`#sec-${on}`), b = $(`.toc button[data-sec="${on}"]`);
  if (b) b.classList.add("nowsec");
  if (bar) { bar.querySelector("[data-n]").textContent = `section ${on}${secTitle(t, on - 1) ? `: ${secTitle(t, on - 1)}` : ""}`; bar.setAttribute("aria-label", `Playing now: section ${on}. Go to where it is reading`); }
  if (!s) return;
  if (!s.classList.contains("nowsec")) {
    s.classList.add("nowsec");
    const prev = was && was.startsWith(t.id + ":") ? $(`#sec-${was.split(":")[1]}`) : null;
    if (prev && prev !== s) { const rc = prev.getBoundingClientRect(); if (rc.bottom > 0 && rc.top < innerHeight) { secEl(on); s.scrollIntoView({ behavior: smooth(), block: "start" }); } }
  }
}
function betaCard() {   // Pearls is a beta until it has its own address; the page of changes is #updates
  const u = (window.PEARLS_UPDATES || [])[0];
  return `<a class="betacard" href="#updates"><b>Pearls is in beta.</b> It is free, and it changes often as translations and audio are reviewed and added.${u ? ` <u>What's new (${esc(u.date)})</u>` : " <u>What's new</u>"}</a>`;
}
function vUpdates() {
  setTop("What's new"); setTab("");
  const list = window.PEARLS_UPDATES || [], fmt = d => { const t = new Date(d + "T12:00:00"); return isNaN(t) ? d : t.toLocaleDateString(uiLoc(), { day: "numeric", month: "long", year: "numeric" }); };
  view.innerHTML = `<div class="view updates">
    <div><div class="eyebrow">Beta</div>
      <h1 class="hello">What's <em>new</em></h1>
      <p class="sub">Pearls is a beta. The text and audio come from Yeshivat Har Bracha and are reviewed and added to all the time, so this page lists what changed, newest first. Something wrong? Tap <b>Report</b> on any section.</p></div>
    ${list.length ? list.map(u => `<section class="panel"><div class="eyebrow">${esc(fmt(u.date))}</div><div class="ttl">${esc(u.title)}</div>
      ${u.body ? `<p class="note">${esc(u.body)}</p>` : ""}<ul class="updlist">${(u.items || []).map(i => `<li>${esc(i)}</li>`).join("")}</ul></section>`).join("") : `<p class="note">Nothing listed yet.</p>`}
    <p class="note"><a href="#credits">Credits and licence</a></p></div>`;
}
function aboutFoot() {   // the short credit on Home; the full acknowledgement is the Credits page (#credits)
  return `<a class="credit" href="#credits">
    <span class="credit-orb" aria-hidden="true"></span>
    <span><b><i>Peninei Halakha</i> by Rabbi Eliezer Melamed</b>
    <span lang="he">פניני הלכה · הרב אליעזר מלמד · מכון הר ברכה</span>
    Text and audio from Yeshivat Har Bracha, CC BY 4.0, used with their permission. Pearls is a free reader, still in beta, made by Leandro Damasceno. <u>Credits, licence and thanks</u></span></a>`;
}
function vCredits() {
  setTop("Credits"); setTab("");
  const ext = (href, label) => `<a href="${href}" target="_blank" rel="noopener">${label}</a>`;
  view.innerHTML = `<div class="view credits">
    <div><div class="eyebrow">With thanks</div>
      <h1 class="hello">The pearls are <em>Rabbi Melamed's</em>.</h1>
      <p class="sub">Everything you read and hear in this app comes from <i>Peninei Halakha</i>, written by Rabbi Eliezer Melamed and published by the Har Bracha Institute. Pearls only arranges it for listening, reading and finding your way.</p></div>

    <section class="panel">
      <div class="ttl" lang="he" dir="rtl" style="font-family:var(--f-heb)">פניני הלכה, הרב אליעזר מלמד, מכון הר ברכה</div>
      <p class="note" style="margin-top:8px">The attribution the publisher asks for, in its own words.</p>
    </section>

    <section><div class="sec-h"><h2>The work</h2></div>
      <p class="reader-p"><i>Peninei Halakha</i> is a series of books on Jewish law, now more than twenty volumes. Each subject starts from the spiritual meaning of the mitzvot and runs to the practical law, from its Talmudic sources to questions of modern life, in clear language for beginners and scholars alike. It began as short daily halakha broadcasts on Arutz 7 radio. The series has been translated into English, French, Spanish and Russian, and over 1,200,000 volumes have been sold.</p>
      <p class="reader-p"><a href="#haskamot">Rabbinic endorsements</a></p>
      <p class="foot">Source: ${ext(hbPage("series"), "About the series" + hbNote("series"))}, Peninei Halakha website.</p></section>

    <section><div class="sec-h"><h2>The author</h2></div>
      <p class="reader-p">Rabbi Eliezer Melamed is the Rabbi of the Har Bracha community and Rosh Yeshiva of Yeshivat Har Bracha. Born in 1961, he studied for five years under Rabbi Tzvi Yehuda HaKohen Kook, whom he considers his primary teacher, and also under Rabbi Avraham Shapira. He taught Talmud and emuna for twenty years at the Beit El Yeshiva.</p>
      <p class="foot">Source: ${ext(hbPage("author"), "About the Author" + hbNote("author"))}, Peninei Halakha website.</p></section>

    <section><div class="sec-h"><h2>Made by</h2></div>
      <p class="reader-p">Pearls is made by Leandro Damasceno. © 2026 Leandro Damasceno. He made the app, not the text: the words and recordings are Rabbi Melamed's and Yeshivat Har Bracha's, shared with their permission.</p>
      <p class="reader-p">In memory of Rabbi Israel Elia z"l</p></section>

    <section><div class="sec-h"><h2>What Pearls uses</h2></div>
      <ul class="credlist">
        <li><b>English text</b>: the official English translation, published by Har Bracha and loaded from ${ext("https://ph.yhb.org.il/en/", "ph.yhb.org.il/en")}. ${HB.asPublished ? "Pearls shows it exactly as Har Bracha publishes it." : "Pearls shows the letter ĥ as ḥ throughout; the words are unchanged."}</li>
        <li><b>Hebrew text</b>: the original, loaded from ${ext("https://ph.yhb.org.il/", "ph.yhb.org.il")}.</li>
        <li><b>Audio</b>: the Hebrew and English recordings Yeshivat Har Bracha publishes for each section.</li>
        <li><b>AI translations</b>: for volumes with no official English edition, Pearls includes its own English translation, made by AI from the Hebrew. These are not by Rabbi Melamed or Har Bracha, are not reviewed by them, and are labelled <span class="aitag sm">AI</span> wherever they appear.</li>
        <li><b>AI voice</b>: where there is no English recording, an AI voice reads the English, labelled "AI voice". It is your ${DEVICE}'s own speech engine, or one of two voices made on your ${DEVICE} that you can download: ${ext("https://huggingface.co/hexgrad/Kokoro-82M", "Kokoro-82M")} (Apache 2.0) through ${ext("https://github.com/hexgrad/kokoro", "kokoro-js")}, and ${ext("https://github.com/rhasspy/piper", "Piper")} (MIT), run with ONNX Runtime Web and eSpeak NG. Each Piper voice carries the licence of the recordings it was trained on (from its ${ext("https://huggingface.co/rhasspy/piper-voices", "model card")}). Pearls gives each voice its own name: Joshua (the mike voice), CC0; Leah (Cori Samuel's Hi-Fi TTS recordings, NVIDIA, from LibriVox) and Benjamin (speaker p243 of VCTK, University of Edinburgh), CC BY 4.0. Other reading languages: the Brazilian Miguel, David José and Leo (the faber, cadu and jeff voices), the Portuguese Jacó, and the Spanish Moisés (davefx), CC0; the Spanish Gabriel (the ald voice), the Unlicense (public domain); the French Sarah (the SIWIS corpus, Idiap Research Institute), and the French Yehouda and Nathan (LibriVox readers 1590 and 753 of Multilingual LibriSpeech, Meta), CC BY 4.0; the Spanish Raquel (speaker F of the Sharvard corpus by Aubanel, García Lecumberri and Cooke), CC BY 3.0; the Brazilian Ilana (the Dii voice by TigreGotico Lda, published by OpenVoiceOS), CC BY-NC-ND 4.0: non-commercial use only, used exactly as published. Benjamin, Miguel, Jacó, Raquel and Sarah were fine-tuned from a voice trained on Cori Samuel's Hi-Fi TTS recordings (CC BY 4.0); Joshua, David José, Leo, Moisés and Gabriel from the rdh voice (one Flemish speaker, CC0). The trained voice files themselves are MIT (rhasspy/piper-voices). Voices offered before and still on a device keep their own licences: Kristin, Norman, John, LJSpeech and Bryce, public domain; Kathleen and Joe, CC0; Alba, Oliver, Emily, Charlotte and Lucy (Alba from CSTR; the others speakers p232, p225, p228 and p229 of VCTK; University of Edinburgh), CC BY 4.0; Jenny (Dioco), her own licence, which asks that she be named so; Sam, Apache 2.0; Ryan, CC BY-NC-SA 4.0 (RyanSpeech); Reza Ibrahim, CC0, but fine-tuned from Lessac (recordings licensed for research use only); Hi-Fi Male and Hi-Fi Female, CC BY-NC-SA 4.0 (Hi-Fi-CAPTAIN, NICT); Northern English Male, CC BY-SA 4.0 (OpenSLR 83). Kokoro's voices (Pearls calls them Reuben, Asher, Ezra, Gideon, Hannah, Miriam, Esther and Naomi; in Spanish Elia, Rafael and Gracia; in Portuguese Eliezer, Samuel and Branca; in French Rivka) are Apache 2.0, like its model; its French voice was trained on the SIWIS corpus (Idiap Research Institute, CC BY 4.0). Pearls is free and non-commercial. The engine comes from Estantes, a sister project. No voice is a recording of a Har Bracha reader, and no reader's voice is copied.</li>
        ${FEATURES.sunStop ? `<li><b>Your location</b>: <span>Don’t worry: Pearls never asks for your location. The city you pick stays on your device.</span></li>` : ""}
      </ul></section>

    <section><div class="sec-h"><h2>Licence</h2></div>
      <p class="reader-p">Har Bracha makes the content of the Peninei Halakha website available under the ${ext("https://creativecommons.org/licenses/by/4.0/", "Creative Commons Attribution 4.0 International licence (CC BY 4.0)")}, with one addition: complete or near-complete copies may not be sold without their written permission. Translation, summaries and other derived works are explicitly allowed, provided the source is credited, linked and any changes are stated. The full terms are on the ${ext("https://ph.yhb.org.il/terms/", "site's terms page")} (in Hebrew).</p>
      <div class="panel"><div class="eyebrow" style="margin-bottom:6px">Changes Pearls makes</div>
        <ul class="credlist">
          <li>Text is laid out for reading on any screen, split by section, with links to the cited sources on Sefaria. <a href="#missing">Books not on Sefaria</a>.</li>
          ${HB.asPublished ? `<li>Har Bracha's own text, in every language, is shown as they publish it: the words and spellings are theirs. Every chapter and section links to its page on ${ext("https://ph.yhb.org.il/", "ph.yhb.org.il")}.</li>
          <li${HB.spelling ? "" : " hidden"}>The optional "Neo-Classic S&amp;P" spelling applies only to the AI translations and to Pearls' own text. <a href="#spelling">All spelling schemes</a>.</li>`
            : `<li>The optional "Neo-Classic S&amp;P" spelling changes how some Hebrew terms are transliterated; the default, "Original", keeps the published spelling. <a href="#spelling">All spelling schemes</a>.</li>`}
          <li>Hebrew-only volumes are translated into English by AI, as above.</li>
          <li>Chapters are tagged by topic and grouped into playlists and recommendations.</li>
          ${HB.print !== "full" ? `<li>${HB.print === "off" ? "Pearls does not print." : `Pearls prints a section, or up to ${PRINT_MAX} sections of a chapter, and ${PRINT_WEEK} sections a week on a device, never a whole chapter or book.`} The complete books are ${ext(shopUrl(), "sold by Har Bracha" + hbNote("shop"))}.</li>` : ""}
          ${HB.downloads !== "full" ? `<li>${HB.downloads === "off" ? "The recordings stream; Pearls does not download them." : "The recordings stream; for a poor connection you can keep one chapter's recordings on your device at a time."}</li>` : ""}
        </ul></div>
      <p class="note">Pearls is free and is not sold. It uses Peninei Halakha's text and recordings with Yeshivat Har Bracha's permission. For questions of practical halakha, rely on the books themselves and on your rabbi.</p></section>

    <section><div class="sec-h"><h2>Thank you</h2></div>
      <p class="reader-p">To Rabbi Eliezer Melamed, for a lifetime of teaching halakha with clarity, warmth and love of Torah; to Yeshivat Har Bracha and the Har Bracha Institute, for the translators, editors and readers who made the books and recordings, and for the generosity of sharing them openly so that anyone can learn. May the learning bring blessing to all who take part in it.</p>
      <div class="row" style="display:flex;gap:10px;flex-wrap:wrap">
        <a class="btn gold" href="${shopUrl()}" target="_blank" rel="noopener">${I.book}Buy the books${hbNote("shop")}</a>
        <a class="btn line" href="${hbPage("donate")}" target="_blank" rel="noopener">Support Har Bracha${hbNote("donate")}</a>
        <a class="btn line" href="${hbPage("home")}" target="_blank" rel="noopener">${I.ext}Peninei Halakha online${hbNote("home")}</a></div></section>

    <section><div class="sec-h"><h2>Also with thanks</h2></div>
      <ul class="credlist">
        <li>${ext("https://www.sefaria.org/", "Sefaria")}, for the chapter and section references Pearls links to.</li>
        <li>Meldar, for the study-record approach Pearls follows.</li>
        <li>The typefaces, from ${ext("https://fonts.google.com/", "Google Fonts")} under the SIL Open Font License, including David Libre and Frank Ruhl Libre for the Hebrew.</li>
        <li>The Hebrew faces Shofar (in the style of Koren) and Keter YG, by Yoram Gnat of the ${ext("https://culmus.sourceforge.io/taamim/", "Culmus project")}, under the GNU GPL v2 with the font exception; included unmodified.</li>
      </ul></section>
    <section id="oss"><div class="sec-h"><h2>Open-source licences</h2></div>
      <p class="reader-p">Pearls is built on free and open-source work. Each piece is credited below with its licence; the full licence texts are on one page.</p>
      ${licenceList(true)}
      <a class="btn line" href="#licences">All licences, with their full texts</a></section>
    <section><h3>Found a mistake?</h3><p>Every section has a Report button, and selecting words in a chapter offers “Report these words”. Someone reads each report before anything in the text changes.</p>
      <button class="btn line" data-act="contact">${I.flag}Contact us or report a problem</button></section>
    <section><h3>Privacy</h3><p>Pearls keeps no name or email address, and has no ads, analytics or tracking. What you do stays on your device; only a report you choose to send leaves it.</p>
      <p>${ext(PRIVACY_URL, "Read the privacy policy")}</p></section>
  </div>`;
}
/* Open-source licences: the list lives in www/licences.js (PEARLS_LICENCES). compact = names and licences for the Credits
   page; the full page (#licences) adds what each is used for and a fold with the licence text. */
/* A page whose list loads when it is first opened (lazy.js): drawn at once with what it has, then again when the list is in */
function lazyPage(g) {
  const L = window.PEARLS_LAZY; if (!L || L.has(g)) return true;
  const h = location.hash; L.need(g).then(() => { if (location.hash === h) render(); }, () => {});
  return false;
}
function licenceList(compact) {
  const L = window.PEARLS_LICENCES; if (!L) return lazyPage("licences") ? "" : `<p class="note">Loading the list…</p>`;
  const link = it => it.url ? `<a href="${esc(it.url)}" target="_blank" rel="noopener">${esc(it.name)}</a>` : esc(it.name);
  return L.groups.map(g => `<h3>${esc(g.title)}</h3><ul class="credlist">${g.items.map(it => compact
    ? `<li><b>${link(it)}</b>, ${esc(it.by)}: ${esc(it.lic)}</li>`
    : `<li><b>${link(it)}</b>, ${esc(it.by)}. <i>${esc(it.lic)}</i>. ${it.legal ? `<span data-noui lang="en">${esc(it.what)}</span>` : esc(it.what)}${it.text && L.texts[it.text] ? `<details><summary>Licence text</summary><pre class="lictext">${esc(L.texts[it.text])}</pre></details>` : ""}</li>`).join("")}</ul>`).join("");
}
function vLicences() {
  setTop("Open-source licences"); setTab("");
  view.innerHTML = `<div class="view credits licences">
    <div><div class="eyebrow">With thanks</div><h1 class="hello">Open-source <em>licences</em></h1>
      <p class="sub">What Pearls uses that other people made, who made it and the licence it comes under. <a href="#credits">Back to Credits</a></p></div>
    <section>${licenceList(false)}</section>
    <p class="note">Some of this (the voice models and the speech engine) is not part of the app files: it is fetched from its publisher only when you choose to download a voice, and runs on your ${DEVICE}. Pearls is free and is not sold.</p>
  </div>`;
}
/* Books not on Sefaria (#missing): the works Peninei Halakha cites that Sefaria does not hold, so their citations
   are named but not linked. The list is made by tools/make_missing_books.js (www/cite-missing.js). */
/* #saytry: a hidden page (no link to it) for hearing how Light (Piper) says a respelling, exactly as typed, with no
   lexicon in between. Curió picks the ending of words like berakha by ear here (16 Dec 2026). */
const SAYTRY = [
  ["beh-rah-hah", "long ah (said as \"har\" before)"],
  ["beh-rah-huh", "short uh (now: closed and dull)"],
  ["beh-rah-[[h'a]]", "a written as a sound, not a spelling (open a, if the voice takes it)"],
  ["beh-rah-hah, ", "long ah with a pause after it"],
  ["beh-rah-hah-", "long ah, cut short"],
  ["beh-rah-ha'", "ah with a catch at the end"],
];
let trySpeaker = "";   // the speaker picked on #saytry (any Light voice on this device), else the reader's own
const sayVoice = () => trySpeaker && piperHas(trySpeaker) ? trySpeaker : piperChoice();
/* the guttural sounds sent to the voice as sounds (IPA), not spellings: eSpeak's English rules never make them, so
   this is the only way to hear whether a voice learned them (Curió, 16 Dec 2026) */
const SAYGUT = [   // [the sounds, written as \u escapes so no letter outside the fonts reaches the page, what to listen for]
  ["be\u027Ea\u02C8\u0127a", "berakha with ḥ: the deep throat sound of ח"],
  ["be\u027Ea\u02C8\u03C7a", "berakha with kh: back of the mouth, like the Spanish j"],
  ["be\u027Ea\u02C8xa", "berakha with a soft kh: as in Scottish \"loch\""],
  ["be\u027Ea\u02C8ha", "berakha with h: a plain h, to compare"],
];
function sayTry(text, ipa) {
  const my = ++trialTurn;
  if (audio.speaking && !audio.paused) audio.pause();
  trialEl.src = SILENT; trialEl.play().catch(() => {});
  if (!(NE.loaded && NE.kind === "piper")) toast("Loading the light voice…");
  NE.say("piper", text, sayVoice(), state.speed || 1, () => my === trialTurn, ipa).then(a => {
    if (my === trialTurn) trialPlay(a.blob).catch(e => toast(`Couldn't play it: ${e.message}`));
  }).catch(e => { if (my === trialTurn && e.message !== "cancelled") toast(`Couldn't make it: ${e.message}`); });
}
function vSayTry() {
  setTop("Hear a word"); setTab("");
  const cur = sayVoice(), offered = piperListed();
  const speaker = v => { const x = PIPER_VOICES[v], have = piperHas(v), dl = DLP["p:" + v];
    return have ? `<button class="btn ${v === cur ? "" : "line"}" data-sayvoice="${v}" aria-pressed="${v === cur}">${esc(x.name)}</button>`
      : `<button class="btn line" data-saydl="${v}"${dl ? " disabled" : ""}>${dl ? `${esc(x.name)}: downloading ${Math.round(100 * dl.loaded / (dl.total || 1))}%` : `Download ${esc(x.name)} (${x.mb} MB)`}</button>`; };
  view.innerHTML = `<div class="view credits">
    <div><div class="eyebrow">Light voice</div><h1 class="hello">Which <em>ending</em> sounds right?</h1>
      <p class="sub">Pick a speaker, then each button has that voice say one spelling, exactly as written. Tell me the speaker and the number you like best.</p></div>
    <section><h2>Speaker</h2><div class="panel" style="display:flex;flex-wrap:wrap;gap:8px">${offered.map(speaker).join("")}</div>
      <p class="note">Now speaking: ${esc(PIPER_VOICES[cur].name)} (${esc(PIPER_VOICES[cur].note)}). Each new speaker is a download of its own; remove it later in Settings → Listening → Which voice.</p></section>
    <section><div class="list">${SAYTRY.map(([t, why], i) => `<div class="panel"><button class="btn line" data-saytry="${i}">▶ ${i + 1}. ${esc(t.trim())}</button> <span class="note">${esc(why)}</span></div>`).join("")}
      <h2>Guttural sounds</h2><p class="note">Each sound goes to the voice as a sound, not a spelling. An English voice never heard these in training, so it may say an h, a hiss or nothing at all.</p>
      ${SAYGUT.map(([, why], i) => `<div class="panel"><button class="btn line" data-saygut="${i}">▶ ${i + 1}. ${esc(why.split(": ")[0])}</button> <span class="note">${esc(why.split(": ")[1] || "")}</span></div>`).join("")}
      <div class="panel"><input id="saytxt" value="${esc(view.querySelector?.("#saytxt")?.value || "Say the beh-rah-hah before eating.")}" style="width:100%" aria-label="Your own spelling"> <button class="btn line" data-saytry="own">▶ Say my spelling</button></div>
    </div></section></div>`;
  view.querySelectorAll("[data-saytry]").forEach(b => b.onclick = () => {
    const k = b.dataset.saytry;
    sayTry(k === "own" ? view.querySelector("#saytxt").value : `Say the ${SAYTRY[+k][0]} before eating.`);
  });
  view.querySelectorAll("[data-saygut]").forEach(b => b.onclick = () => { const w = SAYGUT[+b.dataset.saygut][0]; sayTry(`${w}. ${w}.`, true); });
  view.querySelectorAll("[data-sayvoice]").forEach(b => b.onclick = () => { trySpeaker = b.dataset.sayvoice; vSayTry(); });
  view.querySelectorAll("[data-saydl]").forEach(b => b.onclick = async () => {
    const v = b.dataset.saydl, again = () => { if (location.hash === "#saytry") vSayTry(); };
    const tick = setInterval(again, 1000); again();
    const keep = state.prefs.piperVoice;   // trying a speaker here doesn't change the reading voice
    try { await downloadOne("p", v); } finally { clearInterval(tick); }
    if (keep && keep !== v) { state.prefs.piperVoice = keep; save.prefs(); }
    if (piperHas(v)) trySpeaker = v; again();
  });
}
function vMissing() {
  setTop("Books not on Sefaria"); setTab("");
  if (!lazyPage("missing")) { view.innerHTML = `<div class="view"><p class="note">Loading the list…</p></div>`; return; }
  const M = window.PEARLS_MISSING || {books: []}, books = M.books;
  const total = books.reduce((a, b) => a + b.n, 0);
  const chip = id => { const t = BYID[id]; return t ? `<a class="chip" href="#ch-${id}">${esc(t.vol.short)} ${t.n}</a>` : ""; };
  view.innerHTML = `<div class="view credits missing">
    <div><div class="eyebrow">Citations</div>
      <h1 class="hello">Books we <em>can't link</em>.</h1>
      <p class="sub">Most sources Peninei Halakha cites open from the text: tap one to read it from Sefaria. These ${books.length} books aren't on Sefaria, so their ${total.toLocaleString("en")} citations are named but not linked. Some are recent works still under copyright; others Sefaria doesn't carry yet.</p></div>
    <section><div class="list">${books.map(b => { const hn = uiLang() === "he" && window.pearlsHeName ? (b.he || pearlsHeName(b.name)) : "";   // a Hebrew interface names the book in Hebrew
      return `<details class="panel mbook">
        <summary>${hn ? `<b lang="he">${esc(hn)}</b>` : `<b>${esc(b.name)}</b>${b.he ? ` <span lang="he" dir="rtl" class="he" style="font-family:var(--f-heb)">${esc(b.he)}</span>` : ""}`}
          <span class="note" style="margin-left:auto">${b.n} ${b.n === 1 ? "citation" : "citations"} · ${b.ch.length} ${b.ch.length === 1 ? "chapter" : "chapters"}</span></summary>
        ${b.also.length && !hn ? `<p class="foot" style="margin:6px 0 0">Also spelled ${b.also.map(esc).join(", ")}</p>` : ""}
        <div class="chips" style="margin-top:8px">${b.ch.map(chip).join("")}</div></details>`; }).join("")}</div>
      <p class="foot">Checked against Sefaria's full list of titles${M.made ? `; list made ${esc(M.made)}` : ""}. A citation is also left unlinked when it doesn't say enough to find the passage (a Zohar page, a volume not named); those books are on Sefaria and aren't listed here.</p></section>
  </div>`;
}

/* All spelling schemes, compared (#spelling). The same table Meldar shows; source: spelling/spelling-schemes.md in the
   Pearls project. Cells marked * are worked out from that scheme's rules, not seen printed. */
const SCHEME_LIST = [
  ["Original", "In Pearls", "Peninei Halakha's own English edition", "The spelling the book's translators used, mostly Ashkenazi and Israeli. It isn't rule-based and varies from book to book (Chodesh and Ḥodesh both appear)."],
  ["Neo-Classic S&P", "In Pearls", "de Sola and Gaster's London Spanish & Portuguese spelling, as Shem Tob Gaguine wrote it", "The traditional S&P spelling, with ḥ, ḳ and ch added so the Hebrew letter behind the English can be read back."],
  ["de Sola–Gaster", "In Meldar", "Book of Prayer of the Spanish & Portuguese Jews' Congregation, London (de Sola 1836, rev. Gaster 1901)", "As printed: h for both ḥet and khaf, k for qof, ng for ayin, ph, th, and stress accents."],
  ["Modern London", "For reference", "The Heshaim siddur, 2011 and 2020", "The modern S&P siddur. It uses English for some words (Sabbath, Passover)."],
  ["S&P London academic", "In Keter Shem Tob", "Scholarly romanization", "ḥ, q, ʿ, kh, and v for vet."],
  ["Modern Sephardi", "In Keter Shem Tob", "The Israeli and Sephardi everyday standard", "ch for ḥet and khaf, k, silent ayin: Chodesh, Kiddush, Shema."],
  ["Amsterdam", "For reference", "Esnoga English", "ch for ḥet and khaf, tz for tsadi, ng for ayin."],
  ["Dutch", "For reference", "Esnoga Dutch (Pereira)", "sj, j, w and oe, as in Dutch."],
];
const LETTER_COLS = ["S&P academic", "Modern London", "Neo-Classic S&P", "de Sola–Gaster"];
const LETTER_ROWS = [
  ["ח", "ḥ", "h", "ḥ", "h (sometimes hh: Rosh Hhódesh)"],
  ["ק", "q", "k", "ḳ", "k"],
  ["כ", "kh", "kh", "ch", "h (Hahám)"],
  ["כּ", "k", "k", "c / k", "c / k"],
  ["פ", "f", "f", "ph", "ph"],
  ["final ת", "t", "t", "th", "th"],
  ["ע", "ʿ", "silent", "ng, ’ at the start", "ng"],
  ["ב (vet)", "v", "v", "b", "b"],
  ["Doubled letters", "yes", "some", "yes", "yes"],
  ["Stress accent", "no", "no", "yes", "yes"],
];
const WORD_COLS = ["Original", "Neo-Classic S&P", "de Sola–Gaster", "Modern London", "S&P academic", "Amsterdam", "Dutch"];
const WORD_ROWS = [
  ["קַדִּישׁ", "Kaddish", "Ḳaddéesh", "Kaddéesh", "Kaddish", "Qaddish", "Kaddish", "Kaddisj"],
  ["חֹדֶשׁ", "Chodesh", "Ḥódesh", "Hhódesh", "Hodesh", "Ḥodesh", "Chodesh", "Chodesj"],
  ["תְּפִלִּין", "tefillin", "Tephilléen", "Tephilléen", "Tefilin", "Tefillin", "Tefillin", "Tefillin"],
  ["שְׁמַע", "Shema", "Shemang", "Shemang", "Shema", "Shemaʿ", "Shemang", "Sjemang"],
  ["בְּרָכָה", "berakha", "Berachá", "Beraháh*", "Berakha", "Berakhah", "Beracha", "Beracha"],
  ["כֹּהֵן", "Kohen", "Cohen", "Cohen", "Cohen", "Kohen", "Cohen", "Cohen"],
];
function vSpelling() {
  setTop("Spelling"); setTab("");
  const table = (cols, rows, first) => `<div class="schemes-scroll"><table class="schemes-t"><thead><tr><th>${first}</th>${cols.map(c => `<th>${esc(c)}</th>`).join("")}</tr></thead>
    <tbody>${rows.map(([h, ...r]) => `<tr><th${/[֐-׿]/.test(h) ? ` lang="he" dir="rtl" class="he"` : ""}>${esc(h)}</th>${r.map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  view.innerHTML = `<div class="view credits schemes">
    <div><div class="eyebrow">Spelling of Hebrew words</div>
      <h1 class="hello">One word, <em>many spellings</em>.</h1>
      <p class="sub">English books write Hebrew in different ways. Pearls offers two: <b>Original</b>, the spelling Peninei Halakha's translators used, and <b>Neo-Classic S&amp;P</b>. You're reading in <b>${esc(SCHEMES[scheme].name)}</b>. Change it in Settings.</p></div>

    <section><div class="sec-h"><h2>The schemes</h2></div>
      <div class="list">${SCHEME_LIST.map(([n, where, base, line]) => `<div class="panel scheme${SCHEMES[scheme].name === n ? " on" : ""}"><div class="eyebrow">${esc(where)}</div><b>${esc(n)}</b>
        <p class="note" style="margin:4px 0 0">${esc(line)}</p><p class="foot" style="margin:4px 0 0">Based on: ${esc(base)}</p></div>`).join("")}</div></section>

    <section><div class="sec-h"><h2>About Neo-Classic S&amp;P</h2></div>
      <p class="reader-p">Neo-Classic S&amp;P is based on the London Spanish &amp; Portuguese spelling of D. A. de Sola (1836), revised by Moses Gaster (1901) and reissued under Haham Solomon Gaon, as printed in the <i>Book of Prayer of the Spanish &amp; Portuguese Jews' Congregation, London</i>. Shem Tob Gaguine wrote in this spelling himself, and so did the prayer books of his congregation.</p>
      <p class="reader-p">It keeps the book's letters: b for vet (Yom Tob), c before a, o and u and k before e and i (Cohen, Keter), ph (Sepher), ts (Erets), th at the end of a word (Shabbath), ng for ayin (Shemang), acute accents for stress, and doubled letters for dagesh. It also keeps five familiar words exactly as the book prints them: Ḳaddéesh, Tsitséet, Tephilléen, Puréem and Talét.</p>
      <p class="reader-p">It makes three changes, so you can tell which Hebrew letter stands behind the English. The book writes both ḥet and khaf as h, and both qof and hard kaf as k.</p>
      <ul class="credlist">
        <li><b>ch</b> for khaf (Berachá), where the book has h (Hahám).</li>
        <li><b>ḥ</b> for ḥet. The book writes ḥet as h, or sometimes hh (Rosh Hhódesh), so the tradition already felt the need to mark it.</li>
        <li><b>ḳ</b> for qof, borrowed from library catalogue romanization, so that Ḳidush (ק) and Kipur (כּ) no longer start with the same letter.</li>
      </ul>
      <p class="reader-p" style="margin-top:10px">Names of tractates, books and rabbis keep their usual catalogue spelling (<i>Moed Katan</i>, <i>Shulchan Aruch</i>), so a reference can be looked up. A few names are fixed exceptions: Ashkenaz stays Ashkenaz.</p></section>

    <section><div class="sec-h"><h2>Letter by letter</h2></div>
      <p class="foot swipehint">Swipe sideways to see every scheme.</p>
      ${table(LETTER_COLS, LETTER_ROWS, "")}
      <p class="foot">Original has no row here: Peninei Halakha's own spelling isn't rule-based.</p></section>

    <section><div class="sec-h"><h2>The same words, every scheme</h2></div>
      <p class="foot swipehint">Swipe sideways to see every scheme.</p>
      ${table(WORD_COLS, WORD_ROWS, "")}
      <p class="foot">* Worked out from the scheme's rules, not seen printed. Original shows the spelling Peninei Halakha uses most often.</p></section>

    <section><div class="sec-h"><h2>English words</h2></div>
      <p class="reader-p">The London books translate some words instead of spelling them in Hebrew: Sabbath, Passover, Tabernacles. Turn on <b>Use English words where the book does</b> in Settings to read them that way with Neo-Classic S&amp;P. It's off unless you choose it.</p></section>
  </div>`;
}
/* the reading language's voices (Language tab, welcome screen): the same buttons as under Listening → Voice */
function wireXlLang(xn) { if (!xn) return; xn.onclick = e => {
      const g = x => e.target.closest(x); let b;
      if ((b = g("[data-rmask]"))) { RMASK = b.dataset.rmask; refreshEngines(); }
      else if ((b = g("[data-rmcancel]"))) { RMASK = ""; refreshEngines(); }
      else if ((b = g("[data-ktry]"))) tryNeural(b.dataset.ktry);
      else if ((b = g("[data-xlvdl]"))) downloadOne(KOKORO_XL[b.dataset.xlvdl] ? "k" : "p", b.dataset.xlvdl);
      else if ((b = g("[data-xlvrm]"))) { RMASK = ""; removeOne(KOKORO_XL[b.dataset.xlvrm] ? "k" : "p", b.dataset.xlvrm); }
      else if ((b = g("[data-xlv]"))) pickXlVoice(b.dataset.xlv);
    }; }
/* the welcome screen (Curió, 16 Dec 2026: "more exciting, and less information"): a greeting in the reader's language,
   the language as big flags (a language with voices of its own offers them right here), then a few topics to start */
const ONB_WORDS = {
  en: ["Pearls", "Peninei Halakha, to read and to hear.", "Your language", "What would you like to learn?", "Let's go", "Skip"],
  es: ["Pearls", "Peninei Halakha, para leer y escuchar.", "Tu idioma", "¿Qué te interesa?", "Empezar", "Omitir"],
  pt: ["Pearls", "Peninei Halakha, para ler e ouvir.", "Seu idioma", "O que te interessa?", "Começar", "Pular"],
  fr: ["Pearls", "Peninei Halakha, à lire et à écouter.", "Votre langue", "Qu’est-ce qui vous attire ?", "C’est parti", "Passer"],
  he: ["Pearls", "פניני הלכה, לקרוא ולשמוע.", "השפה שלכם", "מה מעניין אתכם?", "מתחילים", "דילוג"],
};
function vOnboard() {
  setTop(null); setTab("home");
  const picks = new Set();
  const opts = ["shabbat", "prayer", "kiddush", "food", "festival", "pesach", "sukkot", "high-holidays", "teshuva", "hanukkah", "purim", "marriage", "family", "foundations"];
  const langs = [["en", "English"], ["he", "עברית"]].concat(Object.keys(XL.langs || {}).map(l => [l, XL.langs[l].name]));
  // a first open starts in the browser's own language when Pearls reads in it (Español, Português, Français, עברית)
  // (state.prefs.read always has a value, "en" by default, so this asks whether the reader has ever chosen one)
  if (!(store.get("prefs", {}) || {}).read) { const b = (navigator.languages || [navigator.language || ""]).map(x => String(x).slice(0, 2).toLowerCase())
      .find(x => langs.some(([v]) => v === x)); if (b && b !== "en") setLang(b); }
  const W = () => ONB_WORDS[langPref()] || ONB_WORDS.en, wl = () => ONB_WORDS[langPref()] ? langPref() : "en";
  const head = () => `<h1 lang="${wl()}">${esc(SAY_HI[wl()] || SAY_HI.en)}</h1><p class="sub" lang="${wl()}">${esc(W()[1])}</p>`;
  view.innerHTML = `<div class="view onb">
    <div class="onb-head" data-onbhead>${head()}</div>
    <section class="onb-step"><h2 data-w="2">${esc(W()[2])}</h2>
      <div class="onb-flags" id="onbLang" role="radiogroup">${langs.map(([v, l], i) => `<button role="radio" aria-checked="${langPref() === v}" class="fp-f${langPref() === v ? " on" : ""}" style="--i:${i}" data-read="${v}"${v === "he" || isXl(v) ? ` lang="${v}"` : ""}>${flagSvg(v)}<span>${esc(l)}</span></button>`).join("")}</div>
      <div class="field" data-xllang ${xlOffered(langPref()) ? "" : "hidden"}>${xlLangBody()}</div>
      <div data-onbvoice>${langPref() === "en" ? onbVoiceHTML() : ""}</div></section>
    <section class="onb-step"><h2 data-w="3">${esc(W()[3])}</h2>
      <div class="chips" id="onbChips">${opts.map(o => `<button class="chip" data-tag="${o}">${esc(TOPIC_LABEL[o])}</button>`).join("")}</div></section>
    <div class="onb-go"><button class="btn gold" id="onbGo" data-w="4">${esc(W()[4])}</button><button class="linkbtn" id="onbSkip" data-w="5">${esc(W()[5])}</button></div>
    ${aboutFoot()}</div>`;
  $("#onbChips").onclick = e => { const b = e.target.closest(".chip"); if (!b) return; b.classList.toggle("on"); b.classList.contains("on") ? picks.add(b.dataset.tag) : picks.delete(b.dataset.tag); };
  /* the language first: the greeting and the buttons follow it, and Português, Español or Français offer their voices */
  $("#onbLang").onclick = e => { const b = e.target.closest("[data-read]"); if (!b) return; setLang(b.dataset.read).then(() => {
    view.querySelectorAll("#onbLang [data-read]").forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-checked", x === b); });
    $("[data-onbhead]", view).innerHTML = head();
    view.querySelectorAll("[data-w]").forEach(n => { n.textContent = W()[+n.dataset.w]; n.lang = wl(); });
    const ov = $("[data-onbvoice]", view); ov.innerHTML = langPref() === "en" ? onbVoiceHTML() : ""; ov.dataset.done = langPref() === "en" ? "" : "1";
    refreshEngines(); }); };
  const flags = () => [...view.querySelectorAll("#onbLang [data-read]")], rove = () => flags().forEach(x => x.tabIndex = x.classList.contains("on") ? 0 : -1);
  rove(); if (!flags().some(x => x.tabIndex === 0) && flags()[0]) flags()[0].tabIndex = 0;
  $("#onbLang").addEventListener("click", () => setTimeout(rove));
  $("#onbLang").addEventListener("keydown", e => { const k = e.key, f = flags(), i = f.indexOf(document.activeElement); if (i < 0) return;
    const rtl = document.documentElement.dir === "rtl", d = k === "ArrowDown" || k === (rtl ? "ArrowLeft" : "ArrowRight") ? 1 : k === "ArrowUp" || k === (rtl ? "ArrowRight" : "ArrowLeft") ? -1 : 0;
    if (!d) return; e.preventDefault(); const n = f[(i + d + f.length) % f.length]; n.click(); n.focus(); });
  wireXlLang($("[data-xllang]", view));
  const ov = $("[data-onbvoice]", view);
  if (langPref() !== "en") ov.dataset.done = "1";
  ov.onclick = e => { let b;
    if ((b = e.target.closest("[data-onbvget]"))) { voiceGet(b.dataset.onbvget).then(refreshEngines); refreshEngines(); }
    else if (e.target.closest("[data-onbvskip]")) { vtipSet({ onb: 1, until: Date.now() + 7 * 864e5 }); ov.innerHTML = ""; } };
  voiceStatus();
  $("#onbGo").onclick = () => { state.interests = [...picks]; save.interests(); render(); };
  $("#onbSkip").onclick = () => { state.interests = []; save.interests(); render(); };
}
function vBooks(kind) {
  setTop(null); setTab("books");
  if (kind) { state.prefs.booksKind = kind; save.prefs(); }
  const on = kindOn(state.prefs.booksKind);
  const total = TRACKS.reduce((a, t) => a + (dur(t) || 0), 0), counts = kindCounts(TRACKS, bookKind);
  const shelf = k => { const vs = VOLS.filter(v => volTracks(v, k).length); return `<section class="kindsec" id="books-${k}">
      <div class="sec-h"><h2>${KIND()[k].h}</h2><span class="more">${vs.length} book${vs.length > 1 ? "s" : ""} · ${nCh(counts[k])}</span></div>
      <p class="note kinddesc">${kindTag(k)} ${KIND()[k].desc}</p>
      <div class="volgrid">${vs.map(v => volCard(v, k)).join("")}</div></section>`; };
  view.innerHTML = `<div class="view">
    <div><h1 class="hello">The books</h1><p class="sub">${VOLS.length} volumes · ${TRACKS.length} chapters · ${Math.round(total / 3600)}+ hours of original Hebrew audio</p>
      <p class="note" style="margin-top:10px"><a href="${shopUrl()}" target="_blank" rel="noopener">${I.ext}Buy the printed books from Har Bracha${hbNote("shop")}</a></p></div>
    ${kindChips(on, counts)}
    ${(on === "all" ? KINDS().map(k => k.id) : [on]).filter(k => counts[k]).map(shelf).join("")}${aboutFoot()}</div>`;
  const kc = view.querySelector(".kindchips"); if (kc) kc.onclick = e => { const b = e.target.closest("[data-kind]"); if (!b) return;
    const k = b.dataset.kind; history.replaceState(null, "", k === "all" ? "#books" : `#books-${k}`); vBooks(k); };
}
function vVol(book, kind) {
  if (!kind && /-/.test(book)) [book, kind] = book.split("-");
  const v = VOLS.find(x => x.book === book); if (!v) return vBooks();
  const ks = volKinds(v), only = ks.length > 1 && KIND()[kind] ? kind : "all";
  setTop(v.short); setTab("books");
  const ts = TRACKS.filter(t => t.vol === v), total = ts.reduce((a, t) => a + (dur(t) || 0), 0);
  const heard = ts.filter(t => (state.plays[t.id] || {}).done).length;
  const can = playFirst(ts), firstUnheard = can.find(t => !(state.plays[t.id] || {}).done) || can[0] || ts[0];
  view.innerHTML = `<div class="view">
    <div class="vhead">${cover(v)}<div style="display:flex;flex-direction:column;gap:8px;min-width:0">
      <div class="heb" lang="he" dir="rtl">${esc(v.heb)}</div><h1>${esc(R(v.title))}</h1>
      <div class="stats"><span class="kinds">${ks.map(kindTag).join("")}</span><span>${nCh(ts.length)}</span>${total ? `<span>${ts.every(dur) ? "" : "over "}${(total / 3600).toFixed(1)} h of audio</span>` : ""}${heard ? `<span>${heard}/${ts.length} heard</span>` : ""}</div></div></div>
    <div style="display:flex;gap:10px;flex-wrap:wrap">
      <button class="btn gold" data-act="playvol" data-id="${v.book}" data-start="${ts.indexOf(firstUnheard)}">${I.play}${heard ? "Continue" : "Play the book"}</button>
      <button class="btn ghost" data-act="savevol" data-id="${v.book}">${I.plus}Save as playlist</button>${dlManyButton(ts.map(t => t.id))}
      ${HB.print === "full" ? `<button class="btn line" data-act="printvol" data-id="${v.book}">${I.print}Print</button>` : ""}
      <a class="btn line" href="${shopUrl()}" target="_blank" rel="noopener">${I.ext}Buy the printed books${hbNote("shop")}</a></div>
    ${ks.length > 1 ? kindChips(only, kindCounts(ts, bookKind), "vkind") : `<p class="note kinddesc" style="margin:0">${kindTag(ks[0])} ${KIND()[ks[0]].desc}</p>`}
    <div class="list">${ts.filter(t => only === "all" || bookKind(t) === only).map(t => trackRow(t, { inBook: true, mixed: ks.length > 1 && only === "all" || kindShown(t) !== bookKind(t) })).join("")}</div>
    ${v.book === "03" ? `<p class="note">Audio for this volume may not be available; the text is.</p>` : ""}
  </div>`;
  const kc = view.querySelector(".kindchips"); if (kc) kc.onclick = e => { const b = e.target.closest("[data-vkind]"); if (!b) return;
    history.replaceState(null, "", `#vol-${book}${b.dataset.vkind === "all" ? "" : "-" + b.dataset.vkind}`); vVol(book, b.dataset.vkind); };
}
/* In the Apple app the page runs from the pearls:// scheme; text requests go through its proxy (the site's CORS headers are malformed). */
const net = u => window.PEARLS_PROXY ? window.PEARLS_PROXY + encodeURIComponent(u) : u;
const textCache = {};
let bookQueue = Promise.resolve();
function loadBook(id, dir = "books") {   // one <script> at a time: each file calls PH_BOOK_LOAD(data)
  const job = bookQueue.then(() => new Promise((ok, bad) => {
    window.PH_BOOK_LOAD = d => ok(d);
    const kept = keptFile(`${dir}/${id}.js`);   // a newer copy from the site (contentSync), kept on the device
    if (kept) { let done = false; window.PH_BOOK_LOAD = d => { done = true; ok(d); }; try { (0, eval)(kept); } catch {} if (done) return; window.PH_BOOK_LOAD = d => ok(d); }
    const s = document.createElement("script"); s.src = `${dir}/${id}.js`; s.onerror = () => { s.remove(); bad(new Error("missing")); };
    s.onload = () => s.remove(); document.head.appendChild(s);
  }));
  bookQueue = job.catch(() => {}); return job;
}
/* Offline text. English: bundled in en/ (official translation, fetched by fetch_en_text.py). Hebrew: fetched once from
   ph.yhb.org.il and kept on the phone by the Android app (PearlsNative), so a chapter read once reads offline. */
function textGet(key) { if (!NATIVE) return null; try { const s = NATIVE.readText(key); return s ? JSON.parse(s) : null; } catch { return null; } }
function textPut(key, v) { if (NATIVE) try { NATIVE.writeText(key, JSON.stringify(v)); } catch {} }
const getJSON = (url, timeout = 25000) => new Promise((ok, bad) => { const x = new XMLHttpRequest(); x.open("GET", net(url)); x.timeout = timeout;
  x.onload = () => { if (x.status !== 200) return bad(new Error("HTTP " + x.status)); try { ok(JSON.parse(x.responseText)); } catch (e) { bad(e); } };
  x.onerror = () => bad(new Error("network")); x.ontimeout = () => bad(new Error("timeout")); x.send(); });
const slugList = t => { const n = Math.max(t.sections || 0, 1); return Array.from({ length: Math.max(n + 2, 30) + 1 }, (_, i) => `${t.id}-${String(i).padStart(2, "0")}`); };
const hebPosts = {};
async function hebrewPosts(t, opts = {}) {   // every Hebrew section of a chapter, one request, kept for offline
  if (hebPosts[t.id]) return hebPosts[t.id];
  let posts = textGet(`he-${t.id}.json`);
  if (posts && !opts.cachedOnly) hebFreshen(t);   // Har Bracha revises its text: a kept copy is re-read now and then
  if (!posts) {
    if (opts.cachedOnly) return null;
    posts = (await getJSON(`https://ph.yhb.org.il/wp-json/wp/v2/posts?per_page=50&_fields=slug,title,content,link&slug=${slugList(t).join(",")}`))
      .sort((a, b) => a.slug.localeCompare(b.slug));
    if (posts.length) { textPut(`he-${t.id}.json`, posts); hebStamp(t.id); }
  }
  posts.forEach(p => { hebCache[p.slug] = p; });
  return (hebPosts[t.id] = posts);
}
/* The Hebrew kept on the device is re-read from ph.yhb.org.il once it is a week old, quietly, when online: the next time the
   chapter opens it shows Har Bracha's latest. (The time each copy was read is in localStorage "pearls.heStamp".) */
const HEB_FRESH = 7 * 864e5;
const hebStamps = () => { try { return JSON.parse(localStorage.getItem("pearls.heStamp") || "{}"); } catch { return {}; } };
function hebStamp(id) { const m = hebStamps(); m[id] = Date.now(); try { localStorage.setItem("pearls.heStamp", JSON.stringify(m)); } catch {} }
const hebBusy = new Set();
function hebFreshen(t) {
  if (!NATIVE || navigator.onLine === false || hebBusy.has(t.id) || Date.now() - (hebStamps()[t.id] || 0) < HEB_FRESH) return;
  hebBusy.add(t.id);
  getJSON(`https://ph.yhb.org.il/wp-json/wp/v2/posts?per_page=50&_fields=slug,title,content,link&slug=${slugList(t).join(",")}`)
    .then(posts => { if (Array.isArray(posts) && posts.length) { textPut(`he-${t.id}.json`, posts.sort((a, b) => a.slug.localeCompare(b.slug))); hebStamp(t.id); } })
    .catch(() => {}).finally(() => hebBusy.delete(t.id));
}
async function fetchSections(t) {
  if (textCache[t.id]) return textCache[t.id];
  if (heVol(t) && t.translated) { const d = await loadBook(t.id); textCache[t.id] = d; return d; }
  if (heVol(t)) {   // Hebrew-only chapter not yet translated: the Hebrew from ph.yhb.org.il
    const posts = await hebrewPosts(t);
    const d = { id: t.id, translated: false, sections: posts.map(p => ({ slug: p.slug, link: p.link, title_he: p.title.rendered, body_he: cleanHeb(p.content.rendered) })) };
    textCache[t.id] = d; return d;
  }
  let posts = null;
  try { posts = await loadBook(t.id, "en"); } catch {}           // bundled with the app
  if (!posts) posts = textGet(`en-${t.id}.json`);                 // fetched earlier
  if (!posts) {
    posts = (await getJSON(`https://ph.yhb.org.il/en/wp-json/wp/v2/posts?per_page=50&_fields=slug,title,content,link&slug=${slugList(t).join(",")}`))
      .sort((a, b) => a.slug.localeCompare(b.slug));
    if (posts.length) textPut(`en-${t.id}.json`, posts);
  }
  textCache[t.id] = posts; return posts;
}
/* The site's footnote links, mended: some pages carry a stray second copy of a note (Shabbat 11's notes 11 and 21, an
   older edit) and some pair a marker and its note by name= on one side and id= on the other (Spanish Kashrut 32, 33).
   A copy whose twin works is dropped; a broken link is pointed at the marker or note with the same number.
   With HB.asPublished (Har Bracha's condition 2) none of this runs: the notes and their links stay exactly as the site
   has them (a name= anchor still works, as it does in a browser), and the faults are on work/corrections/for-har-bracha.md. */
function fixNoteLinks(d) {
  d.querySelectorAll("a[name]:not([id])").forEach(a => { a.id = a.getAttribute("name"); });
  if (HB.asPublished) return;
  const ids = () => new Set([...d.querySelectorAll("[id]")].map(e => e.id));
  let have = ids();
  const ok = a => { let h = (a.getAttribute("href") || "").slice(1); try { h = decodeURIComponent(h); } catch {} return !!h && have.has(h); };
  const num = a => (a.textContent.match(/^\s*\[?(\d+)\]?\s*\.?\s*$/) || [])[1];
  const all = [...d.querySelectorAll("a[href^='#']")].filter(a => /ftn|fen/i.test(a.getAttribute("href")) && num(a));   // fen: the endnotes of a few Zemanim chapters
  const notes = all.filter(a => /ftnref|fenref/i.test(a.getAttribute("href"))), refs = all.filter(a => !/ftnref|fenref/i.test(a.getAttribute("href")));
  notes.filter(a => !ok(a)).forEach(a => {
    const n = num(a);
    if (notes.some(b => b !== a && num(b) === n && d.contains(b) && ok(b))) {   // a stray copy of a note that is already there
      const box = a.closest("div"), outer = box && box.parentElement && box.parentElement.querySelector(":scope > hr") ? box.parentElement : null;
      (outer && outer !== d && outer.querySelectorAll("a[href^='#']").length === 1 ? outer : (a.closest("p") || box || a)).remove(); have = ids(); return;
    }
    const r = refs.find(b => num(b) === n && b.id); if (r) { a.setAttribute("href", "#" + r.id); return; }
    /* no marker for it here, and its number comes before this section's first one: the previous section's last note,
       copied in again (Shabbat 11:11 and 11:18). The original stays with its own section. */
    const first = Math.min(...refs.map(b => +num(b)));
    const para = a.closest("p");
    if (refs.length && +n < first && para && para.firstElementChild === a && para.closest("div") && para.closest("div").parentElement && para.closest("div").parentElement.querySelector(":scope > hr")) {
      const nx = [...para.querySelectorAll("a[href^='#']")].find(b => b !== a && num(b));
      if (nx) { const rg = document.createRange(); rg.setStartBefore(a); rg.setEndBefore(nx); rg.deleteContents(); } else para.remove();
      have = ids();
    }
  });
  refs.filter(a => d.contains(a) && !ok(a)).forEach(a => {
    const n = num(a), t = notes.find(b => d.contains(b) && num(b) === n && b.id); if (t) a.setAttribute("href", "#" + t.id);
  });
}
/* Parsing HTML safely (security audit S5, 20 Dec 2026). A div made by the page loads its images and runs their onerror
   even before it is attached, so text that is being cleaned goes into a div of a separate, script-less document instead:
   nothing loads and nothing runs there. scrubHTML() then drops every on… attribute (Har Bracha's pages carry
   onclick='return fdfootnote_show(…)'; footnotes are opened by fnClicks() instead) and any link or source that is not
   http(s), mailto, tel, a #note or a path on the same site. The words themselves are never touched. */
const INERT = document.implementation.createHTMLDocument("");
function inertDiv(html) { const d = INERT.createElement("div"); d.innerHTML = html || ""; scrubHTML(d); return d; }
const URL_ATTRS = ["href", "src", "xlink:href", "action", "formaction", "poster", "background", "srcset", "data", "ping"];
function scrubHTML(root) {
  root.querySelectorAll("*").forEach(e => {
    for (const a of [...e.attributes]) {
      const n = a.name.toLowerCase();
      if (n.startsWith("on")) { e.removeAttribute(a.name); continue; }
      if (!URL_ATTRS.includes(n)) continue;
      const v = a.value.replace(/[\u0000-\u0020\u007f-\u009f]/g, "").toLowerCase();
      const scheme = (v.match(/^([a-z][a-z0-9+.\-]*):/) || [])[1];
      const ok = !scheme || ["http", "https", "mailto", "tel"].includes(scheme)
        || (scheme === "data" && n === "src" && e.tagName === "IMG" && /^data:image\/(png|gif|jpe?g|webp);/.test(v));
      if (!ok || (n === "srcset" && /(^|,)(?!https?:)[a-z][a-z0-9+.\-]*:/.test(v))) e.removeAttribute(a.name);
    }
  });
  return root;
}
function cleanHeb(html) {
  const d = inertDiv(html);
  d.querySelectorAll("script,style,iframe,form,svg,noscript").forEach(e => e.remove());
  // ph.yhb.org.il embeds its YouTube shiurim as a still frame (Embed Plus "facade": a thumbnail from i.ytimg.com
  // plus a play button). It is not the text, plays nothing here, and Curió asked for it gone (5 Nov 2026).
  d.querySelectorAll(".epyt-video-wrapper,.epyt-facade,img[alt='YouTube player'],img[src*='ytimg.com'],button.epyt-facade-play,button[aria-label='Play']").forEach(e => e.remove());
  fixNoteLinks(d);
  d.querySelectorAll("a[href]").forEach(a => { if (a.getAttribute("href").startsWith("#")) return; a.setAttribute("target", "_blank"); a.setAttribute("rel", "noopener"); });
  d.querySelectorAll("[style]").forEach(e => e.removeAttribute("style"));
  return d.innerHTML;
}
/* Notes folded under each section (as on ph.yhb.org.il): a "Show notes" button ends the section and opens that section's own footnotes;
   tapping a footnote marker opens the notes and goes to the note. Works on the three shapes the notes come in: <ol class="fn"> (our AI chapters,
   English or Hebrew) and the official pages' <div><hr><div><a id="…ftnN">[N]</a>…</div></div>. Print never sees this: it builds from the data. */
const NOTES_BTN = { en: ["Show notes", "Hide notes"], he: ["הצג הערות", "הסתר הערות"], es: ["Mostrar notas", "Ocultar notas"], pt: ["Mostrar notas", "Ocultar notas"], fr: ["Afficher les notes", "Masquer les notes"] };
let fnSeq = 0;
const NOTE_ID = "a[id*='ftn'], a[id*='fen']";   // a note's own anchor: …ftnN, or …fenN in a few Zemanim chapters (05-06)
function foldNotes(root) {
  if (!root) return;
  const found = new Set();
  root.querySelectorAll("ol.fn, div.footnotes").forEach(o => found.add(o));
  root.querySelectorAll("hr").forEach(h => { const p = h.parentElement; if (p && p.querySelector(NOTE_ID)) found.add(p); });
  found.forEach(box => {
    if (box.closest(".fnfold") || box.querySelector(".fnfold")) return;
    const lang = (box.closest("[lang]") || {}).lang || "en", L = NOTES_BTN[lang] || NOTES_BTN.en, he = lang === "he";
    const id = `fnp-${++fnSeq}`, n = box.matches("ol") ? box.children.length : box.matches("div.footnotes") ? box.querySelectorAll("li").length : box.querySelectorAll(":scope > div > a[id*='ftn'], :scope > div > p > a[id*='fen']").length;
    const wrap = document.createElement("div"); wrap.className = "fnfold"; if (he) wrap.dir = "rtl";
    wrap.innerHTML = `<button type="button" class="fnbtn" aria-expanded="false" aria-controls="${id}" data-show="${L[0]}" data-hide="${L[1]}">${L[0]}${n ? ` <span class="fnn">(${n})</span>` : ""}</button>`;
    box.before(wrap); const panel = document.createElement("div"); panel.className = "fnpanel"; panel.id = id; panel.hidden = true; panel.appendChild(box); wrap.appendChild(panel);
  });
}
/* Women's Prayer and Zemanim come from ph.yhb.org.il, where each section is its own page and its notes start at 1 again
   (the site's footnote plugin, <sup class="footnote"> and <div class="footnotes">). The book numbers notes through the chapter,
   and the text's own cross-references ("see above ch. 3 n. 7", "above, n. 7") count that way. So the numbers shown are counted
   through the chapter here, on screen only: the words and the notes stay exactly as Har Bracha publishes them. */
function numberNotesThrough(r) {
  if (!r || !r.querySelector(".en-body div.footnotes")) return;
  let n = 0;
  r.querySelectorAll("section > .en-body").forEach(body => {
    const map = new Map();
    body.querySelectorAll("div.footnotes > ol").forEach(ol => {
      const lis = [...ol.children].filter(li => li.tagName === "LI");
      if (lis.length) ol.setAttribute("start", String(n + 1));
      lis.forEach(li => { n++; li.setAttribute("value", String(n)); if (li.id) map.set(li.id, n); });
    });
    body.querySelectorAll("sup.footnote a[href^='#fn-']").forEach(a => {
      const k = map.get(a.getAttribute("href").slice(1)); if (k) a.textContent = String(k);
      a.removeAttribute("onclick");
    });
  });
}
function fnOpen(wrap, on) {
  const b = wrap.querySelector(".fnbtn"), p = wrap.querySelector(".fnpanel"); if (!b || !p) return;
  p.hidden = !on; b.setAttribute("aria-expanded", String(on));
  b.firstChild.nodeValue = (on ? b.dataset.hide : b.dataset.show) + (b.querySelector(".fnn") ? " " : "");
}
function fnClicks(root) {
  if (!root || root.dataset.fnfold) return; root.dataset.fnfold = 1;
  root.addEventListener("click", e => {
    const b = e.target.closest(".fnbtn");
    if (b && root.contains(b)) { const w = b.closest(".fnfold"), open = b.getAttribute("aria-expanded") !== "true"; fnOpen(w, open); if ((state.prefs.read || "en") === "side") { try { sideAlign(root); } catch (_) {} } return; }
    /* the way back: a note's own number (…ftnrefN, …fenrefN, #fnref-…) goes to its mark in the text. Never followed as an #id: the router would take it for a page. */
    const back = e.target.closest("a[href^='#']");
    if (back && root.contains(back) && back.closest(".fnpanel") && /(ftn|fen|fn)-?ref/i.test(back.getAttribute("href"))) {
      e.preventDefault();
      let h = back.getAttribute("href").slice(1); try { h = decodeURIComponent(h); } catch (_) {}
      let mark = document.getElementById(h);
      if (!mark) {   // no anchor under that id here: find the mark by its number, in the same section's text
        const n = (back.textContent.match(/\d+/) || [])[0], blk = back.closest(".ai-sec,.heb-orig,.en-body,.hebslot,section");
        if (n && blk) mark = [...blk.querySelectorAll("sup")].find(s => !s.closest(".fnpanel") && (s.textContent.match(/\d+/) || [])[0] === n);
      }
      if (mark) { const at = mark.closest("sup") || mark; at.scrollIntoView({ behavior: smooth(), block: "center" }); at.classList.add("flash"); setTimeout(() => at.classList.remove("flash"), 1600); }
      return;
    }
    const m = e.target.closest("sup"); if (!m || !root.contains(m)) return;
    const a = m.querySelector("a"), num = (m.textContent.match(/\d+/) || [])[0]; if (!num && !(a && a.hash)) return;   // [*]: an editor's note, found by its id
    const blk = m.closest(".ai-sec,.heb-orig,.en-body,.hebslot,section"); if (!blk) return;
    let target = a && a.hash ? document.getElementById(decodeURIComponent(a.hash.slice(1)).replace(/^#/, "")) : null;
    const wrap = target ? target.closest(".fnfold") : blk.querySelector(".fnfold");
    if (!wrap) { if (a && a.hash) e.preventDefault(); if (target) target.scrollIntoView({ behavior: smooth(), block: "center" }); return; }   // never follow a note's #id: the router would take it for a page
    if (!target) target = wrap.querySelector(`li[value="${num}"]`) || wrap.querySelector(`a[id$="ftn${num}"]`) || wrap.querySelector(`a[id$="fen${num}"]`);
    e.preventDefault(); fnOpen(wrap, true);
    if (target) { const li = target.closest("li") || target.parentElement || target; li.scrollIntoView({ behavior: smooth(), block: "center" }); li.classList.add("flash"); setTimeout(() => li.classList.remove("flash"), 1600); }
  });
}
function cleanHTML(html, t) {
  const d = inertDiv(html);
  d.querySelectorAll("script,style,iframe,form,img[src^='http:'],.epyt-video-wrapper,.epyt-facade,img[alt='YouTube player'],img[src*='ytimg.com']").forEach(e => e.remove());
  fixNoteLinks(d);
  d.querySelectorAll("a[href]").forEach(a => { if (a.getAttribute("href").startsWith("#")) return; a.setAttribute("target", "_blank"); a.setAttribute("rel", "noopener"); });
  d.querySelectorAll("[style]").forEach(e => { if (!/padding-left/.test(e.getAttribute("style"))) e.removeAttribute("style"); });
  if (!HB.asPublished) phNameTree(d);
  if (t) linkCites(d, t);
  if (!HB.asPublished) respellTree(d);
  return d.innerHTML;
}
/* Recently opened (Curió, 16 Dec 2026, after a tester could not find two sections he had just read): every chapter opened, with
   the section reached, newest first; reopening a chapter moves it to the top. Device-only, capped at HISTORY_MAX. */
const HISTORY_MAX = 100;
function noteOpened(id, sec) {
  const old = state.history.find(h => h.id === id);
  state.history = [{ id, sec: sec || (old && old.sec) || 1, at: Date.now() }, ...state.history.filter(h => h.id !== id)].slice(0, HISTORY_MAX);
  store.set("history", state.history);
}
function historyRow(h, time) {
  const t = BYID[h.id]; if (!t) return "";
  const st = secTitle(t, h.sec - 1);   // each part in its own span, so the interface language can turn "section 3" alone
  return `<button class="readsec" data-act="gosec" data-id="${h.id}" data-sec="${h.sec}"><span><span class="t">${titleHTML(t)}</span>`
    + `<span class="m"><span>${esc(R(t.vol.short || t.vol.title))}</span> ${t.n} · <span>section ${h.sec}</span>${st ? ` · <span>${esc(st)}</span>` : ""}${time ? ` · <span>${time}</span>` : ""}</span></span></button>`;
}
function vHistory() {
  setTop("History"); setTab("library");
  const byDay = new Map(), today = dayKey(), yday = dayKey(new Date(Date.now() - 864e5));
  state.history.filter(h => BYID[h.id]).forEach(h => { const d = dayKey(new Date(h.at)); if (!byDay.has(d)) byDay.set(d, []); byDay.get(d).push(h); });
  const dayName = d => d === today ? "Today" : d === yday ? "Yesterday" : new Date(d + "T12:00").toLocaleDateString(uiLoc(), { weekday: "long", day: "numeric", month: "long" });
  view.innerHTML = `<div class="view">
    <div><h1 class="hello">History</h1><p class="note" style="margin:6px 0 0">The chapters you have opened, newest first, each with the section you reached. Kept on this device only.</p></div>
    ${byDay.size ? [...byDay].map(([d, hs]) => `<section><div class="sec-h"><h2>${dayName(d)}</h2></div><div class="panel readch histlist">${hs.map(h => historyRow(h, new Date(h.at).toLocaleTimeString(uiTime(), { hour: "numeric", minute: "2-digit" }))).join("")}</div></section>`).join("")
      + `<div class="row"><button class="btn line" id="histClear">Clear history</button></div>`
      : `<section class="panel"><p class="note" style="margin:0">Nothing here yet. Chapters you open appear here.</p><div class="row"><button class="btn gold" data-go="books">${I.read}Find something to read</button></div></section>`}
  </div>`;
  const c = $("#histClear"); if (c) c.onclick = () => {   // two taps, like every Remove in Pearls
    if (!c.dataset.sure) { c.dataset.sure = 1; c.textContent = "Tap again to clear all history"; return; }
    state.history = []; store.set("history", state.history); vHistory(); toast("History cleared");
  };
}
/* Practise this chapter (practice.js): fill the gap, put a sentence in order, which section, say it back. Made from the
   text the reader is reading, in that language, so it waits until the chapter's text is on the page. */
const PRACTICE_KINDS = [["gap", "Fill the gap"], ["order", "Put it in order"], ["section", "Which section?"], ["match", "Link them up"], ["recall", "Say it back"], ["cards", "Flashcards"], ["challenge", "Challenge, against the clock"]];
function practiceBox(t) {
  if (!FEATURES.practice) return "";
  /* One fold, closed until the reader opens it (Curió, 22 Dec: Pearls is a reading and listening player first;
     practice backs it up and shouldn't crowd the chapter's end). Open or closed is remembered (prefs.practOpen). */
  return `<details class="panel practbox"${state.prefs.practOpen ? " open" : ""}><summary><h2 id="practH">Practise this chapter</h2></summary>
    <p class="note">Made from the chapter's own words, in the language you are reading. Only the challenge has a clock, and only it keeps anything: your best, on this device.</p>
    <div class="chips">${PRACTICE_KINDS.filter(([k]) => (k !== "section" && k !== "match") || nSections(t) >= 3).map(([k, l]) => `<button class="chip" data-act="practice" data-id="${t.id}" data-k="${k}">${l}</button>`).join("")}<a class="chip" href="#mycards">My cards</a></div></details>`;
}
function practiceCtx(t) {
  const he = readMode(t) === "he", sections = [];
  document.querySelectorAll("#reader > section[id^='sec-']").forEach(el => {
    const n = +el.id.slice(4);
    const body = he ? [...el.querySelectorAll(":scope > .hebslot, :scope > .heb-orig")].find(b => b.querySelector("p"))
      : el.querySelector(":scope > .en-body, :scope > .ai-sec");
    if (!body || !body.querySelector("p, li")) return;
    const h = body.querySelector("h3"), hc = h && h.cloneNode(true); if (hc) hc.querySelectorAll(".aitag, .secmin").forEach(x => x.remove());
    sections.push({ n, body, title: (hc && hc.textContent.trim().replace(/^\d+\.\s+/, "")) || secTitle(t, n - 1) || `${n}`,
      lang: body.getAttribute("lang") || (he ? "he" : "en"), ai: body.matches(".ai-sec") && !body.matches(".off-sec") });
  });
  return { id: t.id, title: ((document.querySelector("#main h1") || {}).textContent || R(t.title)).trim(), anki: FEATURES.ankiExport === true, page: n => phPage(t, n, he ? "he" : phLangOf(t)), sections, dialog, credit: n => phCredit(t, n, he ? "he" : undefined), go: n => goSection(t.id, n) };
}
function openPractice(t, kind) {
  PEARLS_LAZY.need("practice").then(() => {
    const ctx = practiceCtx(t);
    if (!ctx.sections.length) return toast("The chapter's text is still loading. Try again in a moment.");
    if (!PEARLS_PRACTICE.open(kind, ctx)) toast("This chapter has no sentence that works for this. Try another way to practise.");
  }).catch(() => toast("That needs a connection."));
}
/* ---------- My cards (Curió, 22 Dec 2026: "allow users to select text, with references and link, as part of a question
   or answer for flashcards, so they can build their own decks"; "they can use those for the other exercises too").
   Study site only (FEATURES.practice). Selecting words in a chapter offers "Add to a card": the words become the question
   or the answer side of a card in a deck the reader names. A side keeps its chapter, section, language, AI label and the
   link back to ph.yhb.org.il, so a card always says where its words come from; a side can also be the reader's own words
   (labelled as theirs). Nothing of ours is ever put on a card. Kept on this device only (localStorage "pearls.myCards"),
   never sent or synced; no export (FEATURES.ankiExport stays off). #mycards lists the decks: study a deck as flashcards,
   link its questions to its answers, or use its excerpts in Fill the gap and Put it in order. */
const MYC_KEY = "pearls.myCards";
const myc = {
  get() { try { const d = JSON.parse(localStorage.getItem(MYC_KEY) || "null"); if (d && Array.isArray(d.decks)) return d; } catch (e) {} return { v: 1, decks: [] }; },
  set(d) { try { localStorage.setItem(MYC_KEY, JSON.stringify(d)); return true; } catch (e) { toast("This device has no room left to keep cards."); return false; } }
};
const mycId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const mycOpen = deck => { const c = deck && deck.cards[deck.cards.length - 1]; return c && (!c.q || !c.a) ? c : null; };   // the last card, while it still lacks a side
function mycSrc(x) { const t = BYID[x.ch]; return t ? `${R(t.vol.short)} ${t.n}:${x.sec}` : ""; }
function mycSide(x, opts) {
  if (!x) return "";
  const l = x.lang || "en", text = `<p class="pr-text" lang="${esc(l)}" dir="${l === "he" ? "rtl" : "ltr"}">${esc(x.text)}</p>`;
  if (x.own) return `${text}<p class="pr-where note">Your words</p>`;
  const t = BYID[x.ch]; if (!t) return text;
  return `${text}<p class="pr-where"><a href="#ch-${x.ch}" data-myc-go="${esc(x.ch)}|${x.sec}|${esc(x.ed || "")}">${esc(mycSrc(x))}</a>${opts && opts.short ? ` · <a href="${esc(x.url)}" target="_blank" rel="noopener">ph.yhb.org.il ↗</a>` : ""}${x.ai ? ` <span class="aitag sm">AI translation</span>` : ""}</p>${opts && opts.short ? "" :
    `<p class="phcredit">From <i>Peninei Halakha</i> by Rabbi Eliezer Melamed, Yeshivat Har Bracha · <a href="${esc(x.url)}" target="_blank" rel="noopener">This section on ph.yhb.org.il ↗</a></p>`}`;
}
function mycGo(x) {
  const t = BYID[x.ch]; if (!t) return;
  document.querySelectorAll(".scrim").forEach(s => s.remove());
  goSection(x.ch, (x.ed && secMove(t, x.sec, x.ed, edShown(t))) || x.sec);   // a section number belongs to its edition
}
document.addEventListener("click", e => {
  const a = e.target.closest("[data-myc-go]"); if (!a) return;
  e.preventDefault(); const [ch, sec, ed] = a.dataset.mycGo.split("|"); mycGo({ ch, sec: +sec, ed });
});
function mycAdd(r) {
  const t = BYID[r.id]; if (!t) return;
  const x = { text: r.text, ch: r.id, sec: r.sec, ed: edShown(t), lang: r.lang, ai: r.ai, url: phPage(t, r.sec, r.he ? "he" : phLangOf(t)) };
  const d = myc.get(), pick = d.decks.find(k => k.id === state.prefs.mycDeck) || d.decks[0];
  dialog(`<h3>Add to a card</h3><div class="pr-card">${mycSide(x, { short: true })}</div>
    <label class="pr-lab" for="mycDeck">Deck</label>
    <select id="mycDeck">${d.decks.map(k => `<option value="${k.id}"${pick && k.id === pick.id ? " selected" : ""}>${esc(k.name)}</option>`).join("")}<option value=""${pick ? "" : " selected"}>A new deck</option></select>
    <div class="mycnew"><label class="pr-lab" for="mycName">Name of the new deck</label><input id="mycName" value="${esc(d.decks.length ? "" : "My cards")}" maxlength="60"></div>
    <p class="note mycwill"></p>
    <div class="row"><button class="btn gold" data-myc-side="q">Use as the question</button><button class="btn gold" data-myc-side="a">Use as the answer</button><button class="btn line" data-myc-cancel>Cancel</button></div>`, (s, close) => {
    const sel = s.querySelector("#mycDeck"), nw = s.querySelector(".mycnew"), will = s.querySelector(".mycwill");
    const paint = () => {
      const deck = d.decks.find(k => k.id === sel.value), open = mycOpen(deck);
      nw.hidden = !!deck;
      will.textContent = !open ? "Each choice starts a new card. You can add its other side later." : open.q ? "Your last card in this deck has a question and no answer yet. “Use as the answer” finishes it." : "Your last card in this deck has an answer and no question yet. “Use as the question” finishes it.";
    };
    sel.onchange = paint; paint();
    s.querySelector("[data-myc-cancel]").onclick = close;
    s.querySelectorAll("[data-myc-side]").forEach(b => b.onclick = () => {
      const side = b.dataset.mycSide, other = side === "q" ? "a" : "q";
      let deck = d.decks.find(k => k.id === sel.value);
      if (!deck) {
        const name = s.querySelector("#mycName").value.trim();
        if (!name) { s.querySelector("#mycName").focus(); toast("Give the new deck a name."); return; }
        deck = { id: mycId(), name, cards: [] }; d.decks.push(deck);
      }
      const open = mycOpen(deck); let done = false;
      if (open && !open[side] && open[other]) { open[side] = x; done = true; }
      else deck.cards.push({ id: mycId(), [side]: x, at: Date.now() });
      if (!myc.set(d)) return;
      state.prefs.mycDeck = deck.id; save.prefs(); close();
      window.getSelection().removeAllRanges();
      toast(done ? `Card ready in “${deck.name}”.` : side === "q" ? "Saved as a question. Select its answer in any chapter, or type it in My cards." : "Saved as an answer. Select its question in any chapter, or type it in My cards.");
    });
  });
}
/* a deck, for practice.js: its excerpts as "sections" (Fill the gap, Put it in order), its finished cards as cards and pairs */
function mycCtx(deck) {
  const ex = []; deck.cards.forEach(c => ["q", "a"].forEach(k => { if (c[k] && c[k].ch && BYID[c[k].ch]) ex.push(c[k]); }));
  const sections = ex.map((x, i) => {
    const body = document.createElement("div"), p = document.createElement("p"); p.textContent = x.text; body.appendChild(p);
    return { n: i + 1, body, title: mycSrc(x), lang: x.lang || "en", ai: !!x.ai, goLabel: "Read it in the book" };
  });
  const full = deck.cards.filter(c => c.q && c.a);
  return { id: "my-" + deck.id, title: deck.name, anki: false, sections, dialog,
    credit: n => n == null ? "" : mycSide(ex[n - 1]).replace(/^<p class="pr-text"[^]*?<\/p>/, ""),
    go: n => mycGo(ex[n - 1]),
    cards: full.map(c => ({ q: c.q, a: c.a })), side: x => mycSide(x),
    pairs: full.map(c => ({ l: { text: c.q.text, lang: c.q.lang }, r: { text: c.a.text, lang: c.a.lang }, c })),
    matchFoot: set => `<ul class="mycfoot">${set.map(p => ["q", "a"].map(k => p.c[k]).filter(x => !x.own).map(x => `<li>${mycSide(x)}</li>`).join("")).join("")}</ul>` };
}
function mycPractise(deckId, kind) {
  const deck = myc.get().decks.find(k => k.id === deckId); if (!deck) return;
  PEARLS_LAZY.need("practice").then(() => {
    const ctx = mycCtx(deck);
    if (kind === "own" && !ctx.cards.length) return toast("Finish a card first: it needs a question and an answer.");
    if (kind === "match" && ctx.pairs.length < 3) return toast("Link them up needs at least three finished cards.");
    if ((kind === "gap" || kind === "order") && !ctx.sections.length) return toast("This needs words selected in a chapter, not only your own.");
    if (!PEARLS_PRACTICE.open(kind, ctx)) toast("The words in this deck are too short for this. Try another way to practise.");
  }).catch(() => toast("That needs a connection."));
}
function vMyCards() {
  setTop("My cards"); setTab("");
  const d = myc.get();
  const side = (c, k) => c[k] ? mycSide(c[k], { short: true })
    : `<form class="mycown" data-card="${c.id}" data-side="${k}"><label class="pr-lab" for="myc-${c.id}-${k}">${k === "q" ? "Type the question, or select it in a chapter" : "Type the answer, or select it in a chapter"}</label>
        <div class="row"><input id="myc-${c.id}-${k}" maxlength="400"><button class="btn line" type="submit">Save</button></div></form>`;
  view.innerHTML = `<div class="view mycards">
    <div><div class="eyebrow">Practise</div><h1 class="hello">My cards</h1>
      <p class="note">Select words in any chapter and tap “Add to a card” to put them on the question or the answer side of a card. Each card keeps where its words come from. Your cards are kept on this device only and never sent.</p></div>
    ${d.decks.length ? "" : `<p class="note">No cards yet. Open a chapter and select some words to make your first one.</p>`}
    ${d.decks.map(deck => `<section class="panel mycdeck" data-deck="${deck.id}"><h2>${esc(deck.name)}</h2>
      <p class="note">${deck.cards.length === 1 ? "1 card" : `${deck.cards.length} cards`}</p>
      <div class="chips"><button class="chip" data-myc-do="own">Flashcards</button><button class="chip" data-myc-do="match">Link them up</button><button class="chip" data-myc-do="gap">Fill the gap</button><button class="chip" data-myc-do="order">Put it in order</button></div>
      <ol class="myclist">${deck.cards.map(c => `<li data-card="${c.id}"><div class="pr-lab">Question</div>${side(c, "q")}<div class="pr-lab">Answer</div>${side(c, "a")}
        <div class="row"><button class="linkbtn" data-myc-del="${c.id}">Remove this card</button></div></li>`).join("")}</ol>
      <p class="phcredit">The words on these cards are from Peninei Halakha by Rabbi Eliezer Melamed, Yeshivat Har Bracha (ph.yhb.org.il), CC BY 4.0. Each card links to its section.</p>
      <div class="row"><button class="btn line" data-myc-rename>Rename</button><button class="btn line" data-myc-drop>Delete this deck</button></div></section>`).join("")}</div>`;
  const deckOf = el => { const id = el.closest("[data-deck]").dataset.deck; return [d, d.decks.find(k => k.id === id)]; };
  view.querySelectorAll("[data-myc-do]").forEach(b => b.onclick = () => mycPractise(b.closest("[data-deck]").dataset.deck, b.dataset.mycDo));
  view.querySelectorAll("form.mycown").forEach(f => f.onsubmit = e => {
    e.preventDefault(); const v = f.querySelector("input").value.trim(); if (!v) return f.querySelector("input").focus();
    const [all, deck] = deckOf(f), c = deck.cards.find(x => x.id === f.dataset.card); if (!c) return;
    c[f.dataset.side] = { text: v, own: true, lang: document.documentElement.lang || "en" };
    if (myc.set(all)) vMyCards();
  });
  view.querySelectorAll("[data-myc-del]").forEach(b => b.onclick = () => {
    const [all, deck] = deckOf(b); deck.cards = deck.cards.filter(c => c.id !== b.dataset.mycDel); if (myc.set(all)) { vMyCards(); toast("Card removed."); }
  });
  view.querySelectorAll("[data-myc-rename]").forEach(b => b.onclick = () => {
    const [all, deck] = deckOf(b);
    dialog(`<h3>Rename the deck</h3><label class="pr-lab" for="mycRen">Name</label><input id="mycRen" maxlength="60" value="${esc(deck.name)}">
      <div class="row"><button class="btn gold" data-ok>Save</button><button class="btn line" data-no>Cancel</button></div>`, (s, close) => {
      s.querySelector("[data-no]").onclick = close;
      s.querySelector("[data-ok]").onclick = () => { const v = s.querySelector("#mycRen").value.trim(); if (!v) return; deck.name = v; close(); if (myc.set(all)) vMyCards(); };
    });
  });
  view.querySelectorAll("[data-myc-drop]").forEach(b => b.onclick = () => {   // two taps, so one slip never loses a deck
    if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Tap again to delete it"; return; }
    const [all, deck] = deckOf(b); all.decks = all.decks.filter(k => k !== deck); if (myc.set(all)) { vMyCards(); toast("Deck deleted."); }
  });
}
function vChapter(id) {
  const t = BYID[id]; if (!t) return vBooks();
  noteOpened(id, whereSec(BYID[id]));
  setTop(t.n ? `${t.vol.short} · ${t.n}` : t.vol.short); setTab("books");
  const d = dur(t), liked = state.likes.has(t.id), sim = similar(t, 5);
  const prevT = BYID[`${t.vol.book}-${String(t.n - 1).padStart(2, "0")}`], nextT = BYID[`${t.vol.book}-${String(t.n + 1).padStart(2, "0")}`];
  view.innerHTML = `<div class="view">
    <div class="chband tint" style="${coverStyle(t.vol)}"><div class="chband-art" aria-hidden="true">${coverArt(t.vol, t).replace("xMidYMid slice", "xMidYMid meet")}</div>
      <button class="chcrumb" data-act="vol" data-id="${t.vol.book}">${esc(R(t.vol.title))}</button><span class="chnum" aria-hidden="true">${t.n || ""}</span></div>
    <div class="chhead" style="${coverStyle(t.vol)}">
      <div class="eyebrow">${t.n ? `Chapter ${t.n}${(n => n >= t.n ? ` of ${n}` : "")(volTracks(t.vol).filter(x => x.n > 0).length)}` : "Before the chapters"}${d ? ` · ${mins(d)}` : ""}${(state.prefs.read || "en") === "he" ? "" : " " + kindTag(xlOf(t) ? (xlOfficial(t) ? "official" : "ai") : kindOf(t))}</div>
      ${xlOf(t) && XL.ch[t.id][xlOf(t)].t ? `<h1 lang="${xlOf(t)}">${xlText(XL.ch[t.id][xlOf(t)].t)}</h1>` : `<h1>${esc(R(t.title))}</h1>`}${t.titleHe && t.titleHe !== t.title && (state.prefs.read || "en") !== "he" ? `<div class="hebtitle" lang="he" dir="rtl">${esc(t.titleHe)}</div>` : ""}
      <div class="chacts">
        ${playable(t) ? `<button class="btn gold" data-act="playch" data-id="${t.id}">${I.play}Listen<span class="plang"> · ${listenName(t)}</span></button>` : `<span class="note">No recording of this chapter</span>`}
        <button class="langpill" data-act="langsheet" data-id="${t.id}" aria-haspopup="dialog" aria-label="Language: ${esc(langPillName())}. Change"><b>${esc(langPillName())}</b></button>
        <button class="chip studychip${studying() ? " on" : ""}" type="button" data-study aria-pressed="${studying()}">Study mode</button>
        ${!HB.spelling || (HB.asPublished && kindOf(t) === "official") ? "" : `<button class="chip chmeta" data-act="spelling">Spelling · ${esc(SCHEMES[scheme].name)}</button>`}${t.tags.filter(g => !t.vol.tags.includes(g)).slice(0, 4).map(g => `<span class="chip chmeta">${esc(topicFor(g, t))}</span>`).join("")}
        ${(state.lists.review.find(x => x.id === t.id)?.secs || []).map(s => secMove(t, s, "he", edShown(t))).filter(Boolean).map(s => `<button class="chip chcont" data-act="jumpsec" data-sec="${s}">Review section ${s}</button>`).join("")}
        ${whereSec(t) > 1 ? `<button class="chip chcont" data-act="jumpsec" data-sec="${whereSec(t)}">Continue at section ${whereSec(t)}</button>` : ""}
        <span class="chicons"><button class="iconbtn ${liked ? "on" : ""}" data-act="like" data-id="${t.id}" aria-label="Like">${liked ? I.heartOn : I.heart}</button>
        <button class="iconbtn" data-act="addto" data-id="${t.id}" aria-label="Add to playlist">${I.plus}</button>
        ${printOn() ? `<button class="iconbtn" data-act="print" data-id="${t.id}" aria-label="${printLimited() ? "Print a few sections" : "Print for Shabbat"}">${I.print}</button>` : ""}
        ${dlButton(t)}</span>
        ${FEATURES.meldar && sefRef(t, null) ? `<button class="chmorebtn" aria-expanded="${state.prefs.chMoreOpen ? "true" : "false"}">More</button>` : ""}</div>
      ${phCredit(t, null)}
      <div class="chmore-in"${FEATURES.meldar && state.prefs.chMoreOpen ? "" : " hidden"}>
        ${FEATURES.meldar && sefRef(t, null) ? `<div class="meldarrow"><a class="tool" href="https://meldar.pages.dev/?ref=${encodeURIComponent(sefRef(t, null))}" target="_blank" rel="noopener">${I.ext}<span>Open in Meldar</span></a>
          <a class="tool" href="https://meldar.pages.dev/?explain=${encodeURIComponent(sefRef(t, null))}&title=${encodeURIComponent(t.title)}" target="_blank" rel="noopener">${I.ext}<span>Explain it back in Meldar</span></a>
          ${t.vol.book === "19" ? `<a class="tool" href="https://meldar.pages.dev/?view=giyur" target="_blank" rel="noopener">${I.ext}<span>Meldar Giyur track</span></a>` : ""}</div>` : ""}</div>
    </div>
    ${guideFold(t)}
    ${LIGHT_CH.includes(t.id) && window.PEARLS_LIGHT && guidesOn() ? `<details class="lightfold"><summary><span>How to light, night by night</span><span class="more">Open</span></summary>${lightCard()}</details>` : ""}
    <button class="langfab" data-act="langsheet" data-id="${t.id}" aria-label="Language: ${esc(langPillName())}. Change">${I.lang}<b>${langShort()}</b></button>
    <button class="nowbar" id="nowbar" data-act="tonowsec" hidden>${I.here}<span>Playing now · <span data-n></span></span><span class="go">Go there</span></button>
    ${takenDown(t)}
    ${nSections(t) > 1 && state.prefs.secView == null ? `<div class="panel secask" role="group" aria-label="How would you like to read?"><b>How would you like to read?</b>
      <div class="chips"><button class="chip" data-secask="all">All sections</button><button class="chip" data-secask="one">One at a time</button></div>
      <span class="note">We only ask this once. You can switch later with “All sections” and “One at a time”.</span></div>` : ""}
    ${nSections(t) > 1 ? `<nav class="toc secchips" aria-label="Sections in this chapter"><div class="secwrap"><div class="secmode" role="group" aria-label="How sections show"><button data-secmode="all" aria-pressed="${secMode() === "all"}">All sections</button><button data-secmode="one" aria-pressed="${secMode() === "one"}">One at a time</button></div><div class="seclist">${(xlOf(t) ? XL.ch[t.id][xlOf(t)].s : shownTitles(t)).map((s, i) => `<button data-sec="${i + 1}"><span>${i + 1}</span>${xlOf(t) ? `<span lang="${xlOf(t)}">${xlText(s)}</span>` : `<span>${esc(R(s))}</span>`}</button>`).join("")}</div></div></nav>` : ""}
    <article class="reader" id="reader"><div class="loading"><div class="spin"></div>Loading the English text…</div></article>
    <div class="secpager" hidden><button class="btn line" data-act="secpage" data-d="-1">← Previous section</button><button class="btn line" data-act="secpage" data-d="1">Next section →</button></div>
    ${practiceBox(t)}
    <div class="chend"><button class="btn ${isDone(t.id) ? "ghost" : "gold"}" data-act="markdone" data-id="${t.id}">${isDone(t.id) ? "✓ Done" : "Mark as done"}</button></div>
    <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap">
      ${prevT ? `<button class="btn line" data-act="chapter" data-id="${prevT.id}">← Ch. ${prevT.n}</button>` : "<span></span>"}
      ${nextT ? `<button class="btn line" data-act="chapter" data-id="${nextT.id}">Ch. ${nextT.n} →</button>` : ""}</div>
    <section><div class="sec-h"><h2>Listen next</h2></div><div class="list">${sim.map(r => trackRow(r.t, { why: r.why, inBook: r.t.vol === t.vol })).join("")}</div></section>
  </div>`;
  const fab = view.querySelector(".langfab"); if (fab) document.body.appendChild(fab);   // fixed to the screen, not the animated view
  /* it never sits over the text you are reading: it slips away while you scroll down and comes back when you scroll up */
  if (window._fabScroll) removeEventListener("scroll", window._fabScroll);
  { let last = scrollY; { const f0 = document.querySelector("body > .langfab"); if (f0) f0.classList.add("away"); }   // starts tucked away so it never sits on the first lines; a scroll up brings it back
    window._fabScroll = () => { const f = document.querySelector("body > .langfab"); if (!f) return; const y = scrollY; if (Math.abs(y - last) < 8) return; f.classList.toggle("away", y > last); last = y; }; addEventListener("scroll", window._fabScroll, { passive: true }); }
  /* a section's sticky bar stays pinned until its section has scrolled past; once the next section's bar is right
     under it, hide it, so the two never show one above the other (after jumping to a section, or mid-scroll) */
  if (window._barScroll) removeEventListener("scroll", window._barScroll);
  { let raf = 0; const fix = () => { raf = 0; const bars = [...document.querySelectorAll("#reader > section > .sectools")].filter(b => b.offsetHeight);
      bars.forEach((b, i) => { const nx = bars[i + 1], r = b.getBoundingClientRect(); b.classList.toggle("passed", !!nx && nx.getBoundingClientRect().top < r.bottom + 60); }); };
    window._barScroll = () => { if (!raf) raf = requestAnimationFrame(fix); }; addEventListener("scroll", window._barScroll, { passive: true }); }
  /* the sections list follows the reader: the section at the top of the screen is marked, and the list keeps it in sight */
  if (window._secScroll) removeEventListener("scroll", window._secScroll);
  { const list = view.querySelector(".seclist");
    if (list) { let raf = 0, shown = 0;
      const paint = () => { raf = 0; if (secMode() === "one") return; const secs = document.querySelectorAll("#reader > section[id^='sec-']"); if (!secs.length) return;
        let n = 1; secs.forEach((el, i) => { if (el.getBoundingClientRect().top <= 150) n = i + 1; });
        if (n === shown) return; shown = n;
        list.querySelectorAll("button").forEach(b => { const on = b.dataset.sec === String(n); b.classList.toggle("cur", on); if (on) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
        const b = list.querySelector("button.cur"); if (b) { const wide = list.scrollHeight > list.clientHeight + 1, lr = list.getBoundingClientRect(), br = b.getBoundingClientRect();
          if (wide) { if (br.top < lr.top || br.bottom > lr.bottom) list.scrollTop += br.top - lr.top - 40; } else if (list.scrollWidth > list.clientWidth) list.scrollLeft += getComputedStyle(list).direction === "rtl" ? br.right - lr.right + 16 : br.left - lr.left - 16; } };
      window._secScroll = () => { if (!raf) raf = requestAnimationFrame(paint); };
      addEventListener("scroll", window._secScroll, { passive: true }); setTimeout(paint, 600); setTimeout(paint, 1800);
      const rd = view.querySelector("#reader"); if (rd) { window._secOne = whereSec(t) || 1;
        new MutationObserver(() => { if (!window._secBusy) { window._secBusy = 1; secApplyMode(); setTimeout(() => window._secBusy = 0, 0); } }).observe(rd, { childList: true }); }
      /* the first chapter asks once how to read it (learner audit 2.6: a clear end in sight helps many ADHD and anxious readers) */
      view.querySelectorAll("[data-secask]").forEach(b => b.onclick = () => { state.prefs.secView = b.dataset.secask; save.prefs(); secApplyMode();
        const a = view.querySelector(".secask"); if (a) a.remove(); const m = view.querySelector(`.secmode [data-secmode="${secMode()}"]`); if (m) m.focus({ preventScroll: true });
        if (secMode() === "all") { shown = 0; paint(); } });
      view.querySelectorAll(".secmode button").forEach(b => b.onclick = () => { const a = view.querySelector(".secask"); if (a) a.remove(); state.prefs.secView = b.dataset.secmode === "one" ? "one" : "all"; save.prefs(); secApplyMode(); if (secMode() === "one") scrollTo({ top: 0 }); else { shown = 0; paint(); } }); } }
  const prb = view.querySelector("details.practbox"); if (prb) prb.addEventListener("toggle", () => { if (!!state.prefs.practOpen === prb.open) return; state.prefs.practOpen = prb.open; save.prefs(); });   // an open fold drawn open also fires toggle: no write then
  const cmb = view.querySelector(".chmorebtn"), cmp = view.querySelector(".chmore-in"); if (cmb && cmp) cmb.onclick = () => { const on = cmp.hidden; cmp.hidden = !on; cmb.setAttribute("aria-expanded", String(on)); state.prefs.chMoreOpen = on; save.prefs(); };
  view.querySelectorAll(".toc .seclist button").forEach(b => b.onclick = () => { const s = secEl(b.dataset.sec); if (s) s.scrollIntoView({ behavior: smooth(), block: secMode() === "one" ? "start" : "nearest" }); });
  const xl = xlOf(t);
  if (!xl && askLang(t) && !xlStandIn[askLang(t)]) return xlAsk(t);   // never a stand-in language without the reader choosing it
  const own = !xl && !heVol(t) && edShown(t) === "he" && !!ED.map[t.id];   // the Hebrew has its own sections here: show those, not the English ones
  (xl ? loadXl(t, xl) : own ? hebrewPosts(t) : fetchSections(t)).then(posts => {
    const r = $("#reader"); if (!r || !document.body.contains(r)) return;
    if (xl) return renderXlChapter(t, posts, r);
    if (heVol(t)) return renderHebrewChapter(t, posts, r);
    if (own) return renderHebrewOwn(t, posts, r);
    if (!posts.length) { r.innerHTML = `<p class="note">The English text for this chapter isn't published online yet. <a href="https://ph.yhb.org.il/en/" target="_blank" rel="noopener">Open the site</a></p>`; return; }
    r.innerHTML = xlMissing(t) + posts.map((p, i) => `<section id="sec-${i + 1}">${secTools(t, i, { hebrew: true, ph: /ph\.yhb\.org\.il/.test(p.link || "") ? p.link : phPage(t, i + 1, "en", "en") })}<div class="en-body"><h3 aria-level="2">${Rof(p.title.rendered)}</h3>${cleanHTML(p.content.rendered, t)}</div><div class="hebslot" lang="he" dir="rtl" data-sec="${i + 1}" hidden></div></section>`).join("") +
      `<p class="foot enfoot">From <i>Peninei Halakha</i> by Rabbi Eliezer Melamed — פניני הלכה, הרב אליעזר מלמד — official English translation by Yeshivat Har Bracha, licensed CC BY 4.0. This chapter on Peninei Halakha's website: <a href="${phPage(t, null, "en")}" target="_blank" rel="noopener">${phPage(t, null, "en").replace("https://", "")}</a>${/sefaria\.org/.test(posts[0].link) ? `. The text shown is Har Bracha's later edit of this volume, as published on <a href="${esc(posts[0].link)}" target="_blank" rel="noopener">Sefaria</a>` : ""}.</p>`;
    numberNotesThrough(r); foldNotes(r); fnClicks(r); citeClicks(r); jumpPending(t);
    applyReadLang(t, r);
    nowSecShown = null; paintNowSec();
  }).catch(() => {
    const r = $("#reader"); if (r) r.innerHTML = `<div class="panel note">${NATIVE ? "Couldn't load the text. You need a connection the first time a chapter opens. The audio may still play." : "Couldn't load the text. Check your connection and try again."}
      <div style="margin-top:10px"><button class="btn ghost" data-act="chapter" data-id="${t.id}">Try again</button></div></div>`;
  });
}

/* ---------- Hebrew-only chapters: Hebrew original + bundled AI translation ---------- */
function aiBanner() {
  if ((state.prefs.read || "en") === "he") return "";   // a Hebrew reader is reading Rabbi Melamed's own words: nothing AI on the page
  return `<div class="aibanner" role="note"><span class="aitag">AI translation</span>
    <span>${"The English below was made by AI from Rabbi Melamed's Hebrew. Har Bracha has not reviewed it, and it can be wrong. Check the Hebrew before you rely on it. Each section links to its Hebrew."}</span></div>`;
}
const notesHTML = (notes, cls) => notes && notes.length ? `<ol class="fn ${cls || ""}">${notes.map(n => `<li value="${n.n}">${n.en ?? n.he}</li>`).join("")}</ol>` : "";
/* the AI translations came with straight quotes and the official text has curly ones: make them read the same */
function curlyQuotes(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let prev = " ", n;
  while ((n = w.nextNode())) {
    const v = n.nodeValue; if (!/["']/.test(v)) { prev = v.slice(-1) || prev; continue; }
    let out = "", p = prev; for (const c of v) { const open = !p || /[\s(\[{\u2014\u2013]/.test(p) || /[\u201C\u2018]/.test(p);
      out += c === '"' ? (open ? "\u201C" : "\u201D") : c === "'" ? (open ? "\u2018" : "\u2019") : c; p = out.slice(-1); }
    n.nodeValue = out; prev = p;
  }
}
function renderHebrewChapter(t, d, r) {
  const secs = d.sections || [];
  if (!secs.length) { r.innerHTML = `<p class="note">This chapter has no text.</p>`; return; }
  r.innerHTML = xlMissing(t) + olderNote(t) + (d.translated ? aiBanner() : "") +
    secs.map((s, i) => {
      const heb = `<div class="heb-orig" lang="he" dir="rtl" data-sec="${i + 1}" ${d.translated ? "hidden" : ""}>${s.body_he != null ? `<h3 aria-level="2">${s.title_he}</h3>${s.body_he}${notesHTML((s.notes_he || []).map(n => ({ n: n.n, he: n.he })), "he")}` : ""}</div>`;
      if (!d.translated || !s.body_en) return `<section id="sec-${i + 1}">${heb}<p class="foot"><a href="${esc(s.link)}" target="_blank" rel="noopener">Source: ph.yhb.org.il</a></p></section>`;
      const box = inertDiv(s.body_en + notesHTML(s.notes_en)); curlyQuotes(box); phNameTree(box); linkCites(box, t); respellTree(box);
      return `<section id="sec-${i + 1}">${secTools(t, i, { bar: `<button class="linkbtn" data-heb>Show Hebrew</button>${TAKEN(t) ? "" : `<a class="linkbtn" href="${esc(s.link)}" target="_blank" rel="noopener">On the Peninei Halakha site ↗</a>`}` })}<div class="ai-sec"><h3 aria-level="2">${esc(R(s.title_en || ""))} <span class="aitag sm">AI</span></h3>${box.innerHTML}</div>${heb}</section>`;
    }).join("") +
    `<p class="foot">From <i>Peninei Halakha</i> by Rabbi Eliezer Melamed — פניני הלכה, הרב אליעזר מלמד, מכון הר ברכה — licensed CC BY 4.0. ${d.translated ? "Translated into English by AI (what changed: translated; footnote numbers kept)." : ""}</p>`;
  r.querySelectorAll('.heb-orig').forEach(h => hebDone(h, t));
  foldNotes(r); fnClicks(r); citeClicks(r); jumpPending(t);
  if (d.translated) applyReadLang(t, r); else quizAttach(t, r);
  nowSecShown = null; paintNowSec();
  hebToggles(t, r);
}
function renderHebrewOwn(t, posts, r) {   // an official-English chapter read in Hebrew, where the Hebrew is divided differently
  if (!posts.length) throw new Error("no text");
  r.innerHTML = xlMissing(t) + posts.map((p, i) => `<section id="sec-${i + 1}">${secTools(t, i, { ph: p.link })}<div class="heb-orig" lang="he" dir="rtl" data-sec="${i + 1}"><h3 aria-level="2">${p.title.rendered}</h3>${cleanHeb(p.content.rendered)}</div></section>`).join("")
    + `<p class="foot">From <i>Peninei Halakha</i> by Rabbi Eliezer Melamed — פניני הלכה, הרב אליעזר מלמד, מכון הר ברכה — licensed CC BY 4.0. </p>`;
  r.querySelectorAll(".heb-orig").forEach(h => hebDone(h, t));
  citeClicks(r); jumpPending(t); applyReadLang(t, r);
  nowSecShown = null; paintNowSec();
}
/* "Show Hebrew" under an AI-translated section: the Hebrew is fetched on demand in the lite build */
function hebToggles(t, r) {
  r.onclick = e => { const b = e.target.closest("[data-heb]"); if (!b) return;
    const he = b.closest("section").querySelector(".heb-orig"); he.dataset.user = 1; he.hidden = !he.hidden; b.textContent = he.hidden ? "Show Hebrew" : "Hide Hebrew";
    const resync = () => { if ((state.prefs.read || "en") === "side") sideAlign(r); }; resync();
    /* the Hebrew sits under the whole English section, often a screen or more below the button, so showing it also
       takes the reader there (Curió, 15 Dec 2026: "there's no hebrew" after tapping) */
    if (!he.hidden) requestAnimationFrame(() => {   // below whatever stays stuck at the top (the section bar), not under it
      const bar = b.closest(".sectools"), top = document.querySelector(".top");
      const stuck = (top && /sticky|fixed/.test(getComputedStyle(top).position) ? top.offsetHeight : 0) + (bar ? bar.offsetHeight : 0);
      window.scrollTo({ top: scrollY + he.getBoundingClientRect().top - stuck - 12, behavior: stillMotion() ? "auto" : "smooth" });
    });
    if (!he.hidden && !he.innerHTML.trim()) {   // lite build: the Hebrew is fetched on demand
      he.innerHTML = `<p class="note">Loading the Hebrew…</p>`;
      hebrewFor(t, +he.dataset.sec).then(h => { he.innerHTML = `<h3 aria-level="2">${h.title.rendered}</h3>${cleanHeb(h.content.rendered)}`; hebDone(he, t); resync(); })
        .catch(() => { he.innerHTML = heWhy(t) ? `<p class="note" lang="en" dir="ltr">${heWhy(t)}</p>` : `<p class="note">Couldn't load the Hebrew. It needs a connection.</p>`; });
    } };
}
/* ---------- other reading languages (Spanish…): AI translations from the Hebrew, bundled in xl/<lang>/ ---------- */
const xlCache = {};
function loadXl(t, l) { const k = `${l}:${t.id}`; return xlCache[k] ? Promise.resolve(xlCache[k]) : loadBook(t.id, `xl/${l}`).then(d => (xlCache[k] = d)); }
/* a chapter not yet translated into the chosen language is never shown in another one unasked: the reader picks English or
   Hebrew (Curió, 21 Dec 2026), and the choice holds for that language until the app is closed */
const xlStandIn = {};
const xlHasEn = t => !(heVol(t) && !t.translated);
const LANG_OF = l => (XL.langs[l] || { english: "English" }).english;
// the reader's language when this chapter is not in it: Spanish, Portuguese or French, or English for a chapter only in Hebrew
const askLang = t => xlLang() || (langPref() !== "he" && !xlHasEn(t) ? "en" : null);
function xlAsk(t) {
  const r = $("#reader"); if (!r) return; const l = askLang(t);
  r.innerHTML = `<div class="panel xlmissing xlask" role="note"><p><span>This chapter hasn't been translated into ${esc(LANG_OF(l))} yet.</span></p>
    <div class="xlask-b">${xlHasEn(t) ? `<button class="btn ghost" data-act="standin" data-v="en">Read in English</button>` : ""}<button class="btn ghost" data-act="standin" data-v="he">Read in Hebrew</button></div></div>` + olderNote(t);
}
function xlMissing(t) {   // the other language is chosen but this chapter isn't translated into it yet: say what the reader chose instead
  const l = askLang(t); if (!l || xlOf(t)) return "";
  const shown = xlStandIn[l] === "he" || !xlHasEn(t) ? "he" : "en", other = shown === "he" ? "en" : "he";
  return `<div class="aiflag xlmissing" role="note"><span>This chapter hasn't been translated into ${esc(LANG_OF(l))} yet.</span> <span>${shown === "he" ? "You're reading it in Hebrew." : "You're reading it in English."}</span>`
    + (other === "he" || xlHasEn(t) ? ` <button class="linkbtn" data-act="standin" data-v="${other}">${other === "he" ? "Read in Hebrew" : "Read in English"}</button>` : "") + `</div>`
    + (t._aiTitles ? `<div class="aiflag" role="note"><span class="aitag">AI translation</span> <span>The chapter and section titles are an AI translation of Har Bracha's titles.</span></div>` : "");
}
/* the reading mode a chapter is drawn in: the chosen one, or Hebrew when the reader chose Hebrew for an untranslated chapter */
const readMode = t => { const m = state.prefs.read || "en"; return t && isXl(m) && !xlOf(t) && xlStandIn[m] === "he" ? "he" : m; };
function renderXlChapter(t, d, r) {
  const l = d.lang, x = XL.langs[l] || { english: l }, secs = d.sections || [];
  if (!secs.length) { r.innerHTML = `<p class="note">This chapter has no text.</p>`; return; }
  if (d.translator === "official") return renderXlOfficial(t, d, r);
  r.innerHTML = olderNote(t) + `<div class="aibanner" role="note"><span class="aitag">AI translation</span>
    <span>Translated into ${esc(x.english)} by AI from Rabbi Melamed's Hebrew. Not an official translation and not reviewed by Yeshivat Har Bracha or a rabbi. It can be wrong: check the Hebrew before relying on it in practice. Each section links to its Hebrew source.</span></div>` +
    secs.map((s, i) => {   // citation links run on the translation too; no respelling or Hebrew tints, which are for English and Hebrew
      const box = inertDiv(s.body + notesHTML((s.notes || []).map(n => ({ n: n.n, en: n.t })))); linkCites(box, t);
      return `<section id="sec-${i + 1}">${secTools(t, i, { bar: `<button class="linkbtn" data-heb>Show Hebrew</button>${TAKEN(t) ? "" : `<a class="linkbtn" href="${esc(s.link)}" target="_blank" rel="noopener">On the Peninei Halakha site ↗</a>`}` })}<div class="ai-sec" lang="${l}"><h3 aria-level="2">${xlText(s.title)} <span class="aitag sm" lang="en">AI</span></h3>${box.innerHTML}</div><div class="heb-orig" lang="he" dir="rtl" data-sec="${i + 1}" hidden></div></section>`;
    }).join("") +
    `<p class="foot">From <i>Peninei Halakha</i> by Rabbi Eliezer Melamed — פניני הלכה, הרב אליעזר מלמד, מכון הר ברכה — licensed CC BY 4.0. Translated into ${esc(x.english)} by AI from the Hebrew (what changed: translated; footnote numbers kept).</p>`;
  foldNotes(r); fnClicks(r); citeClicks(r); jumpPending(t);
  applyReadLang(t, r);
  nowSecShown = null; paintNowSec();
  hebToggles(t, r);
  termsApply(r, l);
}
/* Hebrew terms the AI translation keeps (lechatchilá, terefá, keli rishon…): a dotted underline, and a tap opens a
   small card with the meaning and how to say it (www/terms.js). AI chapters only; Har Bracha's text gets nothing added.
   Settings → Language → "Explain Hebrew terms" turns it off, and also drops the meanings in brackets. */
const termsOn = () => state.prefs.terms !== false;
function termsApply(r, l) {
  if (!window.PEARLS_TERMS || !PEARLS_TERMS.has(l)) return;
  r.querySelectorAll(".ai-sec").forEach(s => PEARLS_TERMS.mark(s, l, termsOn()));
  if (r.dataset.terms) return; r.dataset.terms = 1;
  const open = e => {
    const i = e.target.closest && e.target.closest(".hterm"); if (!i || !r.contains(i) || !termsOn()) return;
    if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault(); e.stopPropagation();
    const lang = i.closest("[lang]").lang, w = PEARLS_TERMS.words(lang);
    const id = (location.hash.match(/^#ch-(\d\d-\d\d)/) || [])[1], sec = i.closest("section[id^=sec-]");
    const here = id && sec ? `${id}:${sec.id.slice(4)}` : "";
    dialog(`${PEARLS_TERMS.card(lang, i.dataset.term, here)}<div style="display:flex;justify-content:flex-end;margin-top:12px"><button class="btn gold" data-ok lang="${lang}">${esc(w.close)}</button></div>`,
      (s, close) => { $("[data-ok]", s).onclick = close;
        const g = $("[data-termgo]", s); if (g) g.onclick = ev => { ev.preventDefault(); close();
          const from = id ? { id, y: scrollY, sec: window._secOne, key: null } : null;
          const to = g.dataset.termgo, old = $("#reader");
          goSection(to, +g.dataset.sec);
          if (from) xrWait(() => { const r = $("#reader"); return location.hash.startsWith(`#ch-${to}`) && r && (to === id || r !== old) && r.querySelector(":scope > section"); },
            () => setTimeout(() => xrBack(from, lang), 120)); }; });   // the page change clears the bar, so it goes up once the chapter is in
  };
  r.addEventListener("click", open); r.addEventListener("keydown", open);
}

function renderXlOfficial(t, d, r) {   // Har Bracha's own translation (ph.yhb.org.il/<lang>): no AI marks, its own credit
  const l = d.lang, x = XL.langs[l] || { english: l };
  r.innerHTML = `<div class="aibanner official" role="note"><span class="aitag off">Official translation</span>
    <span>Yeshivat Har Bracha's own ${esc(x.english)} translation of Rabbi Melamed's Hebrew, from ph.yhb.org.il. Each section links to its ${esc(x.english)} page and to the Hebrew.</span></div>` +
    (d.intro ? (() => { const box = inertDiv(cleanXlHTML(d.intro.body)); linkCites(box, t);   // the few lines Har Bracha puts before section 1
      return `<div class="ai-sec off-sec chintro" lang="${l}">${box.innerHTML}</div>`; })() : "") +
    d.sections.map((s, i) => {
      const box = inertDiv(cleanXlHTML(s.body)); linkCites(box, t);
      return `<section id="sec-${i + 1}">${secTools(t, i, { bar: `<button class="linkbtn" data-heb>Show Hebrew</button>${s.src ? `<a class="linkbtn" href="${esc(s.src)}" target="_blank" rel="noopener">${esc(x.english)} source ↗</a>` : ""}${TAKEN(t) ? "" : `<a class="linkbtn" href="${esc(s.link)}" target="_blank" rel="noopener">On the Peninei Halakha site ↗</a>`}` })}<div class="ai-sec off-sec" lang="${l}"><h3 aria-level="2">${xlText(s.title)}</h3>${box.innerHTML}
      </div><div class="heb-orig" lang="he" dir="rtl" data-sec="${i + 1}" hidden></div></section>`;
    }).join("") +
    `<p class="foot">From <i>Peninei Halakha</i> by Rabbi Eliezer Melamed — פניני הלכה, הרב אליעזר מלמד, מכון הר ברכה — licensed CC BY 4.0. ${esc(x.english)} translation by Yeshivat Har Bracha, as published on ph.yhb.org.il.</p>`;
  foldNotes(r); fnClicks(r); citeClicks(r); jumpPending(t);
  applyReadLang(t, r);
  nowSecShown = null; paintNowSec();
  hebToggles(t, r);
}
function cleanXlHTML(html) {   // the site's HTML, as cleanHTML treats the English: no scripts or inline styles, links open outside
  const d = inertDiv(html);
  d.querySelectorAll("script,style,iframe,form,img[src^='http:']").forEach(e => e.remove());
  fixNoteLinks(d);
  d.querySelectorAll("a[href]").forEach(a => { if (a.getAttribute("href").startsWith("#")) return; a.setAttribute("target", "_blank"); a.setAttribute("rel", "noopener"); });
  d.querySelectorAll("[style]").forEach(e => { if (!/padding-left/.test(e.getAttribute("style"))) e.removeAttribute("style"); });
  return d.innerHTML;
}

/* ---------- citation links: SA 345:2, Shabbat 6a, Rambam, Tanakh… open the cited text ----------
   The grammar is Meldar's meldar-cite.js, shipped unmodified (like meldar-record.js); pearls-cite-links.js puts it
   on the page. Links are made before respelling and before Hebrew letter tints, which both rewrite text nodes.
   Chapter HTML is rebuilt as strings, so clicks are handled by delegation (citeClicks), not by per-link listeners. */
const SEF_BOOK = {}; for (const b in SEF) SEF_BOOK[SEF[b].t] = b;
window.PEARLS_PH_NAME = v => { const x = VOLS.find(y => y.book === SEF_BOOK[v]); return x ? x.short : ""; };   // for cite-names.js: a book's name in the interface language
const citeName = (ref, text) => uiLang() !== "en" && window.PEARLS_CITE_NAME ? PEARLS_CITE_NAME(ref, uiLang(), text) : phName(ref);
/* Citation links. The text shows first and the links come a moment later, a few paragraphs at a time between taps and
   scrolls (19 Dec 2026: on a slow phone linking a chapter at once held the page for half a second). linkCites() marks
   what it was given (data-cl: the language and the chapter) and citeSweep() links what is marked once it is on the page.
   The citation scripts load the first time a chapter opens (lazy.js). Respelling, Hebrew tints and the word-by-word
   glosses rewrite the text, so with any of them on the links are made first, as before. */
const citeDefer = () => scheme === "source" && !state.prefs.tint && !ilOn();
function linkNow(root, t, lang) {
  try { PEARLS_CITE.linkify(root, { ref: sefRef(t, null) || "", id: t.id, phHas: (v, c, s, n) => { const b = SEF_BOOK[v], x = b && BYID[`${b}-${String(+c).padStart(2, "0")}`]; return !!x && phHas(v, c, s, n, lang, refEd(t, x, lang)); },
    onOpen: () => {} /* links now stay live in the page, so their own click must not open a second sheet: citeClicks() handles every tap */ }); } catch (e) { /* a page without links beats no page */ }
}
const CITE_INLINE = /^(?:I|EM|B|STRONG|U|SPAN|SMALL|FONT|MARK|CITE|Q|ABBR|BDI|BDO|SUP|SUB|A|BR)$/;
function citeMark(root, t, lang) {
  const tag = `${lang}|${t.id}`;
  if (root.isConnected) { root.dataset.cl = tag; return; }
  // a box that is about to become part of the page: mark its blocks; loose text and inline pieces between them go into a
  // span for the moment (citeSweep takes the span away again after linking, so the page ends up as it always was)
  let run = [];
  const close = () => { if (run.some(n => n.nodeType === 1 || /\S/.test(n.nodeValue))) { const w = document.createElement("span"); w.dataset.cl = tag; w.dataset.clw = 1; run[0].before(w); run.forEach(n => w.appendChild(n)); } run = []; };
  for (const n of [...root.childNodes]) {
    if (n.nodeType === 3 || (n.nodeType === 1 && CITE_INLINE.test(n.nodeName))) run.push(n);
    else { close(); if (n.nodeType === 1) n.dataset.cl = tag; }
  }
  close();
}
function linkCites(root, t) {
  if (!root || !t) return;
  const lang = (root.closest && root.closest("[lang]") || {}).lang || "en";
  if (window.PEARLS_CITE && !citeDefer()) return linkNow(root, t, lang);
  citeMark(root, t, lang); citeSoon();
}
let citeQ = 0;
function citeSoon() { if (citeQ) return; citeQ = 1; requestAnimationFrame(() => setTimeout(citeSweep, 0)); }
function citeSweep() {
  citeQ = 0;
  if (!document.querySelector("[data-cl]")) return;
  if (!window.PEARLS_CITE) { if (window.PEARLS_LAZY) PEARLS_LAZY.need("cite").then(citeSoon, () => {}); return; }
  const els = [...document.querySelectorAll("[data-cl]")]; let i = 0;
  const step = () => {
    const end = performance.now() + 12;
    while (i < els.length && performance.now() < end) {
      const el = els[i++]; if (!el.isConnected || !el.dataset.cl) continue;
      const [lang, id] = el.dataset.cl.split("|"), t = BYID[id]; delete el.dataset.cl;
      if (t) linkNow(el, t, lang);
      if (el.dataset.clw) el.replaceWith(...el.childNodes);
    }
    if (i < els.length) setTimeout(step, 0); else if (document.querySelector("[data-cl]")) citeSoon();
  };
  step();
}
function hebDone(el, t, noLinks) {
  // with Hebrew tints or the glosses on, the links go in first, so wait for the citation scripts (offline: go on without)
  if (!noLinks && !window.PEARLS_CITE && !citeDefer() && window.PEARLS_LAZY) {
    PEARLS_LAZY.need("cite").then(() => { if (el.isConnected) hebDone(el, t); }, () => { if (el.isConnected) hebDone(el, t, true); }); return; }
  if (!noLinks) linkCites(el, t); ilApply(el, t); tintHebrew(el); foldNotes(el); citeClicks(el);
}
function citeClicks(root) {
  if (!root || root.dataset.cites) return; root.dataset.cites = 1;
  root.addEventListener("click", e => {
    const a = e.target.closest("a.pc-cite"); if (!a || !root.contains(a)) return;
    e.preventDefault(); e.stopPropagation();
    const ref = a.dataset.ref || "";
    if (a.classList.contains("pc-cite-internal")) return openPHRef(ref, +a.dataset.note || 0, a);
    citeSheet({ ref, base: a.dataset.base || "", text: a.textContent, resolved: !!ref, why: ref ? "" : a.title, secBy: a.dataset.secby || "", sec: a.dataset.sec || "", noVerse: a.dataset.novs || "", noVerseBy: a.dataset.novby || "" });
  });
}
/* Peninei Halakha pointing inside itself ("see below 3, note 4", "above 12:7", "לעיל הערה 13", "plus haut 3:2, note 5"):
   the link opens that chapter of Pearls at the section, or opens the chapter's notes at that note (notes are numbered through
   the chapter). The page you left is kept, and a "Back to where you were" button stays on screen until you use it or move on. */
/* the edition a cross-reference counts in: a published translation points into itself, our own translations keep the Hebrew's
   numbers (src: the chapter the reference stands in) */
const refEd = (src, t, lang) => { const l = String(lang || "en").slice(0, 2), x = src && XL.ch[src.id] && XL.ch[src.id][l];
  return l === "he" || (src && (isXl(l) ? !(x && x.o) : heVol(src))) ? "he" : isXl(l) && !(XL.ch[t.id] && XL.ch[t.id][l]) ? "he" : l; };
function phHas(vol, c, s, note, lang, ed) {   // does Pearls have this chapter (and section, and note)? A citation past the end stays plain text
  const b = SEF_BOOK[vol], t = b && BYID[`${b}-${String(+c).padStart(2, "0")}`];
  if (!t || (s && s > edLen(t, ed || refEd(null, t, lang)))) return false;
  // a note past the chapter's last one (PH_NOTES, made by tools/make_note_counts.py) is a slip: no link
  const max = note && window.PH_NOTES && (PH_NOTES[String(lang || "en").slice(0, 2)] || {})[t.id];
  return !(max && note > max);
}
function noteEl(n) {   // footnote n of the open chapter, in the language on screen
  const r = $("#reader"); if (!r) return null;
  const shown = e => { for (let p = e.parentElement; p && p !== r; p = p.parentElement) if (p.hidden && !p.classList.contains("fnpanel")) return false; return true; };
  return [...r.querySelectorAll(`.fnpanel li[value="${n}"], .fnpanel a[id*="ftn" i]:not([id*="ftnref" i]), .fnpanel a[id*="fen" i]:not([id*="fenref" i])`)]
    .filter(e => e.tagName === "LI" || (e.textContent.match(/\d+/) || [])[0] === String(n)).find(shown) || null;
}
const XR_BACK = { en: "Back to where you were", es: "Volver a donde estabas", pt: "Voltar para onde você estava", fr: "Revenir là où vous étiez", he: "חזרה למקום שקראתם" };
function xrBack(from, lang) {
  document.querySelectorAll("body > .xrback").forEach(x => x.remove());
  const w = document.createElement("div"); w.className = "xrback"; w.setAttribute("role", "region"); w.setAttribute("aria-label", XR_BACK[lang] || XR_BACK.en);
  if (lang === "he") w.dir = "rtl";
  w.innerHTML = `<button type="button" class="xrgo" lang="${lang}">${lang === "he" ? "→" : "←"} ${esc(XR_BACK[lang] || XR_BACK.en)}</button><button type="button" class="xrx" aria-label="Close">${I.x}</button>`;
  document.body.appendChild(w);
  w.querySelector(".xrx").onclick = () => w.remove();
  w.querySelector(".xrgo").onclick = () => {
    w.remove();
    const land = () => {
      if (secMode() === "one" && from.sec) secShow(from.sec);
      scrollTo({ top: from.y, behavior: "auto" });
      const a = from.key && [...document.querySelectorAll("#reader a.pc-cite-internal")].find(x => x.dataset.ref === from.key.ref && x.textContent === from.key.text);
      if (a) { a.focus({ preventScroll: true }); a.classList.add("xrhere"); setTimeout(() => a.classList.remove("xrhere"), 1800); }
    };
    if (location.hash === `#ch-${from.id}`) return land();
    const old = $("#reader");   // the chapter is drawn after the hash changes: wait for the new reader, not the old one
    // (and for its citation links, which are added just after the text: the link you followed gets the focus back)
    const t0 = Date.now();
    go(`ch-${from.id}`); xrWait(() => { const r = $("#reader"); return r && r !== old && r.querySelector(":scope > section") && (!r.querySelector("[data-cl]") || Date.now() - t0 > 2500); }, () => setTimeout(land, 60));
  };
}
function xrWait(test, then, n = 0) { const v = test(); if (v) return then(v); if (n < 60) setTimeout(() => xrWait(test, then, n + 1), 100); }
function openPHRef(ref, note, link) {   // "Peninei Halakhah, Shabbat 21:8" -> that chapter in Pearls, at the section (or at the note)
  const m = /^Peninei Halakhah, (.+?) (\d+):(\d+)$/.exec(ref), b = m && SEF_BOOK[m[1]];
  const t = b && BYID[`${b}-${String(+m[2]).padStart(2, "0")}`];
  if (!t) { window.open(sefUrl(ref), "_blank", "noopener"); return; }
  const here = (location.hash.match(/^#ch-(\d\d-\d\d)/) || [])[1];
  const lang = ((link && link.closest("[lang]")) || {}).lang || "en";
  const from = here ? { id: here, y: scrollY, sec: window._secOne, key: link ? { ref: link.dataset.ref, text: link.textContent } : null } : null;
  const flash = el => { el.classList.add("flash"); setTimeout(() => el.classList.remove("flash"), 1800); };
  const arrive = () => {
    if (note) {
      const el = noteEl(note);
      if (el) {
        const box = el.closest("li") || el.parentElement || el, sec = el.closest("section[id^='sec-']");
        if (sec && secMode() === "one") secShow(+sec.id.slice(4));
        const w = el.closest(".fnfold"); if (w) fnOpen(w, true);
        box.setAttribute("tabindex", "-1"); box.scrollIntoView({ behavior: smooth(), block: "center" }); box.focus({ preventScroll: true }); flash(box);
      } else { const s = secEl(1); if (s) s.scrollIntoView({ behavior: smooth() }); toast(`Note ${note} isn't in the text of this chapter as shown here.`); }
    } else {
      const s = secEl(secMove(t, +m[3], refEd(here && BYID[here], t, lang), edShown(t)) || 1); if (s) { s.scrollIntoView({ behavior: smooth() }); const h = s.querySelector("h3"); if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); } flash(s); }
    }
    if (from) xrBack(from, lang);
  };
  const old = $("#reader"), ready = () => { const r = $("#reader"); return r && r.querySelector(":scope > section") && (here === t.id || r !== old); };   // notes are folded in the same step as the sections are drawn
  if (here === t.id && ready()) return arrive();
  go(`ch-${t.id}`);
  xrWait(ready, () => setTimeout(arrive, 60));
}
function citeSheet(h) {
  const lic = (v, l) => v ? `<div class="pc-lic"><span data-noui>${esc(v)}</span> · <span>${esc(l && !/^unknown$/i.test(l) ? l : "licence not stated by the source")}</span></div>` : "";
  const LANG_NAME = { fr: "French", es: "Spanish", de: "German", pt: "Portuguese", it: "Italian", ru: "Russian" };
  const nov = h.noVerse ? `<p class="pc-note">${esc(h.noVerseBy)} has no comment on ${esc(citeName(h.noVerse))}, so this opens his comments on the whole chapter.</p>` : "";
  const sec = nov + (h.secBy === "vol" || h.secBy === "chapter"
    ? `<p class="pc-note">The siman is the author's. The section (${esc(h.sec)}) is our reading of this chapter, because the citation doesn't name one.</p>` : "");
  dialog(`<div class="pc-sheet"><div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start">
      <h3>${esc(uiLang() === "he" && /[\u05d0-\u05ea]/.test(h.text || "") ? h.text : h.resolved ? citeName(h.ref, h.text) : HB.asPublished ? h.text : phName(h.text))}</h3><button class="iconbtn" data-x aria-label="Close">${I.x}</button></div>
    ${h.resolved ? `${sec}<div class="pc-body"><div class="loading"><div class="spin"></div>Loading from Sefaria…</div></div>
      <div class="meldarrow"><a class="tool" href="${PEARLS_CITE.sefariaUrl(h.ref)}" target="_blank" rel="noopener">${I.ext}<span>Open on Sefaria</span></a>
      ${FEATURES.meldar ? `<a class="tool" href="${PEARLS_CITE.meldarUrl(h.ref)}" target="_blank" rel="noopener">${I.ext}<span>Open in Meldar</span></a>` : ""}</div>`
      : `<p class="note">${esc(h.why || "This reference couldn't be turned into a text address.")}</p>`}</div>`, (s, close) => {
    $("[data-x]", s).onclick = close;
    if (!h.resolved) return;
    const body = $(".pc-body", s); if (!body) return;
    // a comment on a verse or a folio: the passage it comments on first, then the comment, each in the chosen mode
    const refs = h.base ? [h.base, h.ref] : [h.ref], got = [];
    const modes = [["he", "עברית"], ["both", "Both"], ["side", "Side by side"], ["en", "English"]];
    body.insertAdjacentHTML("beforebegin", `<div class="seg pc-modes" role="radiogroup" aria-label="Show">${modes.map(([v, l]) =>
      `<button role="radio" data-m="${v}" ${v === "he" ? 'lang="he"' : ""}>${l}</button>`).join("")}</div>`);
    const btns = [...s.querySelectorAll(".pc-modes button")];
    const paint = () => {
      const m = state.prefs.citeMode || (uiLang() === "he" ? "he" : "both");
      btns.forEach(b => { const on = b.dataset.m === m; b.classList.toggle("on", on); b.setAttribute("aria-checked", on); });
      body.innerHTML = refs.map((r, i) => {
        const x = got[i], head = refs.length > 1 ? `<h4 class="pc-sub">${esc(citeName(r))}</h4>` : "";
        if (!x) return `${head}<div class="loading"><div class="spin"></div>Loading from Sefaria…</div>`;
        if (x.error) return `${head}<p class="note">${esc(x.error)}</p>`;
        const he = x.he ? `<div><p class="pc-he" lang="he" dir="rtl">${esc(x.he)}</p>${lic(x.heVersion, x.heLicence)}</div>` : "";
        const tl = x.enLang && x.enLang !== "en" ? x.enLang : "";   // Sefaria files every translation as English
        const en = x.en ? `<div>${tl ? `<p class="pc-note">Sefaria has no English translation of this text. The one it has is in ${LANG_NAME[tl] || "another language"}.</p>` : ""}<p class="pc-en" lang="${tl || "en"}">${esc(x.en)}</p>${lic(x.enVersion, x.enLicence)}</div>` : "";
        const only = x.en ? "" : `<p class="pc-note">Hebrew only on Sefaria: it has no English translation of this text.</p>`;
        const show = !x.en || m === "he" ? he + only : !x.he || m === "en" ? en : m === "side" ? `<div class="pc-side">${he}${en}</div>` : he + en;
        return head + show;
      }).join("");
      body.querySelectorAll(".pc-he").forEach(tintHebrew);
    };
    btns.forEach(b => b.onclick = () => { state.prefs.citeMode = b.dataset.m; save.prefs(); paint(); });
    paint();
    refs.forEach((r, i) => PEARLS_CITE.fetchSource(r).then(x => { got[i] = x; paint(); }));
  });
}

/* ---------- per-section tools: save, share, Sefaria/Meldar, Hebrew side by side ---------- */
function secTools(t, i, opts = {}) {
  const ref = sefRef(t, i + 1), slug = `${t.id}-${String(i + 1).padStart(2, "0")}`, saved = state.saved.some(s => s.id === slug);
  return `<div class="sectools" data-slug="${slug}" data-sec="${i + 1}">
    ${opts.bar ? `<div class="secfoot" lang="en">${opts.bar}</div>` : ""}
    ${playable(t) ? `<button class="tool" data-act="playsec" data-id="${t.id}" data-sec="${i + 1}">${I.play}<span>Listen from here</span></button>` : ""}
    <button class="tool ${saved ? "on" : ""}" data-act="savesec" data-id="${t.id}" data-sec="${i + 1}" aria-label="Save this section">${saved ? I.bookOn : I.book}<span>${saved ? "Saved" : "Save"}</span></button>
    <button class="tool" data-act="sharesec" data-id="${t.id}" data-sec="${i + 1}" aria-label="Share this section">${I.share}<span>Share</span></button>
    ${printOn() ? `<button class="tool" data-act="printsec" data-id="${t.id}" data-sec="${i + 1}" aria-label="Print this section">${I.print}<span>Print</span></button>` : ""}
    <button class="tool" data-act="reportsec" data-id="${t.id}" data-sec="${i + 1}" aria-label="Report a problem in this section">${I.flag}<span>Report</span></button>
    ${opts.ph ? `<a class="tool" href="${esc(opts.ph)}"${opts.hebrew ? ` data-phsec="${i + 1}"` : ""} target="_blank" rel="noopener">${I.ext}<span>ph.yhb.org.il</span></a>` : ""}
    ${opts.hebrew ? `<button class="tool" data-act="hebsec" data-id="${t.id}" data-sec="${i + 1}">${I.heb}<span>Hebrew</span></button>` : ""}
    ${ref ? `<a class="tool" href="${sefUrl(ref)}" target="_blank" rel="noopener">${I.ext}<span>Sefaria</span></a>` : ""}
    ${meldarUrl(ref) ? `<a class="tool" href="${meldarUrl(ref)}" target="_blank" rel="noopener">${I.ext}<span>Meldar</span></a>` : ""}
  </div>`;
}
/* ---------- Print for Shabbat (print.js lays out the pages; this gathers the text and asks what to print) ----------
   A section, a chapter, a book, a playlist or the Shabbat bundle, in any of print.js's layouts, as pages, a folded
   booklet, pocket cards or a tri-fold. The text is what the reader shows (respelled, Peninei Halakha's name, AI marked
   AI), without links or buttons. Every printout ends with the credit, the licence and a note that it holds words of Torah. */
const PRINT_LETTER = /-(US|CA|MX|PH|CL|CO|VE|CR|GT|PA|PR|SV|DO|NI|HN)$/i.test(navigator.language || "");
const printPrefs = () => Object.assign({ style: "classic", format: "pages", cover: "none", lang: null, paper: PRINT_LETTER ? "letter" : "a4", ink: "colour" }, state.prefs.print || {});
function comingShabbat(d = new Date()) { const x = new Date(d); x.setHours(12, 0, 0, 0); while (x.getDay() !== 6) x.setDate(x.getDate() + 1); return x; }
const gbDate = d => d.toLocaleDateString(uiLoc(), { day: "numeric", month: "long", year: "numeric" });
function printClean(html, opts = {}) {   // the reader's HTML, made for paper: no links, buttons, images or inline styles
  const d = inertDiv(html);
  d.querySelectorAll("script,style,iframe,form,img,svg,button,video,audio,noscript,.secfoot,.sectools,.epyt-video-wrapper,.epyt-facade,[hidden]").forEach(e => e.remove());
  d.querySelectorAll("a").forEach(a => a.replaceWith(...a.childNodes));
  d.querySelectorAll("[style],[id],[class]").forEach(e => { e.removeAttribute("style"); e.removeAttribute("id"); if (!e.matches("ol")) e.removeAttribute("class"); });
  d.querySelectorAll("ol.fn").forEach(o => o.className = "pp-fn");
  if (opts.en && !(opts.official && HB.asPublished)) { phNameTree(d); respellTree(d); }
  return d.innerHTML;
}
const noNum = s => String(s || "").replace(/^\s*\d+[.)]\s*/, "");
const PRINT_AI_NOTE = l => `AI translation from Rabbi Melamed's Hebrew${l ? ` into ${l}` : ""}. Not reviewed by Yeshivat Har Bracha or a rabbi: check the Hebrew before relying on it in practice.`;
async function printHebrew(t, d) {   // [{title, html}] by section, or null when it can't be had (offline, first time)
  if (d && d.sections && d.sections.some(s => s.body_he != null)) return d.sections.map(s => ({ title: printClean(s.title_he || ""), html: printClean((s.body_he || "") + notesHTML((s.notes_he || []).map(n => ({ n: n.n, he: n.he })))) }));
  try { const posts = await hebrewPosts(t); return posts.map(p => ({ title: printClean(p.title.rendered || ""), html: printClean(cleanHeb(p.content.rendered)) })); } catch { return null; }
}
async function printChapter(t, lang, wantHe, only) {
  const ch = { id: t.id, n: t.n, vol: { ...t.vol, short: R(t.vol.short), title: R(t.vol.title) }, eyebrow: `${R(t.vol.title)} · Chapter ${t.n}`,
    title: R(t.title), titleHe: t.titleHe || null, note: "", secs: [] }, credit = [];
  const keep = (s, i) => !only || only.includes(i + 1);
  const xl = lang !== "en" && lang !== "he" && lang !== "both" ? lang : null;
  let he = null, d = null;
  if (xl && XL.ch[t.id] && XL.ch[t.id][xl]) {
    const x = await loadXl(t, xl), L = XL.langs[xl] || { english: xl }, off = x.translator === "official";
    ch.title = (XL.ch[t.id][xl].t || "").replace(/<\/?i>/g, "") || ch.title;
    ch.secs = x.sections.map((s, i) => ({ n: i + 1, title: xlText(s.title), ai: !off, lang: xl, dir: "ltr",
      html: printClean((off ? cleanXlHTML(s.body) : s.body) + notesHTML((s.notes || []).map(n => ({ n: n.n, en: n.t })))) }));
    if (off) credit.push(`${esc(L.english)} translation by Yeshivat Har Bracha, as published on ph.yhb.org.il.`);
    else { ch.note = esc(PRINT_AI_NOTE(L.english)); credit.push(`Translated into ${esc(L.english)} by AI from the Hebrew. Sections marked AI.`); }
  } else {
    if (xl) ch.note = esc(`${(XL.langs[xl] || { english: xl }).english} isn't available for this chapter yet, so it prints in ${heVol(t) && !t.translated ? "Hebrew" : "English"}.`);
    d = await fetchSections(t);
    if (lang === "he" || (heVol(t) && !t.translated)) {
      he = await printHebrew(t, heVol(t) ? d : null);
      if (he) {
        ch.secs = he.map((h, i) => ({ n: i + 1, title: h.title, html: h.html, lang: "he", dir: "rtl" }));
        if (t.titleHe) { ch.title = t.titleHe; ch.titleHe = R(t.title); }
        if (heVol(t) && !t.translated && lang !== "he") ch.note = (ch.note ? ch.note + " " : "") + "This chapter isn't translated yet, so it prints in Hebrew.";
        ch.secs = ch.secs.filter(keep); return { ch, credit };
      }
      if (!heVol(t) || t.translated) ch.note = (ch.note ? ch.note + " " : "") + "The Hebrew needs a connection the first time, so this chapter prints in English.";
      else throw new Error("offline");
    }
    if (heVol(t)) {
      ch.secs = d.sections.map((s, i) => ({ n: i + 1, title: esc(R(s.title_en || "")), ai: true, lang: "en", dir: "ltr", html: printClean((s.body_en || "") + notesHTML(s.notes_en), { en: true }) }));
      ch.note = (ch.note ? ch.note + " " : "") + esc(PRINT_AI_NOTE());
      credit.push("Translated into English by AI from Rabbi Melamed's Hebrew. Sections marked AI.");
    } else {
      ch.secs = d.map((p, i) => ({ n: i + 1, title: printClean(noNum(p.title.rendered), { en: true, official: true }), lang: "en", dir: "ltr", html: printClean(p.content.rendered, { en: true, official: true }) }));
      credit.push("English translation by Yeshivat Har Bracha.");
    }
  }
  if (wantHe) {
    if (!he) he = await printHebrew(t, heVol(t) ? d || await fetchSections(t) : null);
    if (he) ch.secs.forEach((s, i) => { const hs = hebSecs(t, i + 1, xl || "en").map(k => he[k - 1]).filter(Boolean); if (hs.length) s.he = { title: hs[0].title, html: hs.map((h, k) => (k ? `<h4>${h.title}</h4>` : "") + h.html).join("") }; });
    else ch.note = (ch.note ? ch.note + " " : "") + "The Hebrew needs a connection the first time, so it isn't printed beside this chapter.";
  }
  ch.secs = ch.secs.filter(keep);
  return { ch, credit };
}
async function printGather(spec, o) {
  spec = printFits(spec);
  const lang = o.lang, wantHe = lang === "both" || o.style === "sbs";
  if (isXl(lang) || isXl(o.pair)) await xlIndex().catch(() => {});   // which chapters have that language (loads with it)
  const ts = spec.ids.map(id => BYID[id]).filter(Boolean), chapters = [], credits = new Set();
  for (const t of ts) {
    try { const L = lang === "both" ? pairLang() : lang, r = await printChapter(t, L, wantHe, spec.secs && spec.secs[t.id]);
      if (r.ch.secs.length) { chapters.push(r.ch); r.credit.forEach(c => credits.add(c));
        const pl = isXl(L) ? (XL.ch[t.id] && XL.ch[t.id][L] && XL.ch[t.id][L].o ? L : "he") : L === "he" || heVol(t) ? "he" : "en", secs = spec.secs && spec.secs[t.id];
        credits.add(`${esc(R(t.vol.title))} ${t.n}${secs && secs.length === 1 ? ":" + secs[0] : ""} on Peninei Halakha's website: ${esc(phPage(t, secs && secs.length === 1 ? secs[0] : null, pl).replace("https://", ""))}`); } }
    catch (e) { /* a chapter that can't be had offline is left out, and said so below */ chapters.push({ ...{ id: t.id, n: t.n, vol: t.vol, eyebrow: `${R(t.vol.title)} · Chapter ${t.n}`, title: R(t.title) }, secs: [{ n: 1, title: "", html: "<p>This chapter needs a connection the first time it is opened. Open it once online and print again.</p>" }] }); }
  }
  const v = (ts[0] || {}).vol || VOLS[0], sh = comingShabbat(), h = hebToday(sh);
  const doc = { title: spec.title, heTitle: spec.heTitle || null, sub: spec.sub || `For Shabbat · ${gbDate(sh)}`, lang: lang === "both" ? "both" : lang, flow: lang === "both" ? pairLang() : null,
    vol: { ...v, short: R(v.short), title: R(v.title) }, chapters, credits: [...credits],
    dateLine: `Shabbat · ${gbDate(sh)}${h ? ` · ${h.day} ${h.month} ${h.year}` : ""}`, extras: {} };
  const dp = DAILY && DAILY.forDate(sh);
  if (dp) doc.extras.daily = { ref: dpRef(dp.parts), items: dpItems(dp.parts).map(it => it.t ? dpHalakha(it.t, it.sec) : `Halakha ${it.sec}`) };
  const c = CAL[0]; if (c) doc.extras.cal = { name: R(c.name), he: c.he || "", when: calWhen(c) };
  return doc;
}
/* what can be printed from where: each entry point offers the scopes that make sense there */
const printOn = () => HB.print !== "off" && !!window.PEARLS_PRINT;
const printLimited = () => HB.print === "limited";
function printUsed() {   // sections printed in the last 7 days
  let log = []; try { log = JSON.parse(localStorage.getItem(PRINT_LOG) || "[]"); } catch {}
  const from = Date.now() - 7 * DAY; log = log.filter(x => x && x.at > from && x.n > 0);
  return { log, n: log.reduce((a, x) => a + x.n, 0) };
}
const printLeft = () => !printLimited() ? Infinity : Math.max(0, PRINT_WEEK - printUsed().n);
const printAllowed = () => Math.min(PRINT_MAX, printLeft());   // sections one printout may hold right now
function printCount(n) { const u = printUsed(); u.log.push({ at: Date.now(), n }); try { localStorage.setItem(PRINT_LOG, JSON.stringify(u.log)); } catch {} }
function printSpecSections(spec) { return spec.ids.reduce((a, id) => a + ((spec.secs && spec.secs[id]) || []).length, 0); }
function printWeekNote() { const u = printUsed(), left = PRINT_WEEK - u.n; return left > 0 ? `${left} of ${PRINT_WEEK} sections left to print this week.` : `This week's ${PRINT_WEEK} sections have been printed; printing opens again as they pass 7 days.`; }
/* Har Bracha's condition 3 (HB.print "limited"): at most PRINT_MAX sections in all, and never every section of a chapter */
function printFits(spec) {
  if (!printLimited()) return spec;
  const ids = [], secs = {}; let left = printAllowed();
  for (const id of spec.ids) {
    const t = BYID[id], all = t ? nSections(t) : 0, want = spec.secs && spec.secs[id];
    if (!t || !want || !want.length || left <= 0) continue;
    const take = want.slice(0, Math.min(left, all > 1 ? all - 1 : 1));
    if (!take.length) continue;
    ids.push(id); secs[id] = take; left -= take.length;
  }
  return { ...spec, ids, secs };
}
function printSpecs(kind, id, sec) {
  if (printLimited()) return printSpecsLimited(kind, id, sec);
  if (kind === "pl") { const pl = findPlaylist(id), ids = pl ? pl.tracks.filter(x => BYID[x]) : [];
    return [{ key: "pl", label: `This playlist · ${ids.length} chapter${ids.length === 1 ? "" : "s"}`, ids, title: pl ? R(pl.name) : "Playlist" }]; }
  if (kind === "vol") { const v = VOLS.find(x => x.book === id), ids = TRACKS.filter(t => t.vol === v).map(t => t.id);
    return [{ key: "vol", label: `The whole book · ${nCh(ids.length)}`, ids, title: R(v.title), heTitle: v.heb }]; }
  if (kind === "shabbat") return [shabbatSpec()];
  const t = BYID[id]; if (!t) return [];
  const out = [];
  if (sec) out.push({ key: "sec", label: `This section · ${sec}`, ids: [t.id], secs: { [t.id]: [+sec] }, title: secTitle(t, sec - 1) || R(t.title), heTitle: t.titleHe });
  out.push({ key: "ch", label: `This chapter · ${nSections(t)} sections`.replace(/ · $/, ""), ids: [t.id], title: R(t.title), heTitle: t.titleHe });
  const rest = TRACKS.filter(x => x.vol === t.vol && x.n >= t.n);
  if (rest.length > 1) out.push({ key: "next", label: `This and the next two chapters`, ids: rest.slice(0, 3).map(x => x.id), title: R(t.vol.title), heTitle: t.vol.heb });
  out.push({ key: "vol", label: `The whole book · ${TRACKS.filter(x => x.vol === t.vol).length} chapters`, ids: TRACKS.filter(x => x.vol === t.vol).map(x => x.id), title: R(t.vol.title), heTitle: t.vol.heb });
  return out;
}
function printSpecsLimited(kind, id, sec) {   // a section, or a few sections from it on, of one chapter; or the Daily Pearl's halakhot
  if (kind === "shabbat") { const sp = printFits(shabbatSpec()); return sp.ids.length ? [sp] : []; }
  const t = BYID[id]; if (kind !== "ch" || !t) return [];
  const all = nSections(t), from = Math.min(all, Math.max(1, +sec || whereSec(t) || 1)), out = [];
  for (let k = 1; k <= printAllowed() && from + k - 1 <= all && (k === 1 || k < all); k++) {
    const list = Array.from({ length: k }, (_, i) => from + i);
    out.push({ key: `s${k}`, label: k === 1 ? `This section · ${from}` : `Sections ${from}–${from + k - 1}`, ids: [t.id], secs: { [t.id]: list },
      title: k === 1 && secTitle(t, from - 1) || R(t.title), heTitle: t.titleHe });
  }
  return out;
}
function shabbatSpec() {   // the Friday bundle: what you're on, the Daily Pearl's halakhot for Shabbat, and what's due in Review
  const ids = [], secs = {}, sh = comingShabbat();
  const add = (id, s) => { if (!BYID[id]) return; if (!ids.includes(id)) ids.push(id); if (s) (secs[id] = secs[id] || []).push(s); else secs[id] = null; };
  const c = cur() || (state.where && BYID[state.where.id]);
  if (c && !printLimited()) add(c.id);   // a whole chapter: not when printing is limited (HB.print)
  const dp = DAILY && DAILY.forDate(sh);
  if (dp) for (const it of dpItems(dp.parts)) if (it.t && secs[it.t.id] !== null) add(it.t.id, it.sec);
  if (!printLimited()) state.lists.review.filter(r => BYID[r.id] && r.due <= sh.getTime() + DAY).slice(0, 2).forEach(r => add(r.id));
  for (const k in secs) if (secs[k] === null) delete secs[k];
  return { key: "shabbat", label: `For Shabbat · ${ids.length} chapter${ids.length === 1 ? "" : "s"}`, ids, secs, title: "For Shabbat", heTitle: "לשבת קודש", sub: gbDate(sh) };
}
function printLangs(spec) {   // English, Hebrew, both, and the other reading languages any chapter here has
  const out = [["en", "English"], ["he", "עברית"], ["both", pairLang() === "en" ? "Both" : `Hebrew + ${pairName(pairLang())}`]];
  for (const [l, x] of Object.entries(XL.langs)) if (spec.ids.some(id => XL.ch[id] && XL.ch[id][l])) out.push([l, x.name]);
  return out;
}
function printDialog(kind, id, sec, keepKey) {
  if (!printOn()) return toast("Printing isn't available in this version");
  if (printLimited() && !printLeft()) return toast(printWeekNote());
  if (!window.PH_XL && !printDialog.tried) { printDialog.tried = true; return xlIndex().catch(() => {}).then(() => printDialog(kind, id, sec, keepKey)); }   // which languages each chapter has
  const specs = printSpecs(kind, id, sec); if (!specs.length) return toast(printLimited() ? `Pearls prints up to ${PRINT_MAX} sections at a time, not whole chapters or books` : "Nothing to print");
  const P = PEARLS_PRINT, o = printPrefs();
  let spec = specs.find(s => s.key === keepKey) || specs[0];
  if (!o.lang) o.lang = isXl(langPref()) ? langPref() : langPref() === "he" ? "he" : "en";
  const chips = (name, list, cur, dis = () => false) => `<div class="chips pp-chips" data-k="${name}">${list.map(([v, l]) => `<button class="chip${v === cur ? " on" : ""}" data-v="${v}" aria-pressed="${v === cur}"${dis(v) ? " disabled" : ""}${/[֐-׿]/.test(l) ? ' lang="he"' : ""}>${esc(l)}</button>`).join("")}</div>`;
  const paint = s => {
    const st = P.STYLES.find(x => x.id === o.style) || P.STYLES[0];
    if (!st.formats.includes(o.format)) o.format = st.formats[0];
    const langs = printLangs(spec); if (!langs.some(([v]) => v === o.lang)) o.lang = "en";
    if (st.sbs && (o.lang === "he" || o.lang === "both")) o.lang = "en";
    const n = spec.ids.length;
    s.querySelector(".pp-dlg").innerHTML = `
      <div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start"><div><h3 style="margin:0">Print for Shabbat</h3><p class="note" style="margin:4px 0 0">${esc(spec.title)}</p></div><button class="iconbtn" data-x aria-label="Close">${I.x}</button></div>
      ${specs.length > 1 ? `<div class="pp-k">What</div>${chips("scope", specs.map(x => [x.key, x.label]), spec.key)}` : `<p class="note" style="margin:0">${esc(spec.label)}</p>`}
      ${printLimited() ? `<p class="note pp-limit" style="margin:0">Pearls prints up to ${printAllowed()} sections at a time and ${PRINT_WEEK} a week, at Yeshivat Har Bracha's request. ${esc(printWeekNote())} For whole chapters and books, <a href="${shopUrl()}" target="_blank" rel="noopener">buy the books from Har Bracha${hbNote("shop")}</a>.</p>` : ""}
      <div class="pp-k">Layout</div>
      <div class="pp-styles">${P.STYLES.map(x => `<button class="pp-style${x.id === o.style ? " on" : ""}" data-style="${x.id}" aria-pressed="${x.id === o.style}"><span class="pp-sw pp-sw-${x.id}" aria-hidden="true"><i></i><i></i><i></i></span><b>${esc(x.name)}</b></button>`).join("")}</div>
      <p class="note" style="margin:0">${esc(st.desc)}${o.style === "trifold" && n > 1 ? " Best for a short text: a longer one makes several leaflets." : ""}${o.style === "table" && n > 2 ? " Best for one or two chapters." : ""}</p>
      ${st.formats.length > 1 ? `<div class="pp-k">Format</div>${chips("format", [["pages", "Pages"], ["booklet", "Folded booklet"]], o.format)}` : ""}
      ${o.style !== "table" ? `<div class="pp-k">Cover</div>${chips("cover", [["none", "None"], ["simple", "Title page"], ["illus", "Illustrated"]], o.cover)}` : ""}
      <div class="pp-k">Language</div>${chips("lang", langs, o.lang, v => st.sbs && (v === "he" || v === "both"))}
      ${st.sbs ? `<p class="note" style="margin:0">Side by side puts the Hebrew beside the language you choose.</p>` : ""}
      <div class="pp-k">Paper and ink</div>${chips("paper", [["a4", "A4"], ["letter", "Letter"]], o.paper)}${chips("ink", [["colour", "Colour"], ["light", "Light colour"], ["black", "Black"]], o.ink)}
      <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:4px"><button class="btn line" data-x>Cancel</button><button class="btn gold" data-go-print${n ? "" : " disabled"}>Preview</button></div>`;
  };
  dialog(`<div class="pp-dlg"></div>`, (s, close) => {
    s.querySelector(".dialog").classList.add("pp-dialog");
    paint(s);
    s.querySelector(".pp-dlg").onclick = e => {
      if (e.target.closest("[data-x]")) return close();
      const sb = e.target.closest("[data-style]"); if (sb) { o.style = sb.dataset.style; return paint(s); }
      const c = e.target.closest(".pp-chips [data-v]");
      if (c && !c.disabled) { const k = c.parentNode.dataset.k; if (k === "scope") spec = specs.find(x => x.key === c.dataset.v); else o[k] = c.dataset.v; return paint(s); }
      if (e.target.closest("[data-go-print]")) {
        state.prefs.print = { ...o }; save.prefs(); close();
        toast(spec.ids.length > 3 ? `Gathering ${spec.ids.length} chapters…` : "Gathering the text…");
        printGather(spec, o).then(doc => {
          if (!doc.chapters.length) return toast("Nothing to print");
          P.open(doc, o, { onBack: () => printDialog(kind, id, sec, spec.key), beforePrint: () => { if (!printLimited()) return true; const k = printSpecSections(spec); if (k > printLeft()) { toast(printWeekNote()); return false; } printCount(k); return true; } });
        }).catch(() => toast("Couldn't gather the text. Try again online."));
      }
    };
  });
}
/* Thursday and Friday: a Home card offering the Shabbat printout */
function shabbatPrintCard() {
  const day = new Date().getDay(); if ((day !== 4 && day !== 5) || !printOn()) return "";
  const sp = printFits(shabbatSpec()); if (!sp.ids.length) return "";
  return `<section class="panel ppcard"><div class="eyebrow">Shabbat · ${esc(gbDate(comingShabbat()))}</div>
    <div class="ppcard-row"><span class="ppcard-ic" aria-hidden="true">${I.print}</span><div><b>Print for Shabbat</b><p class="note" style="margin:2px 0 0">${sp.ids.map(x => esc(R(BYID[x].title))).slice(0, 3).join(" · ")}${sp.ids.length > 3 ? " …" : ""}</p></div></div>
    <div class="row"><button class="btn gold" data-act="printshabbat">${I.print}Print</button>${guidesOn() && window.PEARLS_GUIDES ? `<a class="btn line" href="#guide-shabbat">Shabbat guide</a>` : ""}</div></section>`;
}
const hebCache = {};
/* the Hebrew behind a section on screen: one post, or its sections one after the other; null when there is none */
function hebBehind(t, sec, ed) {
  const ps = hebPosts[t.id] || [], got = hebSecs(t, sec, ed).map(k => ps[k - 1]).filter(Boolean);
  if (got.length < 2) return got[0] || null;
  return { ...got[0], content: { rendered: got.map((p, i) => (i ? `<h3>${p.title.rendered}</h3>` : "") + p.content.rendered).join("") } };
}
async function hebrewFor(t, sec, ed) {           // official English books: the Hebrew original from ph.yhb.org.il (CC BY 4.0)
  await hebrewPosts(t);                       // the whole chapter in one request, kept for offline
  const h = hebBehind(t, sec, ed); if (!h) throw new Error("not found");
  return h;
}
const heApart = t => edMap(t, edShown(t)) === 0;   // Har Bracha has rewritten the Hebrew since this translation
const HE_APART = "Har Bracha rewrote this chapter in Hebrew after this translation was made, so the two no longer match section by section. To read the new Hebrew, choose עברית as your language.";
/* Chapters Har Bracha has taken off its site (PH_TAKEN_DOWN in data.js) and rewritten in a newer book. Curió, 22 Dec 2026: readers
   can read both. The older version is what opens, in every language, with the new one highlighted on it; the new one links back;
   Home says so once (newVersionCard). The older Hebrew can no longer be read, so a Hebrew reader is only sent forward. */
const TAKEN = t => (window.PH_TAKEN_DOWN || {})[t.id];
const newerOf = t => (TAKEN(t) || []).map(id => BYID[id]).filter(Boolean);
const olderOf = t => langPref() === "he" ? [] : TRACKS.filter(o => (TAKEN(o) || []).includes(t.id) && offered(o));
const HE_TAKEN = "Har Bracha has taken the Hebrew of this chapter off its website, so it can't be shown here.";
const heWhy = t => TAKEN(t) ? HE_TAKEN : heApart(t) ? HE_APART : "";
const verLink = t => { const l = xlOf(t), x = l && XL.ch[t.id][l].t;
  return `<a class="nv-go" href="#ch-${t.id}"><span class="nv-b">${esc(R(t.vol.title))} · <span>${chNo(t, true)}</span></span><b${x ? ` lang="${l}"` : heVol(t) && !t.translated && !t._aiTitles ? ' lang="he" dir="rtl"' : ""}>${x ? xlText(x) : esc(R(t.title))}</b></a>`; };
function takenDown(t) {   // on the older version: what happened, and the new version
  if (!TAKEN(t)) return "";
  const n = newerOf(t);
  if (!n.length) return `<div class="aiflag" role="note"><span>Har Bracha has taken this chapter off its website. We haven't found a newer version of it there.</span></div>`;
  return `<section class="newver" role="note"><span class="nv-tag">New version</span>
    <p>${n.length > 1 ? "Har Bracha has rewritten this chapter as part of a newer book, in more than one chapter. You are reading the older version." : "Har Bracha has rewritten this chapter as part of a newer book. You are reading the older version."}${n.some(offered) ? "" : ` <span>The new version is only in Hebrew for now.</span>`}</p>
    ${n.map(verLink).join("")}</section>`;
}
function olderNote(t) {   // on the new version: the way back to the older one
  const o = olderOf(t); if (!o.length) return "";
  return `<section class="newver old" role="note"><p>${offered(t) ? "This is the new version. The older one is still here:" : "An older version of this subject is available in your language:"}</p>${o.map(verLink).join("")}</section>`;
}
const NEWVER_UNTIL = "2027-03-01";   // after that Home stops announcing it; the chapters keep their links
function newVersionCard() {
  if (store.get("newVerNo", false) || dayKey() > NEWVER_UNTIL || !VOLS.some(v => v.book === "22")) return "";
  const hebrewOnly = !TRACKS.some(t => t.vol.book === "22" && offered(t));
  return `<section class="panel newver home" aria-label="New version"><button class="nv-x" data-act="newverno" aria-label="Close">${I.x}</button><span class="nv-tag">New version</span>
    <b class="nv-h">Torah study and the land of Israel, rewritten</b>
    <p>${langPref() === "he" ? "Har Bracha has rewritten its chapters on these subjects in a new book." : "Har Bracha has rewritten its chapters on these subjects in a new book. The older chapters are still here, and each one links to its new version."}${hebrewOnly ? ` <span>The new book is only in Hebrew for now.</span>` : ""}</p>
    <a class="btn line" href="#vol-22">See the new book</a></section>`;
}
async function hebrewChapter(t) { await hebrewPosts(t); }   // all sections of a chapter in one request
/* Now Playing shows the text of the section playing, in the reading language: listening and reading on one screen */
async function fillNPText(t, part) {
  const box = $("#npText"); if (!box) return;
  const key = `${t.id}:${part}:${langPref()}`; box.dataset.k = key;
  const put = html => { if (box.dataset.k === key) { box.innerHTML = html; paintSpokenPara(audio.speaking ? box.dataset.p : null); } };
  try {
    if (part < 0) return put(`<p class="note">No text for this section.</p>`);
    const xl = xlOf(t);
    if (xl) {   // the other reading language: its text, while the audio stays English (or Hebrew)
      const s = (await loadXl(t, xl)).sections[part];
      if (s && s.body) { const box = inertDiv(s.body); linkCites(box, t);
        return put(`<div class="en-body" lang="${xl}"><h3>${esc(s.title)} ${xlOfficial(t) ? "" : `<span class="aitag sm" lang="en">AI</span>`}</h3>${box.innerHTML}</div>`); }
    }
    if (langPref() === "he" || kindOf(t) === "he") {
      const h = await hebrewFor(t, part + 1).catch(() => null);
      if (h) return put(`<div class="heb" lang="he" dir="rtl"><h3>${h.title.rendered}</h3>${cleanHeb(h.content.rendered)}</div>`);
      if (kindOf(t) === "he") return put(`<p class="note">The Hebrew text needs a connection the first time. <button class="linkbtn" data-act="readalong">Open the chapter</button></p>`);
    }
    const d = await fetchSections(t);
    const sec = Array.isArray(d) ? d[part] && { html: d[part].content.rendered, title: R(d[part].title.rendered) } : d.sections[part] && { html: d.sections[part].body_en, title: esc(R(d.sections[part].title_en || "")) };
    if (!sec || !sec.html) return put(`<p class="note">No text for this section.</p>`);
    put(`<div class="en-body"><h3 aria-level="2">${sec.title}</h3>${cleanHTML(sec.html, t)}</div>`);
  } catch { put(`<p class="note">Couldn't load the text. <button class="linkbtn" data-act="readalong">Open the chapter</button></p>`); }
}
/* One language for reading and listening, set from the chapter, the player or Settings */
/* A language's interface words and titles load the first time it is chosen (lazy.js); the switch waits for them, then
   happens at once. Returns a promise for callers that redraw after it. */
function setLang(v, pair) {   // pair: the language to put beside the Hebrew in Both and Side by side (optional)
  const L = window.PEARLS_LAZY, need = L ? L.forLang(v, pair || state.prefs.pair) : [];
  if (!need.length || L.ready(need)) { setLangNow(v, pair); return Promise.resolve(); }
  document.body.classList.add("langwait");
  return L.need(need).then(() => need.includes("xl") ? xlIndex() : null).then(() => setLangNow(v, pair),
    () => toast(online() ? "That language didn't load. Try again." : "You're offline. Choose the language again once you're back online."))
    .finally(() => document.body.classList.remove("langwait"));
}
function setLangNow(v, pair) {
  const m0 = location.hash.match(/^#ch-(\d\d-\d\d)$/), t0 = m0 && BYID[m0[1]], was = t0 && xlOf(t0), edWas = t0 && edShown(t0), prev = langPref(), prevXl = xlLang();
  if (v !== prev) state.prefs.booksKind = state.prefs.searchKind = "all";   // the kinds of chapter differ in each language, so an old filter would hide most of the new one
  state.prefs.read = v; state.prefs.readSet = true;
  if (pair) state.prefs.pair = pair;
  else if ((v === "both" || v === "side") && isXl(prev)) state.prefs.pair = prev;   // the Hebrew goes beside the language being read, not beside English
  save.prefs();
  /* the place on screen is taken before anything is redrawn: a new interface language redraws the whole page */
  const redraw = t0 && (v !== prev || xlLang() !== prevXl) && $("#reader") && (was || xlOf(t0) || xlLang() !== prevXl || isXl(v) !== isXl(prev) || (ED.map[t0.id] && edShown(t0) !== edWas));
  const at = t0 && $("#reader") && scrollY > 200 && [...document.querySelectorAll("#reader section[id^='sec-']")].find(x => x.getBoundingClientRect().bottom > 80);
  if (at) { const r = at.getBoundingClientRect(); pendingSec = { id: t0.id, sec: secMove(t0, +at.id.slice(4), edWas, edShown(t0)) || 1, frac: r.height > 0 ? Math.max(0, Math.min(1, (80 - r.top) / r.height)) : 0 }; }   // how far through
  const ui0 = uiWas; applyUiLang();
  if (uiWas === ui0) { if (redraw) vChapter(t0.id); else pendingSec = null; }   // the text itself changes language: redraw it where you were
  document.querySelectorAll('[data-act="setread"]').forEach(x => { const on = x.dataset.v === v; x.classList.toggle("on", on); x.setAttribute("aria-checked", on); });
  document.querySelectorAll("[data-pairrow]").forEach(x => { x.hidden = !isPaired(); });
  document.querySelectorAll('[data-act="setpair"]').forEach(x => { const on = x.dataset.v === pairLang(); x.classList.toggle("on", on); x.setAttribute("aria-checked", on); });
  document.querySelectorAll("[data-pairset]").forEach(x => { x.hidden = !isPaired(); x.querySelectorAll("[data-pair]").forEach(c => c.classList.toggle("on", c.dataset.pair === pairLang())); });
  const m = location.hash.match(/^#ch-(\d\d-\d\d)/), rt = m && BYID[m[1]], r = $("#reader");
  if (r && rt) applyReadLang(rt, r);
  document.querySelectorAll(".langpill").forEach(x => { const m = !!x.closest(".mini"), b = x.querySelector("b"); if (b) b.textContent = m ? langShort() : langPillName();
    x.setAttribute("aria-label", m ? `${langShort()}: language ${langPillName()}. Change` : `Language: ${langPillName()}. Change`); });
  document.querySelectorAll(".langfab b, .langtop b").forEach(x => { x.textContent = langShort(); });
  document.querySelectorAll("[data-langnote]").forEach(n => { const x = BYID[n.dataset.langnote]; if (x) n.innerHTML = audioNote(x); });
  document.querySelectorAll('[data-act="playch"] .plang').forEach(pl => { const x = BYID[pl.parentNode.dataset.id]; if (x) pl.textContent = ` · ${listenName(x)}`; });
  const t = cur();
  if (t && !audio.paused && mustAsk(t)) load(true);   // it plays in a language just left, and nothing can read the new one yet: load() stops and says so
  else if (t && (listenLang(t) !== P.lang || (P.lang === "tts" && audio.src !== srcFor(t, P.part, "tts"))) && (online() || listenLang(t) === "tts")) { if (audio.speaking && listenLang(t) === "tts") keepPlace(); load(!audio.paused); }
  renderMini(); syncNP(true);
}
function audioNote(t) {   // under the language control: what you'll hear
  if (!playable(t)) return "No recording of this chapter yet.";
  const l = listenLang(t), en = langPref() !== "he";
  const LN = { pt: "Portuguese", es: "Spanish", fr: "French" }, xl = xlWant(t);
  if (xl && xlListen(t)) return `The AI voice on your ${DEVICE} reads the ${LN[xl]} (voice: ${esc(xlName(xlChoice(xl)))}). <button class="linkbtn" data-act="voice">Change voice</button>${hasEn(t) ? ` <button class="linkbtn" data-act="listenen" data-id="${t.id}">Play the English recording instead</button>` : ""}`;
  if (xl && !listenEn(xl)) return `The AI voice can read this chapter in ${LN[xl]} once a ${LN[xl]} voice is on this ${DEVICE}. <button class="linkbtn" data-act="listenxl" data-id="${t.id}">Get a ${LN[xl]} voice</button>`;
  if (xl) return `${l === "en" ? "You'll hear Har Bracha's English recording." : l === "tts" ? `The AI voice on your ${DEVICE} reads the English.` : "You'll hear the Hebrew recording."} <button class="linkbtn" data-act="listenxl" data-id="${t.id}">Listen in ${LN[xl]}</button>`;
  if (l === "en") return `You'll hear Har Bracha's English recording.`;
  if (l === "tts") return `There's no English recording of this chapter, so the <b>AI voice</b> on your ${DEVICE} reads the English (voice: ${esc(currentVoiceLabel())}). <button class="linkbtn" data-act="voice">Change voice</button>`;
  return en ? `You'll hear the Hebrew recording; this chapter has no English to read aloud.` : `You'll hear the Hebrew recording.`;
}
// before the Natural model is on the device, its card names the other languages' voices that come with it
const natXl = () => { if (naturalHas()) return "";
  const ls = Object.keys(XL.langs || {}).filter(l => xlKokoro(l).length).map(l => `${XL.langs[l].name} (${xlKokoro(l).map(v => KOKORO_XL[v].name).join(", ")})`);
  return ls.length ? ` It also has voices for ${ls.length > 1 ? ls.slice(0, -1).join(", ") + " and " + ls[ls.length - 1] : ls[0]}.` : ""; };
function voiceField(inDialog) {
  if (!canSpeak() && !AV.on() && !VX()) return `<div class="field"><label>AI voice</label><span class="note">This ${DEVICE} has no speech engine, so chapters without an English recording play in Hebrew.</span></div>`;
  const on = state.prefs.aiVoice !== false;
  const toggle = `<div class="field">${inDialog ? "" : `<label>AI voice</label>`}
    <button class="opt" data-aivoice aria-pressed="${on}"><span style="flex:1"><b>Read the English aloud where there's no recording</b><br><span class="note">An AI voice reads the translation, section by section. Labelled "AI voice".</span></span><span class="switch ${on ? "on" : ""}" aria-hidden="true"></span></button></div>`;
  const list = `<div class="field" data-enginefield ${on ? "" : "hidden"}>${inDialog ? "" : `<label>Which voice</label>`}<div data-engines="${inDialog ? "dialog" : ""}">${engineList(inDialog)}</div></div>`;
  return `<div data-voicefield>${inDialog ? list + toggle : toggle + list}</div>`;   // in the dialog the voices come first
}
function mb(n) { return n >= 1e9 ? (n / 1e9).toFixed(1) + " GB" : Math.round(n / 1e6) + " MB"; }
let VSTAT = null;
const DLP = {};   // "natural", "p:<piper voice>" or "k:<kokoro voice>" -> {loaded, total} while downloading
let RMASK = "";   // the item whose Remove was tapped once: its row asks to confirm (no browser dialog)
/* Remove in two taps: "Remove" then "Confirm · frees N MB" (or Cancel) */
/* speakers that share one Piper download (Benjamin, and the old Emily, Charlotte, Lucy and Oliver): removing one removes them all, so
   the confirm names the others; without that they seemed to vanish from the list for no reason */
const rmAlso = id => id.startsWith("p:") && id.includes("#") ? piperSiblings(id.slice(2)).filter(w => w !== id.slice(2) && (!PIPER_VOICES[w].old || piperHas(w))).map(w => PIPER_VOICES[w].name) : [];
const rmCtl = (id, attr, value, frees, label) => RMASK === id
  ? `<span class="rmask"><button class="btn line" ${attr}="${value}" aria-label="Confirm removing ${esc(label)}">Confirm · frees ${frees}</button> <button class="linkbtn" data-rmcancel>Cancel</button>${rmAlso(id).length ? `<span class="note rmalso">One download holds ${esc(label)}, ${esc(rmAlso(id).join(", "))}: all of them go.</span>` : ""}</span>`
  : `<button class="linkbtn" data-rmask="${id}" aria-label="Remove ${esc(label)}">Remove</button>`;
const triBtn = (k, label) => `<button class="iconbtn" data-ktry="${k}" aria-label="Hear ${esc(label)}">${I.play}</button>`;
let XLWAIT = "";   // the Natural voice whose model is downloading first: its row shows the model's progress
const dlOf = id => DLP[id] ? id : XLWAIT && id === "k:" + XLWAIT && DLP.natural ? "natural" : "";
const dlNote = id0 => { const id = dlOf(id0); return id ? `<span class="note">Downloading… ${mb(DLP[id].loaded)}${DLP[id].total ? ` of ${mb(DLP[id].total)}` : ""}</span>` : ""; };
/* a speaker or voice row: chosen with a tick when it is on this device, otherwise its size and a Download button */
const recBadge = () => `<span class="recbadge">Recommended for your ${DEVICE}</span>`;
function voiceRow({ id, attr, name, note, on, have, size, extraRemove, tryKey, rec }) {   // size: what it takes, and frees when removed; rec: the one for this device
  const badge = rec ? " " + recBadge() : "";
  if (!have) return `<div class="voicerow"><span class="opt pick" style="cursor:default"><span style="flex:1"><b>${esc(name)}</b> <span class="note">${esc(note)}</span>${badge}</span></span>${
    dlOf(id) ? dlNote(id) : `<button class="btn line" ${attr}dl="${id.slice(2)}">Download · ${size}</button>`}</div>`;
  return `<div class="voicerow"><button class="opt pick ${on ? "on" : ""}" ${attr}="${id.slice(2)}"><span style="flex:1"><b>${esc(name)}</b> <span class="note">${esc(note)}</span>${badge}</span>${on ? `<span class="tick" aria-label="chosen">✓</span>` : ""}</button>${triBtn(tryKey, name)}${
    extraRemove ? rmCtl(id, attr + "rm", id.slice(2), size, name) : ""}</div>`;
}
function kokoroRow(k, n) {
  const [name, note] = n.split(" · "), extra = !KOKORO_CORE.includes(k);
  return voiceRow({ id: "k:" + k, attr: "data-kvoice", name, note, on: kokoroChoice() === k, have: kokoroHas(k), size: "0.5 MB", extraRemove: extra, tryKey: k });
}
function piperRow(v) {
  const x = PIPER_VOICES[v];
  return voiceRow({ id: "p:" + v, attr: "data-pvoice", name: x.name, note: x.note, on: piperHas(v) && piperChoice() === v, have: piperHas(v), size: `${x.mb} MB`, extraRemove: true, tryKey: "piper:" + v });
}
/* the other languages' voices: in Listening → Voice, and also right under the language on the Language tab, where a
   reader who picks it looks for them (Curió, 16 Dec 2026: "too complicated" to find them only under Voice) */
const xlOffered = l => !!VX() && !!(XL.langs && XL.langs[l]) && xlVoices(l).length > 0;
/* the voice to recommend in another language on this device: a man's Natural voice where voiceAdvice() says Natural keeps
   up (French has none), else the first Light one (Curió, 21 Dec 2026; a suggested voice is always a man's). xlNatRow: that Natural voice offered with its model in one download,
   where the model isn't on the device yet. */
const xlRec = l => voiceAdvice().rec === "natural" && xlKokoro(l).find(v => v[1] === "m") || xlVoices(l)[0];
const xlNatRow = l => voiceRow({ id: "k:" + xlRec(l), attr: "data-xlv", name: KOKORO_XL[xlRec(l)].name, note: "Natural (Kokoro)", have: false, size: `${naturalMb()} MB`, rec: true });
const xlPiperRows = l => xlVoices(l).map(v => { const x = PIPER_VOICES[v]; return voiceRow({ id: "p:" + v, attr: "data-xlv", name: x.name, note: x.note, on: xlChoice(l) === v, have: piperHas(v), size: `${x.mb} MB`, extraRemove: true, tryKey: l + ":" + v, rec: xlRec(l) === v }); }).join("");
const xlKokoroRows = l => xlKokoro(l).map(v => voiceRow({ id: "k:" + v, attr: "data-xlv", name: KOKORO_XL[v].name, note: "Natural (Kokoro)", on: xlChoice(l) === v, have: kokoroHas(v), size: "0.5 MB", extraRemove: true, tryKey: l + ":" + v, rec: xlRec(l) === v })).join("");
/* 0.5 MB alone would mislead: Natural voices only work with the big model (Curió, 21 Dec 2026) */
const natShared = () => `<p class="note">Natural voices share one large model (about ${naturalMb()} MB), already on this ${DEVICE}. Each voice adds about 0.5 MB.</p>`;
/* the recommended voice's kind comes first, under a line that says why it suits this device */
const xlRows = l => {
  const nat = !!KOKORO_XL[xlRec(l)], more = xlKokoro(l).filter(v => v !== xlRec(l)).map(v => KOKORO_XL[v].name).join(", ");
  const k = naturalHas() ? xlKokoroRows(l) : nat ? xlNatRow(l) : "";
  const how = naturalHas() || !more ? "" : `<span class="note" lang="${l}">${XL_NATURAL[l](more, naturalMb())}</span>`;
  /* the voices first, the explanations after them (Curió, 22 Dec 2026: "i have to scroll too much here") */
  return (nat ? k + xlPiperRows(l) : xlPiperRows(l) + k) + how + (naturalHas() ? natShared() : "")
    + (xlChoice(l) === xlRec(l) ? "" : `<p class="note xlwhy">${esc(nat ? voiceAdvice().why : `${xlName(xlRec(l))} is a light voice: it reads without long pauses on this ${DEVICE}.`)}</p>`);
};
/* the language this reader listens in, when it isn't English: Settings and the Voice dialog then list only its voices */
const xlReader = () => { const l = langPref(); return XL_VOICE_LANGS.includes(l) && xlOffered(l) && !listenEn(l) ? l : ""; };
/* the same sentence in the language it is about, for the welcome screen and the Language tab, naming Settings' tabs as they show in that language */
const XL_NATURAL = {
  es: (n, mb) => `Las voces naturales (${n}) necesitan un modelo grande, de unos ${mb} MB, que se descarga una sola vez. Descárgalo en Ajustes → Audio → Qué voz; después, cada voz añade unos 0,5 MB.`,
  pt: (n, mb) => `As vozes naturais (${n}) precisam de um modelo grande, de cerca de ${mb} MB, baixado uma só vez. Baixe-o em Ajustes → Áudio → Qual voz; depois, cada voz acrescenta cerca de 0,5 MB.`,
  fr: (n, mb) => `${n.includes(",") ? `Les voix naturelles (${n}) ont` : `La voix naturelle (${n}) a`} besoin d’un grand modèle, d’environ ${mb} Mo, à télécharger une seule fois. Téléchargez-le dans Réglages → Écoute → Quelle voix ; ensuite, chaque voix ajoute environ 0,5 Mo.`,
};
const XL_LISTEN = {
  pt: ["Ouvir em português", "Baixe uma voz de IA. Ela lê em voz alta os capítulos em português."],
  es: ["Escuchar en español", "Descarga una voz de IA. Lee en voz alta los capítulos en español."],
  fr: ["Écouter en français", "Téléchargez une voix IA. Elle lit à voix haute les chapitres en français."],
};
const xlLangBody = () => { const l = langPref(); return xlOffered(l) ? `<label lang="${l}">${XL_LISTEN[l][0]}</label><span class="note" lang="${l}">${XL_LISTEN[l][1]}</span>${xlRows(l)}` : ""; };
function engineList(inDialog) {
  const V = VX(), e = engineChoice(), st = VSTAT || {};
  const has = engineHas;
  const dl = (id, size) => {
    if (DLP[id]) return `<div class="note dlvoice">Downloading… ${mb(DLP[id].loaded)}${DLP[id].total ? ` of ${mb(DLP[id].total)}` : ""}</div>`;
    return has(id) ? "" : `<div class="dlvoice"><button class="btn gold" data-vdl="${id}">Download (${size})</button> <span class="note">Until it's downloaded, your ${DEVICE}'s voice reads.</span></div>`;
  };
  /* what is taking room, after the voices: removing is housekeeping, not choosing */
  const storage = () => {
    let out = "";
    if (V && has("natural")) {
      const bytes = NK.on() ? NK.bytes : st.bytes;
      out += `<div class="dlvoice"><span class="note">The Natural model takes ${bytes ? mb(bytes) : `about ${naturalMb()} MB`}.</span>${NE.kind === "natural" && /Core ML/.test(NE.how) ? ` <span class="note">(Core ML)</span>` : ""} ${rmCtl("natural", "data-vrm", "natural", bytes ? mb(bytes) : `about ${naturalMb()} MB`, ENGINE_NAME.natural || "natural")}</div>`;
      if (!NK.on() && localStorage.getItem(KGPU_KEY)) out += `<div class="dlvoice"><span class="note">Moved off the graphics chip because it froze this ${DEVICE}.</span> <button class="linkbtn" data-kgpu>Use the graphics chip again</button></div>`;
    }
    if (V && Q8HAVE && !NK.on()) out += `<div class="dlvoice"><span class="note">An old voice file takes ${KOKORO_Q8_MB} MB and is no longer used.</span> <button class="linkbtn" data-q8rm>Remove it</button></div>`;
    return out ? `<div class="vstore">${out}</div>` : "";
  };
  const wifi = () => { if (!(V && !DESKTOP && (NATIVE || PHONEISH))) return ""; const wo = V.wifiOnly(); return `<button class="opt" data-vwifi aria-pressed="${wo}"><span style="flex:1"><b>Download voices on Wi-Fi only</b></span><span class="switch ${wo ? "on" : ""}" aria-hidden="true"></span></button>`; };
  const xr = xlReader();
  if (xr) return xlRows(xr) + storage() + wifi();
  /* an engine's voices show when it is chosen, and also whenever something of it is on this device, so a voice can
     always be removed (or chosen) without first switching engines */
  const row = (id, title, text, extra, shown) => `<div class="voicerow"><button class="opt ${e === id ? "on" : ""}" data-engine="${id}"><span class="radio ${e === id ? "on" : ""}"></span><span style="flex:1"><b>${title}</b>${V && voiceAdvice().rec === id ? " " + recBadge() : ""}<br><span class="note">${text}</span></span></button></div>${(e === id || shown) && extra ? `<div class="enginesub">${extra}</div>` : ""}`;
  /* the other languages' voices sit under their own engine, as the English ones do (Curió, 17 Dec 2026: Natural and
     Light were mixed in one list per language); the Voice dialog leaves them to Settings */
  const XL_WHY = { pt: "It says the guttural ḥ the Brazilian way, like rr.", es: "It says the guttural ḥ like the Spanish j.", fr: "It says the guttural ḥ like the French r." };
  const xlLight = () => inDialog ? "" : XL_VOICE_LANGS.filter(xlOffered).map(l => `<div class="note sublabel">${XL_VOICE_NAME[l]}</div><span class="note">For chapters you read in ${XL.langs[l].name}. ${XL_WHY[l]}</span>${xlPiperRows(l)}`).join("");
  const xlNat = () => inDialog ? "" : XL_VOICE_LANGS.filter(l => XL.langs && XL.langs[l] && xlKokoro(l).length).map(l => `<div class="note sublabel">${XL_VOICE_NAME[l]}</div><span class="note">For chapters you read in ${XL.langs[l].name}.</span>${xlKokoroRows(l)}`).join("");
  let out = "", about = [];
  if (V) {
    const rtf = rtfs(), slow = voiceAdvice().rec !== "natural" && !NK.on();
    out += row("natural", "Natural (Kokoro)", "Sounds the most like a person.",
      dl("natural", `about ${naturalMb()} MB`) + (has("natural") ? `<div class="spkgrid">${Object.entries(KOKORO_VOICES).map(([k, n]) => kokoroRow(k, n)).join("")}</div>${xlNat()}` : ""), has("natural"));
    out += row("piper", "Light (Piper)", "Lighter, and keeps up on any device.",
      `${piperListed().map(piperRow).join("")}${piperListed().some(piperHas) ? "" : `<span class="note">Until a voice is downloaded, your ${DEVICE}'s voice reads.</span>`}${xlLight()}`, piperListed().some(piperHas));
    if (rtf.natural && rtf.natural < 1) about.push(`Natural is too slow on this ${DEVICE} to read without pauses.`);
    else if (slow) about.push(`On this ${DEVICE}, Natural will pause between sentences. Light is the better choice here.`);
    about.push(`Natural says the Hebrew guttural ḥ; Light doesn't. Natural voices share one large model; after it, each voice adds about 0.5 MB.`, ...(natXl() ? [natXl().trim()] : []), `Voices run on this ${DEVICE}, so nothing is sent anywhere.`);
  }
  if (canSpeak() || AV.on()) out += row("device", `This ${DEVICE}'s voice`, "Nothing to download.",
    `<div class="voicelist" data-voices>${voiceList()}</div>${AV.on() ? "" : `<span class="note">More voices: on iPhone and iPad, Settings → Accessibility → Spoken Content → Voices → English (the "Enhanced" and "Premium" ones sound best). On a Mac, System Settings → Accessibility → Spoken Content. On Android, the Text-to-speech settings. On Windows, Settings → Time &amp; language → Speech → Manage voices.</span>`}`);
  return out + storage() + about.map(x => `<p class="note vabout">${x}</p>`).join("") + wifi();
}
function refreshEngines() { document.querySelectorAll("[data-henote]").forEach(n => { n.hidden = langPref() !== "he"; }); document.querySelectorAll("[data-voicewrap]").forEach(n => { n.hidden = langPref() === "he"; }); document.querySelectorAll("[data-engines]").forEach(n => { n.innerHTML = engineList(n.dataset.engines === "dialog"); }); document.querySelectorAll("[data-xllang]").forEach(n => { n.innerHTML = xlLangBody(); n.hidden = !xlOffered(langPref()); }); document.querySelectorAll("[data-xlask]").forEach(n => { const l = n.dataset.xlask; n.innerHTML = xlRows(l); const go = $("[data-go]", n.closest(".dialog")); if (go) go.hidden = !xlChoice(l); }); document.querySelectorAll("[data-qvoice]").forEach(n => { n.innerHTML = quickVoiceBody(); }); document.querySelectorAll("[data-vswitch]").forEach(n => keepFocusIn(n, () => { n.innerHTML = voiceSwitchBody(); })); document.querySelectorAll("[data-onbvoice]").forEach(n => { if (!n.dataset.done) n.innerHTML = onbVoiceHTML(); }); if (typeof renderMini === "function" && typeof cur === "function" && cur()) renderMini(); document.querySelectorAll("[data-langnote]").forEach(n => { const x = BYID[n.dataset.langnote]; if (x) n.innerHTML = audioNote(x); }); }
function voiceStatus() { const V = VX(); if (V) V.status().then(x => { VSTAT = x; refreshEngines(); }).catch(() => {}); if (V) kokoroFiles(); checkVoices().then(refreshEngines); }
/* a new voice takes over where the old one was, not at the start of the section: starting over sounded like the
   reading looping, and it happened by itself when the app's voices arrived after the device voice had begun */
function keepPlace() {   // call before the AI voice's src changes; it puts the new reading where the old one was
  const at = audio.currentTime || 0, pl = audio.neural ? Neural.place : null;
  if (at <= 1 && !(pl && (pl.p || pl.k))) return;
  audio.addEventListener("loadedmetadata", function keep() {
    audio.removeEventListener("loadedmetadata", keep);
    if (pl && audio.neural) Neural.place = pl; else if (at < (audio.duration || 0) - 1) audio.currentTime = at;
  });
}
function reloadVoice() {
  if (!(audio.speaking && cur())) return;
  keepPlace(); load(!audio.paused);
}
function setEngine(id) { state.prefs.voiceEngine = id; neuralFailed = false; save.prefs(); refreshEngines(); setLang(langPref()); reloadVoice(); }
async function downloadVoice(id) {
  const V = VX(); if (!V || DLP[id]) return;
  const size = id === "natural" ? naturalMb() : V.sizeMb(id, "eng"), ok = V.mayDownload(size);
  if (!ok.ok) { toast(ok.why.replace(/ in Aa → Voice downloads/, " below")); return; }
  if (ok.ask && !confirm(uiT(`${ok.why} Download it now?`))) return;
  const files = new Map(); DLP[id] = { loaded: 0, total: size * 1e6 }; refreshEngines();
  try {
    await NE.download(id, { onBytes: m => { files.set(m.url, m.loaded); let n = 0; for (const x of files.values()) n += x; DLP[id] = { loaded: n, total: size * 1e6 }; refreshEngines(); } });
    VSTAT = await V.status().catch(() => VSTAT); await kokoroFiles();
    if (NK.on()) await NK.status().catch(() => {});
    if (!NE.kind) await NE.load(id).catch(() => {});   // nothing is loaded: have it ready, and Settings can say where it runs
    delete DLP[id]; keepStorage(true); toast(`${ENGINE_NAME[id]} is on this ${DEVICE}`);
    if (engineChoice() === id) { neuralFailed = false; setLang(langPref()); reloadVoice(); }
  } catch (err) { delete DLP[id]; VSTAT = await V.status().catch(() => VSTAT); toast(`The ${ENGINE_NAME[id]} voice didn't start: ${err.message}`); }
  refreshEngines();
}
/* Downloads never go through NE, the engine that reads: it closes its worker to load another voice (a sample's ▶,
   Listen, a second download), and a download running in that worker stopped for good, with no error, at "0 MB of 63 MB"
   (22 Dec 2026). A Light voice is only files, so they are fetched straight into the voice store; a file two downloads
   both need (the runtime) is fetched once. The Natural model gets an engine of its own, closed when it is done. */
const GETTING = new Map();   // address → the fetch in progress, and who is watching it
NE.fetchPiper = async (v, onBytes) => {
  const [store, f] = await voiceFilesModule();
  for (const url of [...f.PIPER_RUNTIME, ...f.piperVoice(v).slice(0, 2)]) {
    let g = GETTING.get(url);
    if (!g) {
      const on = new Set();
      g = { on, done: (async () => { if (!(await store.has(url))) await store.save(url, m => on.forEach(fn => fn(m))); })().finally(() => GETTING.delete(url)) };
      GETTING.set(url, g);
    }
    g.on.add(onBytes);
    await g.done;
  }
};
NE.download = async (k, o) => { const own = makeNE(); try { await own.load(k, { ...o, net: true }); } finally { own.stop(); } };
/* one Piper voice, or one more Kokoro speaker: downloaded only when asked for, then chosen */
const piperSiblings = v => Object.keys(PIPER_VOICES).filter(w => w.split("#")[0] === v.split("#")[0]);
function pickXlVoice(v) { state.prefs.xlVoice = { ...(state.prefs.xlVoice || {}), [xlLangOf(v)]: v }; setListenEn(xlLangOf(v), false); refreshEngines(); setLang(langPref()); reloadVoice(); }
async function downloadOne(kind, v) {
  const V = VX(), id = kind + ":" + v; if (!V || DLP[id]) return;
  if (KOKORO_XL[v] && !naturalHas()) {   // a Natural voice of another language, offered with its model: the model first
    if (DLP.natural) return;
    XLWAIT = v; await downloadVoice("natural"); XLWAIT = "";
    if (!naturalHas()) { refreshEngines(); return; }
  }
  const size = kind === "p" ? PIPER_VOICES[v].mb : 0.5, ok = V.mayDownload(size);
  if (!ok.ok) { toast(ok.why.replace(/ in Aa → Voice downloads/, " below")); return; }
  if (ok.ask && !confirm(uiT(`${ok.why} Download it now?`))) return;
  const files = new Map(); DLP[id] = { loaded: 0, total: size * 1e6 }; refreshEngines();
  const name = kind === "p" ? PIPER_VOICES[v].name : kName(v);
  try {
    if (kind === "p") await NE.fetchPiper(v, m => { files.set(m.url, m.loaded); let n = 0; for (const x of files.values()) n += x; DLP[id] = { loaded: n, total: size * 1e6 }; refreshEngines(); });
    else if (NK.on()) await NK.voice(v, V.wifiOnly());
    else { const [store, f] = await voiceFilesModule(); await store.save(f.kokoroVoice(v), m => { DLP[id] = { loaded: m.loaded, total: m.total || size * 1e6 }; refreshEngines(); }); }
    VHAVE.set(id, true); delete DLP[id];
    if (kind === "p") for (const w of piperSiblings(v)) VHAVE.set("p:" + w, true);   // one model, several speakers: all of them are here now
    if (kind === "p" && PIPER_VOICES[v].xl) state.prefs.xlVoice = { ...(state.prefs.xlVoice || {}), [PIPER_VOICES[v].xl]: v };   // reads its own language only: the English voice stays
    else if (kind === "p") { state.prefs.piperVoice = v; if (engineChoice() !== "piper") state.prefs.voiceEngine = "piper"; }
    else if (KOKORO_XL[v]) state.prefs.xlVoice = { ...(state.prefs.xlVoice || {}), [KOKORO_XL[v].xl]: v };   // reads its own language only
    else state.prefs.kokoroVoice = v;
    if (xlLangOf(v)) setListenEn(xlLangOf(v), false);
    keepStorage(true); save.prefs(); neuralFailed = false; toast(`${name} is on this ${DEVICE}`); setLang(langPref()); reloadVoice();
  } catch (err) { delete DLP[id]; toast(`${name} didn't download: ${err.message}`); }
  refreshEngines();
}
async function removeOne(kind, v) {
  const id = kind + ":" + v, name = kind === "p" ? PIPER_VOICES[v].name : kName(v);
  try {
    if (kind === "p") { if (NE.kind === "piper" && NE.voice === v) NE.stop(); const [store, f] = await voiceFilesModule(); for (const u of f.piperVoice(v).slice(0, 2)) await store.remove(u); VSTAT = await VX().status().catch(() => VSTAT); }
    else if (NK.on()) await NK.voiceRemove(v);
    else { const [store, f] = await voiceFilesModule(); await store.remove(f.kokoroVoice(v)); }
  } catch (e) { toast(`Couldn't remove ${name}: ${e.message}`); return; }
  VHAVE.set(id, false); if (kind === "p") for (const w of piperSiblings(v)) VHAVE.set("p:" + w, false);   // their shared model is gone too
  toast(`${name} removed from this ${DEVICE}`); setLang(langPref()); reloadVoice(); refreshEngines();
}
/* Listen on a chapter read in Português, Español or Français before one of its voices is on this device: offer the
   voice, or English. Never English unasked. play: what to do once the reader has chosen. */
function askXlVoice(t, play) {
  const l = xlWant(t); if (!l) return play && play();
  dialog(`<h3 lang="${l}">${XL_LISTEN[l][0]}</h3><p class="note" lang="${l}">${XL_LISTEN[l][1]}</p><div data-xlask="${l}">${xlRows(l)}</div>
    <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap"><button class="btn line" data-en>${hasEn(t) ? "Play the English recording" : "Play in English (AI voice)"}</button><button class="btn gold" data-go ${xlChoice(l) ? "" : "hidden"}>${I.play}Listen</button></div>`, (s, close) => {
    wireXlLang($("[data-xlask]", s));
    const done = () => { close(); refreshListen(); if (play) play(); };
    $("[data-en]", s).onclick = () => { unlockSpeech(); setListenEn(l, true); done(); };
    $("[data-go]", s).onclick = () => { unlockSpeech(); setListenEn(l, false); done(); };
  });
}
/* no Hebrew recording, or the AI voice is off: English only if the reader says so */
function askEnglish(t, play) {
  const l = wantsEnFirst(t); if (!l) return play && play();
  const he = l === "he", gap = !he && !xlOf(t);   // gap: not translated into the reader's language, so no voice could read it there
  dialog(`<h3>Listen in English?</h3><p class="note">${gap ? `<span>This chapter hasn't been translated into ${esc(LANG_OF(l))} yet.</span>` : he ? "Har Bracha has no Hebrew recording of this chapter." : `The AI voice is off, so this chapter can't be read aloud in ${esc(XL.langs[l].english)}.`} <span>${hasEn(t) ? "There is an English recording." : "An AI voice can read the English."}</span></p>
    <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap"><button class="btn line" data-x>Not now</button>${he || gap ? "" : `<button class="btn line" data-on>Turn on the AI voice</button>`}<button class="btn gold" data-en>${I.play}Listen in English</button></div>`, (s, close) => {
    const done = () => { close(); refreshListen(); if (play) play(); };
    $("[data-x]", s).onclick = close;
    if (!he && !gap) $("[data-on]", s).onclick = () => { unlockSpeech(); state.prefs.aiVoice = true; save.prefs(); done(); };
    $("[data-en]", s).onclick = () => { unlockSpeech(); if (gap) enOk.add(t.id); else setListenEn(l, true); done(); };
  });
}
/* no English recording, and no voice to read it: the Hebrew only if the reader says so */
function askHebrew(t, play) {
  if (!wantsHeFirst(t)) return play && play();
  if (!offered(t)) {   // nothing to read aloud in the reader's language yet
    dialog(`<h3>Listen in Hebrew?</h3><p class="note"><span>This chapter hasn't been translated into ${esc(LANG_OF(askLang(t)))} yet.</span> <span>Har Bracha has a Hebrew recording of it.</span></p>
    <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap"><button class="btn line" data-x>Not now</button><button class="btn gold" data-he>${I.play}Listen in Hebrew</button></div>`, (s, close) => {
      $("[data-x]", s).onclick = close;
      $("[data-he]", s).onclick = () => { unlockSpeech(); heOk.add(t.vol.book); close(); if (play) play(); };
    });
    return;
  }
  const off = state.prefs.aiVoice === false;
  dialog(`<h3>Listen in Hebrew?</h3><p class="note">Har Bracha recorded this chapter in Hebrew only. <span>${off ? "The AI voice can read it in your language, but it is turned off." : `There is no voice for your language on this ${DEVICE} yet.`}</span></p>
    <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap"><button class="btn line" data-x>Not now</button><button class="btn line" data-on>${off ? "Turn on the AI voice" : "Choose a voice"}</button><button class="btn gold" data-he>${I.play}Listen in Hebrew</button></div>`, (s, close) => {
    const done = () => { close(); refreshListen(); if (play) play(); };
    $("[data-x]", s).onclick = close;
    $("[data-on]", s).onclick = () => { unlockSpeech(); if (off) { state.prefs.aiVoice = true; save.prefs(); done(); } else { close(); quickVoice(); } };
    $("[data-he]", s).onclick = () => { unlockSpeech(); state.prefs.listenHe = { ...(state.prefs.listenHe || {}), [langPref()]: true }; save.prefs(); done(); };
  });
}
/* after the reader changes what Listen plays: the labels, the note and whatever is playing */
const refreshListen = () => setLang(langPref());
const trialEl = new Audio(); let trialTurn = 0, trialMaking = "", trialUrl = "";
const trialPlay = blob => { if (trialUrl) URL.revokeObjectURL(trialUrl); trialEl.src = trialUrl = URL.createObjectURL(blob); trialEl.playbackRate = 1; return trialEl.play(); };
/* choosing a voice or speaker only chooses it: a sample plays only from its ▶ button. Pressing play stops a sample
   still being made or playing, so the reading starts at once (Curió, 15 Dec 2026). */
function stopTrial() { trialTurn++; trialMaking = ""; try { trialEl.pause(); } catch {} }
const XL_SAMPLE = {
  pt: "O Shabat é um dia de descanso, de bênção e de santidade. Chanucá e Pessach chegam em seu tempo, e a berachá é dita antes de comer.",
  es: "El Shabat es un día de descanso, de bendición y de santidad. Janucá y Pesaj llegan a su tiempo, y la berajá se dice antes de comer.",
  fr: "Le Chabbat est un jour de repos, de bénédiction et de sainteté. 'Hanouka et Pessa'h viennent en leur temps, et la berakha se dit avant de manger.",
};
function tryNeural(k) {
  /* the same sample already being made (a second tap, or a tap that reached two handlers): wait for it rather than
     queue a second one, which played the sample twice and kept the model busy for nothing */
  if (trialMaking === String(k)) return;
  const xl = XL_VOICE_LANGS.find(l => String(k).startsWith(l + ":")) || "";
  const xv = xl ? String(k).split(":")[1] : "";
  const id = String(k).startsWith("piper") || xl && !KOKORO_XL[xv] ? "piper" : "natural", my = ++trialTurn, voice = xl ? xv : id === "piper" ? String(k).split(":")[1] || piperChoice() : k;
  trialMaking = String(k);
  if (audio.speaking && !audio.paused) audio.pause();
  trialEl.src = SILENT; trialEl.play().catch(() => {});   // inside the tap, so the sample may play when it's ready
  if (!(NE.loaded && NE.kind === id)) toast(`Loading the ${id === "natural" ? "natural" : "light"} voice…`);
  /* the sample goes through the same preparation as the reading (the lexicon's respellings, then forEngine), so what
     it shows is how the voice will really read: it was sent raw, and Piper spelled out Ḥanukka and Pesaḥ */
  const V = VX(), sample = "Shabbat is a day of rest, blessing and holiness. Ḥanukka and Pesaḥ come in their seasons.";
  voiceLex(id === "natural" ? "kokoro" : "piper").catch(() => []).then(lex => NE.say(id, xl ? sayXl(xl, XL_SAMPLE[xl]) : forEngine(id, V ? V.prepare(sample, "eng", lex) : sample), voice, state.speed || 1, () => my === trialTurn)).then(a => {
    if (my === trialTurn) trialMaking = "";
    if (my !== trialTurn) return;
    trialPlay(a.blob).then(() => vlog("sample playing"), e => toast(`Couldn't play the sample: ${e.message}`)); refreshEngines();
  }).catch(e => { if (my === trialTurn) { trialMaking = ""; if (e.message !== "cancelled") toast(`Couldn't make the sample: ${e.message}`); } refreshEngines(); });
}
function appleVoiceList() {
  const L = AV.list, on = appleChoice();
  if (!L.length && !(AV.android && AV.loaded)) return `<span class="note">Loading the voices on this ${DEVICE}…</span>`;
  const good = L.some(v => QUALITY[v.quality]);
  const card = good ? "" : AV.android
    ? `<div class="note voicecard"><b>Better voices, free and offline.</b> On this ${DEVICE}: Settings → Accessibility → Text-to-speech output (or System → Languages → Text-to-speech) → the engine's settings (the gear) → Install voice data → English, and download a voice. Pearls lists only voices kept on the ${DEVICE}, never ones that send the text online, and picks the best one by itself unless you have chosen another.</div>`
    : `<div class="note voicecard"><b>Better voices, free and offline.</b> On this ${DEVICE}: Settings → Accessibility → Read &amp; Speak → Voices → English (on earlier versions, Spoken Content → Voices, or Live Speech → Voices), and download a <b>Premium</b> voice (or Enhanced). Pearls picks the best one by itself once it is there, unless you have chosen another.</div>`;
  if (!L.length && AV.android) return `<span class="note">No English voice is kept on this ${DEVICE} yet.</span>` + card;
  return card + L.map(v => `<div class="voicerow"><button class="opt ${v.id === on ? "on" : ""}" data-voice="${esc(v.id)}"><span class="radio ${v.id === on ? "on" : ""}"></span><span style="flex:1"><b>${esc(avName(v))}</b> <span class="note">${esc(v.lang)}${QUALITY[v.quality] ? ` · ${QUALITY[v.quality]}` : ""}${v.gender ? ` · ${v.gender}` : ""}</span></span></button><button class="iconbtn" data-try="${esc(v.id)}" aria-label="Hear ${esc(avName(v))}">${I.play}</button></div>`).join("");
}
function voiceList() {
  if (AV.on()) return appleVoiceList();
  const vs = voices(), on = pickVoice();
  if (!vs.length) return `<span class="note">Loading the voices on this ${DEVICE}…</span>`;
  const rank = v => (/premium/i.test(v.name) ? 0 : /enhanced|siri/i.test(v.name) ? 1 : 2) * 10 + (/en-(US|GB)/i.test(v.lang) ? 0 : 1);
  return vs.slice().sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name)).map(v => `<div class="voicerow"><button class="opt ${on && v.voiceURI === on.voiceURI ? "on" : ""}" data-voice="${esc(v.voiceURI)}"><span class="radio ${on && v.voiceURI === on.voiceURI ? "on" : ""}"></span><span style="flex:1"><b>${esc(v.name.replace(/\s*\(.*\)$/, ""))}</b> <span class="note">${esc(v.lang.replace("_", "-"))}${v.localService ? "" : " · online"}</span></span></button><button class="iconbtn" data-try="${esc(v.voiceURI)}" aria-label="Hear ${esc(v.name)}">${I.play}</button></div>`).join("");
}
function tryVoice(uri) {
  if (AV.on()) {   // the app renders the sample, so Premium and Enhanced voices can be heard too
    const my = ++trialTurn; if (audio.speaking && !audio.paused) audio.pause();
    trialEl.src = SILENT; trialEl.play().catch(() => {});
    trialMaking = "";
    AV.say("Shabbat is a day of rest, blessing and holiness.", uri, state.speed || 1).then(a => { if (my !== trialTurn) return; trialPlay(a.blob).catch(e => toast(`Couldn't play the sample: ${e.message}`)); })
      .catch(e => { if (my === trialTurn) toast(`Couldn't make the sample: ${e.message}`); });
    return;
  }
  const v = voices().find(x => x.voiceURI === uri); if (!v) return;
  const wasPlaying = audio.speaking && !audio.paused; if (wasPlaying) audio.pause();
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance("Shabbat is a day of rest, blessing and holiness."); u.voice = v; u.lang = v.lang; u.rate = state.speed || 1; speechSynthesis.speak(u); } catch {}
}
function wireVoiceField(s) {
  const f = $("[data-voicefield]", s); if (!f) return;
  voiceStatus();
  $("[data-aivoice]", f).onclick = () => { state.prefs.aiVoice = state.prefs.aiVoice === false; save.prefs(); const on = state.prefs.aiVoice !== false;
    $("[data-aivoice] .switch", f).classList.toggle("on", on); $("[data-aivoice]", f).setAttribute("aria-pressed", on); $("[data-enginefield]", f).hidden = !on; setLang(langPref()); };
  f.onclick = voiceClicks;
}
/* the clicks of a voice list: the speaker and voice rows (choose, hear, download, remove), also inside the quick Voice dialog */
function voiceClicks(e) {
  {
    const g = x => e.target.closest(x);
    if (g("[data-q8rm]")) { voiceFilesModule().then(([store]) => store.remove(KOKORO_Q8_URL)).catch(() => {}).then(() => { Q8HAVE = false; delete state.prefs.kokoroModel; save.prefs(); refreshEngines(); toast("Removed the old compact model."); }); return; }
    if (g("[data-kgpu]")) { try { localStorage.removeItem(KGPU_KEY); localStorage.removeItem(KDEV_KEY); } catch {} if (NE.kind === "natural") NE.stop(); refreshEngines(); toast("The natural voice will use the graphics chip again"); return; }
    let b;
    if ((b = g("[data-ktry]"))) { tryNeural(b.dataset.ktry); return; }
    if ((b = g("[data-try]"))) { tryVoice(b.dataset.try); return; }
    if ((b = g("[data-vdl]"))) { downloadVoice(b.dataset.vdl); return; }
    if ((b = g("[data-rmask]"))) { RMASK = b.dataset.rmask; refreshEngines(); return; }
    if ((b = g("[data-rmcancel]"))) { RMASK = ""; refreshEngines(); return; }
    if ((b = g("[data-vrm]"))) { RMASK = ""; const id = b.dataset.vrm; if (NE.kind === id) NE.stop(); (id === "natural" && NK.on() ? NK.remove() : VX().remove(id, "eng")).then(() => { toast(`${ENGINE_NAME[id]} removed from this ${DEVICE}`); voiceStatus(); setLang(langPref()); reloadVoice(); }); return; }
    if ((b = g("[data-vwifi]"))) { VX().setWifiOnly(!VX().wifiOnly()); refreshEngines(); return; }
    if ((b = g("[data-engine]"))) { if (b.dataset.engine !== engineChoice()) setEngine(b.dataset.engine); return; }
    if ((b = g("[data-kvoice]"))) { state.prefs.kokoroVoice = b.dataset.kvoice; state.prefs.voiceEngine = "natural"; neuralFailed = false; save.prefs(); refreshEngines(); setLang(langPref()); reloadVoice(); return; }
    if ((b = g("[data-pvoice]"))) { state.prefs.piperVoice = b.dataset.pvoice; state.prefs.voiceEngine = "piper"; neuralFailed = false; save.prefs(); refreshEngines(); setLang(langPref()); reloadVoice(); return; }
    if ((b = g("[data-xlv]"))) { pickXlVoice(b.dataset.xlv); return; }
    if ((b = g("[data-xlvdl]"))) { downloadOne(KOKORO_XL[b.dataset.xlvdl] ? "k" : "p", b.dataset.xlvdl); return; }
    if ((b = g("[data-xlvrm]"))) { RMASK = ""; removeOne(KOKORO_XL[b.dataset.xlvrm] ? "k" : "p", b.dataset.xlvrm); return; }
    if ((b = g("[data-kvoicedl]"))) { downloadOne("k", b.dataset.kvoicedl); return; }
    if ((b = g("[data-pvoicedl]"))) { downloadOne("p", b.dataset.pvoicedl); return; }
    if ((b = g("[data-kvoicerm]"))) { RMASK = ""; removeOne("k", b.dataset.kvoicerm); return; }
    if ((b = g("[data-pvoicerm]"))) { RMASK = ""; removeOne("p", b.dataset.pvoicerm); return; }
    if (!(b = g("[data-voice]"))) return false;
    state.prefs.voice = b.dataset.voice; save.prefs();
    refreshEngines(); setLang(langPref()); reloadVoice();
    return true;
  }
}
function refreshVoiceUI() { document.querySelectorAll("[data-voices]").forEach(n => { n.innerHTML = voiceList(); }); document.querySelectorAll("[data-langnote]").forEach(n => { const x = BYID[n.dataset.langnote]; if (x) n.innerHTML = audioNote(x); }); }
/* Quick voice: one small sheet from the player bar, Now Playing and Pearls FM. It says which voice suits this device and why,
   and switches in one tap (or downloads first). Everything else (every speaker, every Piper voice) stays in "All voices". */
function voiceAdvice() {
  const V = VX(), r = rtfs().natural, nat = n => `${n.toFixed(1)}× real time`;
  if (!V) return { rec: "device", why: `Your ${DEVICE}'s own voice is the one available here.` };
  if (r >= 1) return { rec: "natural", why: `Natural ran at ${nat(r)} on this ${DEVICE}, fast enough to read without pauses.` };
  if (r > 0) return { rec: "piper", why: `Natural ran too slowly on this ${DEVICE} (${nat(r)}), so Light will read without pauses.` };
  if (NK.on() || gpuComputer() || window.PearlsNative && ["iPad", "Mac", "Windows PC", "Chromebook", "Linux computer"].includes(DEVICE)) return { rec: "natural", why: `${A_DEVICE[0].toUpperCase() + A_DEVICE.slice(1)} usually runs Natural comfortably, and it is the most natural-sounding voice.` };
  return { rec: "piper", why: `On ${A_DEVICE}, Natural can pause between sentences; Light keeps up. You can still try Natural: Pearls measures its speed the first time it reads.` };
}
/* Voice tip: when an AI voice is reading with the plain default and a better voice would suit this device, say so once in a
   while. Never when the reader chose an engine themselves or the device voice is already Premium/Enhanced. "Later" waits
   7 days; the x is for good. Kept on this device only (its own key; nothing syncs). */
const VTIP_KEY = "pearls.voiceTip";
const vtipState = () => { try { return JSON.parse(localStorage.getItem(VTIP_KEY)) || {}; } catch { return {}; } };
const vtipSet = o => { try { localStorage.setItem(VTIP_KEY, JSON.stringify(Object.assign(vtipState(), o))); } catch {} };
function voiceTip() {
  if (P.lang !== "tts" || state.prefs.voiceEngine || !VX()) return null;
  const t = vtipState(); if (t.never || (t.until && Date.now() < t.until)) return null;
  const a = voiceAdvice(); if (a.rec === "device" || a.rec === engineChoice()) return null;
  if (engineChoice() === "device" && AV.on()) { const v = AV.list.find(x => x.id === appleChoice()); if (v && (v.quality === "premium" || v.quality === "enhanced")) return null; }
  return a;
}
function voiceTipHTML(cls) {
  const a = voiceTip(); if (!a) return "";
  const have = engineHas(a.rec);
  return `<div class="voicetip ${cls || ""}" role="note"><span class="vt-t"><b>${a.rec === "natural" ? "A more natural voice is available." : "The Light voice would read without pauses."}</b> ${esc(a.why)}</span>
    <span class="vt-b"><button class="btn gold" data-act="vtrytip">${have ? "Use it" : `Try it · ${Math.round(a.rec === "natural" ? naturalMb() : (PIPER_VOICES[piperChoice()] || {}).mb || 63)} MB`}</button><button class="btn line" data-act="vlatertip">Later</button><button class="iconbtn" data-act="vnevertip" aria-label="Don't show this again" title="Don't show this again">${I.x}</button></span></div>`;
}
/* Voice cue (Curió, 16 Dec 2026): while the plain device voice reads and the reader never chose a voice, a button on the
   playbar says a better voice is here, and pulses a few times while playing so it is noticed. It opens the quick Voice
   dialog, where the suggested voice pulses with a caption. Same rules as the tip: gone once a voice is chosen, "x" is for
   good. Kind to every reader: it pulses 4 times and stops, not at all under reduced motion or the Calm skin, and not
   again this session once the dialog has been opened. */
let VCUE_SEEN = false;
/* The playbar's better-voice offer (Curió, 16 Dec 2026): whenever the device's own voice is reading and a better voice
   suits this device, even if the reader once chose the device voice or dismissed the tip. The voice pill pulses on the
   first play after each opening of Pearls, then stays outlined; never moves under stillMotion(). */
const voiceCueOn = () => {
  if (P.lang !== "tts" || !VX() || xlListen(cur())) return null;   // the offer is about the English voices
  const e = engineChoice(); if (e !== "device" && neuralReady()) return null;   // the device voice reads: chosen, or the chosen voice is missing or failed
  const a = Object.assign({}, voiceAdvice()); if (a.rec === "device") return null;
  a.have = engineHas(a.rec);
  if (AV.on()) { const v = AV.list.find(x => x.id === appleChoice()); if (v && (v.quality === "premium" || v.quality === "enhanced")) return null; }
  return a;
};
const cuePulse = () => { const on = !VCUE_SEEN && !stillMotion(); if (on) setTimeout(() => { VCUE_SEEN = true; }, 6500); return on; };
/* the voice pill itself carries the offer (Curió: "insert pulse here"): outlined in gold, pulsing, and it opens the quick
   Voice dialog with the better voice marked; shown in the compact player too while the offer stands */
/* the caption under the player row that goes with the pulsing pill; its x hides the caption (not the pill's outline) for 30 days */
const VCAP_KEY = "pearls.voiceCap";
function voiceCapHTML() {
  const a = voiceCueOn(); if (!a) return "";
  try { const u = +JSON.parse(localStorage.getItem(VCAP_KEY) || "{}").until; if (u && Date.now() < u) return ""; } catch {}
  const mb = a.rec === "natural" ? 370 : 63, nm = a.rec === "natural" ? "Natural" : "Light";
  const txt = a.have ? `The ${nm} voice is on this ${esc(DEVICE)} but didn't start, so the ${esc(DEVICE)}'s own voice is reading<small> · try it again</small>`
    : `Install the ${nm} voice for this ${esc(DEVICE)}<small> · free, about ${mb} MB, once</small>`;
  return `<div class="vtline${cuePulse() ? " pulse" : ""}"><button class="vtline-go" data-act="voicecue">${txt}</button><button class="iconbtn vtline-x" data-act="vcaphide" aria-label="Hide this note for a month" title="Hide this note for a month">${I.x}</button></div>`;
}
function aiPillHTML() {
  const a = voiceCueOn(), lbl = `AI voice: ${currentVoiceLabel()}. ${a ? (a.rec === "natural" ? "The Natural voice suits this " + DEVICE + ". " : "The Light voice suits this " + DEVICE + ". ") : ""}Tap to change`;
  return `<button class="mchip aipill${a ? " vtcue" + (cuePulse() ? " pulse" : "") : ""}" data-act="${a ? "voicecue" : "voiceswitch"}" aria-haspopup="dialog" title="${esc(lbl)}" aria-label="${esc(lbl)}"><span class="aitag sm" aria-hidden="true">AI</span><span class="mchip-t">${esc(shortVoiceLabel())}</span>${I.down}${a ? '<span class="vtdot" aria-hidden="true"></span>' : ""}</button>`;
}
/* Quick voice switch (Curió, 22 Dec 2026): from the player bar, only the voices already on this device that can read what
   is playing, one tap each. A chapter read in es, pt or fr lists that language's voices; English lists Natural's
   speakers, Light's and the device's own. Downloading and removing stay in "Get more voices". */
function voiceSwitchRows() {
  const xl = cur() ? xlListen(cur()) : "", V = VX(), region = note => note.split(" · ")[0];
  if (xl) return xlVoices(xl).filter(piperHas).concat(xlKokoro(xl).filter(xlHas)).map(v => ({ attr: "data-xlv", v,
    name: xlName(v), engine: ENGINE_NAME[KOKORO_XL[v] ? "natural" : "piper"], region: PIPER_VOICES[v] ? region(PIPER_VOICES[v].note) : "", on: xlChoice(xl) === v }));
  const e = engineChoice(), ready = neuralReady(), rows = [];
  if (V && naturalHas()) for (const k of Object.keys(KOKORO_VOICES).filter(kokoroHas)) { const [name, at] = KOKORO_VOICES[k].split(" · ");
    rows.push({ attr: "data-kvoice", v: k, name, engine: ENGINE_NAME.natural, region: at, on: e === "natural" && ready && kokoroChoice() === k }); }
  if (V) for (const v of piperListed().filter(piperHas)) rows.push({ attr: "data-pvoice", v, name: PIPER_VOICES[v].name, engine: ENGINE_NAME.piper, region: region(PIPER_VOICES[v].note), on: e === "piper" && ready && piperChoice() === v });
  if (canSpeak() || AV.on()) rows.push({ attr: "data-engine", v: "device", name: `This ${DEVICE}'s voice`, engine: "", region: "", on: e === "device" || !ready });
  return rows;
}
const voiceSwitchBody = () => voiceSwitchRows().map(r => `<div class="voicerow"><button class="opt ${r.on ? "on" : ""}" ${r.attr}="${esc(r.v)}" aria-pressed="${r.on}"><span class="radio ${r.on ? "on" : ""}"></span><span style="flex:1"><b>${esc(r.name)}</b>${r.engine ? `<br><span class="note">${r.engine}</span>${r.region ? `<span class="note"> · </span><span class="note">${esc(r.region)}</span>` : ""}` : ""}</span></button></div>`).join("");
function voiceSwitch() {
  dialog(`<h3>Voice</h3><div class="vswitch" data-vswitch>${voiceSwitchBody()}</div>
    <div style="display:flex;justify-content:space-between;gap:10px;align-items:center;margin-top:12px"><button class="linkbtn" data-qall>Get more voices</button><button class="btn line" data-x>Close</button></div>`, (s, close) => {
    voiceStatus();
    s.addEventListener("click", ev => {
      const g = x => ev.target.closest(x);
      if (g("[data-x]")) return close();
      if (g("[data-qall]")) { const l = cur() ? xlListen(cur()) : ""; close(); if (l) xlVoiceDialog(l); else voiceDialog(); return; }
      if (g(".vswitch .opt")) { voiceClicks(ev); close(); }   // one tap: it switches, keeps its place, and the list goes away
    });
  });
}
function xlVoiceDialog(l) {   // every voice of another reading language, to download or remove
  dialog(`<h3>AI voice</h3><div data-xlask="${l}">${xlRows(l)}</div>
    <div style="display:flex;justify-content:flex-end"><button class="btn gold" data-x>Done</button></div>`, (s, close) => {
    voiceStatus(); s.addEventListener("click", ev => { if (ev.target.closest("[data-x]")) return close(); voiceClicks(ev); });
  });
}
async function voiceGet(rec) {   // switch to this engine, downloading it first if it isn't on the device
  if (engineHas(rec)) setEngine(rec);
  else if (rec === "piper") await downloadOne("p", piperChoice());
  else { await downloadVoice("natural"); if (engineHas("natural")) setEngine("natural"); }
}
async function voiceTipTry() {
  const a = voiceTip(); if (!a) return;
  await voiceGet(a.rec); renderMini();
}
/* First run: the same recommendation, offered once on the "What would you like to learn?" screen. Optional: nothing is
   downloaded unless the reader taps, "Not now" sets the voice tip back a week, and with nothing to recommend it isn't shown. */
/* What the first-run offer says: which voice it is (the speaker and the engine), that it is AI, that it is downloaded once
   and runs here, and for Natural that it uses the graphics chip (Curió, 16 Dec 2026: the old line named only "Natural"). */
function onbVoiceWords(nat) {
  const accent = c => /UK/.test(c) ? "British" : "American";
  if (nat) {
    const v = KOKORO_VOICES[kokoroChoice()] || "Reuben · UK", who = v.split(" · ")[0];
    const where = NK.on() ? `on this ${DEVICE}` : `on this ${DEVICE}'s graphics chip`;
    return `<b>Add the Natural reading voice?</b> Chapters with no recording are read by an AI voice, and Natural (${who}, ${accent(v)} English, made with Kokoro) sounds most like a person. You download it once, it runs ${where}, and nothing is sent anywhere.`;
  }
  const pk = piperChoice(), p = PIPER_VOICES[pk] || { name: "Joshua", note: "US" };
  return `<b>Add the Light reading voice?</b> Chapters with no recording are read by an AI voice, and Light (${p.name}, ${/^en_GB/.test(pk) ? "British" : "American"} English, made with Piper) keeps up on any device, so it reads without pauses. You download it once, it runs on this ${DEVICE}, and nothing is sent anywhere.`;
}
function onbVoiceHTML() {
  const V = VX(); if (!V) return "";
  const a = voiceAdvice(); if (a.rec === "device" || engineHas(a.rec) || state.prefs.voiceEngine) return "";
  const t = vtipState(); if (t.onb) return "";
  const nat = a.rec === "natural", id = nat ? "natural" : "p:" + piperChoice(), dl = DLP[id];
  const mbs = Math.round(nat ? naturalMb() : (PIPER_VOICES[piperChoice()] || {}).mb || 63);
  return `<div class="voicetip onbvoice" role="note"><span class="vt-t">${onbVoiceWords(nat)}</span>
    <span class="vt-b">${dl ? `<span class="note">Downloading… ${mb(dl.loaded)}${dl.total ? ` of ${mb(dl.total)}` : ""}</span>` : `<button class="btn line" data-onbvget="${a.rec}">Download · ${mbs} MB</button><button class="btn line" data-onbvskip>Not now</button>`}</span></div>`;
}
function quickVoiceBody() {
  const V = VX(), e = engineChoice(), adv = voiceAdvice(), st = VSTAT || {};
  const sizeOf = id => id === "natural" ? naturalMb() : (PIPER_VOICES[piperChoice()] || {}).mb || 63;
  const info = {
    natural: ["Natural (Kokoro)", "The most natural voice. It runs on this " + DEVICE + ", so nothing is sent anywhere."],
    piper: ["Light (Piper)", "Lighter, and keeps up on any device."],
    device: [`This ${DEVICE}'s voice`, "Nothing to download. How it sounds depends on the voices installed."]
  };
  const ids = (V ? ["natural", "piper"] : []).concat(canSpeak() || AV.on() ? ["device"] : []);
  /* each engine says which speaker reads with it (the default one until the reader picks), and Change opens that
     engine's speakers right under its row (Curió, 16 Dec 2026) */
  const speakerOf = id => {
    if (id === "natural") { const k = kokoroChoice(); return [KOKORO_VOICES[k].split(" · ")[0], k === KOKORO_DEFAULT]; }
    if (id === "piper") { const v = piperChoice(); return [PIPER_VOICES[v].name, v === PIPER_DEFAULT]; }
    if (AV.on()) { const v = AV.list.find(x => x.id === appleChoice()); return [v ? avName(v) : "", !state.prefs.voice]; }
    const v = pickVoice(); return [v ? v.name.replace(/\s*\(.*\)$/, "") : "", !state.prefs.voice];
  };
  const speakersOf = id => id === "natural" ? (naturalHas() ? natShared() : "") + Object.entries(KOKORO_VOICES).map(([k, n]) => kokoroRow(k, n)).join("")
    : id === "piper" ? piperListed().map(piperRow).join("") : `<div class="voicelist" data-voices>${voiceList()}</div>`;
  const row = id => {
    const have = id === "device" || engineHas(id), on = e === id && (id === "device" || have), isRec = adv.rec === id;
    const dl = DLP[id === "piper" ? "p:" + piperChoice() : id], act = dl ? `<span class="note">Downloading… ${mb(dl.loaded)}</span>`
      : have ? `<button class="iconbtn" data-qtry="${id}" aria-label="Hear ${esc(info[id][0])}">${I.play}</button>`
      : `<button class="btn gold" data-qdl="${id}">Download · ${Math.round(sizeOf(id))} MB</button>`;
    const [who, dflt] = speakerOf(id), open = QOPEN === id;
    const spk = who ? `<div class="qspeaker"><span class="note">Speaker: <b>${esc(who)}</b>${dflt ? " (default)" : ""}</span><button class="btn line small" data-qch="${id}" aria-expanded="${open}">${open ? "Close" : "Change"}</button></div>` : "";
    const cue = isRec && voiceCueOn() ? `<p class="vtcap ${VCUE_PULSE_ROW ? "pulse" : ""}">${id === "natural" ? "Sounds more natural" : "Reads without pauses"} on this ${DEVICE}: ${engineHas(id) ? "tap it to switch" : "download it to switch"}</p>` : "";
    return `${cue}<div class="voicerow ${cue ? "vtrow" + (VCUE_PULSE_ROW ? " pulse" : "") : ""}"><button class="opt ${on ? "on" : ""}" data-qeng="${id}"><span class="radio ${on ? "on" : ""}"></span><span style="flex:1"><b>${info[id][0]}</b>${isRec ? " " + recBadge() : ""}<br><span class="note">${info[id][1]}</span></span></button>${act}</div>${spk}${open ? `<div class="qspeakers">${speakersOf(id)}</div>` : ""}`;
  };
  const models = V && !NK.on() && ids.includes("natural") && adv.rec !== "natural" ? `<p class="note qmodelnote">On a website, Natural keeps up only with a graphics chip to run on; on this ${DEVICE} Light reads without pauses.</p>` : "";
  return `<p class="note" style="margin-top:0">Reading now: <b>${esc(currentVoiceLabel())}</b></p>
    <p class="note qadvice">${esc(adv.why)}</p>${ids.map(id => row(id) + (id === "natural" ? models : "")).join("")}
    <div style="display:flex;justify-content:space-between;gap:10px;align-items:center;margin-top:12px"><button class="linkbtn" data-qall>All voices and speakers</button><button class="btn gold" data-x>Done</button></div>`;
}
let QOPEN = "";   // the engine whose speakers are open in the quick Voice dialog
let VCUE_PULSE_ROW = false;   // the dialog was opened from the voice cue: its suggested voice pulses (once)
function quickVoice(fromCue) {
  if (xlReader()) return cur() && xlListen(cur()) ? voiceSwitch() : voiceDialog();   // this sheet is about the English voices
  QOPEN = ""; VCUE_PULSE_ROW = !!fromCue && !stillMotion(); VCUE_SEEN = true;
  dialog(`<h3>Voice</h3><div data-qvoice>${quickVoiceBody()}</div>`, (s, close) => {
    voiceStatus();
    $("[data-x]", s).onclick = close;
    s.addEventListener("click", async ev => {
      const g = x => ev.target.closest(x); let b;
      if (g("[data-x]")) return close();
      if (g("[data-qall]")) { close(); voiceDialog(); return; }
      if ((b = g("[data-qtry]"))) { const id = b.dataset.qtry; if (id === "natural") tryNeural(kokoroChoice()); else if (id === "piper") tryNeural("piper:" + piperChoice()); else if (AV.on()) tryVoice(appleChoice()); else { const v = pickVoice(); if (v) tryVoice(v.voiceURI); } return; }
      if ((b = g("[data-qch]"))) { QOPEN = QOPEN === b.dataset.qch ? "" : b.dataset.qch; refreshEngines(); return; }
      if (voiceClicks(ev) !== false) { if (g("[data-voice]") && engineChoice() !== "device") setEngine("device"); return; }
      if ((b = g("[data-qdl]"))) { const id = b.dataset.qdl; if (id === "piper") await downloadOne("p", piperChoice()); else { await downloadVoice(id); if (engineHas(id)) setEngine(id); } refreshEngines(); return; }
      if ((b = g("[data-qeng]"))) { const id = b.dataset.qeng; if (id !== "device" && !engineHas(id)) { toast(`Download ${ENGINE_NAME[id]} first`); return; } if (id !== engineChoice()) setEngine(id); }
    });
  });
}
function voiceDialog() {
  dialog(`<h3>AI voice</h3>${voiceField(true)}
    <div style="display:flex;justify-content:flex-end"><button class="btn gold" data-x>Done</button></div>`, (s, close) => { wireVoiceField(s); $("[data-x]", s).onclick = close; });
}
/* Follow along (Settings → Follow along; prefs.follow): while the AI voice reads, mark what it is saying, in the
   chapter view of the chapter playing and in Now Playing's text. Off by default; Sentence marks the sentence (a flat
   band, drawn with the CSS Custom Highlight API so the text itself is never rewrapped), Paragraph outlines the
   paragraph. The engines report the paragraph and how far through it they are, by words; the sentence is found by
   counting words through the paragraph's own sentences, so citations the voice skips don't shift it. */
const FOLLOW = [["off", "Off"], ["sentence", "Sentence"], ["para", "Paragraph"]];
const followMode = () => FOLLOW.some(([v]) => v === state.prefs.follow) ? state.prefs.follow : "off";
const FOLLOW_LABEL = { off: "Off", sentence: "Sentence", para: "Paragraph" };
function cycleFollow() {   // the quick Follow along switch (player bar, Now Playing, ⋯ menu): Off → Sentence → Paragraph → Off
  const i = FOLLOW.findIndex(([v]) => v === followMode()); state.prefs.follow = FOLLOW[(i + 1) % FOLLOW.length][0]; save.prefs(); spokenAt.key = "";
  paintSpokenPara(spokenAt.p, spokenAt.f); toast("Follow along: " + FOLLOW_LABEL[followMode()] + (followMode() !== "off" ? ". Tap a sentence to play from there." : "")); renderMini(); syncNP(true);
}   // switching it never moves the page (Curió, 16 Dec): "Go there" on the Playing now bar and Read along take you to the place being read
const followBtn = (cls) => `<button class="${cls} ${followMode() !== "off" ? "on" : ""}" data-act="follow" aria-pressed="${followMode() !== "off"}" aria-label="Follow along: ${FOLLOW_LABEL[followMode()]}. Tap to change" title="Follow along: ${FOLLOW_LABEL[followMode()]}">${I.follow}${cls === "pill" ? `Follow along${followMode() !== "off" ? " · " + FOLLOW_LABEL[followMode()] : ""}` : ""}</button>`;
const canBand = () => !!(window.CSS && CSS.highlights && window.Highlight);
let spokenAt = { p: null, f: 0, key: "", els: [], at: "" };
function sentenceRanges(el) {   // the sentences of one paragraph as DOM Ranges, each with its count of spoken words
  const nodes = [], tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest("sup, .fn, .footnotes") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
  let text = ""; for (let n; (n = tw.nextNode());) { nodes.push([n, text.length]); text += n.data; }
  const blank = m => " ".repeat(m.length);   // what the voice leaves out, blanked in place so offsets stay true
  const masked = text.replace(/\([^()]*\d[^()]*\)/g, blank).replace(/\[[^\]]*\]/g, blank);
  const at = off => { let k = nodes.length - 1; while (k > 0 && nodes[k][1] > off) k--; return [nodes[k][0], Math.min(off - nodes[k][1], nodes[k][0].data.length)]; };
  const out = []; let start = 0;
  const cut = end => {
    const seg = masked.slice(start, end), w = (seg.match(/[\p{L}\p{N}]+/gu) || []).filter(x => !/[֐-׿]/.test(x)).length;
    let s0 = start, e0 = end; while (s0 < e0 && /\s/.test(text[s0])) s0++; while (e0 > s0 && /\s/.test(text[e0 - 1])) e0--;
    if (w && e0 > s0) { const r = document.createRange(); r.setStart(...at(s0)); r.setEnd(...at(e0)); out.push({ r, w }); }
    else if (out.length && e0 > s0) out[out.length - 1].r.setEnd(...at(e0));
    start = end;
  };
  if (!nodes.length) return out;
  const ABBR = /(?:^|[\s("“‘'])(?:R|Rav|Dr|Mr|Mrs|St|n|nn|ch|chs|vol|vols|cf|vs|ibid|pp?|e\.g|i\.e)$/;   // "R. Shlomo Goren" is not the end of a sentence
  for (const m of masked.matchAll(/[.!?…]+["”’)\]]*\s+(?=["“‘'(\p{Lu}\d])/gu)) { if (m[0][0] === "." && ABBR.test(masked.slice(Math.max(0, m.index - 8), m.index))) continue; cut(m.index + m[0].length); }
  cut(text.length);
  return out;
}
function bandAt(el, f) {   // the range of the sentence f of the way through el, by words
  const ss = sentenceRanges(el); if (!ss.length) return null;
  const all = ss.reduce((a, x) => a + x.w, 0); let acc = 0;
  for (let k = 0; k < ss.length; k++) { acc += ss[k].w; if (f * all < acc || k === ss.length - 1) return { r: ss[k].r, k }; }
}
function keepInView(box, rc, prevVisible) {   // scroll only when what is said has left the view, and never yank a reader who scrolled away
  if (!prevVisible) return;
  if (box) { const br = box.getBoundingClientRect(); if (rc.top < br.top || rc.bottom > br.bottom) box.scrollBy({ top: rc.top - br.top - br.height / 3, behavior: smooth() }); return; }
  const mini = document.querySelector(".mini"), floor = mini ? Math.min(mini.getBoundingClientRect().top, innerHeight * .78) : innerHeight * .78;   // what the player bar covers is not in view
  if (rc.bottom > floor - 24 || rc.top < 80) scrollBy({ top: rc.top - innerHeight * .3, behavior: smooth() });
}
const blocksIn = body => { const title = body.querySelector(":scope > h3"); return [...body.querySelectorAll("p, li, h2, h3, h4")].filter(b => b !== title && !b.closest(".sectools")); };
const spokenWords = el => {   // how many words the voice says in one block (references and [bracketed] asides are left out, as in sentenceRanges)
  let text = ""; const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest("sup, .fn, .footnotes") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
  for (let n; (n = tw.nextNode());) text += n.data;
  return (text.replace(/\([^()]*\d[^()]*\)/g, " ").replace(/\[[^\]]*\]/g, " ").match(/[\p{L}\p{N}]+/gu) || []).filter(x => !/[֐-׿]/.test(x)).length;
};
/* Where a recording with no word timings has got to, estimated: the section's words are spread evenly over its length,
   with a short breath between paragraphs. Close enough to keep your place; the timed chapters (align/) are exact. */
function estimateAt(time, dur) {
  if (!(dur > 0) || !(time >= 0)) return null;
  const t = cur(), box = nowBody(t), npb = $("#npText"), body = box || (npb && npb.querySelector(".en-body"));
  if (!body) return null;
  const bl = blocksIn(body), w = bl.map(e => spokenWords(e)), BREATH = 4;
  const tot = w.reduce((a, x) => a + x + BREATH, 0); if (!tot) return null;
  let at = Math.min(.999, time / dur) * tot;
  for (let k = 0; k < bl.length; k++) { if (at < w[k] + BREATH || k === bl.length - 1) return w[k] ? [k, Math.min(1, at / w[k])] : [k, 0]; at -= w[k] + BREATH; }
  return null;
}
function paintSpokenPara(p, f) {
  const npb = $("#npText"); if (npb) npb.dataset.p = p == null ? "" : p;
  if (f == null) f = spokenAt.p === p ? spokenAt.f : 0;
  const t = cur(), mode = followMode();
  const targets = [];   // [paragraph element, scroll box or null]
  if (p != null && p !== "" && +p >= 0 && t && mode !== "off") {
    const nb = npb && npb.querySelector(".en-body"); if (nb) { const e = blocksIn(nb)[+p]; if (e) targets.push([e, npb]); }
    if (location.hash === `#ch-${t.id}`) { const body = nowBody(t); const e = body && blocksIn(body)[+p]; if (e) targets.push([e, null]); }
  }
  const band = mode === "sentence" && canBand(), marks = targets.map(([e, box]) => ({ e, box, b: band ? bandAt(e, f) : null }));
  const key = `${mode}|${p}|${marks.map(m => m.b ? m.b.k : "").join(",")}`;
  spokenAt.p = p; spokenAt.f = f; spokenAt.at = t ? `${t.id}:${P.part}` : "";
  if (key === spokenAt.key && marks.length === spokenAt.els.length && marks.every((m, i) => m.e === spokenAt.els[i] && m.e.isConnected)) return;
  const was = spokenAt.els; spokenAt.key = key; spokenAt.els = marks.map(m => m.e);
  document.querySelectorAll(".reader .spoken, .nptext .spoken").forEach(e => e.classList.remove("spoken"));
  if (canBand()) CSS.highlights.delete("pearls-said");
  if (!marks.length) return;
  if (band) CSS.highlights.set("pearls-said", new Highlight(...marks.filter(m => m.b).map(m => m.b.r)));
  for (const m of marks) {
    if (!m.b) m.e.classList.add("spoken");
    const rc = m.b ? m.b.r.getBoundingClientRect() : m.e.getBoundingClientRect();
    /* follow only a reader who was following: the previous mark (or this paragraph's start) still in view */
    const prev = was.find(x => x.isConnected && (m.box ? m.box.contains(x) : !npb || !npb.contains(x)));
    const pr = (prev || m.e).getBoundingClientRect(), vb = m.box ? m.box.getBoundingClientRect() : { top: 0, bottom: innerHeight };
    keepInView(m.box, rc, !prev || (pr.bottom > vb.top && pr.top < vb.bottom));
  }
}
/* Tap a sentence to play from it (16 Dec 2026, Curió): with Follow along on and the chapter playing, a plain tap on the text of the
   section being read moves the reading to that sentence: a recording to its timing (or its estimate), an AI voice to the piece
   holding it. Selecting words to share or report is untouched: nothing moves while words are selected, on a double tap (which
   selects a word) or on a link, button, note or the tools. */
function seekToSentence(blockIdx, f) {
  const t = cur(); if (!t) return false;
  if (audio.speaking) return audio.neural ? Neural.placeAt(blockIdx, f) : Speaker.placeAt(blockIdx, f);
  const sec = P.part + 1, d = alignSec(t.id, sec);
  if (d) { const hit = d.find(x => x[0] === blockIdx); if (hit && hit[1].length) { audio.currentTime = hit[1][Math.min(hit[1].length - 1, Math.round(f * hit[1].length))] / 100; return true; } }
  const body = location.hash === `#ch-${t.id}` ? nowBody(t) : (() => { const n = $("#npText"); return n && n.querySelector(".en-body"); })();
  if (!body || !(audio.duration > 0)) return false;
  const bl = blocksIn(body), w = bl.map(e => spokenWords(e)), BREATH = 4, tot = w.reduce((a, x) => a + x + BREATH, 0); if (!tot || w[blockIdx] == null) return false;
  let at = 0; for (let k = 0; k < blockIdx; k++) at += w[k] + BREATH;
  audio.currentTime = Math.min(.999, (at + f * w[blockIdx]) / tot) * audio.duration; return true;
}
let tapSeek = 0;
document.addEventListener("dblclick", () => { clearTimeout(tapSeek); });
document.addEventListener("click", e => {
  clearTimeout(tapSeek);
  const t = cur(); if (!t || followMode() === "off" || P.lang === "he" || e.detail > 1 || e.button) return;
  const tg = e.target; if (!tg || !tg.closest || tg.closest("a, button, summary, label, input, textarea, select, sup, .fn, .footnotes, .sectools, .tools, .phq, [data-act], .heb-orig, .hebslot, [lang^='he'], .reppill")) return;
  const body = tg.closest(".en-body, .ai-sec"); if (!body) return;
  const inNP = !!body.closest("#npText"), sx = body.closest("section[id^='sec-']");
  if (!inNP && !(location.hash === `#ch-${t.id}` && sx && sx.id === `sec-${nowSec(t)}` && nowBody(t))) return;
  const block = tg.closest("p, li, h2, h3, h4"); if (!block || !body.contains(block)) return;
  const cp = document.caretPositionFromPoint ? document.caretPositionFromPoint(e.clientX, e.clientY) : null;
  const cr = !cp && document.caretRangeFromPoint ? document.caretRangeFromPoint(e.clientX, e.clientY) : null;
  const node = cp ? cp.offsetNode : cr && cr.startContainer, off = cp ? cp.offset : cr ? cr.startOffset : 0;
  const idx = blocksIn(body).indexOf(block); if (idx < 0) return;
  tapSeek = setTimeout(() => {
    const sel = getSelection(); if (sel && !sel.isCollapsed) return;   // words were selected: that is for sharing or reporting
    const ss = sentenceRanges(block); let f = 0;
    if (ss.length && node && block.contains(node)) {
      const all = ss.reduce((a, x) => a + x.w, 0); let acc = 0, k = ss.length - 1;
      for (let j = 0; j < ss.length; j++) if (ss[j].r.comparePoint(node, off) <= 0) { k = j; break; }
      for (let j = 0; j < k; j++) acc += ss[j].w;
      f = all ? acc / all : 0;
    }
    if (seekToSentence(idx, f)) { spokenAt.key = ""; paintSpokenPara(idx, f); toast("Playing from here"); } else toast("Could not place that sentence yet");   // always says what a tap did
  }, 260);
});
/* language picker: one segmented control on the chapter page and in the player */
function langBar(t) {
  const r = state.prefs.read || "en";
  const xls = Object.keys(XL.langs).filter(l => !(heVol(t) && !t.translated) || (XL.ch[t.id] && XL.ch[t.id][l])).map(l => [l, XL.langs[l].name]);
  const opts = ((heVol(t) && !t.translated) ? [["he", "עברית"]] : [["en", heVol(t) ? "English (AI)" : "English"], ["he", "עברית"], ["both", "Both"], ["side", "Side by side"]]).concat(xls);
  return `<div class="langbar"><div class="segrow${opts.length > 4 ? " stack" : ""}"><span class="seglabel">Language</span><div class="seg" role="radiogroup" aria-label="Reading language">
    ${opts.map(([v, l]) => `<button role="radio" aria-checked="${r === v}" class="${r === v || opts.length === 1 ? "on" : ""}" data-act="setread" data-v="${v}" data-id="${t.id}" ${v === "he" || isXl(v) ? `lang="${v}"` : ""}>${l}</button>`).join("")}</div></div>
    ${(heVol(t) && !t.translated) ? "" : pairRow([["en", heVol(t) ? "English (AI)" : "English"]].concat(xls))}
    ${ilRow()}
    <p class="note langnote" data-langnote="${t.id}">${audioNote(t)}</p></div>`;
}
const READ_LABEL = { en: "English", he: "Hebrew", get both() { return `${pairName(pairLang())} + Hebrew`; }, get side() { return `Side by side · ${pairName(pairLang())}`; } };
/* 2.8 the language button that floats over the chapter: the reading language from anywhere in the text */
const langPillName = () => { const m = state.prefs.read || "en"; return isXl(m) ? (XL.langs[m].name || m) : ({ en: "English", he: "עברית", both: "Both", side: "Side by side" })[m] || "English"; };
const langShort = () => { const m = state.prefs.read || "en", p = pairLang().toUpperCase(); return ({ en: "EN", he: "עב", both: `${p}+עב`, side: `${p} | עב` })[m] || (isXl(m) ? m.toUpperCase() : "EN"); };
function langSheet(t) {
  // a Hebrew-only chapter offers only the languages it has, which the language index says (it loads with a language)
  if (heVol(t) && !t.translated && !window.PH_XL && !langSheet.tried) { langSheet.tried = true; return xlIndex().catch(() => {}).then(() => langSheet(t)); }
  dialog(`<h3>Language</h3>${langBar(t)}<div style="display:flex;justify-content:flex-end"><button class="btn line" data-x>Done</button></div>`,
    (s, close) => { $("[data-x]", s).onclick = close; });
}
/* Show the chapter in the reader's language: English, Hebrew, both (Hebrew under each English section) or side by side
   (English and Hebrew in two columns, paragraph beside paragraph; on a phone each Hebrew paragraph sits under its English). */
/* Har Bracha's own question under each section (quiz.js), on the website only (the apps have no server to check an
   answer through), and only where their quiz has one. Hebrew readers get it live from them; en, es, pt and fr readers get
   our labelled AI translation from quiz-xl/, placed by the Hebrew section each section on screen translates. */
const QUIZ_XL = ["en", "es", "pt", "fr"];
const quizEd = t => { const read = state.prefs.read || "en", ed = edShown(t);
  if (read === "he") return "he";
  return ed !== "he" && QUIZ_XL.includes(ed) && (ed === read || (ed === "en" && !isXl(read))) ? ed : null; };
const quizHere = () => FEATURES.quiz && !NATIVE && !!window.PEARLS_PROXY;
const quizOn = t => quizHere() && !!quizEd(t);
const quizLang = () => { const read = state.prefs.read || "en"; return quizHere() && (read === "he" || QUIZ_XL.includes(read)); };   // Settings
const quizFiles = {};
const quizJSON = path => quizFiles[path] || (quizFiles[path] = fetch(path).then(r => r.ok ? r.json() : null).catch(() => { delete quizFiles[path]; return null; }));
async function quizData(t, lang) {   // {slug: translated question}, or null when this chapter has none yet
  const index = await quizJSON("quiz-xl/index.json");
  return index && (index[lang] || []).includes(t.id) ? quizJSON(`quiz-xl/${lang}/${t.id}.json`) : null;
}
function quizSections(t, r, lang, data) {
  const list = [...r.querySelectorAll(":scope > section[id^='sec-']")], out = new Map();
  list.forEach(el => {
    const i = +el.id.slice(4), found = [];
    const heb = lang === "he" ? [null] : hebSecs(t, i, lang);
    heb.forEach(k => {
      const n = k == null ? heNos(t)[i - 1] ?? i : heNos(t)[k - 1] ?? k, slug = `${t.id}-${String(n).padStart(2, "0")}`;
      if (data && !data[slug]) return;
      found.push({ el, slug, lang, q: data && data[slug], url: `https://ph.yhb.org.il/${slug}/`, ref: `${t.vol.short} ${t.n}:${n}`, missed: () => reviewMissed(t.id, i) });
    });
    if (found.length) out.set(found[0].slug, found[0]);   // one question per section on screen; a shared one goes under the last
  });
  return [...out.values()];
}
function quizClear(r) { r.querySelectorAll(".phq-slot, .phq-chapter, .phq-end").forEach(x => x.remove()); }
function quizAttach(t, r) {
  if (!quizOn(t)) return quizClear(r);
  const lang = quizEd(t);
  if (r.dataset.quiz && r.dataset.quiz !== lang) quizClear(r);
  r.dataset.quiz = lang;
  Promise.all([PEARLS_LAZY.need("quiz"), lang === "he" ? null : quizData(t, lang)]).then(([, data]) => {
    if (!r.isConnected || !quizOn(t) || quizEd(t) !== lang || (lang !== "he" && !data)) return;
    const sections = quizSections(t, r, lang, data);
    if (!sections.length) return;
    let end = r.querySelector(":scope > .phq-chapter");
    if (!end) {
      end = document.createElement("div"); end.className = "phq-chapter"; end.lang = lang; end.dir = lang === "he" ? "rtl" : "ltr";
      const secs = r.querySelectorAll(":scope > section[id^='sec-']"); if (secs.length) secs[secs.length - 1].after(end);
    }
    PEARLS_QUIZ.watch(sections, end, state.prefs.quizFirst === true);
  }).catch(() => {});
}
function applyReadLang(t, r) {
  quizAttach(t, r);
  const mode0 = readMode(t), mode = ilOn() && (mode0 === "en" || isXl(mode0)) ? "both" : mode0;   // word by word needs the Hebrew showing
  r.classList.toggle("read-he", mode === "he"); r.classList.toggle("read-both", mode === "both"); r.classList.toggle("read-side", mode === "side");
  r.querySelectorAll("a[data-phsec]").forEach(a => { a.dataset.phen = a.dataset.phen || a.href; a.href = mode0 === "he" ? phPage(t, +a.dataset.phsec, "he", "en") : a.dataset.phen; });   // the page in the language being read
  if (mode === "en" || isXl(mode)) { r.querySelectorAll(".hebfail").forEach(x => x.remove()); r.querySelectorAll("[data-heb]").forEach(b => { b.textContent = "Show Hebrew"; }); r.querySelectorAll(".hebslot").forEach(s => { if (!s.dataset.user) s.hidden = true; }); r.querySelectorAll(".heb-orig").forEach(h => { if (!h.dataset.user) h.hidden = true; }); return; }
  const slots = [...r.querySelectorAll(".hebslot, .heb-orig")];
  slots.forEach(s => { s.hidden = false; });
  r.querySelectorAll("[data-heb]").forEach(b => { b.textContent = "Hide Hebrew"; });   // the Hebrew is already showing
  const empty = slots.filter(s => !s.innerHTML.trim()); let missing = 0;
  r.querySelectorAll(".hebfail").forEach(x => x.remove());
  if (mode === "side") sideAlign(r);
  if (!empty.length) return;
  empty.forEach(s => { s.innerHTML = `<div class="loading"><div class="spin"></div>טוען…</div>`; });
  hebrewChapter(t).then(() => empty.forEach(s => {
    const h = hebBehind(t, +s.dataset.sec);
    if (h) { s.innerHTML = `<h3>${h.title.rendered}</h3>${cleanHeb(h.content.rendered)}`; hebDone(s, t); } else { s.innerHTML = ""; s.hidden = true; missing++; }
  })).then(() => { hebLabels(r); if (missing) hebFail(r, heWhy(t) || `No Hebrew was found for ${missing === empty.length ? "this chapter" : missing + " of its sections"}.`); if ((state.prefs.read || "en") === "side" && document.body.contains(r)) sideAlign(r); }).catch(() => { empty.forEach(s => { s.innerHTML = ""; s.hidden = true; }); hebLabels(r); hebFail(r, "The Hebrew needs a connection."); });
}
/* each section's Show/Hide Hebrew says what that section really shows: a section whose Hebrew didn't load says Show */
function hebLabels(r) { r.querySelectorAll("section").forEach(sec => { const b = sec.querySelector("[data-heb]"), h = sec.querySelector(".hebslot, .heb-orig"); if (b && h) b.textContent = h.hidden || !h.innerHTML.trim() ? "Show Hebrew" : "Hide Hebrew"; }); }
/* one notice with one Retry, instead of the same sentence and button row under every section */
function hebFail(r, msg) {
  r.querySelectorAll(".hebfail").forEach(x => x.remove());
  const m = readMode(BYID[(location.hash.match(/ch-(\d\d-\d\d)/) || [])[1]]); if (m === "en" || isXl(m)) return;   // the reader has gone back to one language meanwhile
  r.insertAdjacentHTML("afterbegin", `<div class="aiflag hebfail" role="status"><b>Hebrew not shown</b> ${esc(msg)} <button class="linkbtn" data-act="retryheb">Try again</button></div>`);
}
/* Side by side: pair each English block with its Hebrew one so they share a row. The translations keep the Hebrew's
   paragraphs, so the pairing is by position, and only where both columns have the same number of blocks; where they
   don't (an official translation that merged or split paragraphs), the section shows as two whole columns instead,
   rather than setting a paragraph beside one it doesn't translate. Nothing moves in the DOM: the blocks get their row
   from CSS variables (--sr wide, --so narrow), so read-along, citations and saved places work unchanged. */
function sideAlign(r) {
  r.querySelectorAll("section").forEach(sec => {
    const en = sec.querySelector(":scope > .en-body, :scope > .ai-sec"), he = sec.querySelector(":scope > .hebslot, :scope > .heb-orig");
    sec.classList.remove("sbs-pair", "sbs-cols");
    if (!en || !he || he.hidden || !he.innerHTML.trim() || he.querySelector(":scope > .loading")) return;
    const ea = [...en.children].filter(e => !e.matches(".secfoot, .fnfold")), ha = [...he.children].filter(e => !e.matches(".foot, .note, .fnfold"));
    if (ea.length > 1 && ea.length === ha.length) {
      ea.forEach((e, i) => { e.style.setProperty("--sr", i + 1); e.style.setProperty("--so", 2 * i); });
      ha.forEach((e, i) => { e.style.setProperty("--sr", i + 1); e.style.setProperty("--so", 2 * i + 1); });
      [...en.children, ...he.children].filter(e => !ea.includes(e) && !ha.includes(e)).forEach(e => { e.style.setProperty("--sr", ea.length + 1); e.style.setProperty("--so", 2 * ea.length); });
      sec.classList.add("sbs-pair");
    } else sec.classList.add("sbs-cols");
  });
}
function toggleSave(t, sec) {
  const slug = `${t.id}-${String(sec).padStart(2, "0")}`, k = state.saved.findIndex(s => s.id === slug);
  if (k >= 0) { state.saved.splice(k, 1); save.saved(); toast("Removed from Saved"); return false; }
  state.saved.unshift({ id: slug, ch: t.id, sec, ref: sefRef(t, sec), title: secTitle(t, sec - 1) || `${t.title} §${sec}`, note: "", at: Date.now() });
  save.saved(); toast("Saved. To add a note, go to Playlists → Saved passages."); return true;
}
/* Share (a section, or selected words). Short on purpose: Har Bracha limited copying whole chapters, so a share is one
   section's opening (SHARE_MAX letters) or the words selected (never more than SHARE_MAX), always with the credit, the
   "AI translation" label where it is ours, the link back to the same page on ph.yhb.org.il, and Pearls' own link. */
const SHARE_SITE = "https://pearlsph.com/";
const SHARE_MAX = 300;
function shareBody(text) {
  text = String(text || "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  return text.length > SHARE_MAX ? text.slice(0, SHARE_MAX).replace(/\s+\S*$/, "") + "…" : text;
}
/* Shared and copied text never reaches the page, so the interface translator can't see it: each line goes through uiT. */
const shareCredit = (t, sec) => uiT(`Peninei Halakha by Rabbi Eliezer Melamed, Yeshivat Har Bracha, ${R(t.vol.title)} ${t.n}${sec ? `:${sec}` : ""}`);
const shareLine = t => `${uiT("Read and listen free on Pearls:")} ${SHARE_SITE}#ch-${t.id}`;
function shareMessage(t, sec, text, o = {}) {
  const lang = o.he ? "he" : phLangOf(t);
  const ai = !o.he && !!o.ai, ref = sefRef(t, sec);
  const credit = shareCredit(t, sec);
  return { title: `${R(t.title)} · Peninei Halakha`,
    text: `“${shareBody(text)}”\n— ${credit}${ai ? ` ${uiT("(AI translation)")}` : ""}\n${phPage(t, sec, lang)}\n${shareLine(t)}`, ref };
}
/* Where there is no native share sheet (most computers), a small sheet of the usual places: each opens that app's own
   web or app link with the text filled in. Instagram has no link that takes text, so it copies and opens Instagram. */
function shareSheet(m) {
  const q = encodeURIComponent(m.text), ti = encodeURIComponent(m.title), url = (m.text.match(/https:\/\/ph\.yhb\.org\.il\S*/) || [""])[0];
  const apps = [
    ["WhatsApp", `https://wa.me/?text=${q}`], ["Telegram", `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${q}`],
    ["Email", `mailto:?subject=${ti}&body=${q}`], ["Messages (SMS)", `sms:?&body=${q}`],
    ["Facebook Messenger", `https://www.facebook.com/dialog/send?link=${encodeURIComponent(url)}&app_id=0&redirect_uri=${encodeURIComponent(url)}`],
    ["X", `https://twitter.com/intent/tweet?text=${q}`], ["Instagram (copies the text)", "https://www.instagram.com/direct/inbox/"]];
  dialog(`<h3>Share</h3><p class="note" style="margin:0 0 8px;white-space:pre-line">${esc(m.text.length > 220 ? m.text.slice(0, 220) + "…" : m.text)}</p>
    ${apps.map((a, i) => `<button class="opt" data-sh="${i}"><b>${esc(a[0])}</b></button>`).join("")}
    <button class="opt" data-shcopy><b>Copy text</b></button>${navigator.share ? `<button class="opt" data-shmore><b>More…</b></button>` : ""}
    <div style="display:flex;justify-content:flex-end"><button class="btn line" data-x>Close</button></div>`, (sc, close) => {
    sc.querySelectorAll("[data-sh]").forEach(b => b.onclick = () => { const a = apps[+b.dataset.sh]; if (/^Instagram/.test(a[0])) copyText(m.text); close();
      if (/^mailto|^sms/.test(a[1])) location.href = a[1]; else window.open(a[1], "_blank", "noopener"); });
    $("[data-shcopy]", sc).onclick = () => { copyText(m.text); close(); };
    const more = $("[data-shmore]", sc); if (more) more.onclick = () => { close(); navigator.share({ title: m.title, text: m.text }).catch(() => {}); };
    $("[data-x]", sc).onclick = close; });
}
/* Phones, tablets and the apps have a share sheet worth using (it lists WhatsApp, Instagram and the rest). A computer's
   browser sheet is thin (on a Mac, Chrome offers little more than Copy Link), so there Pearls shows its own sheet first,
   with "More…" for the system one. */
const nativeShare = () => !!navigator.share && (/Android|iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.maxTouchPoints > 1 || !!window.PEARLS_SHELL || !!window.PearlsNative);
function shareOut(m) {
  if (nativeShare()) return navigator.share({ title: m.title, text: m.text }).catch(e => { if (e && e.name !== "AbortError") shareSheet(m); });
  shareSheet(m);
}
function shareSection(t, sec) {
  const el = document.getElementById(`sec-${sec}`); if (!el) return;
  /* the text in the language on screen: a Hebrew reader's page also holds the English, hidden, and that was what got shared (22 Dec 2026) */
  const he = readMode(t) === "he" || !el.querySelector(".en-body, .ai-sec"), from = he ? el.querySelector(".hebslot, .heb-orig") : el;
  if (!from) return toast("The Hebrew needs a connection.");
  const c = from.cloneNode(true); c.hidden = false;
  if (he && (!c.textContent.trim() || c.querySelector(".loading"))) return toast("The Hebrew needs a connection.");
  c.querySelectorAll(".sectools, .secfoot, .secmin, .secpearl, .phq-slot, .aitag, .hebslot, .heb-orig, .foot, .note, .fnfold, .footnotes, button, script, style, .phcredit").forEach(x => x.remove());
  c.querySelectorAll("sup, .fn, .footnote").forEach(x => x.remove());
  const host = document.createElement("div"); host.style.cssText = "position:fixed;left:-9999px;top:0;width:600px"; host.appendChild(c); document.body.appendChild(host);
  const body = c.innerText || c.textContent; host.remove();
  shareOut(shareMessage(t, sec, body, { he, ai: !!el.querySelector(".aitag") }));
}
function shareSelection(r) {
  const t = BYID[r.id]; if (!t) return;
  const el = document.getElementById(`sec-${r.sec}`);
  shareOut(shareMessage(t, r.sec, r.text, { he: r.he, ai: !!(el && el.querySelector(".aitag")) }));
}

/* ---------- Today (daily plan) ---------- */
function planTrack() {
  const pl = state.plan; if (!pl) return [];
  return TRACKS.filter(t => (pl.book === "all" ? !heVol(t) || t.translated : t.vol.book === pl.book) && t.n !== 0).map(t => t.id);
}
function todayItems() {
  const pl = state.plan; if (!pl) return [];
  const k = dayKey(), doneToday = (state.days[k] || {}).ch || [];
  const left = planTrack().filter(id => !isDone(id) || doneToday.includes(id));
  return left.slice(0, pl.per);
}
function todayCard() {
  const pl = state.plan;
  if (!pl) return `<section class="today panel"><div class="eyebrow">Today</div><h3 class="ttl">Learn a little every day</h3>
    <p class="note" style="margin:0">Pick a book and how many chapters a day. Each day Pearls shows your next chapter.</p>
    <div><button class="btn gold" data-act="plan">Set a daily plan</button></div></section>`;
  const items = todayItems().map(id => BYID[id]).filter(Boolean), s = streak();
  const all = planTrack(), done = all.filter(isDone).length;
  return `<section class="today panel"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px">
      <div class="eyebrow">Today · ${pl.book === "all" ? "All books" : esc(R(VOLS.find(v => v.book === pl.book).title))}</div>
      <button class="more" data-go="progress">${recView() ? esc(recView().head) : "Progress"}</button></div>
    ${items.length ? items.map(t => `<div class="todayrow ${isDone(t.id) ? "done" : ""}">
        <button class="check" data-act="markdone" data-id="${t.id}" aria-label="Mark as done">${isDone(t.id) ? "✓" : ""}</button>
        <button class="txt" data-act="chapter" data-id="${t.id}" style="text-align:left;flex:1;min-width:0"><b>${esc(R(t.title))}</b><span class="m">${esc(R(t.vol.short))} · ${chNo(t)}${dur(t) ? ` · ${mins(dur(t))}` : ""}</span></button>
        <button class="iconbtn" data-act="play" data-id="${t.id}" aria-label="Listen">${I.play}</button></div>`).join("")
      : `<p class="note" style="margin:0">You've finished this plan. Choose another book.</p>`}
    <div class="planbar"><i style="width:${all.length ? done / all.length * 100 : 0}%"></i></div>
    <div class="note" style="display:flex;justify-content:space-between"><span>${done} of ${all.length} chapters</span><button class="linkbtn" data-act="plan">Change plan</button></div></section>`;
}
function planDialog() {
  const vols = VOLS.filter(v => !v.he || v.chapters.some(c => c.translated));
  dialog(`<h3>Daily plan</h3>
    <div class="field"><label for="planBook">Book</label><select id="planBook" class="sel"><option value="all">All books, in order</option>
      ${vols.map(v => `<option value="${v.book}" ${state.plan && state.plan.book === v.book ? "selected" : ""}>${esc(R(v.title))}${v.he ? " (AI translation)" : ""}</option>`).join("")}</select></div>
    <div class="field"><label>Pace</label><div class="chips">${[1, 2, 3].map(n => `<button class="chip ${(state.plan ? state.plan.per : 1) === n ? "on" : ""}" data-per="${n}">${n} chapter${n > 1 ? "s" : ""} a day</button>`).join("")}</div></div>
    <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap">${state.plan ? `<button class="btn line" data-off>Stop plan</button>` : ""}<button class="btn gold" data-ok>Save</button></div>`, (s, close) => {
    let per = state.plan ? state.plan.per : 1;
    s.querySelectorAll("[data-per]").forEach(c => c.onclick = () => { per = +c.dataset.per; s.querySelectorAll("[data-per]").forEach(x => x.classList.toggle("on", x === c)); });
    const off = $("[data-off]", s); if (off) off.onclick = () => { state.plan = null; save.plan(); close(); render(); };
    $("[data-ok]", s).onclick = () => { state.plan = { book: $("#planBook", s).value, per, start: Date.now() }; save.plan(); close(); render(); toast("Daily plan set"); };
  });
}

/* ---------- Progress ---------- */
/* meldar-record.js ships unmodified and names Meldar; here it is Pearls' record */
const recEsc = x => esc(String(x == null ? "" : x).replace(/\bMeldar\b/g, "Pearls").replace(" sees it, and it appears nowhere near conversion.", " sees it."));   // Meldar's own context (conversion) means nothing in Pearls
function vProgress() {
  setTop("Progress"); setTab("library");
  const doneN = TRACKS.filter(t => isDone(t.id)).length, totalMin = Object.values(state.days).reduce((x, d) => x + d.min, 0);
  const v = recView(), choice = REC ? REC.choice() : "off";
  const recordHTML = !REC ? "" : choice !== "on" ? `<section class="panel"><div class="eyebrow">${esc(REC.ASK.kicker)}</div><h3 class="ttl">${esc(REC.ASK.title)}</h3>
      <p class="note">${recEsc(REC.ASK.intro)}</p><ul class="risks">${REC.ASK.risks.map(r => `<li>${recEsc(r)}</li>`).join("")}</ul>
      <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn gold" data-act="recyes">${esc(REC.ASK.yes)}</button>${choice === null ? `<button class="btn line" data-act="recno">${esc(REC.ASK.no)}</button>` : ""}</div>
      <p class="foot">${recEsc(REC.ASK.note)}</p></section>`
    : `<section class="panel record"><h3 class="ttl">${esc(v.head)}</h3>${v.today ? `<p class="note">${esc(v.today)}</p>` : ""}${v.since ? `<p class="note">${esc(v.since)}</p>` : ""}
      <p class="note">${esc(v.runLine)}${v.longestLine ? ` · ${esc(v.longestLine)}` : ""}</p><p class="foot">${esc(v.runNote)}</p>
      <div class="chain">${v.chain.map(l => `<i class="${l.today ? "today" : ""}" title="${l.iso}"></i>`).join("")}</div>${v.chainMore ? `<p class="foot">${esc(v.chainMore)}</p>` : ""}
      ${v.fresh ? `<p class="note">${esc(v.fresh)}</p>` : ""}
      ${v.milestones.map(m => `<div class="milestone"><b>${esc(m.title)}</b><span>${esc(m.say)}</span><a href="${esc(m.url)}" target="_blank" rel="noopener">${esc(m.ref)} ↗</a></div>`).join("")}
      <div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:6px"><button class="linkbtn" data-act="recsince">${REC.state().showSince ? "Hide" : "Show"} “last studied”</button><button class="linkbtn" data-act="recoff">Turn the record off</button></div></section>`;
  view.innerHTML = `<div class="view">
    ${recordHTML}
    <div class="stats3"><div><b>${doneN}</b><span>chapters done</span></div><div><b>${Math.round(totalMin / 60 * 10) / 10}</b><span>hours listened</span></div><div><b>${state.saved.length}</b><span>passages saved</span></div></div>
    <section><div class="sec-h"><h2>Books</h2></div><div class="list">${VOLS.map(v => { const ts = TRACKS.filter(t => t.vol === v), n = ts.filter(t => isDone(t.id)).length;
      return `<button class="trk" data-act="vol" data-id="${v.book}" style="grid-template-columns:48px 1fr auto"><div class="art" style="${coverStyle(v)}"><span>${v.glyph}</span></div>
        <div class="txt"><div class="t">${esc(R(v.title))}${v.he && v.chapters.some(c => c.translated) ? ' <span class="aitag sm">AI</span>' : ""}</div><div class="strand" role="img" aria-label="${n} of ${ts.length} chapters done">${ts.map(t => `<i class="${isDone(t.id) ? "on" : ""}"></i>`).join("")}</div></div><span class="dur">${n}/${ts.length}</span></button>`; }).join("")}</div></section>
    ${FEATURES.meldar ? `<section class="panel"><div class="eyebrow">Meldar</div><h3 class="ttl">Take your learning with you</h3>
      <p class="note">Every section has an <b>Open in Meldar</b> button that opens the same text in Meldar's reader. Your study log (chapters, minutes, saved passages, Sefaria references) can be copied as open data for Meldar to import.</p>
      <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn gold" data-act="exportlog">Copy study log</button>${FEATURES.meldar ? `<a class="btn line" href="https://meldar.pages.dev/?view=myLearning" target="_blank" rel="noopener">My Learning in Meldar ↗</a>` : ""}</div></section>` : ""}
  </div>`;
}
function studyLog() {
  const chapters = TRACKS.filter(t => isDone(t.id) || (state.plays[t.id] || {}).sec > 60).map(t => {
    const p = state.plays[t.id] || {};
    return { id: t.id, ref: sefRef(t, null), book: t.vol.title, title: t.title, ai: !!heVol(t), heard: !!p.done, read: !!state.read[t.id],
      minutes: Math.round((p.sec || 0) / 6) / 10, last: p.last ? new Date(p.last).toISOString() : null };
  });
  return { schema: "pearls-study-log/1", source: "Pearls — Peninei Halakha reader", generated: new Date().toISOString(),
    streak: streak(), days: state.days, chapters,
    saved: state.saved.map(s => ({ ref: s.ref, id: s.id, title: s.title, note: s.note, ...(s.t != null ? { recordingAt: s.t } : {}), at: new Date(s.at).toISOString() })),
    playlists: state.mine.map(p => ({ name: p.name, items: p.tracks.map(id => ({ id, ref: BYID[id] ? sefRef(BYID[id], null) : null })) })) };
}

/* ---------- Downloads & offline (Android app) ---------- */
function dlSummary() {
  dlRefresh();
  const n = TRACKS.filter(isDownloaded).length, busy = TRACKS.filter(t => ["loading", "waiting"].includes(dlState(t).s)).length;
  return `${n} chapter${n === 1 ? "" : "s"} on this ${DEVICE}${n ? ` · ${fmtMB(dlUsed())}` : ""}${busy ? ` · ${busy} downloading` : ""}${HB.downloads === "full" ? ` · smart downloads ${DL.prefs.smart ? "on" : "off"}` : ""}`;
}
function hebSaved() { if (!NATIVE) return []; try { return JSON.parse(NATIVE.textList()).filter(f => /^he-\d\d-\d\d\.json$/.test(f.n)); } catch { return []; } }
const HEALL = { run: false, done: 0, total: 0, failed: 0 };
async function downloadAllHebrew() {
  if (HEALL.run) return;
  const have = new Set(hebSaved().map(f => f.n.slice(3, 8))), todo = TRACKS.filter(t => !have.has(t.id));
  Object.assign(HEALL, { run: true, done: 0, total: todo.length, failed: 0 }); dlPaint();
  const worker = async () => { while (todo.length && HEALL.run) {
    const t = todo.shift();
    try { await hebrewPosts(t); } catch { HEALL.failed++; if (!online()) { HEALL.run = false; break; } }
    HEALL.done++; if (HEALL.done % 5 === 0) dlPaint();
  } };
  await Promise.all([worker(), worker()]);
  const stopped = !online(); HEALL.run = false; dlPaint();
  toast(stopped ? "Stopped: you went offline. Tap again to carry on." : `Hebrew text saved${HEALL.failed ? ` (${HEALL.failed} chapters couldn't load)` : ""}`);
}
/* "Install Pearls": a slim, dismissible offer on a phone's browser only (install.js says when). The reading language picks the words. */
function installCard() { const l = langPref(); return window.PEARLS_INSTALL ? PEARLS_INSTALL.html(l === "both" || l === "side" ? "en" : l) : ""; }
window.addEventListener("pearls:install", () => { const h = location.hash.slice(1); if ((!h || h === "home") && window.scrollY < 80) vHome(); });
function offlineCard() {
  if (online()) return "";
  const n = NATIVE ? TRACKS.filter(isDownloaded).length : 0;
  return `<button class="panel offline" data-go="${NATIVE ? "downloads" : "books"}"><span class="offdot"></span><span><b>You're offline</b><br><span class="note">
    ${NATIVE ? `All English text reads offline${n ? `, and ${n} downloaded chapter${n > 1 ? "s" : ""} can play` : dlOn() ? `. Download ${HB.downloads === "full" ? "chapters" : "a chapter"} to listen without a connection` : ""}.` : "Chapters you've opened before may still read."}</span></span><span class="dur">›</span></button>`;
}
function vDownloads() {
  setTop("Downloads"); setTab("library");
  if (!NATIVE) { view.innerHTML = `<div class="view"><h1 class="hello">Downloads</h1><p class="note">The recordings stream from Yeshivat Har Bracha; they aren't downloaded. This is at Har Bracha's request, so that people still buy the books and recordings: <a href="${shopUrl()}" target="_blank" rel="noopener">Har Bracha's shop${hbNote("shop")}</a>.</p></div>`; return; }
  dlRefresh();
  const p = DL.prefs, have = TRACKS.filter(isDownloaded), busy = TRACKS.filter(t => ["loading", "waiting"].includes(dlState(t).s));
  const heb = hebSaved(), hebMB = heb.reduce((a, f) => a + f.s, 0), enN = TRACKS.filter(t => !heVol(t)).length, aiN = TRACKS.filter(t => heVol(t) && t.translated).length;
  const sizeOf = t => { const e = DL.idx[t.id]; return e ? dlNames(t, e.lang).reduce((a, n) => a + (DL.files.get(n) || 0), 0) : 0; };
  const tog = (k, title, note) => `<button class="opt" data-dlpref="${k}" aria-pressed="${!!p[k]}"><span class="radio ${p[k] ? "on" : ""}"></span><span style="flex:1;min-width:0"><b>${title}</b><br><span class="note">${note}</span></span></button>`;
  view.innerHTML = `<div class="view">
    <div><h1 class="hello">Downloads</h1>
      <p class="sub">${have.length} chapter${have.length === 1 ? "" : "s"} · ${fmtMB(dlUsed())} of audio${DL.free ? ` · ${fmtMB(DL.free)} free` : ""} · ${online() ? "online" : "<b>offline</b>"}</p></div>
    ${!DL.ok ? `<div class="panel note">This ${DEVICE}'s storage isn't available right now, so audio can't be downloaded.</div>` : ""}
    ${busy.length ? `<section><div class="sec-h"><h2>Downloading</h2><button class="more" data-act="dlcancel">Cancel all</button></div>
      <div class="list">${busy.map(t => trackRow(t, { why: dlLabel(t).text, end: `<button class="iconbtn" style="background:none" data-act="dlrm" data-id="${t.id}" aria-label="Cancel">${I.x}</button>` })).join("")}</div>
      ${p.wifiOnly && !DESKTOP && busy.some(t => dlState(t).s === "waiting") ? `<p class="note">Waiting downloads start on Wi-Fi. Turn off “Wi-Fi only” below to use mobile data.</p>` : ""}</section>` : ""}
    ${HB.downloads !== "full" ? `<section class="panel dlset"><div class="eyebrow">Listening offline</div>
      <p class="note" style="margin:0">${dlOn() ? `For a poor connection, you can keep one chapter's recordings on this ${DEVICE}: tap <b>Download</b> on a chapter. Downloading another chapter replaces it. Everything else streams.` : "The recordings stream from Yeshivat Har Bracha; they aren't downloaded."} This is at Har Bracha's request, so that people still buy the books and recordings: <a href="${shopUrl()}" target="_blank" rel="noopener">Har Bracha's shop${hbNote("shop")}</a>.</p>
      ${dlOn() && !DESKTOP ? tog("wifiOnly", "Wi-Fi only", "Downloads wait for Wi-Fi instead of using mobile data.") : ""}
    </section>` : `<section class="panel dlset"><div class="eyebrow">Smart downloads</div>
      ${tog("smart", "Download ahead", `Keeps the chapter you're on and the next ones in your queue on the ${DEVICE}, plus chapters you're partway through, so they play without a connection.`)}
      <div class="field"><label>Chapters ahead</label><div class="chips">${[1, 3, 5, 10].map(n => `<button class="chip ${p.ahead === n ? "on" : ""}" data-ahead="${n}">${n}</button>`).join("")}</div></div>
      ${tog("autoDelete", "Delete after listening", "Removes chapters that smart downloads fetched once you've heard them. Chapters you download yourself stay until you remove them.")}
      ${DESKTOP ? "" : tog("wifiOnly", "Wi-Fi only", "Downloads wait for Wi-Fi instead of using mobile data.")}
      <div class="field"><label>Storage limit for smart downloads</label><div class="chips">${[[500, "500 MB"], [1024, "1 GB"], [2048, "2 GB"], [5120, "5 GB"], [0, "No limit"]].map(([v, l]) => `<button class="chip ${p.limitMB === v ? "on" : ""}" data-limit="${v}">${l}</button>`).join("")}</div>
        <span class="note">When it's full, the oldest smart downloads make room, heard ones first. About ${fmtMB(8000 * 3600)} per hour of Hebrew audio, ${fmtMB(16000 * 3600)} of English.</span></div>
    </section>`}
    <section class="panel dlset"><div class="eyebrow">Reading offline</div>
      <p class="note" style="margin:0"><b>English:</b> all ${enN} chapters of the official translation and the ${aiN} AI-translated chapters are inside the app, so they read without a connection.</p>
      <p class="note" style="margin:0"><b>Hebrew:</b> ${heb.length} of ${TRACKS.length} chapters saved on this ${DEVICE}${heb.length ? ` (${fmtMB(hebMB)})` : ""}. A chapter's Hebrew is saved the first time it loads, and when you download its audio.</p>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        ${HEALL.run ? `<button class="btn line" data-act="dlhebstop">${DLI.wait}<span>Saving Hebrew ${HEALL.done}/${HEALL.total} · stop</span></button>`
          : heb.length < TRACKS.length ? `<button class="btn line" data-act="dlheb" ${online() ? "" : "disabled"}>${DLI.get}<span>Save all the Hebrew (~${fmtMB(Math.max(0, TRACKS.length - heb.length) * 60e3)})</span></button>` : `<span class="note">${DLI.done} All the Hebrew is saved.</span>`}
        ${heb.length ? `<button class="btn line" data-act="dlhebclear">Delete saved Hebrew</button>` : ""}</div>
    </section>
    <section><div class="sec-h"><h2>On this ${DEVICE}</h2>${have.length ? `<button class="more" data-act="playdl">Play all</button>` : ""}</div>
      ${have.length ? `<div class="list">${have.map(t => trackRow(t, { why: `${fmtMB(sizeOf(t))}${DL.idx[t.id].auto ? " · smart" : ""}`, end: `<button class="iconbtn" style="background:none" data-act="dlrm" data-id="${t.id}" aria-label="Remove download">${I.x}</button>` })).join("")}</div>
        <div style="display:flex;justify-content:flex-end"><button class="btn line" data-act="dlrmall">Delete all downloads</button></div>`
        : `<div class="panel empty"><div class="em-orb" aria-hidden="true">${I.plus}</div><span>${HB.downloads === "full" ? "Nothing downloaded yet. Tap <b>Download</b> on a chapter, or <b>Download all</b> on a book or playlist. With smart downloads on, what you're listening to downloads by itself." : dlOn() ? "Nothing downloaded yet. Tap <b>Download</b> on a chapter to keep it for listening offline." : "Nothing is downloaded: the recordings stream."}</span><button class="btn ghost" data-go="books">Browse the books</button></div>`}</section>
  </div>`;
  view.querySelectorAll("[data-dlpref]").forEach(b => b.onclick = () => { const k = b.dataset.dlpref; p[k] = !p[k]; saveDl(); b.querySelector(".radio").classList.toggle("on", p[k]); b.setAttribute("aria-pressed", !!p[k]);
    if (k === "wifiOnly") toast(p[k] ? "New downloads wait for Wi-Fi" : "Downloads may use mobile data"); smartSoon(300); });
  view.querySelectorAll("[data-ahead]").forEach(b => b.onclick = () => { p.ahead = +b.dataset.ahead; saveDl(); view.querySelectorAll("[data-ahead]").forEach(x => x.classList.toggle("on", x === b)); smartSoon(300); });
  view.querySelectorAll("[data-limit]").forEach(b => b.onclick = () => { p.limitMB = +b.dataset.limit; saveDl(); view.querySelectorAll("[data-limit]").forEach(x => x.classList.toggle("on", x === b)); smartSoon(300); });
}

/* ---------- sync: pick up where you stopped on any device ----------
   One saved copy per reader on pearls.pages.dev (functions/api/sync.js, KV). Who you are is the sign-in you already
   have: in a browser on pearls.pages.dev the Pearls pass cookie; in the Android and Apple apps a device token, which
   a signed-in browser hands over with a one-time code (Settings → Sync). The merge rules are pearls-sync-merge.js,
   shared with the server. Device-only things stay on the device: downloads, text size and the Meldar study record.
   `var`, not `let`: store.set() calls syncTouched() and may do so before this block has run. */
var SM = window.PearlsSyncMerge || null;
var SYNC_MAPS = ["plays", "read", "days", "measured"];
var syncAt = store.get("syncAt", {}), syncGone = store.get("syncGone", { read: {} });
var syncApplying = false, syncT = null, syncDue = 0, syncBusy = null, syncLastSent = "", syncPulledAt = 0;
/* The web edition's own addresses: pearls.pages.dev and its domain pearlsph.com (the same Pages project, so the same
   pass, sync store and report inbox). */
var PEARLS_WEB_HOST = /(^|\.)(pearls\.pages\.dev|pearlsph\.com)$/;
var SYNC = (() => {
  if (!FEATURES.sync || !SM || typeof fetch !== "function") return null;                                             // switched off: nothing leaves the device
  if (window.PEARLS_SYNC_MODE) return window.PEARLS_SYNC_MODE;                                                       // tests: {base, token}
  if (PEARLS_WEB_HOST.test(location.hostname)) return { base: "", token: false };                                    // the web edition: the pass cookie
  if (window.PearlsNative || location.protocol === "pearls:" || location.host === "appassets.androidplatform.net")
    return { base: store.get("syncBase", "https://pearls.pages.dev"), token: true };                                // the apps: a device token
  return null;                                                                                                       // elsewhere (the web artifact): no sync
})();
/* No name or email is kept on the device (Curió, 11 Dec 2026): drop what older versions saved. */
try { localStorage.removeItem("pearls:reportContact"); } catch {}
var syncInfo = store.get("syncInfo", { who: "", last: 0, err: "" });
if (syncInfo.who) { syncInfo.who = ""; try { localStorage.setItem("pearls:syncInfo", JSON.stringify(syncInfo)); } catch {} }
function syncTouched(k) {
  if (syncApplying || !SM) return;
  if (SM.WHOLE.includes(k)) { syncAt[k] = Date.now(); try { localStorage.setItem("pearls:syncAt", JSON.stringify(syncAt)); } catch {} }
  if (SM.WHOLE.includes(k) || SYNC_MAPS.includes(k)) syncSoon();
}
function syncGoneRead(id) { syncGone.read[id] = Date.now(); store.set("syncGone", syncGone); }
/* Once the site is public (SITE_PUBLIC), a browser can be on it with no pass at all. The sync API answers 401 to it;
   then sync stays off for the rest of the visit and Settings says so, instead of "You're signed in". */
var syncNoPass = false;
const syncOn = () => !!(SYNC && !syncNoPass && (!SYNC.token || store.get("syncToken", "")));
function localDoc() {
  const whole = {};
  for (const k of SM.WHOLE) { const v = store.get(k, undefined); if (v !== undefined) whole[k] = { at: syncAt[k] || 0, val: k === "prefs" ? { ...v, size: undefined } : v }; }
  return SM.merge({ plays: store.get("plays", {}), read: store.get("read", {}), days: store.get("days", {}), measured: store.get("measured", {}), gone: syncGone, whole }, {});
}
// Fold another copy into this device. Returns true if anything here changed.
function applyDoc(remote) {
  const mine = localDoc(), m = SM.merge(mine, remote);
  if (SM.same(m, mine)) return false;
  syncApplying = true;
  try {
    const t = cur(), playing = t && !audio.paused;
    const plays = m.plays; if (playing && state.plays[t.id]) plays[t.id] = state.plays[t.id];   // the chapter playing here is ahead by definition
    state.plays = plays; save.plays();
    state.read = m.read; save.read(); state.days = m.days; save.days(); state.measured = m.measured; save.measured();
    syncGone = m.gone; store.set("syncGone", syncGone);
    let qChanged = false, look = false;
    for (const k in m.whole) {
      const w = m.whole[k]; if (SM.same(mine.whole[k], w)) continue;
      let v = w.val; syncAt[k] = w.at;
      if (k === "prefs") { v = { ...state.prefs, ...v, size: state.prefs.size }; state.prefs = v; look = true; }
      else if (k === "likes") state.likes = new Set(v || []);
      else if (k === "lists") state.lists = Object.assign({ review: [], later: [] }, v);
      else if (k === "scheme") { if (SCHEMES[v]) setScheme(v); continue; }
      else if (k === "enWords") { setEnWords(v === true); continue; }
      else if (k === "audioLang") audioLang = v;
      else if (k === "speed") { state.speed = v; audio.playbackRate = v; }
      else if (k === "lastQueue") { state.lastQueue = v; qChanged = true; }
      else state[k] = v;
      store.set(k, v);
    }
    store.set("syncAt", syncAt);
    if (look) applyPrefs();
    // nothing has played on this device since it opened: get the player ready where the other device stopped
    if (qChanged && !playing && !(P.started)) { restoreQueue(); renderMini(); }
  } finally { syncApplying = false; }
  const h = location.hash.slice(1);
  if (!document.querySelector(".scrim") && !npEl && (!h || h === "library" || h === "progress")) { const y = window.scrollY; render(); window.scrollTo(0, y); }
  return true;
}
function syncHeaders() {
  const h = { "Content-Type": "application/json" };
  if (SYNC && SYNC.token) h.Authorization = "Bearer " + store.get("syncToken", "");
  return h;
}
function syncNote(r) { syncInfo = { ...syncInfo, ...r }; store.set("syncInfo", syncInfo); const n = document.querySelector("[data-syncnote]"); if (n) n.textContent = syncStatus(); }
async function syncCall(method, doc, keepalive) {
  const r = await fetch(SYNC.base + "/api/sync", { method, headers: syncHeaders(), credentials: SYNC.token ? "omit" : "same-origin",
    body: doc ? JSON.stringify({ doc }) : undefined, keepalive: !!keepalive, cache: "no-store" });
  if (r.status === 401) {
    if (SYNC.token) { store.set("syncToken", ""); toast("This device was unlinked from sync"); }
    else { syncNoPass = true; clearTimeout(syncT); syncT = null; const f = document.querySelector("[data-sync]"); if (f) f.outerHTML = syncField(); }
    syncNote({ err: "Not signed in" }); return null;
  }
  if (!r.ok) { syncNote({ err: `Sync failed (${r.status})` }); return null; }
  const j = await r.json(); syncNote({ who: "", last: Date.now(), err: "" }); return j;
}
function syncSoon(ms) {
  if (!syncOn() || syncApplying) return;
  if (ms == null) ms = audio && !audio.paused ? 120000 : 5000;   // while listening the position changes every second; send it every 2 minutes
  const due = Date.now() + ms;
  if (syncT && syncDue <= due) return;
  clearTimeout(syncT); syncDue = due; syncT = setTimeout(() => { syncT = null; syncNow(); }, ms);
}
async function syncNow(keepalive) {
  if (!syncOn()) return false;
  if (syncBusy) return syncBusy;
  clearTimeout(syncT); syncT = null;
  syncBusy = (async () => {
    try {
      const doc = localDoc(), body = JSON.stringify(doc);
      if (body === syncLastSent && Date.now() - syncPulledAt < 60000) return true;
      if (keepalive && body.length > 60000) keepalive = false;   // the browser won't keep a bigger request alive
      const j = await syncCall("POST", doc, keepalive);
      if (!j) return false;
      applyDoc(j.doc); syncLastSent = JSON.stringify(localDoc()); syncPulledAt = Date.now();
      return true;
    } catch { syncNote({ err: "Offline: will sync later" }); return false; }
    finally { syncBusy = null; }
  })();
  return syncBusy;
}
async function syncPull() {
  if (!syncOn()) return false;
  try { const j = await syncCall("GET"); if (!j) return false; syncPulledAt = Date.now(); const ch = applyDoc(j.doc); syncSoon(1500); return ch; }
  catch { syncNote({ err: "Offline: will sync later" }); return false; }
}
function syncStart() {
  if (!SYNC) return;
  audio.addEventListener("play", () => { P.started = true; });
  audio.addEventListener("pause", () => syncSoon(3000));
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) syncNow(true); else if (Date.now() - syncPulledAt > 30000) syncPull();
  });
  window.addEventListener("pagehide", () => syncNow(true));
  window.addEventListener("online", () => syncPull());
  setTimeout(syncPull, 800);
}
function syncStatus() {
  if (!syncOn()) return "";
  if (syncInfo.err) return syncInfo.err;
  if (!syncInfo.last) return "Not synced yet";
  const m = Math.round((Date.now() - syncInfo.last) / 60000);
  return m < 1 ? "Synced just now" : m < 60 ? `Synced ${m} min ago` : `Synced ${new Date(syncInfo.last).toLocaleString()}`;
}
/* The section you're reading is the one whose heading has passed the top third of the screen. */
var readTimer = null;
window.addEventListener("scroll", () => {
  if (!location.hash.startsWith("#ch-")) return;
  clearTimeout(readTimer);
  readTimer = setTimeout(() => {
    const id = location.hash.slice(4), r = $("#reader"); if (!BYID[id] || !r) return;
    let sec = 0; for (const s of r.querySelectorAll("section[id^='sec-']")) if (s.getBoundingClientRect().top < innerHeight / 3) sec = +s.id.slice(4);
    const ed = edShown(BYID[id]);
    if (!sec || (state.where && state.where.id === id && state.where.sec === sec && (state.where.ed || ed) === ed)) return;
    state.where = { id, sec, ed, at: Date.now() }; store.set("where", state.where); noteOpened(id, sec);
  }, 700);
}, { passive: true });
var pendingSec = null;
function jumpPending(t) {
  decorateSections(t);
  if (!pendingSec || pendingSec.id !== t.id) return;
  const el = document.getElementById(`sec-${pendingSec.sec}`), frac = pendingSec.frac || 0; pendingSec = null;
  if (el) setTimeout(() => { el.scrollIntoView(); if (frac) { const r = el.getBoundingClientRect(); scrollBy(0, r.top + frac * r.height - 80); } }, 50);
}
/* Pearls kept. Finishing a section, by reading to its end or hearing it through, keeps a pearl: a sentence of that
   section, word for word, with its credit. It is the check mark, and the "Read" page lists them by day, so it doubles as
   history. Kept on this device only (sync is off); nothing is counted against you, there is no streak and no score. */
const WPM = 230;
const pearlKey = (id, sec) => `${id}:${sec}`;
const pearlCount = () => Object.keys(state.pearls).length;
const PEARL_SVG = on => `<svg class="pearlic ${on ? "on" : ""}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="${on ? 9 : 8}"${on ? "" : ` fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2.5 3"`}/>${on ? `<path class="glint" d="M8 9.5a4.5 4.5 0 0 1 3-3" fill="none" stroke-width="1.8" stroke-linecap="round"/>` : ""}</svg>`;
function secBody(sec) { return sec && sec.querySelector(":scope > .en-body, :scope > .ai-sec"); }
function pearlSentence(body) {   // the first plain sentence of 60–170 characters, footnote marks left out; else the first one
  if (!body) return "";
  const all = [];
  for (const p of body.querySelectorAll(":scope > p, :scope > ul > li, :scope > ol > li")) {
    const c = p.cloneNode(true); c.querySelectorAll("sup,.fn,.footnotes,script,style").forEach(e => e.remove());
    const txt = c.textContent.replace(/\s+/g, " ").trim(); if (!txt) continue;
    for (const m of txt.split(/(?<=[.!?…]["”’)\]]?)\s+(?=["“‘'(\p{Lu}])/u)) { const x = m.trim(); if (x) all.push(x); }
  }
  return all.find(x => x.length >= 60 && x.length <= 170 && !/^\d/.test(x)) || (all[0] && all[0].length <= 220 ? all[0] : "");
}
function pearlFor(t, sec) {   // fill in the sentence from the open chapter when the pearl was kept by listening
  const p = state.pearls[pearlKey(t.id, sec)]; if (!p || p.s) return p;
  const el = location.hash === `#ch-${t.id}` && document.getElementById(`sec-${sec}`), body = secBody(el);
  if (body) { p.s = pearlSentence(body); p.k = body.classList.contains("ai-sec") ? "a" : "o"; if (p.s) save.pearls(); }
  return p;
}
function keepPearl(t, sec, how) {
  if (!t || !sec) return false;
  const k = pearlKey(t.id, sec); if (state.pearls[k]) return false;
  state.pearls[k] = { at: Date.now(), how }; pearlFor(t, sec); save.pearls(); logDay(0, null);
  const el = document.getElementById(`sec-${sec}`);
  if (el && location.hash === `#ch-${t.id}`) { paintPearl(t, el); const m = el.querySelector(".secpearl"); if (m) { m.classList.add("just"); setTimeout(() => m.classList.remove("just"), 1400); } }
  if (how === "read") toast(`Section ${sec} of ${nSections(t)} done. A sentence from it is saved with what you've read.`);
  return true;
}
/* condition 1 for a kept sentence: where it is from, who wrote it, AI when it is our translation, and the link back */
const pearlAI = (t, p) => !!p && (p.k === "a" || (!p.k && kindOf(t) !== "official"));
function pearlCite(t, sec, p) {
  return `<div class="sp-cite"><i>Peninei Halakha</i>, ${esc(R(t.vol.short || t.vol.title))} ${t.n}:${sec} · <span>Rabbi Eliezer Melamed, Yeshivat Har Bracha</span>${pearlAI(t, p) ? ` <span class="aitag sm">AI translation</span>` : ""} · <a href="${phPage(t, sec, pearlAI(t, p) ? "he" : phLangOf(t))}" target="_blank" rel="noopener">ph.yhb.org.il ↗</a></div>`;
}
function paintPearl(t, el) {
  const sec = +el.id.slice(4), n = nSections(t), p = pearlFor(t, sec), m = el.querySelector(":scope > .secpearl"); if (!m) return;

  m.classList.toggle("kept", !!p);
  /* Curió, 20 Dec 2026: the sentence quoted here, right under the text it came from, read as something he had kept by
     hand. The card now only says the section is done and where its sentence went; the sentence shows on the Read page. */
  m.innerHTML = p
    ? `<div class="sp-row">${PEARL_SVG(true)}<span><b>Section ${sec} of ${n} done</b>${p.how === "heard" ? ` · <span>you listened to it</span>` : ""}<br><a class="sp-go" href="#read">A sentence from it is saved with what you've read</a></span></div>`
    : `<div class="sp-row">${PEARL_SVG(false)}<span>Section ${sec} of ${n}</span></div>`;
}
let pearlIO = null;
function decorateSections(t) {
  const r = $("#reader"); if (!r) return;
  if (pearlIO) pearlIO.disconnect();
  const seen = new Map();   // section -> when its start came into view
  const need = el => { const body = secBody(el), w = body ? (body.textContent.match(/\S+/g) || []).length : 0; return Math.min(60, Math.max(8, w / WPM * 60 * .3)) * 1000; };
  const tryKeep = el => {
    const at = seen.get(el); if (at == null || !el._end) return;
    const left = need(el) - (Date.now() - at);
    if (left <= 0) keepPearl(t, +el.id.slice(4), "read");
    else { clearTimeout(el._pt); el._pt = setTimeout(() => el._end && tryKeep(el), left + 50); }
  };
  pearlIO = "IntersectionObserver" in window ? new IntersectionObserver(es => es.forEach(e => {
    const el = e.target.closest("section"); if (!el) return;
    if (e.target.matches("h3")) { if (e.isIntersecting && !seen.has(el)) seen.set(el, Date.now()); }
    else { el._end = e.isIntersecting; if (el._end) { if (!seen.has(el)) seen.set(el, Date.now()); tryKeep(el); } }
  }), { threshold: .6 }) : null;
  r.querySelectorAll("section[id^='sec-']").forEach(el => {
    const body = secBody(el), h3 = body && body.querySelector(":scope > h3"); if (!body) return;
    if (h3 && !h3.querySelector(".secmin")) {
      const c = body.cloneNode(true); c.querySelectorAll(".footnotes,.fn,sup,h3").forEach(e => e.remove());
      const min = Math.max(1, Math.round((c.textContent.match(/\S+/g) || []).length / WPM));
      const l = (body.getAttribute("lang") || "en").slice(0, 2), say = { es: `Unos ${min} min`, pt: `Cerca de ${min} min`, fr: `Environ ${min} min` }[l] || `About ${min} min`;
      h3.insertAdjacentHTML("beforeend", `<span class="secmin" lang="${say.startsWith("About") ? "en" : l}">${say}</span>`);
    }
    if (!el.querySelector(":scope > .secpearl")) el.insertAdjacentHTML("beforeend", `<div class="secpearl" lang="en"></div>`);
    paintPearl(t, el);
    if (pearlIO && !state.pearls[pearlKey(t.id, +el.id.slice(4))]) { if (h3) pearlIO.observe(h3); pearlIO.observe(el.querySelector(":scope > .secpearl")); }
  });
}
function vRead() {
  setTop("Read"); setTab("library");
  const byDay = new Map();
  Object.entries(state.pearls).map(([k, p]) => { const i = k.lastIndexOf(":"); return { id: k.slice(0, i), sec: +k.slice(i + 1), ...p }; })
    .filter(x => BYID[x.id]).sort((a, b) => b.at - a.at)
    .forEach(x => { const d = dayKey(new Date(x.at)); if (!byDay.has(d)) byDay.set(d, new Map()); const ch = byDay.get(d); if (!ch.has(x.id)) ch.set(x.id, []); ch.get(x.id).push(x); });
  const today = dayKey(), yday = dayKey(new Date(Date.now() - 864e5));
  const dayName = d => d === today ? "Today" : d === yday ? "Yesterday" : new Date(d + "T12:00").toLocaleDateString(uiLoc(), { weekday: "long", day: "numeric", month: "long" });
  const days = [...byDay].map(([d, chs]) => `<section><div class="sec-h"><h2>${dayName(d)}</h2></div>${[...chs].map(([id, xs]) => {
    const t = BYID[id], n = nSections(t), kept = new Set(Object.keys(state.pearls).filter(k => k.startsWith(id + ":")).map(k => +k.slice(id.length + 1)));
    return `<div class="panel readch"><button class="readhead" data-go="ch-${id}"><span class="t">${esc(R(t.title))}</span><span class="m">${esc(R(t.vol.short || t.vol.title))} ${t.n} · ${kept.size} of ${n} sections</span></button>
      <div class="readdots" aria-label="${kept.size} of ${n} sections kept">${Array.from({ length: n }, (_, i) => `<span class="${kept.has(i + 1) ? "on" : ""}"></span>`).join("")}</div>
      ${xs.sort((a, b) => a.sec - b.sec).map(x => `<div class="readitem"><button class="readsec" data-act="gosec" data-id="${id}" data-sec="${x.sec}">${PEARL_SVG(true)}<span><span class="t">${x.sec}. ${esc(secTitle(t, x.sec - 1) || `Section ${x.sec}`)}</span>${x.s ? `<span class="q">“${esc(x.s)}”</span>` : ""}<span class="m">${x.how === "heard" ? "Heard" : "Read"} ${new Date(x.at).toLocaleTimeString(uiTime(), { hour: "numeric", minute: "2-digit" })}</span></span></button>${x.s ? pearlCite(t, x.sec, x) : ""}</div>`).join("")}</div>`;
  }).join("")}</section>`).join("");
  view.innerHTML = `<div class="view">
    <div><h1 class="hello">Read</h1><p class="note" style="margin:6px 0 0">When you finish a section, by reading or listening to the end, Pearls keeps one sentence from it here, in Rabbi Melamed's words. These sentences stay on this device.</p></div>
    ${days || `<section class="panel"><p class="note" style="margin:0">Nothing here yet. Finish a section and a sentence from it appears here.</p><div class="row"><button class="btn gold" data-go="books">${I.read}Find something to read</button></div></section>`}
  </div>`;
}
/* Move your Pearls by file (Curió, 13 Dec 2026): with sync off, a reader carries their progress themselves. Export writes
   one file (the same document sync would send, plus the pearls kept); Import merges a file into this device with sync's
   own merge rules, so importing on each device in turn leaves both the same, and importing twice changes nothing.
   Nothing goes to a server: the file stays wherever the reader puts it. */
/* Where a file can be saved and opened (16 Dec 2026 audit): the website and the Windows app do both. The Android app
   has no file picker or download handler yet, nor does the Mac app, so the block is left out there rather than offering
   buttons that do nothing; the iPhone/iPad app keeps it where the system share sheet takes a file (import uses iOS's
   own picker). */
function transferWorks() {
  const shell = window.PEARLS_SHELL;
  if (!window.PearlsNative || shell === "windows") return true;
  if (shell === "ios" || shell === "ipad") {
    try { return !!(navigator.canShare && typeof File === "function" && navigator.canShare({ files: [new File(["{}"], "p.json", { type: "application/json" })] })); }
    catch { return false; }
  }
  return false;
}
function transferField() {
  if (!SM || !transferWorks()) return "";
  return `<div class="field" data-xfer><label>Move your Pearls to another device</label>
    <span class="note">Save a file with where you are, what you've finished, your lists, playlists, saved passages, pearls and settings. Open it on another device to add it in. Nothing goes online.</span>
    <div class="row" style="margin-top:8px"><button class="btn line" data-xexport>${I.share}Export file</button><button class="btn line" data-ximportbtn>${I.plus}Import file</button><input type="file" accept=".json,application/json" data-ximport hidden></div></div>`;
}
function exportDoc() {
  /* each kept sentence goes out with its credit and link back (Har Bracha's condition 1); import reads only at/how/s/k */
  const pearls = {};
  for (const [k, p] of Object.entries(state.pearls)) {
    const i = k.lastIndexOf(":"), t = BYID[k.slice(0, i)], sec = +k.slice(i + 1);
    pearls[k] = t && p.s ? { ...p, from: `${shareCredit(t, sec)}${pearlAI(t, p) ? ` ${uiT("(AI translation)")}` : ""} · ${phPage(t, sec, pearlAI(t, p) ? "he" : phLangOf(t))}` } : p;
  }
  return { app: "pearls", kind: "progress", v: 1, exported: new Date().toISOString(), doc: localDoc(), pearls,
    credit: uiT("Kept sentences are from Peninei Halakha by Rabbi Eliezer Melamed, Yeshivat Har Bracha (ph.yhb.org.il), CC BY 4.0.") };
}
async function exportFile() {
  const name = `pearls-${dayKey()}.json`, text = JSON.stringify(exportDoc());
  const N = window.PearlsNative;
  try {
    const f = typeof File === "function" ? new File([text], name, { type: "application/json" }) : null;
    if (f && navigator.canShare && navigator.canShare({ files: [f] }) && (N || /iPhone|iPad|Android/.test(navigator.userAgent))) { await navigator.share({ files: [f], title: "Pearls" }); return toast("Exported"); }
  } catch (e) { if (e && e.name === "AbortError") return; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "application/json" })); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  toast(`Saved ${name}`);
}
function importText(text) {
  let d; try { d = JSON.parse(text); } catch { toast("That file isn't a Pearls export."); return false; }
  if (!d || d.app !== "pearls" || d.kind !== "progress" || !d.doc) { toast("That file isn't a Pearls export."); return false; }
  const before = Object.keys(state.pearls).length;
  let changed = applyDoc(d.doc);
  for (const [k, p] of Object.entries(d.pearls || {})) {   // pearls: a union; the earlier one is kept
    if (!p || typeof p.at !== "number") continue;
    const mine = state.pearls[k]; if (!mine || p.at < mine.at) { state.pearls[k] = { at: p.at, how: p.how === "heard" ? "heard" : "read", s: typeof p.s === "string" ? p.s.slice(0, 400) : (mine && mine.s) || "", k: p.k === "a" ? "a" : "o" }; changed = true; }
  }
  save.pearls();
  const added = Object.keys(state.pearls).length - before;
  toast(changed ? `Merged${added ? ` · ${added} pearl${added > 1 ? "s" : ""} added` : ""}` : "Already up to date");
  return true;
}
/* Settings → Sync */
function syncField() {
  if (!SYNC) return "";
  const linked = syncOn();
  if (!SYNC.token && syncNoPass) return `<div class="field" data-sync><label>Sync across devices</label>
    <span class="note">Sync is for invited readers for now. Everything you do in Pearls is kept in this browser.</span></div>`;
  return `<div class="field" data-sync><label>Sync across devices</label>${SYNC.token ? (linked
    ? `<span class="note">This device keeps its place in sync with your Pearls on every other device: where you stopped reading and listening, finished chapters, lists, playlists, saved passages and settings. <span data-syncnote>${esc(syncStatus())}</span></span>
       <div class="chips"><button class="chip" data-syncnow>Sync now</button><button class="chip" data-syncunlink>Unlink this device</button></div>`
    : `<span class="note">Pick up where you stopped on any device. On a computer or phone browser, sign in at <b>pearls.pages.dev</b>, open Settings → Sync and tap <b>Link the app</b>. Type the code it shows here.</span>
       <div style="display:flex;gap:8px"><input id="syncCode" maxlength="9" autocapitalize="characters" autocomplete="off" placeholder="ABCD-EFGH" style="flex:1"><button class="btn gold" data-synclink>Link</button></div>`)
    : `<span class="note">You're signed in, so Pearls keeps your place on every browser you sign in on: where you stopped reading and listening, finished chapters, lists, playlists, saved passages and settings. <span data-syncnote>${esc(syncStatus())}</span></span>
       <div class="chips"><button class="chip" data-syncnow>Sync now</button><button class="chip" data-synccode>Link the Android or Apple app</button></div>
       <div data-syncdevs></div>`}</div>`;
}
function syncWire(s) {
  const q = sel => s.querySelector(sel);
  if (q("[data-syncnow]")) q("[data-syncnow]").onclick = async () => { toast("Syncing…"); toast(await syncNow() ? "Synced" : syncInfo.err || "Couldn't sync"); };
  if (q("[data-synclink]")) q("[data-synclink]").onclick = async () => {
    const code = q("#syncCode").value.trim(); if (!code) return;
    try {
      const r = await fetch(SYNC.base + "/api/claim", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "omit",
        body: JSON.stringify({ code, device: location.protocol === "pearls:" ? (window.PEARLS_SHELL === "ipad" ? "iPad app" : window.PEARLS_SHELL === "mac" ? "Mac app" : "iPhone app") : window.PEARLS_SHELL === "windows" ? "Windows app" : window.PearlsNative ? "Android app" : "Pearls app" }) });
      const j = await r.json();
      if (!r.ok) { toast(j.error || "That code didn't work"); return; }
      store.set("syncToken", j.token); syncNote({ who: "", err: "" });
      await syncPull(); await syncNow();
      toast("Linked: this device now syncs"); s.remove(); settingsDialog();
    } catch { toast("Couldn't reach pearls.pages.dev. Check the connection."); }
  };
  if (q("[data-syncunlink]")) q("[data-syncunlink]").onclick = async () => {
    try { await fetch(SYNC.base + "/api/devices", { method: "POST", headers: syncHeaders(), credentials: "omit", body: JSON.stringify({ remove: "self" }) }); } catch {}
    store.set("syncToken", ""); syncNote({ who: "", last: 0, err: "" }); toast("Unlinked. Your progress stays on this device."); s.remove(); settingsDialog();
  };
  if (q("[data-synccode]")) q("[data-synccode]").onclick = async () => {
    try {
      const r = await fetch("/api/link", { method: "POST", headers: { "Content-Type": "application/json" } }), j = await r.json();
      if (!r.ok) { toast(j.error || "Couldn't make a code"); return; }
      dialog(`<h3>Link the app</h3><p class="note">In the Pearls app on your phone, iPad or PC, open Settings → Sync across devices and type this code. It works once, for ${j.minutes} minutes.</p>
        <p style="font:600 30px/1.2 ui-monospace,monospace;letter-spacing:.08em;text-align:center;margin:8px 0">${esc(j.code)}</p>
        <div style="display:flex;justify-content:flex-end"><button class="btn gold" data-ok>Done</button></div>`, (d, close) => { d.querySelector("[data-ok]").onclick = () => { close(); syncDevices(s); }; });
    } catch { toast("Couldn't reach the server"); }
  };
  if (q("[data-syncdevs]")) syncDevices(s);
}
async function syncDevices(s) {
  const box = s.querySelector("[data-syncdevs]"); if (!box) return;
  try {
    const r = await fetch("/api/devices"), j = await r.json(); if (!r.ok) return;
    box.innerHTML = j.devices.length ? `<span class="note">Linked apps:</span>${j.devices.map(d => `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:4px 0">
      <span class="note"><b>${esc(d.name)}</b> · linked ${new Date(d.made).toLocaleDateString(uiLoc())}${d.last ? `, last synced ${new Date(d.last).toLocaleDateString(uiLoc())}` : ""}</span>
      <button class="chip" data-unlinkdev="${esc(d.id)}">Unlink</button></div>`).join("")}` : "";
    box.querySelectorAll("[data-unlinkdev]").forEach(b => b.onclick = async () => {
      await fetch("/api/devices", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ remove: b.dataset.unlinkdev }) });
      syncDevices(s);
    });
  } catch {}
}

/* ---------- Settings ---------- */
/* Settings come in five categories shown as tabs in a row across the top (Curió 15 Dec: horizontal, not stacked), one
   category at a time, so the page stays short. Reading comfort is first. The last tab chosen is kept per device
   (prefs.setTab). Tabs follow the WAI-ARIA tabs pattern: arrows, Home and End move between them. */
const SG_TABS = [["comfort", "Comfort"], ["look", "Look"], ["lang", "Language"], ["listen", "Listening"], ["more", "More"]];
const sgCur = () => SG_TABS.some(([k]) => k === state.prefs.setTab) ? state.prefs.setTab : "comfort";
const sgTabs = () => `<div class="sgtabs" role="tablist" aria-label="Settings categories">${SG_TABS.map(([k, l]) => `<button class="sgtab" role="tab" id="sgt-${k}" data-sgtab="${k}" aria-controls="sg-${k}" aria-selected="${k === sgCur()}" tabindex="${k === sgCur() ? 0 : -1}">${l}</button>`).join("")}</div>`;
const sg = k => `<section class="sgroup" role="tabpanel" id="sg-${k}" aria-labelledby="sgt-${k}" data-sg="${k}" tabindex="0"${k === sgCur() ? "" : " hidden"}><div class="sgbody">`;
/* One sentence about the language chosen, written in that language (Curió: the old note listed every language). */
const LANG_NOTE = {
  en: "Reads the English translation and plays Har Bracha's English recording, or the AI voice where there is none.",
  he: "קוראים את המקור של הרב מלמד ושומעים את ההקלטה בעברית.",
  both: "Shows the Hebrew under each section of the language you pick below. You listen in that language.",
  side: "Shows the Hebrew beside the language you pick below. You listen in that language.",
  es: "Lee la traducción de Har Bracha donde la hay; si no, una traducción con IA. Se escucha con una voz de IA en español, que se descarga una vez.",
  pt: "Uma tradução por IA, feita a partir do hebraico. Você ouve com uma voz de IA em português, baixada uma só vez.",
  fr: "Lit la traduction de Har Bracha quand elle existe ; sinon une traduction par IA. L’écoute se fait avec une voix IA en français, à télécharger une seule fois."
};
const langNote = () => LANG_NOTE[langPref()] || LANG_NOTE.en;
const langNoteAttr = () => { const l = LANG_NOTE[langPref()] ? langPref() : "en"; return l === "he" ? 'lang="he" dir="rtl"' : `lang="${["both", "side"].includes(l) ? "en" : l}"`; };
/* Settings → Listening: the options added with the sleep timer ideas (17 Dec 2026). */
function lxChips(key, opts, cur) { return `<div class="chips">${opts.map(([v, l]) => `<button class="chip ${String(cur) === String(v) ? "on" : ""}" data-lx="${key}" data-v="${v}" aria-pressed="${String(cur) === String(v)}">${l}</button>`).join("")}</div>`; }
function lxOpt(key, on, title, note) { return `<button class="opt" data-lxo="${key}" aria-pressed="${on}"><span class="radio ${on ? "on" : ""}"></span><span style="flex:1"><b>${title}</b><br><span class="note">${note}</span></span></button>`; }
function listenExtrasHTML() {
  const p = state.prefs, bed = p.bedtime || {}, sun = +p.sunStop || 0;
  return `<div class="field"><label>Skip back</label>${lxChips("skipBack", [5, 10, 15, 30].map(n => [n, `${n} s`]), skipB())}</div>
    <div class="field"><label>Skip forward</label>${lxChips("skipFwd", [10, 15, 30, 45].map(n => [n, `${n} s`]), skipF())}</div>
    ${lxOpt("backAfterPause", p.backAfterPause !== false, "Step back a little when you resume", "After a pause, Play starts 3 seconds back, or 10 seconds back after a minute or more, so you pick up the thread.")}
    <div class="field"><label>Between sections</label>${lxChips("between", BETWEEN, betweenMode())}
      <span class="note">So you can tell, with your eyes closed, that a new section has begun.</span></div>
    ${lxOpt("evenVol", !!p.evenVol, "Even volume", "Brings loud recordings down to the level of quieter ones. Works on Har Bracha's recordings; the recording itself is not changed.")}
    ${lxOpt("shortPause", !!p.shortPause, "Shorter pauses", "Passes through long silences in the recordings more quickly. The words themselves play at your chosen speed.")}
    ${lxOpt("bedtime", !!bed.on, "Bedtime sleep timer", "From the time you choose until 5 in the morning, the first Play starts the sleep timer by itself.")}
    ${touchy() && typeof DeviceMotionEvent !== "undefined" ? lxOpt("shake", p.shake !== false, "Shake for more time", `When “Still listening?” shows, shaking this ${DEVICE} gives ${EXTEND_MIN} more minutes. Turn it off if a bump in bed could set it off.`) : ""}
    <div class="field lx-bed"${bed.on ? "" : " hidden"}><label for="lxBedAt">Starts at</label><input type="time" id="lxBedAt" value="${esc(bed.at || "22:00")}">
      ${lxChips("bedM", BED_OPTS, bed.m || "30")}</div>
    ${FEATURES.sunStop ? sunFieldHTML() : ""}`;
}
const sunChipLabel = n => n === 60 ? "An hour" : n + " minutes";
const sunSummary = () => { const n = +state.prefs.sunStop || 0; return n ? (n === 60 ? "An hour" : n + " minutes") + " before sunset" + (SUN.loc ? " · " + cityName(SUN.loc) : "") : ""; };
function sunPaint() { document.querySelectorAll("[data-sunsum]").forEach(b => { b.textContent = sunSummary(); const row = b.closest(".lx-sunsum"); if (row) row.hidden = !(+state.prefs.sunStop); });
  document.querySelectorAll("[data-sunon]").forEach(b => { const on = !!(+state.prefs.sunStop); b.setAttribute("aria-pressed", on); b.querySelector(".radio").classList.toggle("on", on); }); }
function sunFieldHTML() {
  const on = !!(+state.prefs.sunStop);
  return `<button class="opt" data-sunon aria-pressed="${on}"><span class="radio ${on ? "on" : ""}"></span><span style="flex:1"><b>On Fridays, stop before sunset</b></span></button>
    <button class="opt lx-sunsum" data-sunsheet${on ? "" : " hidden"}><span style="flex:1"><b data-sunsum>${esc(sunSummary())}</b></span><span aria-hidden="true">›</span></button>`;
}
function sunNextLine(s) {
  const el = $("[data-sunnext]", s); if (!el || !SUN.loc) return;
  const m = +state.prefs.sunStop || 0; if (!m) return;
  sunsetNextFriday().then(at => { if (!at) { el.textContent = "The sun does not set there on that Friday."; return; }
    const stop = at - m * 60000; el.textContent = `Next Friday: pauses at ${hhmm(stop, SUN.loc.z)}, sunset ${hhmm(at, SUN.loc.z)}`; }).catch(() => { el.textContent = ""; });
}
function sunSet(n, s, btn) {
  const p = state.prefs; p.sunStop = n; if (n) p.sunLast = n; save.prefs();
  if (s) s.querySelectorAll('[data-lx="sunStop"]').forEach(x => { const on = btn ? x === btn : (SUN_MIN.includes(n) ? +x.dataset.v === n : x.dataset.v === "other"); x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); });
  sunPaint(); if (s) sunNextLine(s);
}
/* The Friday stop's own sheet: minutes and city, kept out of Settings so that page stays short. */
function sunSheet() {
  if (document.getElementById("sunSheet")) return;
  const n = +state.prefs.sunStop || 18, other = !SUN_MIN.includes(n);
  dialog(`<div id="sunSheet"><h3>On Fridays, stop before sunset</h3>
    <div class="field"><label>Minutes before sunset</label>
      ${lxChips("sunStop", SUN_MIN.map(m => [m, sunChipLabel(m)]).concat([["other", "Other"]]), other ? "other" : n)}
      <div class="lx-sunother"${other ? "" : " hidden"}><label for="lxSunMin">Minutes before sunset</label><input type="number" inputmode="numeric" id="lxSunMin" min="${SUN_LO}" max="${SUN_HI}" value="${other ? n : ""}" placeholder="${SUN_LO}–${SUN_HI}"></div></div>
    <div class="field"><label>City</label>
      <button class="opt" data-lxcity><span style="flex:1"><b>${SUN.loc ? esc(cityLabel(SUN.loc)) : "Choose a city"}</b><br><span class="note" data-sunnext></span></span></button></div>
    <div style="display:flex;justify-content:flex-end;margin-top:10px"><button class="btn line" data-x>Close</button></div></div>`, (s, close) => {
    s.querySelectorAll('[data-lx="sunStop"]').forEach(b => b.onclick = () => {
      const v = b.dataset.v;
      if (v === "other") { $(".lx-sunother", s).hidden = false; s.querySelectorAll('[data-lx="sunStop"]').forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); }); $("#lxSunMin", s).focus(); return; }
      $(".lx-sunother", s).hidden = true; sunSet(+v, s, b);
    });
    const smin = $("#lxSunMin", s);
    smin.onchange = () => { const m = Math.round(+smin.value); if (!(m >= SUN_LO && m <= SUN_HI)) { toast(`Type a number from ${SUN_LO} to ${SUN_HI}.`); return; } sunSet(m, s, null); };
    const cb = $("[data-lxcity]", s), pick = () => cityDialog(() => { $("b", cb).textContent = cityLabel(SUN.loc); sunPaint(); sunNextLine(s); });
    cb.onclick = pick; $("[data-x]", s).onclick = close; sunNextLine(s);
    if (!SUN.loc) pick();
  });
}
function wireListenExtras(s) {
  const p = state.prefs;
  const mark = (key, b) => s.querySelectorAll(`[data-lx="${key}"]`).forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); });
  s.querySelectorAll("[data-lx]").forEach(b => b.onclick = () => {
    const k = b.dataset.lx, v = b.dataset.v;
    if (k === "skipBack" || k === "skipFwd") { p[k] = +v; save.prefs(); mark(k, b); renderMini(); syncNP(true); return; }
    if (k === "between") { p.between = v; save.prefs(); mark(k, b); if (v !== "off") { actxWarm(); chime(); } return; }
    if (k === "bedM") { p.bedtime = { ...(p.bedtime || {}), m: v }; save.prefs(); mark(k, b); return; }
  });
  const son = $("[data-sunon]", s);
  if (son) son.onclick = () => { const was = +p.sunStop || 0; if (was) { p.sunLast = was; p.sunStop = 0; save.prefs(); sunPaint(); } else { sunSet(+p.sunLast || 18, null, null); sunSheet(); } };
  const ssh = $("[data-sunsheet]", s); if (ssh) ssh.onclick = sunSheet;
  s.querySelectorAll("[data-lxo]").forEach(b => b.onclick = () => {
    const k = b.dataset.lxo; let on;
    if (k === "backAfterPause") { on = p.backAfterPause === false; p.backAfterPause = on; }
    else if (k === "shake") { on = p.shake === false; p.shake = on; }
    else if (k === "bedtime") { on = !(p.bedtime && p.bedtime.on); p.bedtime = { at: "22:00", m: "30", ...(p.bedtime || {}), on }; const f = $(".lx-bed", s); if (f) f.hidden = !on; }
    else { on = !p[k]; p[k] = on; levelWant(); }
    save.prefs(); b.querySelector(".radio").classList.toggle("on", on); b.setAttribute("aria-pressed", on);
  });
  const at = $("#lxBedAt", s); if (at) at.onchange = () => { p.bedtime = { ...(p.bedtime || {}), at: at.value || "22:00" }; save.prefs(); };
}
function settingsDialog() {
  dialog(`<h3>Settings</h3>
    ${sgTabs()}
    ${sg("comfort")}
    <div class="field"><label>Text size</label><div class="chips">${[[0.9, "Small"], [1, "Normal"], [1.15, "Large"], [1.3, "Larger"]].map(([v, l]) => `<button class="chip ${state.prefs.size === v ? "on" : ""}" data-size="${v}">${l}</button>`).join("")}</div></div>
    <div class="field"><label>Reading typeface</label><div class="chips">${[["skin", "Same as the skin"], ["clear", "Clear (Atkinson Hyperlegible)"]].map(([v, l]) => `<button class="chip ${(state.prefs.rfont || "skin") === v ? "on" : ""}" data-rfont="${v}">${l}</button>`).join("")}</div>
      <span class="note">Atkinson Hyperlegible was drawn for readers with low vision: letters that look alike elsewhere, such as I, l and 1, are easy to tell apart. It works with any skin.</span></div>
    ${(state.prefs.skin || DEF_SKIN) === "calm" ? "" : `<button class="opt" data-calm><span class="radio"></span><span style="flex:1"><b>A quieter page</b><br><span class="note">The Calm skin: soft paper, a clear typeface, more space, and nothing on the page moves. Many readers find it easier to settle into.${matchMedia("(prefers-reduced-motion: reduce)").matches ? " Your device is set to reduce motion, which Calm already does." : ""}</span></span></button>`}
    <button class="opt" data-pref="wide" aria-pressed="${!!state.prefs.wide}"><span class="radio ${state.prefs.wide ? "on" : ""}"></span><span style="flex:1"><b>Wide spacing</b><br><span class="note">More room between letters, words and lines, which helps many readers with dyslexia</span></span></button>
    <button class="opt" data-pref="focus" aria-pressed="${!!state.prefs.focus}"><span class="radio ${state.prefs.focus ? "on" : ""}"></span><span style="flex:1"><b>Line focus</b><br><span class="note">Dims the page above and below the lines you're reading, like a ruler on the page. It follows your mouse; on a touch screen, scroll the text through it or tap a line</span></span></button>
    ${"wakeLock" in navigator ? `<button class="opt" data-pref="keepOn" aria-pressed="${!!state.prefs.keepOn}"><span class="radio ${state.prefs.keepOn ? "on" : ""}"></span><span style="flex:1"><b>Keep the screen on</b><br><span class="note">While a chapter is open, your screen doesn't dim or lock</span></span></button>` : ""}
    <div class="field"><label>Line spacing</label><div class="chips">${[[0, "Normal"], [1, "Wider"], [2, "Widest"]].map(([v, l]) => `<button class="chip ${(state.prefs.lh || 0) === v ? "on" : ""}" data-lh="${v}" aria-pressed="${(state.prefs.lh || 0) === v}">${l}</button>`).join("")}</div></div>
    <button class="opt" data-pref="hc" aria-pressed="${!!state.prefs.hc}"><span class="radio ${state.prefs.hc ? "on" : ""}"></span><span style="flex:1"><b>High contrast</b><br><span class="note">Pure black and white, no glows</span></span></button>
    <button class="opt" data-pref="tint" aria-pressed="${!!state.prefs.tint}"><span class="radio ${state.prefs.tint ? "on" : ""}"></span><span style="flex:1"><b>Tint look-alike Hebrew letters</b><br><span class="note" lang="he">ב/כ · ד/ר · ה/ח · ו/ז · ג/נ · ס/ם</span></span></button>
    <div class="field"><label>Hebrew typeface</label><div class="hefonts">${HEB_FONTS.map(f => `<button class="hefont ${(state.prefs.hefont || "david") === f.id ? "on" : ""}" data-hefont="${f.id}" aria-pressed="${(state.prefs.hefont || "david") === f.id}"><span class="hs" lang="he" dir="rtl" style="font-family:${f.css.replace(/"/g, "&quot;")}">שְׁמַ֖ע יִשְׂרָאֵ֑ל</span><span><b>${f.name}</b><small>${f.note}</small></span></button>`).join("")}</div></div>
    </div></section>
    ${sg("look")}
    <div class="field"><label>Skin</label>${(() => { const btn = k => `<button class="skinbtn ${(state.prefs.skin || DEF_SKIN) === k.id ? "on" : ""}" data-skin="${k.id}" aria-pressed="${(state.prefs.skin || DEF_SKIN) === k.id}"><i style="background:linear-gradient(135deg,${k.bg} 50%,${k.alt} 50%)"><b style="background:${k.acc}"></b></i><span>${k.name}${k.note ? `<small>${k.note}</small>` : ""}</span></button>`;
      const main = SKINS.filter(k => MAIN_SKINS.includes(k.id)).sort((a, b) => MAIN_SKINS.indexOf(a.id) - MAIN_SKINS.indexOf(b.id)), more = SKINS.filter(k => !MAIN_SKINS.includes(k.id));
      return `<div class="skins">${main.map(btn).join("")}</div><details class="moreskins"${more.some(k => k.id === (state.prefs.skin || DEF_SKIN)) ? " open" : ""}><summary>More skins (${more.length})</summary><div class="skins">${more.map(btn).join("")}</div></details>`; })()}</div>
    <div class="field"><label>Appearance</label><div class="chips">${MODES.map(([v, l]) => `<button class="chip ${(state.prefs.mode || "design") === v ? "on" : ""}" data-mode="${v}">${l}</button>`).join("")}</div>
      <span class="note">Every skin has a light and a dark version. “As designed” shows the one the skin was made in.</span></div>
    </div></section>
    ${sg("lang")}
    <div class="field"><label>Language: reading and listening</label><div class="chips">${[["en", "English"], ["he", "עברית"], ["both", "Both"], ["side", "Side by side"]].concat(Object.keys(XL.langs).map(l => [l, XL.langs[l].name])).map(([v, l]) => `<button class="chip ${langPref() === v ? "on" : ""}" data-read="${v}" ${v === "he" || isXl(v) ? `lang="${v}"` : ""}>${l}</button>`).join("")}</div>
      <div data-pairset ${isPaired() ? "" : "hidden"} style="margin-top:10px"><label>Hebrew with (Both and Side by side)</label><div class="chips">${[["en", "English"]].concat(Object.keys(XL.langs).map(l => [l, XL.langs[l].name])).map(([v, l]) => `<button class="chip ${pairLang() === v ? "on" : ""}" data-pair="${v}" ${isXl(v) ? `lang="${v}"` : ""}>${l}</button>`).join("")}</div></div>
      <span class="note" data-readnote ${langNoteAttr()}>${langNote()}</span></div>
    <div class="field" data-xllang ${xlOffered(langPref()) ? "" : "hidden"}>${xlLangBody()}</div>
    <button class="opt" data-quizfirst${quizLang() ? "" : " hidden"} aria-pressed="${state.prefs.quizFirst === true}"><span class="radio ${state.prefs.quizFirst === true ? "on" : ""}"></span><span style="flex:1"><b>Question first</b><br><span class="note">Har Bracha's question for a section shows at its top, so you can try an answer before you read. The check opens when you reach the end of the section.</span></span></button>
    <button class="opt" data-terms${window.PEARLS_TERMS && PEARLS_TERMS.has(langPref()) ? "" : " hidden"} aria-pressed="${termsOn()}"><span class="radio ${termsOn() ? "on" : ""}"></span><span style="flex:1"><b>Explain Hebrew terms</b><br><span class="note">In AI translations, Hebrew terms have a dotted line: tap one to see what it means and how to say it. Turn this off if you know them.</span></span></button>
    <div class="field"${HB.spelling ? "" : " hidden"}><label>Spelling of Hebrew words</label>
      ${Object.entries(SCHEMES).map(([k, s]) => `<button class="opt" data-s="${k}"><span class="radio ${k === scheme ? "on" : ""}"></span><span style="flex:1;min-width:0"><b>${esc(s.name)}</b><br><span class="note">${esc(s.sub)}</span></span></button>`).join("")}
      ${enWordsOpt()}
      <a class="note" href="#spelling" data-credits style="color:var(--gold-2)">All spelling schemes, compared</a></div>
    ${HB.spelling ? `<p class="foot" style="margin:0">Neo-Classic S&amp;P re-spells ${LEX.length} recurring terms (${LEX.filter(e => e.st === "a").length} as Keter Shem Tob spells them, the rest derived by the same rules). Book and rabbi names keep their published spelling.</p>` : ""}
    </div></section>
    ${sg("listen")}
    <p class="note" data-henote ${langPref() === "he" ? "" : "hidden"}>You read in Hebrew, so you hear Har Bracha's own Hebrew recordings where a chapter has one. The AI voice is for reading in English or another language.</p>
    <div data-voicewrap ${langPref() === "he" ? "hidden" : ""}>${voiceField()}</div>
    <div class="field"><label>Follow along</label><div class="chips">${FOLLOW.map(([v, l]) => `<button class="chip ${followMode() === v ? "on" : ""}" data-follow="${v}" aria-pressed="${followMode() === v}">${l}</button>`).join("")}</div>
      <span class="note">Marks the sentence or paragraph being read, and keeps it in view.</span></div>
    <button class="opt" data-unplug${window.PearlsNative ? "" : " hidden"} aria-pressed="${state.prefs.unplugPause !== false}"><span class="radio ${state.prefs.unplugPause !== false ? "on" : ""}"></span><span style="flex:1"><b>Pause when headphones disconnect</b><br><span class="note">When your earbuds disconnect or you unplug headphones, playback pauses instead of carrying on through the speaker.</span></span></button>
    ${listenExtrasHTML()}
    </div></section>
    ${sg("more")}
    <button class="opt" data-guides${HB.ownHalakha ? "" : " hidden"} aria-pressed="${guidesOn()}"><span class="radio ${guidesOn() ? "on" : ""}"></span><span style="flex:1"><b>How-to guides</b><br><span class="note">Step-by-step guides to Shabbat and the festivals: on Home, in the chapters and at the Ĥanuka poster. Turn off to hide them all.</span></span></button>
    ${syncField()}
    ${transferField()}
    ${FEATURES.meldar ? `<div class="field"><label for="meldarTpl">Open in Meldar: link pattern</label><input id="meldarTpl" placeholder="https://meldar.pages.dev/?ref={ref}" value="${esc(state.prefs.meldar)}">
      <span class="note">Use {ref} for the chapter’s Sefaria reference, such as Berakhot 4:2. Leave empty to hide the Meldar button.</span></div>` : ""}
    ${NATIVE ? `<a class="btn line" href="#downloads" data-credits>${DLI.get}Downloads &amp; offline</a>` : ""}
    <button class="btn line" data-contact>${I.flag}Contact us or report a problem</button>
    </div></section>
    <div class="sgfoot" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><span style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn line" href="#credits" data-credits>Credits &amp; licence</a><a class="btn line" href="${PRIVACY_URL}" target="_blank" rel="noopener">Privacy</a></span><button class="btn gold" data-ok>Done</button></div>`, (s, close) => {
    $("[data-contact]", s).onclick = () => { close(); reportDialog(); };
    { const tabs = [...s.querySelectorAll("[data-sgtab]")];
      const pick = (t, focus) => { tabs.forEach(x => { const on = x === t; x.setAttribute("aria-selected", on); x.tabIndex = on ? 0 : -1; $("#sg-" + x.dataset.sgtab, s).hidden = !on; });
        if (focus) t.focus(); t.scrollIntoView({ block: "nearest", inline: "nearest" }); state.prefs.setTab = t.dataset.sgtab; save.prefs(); };
      tabs.forEach((t, i) => { t.onclick = () => pick(t, false);
        t.onkeydown = ev => { const f = document.documentElement.dir === "rtl" ? -1 : 1, j = { ArrowRight: i + f, ArrowLeft: i - f, Home: 0, End: tabs.length - 1 }[ev.key];   /* right to left: ArrowLeft is the next tab */ if (j === undefined) return; ev.preventDefault(); pick(tabs[(j + tabs.length) % tabs.length], true); }; }); }
    s.querySelectorAll("[data-credits]").forEach(a => a.onclick = () => close());
    syncWire(s);
    const xe = $("[data-xexport]", s); if (xe) xe.onclick = () => exportFile();
    const xb = $("[data-ximportbtn]", s); if (xb) xb.onclick = () => $("[data-ximport]", s).click();
    const xi = $("[data-ximport]", s); if (xi) xi.onchange = () => { const f = xi.files && xi.files[0]; if (!f) return; f.text().then(importText); xi.value = ""; };
    s.querySelectorAll("[data-s]").forEach(b => b.onclick = () => { setScheme(b.dataset.s); s.querySelectorAll("[data-s] .radio").forEach(r => r.classList.toggle("on", r.parentNode.dataset.s === scheme)); });
    $("[data-enwords]", s).onclick = () => { setEnWords(!enWords); $("[data-enwords] .radio", s).classList.toggle("on", enWords); $("[data-enwords]", s).setAttribute("aria-pressed", enWords); };
    const cb = $("[data-calm]", s); if (cb) cb.onclick = () => { state.prefs.skin = "calm"; save.prefs(); applyPrefs(); s.querySelectorAll("[data-skin]").forEach(x => { const on = x.dataset.skin === "calm"; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); }); cb.remove(); };
    s.querySelectorAll("[data-skin]").forEach(b => b.onclick = () => { state.prefs.skin = b.dataset.skin; if (b.dataset.skin === "daf" && !state.prefs.readSet) state.prefs.read = "both"; save.prefs(); applyPrefs(); s.querySelectorAll("[data-skin]").forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); }); });
    s.querySelectorAll("[data-mode]").forEach(b => b.onclick = () => { state.prefs.mode = b.dataset.mode; save.prefs(); applyPrefs(); s.querySelectorAll("[data-mode]").forEach(x => x.classList.toggle("on", x === b)); });
    s.querySelectorAll("[data-hefont]").forEach(b => b.onclick = () => { state.prefs.hefont = b.dataset.hefont; save.prefs(); applyHebFont(); s.querySelectorAll("[data-hefont]").forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); }); });
    s.querySelectorAll("[data-read]").forEach(b => b.onclick = () => setLang(b.dataset.read).then(() => { const ln = $("[data-readnote]", s); if (ln) { ln.outerHTML = `<span class="note" data-readnote ${langNoteAttr()}>${langNote()}</span>`; } s.querySelectorAll("[data-read]").forEach(x => x.classList.toggle("on", x === b)); const tb = $("[data-terms]", s); if (tb) tb.hidden = !(window.PEARLS_TERMS && PEARLS_TERMS.has(langPref())); const qf = $("[data-quizfirst]", s); if (qf) qf.hidden = !quizLang(); refreshEngines(); }));
    s.querySelectorAll("[data-pair]").forEach(b => b.onclick = () => setLang(langPref(), b.dataset.pair));
    wireVoiceField(s);
    wireXlLang($("[data-xllang]", s));
    s.querySelectorAll("[data-follow]").forEach(b => b.onclick = () => { state.prefs.follow = b.dataset.follow; save.prefs(); spokenAt.key = "";
      s.querySelectorAll("[data-follow]").forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); });
      paintSpokenPara(spokenAt.p, spokenAt.f); });
    s.querySelectorAll("[data-rfont]").forEach(b => b.onclick = () => { state.prefs.rfont = b.dataset.rfont; save.prefs(); applyPrefs(); s.querySelectorAll("[data-rfont]").forEach(x => x.classList.toggle("on", x === b)); });
    s.querySelectorAll("[data-lh]").forEach(b => b.onclick = () => { state.prefs.lh = +b.dataset.lh; save.prefs(); applyPrefs(); s.querySelectorAll("[data-lh]").forEach(x => x.classList.toggle("on", x === b)); });
    s.querySelectorAll("[data-size]").forEach(b => b.onclick = () => { state.prefs.size = +b.dataset.size; save.prefs(); applyPrefs(); s.querySelectorAll("[data-size]").forEach(x => x.classList.toggle("on", x === b)); });
    $("[data-unplug]", s).onclick = () => { state.prefs.unplugPause = state.prefs.unplugPause === false; save.prefs();
      $("[data-unplug] .radio", s).classList.toggle("on", state.prefs.unplugPause); $("[data-unplug]", s).setAttribute("aria-pressed", state.prefs.unplugPause); toast(state.prefs.unplugPause ? "Pauses when headphones disconnect" : "Keeps playing when headphones disconnect"); };
    wireListenExtras(s);
    $("[data-quizfirst]", s).onclick = () => { state.prefs.quizFirst = state.prefs.quizFirst !== true; save.prefs();
      $("[data-quizfirst] .radio", s).classList.toggle("on", state.prefs.quizFirst); $("[data-quizfirst]", s).setAttribute("aria-pressed", state.prefs.quizFirst);
      toast(state.prefs.quizFirst ? "Questions now show before each section" : "Questions now show after each section"); if (location.hash.startsWith("#ch-")) render(); };
    $("[data-terms]", s).onclick = () => { state.prefs.terms = !termsOn(); save.prefs();
      $("[data-terms] .radio", s).classList.toggle("on", termsOn()); $("[data-terms]", s).setAttribute("aria-pressed", termsOn());
      toast(termsOn() ? "Hebrew terms explained" : "Hebrew terms no longer explained"); if (location.hash.startsWith("#ch-")) render(); };
    $("[data-guides]", s).onclick = () => { state.prefs.guides = !guidesOn(); save.prefs();
      $("[data-guides] .radio", s).classList.toggle("on", guidesOn()); $("[data-guides]", s).setAttribute("aria-pressed", guidesOn()); toast(guidesOn() ? "How-to guides on" : "How-to guides hidden"); };
    s.querySelectorAll("[data-pref]").forEach(b => b.onclick = () => { const k = b.dataset.pref; state.prefs[k] = !state.prefs[k]; save.prefs(); applyPrefs(); b.querySelector(".radio").classList.toggle("on", state.prefs[k]); b.setAttribute("aria-pressed", !!state.prefs[k]); });
    $("[data-ok]", s).onclick = () => { { const m = $("#meldarTpl", s); if (m) state.prefs.meldar = m.value.trim(); } save.prefs(); close(); renderMini(); render(); };
  });
}
function vLibrary() {
  setTop(null); setTab("library");
  view.innerHTML = `<div class="view">
    <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px"><h1 class="hello">Playlists</h1>
      <button class="btn gold" data-act="newpl">${I.plus}New</button></div>
    ${NATIVE ? `<button class="panel progresslink" data-go="downloads"><span><b>Downloads</b><br><span class="note">${dlSummary()}</span></span><span class="dur">›</span></button>` : ""}
    <button class="panel progresslink" data-go="read"><span><b>Read</b><br><span class="note">${pearlCount() ? `${pearlCount()} pearl${pearlCount() > 1 ? "s" : ""} kept · what you've read, by day` : "Finish a section and a sentence from it is kept here"}</span></span><span class="dur">›</span></button>
    <button class="panel progresslink" data-go="progress"><span><b>Progress</b><br><span class="note">${nCh(TRACKS.filter(t => isDone(t.id)).length)} done</span></span><span class="dur">›</span></button>
    ${pinnedPls().length ? `<section><div class="sec-h"><h2>Pinned playlists</h2></div><div class="shelf">${pinnedPls().map(plCard).join("")}</div></section>` : ""}
    <section><div class="sec-h"><h2>Your lists</h2></div><div class="list">${["review", "later", "liked"].map(k => { const pl = listPl(k), due = k === "review" ? state.lists.review.filter(r => r.due <= Date.now()).length : 0;
      return `<button class="trk" data-act="playlist" data-id="${k}" style="grid-template-columns:44px 1fr auto"><span class="listic ${k}">${k === "review" ? I.repeat : k === "later" ? I.clock : I.heartOn}</span>
        <div class="txt"><div class="t">${pl.name}</div><div class="m">${pl.tracks.length ? `${pl.tracks.length} chapter${pl.tracks.length > 1 ? "s" : ""}${due ? ` · ${due} due today` : ""}` : k === "review" ? "Tap Review while listening" : k === "later" ? "Tap Study later while listening" : "Tap ♥ on any chapter"}</div></div><span class="dur">›</span></button>`; }).join("")}</div></section>
    <section><div class="sec-h"><h2>Saved passages</h2></div>
      ${state.saved.length ? `<div class="list">${state.saved.map((s, i) => { const t = BYID[s.ch]; return t ? `<div class="savedrow">
        <button class="txt" data-act="opensaved" data-i="${i}" style="text-align:left"><b>${esc(R(s.title))}</b><span class="m">${esc(R(t.vol.short))} ${t.n}:${s.sec}${s.t != null ? ` · at ${fmt(s.t)}` : ""}${heVol(t) ? " · AI translation" : ""}</span>
        ${s.note ? `<span class="savednote">${esc(s.note)}</span>` : ""}</button>
        ${s.t != null ? `<button class="iconbtn" style="background:none" data-act="playmoment" data-i="${i}" aria-label="Play from ${fmt(s.t)}">${I.play}</button>` : ""}
        <button class="iconbtn" style="background:none" data-act="notesaved" data-i="${i}" aria-label="Edit note">✎</button></div>` : ""; }).join("")}</div>`
        : `<p class="note">Tap Save under any section to keep it here, with your own note. While listening, Save this moment keeps the exact place in the recording.</p>`}</section>
    <section><div class="sec-h"><h2>Yours</h2></div>
      ${state.mine.length ? `<div class="list">${state.mine.map(pl => `<button class="trk" data-act="playlist" data-id="${pl.id}" style="grid-template-columns:56px 1fr auto">
        <div style="width:56px">${plArt(pl).replace('class="plart"', 'class="plart" style="border-radius:12px"').replace(/<div class="badge">.*?<\/div>/, "")}</div>
        <div class="txt"><div class="t">${esc(pl.name)}</div><div class="m">${nCh(pl.tracks.length)} · ${mins(plDur(pl.tracks)) || "no recordings"}</div></div><span class="dur">›</span></button>`).join("")}</div>`
      : `<div class="panel empty"><div class="em-orb" aria-hidden="true">${I.plus}</div><b style="color:var(--pearl)">No playlists yet</b><span>Make one, then add chapters from any book with the + button.</span>
          <button class="btn gold" data-act="newpl">${I.plus}Create a playlist</button></div>`}</section>
    <section><div class="sec-h"><h2>Made for you</h2></div><div class="shelf">${madeForYou().map(plCard).join("")}</div></section>
    <section><div class="sec-h"><h2>Curated</h2></div><div class="volgrid">${rankedPresets().map(p => plCard(p).replace('class="plcard"', 'class="plcard" style="width:auto"')).join("")}</div></section>
    <section><div class="sec-h"><h2>By topic</h2></div><div class="volgrid">${topicPls().map(p => plCard(p).replace('class="plcard"', 'class="plcard" style="width:auto"')).join("")}</div></section>
    <section><div class="sec-h"><h2>By book</h2></div><div class="shelf">${bookPls().map(plCard).join("")}</div></section>
  </div>`;
}
function vPlaylist(id) {
  const pl = findPlaylist(id); if (!pl) return vLibrary();
  const own = pl.kind !== "preset" && pl.kind !== "auto" && pl.kind !== "list";
  setTop(pl.name); setTab("library");
  const ts = pl.tracks.map(i => BYID[i]).filter(Boolean);
  view.innerHTML = `<div class="view">
    <div class="vhead">${plArt(pl)}<div style="display:flex;flex-direction:column;gap:8px;min-width:0">
      <div class="eyebrow">${own ? "Your playlist" : pl.kind === "list" ? "Your list" : pl.cal ? "On the calendar" : pl.kind === "auto" ? "Made for you" : pl.group === "topic" ? "Playlist by topic" : pl.group === "book" ? "The whole book" : "Curated"}</div><h1>${esc(R(pl.name))}</h1>
      <div class="stats"><span>${nCh(ts.length)}</span><span>${mins(plDur(pl.tracks)) || "no recordings"}</span></div></div></div>
    ${pl.blurb ? `<p class="sub" style="margin:0">${esc(pl.blurb)}</p>` : ""}
    <div style="display:flex;gap:10px;flex-wrap:wrap">
      <button class="btn gold" data-act="playpl" data-id="${pl.id}" ${ts.length ? "" : "disabled"}>${I.play}Play</button>
      <button class="btn ghost" data-act="shufflepl" data-id="${pl.id}" ${ts.length ? "" : "disabled"}>${I.shuffle}Shuffle</button>
      <button class="btn line pinbtn${isPinned(pl.id) ? " on" : ""}" data-act="pinpl" data-id="${pl.id}" aria-pressed="${isPinned(pl.id)}">${I.pin}<span>${isPinned(pl.id) ? "Pinned" : "Pin"}</span></button>${dlManyButton(ts.map(t => t.id))}
      ${HB.print === "full" ? `<button class="btn line" data-act="printpl" data-id="${pl.id}" ${ts.length ? "" : "disabled"}>${I.print}Print</button>` : ""}
      ${own ? `<button class="btn line" data-act="renamepl" data-id="${pl.id}">Rename</button><button class="btn line" data-act="delpl" data-id="${pl.id}">Delete</button>`
            : `<button class="btn line" data-act="copypl" data-id="${pl.id}">${I.plus}Save a copy</button>`}</div>
    ${ts.length ? `<div class="list">${ts.map((t, i) => trackRow(t, pl.kind === "list" ? { why: (pl.why || {})[t.id], end: `<button class="iconbtn" style="background:none;width:34px" data-act="${pl.list === "liked" ? "like" : "unlist"}" data-list="${pl.list}" data-id="${t.id}" aria-label="Remove">${I.x}</button>` } : { end: own ? `
        <button class="iconbtn" style="background:none;width:34px" data-act="mv" data-id="${pl.id}" data-i="${i}" data-d="-1" aria-label="Move up" ${i ? "" : "disabled"}>${I.up}</button>
        <button class="iconbtn" style="background:none;width:34px" data-act="mv" data-id="${pl.id}" data-i="${i}" data-d="1" aria-label="Move down" ${i < ts.length - 1 ? "" : "disabled"}>${I.dn}</button>
        <button class="iconbtn" style="background:none;width:34px" data-act="rm" data-id="${pl.id}" data-i="${i}" aria-label="Remove">${I.x}</button>` : undefined })).join("")}</div>`
      : `<div class="panel empty"><div class="em-orb" aria-hidden="true">${I.plus}</div><span>This playlist is empty. Browse a book and tap + on any chapter.</span><button class="btn ghost" data-go="books">Browse the books</button></div>`}
    ${own && ts.length ? `<section><div class="sec-h"><h2>Suggested for this playlist</h2></div><div class="list">${suggestFor(pl).map(r => trackRow(r.t, { why: r.why, end: `<button class="iconbtn" data-act="addhere" data-pl="${pl.id}" data-id="${r.t.id}" aria-label="Add">${I.plus}</button>` })).join("")}</div></section>` : ""}
  </div>`;
}
function suggestFor(pl) {
  const have = new Set(pl.tracks), w = {};
  for (const id of pl.tracks) for (const g of BYID[id].tags) w[g] = (w[g] || 0) + 1;
  return TRACKS.filter(t => !have.has(t.id) && offered(t)).map(t => ({ t, s: cosine(w, t.tags) + (pl.tracks.some(id => BYID[id].vol === t.vol && Math.abs(BYID[id].n - t.n) === 1) ? .4 : 0) }))
    .sort((a, b) => b.s - a.s).slice(0, 5).map(r => ({ ...r, why: `Matches “${pl.name}”` }));
}
/* Hebrew letters -> a pattern over the folded English spellings: consonants in order, any vowels between, א ע ה ו י optional */
const HE_LAT = { "א": "", "ע": "", "ב": "(?:b|v)", "ג": "g", "ד": "d", "ה": "h?", "ו": "(?:v|o|u)?", "ז": "z", "ח": "h", "ט": "t", "י": "(?:y|i|e)?",
  "כ": "(?:k|h)", "ך": "(?:k|h)", "ל": "l", "מ": "m", "ם": "m", "נ": "n", "ן": "n", "ס": "s", "פ": "(?:p|f)", "ף": "(?:p|f)", "צ": "(?:tz|ts|z|s)",
  "ץ": "(?:tz|ts|z|s)", "ק": "k", "ר": "r", "ש": "(?:sh|s)", "ת": "(?:t|s)" };
function heLetters(w, whole) {   // one Hebrew word -> a RegExp; a one-letter prefix (ו ה ב ל מ כ ש) may be left off, unless whole
  const pat = x => [...x].map(c => HE_LAT[c] || "").filter(Boolean).join("[aeiouy]*");
  const full = pat(w), bare = !whole && /^[והבלמכש][\u05d0-\u05ea]{2}/.test(w) ? pat(w.slice(1)) : "";
  return full ? new RegExp("\\b[aeiouy]*(?:" + full + (bare ? "|" + bare : "") + ")" + (whole ? "[aeiouy]*\\b" : ""), "i") : null;
}
// small words that neither score nor have to match, in English, Spanish, Portuguese, French and Hebrew;
// question words too ("can I carry my keys" is about carrying and keys), so asking in a sentence still finds the chapter
const SEARCH_STOP = new Set(("a an and or of the in on at to for with by from is are its it as about"
  + " i my me we you your our can could should may do does did how what when where why which who be allowed permitted"
  + " y o de del la el los las en con por para un una al su sus que"
  + " e do da dos das os as em com no na nos nas um uma ao seu sua"
  + " et du des le les l d au aux avec pour une sur dans"
  + " של עם על את אל ו").split(" "));
const SEARCH_WORDS = window.PEARLS_SEARCH_WORDS || {};   // everyday words for chapters titled in Hebrew (search-words.js)
// operators in each reading language; the Latin ones only in capitals, since "o", "e" and "no" are everyday words
const SEARCH_OR = new Set(["OR", "|", "O", "OU", "או"]), SEARCH_AND = new Set(["AND", "Y", "E", "ET"]), SEARCH_NOT = new Set(["NOT", "NO", "NÃO", "NAO", "SAUF", "לא"]);
// a chapter's titles in Spanish, Portuguese and French (PH_XL), so a word in any reading language finds it
// (a translation made from a revised Hebrew can have other sections than the English: its section titles then count with
// the chapter's title, since its section 3 is not the English section 3)
const xlSame = (t, v) => (v.s || []).length === t.sectionTitles.length;
const xlTitles = t => { const c = XL.ch[t.id]; return (c ? Object.values(c).map(v => v.t || "").join(" ") : "") + (t._en && t._en.title !== t.title ? " " + t._en.title : ""); };
const xlLoose = t => { const c = XL.ch[t.id]; return c ? Object.values(c).filter(v => !xlSame(t, v)).map(v => (v.s || []).join(" ")).join(" ") : ""; };
const xlTitle = (t, l) => (XL.ch[t.id] && XL.ch[t.id][l] && XL.ch[t.id][l].t) || "";
// search reads every language's titles; with the interface in another language, the English titles are among them
const xlSecs = (t, i) => { const c = XL.ch[t.id], en = t._en && t._en.sectionTitles !== t.sectionTitles ? " " + (t._en.sectionTitles[i] || "") : "";
  return (c ? Object.values(c).map(v => xlSame(t, v) ? (v.s || [])[i] || "" : "").join(" ") : "") + en; };
// a searched word as a regex on folded titles: the word and its usual endings, or (start) any word it begins
const wordRe = (w, start) => new RegExp("\\b" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + (start ? "" : "(?:s|es|ing|ings|ed|er|ers|im|ot|h|e|n)?(?![\\p{L}\\p{N}])"), "u");
const SEARCH_HINT = `<br><span class="note">Tip: put words in quotes to find them together (“fish with milk”). Type OR between two words to find either one (fish OR milk), and a minus to leave one out (fish -bones).</span>`;
/* Recent searches (Curió, 16 Dec 2026): the last 8, on this device only, never synced or sent. A search is kept when
   the reader opens one of its results or presses Enter, not on every keystroke. searchLog() reads, searchLog(q) adds,
   searchLog(null, q) removes one, searchLog(null, true) clears. */
const SEARCH_LOG = "pearls.searches";
function searchLog(add, drop) {
  let a = []; try { a = JSON.parse(localStorage.getItem(SEARCH_LOG)) || []; } catch {}
  if (add == null && drop == null) return a;
  a = drop === true ? [] : a.filter(x => x.toLowerCase() !== String(add || drop).toLowerCase());
  if (add) a.unshift(add);
  try { a.length ? localStorage.setItem(SEARCH_LOG, JSON.stringify(a.slice(0, 8))) : localStorage.removeItem(SEARCH_LOG); } catch {}
  return a;
}
// the words a search can be finished with: book, chapter and section titles, as the reader sees them
// (in Spanish, Portuguese or French, that language's chapter and section titles come first, then the English ones)
const SUGG_LIST = {};
const SUGG = () => { const l = ["es", "pt", "fr"].includes(state.prefs.read) ? state.prefs.read : "en";
  return SUGG_LIST[l] || (SUGG_LIST[l] = [...new Set([
    ...(l === "en" ? [] : TRACKS.flatMap(t => { const c = XL.ch[t.id] && XL.ch[t.id][l]; return c ? [c.t, ...(c.s || [])] : []; }).map(x => String(x || "").replace(/<\/?i>/g, ""))),
    ...VOLS.map(v => R(v.title)), ...TRACKS.map(t => R(t.title)), ...TRACKS.flatMap(t => t.sectionTitles.map(R))]
    // as a reader would type it: no "1." in front, no full stop at the end, and no title set in capitals (it has a plain twin)
    .map(x => String(x).replace(/^\d+\.\s*/, "").replace(/\.$/, "").trim()).filter(x => x && x.length < 60 && !/\p{Lu}{3}/u.test(x.replace(/\b(?:[IVX]+|OC|YD|SA|MB)\b/g, ""))))]); };
const KEYS_HINT = matchMedia("(pointer:fine)").matches ? `<div class="keyshint" aria-hidden="true"><kbd>↑</kbd><kbd>↓</kbd> Move <kbd>Enter</kbd> Open</div>` : "";
/* Words in quotes are found together in the text too, not only in the titles: the word index says which chapters have
   every word, and those chapters' own English text (bundled) is read to see whether the words stand side by side.
   Kept per phrase for the session. */
const PHRASE_HITS = new Map();
function phraseScan(ph) {
  const FZ = window.PEARLS_SEARCH, k = ph;
  if (PHRASE_HITS.has(k)) return PHRASE_HITS.get(k).job;
  const ids = new Map(), o = { done: false, ids };
  o.job = (async () => {
    const ws = ph.split(/\s+/).filter(w => w && !SEARCH_STOP.has(w));
    let cand = null;
    // (the lists of where the words are may still be on their way: wait for them, then count again)
    for (let tries = 0; tries < 3; tries++) {
      cand = null;
      for (const w of ws.length ? ws : ph.split(/\s+/)) {
        const m = FZ.chapters(FZ.lookup(w, ["en"]).terms.filter(t => t.how === "word" && t.l === "en"));
        cand = cand ? new Map([...cand].filter(([id]) => m.has(id)).map(([id, s]) => [id, s + m.get(id).s])) : new Map([...m].map(([id, x]) => [id, x.s]));
      }
      const pend = FZ.pending && FZ.pending(); if (!pend) break; await pend;
    }
    const re = new RegExp("\\b" + ph.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![\\p{L}\\p{N}])", "u");
    const plain = x => String(x || "").replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " ");
    const fold = x => String(x).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’'-]/g, "")
      .replace(/[ck]h/g, "h").replace(/([a-z])\1/g, "$1").replace(/ah\b/g, "a").replace(/[^\p{L}\p{N}]+/gu, " ");
    for (const [id] of [...(cand || [])].sort((a, b) => b[1] - a[1]).slice(0, 40)) {
      const t = BYID[id]; if (!t) continue;
      let secs = [];
      try {
        if (heVol(t)) { if (!t.translated) continue; const d = textCache[t.id] || await loadBook(t.id); secs = (d.sections || []).map(x => [x.title_en, x.body_en]); }
        else { const d = textCache[t.id] || await loadBook(t.id, "en"); secs = (d || []).map(x => [x.title && x.title.rendered, x.content && x.content.rendered]); }
      } catch { continue; }
      const i = secs.findIndex(([a, b]) => re.test(fold(plain(a) + " " + plain(b))));
      if (i >= 0) ids.set(id, { n: 1, sec: i });
    }
    o.done = true;
  })();
  PHRASE_HITS.set(k, o); return o.job;
}
const SEARCH_FOLD = new Map();   // folded titles and words, kept between searches
function vSearch(q = "") {
  setTop(null); setTab("search");
  view.innerHTML = `<div class="view">
    <h1 class="hello">Search</h1>
    <div class="sbox"><label class="search">${I.search}<input id="q" type="search" placeholder="Kiddush, shofar, rain, muktze…" value="${esc(q)}" autocomplete="off" role="combobox" aria-autocomplete="list" aria-controls="suggs" aria-expanded="false"><span class="sr">Search chapters</span><button class="sclear" type="button" aria-label="Clear the search"${q ? "" : " hidden"}>${I.x}</button></label><div class="suggs" id="suggs" role="listbox" aria-label="Suggestions" hidden></div></div><p class="sr" id="sstat" role="status" aria-live="polite"></p>
    ${kindChips(kindOn(state.prefs.searchKind), kindCounts(TRACKS), "skind")}
    <div class="chips stopics" id="topics" aria-label="Browse by topic">${Object.keys(TOPIC_LABEL).filter(g => TRACKS.some(t => t.tags.includes(g))).slice(0, 24).map(g => `<button class="chip" data-tag="${g}" aria-pressed="false">${esc(TOPIC_LABEL[g])}</button>`).join("")}</div>
    <div class="list" id="results"></div></div>`;
  const run = () => { if (!view.querySelector("#q") || !view.querySelector("#suggs")) return;
    // ח and כ are written ḥ, ĥ, ch, kh or h across the books, so search folds them (and doubled letters, a final -h) to one form
    // (kept from one search to the next: the same titles are folded on every keystroke, and on a phone that was most of the wait)
    const fold = x => { x = String(x); let r = SEARCH_FOLD.get(x); if (r !== undefined) return r;
      r = x.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’'‘-]/g, "")
        .replace(/[ck]h/g, "h").replace(/([a-z])\1/g, "$1").replace(/ah\b/g, "a");
      if (SEARCH_FOLD.size > 30000) SEARCH_FOLD.clear(); SEARCH_FOLD.set(x, r); return r; };
    // a title's hyphenated words also count as two (The After-Blessing: "after blessing"; Ha-motzi: "ha motzi" and "hamotzi")
    const tfold = x => { x = String(x); return /\p{L}-\p{L}/u.test(x) ? fold(x) + " " + fold(x.replace(/(\p{L})-(?=\p{L})/gu, "$1 ")) : fold(x); };
    const q = $("#q").value.trim(), s = fold(q), act = view.querySelector("#topics .chip.on");
    // nothing typed: only the box, the topics and your recent searches; the translation filter shows once there are results to filter
    if (view.querySelector(".kindchips")) view.querySelector(".kindchips").hidden = !(s || act);   // no filter when every chapter is of one kind
    $("#topics").hidden = !!s;
    const kp = kindOn(state.prefs.searchKind), k = kp === "all" ? null : kp, okKind = t => !k || kindShown(t) === k;
    let res = [];
    // operators: "an exact phrase", OR (or |) between alternatives, -word or NOT word to leave chapters out; AND is the default.
    // Every word and phrase must be in the chapter (Curió, 16 Dec: "fish meat" finds only chapters with both); commas count as spaces.
    // Small words ("and", "with") are left out first, so "fish and milk" still finds "Fish with Milk".
    let strict = true;   // false only for the "most of your words" fallback below, when nothing has every word
    const alts = [[]], neg = [];
    { let not = false; for (const m of q.replace(/[,;]+/g, " ").matchAll(/(-?)"([^"]*)"?|(\S+)/g)) {
        const w = m[3];
        if (SEARCH_OR.has(w)) { alts.push([]); continue; } if (SEARCH_AND.has(w)) continue; if (SEARCH_NOT.has(w)) { not = true; continue; }
        const minus = m[1] === "-" || (w && w.length > 1 && w[0] === "-"), text = fold(m[3] ? w.replace(/^-/, "") : m[2]).trim();
        if (!text) continue;
        if (not || minus) neg.push(text); else alts[alts.length - 1].push({ text, phrase: !m[3], raw: (m[3] ? w.replace(/^-/, "") : m[2]).trim() });
        not = false; } }
    // a Hebrew word with a prefix joined on (בקידוש) or in a short spelling (ערוב) is searched as the books' own word (קידוש, עירוב)
    { const N = window.PEARLS_SEARCH && PEARLS_SEARCH.heNorm; if (N) for (const a of alts) for (const x of a) if (!x.phrase && /[\u05d0-\u05ea]/.test(x.text)) { const b = N(x.text); if (b) x.text = x.raw = b; } }
    const why = new Map(), heW = {};
    // an English word matches where a word starts ("rain" finds "Rain" and "Raining", not "grain" or "train");
    // a Hebrew word ("קידוש") matches by its letters against the English spellings (ק-י-ד-ו-ש finds "Kiddush"), since most chapters have English titles only
    // A finished word matches whole words and their endings (candle: Candles, rain: Raining), never a longer word that
    // merely begins with it (challah is not Halakha, kidouch is not qidouchin). Only the word still being typed matches
    // the start of a word (kash: Kashrut).
    const qOpen = !/\s$/.test($("#q").value), qLast = fold((q.match(/[^\s"]+$/) || [""])[0].replace(/^-/, ""));
    const wre = (w, he) => heW[(he ? "h:" : "e:") + w] = heW[(he ? "h:" : "e:") + w] || (he ? heLetters(w) || /$^/ : wordRe(w, qOpen && w === qLast));
    const plan = alts.filter(a => a.length).map(a => {
      const s = a.map(x => x.text).join(" "), heQ = /[\u05d0-\u05ea]/.test(s) ? s.replace(/[\u0591-\u05c7"'׳״]/g, "") : "", he = !!heQ;
      // words like "and", "of", "with" are in half the titles, so they neither score nor have to match ("fish and milk" finds "Fish with Milk")
      const raw = a.flatMap(x => x.phrase ? [x.text] : x.text.split(/\s+/)), content = he ? raw : a.flatMap(x => x.phrase ? [x.text] : x.text.split(/\s+/).filter(w => !SEARCH_STOP.has(w)));
      return { s, heQ, he, words: content.length ? content : raw, raw: a.map(x => x.raw).join(" "), quoted: a.filter(x => x.phrase && /\s/.test(x.text)).map(x => x.text) };
    });
    // ---- the text of every chapter (www/search.js): each word, its spellings in every tradition, its translations, a typo
    // fixed. Titles still come first: a word found only in the text ranks below any title or section-title match.
    const HEADS = new Map(), heads = t => HEADS.get(t) || HEADS.set(t, tfold(`${t.title} ${R(t.title)} ${xlTitles(t)} ${xlLoose(t)} ${t.sectionTitles.join(" ")} ${t.sectionTitles.map((x, i) => R(x) + " " + xlSecs(t, i)).join(" ")}`)).get(t);
    const FZ = window.PEARLS_SEARCH, rl = state.prefs.read, exact = view._exact || (view._exact = new Set());
    const flangs = ["en", ...(["es", "pt", "fr"].includes(rl) ? [rl] : []), ...(/[\u05d0-\u05ea]/.test(q) || rl === "he" || rl === "both" ? ["he"] : [])];
    let loading = false, textOff = false;
    // the chapter titles in the other reading languages (and the Hebrew titles, for a Hebrew search) load with the search
    const TL = ["xl", ...(flangs.includes("he") ? ["he"] : [])];
    if (window.PEARLS_LAZY && !PEARLS_LAZY.ready(TL) && s.length > 1) {
      loading = true; PEARLS_LAZY.need(TL).then(xlIndex).then(() => { if (view.querySelector("#q") && $("#q").value.trim() === q) run(); }, () => {});
    }
    const CT = new Map(), notes = [], means = [], textAs = new Map(), fullSec = new Set();   // textAs: chapter -> the spelling its text has   // word -> {ids: Map(chapter id -> {n: 0..1, sec}), alt: [title regexes]}
    if (FZ && s.length > 1 && plan.length) {
      if (!FZ.ready || !flangs.every(FZ.has)) {
        // no connection: the titles are searched and the page says the text wasn't (it used to say "Also searching" for ever)
        if (FZ.offline && FZ.offline()) textOff = true;
        else { loading = true; FZ.need(flangs).then(() => { if (view.querySelector("#q") && $("#q").value.trim() === q) run(); }); }
      } else {
        // the dictionary's other names for what was typed are searched beside it, like an OR (day of atonement: Yom Kippur;
        // bentching: Birkat Ha-mazon; new year: Rosh Ha-shana), so a word the books only have as a phrase still finds its chapter
        const ownW = new Set(plan.flatMap(p => p.words));   // the reader's own words: only these get a "Showing results for" line
        // When the reader's own word stands in the books as typed (lulav), its other names count a little less (Taking the
        // Lulav before The Four Species); a word the books spell otherwise (kidouch, bentching) leans on them fully.
        const asTyped = p => String(p.raw || "").split(/\s+/).filter(Boolean).every(w => flangs.some(l => FZ.IDX[l] && FZ.IDX[l].at.has(FZ.fold(w))));
        for (const p of plan.slice()) if (!p.quoted.length) for (const m of FZ.same(p.raw, flangs)) {
          const ws = fold(m).split(/\s+/).filter(w => w && !SEARCH_STOP.has(w));
          if (ws.length && !plan.some(o => o.s === ws.join(" "))) plan.push({ s: ws.join(" "), heQ: "", he: false, words: ws, raw: m, quoted: [], syn: asTyped(p) ? .5 : 0 });
        }
        const ws = [...new Set(plan.flatMap(p => p.words).filter(w => !/\s/.test(w)))];
        // the word as typed (Shabbos), not search's own folded form (shabos), which loses the letters the spellings differ by
        const orig = w => (q.match(/[^\s"]+/g) || []).find(x => fold(x.replace(/^-/, "")) === w) || w;
        const lastW = fold((q.match(/[^\s"]+$/) || [""])[0].replace(/^-/, "")), open = !/\s$/.test($("#q").value);
        // the word still being typed is not checked for typos yet (that scan is the slow part on a phone); only if no book word begins with it
        // (the dictionary's other names are never "corrected": a spelling the books don't use, like bentch, just finds nothing)
        // a word of a phrase the dictionary knows (negel vasser, kibud av vaem) is searched through that phrase, and a word
        // that stands in a chapter or section title (grooming) is searched as typed: neither is "corrected" to another word
        const inPhrase = new Set(plan.filter(p => !p.syn && !p.quoted.length && p.words.length > 1 && FZ.same(p.raw, flangs).length).flatMap(p => p.words));
        const inTitle = w => !/[\u05d0-\u05ea]/.test(w) && TRACKS.some(t => wre(w, false).test(heads(t)));
        const look = ws.map(w => [w, FZ.lookup(orig(w), flangs, (open && w === lastW) || !ownW.has(w) || inPhrase.has(w) || inTitle(w) ? { noTypo: true } : null)]);
        const chOf = terms => { const m = FZ.chapters(terms), top = Math.max(0, ...[...m.values()].map(o => o.s)) || 1;
          return new Map([...m].map(([id, o]) => [id, { n: o.s / top, sec: o.sec, as: o.t }])); };
        const surf = t => { const ix = FZ.IDX[t.l], x = ix.shown.get(t.i) || ix.words[t.i]; return x; };
        // the word still being typed (no space after it yet) is read as the start of a word, as in a music app: shabbo finds
        // Shabbos, cand finds candles. It is never "corrected" while it is being typed (kash is not wash); a typo fix waits
        // until no book word begins with it.
        const typing = (w, r) => open && w === lastW && w.length > 1 && (r.fix || !r.terms.some(t => t.how === "word" && t.wt === 1));
        for (let [w, r] of look) {
          let terms = r.terms, pre, noted = false;
          // and the likeliest word it begins counts with its spellings and translations, as if typed whole (shabbo: Shabbos, so Shabbat too)
          if (open && w === lastW && ownW.has(w) && !r.found && !(FZ.prefix(orig(w), flangs).length)) { r = FZ.lookup(orig(w), flangs); terms = r.terms; }
          if (typing(w, r) && (pre = FZ.prefix(orig(w), flangs)).length) terms = [...pre, ...FZ.lookup(surf(pre[0]), flangs).terms.filter(t => !t.fix).map(t => ({ ...t, wt: t.wt * .9 }))];
          else if (exact.has(w)) terms = terms.filter(t => t.how === "word");
          else if (!ownW.has(w)) {}
          else if (inPhrase.has(w) || inTitle(w)) terms = terms.filter(t => t.how === "word" || t.how === "translation" || (t.how === "spelling" && FZ.near(w, FZ.IDX[t.l].words[t.i]) <= .25));
          else if (r.fix) notes.push({ w, show: r.fix });
          else if (terms.length && !terms.some(t => t.how === "word")) {
            // not in the books as typed (milc, esrog, Pinhos): say which word was searched, as a search engine does
            // (the nearest spelling, Shavu'ot for shavuout, not a translation of something it sounds like)
            // the likeliest word (weight, nearest in sound), and the books' own English spelling where two are as likely (caxerut: Kashrut)
            const nr = t => FZ.near(w, FZ.IDX[t.l].words[t.i]), sc = t => t.wt - .1 * nr(t) + (t.l === "en" ? .1 : 0);
            const b = terms.filter(t => t.l !== "he").sort((a, b) => sc(b) - sc(a))[0];
            if (b) { notes.push({ w, show: surf(b) });
              // search the spelling the note names, not a weaker sound-alike beside it (shavuout: Shavu'ot, not Shvut)
              if (b.how !== "translation") { const sb = surf(b); terms = terms.filter(t => t.how === "translation" || t.wt >= b.wt - .03 || FZ.near(sb, surf(t)) <= .25); noted = true; } }
          }
          else if (r.ambig) {
            // two readings (Portuguese sucos, juices, or Sukkot): the reader's other words decide, else the one the books use more
            const E = terms.filter(t => t.how === "word"), A = terms.filter(t => t.how !== "word"), cE = chOf(E), cA = chOf(A);
            const others = look.filter(([x]) => x !== w).map(([, o]) => new Set(FZ.chapters(o.terms).keys()));
            const ctx = c => others.length ? [...c.keys()].filter(id => others.every(o => o.has(id))).length : 0;
            // how likely the reader's other words are beside each reading (PMI): sucos with fruta are juices, sucos with cabana Sukkot
            const xE = ctx(cE), xA = ctx(cA), useA = xE + xA ? xA / cA.size > xE / cE.size : cA.size > cE.size;
            if (useA || (view._alt && view._alt.has(w))) { terms = A; notes.push({ w, show: surf(A[0]) }); } else { terms = E; means.push({ w, show: surf(A[0]) }); }
          }
          const alt = [...new Set(terms.filter(t => (t.wt >= .85 || noted) && t.l !== "he").map(t => fold(surf(t))))].filter(x => x && x !== w).slice(0, 16)
            .map(x => wordRe(x));
          CT.set(w, { ids: chOf(terms), alt });
        }
        // the lists of where the words are come in parts (search.js): search again once the missing ones arrive
        const pend = FZ.pending && FZ.pending();
        if (pend) { loading = true; if (view._pend !== pend) { view._pend = pend; pend.then(() => { if (view.querySelector("#q") && $("#q").value.trim() === q) run(); }); } }
        else if (FZ.offline && FZ.offline()) textOff = true;
      }
    }
    // words in quotes, side by side in the text (phraseScan reads the candidate chapters once, then searches again)
    if (FZ && FZ.ready && FZ.has("en")) for (const p of plan) for (const ph of p.quoted) {
      const c = PHRASE_HITS.get(ph);
      if (c && c.done) { if (c.ids.size) CT.set(ph, { ids: c.ids, alt: [] }); continue; }
      loading = true; phraseScan(ph).then(() => { if (view.querySelector("#q") && $("#q").value.trim() === q) run(); });
    }
    const listOf = t => fold(SEARCH_WORDS[t.id] || "");
    // every word somewhere in the chapter's own titles (its title and section titles, in every reading language) beats
    // the text alone: titles first, then section titles, then the text (Curió, 16 Dec)
    const scoreFor = (t, p, hay, title, he, titleX, volT) => {
      // a word is in a title or section title as typed or as any of its spellings and translations (Passover finds Pesach)
      const has = (x, w) => wre(w, p.he).test(x) || (CT.has(w) && CT.get(w).alt.some(r => r.test(x)));
      const inText = w => CT.has(w) && CT.get(w).ids.get(t.id);
      const got = p.words.filter(w => has(hay, w) || inText(w)).length;
      if (strict ? got < p.words.length : got < Math.min(2, p.words.length)) return [0, -1, 0];
      // a section is scored like a title: the whole phrase, or every word, in one section title lifts its chapter, and the row names it
      // (how much of the title the words fill is measured on the English title alone, not its translations beside it)
      const fit = (x, base, en = x) => { const ph = !p.he && has(x, p.s), all = p.words.every(w => has(x, w));
        const fill = Math.min(1, p.words.join("").length / Math.max(en.length, 1));   // how much of the title the words are
        return ph ? base + 1 + fill * .6 : all ? base - .5 + fill * 2 : 0; };   // kiddush: Laws of Kiddush before Shabbat Prayer and Kiddush
      // a Hebrew word is matched in the English titles only by its letters (ספירת as s-f-r-t), which is loose, so in a Hebrew
      // search the titles count less and the Hebrew text more (ספירת העומר finds Counting the Omer, not Borer)
      let best = 0, bi = -1;
      let secAll = 0;   // how many section titles carry every word, counted only where the chapter title has none of them (shehecheyanu: Berakhot of Thanksgiving and Joy)
      t.sectionTitles.forEach((x, i) => { const f = fit(tfold(x + " " + R(x) + " " + xlSecs(t, i)), p.he ? 2.5 : 4, fold(x)); if (f > 0 && (p.he || p.words.every(w => has(fold(x), w) || has(tfold(xlSecs(t, i)), w)))) secAll++; if (f > best) { best = f; bi = i; } });
      // the phrase or every word in the chapter title first, then the phrase or every word in one section title,
      // then some words in the title, then words anywhere in the chapter
      // a Hebrew word read whole, as a whole word (שופר as shofar), outranks the same word read without a prefix letter (ש + ופר, "Preface")
      const whole = p.he ? p.words.filter(w => (heW["w:" + w] = heW["w:" + w] || heLetters(w, true) || /$^/).test(title)).length * 1.5 : 0;
      // the text: up to 2.5 in all, always below a title (5+) or a whole section title (3.5+); its best section names the row
      // a word from the chapter's own word list (search-words.js: "keys" for Hotza'ah) was chosen for it by hand, so it ranks
      // above a word that is only somewhere in the text, still below the titles
      const list = Math.min(3, p.words.filter(w => !p.he && wre(w, false).test(listOf(t)) && !wre(w, false).test(title)).length * 1.2);
      let as = null; const tx = p.words.map(inText).filter(Boolean), text = Math.min(p.he ? 6 : 2.5, tx.reduce((a, o) => a + .2 + .8 * o.n, 0) * (p.he ? 2 : 1));
      const fullSec = bi >= 0;
      if (bi < 0) {   // no section title has every word: the one with the most of them names the row
        // (on a tie, the section where the text has the words most)
        const ts = tx.length ? tx.reduce((a, b) => b.n > a.n ? b : a).sec : -1;
        let m = 0; t.sectionTitles.forEach((x, i) => { const f = fold(x + " " + R(x) + " " + xlSecs(t, i)), c = p.words.filter(w => has(f, w)).length + (i === ts ? .5 : 0); if (c > m && c >= 1) { m = c; bi = i; } }); }
      if (bi < 0 && tx.length) { const o = tx.reduce((a, b) => b.n > a.n ? b : a); if (o.sec < t.sectionTitles.length) { bi = o.sec; as = o.as; } }
      // the chapter's own title first (in the reading language; another language's title counts less), then a section title.
      // A title with every word is not overtaken by another chapter's section title with the same words (candle lighting:
      // Lighting Shabbat Candles, not a section of Ḥanuka's chapter).
      // A word in the book's name counts with the chapter's title (sick on shabbat: Sick People, in the book Shabbat).
      // Every word in the titles, or in the chapter's own word list once one is in its title, lifts it (lighting candles
      // friday: Lighting Shabbat Candles, whose list has "friday", before Ḥanuka's chapter with a Friday section).
      let ft = fit(title, p.he ? 3 : 5, fold(t.title)) || fit(titleX, p.he ? 2 : 3.5);
      if (!ft && !p.he && p.words.length > 1 && p.words.some(w => has(title, w)) && p.words.every(w => has(title, w) || has(volT, w))) ft = 4.6;
      // the Hebrew title has the words as a whole word (הלכות קידוש), not inside another (קידושין)
      // each word may carry a prefix letter (מצוות תפילין finds מצוות התפילין), and a chapter titled "the mitzva of" the
      // words is the chapter on them (תפילין: The Mitzva of Tefillin before Making Tefillin)
      const heEsc = x => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), heWs = p.heQ ? p.heQ.split(/\s+/).filter(Boolean) : [];
      const heRe = heWs.length && (heW["t:" + p.heQ] = heW["t:" + p.heQ] || new RegExp("(?:^|[^\u05d0-\u05ea])" + heWs.map(w => "[והבלמכש]?" + heEsc(w)).join("\\s+") + "(?![\u05d0-\u05ea])"));
      const heMitzva = heWs.length && (heW["m:" + p.heQ] = heW["m:" + p.heQ] || new RegExp("^מצו?ות\\s+" + heWs.map(w => "[ה]?" + heEsc(w.replace(/^מצו?ות$/, ""))).filter(x => x !== "[ה]?").join("\\s+") + "(?![\u05d0-\u05ea])"));
      const heT = !p.heQ ? 0 : heRe.test(he) ? 7 + (heMitzva.test(he) ? .5 : 0) : he.includes(p.heQ) ? 5 : 0;
      return [Math.max(heT, ft || best) + (ft ? 0 : Math.min(.9, (secAll > 1 ? secAll : 0) * .2)) + whole - (t.n === 0 ? 1.5 : 0)
        + p.words.filter(w => has(title, w)).length * .6 + got * .3 + text + list + (p.words.every(w => has(heads(t), w)) || (!p.he && p.words.some(w => has(title, w)) && p.words.every(w => has(heads(t), w) || wre(w, false).test(listOf(t)))) ? 3 : 0), bi, got, as, fullSec];
    };
    const extra = new Map();   // chapters found only through search-words.js, and the words that found them
    const find = () => TRACKS.map(t => {
        const he = `${t.titleHe || (((window.PH_TITLES_HE || {}).ch || {})[t.id] || {}).t || ""} ${t.vol.heb || ""}`;   // an official English chapter has its Hebrew title in titles-he.js
        const own = tfold(`${t.title} ${R(t.title)} ${xlTitles(t)} ${xlLoose(t)} ${t.sectionTitles.join(" ")} ${t.sectionTitles.map((x, i) => R(x) + " " + xlSecs(t, i)).join(" ")} ${t.vol.title} ${t.tags.map(g => TOPIC_LABEL[g]).join(" ")}`);
        const hay = own + " " + fold(SEARCH_WORDS[t.id] || "");
        if (neg.some(w => wre(w, /[\u05d0-\u05ea]/.test(w)).test(/[\u05d0-\u05ea]/.test(w) ? hay + " " + he : hay))) return { t, sc: 0 };
        if (!plan.length) return { t, sc: 1, got: 1 };
        const title = tfold(t.title + " " + R(t.title) + " " + xlTitle(t, rl)), titleX = tfold(xlTitles(t)), volT = fold(`${t.vol.title} ${R(t.vol.title)} ${t.vol.short || ""}`);
        let sc = 0, bi = -1, got = 0, best = null;
        let as = null, fs = false;
        for (const p of plan) { const [x0, i, g, a, f] = scoreFor(t, p, hay, title, he, titleX, volT), x = p.syn && x0 > 0 ? x0 - p.syn : x0; if (x > sc) {   // another name for the word counts a little less than the word itself (lulav: Taking the Lulav before The Four Species)
          sc = x; bi = i; got = g; best = p; as = a; fs = f; } }
        if (bi >= 0) why.set(t, bi); if (as) textAs.set(t, as); else textAs.delete(t); if (fs) fullSec.add(t); else fullSec.delete(t);
        if (best && !best.he) { const w = best.words.filter(w => wre(w, false).test(hay) && !wre(w, false).test(own)); if (w.length) extra.set(t, w); }
        return { t, sc, got }; })
      .filter(r => r.sc > .4).sort((a, b) => (strict ? 0 : b.got - a.got) || b.sc - a.sc).map(r => r.t);
    // AND stays the rule (Curió, 16 Dec). Only when no chapter has every word does search show the chapters that have most
    // of them (at least two), most words first, under a line that says so.
    let most = false;
    if (s.length > 1 && (plan.length || neg.length)) {
      res = find().filter(okKind);
      if (!res.length && plan.some(p => p.words.length > 1)) { strict = false; why.clear(); extra.clear(); res = find().filter(okKind); most = res.length > 0; }
    }
    else if (act) res = TRACKS.filter(t => t.tags.includes(act.dataset.tag));
    else if (k) res = TRACKS.slice();
    res = res.filter(okKind);
    const typed = (w, t) => (q.match(/[^\s"]+/g) || []).find(x => fold(x.replace(/^-/, "")) === w)
      || (t && (SEARCH_WORDS[t.id] || "").split(/\s+/).find(x => fold(x) === w)) || w;   // never the folded form ("speh" for "speech")   // the word as the reader typed it, not its folded form
    // found in the text, not a title: say so, and in which spelling or language when it is not the one typed (Sabbath, as Shabbat)
    const asOf = t => { const m = textAs.get(t); if (!m) return ""; const ix = FZ.IDX[m.l], f = ix.shown.get(m.i) || ix.words[m.i], typedW = (q.match(/[^\s"]+/g) || []).map(x => FZ.fold(x));
      return ` · in the text${typedW.includes(FZ.fold(f)) ? "" : `, as “${FZ.isTerm(f) ? f[0].toUpperCase() + f.slice(1) : f}”`}`; };
    // the words we list are English: a reader using another interface language sees only the words they typed
    const extraWhy = t => { const own = (q.match(/[^\s"]+/g) || []).map(x => fold(x.replace(/^-/, ""))), en = !(window.PEARLS_UI && PEARLS_UI.lang && PEARLS_UI.lang !== "en"),
        ws = extra.get(t).filter(w => en || own.includes(w));
      return ws.length ? `Matched ${ws.map(w => `“${typed(w, t)}”`).join(", ")}, ${ws.length > 1 ? "words" : "a word"} we list for this chapter` : "Found through words we list for this chapter"; };
    const whyNo = t => secMove(t, why.get(t) + 1, "en", edShown(t)) || 0;   // search counts sections as the English titles do
    const whyOf = t => why.has(t) && whyNo(t) && (fullSec.has(t) || !extra.has(t)) ? `§${whyNo(t)} ${secTitle(t, whyNo(t) - 1).replace(/^\s*\d+\s*(?:\.|–|-)\s+/, "")}${asOf(t)}` : extra.has(t) ? extraWhy(t) : "";
    // like a search engine: the corrected word is searched, and what was typed is one tap away
    const fixLine = notes.length && res.length ? `<p class="note searchfix">Showing results for ${notes.map(n => `<b>${esc(/^\p{Lu}/u.test(typed(n.w)) || FZ.isTerm(n.show) ? n.show[0].toUpperCase() + n.show.slice(1) : n.show)}</b>`).join(", ")} · Search for ${notes.map(n => `<button class="linkbtn" data-exact="${esc(n.w)}">“${esc(typed(n.w))}”</button>`).join(", ")} instead</p>` : "";
    const meanLine = means.length && !notes.length ? `<p class="note searchfix">Did you mean ${means.map(n => `<button class="linkbtn" data-alt="${esc(n.w)}">${esc(n.show[0].toUpperCase() + n.show.slice(1))}</button>`).join(", ")}?</p>` : "";
    const loadLine = loading ? `<p class="note searchload">Also searching the text of every chapter…</p>`
      : textOff ? `<p class="note searchload">${navigator.onLine === false ? "You're offline, so only the titles were searched. Reconnect to search inside the chapters." : "Only the titles were searched. The search inside the chapters didn't load. Try again in a moment."}</p>` : "";
    // like a music app: a few ways to finish what is being typed, the books whose name matches, and the best chapter as a top result
    const sw = s.split(/\s+/).filter(Boolean), suggs = [];
    // (only while a word is unfinished: once the last word is a whole word of the books, kiddush, the results show uncovered)
    const lastWhole = FZ && FZ.ready && (w => w && flangs.some(l => FZ.IDX[l] && FZ.IDX[l].at.has(/[\u05d0-\u05ea]/.test(w) ? w.replace(/[\u0591-\u05c7"'׳״]/g, "") : FZ.fold(w))))((q.match(/[^\s"]+$/) || [""])[0]);
    if (s.length > 1 && !act && !lastWhole && document.activeElement === $("#q")) {
      const seen = new Set([s]);
      for (const c of [...searchLog(), ...SUGG()]) { const f = fold(c); if (seen.has(f) || !(f.startsWith(s) || f.includes(" " + s))) continue; seen.add(f); suggs.push(c); if (suggs.length === 4) break; }
    }
    const bold = c => c.toLowerCase().startsWith(q.toLowerCase()) ? `<b>${esc(c.slice(0, q.length))}</b>${esc(c.slice(q.length))}` : esc(c);
    // the suggestions open over the page, under the box, so the results below never move while typing
    const sgEl = $("#suggs"); sgEl.hidden = !suggs.length; $("#q").setAttribute("aria-expanded", suggs.length ? "true" : "false");
    sgEl.innerHTML = suggs.length ? `${KEYS_HINT}${suggs.map(c => `<button class="sugg" role="option" data-sg="${esc(c)}">${I.search}<span>${bold(c)}</span></button>`).join("")}` : "";
    const suggHTML = "";
    // a book whose name has every word, or one of their spellings and other names (passover, shabbos: Laws of Pesah, Laws of Shabbat)
    const bookHas = (f, w) => wre(w, false).test(f) || (CT.has(w) && CT.get(w).alt.some(r => r.test(f)));
    const books = sw.length && !act ? VOLS.filter(v => { const f = tfold(R(v.title)) + " " + tfold(v.short || "");
      return sw.every(w => f.split(/[^\p{L}\p{N}]+/u).some(x => x.startsWith(w))) || plan.some(p => !p.he && p.words.length && p.words.every(w => bookHas(f, w))); }) : [];
    const booksHTML = books.length ? `<div class="sbooks">${books.map(v => `<button class="brow" data-act="vol" data-id="${v.book}">${cover(v)}<span><b>${esc(R(v.title))}</b><span class="m">Book · ${nCh(volTracks(v).length)}</span></span></button>`).join("")}</div>` : "";
    const shown = res.slice(0, s.length > 1 || act ? 40 : 400), top = s.length > 1 && !most && shown.length > 1;
    $("#results").innerHTML = suggHTML + fixLine + meanLine + loadLine + (most ? `<p class="note searchmost">No chapter has all your words. These have some of them, most words first.</p>` : "") + booksHTML
      + (res.length ? shown.map((t, i) => trackRow(t, { why: whyOf(t), top: top && !i })).join("")
      : (s || act ? `<div class="empty">Nothing matches ${/^".*"$/.test(q) ? esc(q.replace(/^"|"$/g, "“").replace(/“$/, "”")) : `“${esc(q)}”`}${k ? ` in ${KIND()[k].label}` : ""}. Try a broader word${k ? " or All" : ""}.${SEARCH_HINT}</div>` : ""
        + (searchLog().length ? `<section class="scomp"><div class="sec-h"><h2>Recent searches</h2><button class="linkbtn" data-sclear>Clear searches</button></div><div class="chips recentq">${searchLog().map(x => `<span class="chip rq"><button class="rqgo" data-rq="${esc(x)}">${esc(x)}</button><button class="rqx" data-rqx="${esc(x)}" aria-label="Remove “${esc(x)}”">${I.x}</button></span>`).join("")}</div></section>` : "")
        + (state.history.some(h => BYID[h.id]) ? `<section class="scomp"><div class="sec-h"><h2>Recently opened</h2><button class="linkbtn" data-go="history">All history</button></div><div class="panel readch histlist">${state.history.filter(h => BYID[h.id]).slice(0, 3).map(h => historyRow(h)).join("")}</div></section>` : "")
        + `<p class="note stip">Searches the titles, sections and full text of ${TRACKS.length} chapters. Put words in quotes to find them together (“fish with milk”). Type OR between two words to find either one (fish OR milk), and a minus to leave one out (fish -bones).</p>`));
    // a screen reader hears how many chapters were found once the list settles (WCAG 4.1.3)
    const st = $("#sstat"), said = s.length > 1 || act ? (res.length ? `${res.length} ${res.length === 1 ? "chapter" : "chapters"} found` : "Nothing matches your search") : "";
    if (st && st.dataset.said !== said) { st.dataset.said = said; st.textContent = said; }
  };
  const clr = view.querySelector(".sclear");
  // results follow the typing after a short pause, so the list doesn't redraw on every letter
  let tick = 0;
  $("#q").oninput = () => { view._exact = new Set(); view._alt = new Set(); clr.hidden = !$("#q").value; clearTimeout(tick); tick = setTimeout(() => { if (view.querySelector("#q")) run(); }, $("#q").value.trim().length > 1 ? 220 : 0); };
  const sgClose = () => setTimeout(() => { const sg = view.querySelector("#suggs"); if (!sg) return; const a = document.activeElement; if (a !== $("#q") && !(a && a.closest && a.closest("#suggs"))) { sg.hidden = true; $("#q").setAttribute("aria-expanded", "false"); } }, 120);
  $("#q").addEventListener("blur", sgClose); $("#suggs").addEventListener("focusout", sgClose);
  // Escape closes the suggestions; it never wipes what was typed (the browser's own search box would), the × does that
  view.firstElementChild.addEventListener("keydown", e => { if (e.key !== "Escape") return;
    if (!$("#suggs").hidden) { e.preventDefault(); e.stopPropagation(); $("#suggs").hidden = true; $("#q").setAttribute("aria-expanded", "false"); $("#q").focus(); }
    else if (e.target === $("#q")) e.preventDefault(); });
  clr.onclick = () => { $("#q").value = ""; clr.hidden = true; view._exact = new Set(); view._alt = new Set(); run(); $("#q").focus(); };
  // ↑ ↓ move through the suggestions and results, Enter opens one; ↑ from the first goes back to the box
  const stops = () => [...view.querySelectorAll("#suggs:not([hidden]) .sugg, #results .trk .txt")];
  view.firstElementChild.addEventListener("keydown", e => {   // the page's own box, rebuilt on each visit, so the handler is never added twice
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const all = stops(), i = all.indexOf(document.activeElement), inBox = document.activeElement === $("#q");
    if (!inBox && i < 0) return; e.preventDefault();
    if (inBox) { if (e.key === "ArrowDown" && all[0]) all[0].focus(); return; }
    if (e.key === "ArrowUp" && i === 0) { $("#q").focus(); return; }
    const n = all[i + (e.key === "ArrowDown" ? 1 : -1)]; if (n) { n.focus(); n.scrollIntoView({ block: "nearest" }); } });
  $("#q").addEventListener("focus", () => { if ($("#q").value.trim().length > 1 && !view.querySelector(".suggs")) run(); });
  // a search is remembered once the reader acts on it: opens a result, or presses Enter
  const keep = () => { const v = $("#q") && $("#q").value.trim(); if (v.length > 1) searchLog(v); };
  $("#q").addEventListener("keydown", e => { if (e.key === "Enter") { clearTimeout(tick); keep(); run(); $("#suggs").hidden = true; $("#q").setAttribute("aria-expanded", "false"); } });
  $("#results").addEventListener("click", e => {
    if (e.target.closest(".trk")) keep();
    const g = e.target.closest("[data-rq]"), x = e.target.closest("[data-rqx]");
    if (x) { searchLog(null, x.dataset.rqx); run(); return; }
    if (g) { $("#q").value = g.dataset.rq; view._exact = new Set(); view._alt = new Set(); run(); return; }
    if (e.target.closest("[data-sclear]")) { searchLog(null, true); run(); return; }
  });
  $("#suggs").addEventListener("click", e => { const sg = e.target.closest("[data-sg]"); if (!sg) return;
    $("#q").value = sg.dataset.sg; clr.hidden = false; view._exact = new Set(); view._alt = new Set(); searchLog(sg.dataset.sg); $("#suggs").hidden = true; $("#q").setAttribute("aria-expanded", "false"); run(); });
  $("#results").addEventListener("click", e => { const b = e.target.closest("[data-exact],[data-alt]"); if (!b) return;
    if (b.dataset.alt) (view._alt || (view._alt = new Set())).add(b.dataset.alt); else (view._exact || (view._exact = new Set())).add(b.dataset.exact); run(); });
  const kc = view.querySelector(".kindchips"); if (kc) kc.onclick = e => { const b = e.target.closest("[data-skind]"); if (!b) return;
    state.prefs.searchKind = b.dataset.skind; save.prefs();
    view.querySelectorAll(".kindchips .chip").forEach(c => { c.classList.toggle("on", c === b); c.setAttribute("aria-pressed", c === b); }); run(); };
  $("#topics").onclick = e => { const b = e.target.closest(".chip"); if (!b) return; const on = b.classList.contains("on"); view.querySelectorAll("#topics .chip").forEach(c => { c.classList.remove("on"); c.setAttribute("aria-pressed", "false"); }); if (!on) { b.classList.add("on"); b.setAttribute("aria-pressed", "true"); } $("#q").value = ""; run(); };
  run();
  // the word indexes load while the page opens, not on the first letter, so results don't reshuffle when they arrive
  const FZ0 = window.PEARLS_SEARCH, rl0 = state.prefs.read, fl0 = ["en", ...(["es", "pt", "fr"].includes(rl0) ? [rl0] : []), ...(rl0 === "he" || rl0 === "both" ? ["he"] : [])];
  if (FZ0 && !(FZ0.ready && fl0.every(FZ0.has))) (window.requestIdleCallback || setTimeout)(() => FZ0.need(fl0).then(() => { if (view.querySelector("#q") && $("#q").value.trim().length > 1) run(); }));
  if (window.PEARLS_LAZY) (window.requestIdleCallback || setTimeout)(() => PEARLS_LAZY.need(["xl", ...fl0.includes("he") ? ["he"] : []]).then(xlIndex, () => {}));
}

/* ---------- mini player & now playing ---------- */
const mini = $("#mini");
const PLAY_ICON_BOOK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h10M4 12h10M4 17h10M17 9l3 3-3 3"/></svg>';   // the chapters in a row and an arrow on: continue the book, then the next one
function sleepOn() { return !!(P.sleepAt || P.sleepEnd || P.sleepSec); }
function sleepLeft() { return fmt(Math.max(0, (P.sleepAt - Date.now()) / 1000)); }
function sleepLabel() { return P.sleepAt ? `Sleep timer: ${sleepLeft()}` : P.sleepEnd ? "Stops after this chapter" : P.sleepSec > 1 ? `Stops after this section and ${P.sleepSec - 1} more` : P.sleepSec ? "Stops after this section" : "Sleep timer"; }
function sleepBtn() {   // the sleep timer sits in the mini player's own row, not only in Now Playing (Curió had never found it there); while it runs it shows what is left
  const on = sleepOn(), lab = sleepLabel();
  return on ? `<button class="sleepchip" data-act="sleep" aria-pressed="true" aria-label="${lab}" title="${lab}">${I.moon}${P.sleepAt ? `<span class="sleepcd">${sleepLeft()}</span>` : ""}</button>`
    : `<button class="iconbtn msleep" data-act="sleep" aria-pressed="false" aria-label="${lab}" title="${lab}">${I.moon}</button>`;
}
function modeToggle(m) { setPlayMode(m); renderMini(); toast(PLAY_MODES.find(x => x[0] === m)[1]); }
function mTools(t, labelled) {   // the mini player's Favorite / Playlist / More (and play order); on phones a row of its own, on wider screens beside the title
  const on = state.likes.has(t.id);
  const m = playMode(), rep = { repeatAll: ["repeat", "Repeat: the queue"], repeat1: ["repeat1", "Repeat: this chapter"], repeatSec: ["repeat1", "Repeat: this section"] }[m];
  return `${labelled ? `<button class="iconbtn mact ${m === "shuffle" ? "on" : ""}" data-act="mshuffle" aria-pressed="${m === "shuffle"}" aria-label="Shuffle" title="Shuffle">${I.shuffle}</button>
      <button class="iconbtn mact ${rep ? "on" : ""} ${m === "repeatSec" ? "sec" : ""}" data-act="mrepeat" aria-pressed="${!!rep}" aria-label="${rep ? rep[1] : "Repeat: off"}" title="${rep ? rep[1] : "Repeat: off"}">${I[rep ? rep[0] : "repeat"]}</button>
      <button class="iconbtn mact ${m === "book" ? "on" : ""}" data-act="mbook" aria-pressed="${m === "book"}" aria-label="Continue the book, then the next book" title="Continue the book, then the next book">${PLAY_ICON_BOOK}</button>` : ""}
      <button class="iconbtn mact ${on ? "on" : ""}" data-act="like" data-id="${t.id}" aria-label="Favorite" title="Favorite">${on ? I.heartOn : I.heart}</button>
      ${labelled ? `<button class="iconbtn mact" data-act="addto" data-id="${t.id}" aria-label="Add to playlist" title="Add to playlist">${I.plus}</button>` : ""}
      <button class="iconbtn mact" data-act="trackmenu" data-id="${t.id}" aria-label="More: Review, Study later, Play next" title="More: Review, Study later, Play next">${I.more}</button>`;
}
function renderMini() {
  paintCar();
  document.body.classList.toggle("studyplay", !audio.paused);   // Study mode keeps the player only while something plays
  const t = cur(); mini.hidden = !t; if (!t) { document.body.classList.remove("has-mini"); return; }
  const full = !!state.prefs.miniFull;   // 2.8: one row by default, the whole control bar when opened
  document.body.classList.add("has-mini"); document.body.classList.toggle("mini-full", full);
  requestAnimationFrame(() => document.body.style.setProperty("--mini-h", mini.offsetHeight + "px"));
  mini.classList.toggle("compact", !full); mini.classList.add("tint"); mini.setAttribute("style", coverStyle(t.vol));
  mini.innerHTML = `<button type="button" class="mgrip" aria-label="Move the player" title="Drag to move the player. Double-tap to put it back."><i></i></button><div class="mrow">${art(t)}<button class="txtbtn" data-act="np"><span class="sr">Open player</span><div class="t">${titleHTML(t)}</div><div class="m">${esc(R(t.vol.short))} · ch. ${t.n} · section ${P.part + 1} of ${nParts(t)}</div></button>
      <span class="mwide">${mTools(t)}</span>
      <button class="langpill" data-act="langsheet" data-id="${t.id}" aria-haspopup="dialog" aria-label="${esc(langShort())}: language ${esc(langPillName())}. Change"><b>${esc(langShort())}</b></button>${P.lang !== "he" ? followBtn("iconbtn mfollow") : ""}${sleepBtn()}
      <button class="iconbtn mplay" data-act="toggle" aria-label="${audio.paused ? "Play" : "Pause"}">${audio.paused ? I.play : I.pause}</button>
      <button class="iconbtn mexp" data-act="miniexp" aria-label="${full ? "Fewer controls" : "More controls"}" aria-expanded="${full}">${full ? I.down : I.up}</button>
      <button class="iconbtn mclose" data-act="closeplayer" aria-label="Close player">${I.x}</button></div>
    <div class="mquick"><button class="mchip mtext" data-act="readalong" data-id="${t.id}" aria-label="Open the text at section ${P.part + 1}" title="Open the text at section ${P.part + 1}">${I.read}<span class="mchip-t">Open the text</span></button>${P.lang === "tts" ? aiPillHTML() : ""}</div>
    ${voiceCapHTML()}<div class="mbar" aria-hidden="true"><i id="mBar"></i></div>
    <div class="mtools">${mTools(t, true)}</div>
    <div class="mseek"><span id="mCur">0:00</span><input type="range" id="miniSeek" min="0" step="1" value="0" aria-label="Seek"><span id="mLeft">–</span></div>
    <div class="mctl">
      <button class="speedbtn" data-act="speed" aria-label="Speed ${state.speed}×">${state.speed}×</button>
      <button class="iconbtn" data-act="b15" aria-label="Back ${skipB()} seconds">${skipIc("b")}</button>
      <button class="iconbtn" data-act="prev" aria-label="Previous section">${I.prev}</button>
      <button class="iconbtn big" data-act="toggle" aria-label="${audio.paused ? "Play" : "Pause"}">${audio.paused ? I.play : I.pause}</button>
      <button class="iconbtn" data-act="next" aria-label="Next section">${I.next}</button>
      <button class="iconbtn" data-act="f30" aria-label="Forward ${skipF()} seconds">${skipIc("f")}</button>
    </div>`;
  const ms = $("#miniSeek", mini);
  ms.oninput = () => { ms._drag = true; $("#mCur").textContent = fmt(+ms.value); };
  ms.onchange = () => { audio.currentTime = +ms.value; ms._drag = false; };
  updateProgress(); miniClamp();
}
/* Drag the mini player: the grip moves it, the offset is kept on this device (not synced), and it is pulled back on screen after a resize or rotation. */
const MINI_POS = "pearls:miniPos";
let miniOff = (() => { try { const o = JSON.parse(localStorage.getItem(MINI_POS)); return o && isFinite(o.x) && isFinite(o.y) ? { x: +o.x, y: +o.y } : { x: 0, y: 0 }; } catch { return { x: 0, y: 0 }; } })();
function miniApply() {
  document.body.style.setProperty("--mini-dx", miniOff.x + "px"); document.body.style.setProperty("--mini-dy", miniOff.y + "px");
  document.body.classList.toggle("mini-moved", !!(miniOff.x || miniOff.y));
}
function miniSave() { try { if (miniOff.x || miniOff.y) localStorage.setItem(MINI_POS, JSON.stringify(miniOff)); else localStorage.removeItem(MINI_POS); } catch {} }
function miniClamp(save) {
  if (mini.hidden) return;
  const r = mini.getBoundingClientRect(); if (!r.width) return;
  const bx = r.left - miniOff.x, by = r.top - miniOff.y, m = 6, vw = innerWidth, vh = innerHeight;
  const nx = Math.min(Math.max(miniOff.x, m - bx), Math.max(m - bx, vw - m - (bx + r.width)));
  const ny = Math.min(Math.max(miniOff.y, m - by), Math.max(m - by, vh - m - (by + r.height)));
  if (nx !== miniOff.x || ny !== miniOff.y) { miniOff = { x: nx, y: ny }; if (save !== false) miniSave(); }
  miniApply();
}
(function miniDrag() {
  let d = null;
  mini.addEventListener("pointerdown", e => {
    const g = e.target.closest(".mgrip"); if (!g || (e.pointerType === "mouse" && e.button !== 0)) return;
    d = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: miniOff.x, oy: miniOff.y };
    try { g.setPointerCapture(e.pointerId); } catch {} mini.classList.add("dragging"); e.preventDefault();
  });
  mini.addEventListener("pointermove", e => {
    if (!d || e.pointerId !== d.id) return;
    miniOff = { x: d.ox + e.clientX - d.sx, y: d.oy + e.clientY - d.sy }; miniApply(); miniClamp(false);
  });
  const end = e => { if (!d || e.pointerId !== d.id) return; d = null; mini.classList.remove("dragging"); miniClamp(); miniSave(); };
  mini.addEventListener("pointerup", end); mini.addEventListener("pointercancel", end);
  mini.addEventListener("dblclick", e => { if (e.target.closest(".mgrip")) { miniOff = { x: 0, y: 0 }; miniApply(); miniSave(); } });
  mini.addEventListener("keydown", e => {
    if (!e.target.closest(".mgrip")) return;
    if (e.key === "Home") { e.preventDefault(); miniOff = { x: 0, y: 0 }; miniApply(); miniSave(); return; }   // the keyboard's double tap
    const k = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] }[e.key]; if (!k) return;
    e.preventDefault(); miniOff = { x: miniOff.x + k[0], y: miniOff.y + k[1] }; miniClamp(); miniSave();
  });
  addEventListener("resize", () => miniClamp()); addEventListener("orientationchange", () => setTimeout(miniClamp, 250));
  miniApply();
})();
function updateProgress() {
  const pct = audio.duration ? audio.currentTime / audio.duration * 100 : 0;
  const ms = $("#miniSeek"); if (ms && !ms._drag) { ms.max = audio.duration || 0; ms.value = audio.currentTime; ms.style.setProperty("--p", pct + "%"); }
  const mb = $("#mBar"); if (mb) mb.style.width = pct + "%";
  const mc = $("#mCur"), ml = $("#mLeft"); if (mc && !(ms && ms._drag)) mc.textContent = fmt(audio.currentTime); if (ml) ml.textContent = audio.duration ? "-" + fmt(Math.max(0, audio.duration - audio.currentTime)) : "–";
  const sk = $("#seek"); if (sk && !sk._drag) { sk.max = audio.duration || dur(cur() || {}) || 0; sk.value = audio.currentTime; }
  const a = $("#tCur"), b = $("#tLeft"); if (a) a.textContent = fmt(audio.currentTime); if (b) b.textContent = "-" + fmt(Math.max(0, (audio.duration || 0) - audio.currentTime));
  if (P.sleepAt) { const sl = $("#sleepPill span"); if (sl) sl.textContent = sleepLabel(); const cd = $("#mini .sleepcd"); if (cd) cd.textContent = sleepLeft(); }
}
function refreshPlaying() {
  paintNowSec(); paintFM(); SPEC.wire();
  const al = $(".along"); if (al && location.hash.length < 2) al.outerHTML = alongCard() || "<span></span>";
  document.querySelectorAll(".trk[data-id]").forEach(el => {
    const on = cur() && el.dataset.id === cur().id; el.classList.toggle("playing", !!on); el.classList.toggle("paused", !!on && audio.paused);
    const t = el.querySelector(".t"); if (!t) return; const eq = t.querySelector(".eq");
    if (on && !eq) t.insertAdjacentHTML("afterbegin", '<span class="eq"><i></i><i></i><i></i></span>'); if (!on && eq) eq.remove();
  });
}
let npEl = null;
/* condition 1 for what is playing: who made the recording (or that an AI voice reads), and the link back. Now Playing and car mode. */
function playCredit(t) {
  const x = P.lang === "tts" ? xlListen(t) : "";   // read in Português, Español or Français
  return `<p class="phcredit">${x ? `AI voice reading ${XL.ch[t.id][x].o ? "Har Bracha's translation of" : "an AI translation of"} <i>Peninei Halakha</i> by Rabbi Eliezer Melamed` : P.lang === "tts" ? `AI voice reading ${heVol(t) ? "an AI translation of" : "Har Bracha's English of"} <i>Peninei Halakha</i> by Rabbi Eliezer Melamed` : `Recording: Yeshivat Har Bracha · <i>Peninei Halakha</i> by Rabbi Eliezer Melamed`} · <a href="${phPage(t, P.part + 1, x ? phLangOf(t) : P.lang === "en" || (P.lang === "tts" && !heVol(t)) ? "en" : "he")}" target="_blank" rel="noopener">ph.yhb.org.il ↗</a></p>`;
}
function openNP() {
  const t = cur(); if (!t) return; closeNP();
  npEl = document.createElement("div"); npEl.className = "sheet"; npEl.setAttribute("role", "dialog"); npEl.setAttribute("aria-modal", "true"); npEl.setAttribute("aria-label", "Now playing");
  document.body.appendChild(npEl); syncNP(true);
  npRelease = holdFocus(npEl, { start: "#npPlay", backSel: ".mini .txtbtn", onEscape: () => history.back() });
  history.pushState({ np: 1 }, "");
}
let npRelease = null;
function closeNP() { if (npEl) { npEl.remove(); npEl = null; } if (npRelease) { const r = npRelease; npRelease = null; r(); } }
function syncNP(full) {
  if (!npEl) return; const t = cur(); if (!t) return closeNP();
  const liked = state.likes.has(t.id);
  if (full || npEl.dataset.id !== t.id + ':' + P.part + ':' + P.lang) {
    npEl.dataset.id = t.id + ':' + P.part + ':' + P.lang;
    setTimeout(() => fillNPText(t, (nowSec(t) || 0) - 1), 0);
    const upnext = upcoming(3).filter(i => i !== t.id).map(i => BYID[i]).filter(Boolean), pm = PLAY_MODES.find(x => x[0] === playMode());
    keepFocusIn(npEl, () => {
    npEl.innerHTML = `<div class="sheet-h"><button class="iconbtn" data-act="npclose" aria-label="Close">${I.down}</button>
        <div class="eyebrow">${P.ctx === "radio" ? "Pearls FM · on air" : P.ctx ? esc(P.ctx) : "Now playing"}</div><span style="display:flex"><button class="iconbtn" data-act="spelling" aria-label="Settings">${I.gear}</button><button class="iconbtn" data-act="trackmenu" data-id="${t.id}" aria-label="More">${I.more}</button></span></div>
      <div class="np"><div class="npstage tint" style="${coverStyle(t.vol)}">${cover(t.vol, "bigart")}${specBlock("np-spec")}</div>
        <div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start"><div style="min-width:0"><div class="tt">${titleHTML(t)}</div>
          <div class="vv">${esc(R(t.vol.title))} · chapter ${t.n} · <span lang="he" dir="rtl">${esc(t.vol.heb)}</span></div>
          <div class="vv" style="color:var(--gold-2)">Section ${P.part + 1} of ${nParts(t)}${nowTitle(t) ? ` · ${esc(nowTitle(t))}` : ""}</div>
          ${playCredit(t)}</div>
          <button class="iconbtn ${liked ? "on" : ""}" id="npLike" data-act="like" data-id="${t.id}" aria-label="Like">${liked ? I.heartOn : I.heart}</button></div>
        <button class="btn line readalong" data-act="readalong" data-id="${t.id}">${I.read}<span>Read along<small>${heVol(t) && !t.translated ? "The Hebrew text" : "The text"} of section ${nowSec(t) || P.part + 1}, where you are</small></span></button>
        <div><input type="range" class="seek" id="seek" min="0" step="1" aria-label="Seek"><div class="times"><span id="tCur">0:00</span><span id="tLeft">–</span></div></div>
        <div class="ctrls"><button class="sm" data-act="prev" aria-label="Previous">${I.prev}</button>
          <button class="skip" data-act="b15" aria-label="Back ${skipB()} seconds">${skipIc("b")}</button>
          <button class="play" data-act="toggle" id="npPlay" aria-label="Play or pause">${audio.paused ? I.play : I.pause}</button>
          <button class="skip" data-act="f30" aria-label="Forward ${skipF()} seconds">${skipIc("f")}</button>
          <button class="sm" data-act="next" aria-label="Next">${I.next}</button></div>
        <div class="nplang"><button class="langpill" data-act="langsheet" data-id="${t.id}" aria-haspopup="dialog" aria-label="Language: ${esc(langPillName())}. Change">${I.lang}<b>${esc(langPillName())}</b></button>
          <p class="note langnote" data-langnote="${t.id}">${audioNote(t)}</p></div>${voiceTipHTML("np-tip")}
        <div class="nptext" id="npText" aria-label="The text of this section"><div class="loading"><div class="spin"></div></div></div>
        <div class="np-tools">${P.lang !== "he" ? followBtn("pill") : ""}
          <button class="pill" data-act="speed" id="speedPill" aria-label="Speed ${state.speed}×">${state.speed}×</button>
          <button class="pill ${sleepOn() ? "on" : ""}" data-act="sleep" id="sleepPill" aria-pressed="${sleepOn()}">${I.moon}<span>${sleepLabel()}</span></button>
          <details class="np-more"${state.prefs.npMore ? " open" : ""}><summary class="pill">${I.more}More</summary><div class="np-tools">
          <button class="pill ${pm[0] !== "next" ? "on" : ""}" data-act="playmode">${I[pm[3]] || I.order}${pm[1]}</button>
          ${P.lang === "tts" ? `<button class="pill" data-act="voice">Voice</button>` : ""}
          <button class="pill" data-act="savemoment">${I.mark}Save this moment</button>
          <button class="pill" data-act="carmode">${I.car}Car mode</button>
          <button class="pill" data-act="addto" data-id="${t.id}">${I.plus}Playlist</button>
          <button class="pill ${state.prefs.spectrum ? "on" : ""}" data-act="spectrum" aria-pressed="${!!state.prefs.spectrum}">${I.wave || ""}Spectrum</button>
          <button class="pill ${onList("review", t.id) ? "on" : ""}" data-act="togglelist" data-list="review" data-id="${t.id}" aria-pressed="${onList("review", t.id)}">${I.repeat}Review</button>
          <button class="pill ${onList("later", t.id) ? "on" : ""}" data-act="togglelist" data-list="later" data-id="${t.id}" aria-pressed="${onList("later", t.id)}">${I.clock}Study later</button></div></details></div>
        ${upnext.length ? `<div><div class="eyebrow" style="margin-bottom:4px">Up next</div><div class="list">${upnext.map(u => trackRow(u, { openChapter: false })).join("")}</div></div>`
          : `<p class="note">${pm[0] === "repeat1" ? "This chapter will play again." : pm[0] === "repeatSec" ? "This section will play again." : "When this ends, Pearls keeps going with a recommendation."}</p>`}
      </div>`;
    }, "#npPlay");
    const sk = $("#seek", npEl);
    sk.oninput = () => { sk._drag = true; $("#tCur").textContent = fmt(+sk.value); };
    sk.onchange = () => { audio.currentTime = +sk.value; sk._drag = false; };
    const nm = $(".np-more", npEl); if (nm) nm.addEventListener("toggle", () => { state.prefs.npMore = nm.open; save.prefs(); });
  } else {
    const pb = $("#npPlay", npEl); if (pb) pb.innerHTML = audio.paused ? I.play : I.pause;
  }
  updateProgress();
}

/* ---------- reports: "this passage needs work" ----------
   A reader picks Report on a section (or selects words, then taps "Report these words"), says what kind of problem it
   is and, if they like, what it should say. The chapter, section, language, spelling and app version go with it on
   their own. It goes to pearls.pages.dev/api/report (webauth/reports.js); without a connection it waits in an outbox
   on the device and goes when there is one. Nothing changes in the text: Curió reads each report on /admin, and only
   approved fixes are applied, later, in the repo (work/corrections/README.md). */
const REPORT_KINDS = [["translation", "Translation"], ["spelling", "Spelling of a Hebrew word"], ["typo", "Typo or grammar"],
  ["citation", "Citation link"], ["hebrew", "Hebrew text"], ["audio", "Audio or voice"], ["other", "Something else"]];
const REPORT_BASE = window.PEARLS_REPORT_BASE != null ? window.PEARLS_REPORT_BASE
  : PEARLS_WEB_HOST.test(location.hostname) ? "" : store.get("syncBase", "https://pearls.pages.dev");
const reportShell = () => window.PEARLS_SHELL || (window.PearlsNative ? "android" : "web");
let repSel = null;   // the last words selected in the chapter: {id, sec, text, he, at}
function reportText(t, he) {
  if (!t) return "";
  if (he) return "he";
  if (xlOf(t)) return xlOfficial(t) ? "xl-official" : "xl-ai";
  return kindOf(t);
}
function reportDialog(opts = {}) {
  const t = opts.id ? BYID[opts.id] : null, sec = opts.sec || 0, general = !t;
  const opened = Date.now();
  const where = t ? `${esc(R(t.vol.title))} ${t.n}${sec ? ":" + sec : ""}` : "";
  const ai = t && (kindOf(t) === "ai" || (xlOf(t) && !xlOfficial(t)));
  const kind0 = opts.kind || (general ? "message" : "translation");
  dialog(`<h3>${general ? "Contact us" : "Report a problem"}</h3>
    <p class="note" style="margin:0">${general ? "A question, a mistake you noticed, an idea: it reaches the people who look after Pearls." : `${where}. ${ai ? "This is an AI translation, so your eyes help most. " : ""}Someone reads every report before anything in the text changes.`}</p>
    ${general ? "" : `<div class="field"><label>What kind of problem?</label><div class="chips repkinds">${REPORT_KINDS.map(([k, l]) => `<button class="chip ${k === kind0 ? "on" : ""}" data-kind="${k}" aria-pressed="${k === kind0}">${l}</button>`).join("")}</div></div>
    <div class="field"><label for="repQuote">The words</label><textarea id="repQuote" class="ta" rows="3" dir="auto" maxlength="1200" placeholder="Paste or type the words that need work">${esc(opts.quote || "")}</textarea></div>
    <div class="field"><label for="repFix">What should it say? (optional)</label><textarea id="repFix" class="ta" rows="2" dir="auto" maxlength="1200"></textarea></div>`}
    <div class="field"><label for="repNote">${general ? "Your message" : "Anything else? (optional)"}</label><textarea id="repNote" class="ta" rows="${general ? 5 : 2}" dir="auto" maxlength="2000"></textarea></div>
    <p class="note" style="margin:0">Pearls keeps no name or email with what you send.</p>
    <div class="hp" aria-hidden="true"><label>Leave this empty<input id="repWebsite" tabindex="-1" autocomplete="off"></label></div>
    <div style="display:flex;gap:10px;justify-content:flex-end"><button class="btn line" data-x>Cancel</button><button class="btn gold" data-ok>Send</button></div>`, (d, close) => {
    let kind = kind0;
    d.querySelectorAll("[data-kind]").forEach(b => b.onclick = () => { kind = b.dataset.kind; d.querySelectorAll("[data-kind]").forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); }); });
    $("[data-x]", d).onclick = close;
    setTimeout(() => { const f = $(general ? "#repNote" : opts.quote ? "#repFix" : "#repQuote", d); if (f) f.focus(); }, 50);
    $("[data-ok]", d).onclick = () => {
      const v = s => { const e = $(s, d); return e ? e.value.trim() : ""; };
      const rep = { kind, ch: t ? t.id : "", sec, lang: langPref(), text: reportText(t, opts.he), scheme: t ? scheme : "",
        quote: v("#repQuote"), fix: v("#repFix"), note: v("#repNote"), website: v("#repWebsite"),
        url: t ? `#ch-${t.id}` : "", app: { ver: window.PEARLS_VERSION || "", shell: reportShell() }, ms: Date.now() - opened };
      if (!rep.quote && !rep.fix && !rep.note) { const f = $(general ? "#repNote" : "#repQuote", d); f.focus(); toast(general ? "Write your message first" : "Say which words need work, or add a note"); return; }
      close(); reportSend(rep);
    };
  });
}
/* The server wants a ticket for each report (GET /api/report), at least a few seconds old, with a small proof of work on
   it: a few thousand hashes, under a second even on a slow phone. Bots that skip the page can't skip that. */
async function reportTicket(rep) {
  const r = await fetch(REPORT_BASE + "/api/report", { credentials: REPORT_BASE ? "omit" : "same-origin", cache: "no-store" });
  if (!r.ok) throw new Error("ticket " + r.status);
  const { c, bits, wait } = await r.json(), enc = new TextEncoder(), at = Date.now();
  const hex = b => [...b].map(x => x.toString(16).padStart(2, "0")).join("");
  const d = hex((new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(
    ["kind", "ch", "sec", "quote", "fix", "note"].map(k => String(rep[k] == null ? "" : rep[k])).join("\u0001")))).slice(0, 8)));
  let n = 0;
  for (; n < 5e6; n++) {
    const h = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(c + ":" + d + ":" + n)));
    let ok = true; for (let i = 0; i < bits && ok; i++) if (h[i >> 3] & (0x80 >> (i & 7))) ok = false;
    if (ok) break;
  }
  const left = (wait || 0) + 150 - (Date.now() - at);
  if (left > 0) await new Promise(res => setTimeout(res, left));
  return { c, n };
}
async function reportPost(rep, again) {
  const pow = await reportTicket(rep);
  const r = await fetch(REPORT_BASE + "/api/report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...rep, pow }),
    credentials: REPORT_BASE ? "omit" : "same-origin", cache: "no-store" });
  let j = {}; try { j = await r.json(); } catch {}
  if (r.status === 409 && j.retry && !again) return reportPost(rep, true);   // the ticket went stale (e.g. a new network): once more
  return { ok: r.ok, status: r.status, error: j.error || "" };
}
async function reportSend(rep) {
  try {
    const r = await reportPost(rep);
    if (r.ok) { toast("Thank you! Your report was sent"); return true; }
    if (r.status >= 400 && r.status < 500 && r.status !== 408) { toast(r.error || "That report couldn't be sent"); return false; }
  } catch {}
  const box = store.get("reportOutbox", []); box.push(rep); store.set("reportOutbox", box.slice(-30));
  toast("No connection: the report will be sent when you're online");
  return false;
}
async function reportFlush() {
  const box = store.get("reportOutbox", []); if (!box.length || reportFlush.busy) return;
  reportFlush.busy = true;
  const left = [];
  for (const rep of box) { try { const r = await reportPost(rep); if (!r.ok && (r.status >= 500 || r.status === 408)) left.push(rep); } catch { left.push(rep); } }
  store.set("reportOutbox", left); reportFlush.busy = false;
  if (left.length < box.length) toast(`Sent ${box.length - left.length === 1 ? "your waiting report" : `${box.length - left.length} waiting reports`}. Thank you!`);
}
window.addEventListener("online", () => reportFlush());
setTimeout(reportFlush, 4000);
// Selecting words in a chapter offers "Report these words" (the system's own copy menu stays as it was).
document.addEventListener("selectionchange", () => {
  clearTimeout(repSel && repSel.t);
  const s = window.getSelection(), txt = s && !s.isCollapsed ? String(s).trim() : "";
  const node = s && s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement);
  const secEl = node && node.closest && node.closest("#reader section[id^='sec-']");
  const m = location.hash.match(/^#ch-(\d\d-\d\d)/);
  let pill = document.querySelector(".reppill");
  if (!txt || !secEl || !m || txt.length < 2) { if (pill) pill.hidden = true; document.querySelectorAll(".sharepill, .cardpill").forEach(x => x.hidden = true); return; }
  repSel = { id: m[1], sec: +secEl.id.slice(4), text: txt.slice(0, 1200), he: !!node.closest('[lang^="he"]'), at: Date.now() };
  if (!pill) { pill = document.createElement("button"); pill.className = "reppill"; pill.type = "button"; pill.innerHTML = `${I.flag}<span>Report these words</span>`;
    pill.onpointerdown = e => e.preventDefault();   // keep the selection while tapping
    pill.onclick = () => { pill.hidden = true; const r = repSel; if (r) reportDialog({ id: r.id, sec: r.sec, quote: r.text, he: r.he }); };
    document.body.appendChild(pill); }
  let sp = document.querySelector(".sharepill");
  if (!sp) { sp = document.createElement("button"); sp.className = "reppill sharepill"; sp.type = "button"; sp.innerHTML = `${I.share}<span>Share these words</span>`;
    sp.onpointerdown = e => e.preventDefault();
    sp.onclick = () => { sp.hidden = true; const r = repSel; if (r) shareSelection(r); };
    document.body.appendChild(sp); }
  sp.hidden = false; pill.hidden = false;
  if (FEATURES.practice) {   // the study site: these words can go on a card of the reader's own (My cards)
    const lc = node.closest("[lang]"); repSel.lang = repSel.he ? "he" : (lc && lc.getAttribute("lang")) || "en";
    repSel.ai = !!node.closest(".ai-sec:not(.off-sec)");
    let cp = document.querySelector(".cardpill");
    if (!cp) { cp = document.createElement("button"); cp.className = "reppill cardpill"; cp.type = "button"; cp.innerHTML = `${I.plus}<span>Add to a card</span>`;
      cp.onpointerdown = e => e.preventDefault();
      cp.onclick = () => { document.querySelectorAll(".reppill").forEach(x => x.hidden = true); const r = repSel; if (r) mycAdd(r); };
      document.body.appendChild(cp); }
    cp.hidden = false;
  }
});

/* ---------- dialogs ---------- */
/* Every pop-up and full-screen sheet (16 Dec 2026 audit, learner audits 1.1 and 18 Dec item 1): it takes the focus when
   it opens and keeps Tab inside it, Escape closes it, a screen reader hears it as a dialog, and closing it (any way:
   Escape, the scrim, a button, or code removing it) hands the focus back to whatever opened it. dialog() builds the
   small pop-ups; holdFocus() is the same handling for the sheets that draw themselves (Now Playing, Car mode, "Still
   listening?"). Only the top layer answers the keys, so a menu opened from Now Playing closes before Now Playing does. */
let dlgN = 0;
const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])';
const LAYERS = [];
/* Option chips (text size, appearance, reading language, voice, topics, Home's filters) show which one is chosen with the class
   "on". A screen reader needs the same fact as aria-pressed (WCAG 4.1.2); this keeps the two together wherever a chip is drawn
   or changed, so no call site can forget it. */
const PRESS_SEL = '.chip[data-size], .chip[data-rfont], .chip[data-lh], .chip[data-mode], .chips .chip[data-read], .chip[data-pair], .opt[data-engine], #onbChips .chip, #topics .chip, .homechips .chip';
function pressSync(el) { const v = el.classList.contains("on") ? "true" : "false"; if (el.getAttribute("aria-pressed") !== v) el.setAttribute("aria-pressed", v); }
new MutationObserver(ms => { for (const m of ms) {
  if (m.type === "attributes") { if (m.target.matches && m.target.matches(PRESS_SEL)) pressSync(m.target); continue; }
  m.addedNodes.forEach(n => { if (n.nodeType !== 1) return; if (n.matches(PRESS_SEL)) pressSync(n); if (n.firstElementChild) n.querySelectorAll(PRESS_SEL).forEach(pressSync); }); } })
  .observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
function holdFocus(box, opts = {}) {
  const back = document.activeElement, layer = { box };
  LAYERS.push(layer);
  const onKey = e => {
    if (!box.isConnected) { release(false); return; }
    if (LAYERS[LAYERS.length - 1] !== layer) return;
    if (e.key === "Escape") { if (opts.onEscape) { e.preventDefault(); e.stopPropagation(); opts.onEscape(); } return; }
    if (e.key !== "Tab") return;
    const f = [...box.querySelectorAll(FOCUSABLE)].filter(x => x.offsetParent !== null || x === document.activeElement || getComputedStyle(x).position === "fixed");
    if (!f.length) { e.preventDefault(); box.focus(); return; }
    const first = f[0], last = f[f.length - 1];
    if (!box.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && (document.activeElement === first || document.activeElement === box)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  let done = false;
  function release(restore = true) {
    if (done) return; done = true;
    document.removeEventListener("keydown", onKey, true);
    const i = LAYERS.indexOf(layer); if (i >= 0) LAYERS.splice(i, 1);
    if (!restore) return;
    // back to what opened it; if that was redrawn meanwhile (the mini player is), to its new copy; never into a layer still open below
    let to = back && back !== document.body && back.isConnected ? back : (opts.backSel ? document.querySelector(opts.backSel) : null);
    const under = LAYERS[LAYERS.length - 1];
    if (under && (!to || !under.box.contains(to))) to = under.box.querySelector(FOCUSABLE) || under.box;
    if (to) { try { to.focus({ preventScroll: true }); } catch {} }
  }
  document.addEventListener("keydown", onKey, true);
  setTimeout(() => { if (done || !box.isConnected || box.contains(document.activeElement)) return;
    const st = (opts.start && box.querySelector(opts.start)) || box; if (st === box && !box.hasAttribute("tabindex")) box.tabIndex = -1;
    try { st.focus({ preventScroll: true }); } catch {} }, 60);
  return release;
}
/* a sheet that redraws itself keeps the reader's place: the same button again, else the one named */
function keepFocusIn(box, draw, fallback) {
  const a = document.activeElement, key = e => e.id ? "#" + e.id : e.dataset && e.dataset.act ? `[data-act="${e.dataset.act}"]${e.dataset.list ? `[data-list="${e.dataset.list}"]` : ""}`
    : e.tagName === "SUMMARY" && e.parentElement && e.parentElement.classList[0] ? `.${e.parentElement.classList[0]} > summary` : "";
  const had = box.contains(a) ? key(a) : null;
  draw();
  if (had == null || box.contains(document.activeElement)) return;
  const to = (had && box.querySelector(had)) || (fallback && box.querySelector(fallback)) || box;
  try { to.focus({ preventScroll: true }); } catch {}
}
function dialog(html, onMount) {
  const s = document.createElement("div"); s.className = "scrim"; s.innerHTML = `<div class="dialog" role="dialog" aria-modal="true" tabindex="-1">${html}</div>`;
  const d = s.firstElementChild;
  const h = d.querySelector("h1,h2,h3"); if (h) { if (!h.id) h.id = "dlgh" + (++dlgN); d.setAttribute("aria-labelledby", h.id); }
  let release = null;
  s.remove = function () {
    if (!this.isConnected) return;
    Element.prototype.remove.call(this); if (release) release();
  };
  s.onclick = e => { if (e.target === s) s.remove(); };
  release = holdFocus(d, { onEscape: () => s.remove() });
  document.body.appendChild(s); onMount && onMount(s, () => s.remove());
  return s;
}
function askName(title, initial, cb) {
  dialog(`<h3>${esc(title)}</h3><div class="field"><label for="plName">Name</label><input id="plName" maxlength="60" value="${esc(initial || "")}" placeholder="Friday commute"></div>
    <div style="display:flex;gap:10px;justify-content:flex-end"><button class="btn line" data-x>Cancel</button><button class="btn gold" data-ok>Save</button></div>`, (s, close) => {
    const i = $("#plName", s); setTimeout(() => i.focus(), 50);
    const ok = () => { const v = i.value.trim(); if (!v) { i.focus(); return; } close(); cb(v); };
    $("[data-ok]", s).onclick = ok; $("[data-x]", s).onclick = close; i.onkeydown = e => { if (e.key === "Enter") ok(); };
  });
}
function newPlaylist(withTrack) {
  askName("New playlist", "", name => {
    const pl = { id: "u" + Date.now().toString(36), name, tracks: withTrack ? [withTrack] : [], created: Date.now() };
    state.mine.unshift(pl); save.mine(); toast(withTrack ? `Added to “${name}”` : `Created “${name}”`); render();
  });
}
function addTo(id) {
  const t = BYID[id];
  dialog(`<h3>Add to playlist</h3><p class="note" style="margin:0">${esc(R(t.title))}</p>
    <button class="opt" data-new>${'<span class="iconbtn">' + I.plus + "</span>"}<b>New playlist</b></button>
    ${state.mine.map(pl => `<button class="opt" data-pl="${pl.id}"><span style="width:44px">${plArt(pl).replace(/<div class="badge">.*?<\/div>/, "")}</span>
      <span style="flex:1;min-width:0"><b>${esc(pl.name)}</b><br><span class="dur">${nCh(pl.tracks.length)}${pl.tracks.includes(id) ? " · already added" : ""}</span></span></button>`).join("")}`, (s, close) => {
    $("[data-new]", s).onclick = () => { close(); newPlaylist(id); };
    s.querySelectorAll("[data-pl]").forEach(b => b.onclick = () => {
      const pl = state.mine.find(p => p.id === b.dataset.pl); if (!pl.tracks.includes(id)) pl.tracks.push(id); save.mine(); close(); toast(`Added to “${pl.name}”`);
    });
  });
}
const K = k => matchMedia("(pointer:fine)").matches ? `<kbd class="optk" aria-hidden="true">${k}</kbd>` : "";
function trackMenu(id, at) {
  const t = BYID[id], liked = state.likes.has(id);
  dialog(`<h3>${esc(R(t.title))}</h3><p class="note" style="margin:0">${esc(R(t.vol.title))} · chapter ${t.n}</p>
    <button class="opt" data-a="add" data-k="p">${I.plus}<b>Add to playlist</b>${K("P")}</button>
    <button class="opt" data-a="like" data-k="l">${liked ? I.heartOn : I.heart}<b>${liked ? "Remove from liked" : "Like"}</b>${K("L")}</button>
    <button class="opt" data-a="playnext" data-k="n">${I.queue}<b>Play next</b>${K("N")}</button>
    <button class="opt" data-a="queue" data-k="q">${I.queue}<b>Add to the end of the queue</b>${K("Q")}</button>
    <button class="opt" data-a="review">${I.repeat}<b>${onList("review", id) ? "Remove from Review" : "Add to Review"}</b></button>
    <button class="opt" data-a="later">${I.clock}<b>${onList("later", id) ? "Remove from Study later" : "Study later"}</b></button>
    <button class="opt" data-a="read">${I.read}<b>${cur() && cur().id === id ? `Read along · section ${P.part + 1}` : "Read the text"}</b></button>
    ${cur() && cur().id === id && P.lang !== "he" ? `<button class="opt" data-a="follow">${I.follow}<b>Follow along: ${FOLLOW_LABEL[followMode()]}</b></button>` : ""}
    <button class="opt" data-a="settings">${I.gear}<b>Settings</b></button>
    <hr class="mhr">
    <button class="opt" data-a="radio" data-k="m">${I.shuffle}<b>Start a mix from this chapter</b>${K("M")}</button>
    <button class="opt" data-a="book" data-k="b">${I.read}<b>Go to the book</b>${K("B")}</button>
    <hr class="mhr">
    <button class="opt" data-a="share" data-k="s">${I.share}<b>Share this chapter</b>${K("S")}</button>
    ${printOn() ? `<button class="opt" data-a="print">${I.print}<b>${printLimited() ? "Print a few sections" : "Print for Shabbat"}</b></button>` : ""}
    ${NATIVE && dlOn() && (hasHe(t) || hasEn(t)) ? (dlState(t).s === "none" ? `<button class="opt" data-a="dl">${DLI.get}<b>Download</b></button>` : `<button class="opt" data-a="undl">${I.x}<b>Remove download</b></button>`) : ""}
    ${(state.plays[id] || {}).done ? `<button class="opt" data-a="unheard">${I.x}<b>Mark as not heard</b></button>` : ""}`, (s, close) => {
    // a compact menu, grouped like a music app's; on a right-click it opens where the pointer is
    s.classList.add("menuscrim"); const d = s.firstElementChild; d.classList.add("tmenu");
    if (at) { s.classList.add("at"); const r = d.getBoundingClientRect(), x = Math.min(at.x, innerWidth - r.width - 8), y = Math.min(at.y, innerHeight - r.height - 8);
      d.style.left = Math.max(8, x) + "px"; d.style.top = Math.max(8, y) + "px"; s.addEventListener("pointerdown", e => { if (e.target === s) close(); }); }
    // on a computer, each line's letter does it, as in a music app's menu
    s.addEventListener("keydown", e => { if (e.metaKey || e.ctrlKey || e.altKey || e.key.length !== 1) return; const b = s.querySelector(`[data-k="${e.key.toLowerCase()}"]`); if (b) { e.preventDefault(); b.click(); } });
    s.querySelectorAll("[data-a]").forEach(b => b.onclick = () => {
      close(); const a = b.dataset.a;
      if (a === "playnext") { if (!cur()) playQueue([id], 0); else { P.queue.splice(P.idx + 1, 0, id); toast("Plays next"); syncNP(true); } }
      if (a === "add") addTo(id);
      if (a === "queue") { if (!cur()) playQueue([id], 0); else { P.queue.push(id); toast("Added to the end of the queue"); syncNP(true); } }
      if (a === "book") { closeNP(); go(`vol-${t.vol.book}`); }
      if (a === "share") shareOut({ title: `${R(t.title)} · Peninei Halakha`, text: `${R(t.title)}\n${shareCredit(t)}\n${phPage(t, 1, phLangOf(t))}\n${shareLine(t)}` });
      if (a === "like") like(id);
      if (a === "review") toggleList("review", id);
      if (a === "later") toggleList("later", id);
      if (a === "read") { if (cur() && cur().id === id) readAlong(); else { closeNP(); go(`ch-${id}`); } }
      if (a === "print") printDialog("ch", id);
      if (a === "follow") cycleFollow();
      if (a === "settings") settingsDialog();
      if (a === "radio") { playQueue([id, ...similar(t, 9).map(r => r.t.id)], 0, uiT(`Mix from ${R(t.title)}`)); toast("Mix started"); }
      if (a === "dl") { downloadTrack(t); toast(DL.prefs.wifiOnly && !online() ? "Will download when you're online" : "Downloading"); }
      if (a === "undl") { removeDownload(t); toast("Download removed"); }
      if (a === "unheard") { state.plays[id].done = false; state.plays[id].pos = 0; state.plays[id].last = Date.now(); save.plays(); render(); }
    });
  });
}
function spellingDialog() {
  const att = LEX.filter(e => e.st === "a").length, der = LEX.length - att;
  dialog(`<h3>Spelling of Hebrew words</h3>
    <p class="note" style="margin:0">${HB.asPublished ? "Changes how Hebrew terms are spelled in the AI translations and in Pearls' own text. Har Bracha's official translation is always shown as they publish it. The audio is unaffected." : "Changes how Hebrew terms are spelled in titles and in the English text. The audio is unaffected."}</p>
    ${Object.entries(SCHEMES).map(([k, s]) => `<button class="opt" data-s="${k}" aria-pressed="${k === scheme}">
      <span class="radio ${k === scheme ? "on" : ""}"></span><span style="flex:1;min-width:0"><b>${esc(s.name)}</b><br><span class="note">${esc(s.sub)}</span></span></button>`).join("")}
    ${enWordsOpt()}
    <a class="btn line" href="#spelling" data-schemes>All spelling schemes, compared</a>
    <p class="foot" style="margin:0">Neo-Classic S&amp;P re-spells ${LEX.length} recurring terms: ${att} exactly as Keter Shem Tob spells them, ${der} derived by the same rules. Words outside the list keep the published spelling. Names of books and rabbis are left alone, as in the house rules.</p>`, (s, close) => {
    s.querySelectorAll("[data-s]").forEach(b => b.onclick = () => {
      setScheme(b.dataset.s); close(); renderMini(); render();
      toast(`Spelling: ${SCHEMES[scheme].name}`);
    });
    $("[data-enwords]", s).onclick = () => { setEnWords(!enWords); close(); renderMini(); render();
      toast(enWords ? "English words where the book uses them" : "Hebrew words throughout"); };
    $("[data-schemes]", s).onclick = () => close();
  });
}
/* Review (spaced: due again after 1, 3, 7, 14 and 30 days, then it leaves the list) and Study later (a reading
   list that remembers where you were). Both are device-only, like everything else. */
const REVIEW_STEPS = [1, 3, 7, 14, 30];
const onList = (k, id) => state.lists[k].some(x => x.id === id);
function toggleList(k, id) {
  const L = state.lists[k];
  if (onList(k, id)) { state.lists[k] = L.filter(x => x.id !== id); toast(k === "review" ? "Removed from Review" : "Removed from Study later"); }
  else if (k === "review") { L.push({ id, at: Date.now(), due: Date.now() + REVIEW_STEPS[0] * DAY, step: 0 }); toast("Added to Review. It comes back tomorrow, then after 3, 7, 14 and 30 days."); }
  else { const c = cur(), here = c && c.id === id; L.push({ id, at: Date.now(), part: here ? P.part : 0, ...(here ? { ed: P.ed } : {}), pos: here ? Math.floor(audio.currentTime) : 0 });
    toast(here ? `Study later · saved at section ${P.part + 1}` : "Added to Study later"); }
  save.lists(); paintLists(id); smartSoon();
}
/* A missed question (quiz.js): the chapter goes on Review, due in a few days, and remembers which section to go back
   to. Returns how to undo it, or nothing if that section was already noted. */
function reviewMissed(id, sec) {
  let r = state.lists.review.find(x => x.id === id), added = false;
  if (r && (r.secs || []).includes(sec)) return;
  if (!r) { state.lists.review.push(r = { id, at: Date.now(), due: Date.now() + REVIEW_STEPS[1] * DAY, step: 1 }); added = true; }
  r.secs = [...(r.secs || []), sec]; save.lists(); paintLists(id);
  return () => {
    if (added) state.lists.review = state.lists.review.filter(x => x !== r); else r.secs = r.secs.filter(x => x !== sec);
    save.lists(); paintLists(id);
  };
}
function studied(id) {   // a chapter was finished (heard to the end, or ticked): advance its review, clear it from Study later
  const r = state.lists.review.find(x => x.id === id);
  if (r && r.due <= Date.now() + DAY / 2) { delete r.secs; r.step++; if (r.step >= REVIEW_STEPS.length) state.lists.review = state.lists.review.filter(x => x !== r); else r.due = Date.now() + REVIEW_STEPS[r.step] * DAY; }
  state.lists.later = state.lists.later.filter(x => x.id !== id);
  save.lists();
}
function paintLists(id) {
  document.querySelectorAll(`[data-act="togglelist"][data-id="${id}"]`).forEach(b => { const on = onList(b.dataset.list, id); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
}
function listPl(k) {
  if (k === "liked") return { id: "liked", kind: "list", list: "liked", name: "Favorites", blurb: "Chapters you tapped ♥ on. You'll be offered more like them.", tracks: [...state.likes].filter(id => BYID[id]) };
  if (k === "review") {
    const L = state.lists.review.filter(r => BYID[r.id]).sort((a, b) => a.due - b.due);
    return { id: "review", kind: "list", list: "review", name: "Review", blurb: "Chapters to go over again. Each comes back after 1, 3, 7, 14 and 30 days; finish it when it's due and it moves on.", tracks: L.map(r => r.id),
      why: Object.fromEntries(L.map(r => { const d = Math.round((r.due - Date.now()) / DAY); return [r.id, `${d <= 0 ? "Due today" : d === 1 ? "Due tomorrow" : `Due in ${d} days`} · review ${r.step + 1} of ${REVIEW_STEPS.length}`]; })) };
  }
  const L = state.lists.later.filter(x => BYID[x.id]);
  return { id: "later", kind: "list", list: "later", name: "Study later", blurb: "Saved for when you have time. Playing one starts at the section you were on; finishing it takes it off the list.", tracks: L.map(x => x.id),
    why: Object.fromEntries(L.map(x => [x.id, `Saved ${new Date(x.at).toLocaleDateString(uiLoc(), { day: "numeric", month: "short" })}${x.part ? ` · from section ${x.part + 1}` : ""}`])) };
}
function like(id) {
  state.likes.has(id) ? state.likes.delete(id) : state.likes.add(id); save.likes();
  toast(state.likes.has(id) ? "Liked. You'll be offered more chapters like this." : "Removed from liked");
  document.querySelectorAll(`[data-act="like"][data-id="${id}"]`).forEach(b => { const on = state.likes.has(id); b.classList.toggle("on", on); b.innerHTML = b.classList.contains("pill") ? `${on ? I.heartOn : I.heart}Favorite` : on ? I.heartOn : I.heart; });
  smartSoon();
}
let toastT;
/* Toasts (16 Dec 2026 audit): a confirmation stays long enough to read (4 to 10 s, by its length); a message saying
   something went wrong stays until it is closed or the next one replaces it, so a slow reader or a screen reader
   never misses it. A voice's file name or a download address never reaches the reader: it says "a voice file". */
const TOAST_ERR = /\b(couldn['’]t|could not|didn['’]t|did not|isn['’]t|wasn['’]t|can['’]t|cannot|failed)\b/i;
const toastText = msg => String(msg == null ? "" : msg).replace(/https?:\/\/\S+/g, "")
  .replace(/[^\s/()]+\.(?:onnx(?:\.json)?|bin|wasm|tsv)\b/gi, "a voice file").replace(/\s{2,}/g, " ").replace(/\s+([.,):])/g, "$1").trim();
function toast(msg, opts) {
  msg = toastText(msg);
  if (window.PEARLS_LOG) window.PEARLS_LOG("toast: " + msg);
  document.querySelectorAll(".toast").forEach(t => t.remove()); clearTimeout(toastT);
  const err = opts && typeof opts.error === "boolean" ? opts.error : TOAST_ERR.test(msg);
  const t = document.createElement("div"); t.className = "toast" + (err ? " err" : ""); t.setAttribute("role", err ? "alert" : "status");
  const span = document.createElement("span"); span.textContent = msg; t.appendChild(span);
  if (err) {
    const x = document.createElement("button"); x.type = "button"; x.className = "toastx"; x.setAttribute("aria-label", "Close this message");
    x.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>`;
    x.onclick = () => t.remove(); t.appendChild(x);
  }
  document.body.appendChild(t);
  if (!err) toastT = setTimeout(() => t.remove(), Math.min(12000, Math.max(6000, msg.length * 70)));   // time to read it (learner audit: 4 s was short for a slow reader)
}

/* ---------- actions ---------- */
const IN_APP = /; wv\)/.test(navigator.userAgent);   // Android WebView shell
// right-click (or a long press on a computer's trackpad) on any chapter row opens its menu, as in a music app
document.addEventListener("contextmenu", e => { const r = e.target.closest(".trk[data-id]"); if (!r || !BYID[r.dataset.id] || getSelection().toString()) return; e.preventDefault(); trackMenu(r.dataset.id, { x: e.clientX, y: e.clientY }); });
document.addEventListener("click", e => {
  const ext = e.target.closest('a[href^="http"]');
  if (ext && IN_APP) { e.preventDefault(); location.href = ext.href; return; }   // the shell hands this to the browser
  if (e.target.closest("[data-shop]")) { if (IN_APP) location.href = shopUrl(); else window.open(shopUrl(), "_blank", "noopener"); return; }
  const g = e.target.closest("[data-go]"); if (g) { go(g.dataset.go); return; }
  const b = e.target.closest("[data-act]"); if (!b || b.disabled) return;
  const a = b.dataset.act, id = b.dataset.id;
  switch (a) {
    case "play": {
      if (cur() && cur().id === id) { toggle(); break; }
      const row = b.closest(".list"); const ids = row ? [...row.querySelectorAll(".trk[data-id]")].map(el => el.dataset.id) : [id];
      playQueue(ids, Math.max(0, ids.indexOf(id))); break; }
    case "playch": { const t = BYID[id]; const ids = TRACKS.filter(x => x.vol === t.vol).map(x => x.id); playQueue(ids, ids.indexOf(id), t.vol.title); break; }
    case "chapter": go(`ch-${id}`); break;
    case "vol": go(`vol-${id}`); break;
    case "playlist": go(`pl-${id}`); break;
    case "playvol": { const ids = TRACKS.filter(t => t.vol.book === id).map(t => t.id); playQueue(ids, +b.dataset.start || 0, VOLS.find(v => v.book === id).title); break; }
    case "savevol": { const v = VOLS.find(x => x.book === id); state.mine.unshift({ id: "u" + Date.now().toString(36), name: v.title, tracks: TRACKS.filter(t => t.vol === v).map(t => t.id), created: Date.now() }); save.mine(); toast(`Saved “${v.title}” to your playlists`); break; }
    case "installhow": case "installno": case "installgo": if (window.PEARLS_INSTALL) PEARLS_INSTALL.act(a).then(r => {
      if (!r) return; vHome();
      // keep the keyboard where the reader is: on the steps after "Show me how", on the page after "Not now"
      const c = document.querySelector(".installcard .ins-b > b");
      if (a === "installhow" && c) { c.tabIndex = -1; c.focus({ preventScroll: true }); }
      else { const t = view.querySelector("h1") || view; if (!t.hasAttribute("tabindex")) t.setAttribute("tabindex", "-1"); t.focus({ preventScroll: true }); }
    }); break;
    case "skip": skipToText(); break;
    case "homechip": { const v = b.dataset.v; state.prefs.homeChip = v; save.prefs(); vHome(); window.scrollTo(0, 0); const c = view.querySelector(`.homechips [data-v="${v}"]`); if (c) c.focus({ preventScroll: true }); break; }
    case "pinpl": togglePin(id); b.classList.toggle("on", isPinned(id)); b.setAttribute("aria-pressed", isPinned(id)); b.lastChild.textContent = isPinned(id) ? "Pinned" : "Pin"; break;
    case "playrecs": playQueue(recommend(10).map(r => r.t.id), 0, "Recommended for you"); break;
    case "playpl": { const pl = findPlaylist(id); playQueue(pl.tracks, 0, pl.name); break; }
    case "shufflepl": { const pl = findPlaylist(id); const ids = [...pl.tracks]; for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; } playQueue(ids, 0, pl.name); break; }
    case "copypl": { const pl = findPlaylist(id); state.mine.unshift({ id: "u" + Date.now().toString(36), name: pl.name, tracks: [...pl.tracks], created: Date.now() }); save.mine(); toast(`Saved a copy of “${pl.name}”`); break; }
    case "newpl": newPlaylist(); break;
    case "renamepl": { const pl = findPlaylist(id); askName("Rename playlist", pl.name, n => { pl.name = n; save.mine(); render(); }); break; }
    case "delpl": { const pl = findPlaylist(id);
      dialog(`<h3>Delete “${esc(pl.name)}”?</h3><p class="note" style="margin:0">The chapters stay in the library; only this list goes.</p>
        <div style="display:flex;gap:10px;justify-content:flex-end"><button class="btn line" data-x>Keep it</button><button class="btn gold" data-ok>Delete</button></div>`, (s, close) => {
        $("[data-x]", s).onclick = close; $("[data-ok]", s).onclick = () => { state.mine = state.mine.filter(p => p.id !== id); save.mine(); close(); toast("Playlist deleted"); go("library"); }; }); break; }
    case "mv": { const pl = findPlaylist(id), i = +b.dataset.i, j = i + +b.dataset.d; [pl.tracks[i], pl.tracks[j]] = [pl.tracks[j], pl.tracks[i]]; save.mine(); render(); break; }
    case "rm": { const pl = findPlaylist(id); const [gone] = pl.tracks.splice(+b.dataset.i, 1); save.mine(); render(); toast(`Removed “${BYID[gone].title}”`); break; }
    case "addhere": { const pl = findPlaylist(b.dataset.pl); pl.tracks.push(id); save.mine(); render(); toast("Added"); break; }
    case "addto": addTo(id); break;
    case "print": printDialog("ch", id); break;
    case "printsec": printDialog("ch", id, b.dataset.sec); break;
    case "reportsec": { const r = repSel && repSel.id === id && repSel.sec === +b.dataset.sec && Date.now() - repSel.at < 120000 ? repSel : null;
      reportDialog({ id, sec: +b.dataset.sec, quote: r ? r.text : "", he: r ? r.he : false }); break; }
    case "contact": reportDialog(); break;
    case "printvol": printDialog("vol", id); break;
    case "printpl": printDialog("pl", id); break;
    case "printshabbat": printDialog("shabbat"); break;
    case "trackmenu": trackMenu(id); break;
    case "spelling": settingsDialog(); break;
    case "follow": cycleFollow(); break;
    case "setread": setLang(b.dataset.v); break;
    case "langpop": flagsOpen(); break;
    case "theme": state.prefs.mode = ({ light: "dark", dark: "auto", auto: "light" })[$("#themeBtn").dataset.cur] || "light"; save.prefs(); applyPrefs(); break;
    case "flagpick": setLang(b.dataset.v).then(() => { langBtnSync(true); flagsClose(); const lb = document.getElementById("langBtn"); if (lb) lb.focus({ preventScroll: true }); }); break;
    case "flagset": flagsClose(true); settingsDialog(); break;
    case "iltog": ilToggle(b.dataset.k); break;
    case "ilopen": state.prefs.ilTr = state.prefs.ilGl = true; save.prefs(); location.hash = `#ch-${id}`; break;
    case "setpair": setLang(isPaired() ? langPref() : "both", b.dataset.v); break;
    case "langsheet": { const t = BYID[id]; if (t) langSheet(t); break; }
    case "voice": quickVoice(); renderMini(); break;
    case "voiceswitch": voiceSwitch(); break;
    case "voicecue": { const a = voiceCueOn();
      if (a && a.have && engineChoice() === a.rec) { setEngine(a.rec); renderMini(); toast(`Trying the ${a.rec === "natural" ? "natural" : "light"} voice again`); }
      else { quickVoice(true); renderMini(); } break; }
    case "vcaphide": try { localStorage.setItem(VCAP_KEY, JSON.stringify({ until: Date.now() + 30 * 864e5 })); } catch {} renderMini(); break;
    case "vtrytip": voiceTipTry(); break;
    case "vlatertip": vtipSet({ until: Date.now() + 7 * 864e5 }); renderMini(); if (npEl) syncNP(true); break;
    case "vnevertip": vtipSet({ never: true }); renderMini(); if (npEl) syncNP(true); break;
    case "playsec": { const t = BYID[id]; const ids = TRACKS.filter(x => x.vol === t.vol).map(x => x.id); playQueue(ids, ids.indexOf(id), t.vol.title, +b.dataset.sec - 1); break; }
    case "listenxl": { const t = BYID[id], l = xlWant(t); if (!l) break; setListenEn(l, false); if (xlChoice(l)) refreshListen(); else askXlVoice(t); break; }
    case "listenen": { const l = xlWant(BYID[id]); if (l) { setListenEn(l, true); refreshListen(); } break; }
    case "readlang": { const order = ["en", "he", "both", "side"]; state.prefs.read = order[(order.indexOf(state.prefs.read || "en") + 1) % order.length]; save.prefs();
      b.textContent = "Read · " + READ_LABEL[state.prefs.read]; const r = $("#reader"); if (r && BYID[id || (location.hash.match(/ch-(\d\d-\d\d)/) || [])[1]]) applyReadLang(BYID[id || location.hash.match(/ch-(\d\d-\d\d)/)[1]], r);
      toast(state.prefs.read === "he" ? "Reading in Hebrew" : state.prefs.read === "both" ? "English with the Hebrew under each section" : state.prefs.read === "side" ? "English and Hebrew side by side" : "Reading in English"); break; }
    case "savesec": { const on = toggleSave(BYID[id], +b.dataset.sec); b.classList.toggle("on", on); b.innerHTML = `${on ? I.bookOn : I.book}<span>${on ? "Saved" : "Save"}</span>`; break; }
    case "sharesec": shareSection(BYID[id], +b.dataset.sec); break;
    case "plan": planDialog(); break;
    case "recyes": REC.setChoice("on"); REC.backfill(Object.entries(state.days).filter(([k, d]) => d.min >= 5 || d.ch.length).map(([k]) => new Date(k + "T12:00:00").getTime())); render(); break;
    case "recno": case "recoff": REC.setChoice("off"); render(); break;
    case "recsince": REC.setShowSince(!REC.state().showSince); render(); break;
    case "exportlog": copyText(JSON.stringify(studyLog(), null, 1)); break;
    case "saynext": { const l = sayLang(); sayPick(l, true); const c = b.closest(".saying");
      if (c) { c.outerHTML = sayingCard(); const n = $(".saying [data-act=saynext]"); if (n) n.focus(); } break; }
    case "radio": radioStart(); break;
    case "spectrum": state.prefs.spectrum = !state.prefs.spectrum; save.prefs(); syncNP(true); paintFM(); SPEC.wire();
      toast(state.prefs.spectrum ? "Spectrum on: the live sound of the voice" : "Spectrum off"); break;
    case "resumeread": pendingSec = { id, sec: +b.dataset.sec }; go(`ch-${id}`); break;
    case "lightnight": lightNight = +b.dataset.n; lightRedraw(b, true); break;
    case "lightplay": lightRedraw(b, true); break;
    case "guideplay": { const card = b.closest(".guidecard"); if (card) guideRedraw(card, true, b); break; }
    case "guidestep": { const card = b.closest(".guidecard"); if (card) PEARLS_GUIDES.show(card, guideCtx(card.dataset.gid, card.dataset.rite, false), +b.dataset.i); break; }
    case "guidecustom": { const card = b.closest(".guidecard"); if (!card) break;
      guideCustom[`${card.dataset.gid}-${card.dataset.rite}`] = b.dataset.v;
      if (card.classList.contains("melcard")) { card.dataset.g = b.dataset.v;   // a group of melakhot: filter in place, keep what's open
        card.querySelectorAll('[data-act="guidecustom"]').forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-checked", x === b); }); }
      else guideRedraw(card, false, b); break; }
    case "guideson": state.prefs.guides = true; save.prefs(); render(); break;
    case "lightsrc": { const sec = secMove(BYID[id], +b.dataset.sec, "en", edShown(BYID[id])) || 1;   // a section of the Ḥanuka chapters: scroll to it if it's this chapter, else open it there
      if (location.hash === `#ch-${id}`) { const el = secEl(sec); if (el) { el.scrollIntoView({ behavior: smooth(), block: "start" }); el.classList.add("flash"); setTimeout(() => el.classList.remove("flash"), 1600); } }
      else if (REVIEW) window.open(phPage(BYID[id], +b.dataset.sec, "en", "en"), "_blank", "noopener");   // the review site has no chapters: the section is read on ph.yhb.org.il
      else goSection(id, sec); break; }
    case "jumpsec": { const el = secEl(b.dataset.sec); if (el) el.scrollIntoView({ behavior: smooth() }); break; }
    case "opensaved": { const s = state.saved[+b.dataset.i]; go(`ch-${s.ch}`); setTimeout(() => { const el = secEl(s.sec); if (el) el.scrollIntoView({ behavior: smooth() }); }, 700); break; }
    case "notesaved": { const s = state.saved[+b.dataset.i];
      dialog(`<h3>Note</h3><p class="note" style="margin:0">${esc(R(s.title))}</p><div class="field"><label for="noteTxt">Your note</label><textarea id="noteTxt" class="ta" rows="4">${esc(s.note)}</textarea></div>
        <div style="display:flex;gap:10px;justify-content:flex-end"><button class="btn line" data-del>Remove</button><button class="btn gold" data-ok>Save</button></div>`, (d, close) => {
        $("[data-ok]", d).onclick = () => { s.note = $("#noteTxt", d).value.trim(); save.saved(); close(); render(); };
        $("[data-del]", d).onclick = () => { state.saved.splice(+b.dataset.i, 1); save.saved(); close(); render(); }; }); break; }
    case "hebsec": { const sec = b.closest("section"), slot = sec.querySelector(".hebslot");
      slot.dataset.user = 1; if (!slot.hidden) { slot.hidden = true; if ((state.prefs.read || "en") === "side") sideAlign(sec.parentNode); break; }
      slot.hidden = false; slot.innerHTML = `<div class="loading"><div class="spin"></div>טוען…</div>`;
      hebrewFor(BYID[id], +b.dataset.sec).then(h => { slot.innerHTML = `<h3>${h.title.rendered}</h3>${cleanHeb(h.content.rendered)}<p class="foot"><a href="${esc(h.link)}" target="_blank" rel="noopener">ph.yhb.org.il ↗</a></p>`; hebDone(slot, BYID[id]); if ((state.prefs.read || "en") === "side") sideAlign(sec.parentNode); })
        .catch(() => { slot.innerHTML = heWhy(BYID[id]) ? `<p class="note" lang="en" dir="ltr">${heWhy(BYID[id])}</p>` : `<p class="note" dir="ltr">The Hebrew didn't load. Connect to the internet and try again.</p>`; }); break; }
    case "practice": openPractice(BYID[id], b.dataset.k); break;
    case "markdone": { if (state.read[id]) { delete state.read[id]; syncGoneRead(id); } else { state.read[id] = Date.now(); logDay(0, id); studied(id); } save.read(); render(); toast(state.read[id] ? "Marked as done" : "Unmarked"); break; }
    case "togglelist": toggleList(b.dataset.list, id); break;
    case "playmode": dialog(`<h3>Playback order</h3>${PLAY_MODES.map(([k, n, d, ic]) => `<button class="opt" data-m="${k}" aria-pressed="${playMode() === k}"><span class="radio ${playMode() === k ? "on" : ""}"></span><span style="flex:1;min-width:0"><b>${n}</b><br><span class="note">${d}</span></span></button>`).join("")}
      <p class="foot" style="margin:0">${NATIVE ? `Smart downloads follow this order, so what plays next is already on the ${DEVICE}.` : ""}</p>`, (s2, close) => {
        s2.querySelectorAll("[data-m]").forEach(b => b.onclick = () => { setPlayMode(b.dataset.m); renderMini(); close(); toast(PLAY_MODES.find(x => x[0] === b.dataset.m)[1]); }); }); break;
    case "unlist": if (b.dataset.list === "liked") like(id); else { state.lists[b.dataset.list] = state.lists[b.dataset.list].filter(x => x.id !== id); save.lists(); } render(); break;
    case "dl": { const t = BYID[id], st = dlState(t);
      if (st.s === "none") { if (!DL.ok) { toast("Storage isn't available for downloads"); break; }
        downloadTrack(t); toast(DL.prefs.wifiOnly && !online() ? "Will download when you're back online" : `Downloading in ${dlLang(t) === "en" ? "English" : "Hebrew"} · about ${fmtMB(dlBytes(t, dlLang(t)))}`); }
      else dialog(`<h3>${esc(R(t.title))}</h3><p class="note" style="margin:0">${esc(dlLabel(t).text)}</p>
        <button class="opt" data-a="rm">${I.x}<b>${st.s === "done" ? "Remove download" : "Cancel download"}</b></button>
        ${st.s === "done" && hasHe(t) && hasEn(t) ? `<button class="opt" data-a="swap">${DLI.get}<b>Download the ${st.lang === "en" ? "Hebrew" : "English"} instead</b></button>` : ""}`, (s, close) => {
        s.querySelectorAll("[data-a]").forEach(o => o.onclick = () => { close();
          if (o.dataset.a === "rm") { removeDownload(t); toast("Download removed"); }
          else { downloadTrack(t, { lang: st.lang === "en" ? "he" : "en" }); toast("Downloading the other language"); } }); });
      break; }
    case "dlmany": dlMany(b.dataset.ids.split(",")); break;
    case "dlrm": removeDownload(BYID[id]); toast("Removed"); break;
    case "dlrmall": dialog(`<h3>Delete all downloads?</h3><p class="note" style="margin:0">${fmtMB(dlUsed())} of audio. The text stays.</p>
        <div style="display:flex;gap:10px;justify-content:flex-end"><button class="btn line" data-x>Keep them</button><button class="btn gold" data-ok>Delete</button></div>`, (s, close) => {
        $("[data-x]", s).onclick = close;
        $("[data-ok]", s).onclick = () => { close(); try { NATIVE.cancelAll(); NATIVE.remove(JSON.stringify([...DL.files.keys()])); } catch {} DL.idx = {}; saveDl(); dlRefresh(); vDownloads(); toast("Downloads deleted"); }; }); break;
    case "dlcancel": { try { NATIVE.cancelAll(); } catch {} for (const k in DL.idx) if (!isDownloaded(BYID[k] || {})) delete DL.idx[k]; saveDl(); dlRefresh(); vDownloads(); toast("Downloads cancelled"); break; }
    case "dlheb": downloadAllHebrew(); break;
    case "dlhebstop": HEALL.run = false; dlPaint(); break;
    case "dlhebclear": { try { NATIVE.clearText(); } catch {} for (const k in hebPosts) delete hebPosts[k]; vDownloads(); toast("Saved Hebrew deleted"); break; }
    case "playdl": { const ids = TRACKS.filter(isDownloaded).map(t => t.id); playQueue(ids, 0, "Downloads"); break; }
    case "like": like(id); break;
    case "toggle": toggle(); break;
    case "closeplayer": {   // stop, hide the bar; "Continue listening" on Home still remembers where you were
      audio.pause();
      const lq = store.get("lastQueue", null); if (lq) { lq.closed = true; store.set("lastQueue", lq); state.lastQueue = lq; }
      P.queue = []; P.idx = -1; P.sleepAt = null; P.sleepEnd = false; P.sleepSec = 0; stillBar(false); setVol(1); carMode(false);
      if ("mediaSession" in navigator) { try { navigator.mediaSession.metadata = null; navigator.mediaSession.playbackState = "none"; } catch {} }
      audio.removeAttribute("src"); audio.load();
      closeNP(); renderMini(); refreshPlaying(); pushMedia(); break; }
    case "next": next(true); break;
    case "prev": prev(); break;
    case "b15": audio.currentTime = Math.max(0, audio.currentTime - skipB()); break;
    case "f30": audio.currentTime = Math.min(audio.duration || 1e9, audio.currentTime + skipF()); break;
    case "np": openNP(); break;
    case "npclose": history.back(); break;
    case "readalong": readAlong(); break;
    case "gosec": goSection(b.dataset.id, +b.dataset.sec); break;
    case "newverno": store.set("newVerNo", true); { const c = b.closest(".newver"); if (c) c.remove(); } const nh = view.querySelector("button, a"); if (nh) nh.focus({ preventScroll: true }); break;
    case "standin": { const t = BYID[(location.hash.match(/^#ch-(\d\d-\d\d)/) || [])[1]], l = t ? askLang(t) : xlLang(); if (l) { xlStandIn[l] = b.dataset.v; render(); } break; }
    case "retryheb": { const r = $("#reader"), tid = (location.hash.match(/ch-(\d\d-\d\d)/) || [])[1], t = BYID[tid]; if (r && t) { r.querySelectorAll(".hebslot, .heb-orig").forEach(x => { if (!x.innerHTML.trim()) x.hidden = false; }); applyReadLang(t, r); } break; }
    case "miniexp": state.prefs.miniFull = !state.prefs.miniFull; save.prefs(); renderMini(); break;
    case "mshuffle": modeToggle(playMode() === "shuffle" ? "next" : "shuffle"); break;
    case "mrepeat": { const order = ["repeatAll", "repeat1", "repeatSec"], i = order.indexOf(playMode()); modeToggle(i === order.length - 1 ? "next" : order[i + 1]); break; }
    case "mbook": modeToggle(playMode() === "book" ? "next" : "book"); break;
    case "secpage": { const n = Math.max(1, (window._secOne || 1) + +b.dataset.d); const el = secEl(n); if (el) { const h = $(".chhead"); scrollTo({ top: Math.max(0, (h ? h.getBoundingClientRect().bottom + scrollY : 0) - 20) }); } break; }
    case "tonowsec": { const t = cur(); if (!t) break; if (location.hash !== `#ch-${t.id}`) readAlong(); else if (nowSec(t) && secEl(nowSec(t))) goSection(t.id, nowSec(t), true); break; }   // the very sentence being read, whatever Follow along is set to
    case "readnp": closeNP(); history.replaceState(null, "", location.href); go(`ch-${id}`); break;
    case "speed": { const S = [.75, 1, 1.25, 1.5, 1.75, 2]; state.speed = S[(S.indexOf(state.speed) + 1) % S.length]; audio.playbackRate = state.speed; store.set("speed", state.speed); if (P.ctx) { state.speedBy[P.ctx] = state.speed; store.set("speedBy", state.speedBy); } document.querySelectorAll('[data-act="speed"]').forEach(x => { x.textContent = state.speed + "×"; x.setAttribute("aria-label", `Speed ${state.speed}×`); }); break; }
    case "sleep": sleepDialog(); break;
    case "carmode": carMode(true); break;
    case "carclose": carMode(false); break;
    case "savemoment": saveMoment(); break;
    case "playmoment": { const sv = state.saved[+b.dataset.i]; if (!sv) break; const mt = BYID[sv.ch], k = sv.ed ? sv.part : sv.sec - 1, to = mt && edPlay(mt, listenLang(mt)), from = sv.ed || to;
      // the second is a second of that recording: in another edition's, the passage plays from its start
      P.seekTo = from === to ? { id: sv.ch, part: k, t: sv.t || 0 } : null; playQueue([sv.ch], 0, null, k, from); break; }
  }
});
document.querySelector(".tabs").addEventListener("click", e => { const b = e.target.closest("button"); if (b) go(b.dataset.tab === "home" ? "" : b.dataset.tab); });
backBtn.onclick = () => history.length > 1 ? history.back() : go("");

/* ---------- comforts for learning (22 Dec 2026): Study mode (the menus go, line focus on, the screen stays awake),
   keeping the screen on while reading, the Daily Pearl reminder as a calendar entry, and Har Bracha's endorsements ---------- */
/* ---------- the screen stays on ---------- */
function studying() { return document.body.classList.contains("study"); }
var screen_ = { lock: null, asking: false };   // var: applyPrefs can get here before this line has run
function wakeSync() {
  if (!("wakeLock" in navigator) || !screen_) return;
  const want = studying() || (!!state.prefs.keepOn && document.body.classList.contains("onch"));
  if (want && !screen_.lock && !screen_.asking && document.visibilityState === "visible") {
    screen_.asking = true;
    navigator.wakeLock.request("screen").then(l => {
      screen_.asking = false; screen_.lock = l;
      l.addEventListener("release", () => { if (screen_.lock === l) screen_.lock = null; });
      wakeSync();   // the reader may have left while the device was answering
    }, () => { screen_.asking = false; });
  } else if (!want && screen_.lock) { const l = screen_.lock; screen_.lock = null; l.release().catch(() => {}); }
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") wakeSync(); });

/* ---------- Study mode ---------- */
function studySet(on) {
  if (studying() === !!on) return;
  document.body.classList.toggle("study", !!on);
  document.body.classList.toggle("lfocus", !!(on || state.prefs.focus));
  if (on || state.prefs.focus) ruler.place();
  let x = document.getElementById("studyx");
  if (on && !x) {
    x = document.createElement("button"); x.id = "studyx"; x.type = "button"; x.className = "btn line"; x.textContent = "Exit study mode";
    x.onclick = () => { studySet(false); const b = document.querySelector("[data-study]"); if (b) b.focus(); };
    document.body.appendChild(x);
    toast("Study mode: the menus are hidden, line focus is on" + ("wakeLock" in navigator ? " and the screen stays on." : "."));
  } else if (!on && x) x.remove();
  document.querySelectorAll("[data-study]").forEach(b => { b.classList.toggle("on", !!on); b.setAttribute("aria-pressed", !!on); });
  wakeSync();
}
document.addEventListener("keydown", e => { if (e.key === "Escape" && studying() && !LAYERS.length) studySet(false); });
document.addEventListener("click", e => { if (e.target.closest("[data-study]")) studySet(!studying()); });

/* after every page is drawn (render in app.js) */
function comfortsRoute(h) { if (!h.startsWith("ch-")) studySet(false); wakeSync(); }

/* ---------- the Daily Pearl reminder: a repeating entry in the reader's own calendar ---------- */
const DP_LINK = "https://pearlsph.com/#daily";
const pad2 = n => String(n).padStart(2, "0");
const calDay = d => `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}`;
/* Yom Tov, when the phone is put away: the second days too, outside Israel */
function isYomTov(d, israel) {
  const p = new Intl.DateTimeFormat("en-u-ca-hebrew", { month: "long", day: "numeric" }).formatToParts(d);
  const m = p.find(x => x.type === "month").value, n = +p.find(x => x.type === "day").value;
  const days = { Tishri: israel ? [1, 2, 10, 15, 22] : [1, 2, 10, 15, 16, 22, 23], Nisan: israel ? [15, 21] : [15, 16, 21, 22], Sivan: israel ? [6] : [6, 7] };
  return !!days[m] && days[m].includes(n);
}
function reminderStart(time, now = new Date()) {
  const [h, m] = time.split(":").map(Number), d = new Date(now);
  d.setHours(h, m, 0, 0);
  while (d <= now || d.getDay() === 6) d.setDate(d.getDate() + 1);
  return d;
}
const stamp = d => `${calDay(d)}T${pad2(d.getHours())}${pad2(d.getMinutes())}00`;
function reminderICS(time, title, text, israel, now = new Date()) {
  const start = reminderStart(time, now), end = new Date(start.getTime() + 10 * 60000), skip = [];
  for (let d = new Date(start), i = 0; i < 1100; i++, d.setDate(d.getDate() + 1))   // three years of festivals
    if (d.getDay() !== 6 && isYomTov(d, israel)) skip.push(stamp(d));
  const q = s => String(s).replace(/[\\;,]/g, c => "\\" + c).replace(/\n/g, "\\n");
  const fold = line => { let out = "", n = 0; for (const ch of line) { const b = new TextEncoder().encode(ch).length; if (n + b > 73) { out += "\r\n "; n = 1; } out += ch; n += b; } return out; };
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Pearls//Daily Pearl//EN", "BEGIN:VEVENT", "UID:daily-pearl@pearlsph.com",
    `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, "")}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`,
    "RRULE:FREQ=WEEKLY;BYDAY=SU,MO,TU,WE,TH,FR", skip.length ? `EXDATE:${skip.join(",")}` : "",
    `SUMMARY:${q(title)}`, `DESCRIPTION:${q(text + "\n" + DP_LINK)}`, `URL:${DP_LINK}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${q(title)}`, "TRIGGER:PT0M", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].filter(Boolean).map(fold).join("\r\n") + "\r\n";
}
function reminderGoogle(time, title, text) {
  const start = reminderStart(time), end = new Date(start.getTime() + 10 * 60000);
  return "https://calendar.google.com/calendar/render?" + new URLSearchParams({ action: "TEMPLATE", text: title, details: text + "\n" + DP_LINK,
    dates: `${stamp(start)}/${stamp(end)}`, recur: "RRULE:FREQ=WEEKLY;BYDAY=SU,MO,TU,WE,TH,FR" });
}
/* the apps keep their own reminders out of it: this is the website's */
const reminderPanel = () => window.PearlsNative ? "" : `<section class="panel dpremind"><div class="eyebrow">Daily reminder</div>
  <p class="note" style="margin:0">Add the Daily Pearl to your own calendar and it will remind you, Sunday to Friday.</p>
  <div class="row"><label for="dpTime">Time</label><input type="time" id="dpTime" value="${esc(state.prefs.dpTime || "08:00")}">
    <button class="btn gold" type="button" id="dpIcs">${I.plus}Add to my calendar</button>
    <a class="btn line" id="dpGoogle" target="_blank" rel="noopener" href="#daily">${I.ext}Google Calendar</a></div>
  <p class="note" style="margin:0">“Add to my calendar” also skips Yom Tov. The Google Calendar link can't, so it reminds you on Yom Tov too.</p></section>`;
function reminderWire() {
  const at = document.getElementById("dpTime"); if (!at) return;
  const time = () => at.value || "08:00", title = () => uiT("Daily Pearl"), text = () => uiT("Today's two halakhot");
  const g = document.getElementById("dpGoogle"), link = () => { g.href = reminderGoogle(time(), title(), text()); };
  at.onchange = () => { state.prefs.dpTime = time(); save.prefs(); link(); };
  g.onclick = link; link();
  document.getElementById("dpIcs").onclick = () => {
    const israel = Intl.DateTimeFormat().resolvedOptions().timeZone === "Asia/Jerusalem";
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([reminderICS(time(), title(), text(), israel)], { type: "text/calendar" }));
    a.download = "daily-pearl.ics"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  };
}

/* ---------- #haskamot: the rabbis' endorsements, word for word as Har Bracha publishes them (haskamot.js) ---------- */
function vHaskamot(want) {
  setTop("Rabbinic endorsements"); setTab("");
  if (!lazyPage("haskamot")) { view.innerHTML = `<div class="view"><p class="note">Loading the list…</p></div>`; return; }
  const H = window.PEARLS_HASKAMOT || {}, l = H[want] ? want : uiLang(), page = H[l];
  if (!page) {   // Har Bracha has no Portuguese page: the reader chooses, and nothing is shown unasked
    view.innerHTML = `<div class="view credits"><div><div class="eyebrow">Peninei Halakha</div><h1 class="hello">Rabbinic endorsements</h1>
      <p class="sub">Har Bracha publishes these endorsements in Hebrew, English, Spanish and French, but not in Portuguese. Choose one to read.</p></div>
      <div class="row" style="display:flex;gap:10px;flex-wrap:wrap">${[["he", "עברית"], ["en", "English"], ["es", "Español"], ["fr", "Français"]].map(([v, n]) => `<a class="btn line" href="#haskamot-${v}" lang="${v}" data-noui>${n}</a>`).join("")}</div></div>`;
    return;
  }
  const dir = l === "he" ? "rtl" : "ltr";
  view.innerHTML = `<div class="view credits haskamot"><div lang="${l}" dir="${dir}" data-noui>
      <h1 class="hello">${esc(page.title)}</h1>${page.note ? `<p class="sub">${esc(page.note)}</p>` : ""}</div>
    <div class="hask" data-noui lang="${l}" dir="${dir}">${page.list.filter(r => !r.lang).map(r => `<section class="panel">
      <h2>${esc(r.name)}</h2>${r.role ? `<p class="note">${esc(r.role)}</p>` : ""}${r.words.map(w => `<p class="reader-p">${esc(w)}</p>`).join("")}</section>`).join("")}</div>
    ${page.list.some(r => r.lang) ? `<p class="reader-p"><a href="#haskamot-en">Two more endorsements, in English</a></p>` : ""}
    <p class="foot">Source: <a href="${page.url}" target="_blank" rel="noopener">Rabbinic endorsements</a>, Peninei Halakha website.</p></div>`;
}

/* ---------- routing (hash) ---------- */
function go(h) { if (("#" + h) === location.hash || (!h && !location.hash)) render(); else location.hash = h; }
function render() {
  closeNP(); document.querySelectorAll(".scrim, body > .langfab, body > .xrback").forEach(s => s.remove());
  if (window.PEARLS_GUIDES) PEARLS_GUIDES.stop();
  const h = location.hash.slice(1);
  document.body.classList.toggle("onch", h.startsWith("ch-"));
  if (REVIEW && !(h === "light" || h === "guides" || h.startsWith("guide-"))) vReviewHome();
  else if (h.startsWith("vol-")) vVol(h.slice(4));
  else if (h.startsWith("ch-")) vChapter(h.slice(3));
  else if (h.startsWith("pl-")) vPlaylist(h.slice(3));
  else if (h === "books") vBooks();
  else if (h.startsWith("books-")) vBooks(h.slice(6));
  else if (h === "library") vLibrary();
  else if (h === "progress") vProgress();
  else if (h === "search") vSearch();
  else if (h === "credits") vCredits();
  else if (h === "haskamot") vHaskamot();
  else if (h.startsWith("haskamot-")) vHaskamot(h.slice(9));
  else if (h === "licences") vLicences();
  else if (h === "updates") vUpdates();
  else if (h === "spelling" && HB.spelling) vSpelling();
  else if (h === "missing") vMissing();
  else if (h === "saytry") vSayTry();
  else if (h === "calendar") vCalendar();
  else if (h === "daily") vDaily();
  else if (h === "read") vRead();
  else if (h === "history") vHistory();
  else if (h === "light") vLight();
  else if (h === "guides") vGuides();
  else if (h.startsWith("guide-")) vGuide(h.slice(6));
  else if (h === "downloads") vDownloads();
  else if (h === "mycards" && FEATURES.practice) vMyCards();
  else vHome();
  comfortsRoute(h);
  window.scrollTo(0, 0); refreshPlaying(); tagHebrew(document.body);
  if (lastRoute !== null && lastRoute !== h) routeFocus(); lastRoute = h;
}
/* A new page takes the keyboard and screen-reader focus to its heading (WCAG 2.4.3), so a reader does not start again from the
   top of the document or from a button that is gone. Not on the first draw, not when the page put focus somewhere itself (the
   search box), and not while a pop-up holds it. */
let lastRoute = null;
function routeFocus() {
  if (LAYERS.length) return;
  if (location.hash === "#search" && matchMedia("(pointer:fine)").matches && $("#q")) { $("#q").focus({ preventScroll: true }); return; }   // on a computer, straight into the box
  const a = document.activeElement;
  if (a && a !== document.body && view.contains(a)) return;
  const t = view.querySelector("h1") || view;
  if (!t.hasAttribute("tabindex")) t.setAttribute("tabindex", "-1");
  t.focus({ preventScroll: true });
}
function skipToText() {
  const t = view.querySelector("section[id^=\"sec-\"] h3") || view.querySelector("h1") || view;
  if (!t.hasAttribute("tabindex")) t.setAttribute("tabindex", "-1");
  t.focus();
}
/* Hebrew words in the interface (the credit line, tab chips, titles) sit in English elements; give them lang="he" so a screen reader
   pronounces them in Hebrew. The chapter text itself is already tagged. */
const HE_RUN = /[\u0590-\u05FF](?:[\u0590-\u05FF\s"'״׳.,:;·()–-]*[\u0590-\u05FF])?/g;
function tagHebrew(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), hits = []; let n;
  while ((n = w.nextNode())) { if (/[\u0590-\u05FF]/.test(n.nodeValue) && n.parentElement && !n.parentElement.closest('[lang^="he"],script,style,textarea,.heb-orig,.hebslot')) hits.push(n); }
  hits.forEach(n => { const frag = document.createDocumentFragment(); let last = 0, v = n.nodeValue; HE_RUN.lastIndex = 0; let m;
    while ((m = HE_RUN.exec(v))) { if (m.index > last) frag.append(v.slice(last, m.index)); const sp = document.createElement("span"); sp.lang = "he"; sp.textContent = m[0]; frag.append(sp); last = m.index + m[0].length; }
    if (last < v.length) frag.append(v.slice(last)); n.replaceWith(frag); });
}
window.addEventListener("hashchange", render);
window.addEventListener("popstate", () => { if (npEl && !(history.state && history.state.np)) closeNP(); });
setInterval(() => { if (P.sleepAt) updateProgress(); }, 1000);

dlRefresh(); dlEnforce();
if (NATIVE) {   // finish downloads that completed while the app was closed; react to the connection coming and going
  window.addEventListener("online", () => { toast("Back online"); dlPoll(); smartSoon(); if (!location.hash || location.hash === "#") render(); });
  window.addEventListener("offline", () => { toast("Offline: downloaded chapters still play"); dlPaint(); if (!location.hash || location.hash === "#") render(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { dlPoll(); smartSoon(); } });
  setTimeout(() => { dlPoll(); smartSoon(0); }, 3000);
}
/* ---------- content updates for the apps ----------
   Har Bracha keeps revising its text and adding translations and recordings, and a weekly job (tools/weekly_refresh.py)
   puts the new files on the site with a list of them (content.js: each file's hash and size). The apps can't be rebuilt
   every week, so once a day, when online, they fetch the site's list, download the files that differ from theirs and keep
   them on the device (NATIVE.writeText, "cu_" + path). Chapter files are used from then on (loadBook → keptFile); the
   catalogue, recordings list, What's new and language index are applied at the next start by content-apply.js. A file is
   kept only if its hash (or, without WebCrypto, its size) matches the list. When the app itself is updated to a newer
   build, the kept files are dropped (content-apply.js). Text only: on a metered connection more than 3 MB waits for Wi-Fi. */
async function contentSync(force) {
  const C = window.PEARLS_CONTENT; if (!NATIVE || !C || navigator.onLine === false) return;
  const CU = window.PEARLS_CONTENT_UPD, last = +(localStorage.getItem("pearls.contentCheck") || 0);
  if (!force && Date.now() - last < 864e5) return;
  let remote;
  // the list must carry Pearls' signature (content-apply.js, PEARLS_CONTENT_CHECK): a list from anyone else is ignored
  try { const r = await fetch(PEARLS_SITE + "/content.js", { cache: "no-store" }); if (!r.ok) return;
    remote = window.PEARLS_CONTENT_CHECK ? await window.PEARLS_CONTENT_CHECK(await r.text()) : null; } catch { return; }
  if (!remote || !remote.v || !remote.files) return;
  if (remote.v <= C.v || (CU && remote.v === CU.v && !CU.partial)) { localStorage.setItem("pearls.contentCheck", String(Date.now())); return; }
  const have = Object.assign({}, C.files, CU ? CU.files : {});
  // hashes may be longer in a newer list (128 bits since 20 Dec 2026): the same file when one is the start of the other
  const same = (a, b) => !!a && !!b && (a.startsWith(b) || b.startsWith(a));
  const todo = Object.entries(remote.files).filter(([p, [h]]) => /^[0-9a-f]{16,64}$/.test(h) && !(have[p] && same(have[p][0], h)));
  const bytes = todo.reduce((a, [, [, n]]) => a + n, 0);
  let metered = false; try { metered = !!JSON.parse(NATIVE.info()).metered; } catch {}
  if (metered && bytes > 3e6) return;
  const kept = Object.assign({}, CU ? CU.files : {}); let failed = 0;
  for (const [p, [h, n]] of todo) {
    try { const r = await fetch(`${PEARLS_SITE}/${p}`, { cache: "no-store" }); if (!r.ok) { failed++; continue; }
      const t = await r.text(); if (!(await sameFile(t, h, n)) || NATIVE.writeText(cuKey(p), t) === false) { failed++; continue; }
      if (C.files[p] && same(C.files[p][0], h)) delete kept[p]; else kept[p] = [h, n];
    } catch { failed++; }
  }
  const u = { v: remote.v, files: kept, partial: failed > 0 };
  try { localStorage.setItem("pearls.contentUpd", JSON.stringify(u)); localStorage.setItem("pearls.contentCheck", String(Date.now())); } catch {}
  window.PEARLS_CONTENT_UPD = u;
  if (todo.some(([p]) => CONTENT_GLOBALS.includes(p))) toast("Har Bracha updated the text. You'll see it next time you open Pearls.");
}
async function sameFile(t, h, n) {
  const b = new TextEncoder().encode(t);
  if (b.length !== n) return false;
  if (!(window.crypto && crypto.subtle)) return false;   // without a hash check nothing is kept
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", b));
  return [...d].map(x => x.toString(16).padStart(2, "0")).join("").slice(0, h.length) === h;
}
if (NATIVE) { setTimeout(() => contentSync(), 8000); window.addEventListener("online", () => setTimeout(() => contentSync(), 4000)); }
/* restore the last queue (paused) so the mini player is ready; sync calls it again when another device was further on */
function restoreQueue() {
  if (!(state.lastQueue && state.lastQueue.ids && state.lastQueue.ids.length && !state.lastQueue.closed)) return;
  P.queue = state.lastQueue.ids.filter(id => BYID[id]); P.idx = Math.min(state.lastQueue.idx || 0, P.queue.length - 1); P.ctx = state.lastQueue.ctx;
  if (cur()) { const p = state.plays[cur().id] || {}; P.lang = playLang(cur()); P.ed = edPlay(cur(), P.lang); P.edId = cur().id;
    P.part = p.done ? 0 : keptPart(cur(), p); P.wants = false; P.idleFail = false; audio.src = srcFor(cur(), P.part, P.lang);
    if (p.pos && !p.done && p.part === P.part && (!p.ed || p.ed === P.ed)) audio.addEventListener("loadedmetadata", () => { audio.currentTime = p.pos; }, { once: true }); mediaSession(cur()); }
}
restoreQueue();
applyPrefs();
renderMini();
render();
{ const m = location.hash.match(/^#ch-(\d\d-\d\d)$/);   // a chapter page's section link (/?read=es&sec=3#ch-01-02, read by lazy.js)
  if (m && window.PEARLS_GO_SEC) goSection(m[1], window.PEARLS_GO_SEC); window.PEARLS_GO_SEC = 0; }
tagHebrew(document.querySelector("header, .top") || document.body);
syncStart();
setTimeout(dailyLook, 5000);
window.PEARLS = { playQueue, load, toggle, nextTrack, prev, hasEn, hasHe, mustAsk, settingsDialog, exportDoc, importText, applyPrefs, ruler, keepPearl, vRead, pearlSentence,  printGather, printDialog, shabbatSpec, printSpecs, SYNC, syncNow, syncPull, localDoc, applyDoc, playMode, setPlayMode, radioStart, upcoming, toggleList, studied, onList, listPl, recommend, similar, TRACKS, VOLS, PRESETS, state, R, cleanHTML, setScheme, setEnWords, renderHebrewChapter, loadBook, DL, dlState, smartRun, downloadTrack, P, audio, listenLang, BYID, setLang, NE, NK, Neural, contentSync, paintSpokenPara, estimateAt, sentenceRanges, alignAt, alignWant, alignSec, tokenFrac, ALIGN, webDevice, unlockSpeech, keepStorage, positionState, SPEC, radioCard, quickVoice, reloadVoice, haveCompact: v => { Q8HAVE = v; refreshEngines(); }, voiceAdvice, shortVoiceLabel, voiceTipHTML, voiceTip, voiceCueOn, onbVoiceWords, engineChoice, stopTrial, voiceLex, forEngine, srcFor, xlListen, xlChoice, sayPt, sayXl, listenName, VHAVE, trialBusy: () => !!trialMaking, renderMini, sleepSet, sleepExtend, sleepStop, stillBar, carMode, saveMoment, stepBack, bedtimeCheck, sunsetToday, SUN, LEVEL, evenVol, skipB, skipF, fridayCheck, betweenCue, sleepLabel };   // handy for debugging
})();

/* Rows that scroll sideways (the section chips, a section's tools) show a flat "›" at the right edge while more is hidden
   there (16 Dec 2026 audit: "Fulfilling the Mitzva of Zakho…" and "ph.yhb.o…" were cut with no sign the row scrolls).
   Tapping it moves the row on; it hides at the end. Screen readers skip it: every button in the row is in the tab order. */
const HCUE_SEL = ".toc.secchips .seclist, .sectools";
// measured first and changed after, for every row at once: measuring a row after another was changed made the browser
// lay the page out again for each one (a chapter has a row per section; 19 Dec 2026, a tenth of a second on a slow phone)
// right to left (the Hebrew interface): scrollLeft runs from 0 down to negative, the cue sits at the left edge and points left
const hcueMore = row => { const cs = getComputedStyle(row); return row.scrollWidth - row.clientWidth - Math.abs(row.scrollLeft) > 4 && cs.overflowX !== "hidden" && cs.flexDirection !== "column"; };
function hcuePut(row, more) {
  let c = row.querySelector(":scope > .hcue");
  if (!c && !more) return;
  if (!c) { c = document.createElement("span"); c.className = "hcue"; c.setAttribute("aria-hidden", "true");
    c.onclick = e => { e.stopPropagation(); const rtl = getComputedStyle(row).direction === "rtl"; row.scrollBy({ left: row.clientWidth * (rtl ? -.8 : .8), behavior: stillMotion() ? "auto" : "smooth" }); }; row.appendChild(c); }
  if (more) c.textContent = getComputedStyle(row).direction === "rtl" ? "‹" : "›";
  c.hidden = !more;
}
const hcueSet = row => hcuePut(row, hcueMore(row));
function hcueAll() { const rows = [...document.querySelectorAll(HCUE_SEL)], more = rows.map(hcueMore); rows.forEach((r, i) => hcuePut(r, more[i])); }
document.addEventListener("scroll", e => { const r = e.target; if (r && r.matches && r.matches(HCUE_SEL)) hcueSet(r); }, true);
addEventListener("resize", () => requestAnimationFrame(hcueAll));
{ let hq = 0; const mere = n => n.nodeType === 3 || (n.classList && n.classList.contains("pc-cite"));   // a citation link going in changes no row
  new MutationObserver(ms => { if (ms.every(m => [...m.addedNodes].every(mere) && [...m.removedNodes].every(mere))) return; cancelAnimationFrame(hq); hq = requestAnimationFrame(hcueAll); })
    .observe(document.getElementById("view"), { childList: true, subtree: true }); }
