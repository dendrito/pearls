#!/usr/bin/env node
// Search-readable page for every chapter, in every reading language (21 Dec 2026, so Google can find chapters).
//
// The app is one page and chapters are hash routes (#ch-01-02), so a search engine sees only Home. This writes a plain
// HTML page per chapter and language under www/read/<lang>/<book>/<n>/ (served as /read/<lang>/<book>/<n>), a list page
// per language and /read, and www/sitemap.xml with all of them and their hreflang alternates. Nothing here is a second
// copy of the book: a page carries the chapter's title, its section titles, the opening of its first section (the text
// exactly as published, or our AI translation labelled as one), the credit and a link to the chapter on ph.yhb.org.il,
// and one button that opens the app at that chapter in that language (/?read=es#ch-01-02, read by app.js).
//
//   node tools/make_chapter_pages.mjs           # writes www/read/** and www/sitemap.xml
//   node tools/make_chapter_pages.mjs --check   # exits 1 if the files on disk differ from what this would write
//
// Har Bracha's conditions (8 Dec 2026), as they apply here: credit + link back on every page; official text as
// published (only whole paragraphs, tags other than emphasis removed, footnote marks left out because the notes are not
// on the page); AI translations labelled; no print, no download.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const WWW = path.join(ROOT, "www");
const SITE = "https://pearlsph.com";
const CHECK = process.argv.includes("--check");
const LANGS = ["en", "es", "pt", "fr", "he"];
const NATIVE = { en: "English", es: "Español", pt: "Português", fr: "Français", he: "עברית" };
const EXCERPT_CHARS = 1500;   // whole paragraphs of the first section, until about this many letters

/* ---------- the data the app itself uses ---------- */
function ctx(files) {
  const w = {}; const c = vm.createContext({ window: w, PH_BOOK_LOAD() {} });
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(WWW, f), "utf8"), c, { filename: f });
  return Object.assign(w, c);
}
const D = ctx(["catalog.js", "catalog_he.js", "data.js", "titles-he.js", "xl/index.js", "ui-words.js"]);
const CAT = D.PH_CATALOG.volumes, CATHE = D.PH_CATALOG_HE.volumes, META = D.PH_META, TH = D.PH_TITLES_HE, XL = D.PH_XL;
function bookFile(p) {   // a "PH_BOOK_LOAD(…)" file: the object it hands over
  let out; const c = vm.createContext({ window: {}, PH_BOOK_LOAD(x) { out = x; } });
  c.window.PH_BOOK_LOAD = c.PH_BOOK_LOAD;
  vm.runInContext(fs.readFileSync(p, "utf8"), c); return out;
}
const exists = p => fs.existsSync(path.join(WWW, p));
const pad = n => String(n).padStart(2, "0");
const UI = new Map(D.PEARLS_UI_WORDS.map(r => [r[0], r]));
/* a book's name in each language: the app's own word where it has one, else the transliterated name as it is everywhere
   in the app (book titles are not translated there either) */
const volName = (short, lang) => { const r = UI.get(short); return r && lang !== "en" ? r[{ es: 1, pt: 2, fr: 3, he: 4 }[lang]] : short; };

/* ---------- every chapter, and what it has in each language ---------- */
const vols = [];
for (const v of CAT) vols.push({ book: v.book, enTitle: v.title, official: true, chapters: v.chapters });
for (const v of CATHE) vols.push({ book: v.book, enTitle: v.title, official: false, chapters: v.chapters });
vols.sort((a, b) => a.book.localeCompare(b.book));
const chapters = [];   // {id, book, slug, vol, n, per: {lang: {...}}}
for (const v of vols) {
  const m = META[v.book]; if (!m) throw new Error("no PH_META for book " + v.book);
  for (const c of v.chapters) {
    const id = `${v.book}-${pad(c.n)}`, per = {};
    const xl = XL.ch[id] || {}, th = TH.ch[id];
    // English: Har Bracha's own where their file is there, else our AI translation
    if (exists(`en/${id}.js`)) {
      const d = bookFile(path.join(WWW, `en/${id}.js`));
      per.en = { kind: "official", title: c.title, secs: c.sectionTitles || [], body: d[0] && d[0].content.rendered };
    } else if (exists(`books/${id}.js`) && c.translated !== false) {
      const d = bookFile(path.join(WWW, `books/${id}.js`));
      per.en = { kind: "ai", title: c.title, secs: c.sectionTitles || [], body: d.sections[0] && d.sections[0].body_en };
    }
    for (const l of ["es", "pt", "fr"]) if (xl[l] && exists(`xl/${l}/${id}.js`)) {
      const d = bookFile(path.join(WWW, `xl/${l}/${id}.js`));
      per[l] = { kind: xl[l].o ? "official" : "ai", title: xl[l].t, secs: xl[l].s || [], body: d.sections[0] && d.sections[0].body };
    }
    if (th) per.he = { kind: "he", title: th.t, secs: th.s || [], body: null };
    chapters.push({ id, book: v.book, slug: m.slug, vol: v, n: c.n, per });
  }
}
const url = (lang, ch) => `${SITE}/read/${lang}/${ch.slug}/${ch.n}`;
const hub = lang => `${SITE}/read/${lang}`;

/* ---------- words, per language ---------- */
const T = {
  en: { dir: "ltr", ch: "Chapter", sec: "In this chapter", open: "Read and listen in Pearls", cont: "Keep reading in Pearls", all: "All chapters",
    opening: "How the chapter begins", others: "This chapter in other languages", prev: "Previous chapter", next: "Next chapter",
    credit: "From <i>Peninei Halakha</i> by Rabbi Eliezer Melamed, Yeshivat Har Bracha.", onph: "This chapter on ph.yhb.org.il",
    official: "Official English translation by Yeshivat Har Bracha, licensed CC BY 4.0.",
    ai: "AI translation from the Hebrew. Har Bracha’s own translation will take its place as it appears.",
    he: "The Hebrew original, by Rabbi Eliezer Melamed. The full text is on ph.yhb.org.il and in Pearls.",
    notes: "The footnotes are in Pearls.", home: "Pearls", series: "Peninei Halakha",
    tail: "Peninei Halakha by Rabbi Eliezer Melamed, free to read and listen in Pearls.",
    hubT: "Peninei Halakha, every chapter", hubD: "Every chapter of Peninei Halakha by Rabbi Eliezer Melamed of Yeshivat Har Bracha, free to read and listen in Pearls, in English.",
    hubP: "Peninei Halakha, by Rabbi Eliezer Melamed of Yeshivat Har Bracha, one page for each chapter." },
  es: { dir: "ltr", ch: "Capítulo", sec: "En este capítulo", open: "Leer y escuchar en Pearls", cont: "Seguir leyendo en Pearls", all: "Todos los capítulos",
    opening: "Así comienza el capítulo", others: "Este capítulo en otros idiomas", prev: "Capítulo anterior", next: "Capítulo siguiente",
    credit: "De <i>Peninei Halakha</i>, del Rav Eliezer Melamed, Yeshivat Har Bracha.", onph: "Este capítulo en ph.yhb.org.il",
    official: "Traducción oficial al español de Yeshivat Har Bracha, con licencia CC BY 4.0.",
    ai: "Traducción con IA a partir del hebreo. La traducción propia de Har Bracha ocupará su lugar cuando aparezca.",
    he: "", notes: "Las notas están en Pearls.", home: "Pearls", series: "Peninei Halakha",
    tail: "Peninei Halakha del Rav Eliezer Melamed, para leer y escuchar gratis en Pearls.",
    hubT: "Peninei Halakha, todos los capítulos", hubD: "Todos los capítulos de Peninei Halakha (Peninei Halajá) del Rav Eliezer Melamed, de Yeshivat Har Bracha, para leer y escuchar gratis en Pearls, en español.",
    hubP: "Peninei Halakha (Peninei Halajá), del Rav Eliezer Melamed, de Yeshivat Har Bracha: una página por capítulo." },
  pt: { dir: "ltr", ch: "Capítulo", sec: "Neste capítulo", open: "Ler e ouvir no Pearls", cont: "Continuar a ler no Pearls", all: "Todos os capítulos",
    opening: "Como o capítulo começa", others: "Este capítulo em outros idiomas", prev: "Capítulo anterior", next: "Próximo capítulo",
    credit: "De <i>Peninei Halakha</i>, do Rav Eliezer Melamed, Yeshivat Har Bracha.", onph: "Este capítulo em ph.yhb.org.il",
    official: "", ai: "Tradução feita por IA a partir do hebraico. A tradução própria da Har Bracha tomará o seu lugar quando surgir.",
    he: "", notes: "As notas estão no Pearls.", home: "Pearls", series: "Peninei Halakha",
    tail: "Peninei Halakha do Rav Eliezer Melamed, para ler e ouvir de graça no Pearls.",
    hubT: "Peninei Halakha, todos os capítulos", hubD: "Todos os capítulos de Peninei Halakha, do Rav Eliezer Melamed, da Yeshivat Har Bracha, para ler e ouvir de graça no Pearls, em português.",
    hubP: "Peninei Halakha, do Rav Eliezer Melamed, da Yeshivat Har Bracha: uma página por capítulo." },
  fr: { dir: "ltr", ch: "Chapitre", sec: "Dans ce chapitre", open: "Lire et écouter dans Pearls", cont: "Continuer la lecture dans Pearls", all: "Tous les chapitres",
    opening: "Le début du chapitre", others: "Ce chapitre dans d’autres langues", prev: "Chapitre précédent", next: "Chapitre suivant",
    credit: "Tiré de <i>Peninei Halakha</i> du Rav Eliézer Melamed, Yeshivat Har Bracha.", onph: "Ce chapitre sur ph.yhb.org.il",
    official: "Traduction française officielle de Yeshivat Har Bracha, sous licence CC BY 4.0.",
    ai: "Traduction par IA à partir de l’hébreu. La traduction de Har Bracha la remplacera dès qu’elle paraîtra.",
    he: "", notes: "Les notes sont dans Pearls.", home: "Pearls", series: "Peninei Halakha",
    tail: "Peninei Halakha du Rav Eliézer Melamed, à lire et à écouter gratuitement dans Pearls.",
    hubT: "Peninei Halakha, tous les chapitres", hubD: "Tous les chapitres de Peninei Halakha du Rav Eliézer Melamed, de Yeshivat Har Bracha, à lire et à écouter gratuitement dans Pearls, en français.",
    hubP: "Peninei Halakha, du Rav Eliézer Melamed, de Yeshivat Har Bracha : une page par chapitre." },
  he: { dir: "rtl", ch: "פרק", sec: "בפרק הזה", open: "לקריאה ולהאזנה ב־Pearls", cont: "להמשך הקריאה ב־Pearls", all: "כל הפרקים",
    opening: "", others: "הפרק הזה בשפות אחרות", prev: "הפרק הקודם", next: "הפרק הבא",
    credit: "מתוך <i>פניני הלכה</i> מאת הרב אליעזר מלמד, ישיבת הר ברכה.", onph: "הפרק באתר פניני הלכה",
    official: "", ai: "", he: "הטקסט בעברית של הרב אליעזר מלמד. את הפרק המלא אפשר לקרוא באתר פניני הלכה וב־Pearls.",
    notes: "", home: "Pearls", series: "פניני הלכה",
    tail: "פניני הלכה מאת הרב אליעזר מלמד, לקריאה ולהאזנה בחינם ב־Pearls.",
    hubT: "פניני הלכה, כל הפרקים", hubD: "כל הפרקים של פניני הלכה מאת הרב אליעזר מלמד, ישיבת הר ברכה, לקריאה ולהאזנה בחינם ב־Pearls.",
    hubP: "פניני הלכה מאת הרב אליעזר מלמד, ישיבת הר ברכה: עמוד לכל פרק." }
};
/* the words the page around the chapter needs (header, lists, tags) */
const T2 = {
  en: { skip: "Skip to the main content", homeL: "Pearls, home", openApp: "Open Pearls", crumbL: "Where you are", aiTag: "AI translation", offTag: "Official translation",
    secHint: "Each section opens in Pearls.", pnL: "More chapters in this book", langL: "Language", books: "Books", chs: "{n} chapters", chs1: "1 chapter", up: "Back to the books" },
  es: { skip: "Ir al contenido", homeL: "Pearls, inicio", openApp: "Abrir Pearls", crumbL: "Dónde está", aiTag: "Traducción con IA", offTag: "Traducción oficial",
    secHint: "Cada sección se abre en Pearls.", pnL: "Más capítulos de este libro", langL: "Idioma", books: "Libros", chs: "{n} capítulos", chs1: "1 capítulo", up: "Volver a los libros" },
  pt: { skip: "Ir para o conteúdo", homeL: "Pearls, início", openApp: "Abrir o Pearls", crumbL: "Onde você está", aiTag: "Tradução por IA", offTag: "Tradução oficial",
    secHint: "Cada seção abre no Pearls.", pnL: "Mais capítulos deste livro", langL: "Idioma", books: "Livros", chs: "{n} capítulos", chs1: "1 capítulo", up: "Voltar aos livros" },
  fr: { skip: "Aller au contenu", homeL: "Pearls, accueil", openApp: "Ouvrir Pearls", crumbL: "Vous êtes ici", aiTag: "Traduction par IA", offTag: "Traduction officielle",
    secHint: "Chaque section s’ouvre dans Pearls.", pnL: "Autres chapitres de ce livre", langL: "Langue", books: "Livres", chs: "{n} chapitres", chs1: "1 chapitre", up: "Retour aux livres" },
  he: { skip: "דילוג לתוכן", homeL: "Pearls, דף הבית", openApp: "לפתיחת Pearls", crumbL: "ניווט", aiTag: "", offTag: "",
    secHint: "כל סעיף נפתח ב־Pearls.", pnL: "פרקים נוספים בספר", langL: "שפה", books: "ספרים", chs: "{n} פרקים", chs1: "פרק אחד", up: "חזרה לרשימת הספרים" }
};
for (const l of LANGS) Object.assign(T[l], T2[l]);
const chCount = (lang, n) => n === 1 ? T[lang].chs1 : T[lang].chs.replace("{n}", n);
const kindLine = (lang, kind) => kind === "official" ? T[lang].official : kind === "ai" ? T[lang].ai : T[lang].he;
function gematria(n) {
  if (n <= 0) return "";
  const U = ["", "א", "ב", "ג", "ד", "ה", "ו", "ז", "ח", "ט"], Tn = ["", "י", "כ", "ל", "מ", "נ", "ס", "ע", "פ", "צ"];
  if (n === 15) return "טו"; if (n === 16) return "טז";
  return (Tn[Math.floor(n / 10) % 10] || "") + U[n % 10];
}

/* ---------- small helpers ---------- */
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const plain = s => String(s).replace(/<[^>]*>/g, "").replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const clip = (s, max) => { s = s.trim(); if (s.length <= max) return s; const cut = s.slice(0, max - 1), i = cut.lastIndexOf(" "); return cut.slice(0, i > max * 0.6 ? i : max - 1).replace(/[\s,;:.–-]+$/, "") + "…"; };

/* the opening of the first section: its own paragraphs, whole, as published; marks for footnotes, links and pictures left out */
function excerpt(html) {
  if (!html) return "";
  let h = html.replace(/\\n/g, "\n");
  const cut = h.search(/<hr\b|<div\b/i); if (cut >= 0) h = h.slice(0, cut);
  h = h.replace(/<sup\b[^>]*>[\s\S]*?<\/sup>/gi, "").replace(/<img\b[^>]*>/gi, "").replace(/<\/?a\b[^>]*>/gi, "")
    .replace(/<(\/?)(strong|b)\b[^>]*>/gi, "<$1strong>").replace(/<(\/?)(em|i)\b[^>]*>/gi, "<$1em>")
    .replace(/<(\/?)(p|blockquote)\b[^>]*>/gi, "<$1$2>").replace(/<br\s*\/?>/gi, "<br>")
    .replace(/<(?!\/?(?:p|em|strong|blockquote|br)>)[^>]*>/gi, "");
  const blocks = [], re = /<blockquote>([\s\S]*?)<\/blockquote>|<p>([\s\S]*?)<\/p>/gi; let m;
  while ((m = re.exec(h))) {
    const inner = (m[1] != null ? m[1].replace(/<\/?p>/gi, "") : m[2]).trim();
    if (plain(inner)) blocks.push(m[1] != null ? `<blockquote><p>${inner}</p></blockquote>` : `<p>${inner}</p>`);
  }
  const out = []; let n = 0;
  for (const b of blocks) { if (out.length && n >= EXCERPT_CHARS) break; out.push(b); n += plain(b).length; }
  return out.join("\n");
}

/* the page on ph.yhb.org.il, as the app links it (phPage in app.js): Har Bracha's own language where their file is that, else the Hebrew */
function phUrl(ch, lang) {
  const l = ["en", "es", "fr"].includes(lang) && ch.per[lang].kind === "official" ? lang + "/" : "";
  return `https://ph.yhb.org.il/${l}${ch.id}-${ch.n === 0 ? "00" : "01"}/`;
}
const rel = u => u.replace(SITE, "");   // links inside a page stay on whatever site serves it; only canonical, hreflang and the sitemap name pearlsph.com
const appUrl = (lang, ch) => `/?read=${lang}#ch-${ch.id}`;

function chTitle(ch, lang) {
  const p = ch.per[lang], v = lang === "he" ? TH.vols[ch.book] : lang === "en" ? ch.vol.enTitle : volName(META[ch.book].short, lang);
  if (ch.n === 0) return { vol: v, short: `${v}: ${p.title}`, full: `${v}: ${p.title}` };
  const num = lang === "he" ? `${v}, ${T.he.ch} ${gematria(ch.n)}` : `${v} ${ch.n}`;
  return { vol: v, short: num, full: `${num}: ${p.title}` };
}
function pageTitle(ch, lang) {
  const t = chTitle(ch, lang), tail = ` · ${T[lang].series} · Pearls`, full = t.full + tail;
  return full.length <= 72 ? full : t.short + tail;
}

/* ---------- the look: the app's Classic skin (app.css :root, and modes.css for its daylight version) ---------- */
// Same tokens and type as the app: Merriweather (wide, 800) for headings, Figtree for the rest, David Libre for Hebrew,
// the gold block logo, each book's own colours and cover art (covers.js) on its band. Light or dark follows the device,
// as the app does for a new reader. Flat (no gradient, no blurred shadow) and still (nothing moves), like the app.
const FONTS = [
  ["Merriweather", "merriweather-latin-standard-normal.woff2", "300 900", "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD", "87% 112%"],
  ["Merriweather", "merriweather-latin-ext-standard-normal.woff2", "300 900", "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF", "87% 112%"],
  ["Figtree", "figtree-latin-wght-normal.woff2", "300 900", "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD"],
  ["Figtree", "figtree-latin-ext-wght-normal.woff2", "300 900", "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF"],
  ["David Libre", "david-libre-hebrew-400-normal.woff2", "400", "U+0307-0308,U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F"],
  ["David Libre", "david-libre-hebrew-700-normal.woff2", "700", "U+0307-0308,U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F"]
].map(([f, file, w, r, st]) => `@font-face{font-family:"${f}";font-weight:${w};${st ? `font-stretch:${st};` : ""}font-display:swap;src:url(/fonts/web/${file}) format("woff2");unicode-range:${r}}`).join("\n");
const CSS = `${FONTS}
:root{color-scheme:light dark;--ink:#f6f3ec;--ink-2:#fffdf8;--ink-3:#ece7dc;--line:#dcd5c6;--pearl:#141a2e;--mist:#4a5170;--dim:#5e6585;--gold:#d9a641;--gold-2:#8a5f12;--on-gold:#1a1406;--text:#1d2236;--ai-tag:#5b4fd6;--ai-fg:#fff;
  --f-display:"Merriweather","Iowan Old Style",Georgia,serif;--f-body:"Figtree","Segoe UI",Roboto,system-ui,sans-serif;--f-heb:"David Libre","Frank Ruhl Libre","Noto Serif Hebrew",David,serif}
@media(prefers-color-scheme:dark){:root{--ink:#0b0f1a;--ink-2:#121828;--ink-3:#1b2238;--line:#262f4a;--pearl:#f4eee2;--mist:#a9aec4;--dim:#8d93ad;--gold:#e2b65c;--gold-2:#f3d79a;--text:#e8e3d7}}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--ink);color:var(--pearl);font:17px/1.6 var(--f-body)}
[lang="he"]{font-family:var(--f-heb)}body[dir="rtl"]{font-size:19px}
a{color:var(--gold-2);text-underline-offset:.18em}a:hover{text-decoration-thickness:2px}
:focus-visible{outline:3px solid var(--gold);outline-offset:3px;border-radius:6px}
.skip{position:absolute;inset-inline-start:12px;top:8px;transform:translateY(-300%);background:var(--gold);color:var(--on-gold);padding:10px 14px;border-radius:999px;font-weight:700;z-index:2}.skip:focus{transform:none}
header.top{position:sticky;top:0;z-index:1;background:var(--ink);border-bottom:1px solid var(--line)}
.bar{max-width:46rem;margin:0 auto;padding:10px 18px;display:flex;align-items:center;justify-content:space-between;gap:12px}
.logo{display:block;height:38px;width:auto}@media(min-width:768px){.logo{height:46px}}@media(max-width:374px){.logo{height:34px}}
.pill{display:inline-flex;align-items:center;min-height:44px;padding:0 18px;border:1px solid var(--line);border-radius:999px;color:var(--pearl);text-decoration:none;font-weight:700;font-size:15px;white-space:nowrap}
.pill:hover{border-color:var(--gold)}
main{max-width:46rem;margin:0 auto;padding:18px 18px 40px}
h1,h2{font-family:var(--f-display);font-weight:800;font-stretch:112%;letter-spacing:.005em;color:var(--pearl);text-wrap:balance}
[dir="rtl"] :is(h1,h2){font-family:var(--f-heb);font-weight:700;font-stretch:100%}
h1{font-size:clamp(28px,6vw,36px);line-height:1.12;margin:6px 0 10px}h2{font-size:21px;line-height:1.25;margin:34px 0 12px}
.lead{color:var(--text);margin:0 0 6px}.credit,.notes{color:var(--mist);font-size:15px;line-height:1.5;margin:8px 0}
.crumb{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:4px 0 14px;font-size:15px;color:var(--mist)}.crumb a{color:var(--mist)}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 22px;background:var(--gold);color:var(--on-gold);border-radius:999px;font-weight:800;font-size:16px;text-decoration:none}
.btn:hover{background:var(--gold-2);color:var(--ink)}.acts{margin:16px 0}
.tag{display:inline-block;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;border-radius:6px;padding:3px 8px;line-height:1.3;vertical-align:middle}
.tag.ai{background:var(--ai-tag);color:var(--ai-fg)}.tag.off{border:1px solid var(--line);color:var(--mist)}
.kind{display:flex;gap:10px;align-items:flex-start;margin:12px 0}.kind p{margin:0;color:var(--mist);font-size:15px;line-height:1.5}
.band{position:relative;isolation:isolate;overflow:hidden;height:clamp(118px,30vw,170px);border-radius:18px;background:var(--c1);color:#f4eee2;display:flex;align-items:flex-end;justify-content:space-between;padding:12px 14px;margin:0 0 16px}
.band .cv{position:absolute;inset:0;z-index:-1;width:100%;height:100%}
.band .bk{font-size:13px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;padding:8px 12px;border-radius:999px;background:var(--c1);max-width:65%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.band .num{font-family:var(--f-display);font-weight:800;font-size:clamp(64px,18vw,110px);line-height:.8;padding:0 4px 2px}
[dir="rtl"] .band .num{font-family:var(--f-heb)}
.cv .m1{fill:var(--c1)}.cv .m2{fill:var(--c2)}.cv .m3{fill:var(--c3)}.cv .mk{fill:#f4eee2}.cv .mf{fill:#e2b65c}.cv .hb{fill:var(--c3)}.cv .hbt{fill:#f4eee2;font-size:4.6px;font-weight:700}
ol.rows{list-style:none;margin:0;padding:0;border-top:1px solid var(--line)}
ol.rows li{border-bottom:1px solid var(--line)}
ol.rows a,ol.rows .row{display:flex;gap:14px;align-items:baseline;min-height:48px;padding:12px 4px;color:var(--pearl);text-decoration:none}
ol.rows a:hover .t{text-decoration:underline;text-underline-offset:.18em}
.n{flex:none;min-width:2.2em;font-weight:700;color:var(--dim);font-variant-numeric:tabular-nums}
.t{flex:1;min-width:0}.go{flex:none;color:var(--dim)}[dir="rtl"] .go{transform:scaleX(-1)}
.sheet{background:var(--ink-2);border:1px solid var(--line);border-radius:18px;padding:6px 20px 14px;margin:0 0 12px}
.sheet .text{font-size:18px;line-height:1.7;color:var(--text)}.sheet blockquote{margin:14px 0;padding-inline-start:14px;border-inline-start:3px solid var(--line)}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}
.chips a,.chips span{display:inline-flex;align-items:center;min-height:44px;padding:0 16px;border:1px solid var(--line);border-radius:999px;color:var(--pearl);text-decoration:none;font-weight:600}
.chips [aria-current]{background:var(--gold);border-color:var(--gold);color:var(--on-gold)}.chips a:hover{border-color:var(--gold)}
.pn{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:30px 0 0}
.pn a{display:flex;flex-direction:column;gap:4px;padding:14px 16px;border:1px solid var(--line);border-radius:14px;color:var(--pearl);text-decoration:none;min-height:48px}
.pn a:hover{border-color:var(--gold)}.pn small{color:var(--mist);font-size:13px;font-weight:700;letter-spacing:.04em;text-transform:uppercase}.pn .nx{text-align:end;grid-column:2}
.books{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:8px 18px}
.books a{display:flex;gap:12px;align-items:center;min-height:64px;padding:4px 0;color:var(--pearl);text-decoration:none}
.books .art{flex:none;width:56px;height:56px;border-radius:12px;overflow:hidden;background:var(--c1)}.books .art .cv{display:block;width:100%;height:100%}
.books b{display:block;font-size:16px;line-height:1.3}.books small{display:block;margin-top:2px;color:var(--mist);font-size:14px}
.books a:hover b{text-decoration:underline;text-underline-offset:.18em}
section.book{scroll-margin-top:84px}
.bhead{display:flex;gap:14px;align-items:center;margin:40px 0 10px}.bhead .art{flex:none;width:56px;height:56px;border-radius:12px;overflow:hidden;background:var(--c1)}.bhead .art .cv{width:100%;height:100%;display:block}
.bhead h2{margin:0}.bhead small{display:block;color:var(--mist);font-size:14px;margin-top:2px}
.up{display:inline-block;margin:10px 0 0;font-size:15px}
footer{margin-top:44px;padding-top:16px;border-top:1px solid var(--line)}
@media(max-width:520px){.pn{grid-template-columns:1fr}.pn .nx{grid-column:1}.books{grid-template-columns:1fr;gap:4px}}`;
const COV = (() => { const w = {}; vm.runInContext(fs.readFileSync(path.join(WWW, "covers.js"), "utf8"), vm.createContext({ window: w })); return w.PEARLS_COVERS; })();
const art = slug => { try { return COV.svg(slug) || ""; } catch { return ""; } };
const tint = book => { const m = META[book]; return `--c1:${m.c1};--c2:${m.c2};--c3:${m.c3}`; };
const ARROW = `<span class="go" aria-hidden="true">›</span>`;

function shell({ lang, title, desc, canon, alts, body, ld, open }) {
  const alt = alts.map(([l, u]) => `<link rel="alternate" hreflang="${l}" href="${u}">`).join("\n");
  const t = T[lang];
  return `<!doctype html>
<html lang="${lang}" dir="${t.dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#f6f3ec" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0b0f1a" media="(prefers-color-scheme: dark)">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${canon}">
${alt}
<meta property="og:type" content="article">
<meta property="og:site_name" content="Pearls">
<meta property="og:url" content="${canon}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${SITE}/icon-512.png">
<meta name="twitter:card" content="summary">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
<link rel="icon" href="/icon-192.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<style>${CSS}</style>
</head>
<body dir="${t.dir}">
<a class="skip" href="#main">${esc(t.skip)}</a>
<header class="top"><div class="bar"><a href="/" aria-label="${esc(t.homeL)}"><img class="logo" src="/logo.svg" alt="Pearls" width="159" height="46"></a><a class="pill" href="${open}">${esc(t.openApp)}</a></div></header>
<main id="main">
${body}
</main>
</body>
</html>
`;
}

const secUrl = (lang, ch, i) => `/?read=${lang}&amp;sec=${i}#ch-${ch.id}`;
function chapterPage(ch, lang) {
  const p = ch.per[lang], t = T[lang], tt = chTitle(ch, lang), here = url(lang, ch), secs = p.secs, ph = phUrl(ch, lang);
  const avail = LANGS.filter(l => ch.per[l]);
  const alts = avail.map(l => [l, url(l, ch)]); alts.push(["x-default", url(ch.per.en ? "en" : avail[0], ch)]);
  const peers = chapters.filter(c => c.book === ch.book && c.per[lang]), i = peers.indexOf(ch);
  const prev = peers[i - 1], next = peers[i + 1];
  const ex = excerpt(p.body), firstSec = secs[0];
  const room = 160 - t.tail.length - 1; let head = clip(tt.full.replace(/[.!?]$/, ""), room - 1) + ".";   // the title, then as many whole section titles as fit
  let list = ""; for (const s of secs.filter(x => x !== p.title)) { const cand = (list ? list + "; " : "") + s; if ((head + " " + cand + ".").length > room) break; list = cand; }
  const desc = (head + (list ? " " + list + "." : "") + " " + t.tail).trim();
  const num = ch.n === 0 ? "" : lang === "he" ? gematria(ch.n) : String(ch.n);
  const kl = kindLine(lang, p.kind), tag = p.kind === "ai" ? `<span class="tag ai">${esc(t.aiTag)}</span>` : p.kind === "official" ? `<span class="tag off">${esc(t.offTag)}</span>` : "";
  const pnTitle = c => esc(c.n === 0 ? c.per[lang].title : `${lang === "he" ? gematria(c.n) : c.n}. ${c.per[lang].title}`);
  const body = [
    `<nav class="crumb" aria-label="${esc(t.crumbL)}"><a href="${rel(hub(lang))}">${esc(t.all)}</a><span aria-hidden="true">›</span><a href="${rel(hub(lang))}#${ch.slug}">${esc(tt.vol)}</a></nav>`,
    `<div class="band" style="${tint(ch.book)}" aria-hidden="true">${art(ch.slug)}<span class="bk">${esc(tt.vol)}</span>${num ? `<span class="num">${num}</span>` : ""}</div>`,
    `<h1>${esc(tt.full)}</h1>`,
    kl ? `<div class="kind">${tag}<p>${esc(kl)}</p></div>` : "",
    `<p class="credit">${t.credit} <a href="${ph}" rel="noopener">${t.onph} ↗</a></p>`,
    `<p class="acts"><a class="btn" href="${appUrl(lang, ch)}">${t.open}</a></p>`,
    secs.length ? `<h2>${t.sec}</h2>\n<p class="notes">${esc(t.secHint)}</p>\n<ol class="rows">${secs.map((s, k) => `<li><a href="${secUrl(lang, ch, k + 1)}"><span class="n">${lang === "he" ? gematria(k + 1) : k + 1}</span><span class="t">${esc(s)}</span>${ARROW}</a></li>`).join("")}</ol>` : "",
    ex ? `<h2>${t.opening}${firstSec ? ": " + esc(firstSec) : ""}</h2>\n<div class="sheet"><div class="text" lang="${lang}">${ex}</div>\n<p class="notes">${t.notes}</p></div>\n<p class="acts"><a class="btn" href="${appUrl(lang, ch)}">${t.cont}</a></p>` : "",
    avail.length > 1 ? `<h2>${esc(t.others)}</h2>\n<nav class="chips" aria-label="${esc(t.others)}">${avail.map(l => l === lang ? `<span aria-current="page" lang="${l}">${NATIVE[l]}</span>` : `<a href="${rel(url(l, ch))}" hreflang="${l}" lang="${l}">${NATIVE[l]}</a>`).join("")}</nav>` : "",
    (prev || next) ? `<nav class="pn" aria-label="${esc(t.pnL)}">${prev ? `<a href="${rel(url(lang, prev))}" rel="prev"><small>${esc(t.prev)}</small>${pnTitle(prev)}</a>` : ""}${next ? `<a class="nx" href="${rel(url(lang, next))}" rel="next"><small>${esc(t.next)}</small>${pnTitle(next)}</a>` : ""}</nav>` : "",
    `<footer><p class="credit">${t.credit} <a href="${ph}" rel="noopener">${t.onph} ↗</a></p><p class="credit"><a href="${rel(hub(lang))}">${t.all}</a> · <a href="/">${t.home}</a></p></footer>`
  ].filter(Boolean).join("\n");
  const ld = [{
    "@context": "https://schema.org", "@type": "Chapter", name: tt.full, inLanguage: lang, ...(ch.n ? { position: ch.n } : {}), url: here,
    author: { "@type": "Person", name: lang === "he" ? "הרב אליעזר מלמד" : "Rabbi Eliezer Melamed" },
    publisher: { "@type": "Organization", name: lang === "he" ? "ישיבת הר ברכה" : "Yeshivat Har Bracha" },
    isPartOf: { "@type": "Book", name: `${t.series}: ${tt.vol}` }, sameAs: ph,
    ...(p.kind === "official" ? { license: "https://creativecommons.org/licenses/by/4.0/" } : {}), isAccessibleForFree: true
  }, {
    "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Pearls", item: SITE + "/" },
      { "@type": "ListItem", position: 2, name: t.hubT, item: hub(lang) },
      { "@type": "ListItem", position: 3, name: tt.full, item: here }] }];
  return shell({ lang, title: pageTitle(ch, lang), desc, canon: here, alts, body, ld, open: appUrl(lang, ch) });
}

function hubPage(lang) {
  const t = T[lang], list = chapters.filter(c => c.per[lang]), byVol = new Map();
  for (const c of list) { if (!byVol.has(c.book)) byVol.set(c.book, []); byVol.get(c.book).push(c); }
  const kinds = new Set(list.map(c => c.per[lang].kind));
  const bookKind = cs => { const k = new Set(cs.map(c => c.per[lang].kind)); return k.size === 1 ? [...k][0] : "mixed"; };
  const kindTag = k => kinds.size < 2 || k !== "ai" ? "" : ` · ${esc(t.aiTag)}`;   // where a language has both, the AI books say so
  const only = kinds.size === 1 && kinds.has("ai") ? `<div class="kind"><span class="tag ai">${esc(t.aiTag)}</span><p>${esc(t.ai)}</p></div>` : "";
  const count = n => chCount(lang, n);
  const body = [`<h1>${esc(t.hubT)}</h1>`, `<p class="lead">${esc(t.hubP)}</p>`, only,
    `<p class="credit">${t.credit}</p>`,
    `<nav class="chips" aria-label="${esc(t.langL)}">${LANGS.map(l => l === lang ? `<span aria-current="page" lang="${l}">${NATIVE[l]}</span>` : `<a href="${rel(hub(l))}" hreflang="${l}" lang="${l}">${NATIVE[l]}</a>`).join("")}</nav>`,
    `<h2 id="books">${esc(t.books)}</h2>`,
    `<ul class="books">${[...byVol].map(([b, cs]) => `<li><a href="#${META[b].slug}" style="${tint(b)}"><span class="art" aria-hidden="true">${art(META[b].slug)}</span><span><b>${esc(chTitle(cs[0], lang).vol)}</b><small>${count(cs.length)}${kindTag(bookKind(cs))}</small></span></a></li>`).join("")}</ul>`,
    ...[...byVol].map(([b, cs]) => `<section class="book" id="${META[b].slug}" aria-labelledby="h-${META[b].slug}"><div class="bhead"><span class="art" style="${tint(b)}" aria-hidden="true">${art(META[b].slug)}</span><div><h2 id="h-${META[b].slug}">${esc(chTitle(cs[0], lang).vol)}</h2><small>${count(cs.length)}${kindTag(bookKind(cs))}</small></div></div>`
      + `<ol class="rows">${cs.map(c => `<li><a href="${rel(url(lang, c))}"><span class="n">${c.n === 0 ? "" : lang === "he" ? gematria(c.n) : c.n}</span><span class="t">${esc(c.per[lang].title)}</span>${ARROW}</a></li>`).join("")}</ol>`
      + `<a class="up" href="#books">${esc(t.up)}</a></section>`),
    `<footer><p class="credit">${t.credit} <a href="https://ph.yhb.org.il/${lang === "es" || lang === "fr" || lang === "en" ? lang + "/" : ""}" rel="noopener">ph.yhb.org.il ↗</a></p></footer>`].filter(Boolean).join("\n");
  const alts = LANGS.map(l => [l, hub(l)]); alts.push(["x-default", hub("en")]);
  const ld = [{ "@context": "https://schema.org", "@type": "CollectionPage", name: t.hubT, inLanguage: lang, url: hub(lang), isAccessibleForFree: true }];
  return shell({ lang, title: `${t.hubT} · Pearls`, desc: t.hubD, canon: hub(lang), alts, body, ld, open: `/?read=${lang}` });
}
function rootPage() {
  const n = l => chapters.filter(c => c.per[l]).length;
  const body = [`<h1>Peninei Halakha, every chapter</h1>`, `<p class="lead">Choose the language you read in.</p>`,
    `<ol class="rows">${LANGS.map(l => `<li><a href="${rel(hub(l))}" hreflang="${l}"><span class="t" lang="${l}">${NATIVE[l]}</span><span class="notes" lang="${l}">${chCount(l, n(l))}</span>${ARROW}</a></li>`).join("")}</ol>`,
    `<footer><p class="credit">${T.en.credit} <a href="https://ph.yhb.org.il/" rel="noopener">ph.yhb.org.il ↗</a></p></footer>`].join("\n");
  return shell({ lang: "en", title: "Peninei Halakha, every chapter · Pearls", desc: T.en.hubD, canon: SITE + "/read", alts: [], body, open: "/",
    ld: [{ "@context": "https://schema.org", "@type": "CollectionPage", name: "Pearls: every chapter", url: SITE + "/read" }] });
}

/* ---------- write ---------- */
const files = new Map();   // path under www -> text
files.set("read/index.html", rootPage());
for (const l of LANGS) files.set(`read/${l}/index.html`, hubPage(l));
for (const ch of chapters) for (const l of LANGS) if (ch.per[l]) files.set(`read/${l}/${ch.slug}/${ch.n}/index.html`, chapterPage(ch, l));

const sm = [`<?xml version="1.0" encoding="UTF-8"?>`, `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">`,
  `  <url><loc>${SITE}/</loc></url>`, `  <url><loc>${SITE}/privacy.html</loc></url>`, `  <url><loc>${SITE}/read</loc></url>`];
const entry = (loc, alts) => `  <url><loc>${loc}</loc>${alts.map(([l, u]) => `<xhtml:link rel="alternate" hreflang="${l}" href="${u}"/>`).join("")}</url>`;
for (const l of LANGS) sm.push(entry(hub(l), LANGS.map(x => [x, hub(x)])));
for (const ch of chapters) {
  const avail = LANGS.filter(l => ch.per[l]), alts = avail.map(l => [l, url(l, ch)]);
  for (const l of avail) sm.push(entry(url(l, ch), alts));
}
sm.push("</urlset>", "");
files.set("sitemap.xml", sm.join("\n"));

function existing() {   // everything under www/read now
  const out = []; const walk = d => { for (const e of fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }) : []) { const p = path.join(d, e.name); e.isDirectory() ? walk(p) : out.push(path.relative(WWW, p)); } };
  walk(path.join(WWW, "read")); return out;
}
if (CHECK) {
  const bad = [];
  for (const [p, txt] of files) { const f = path.join(WWW, p); if (!fs.existsSync(f) || fs.readFileSync(f, "utf8") !== txt) bad.push(p); }
  for (const p of existing()) if (!files.has(p)) bad.push(p + " (extra)");
  if (bad.length) { console.error(`chapter pages out of date (${bad.length}): ${bad.slice(0, 5).join(", ")} … run: node tools/make_chapter_pages.mjs`); process.exit(1); }
  console.log(`chapter pages up to date: ${files.size - 1} pages + sitemap`); process.exit(0);
}
for (const p of existing()) if (!files.has(p)) fs.rmSync(path.join(WWW, p));
for (const [p, txt] of files) { const f = path.join(WWW, p); fs.mkdirSync(path.dirname(f), { recursive: true }); if (!fs.existsSync(f) || fs.readFileSync(f, "utf8") !== txt) fs.writeFileSync(f, txt); }
const n = {}; for (const ch of chapters) for (const l of LANGS) if (ch.per[l]) n[l] = (n[l] || 0) + 1;
console.log(`wrote ${files.size - 1} pages and sitemap.xml:`, JSON.stringify(n), `of ${chapters.length} chapters`);
