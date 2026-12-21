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

const CSS = `:root{color-scheme:light dark;--bg:#fbf9f4;--fg:#1d1b17;--mut:#5b574e;--ln:#d9d3c4;--ac:#7a5a14;--bt:#a87c33;--bf:#fff}
@media(prefers-color-scheme:dark){:root{--bg:#14161c;--fg:#ece8dd;--mut:#a8a396;--ln:#2c2f38;--ac:#e2b65c;--bt:#a87c33;--bf:#fff}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:18px/1.65 Georgia,"Times New Roman",serif}
main{max-width:42rem;margin:0 auto;padding:1.25rem 1.1rem 3rem}
header.top{border-bottom:1px solid var(--ln)}header.top div{max-width:42rem;margin:0 auto;padding:.7rem 1.1rem;font:600 1rem system-ui,sans-serif}
header.top a{color:var(--fg);text-decoration:none}
h1{font-size:1.65rem;line-height:1.25;margin:1rem 0 .5rem}h2{font-size:1.15rem;margin:1.8rem 0 .5rem;font-family:system-ui,sans-serif}
a{color:var(--ac)}.credit,.label,.notes{color:var(--mut);font:.9rem/1.5 system-ui,sans-serif;margin:.3rem 0}
.btn{display:inline-block;margin:1rem 0;padding:.7rem 1.1rem;background:var(--bt);color:var(--bf);border-radius:.5rem;font:600 1rem system-ui,sans-serif;text-decoration:none}
ol.secs{padding-inline-start:1.6rem}ol.secs li{margin:.15rem 0}blockquote{margin:1rem 0;padding-inline-start:1rem;border-inline-start:3px solid var(--ln)}
nav.langs,nav.pn{display:flex;flex-wrap:wrap;gap:.4rem 1.2rem;font:.95rem system-ui,sans-serif;margin:1rem 0}
nav.pn{justify-content:space-between}footer{margin-top:2.5rem;padding-top:1rem;border-top:1px solid var(--ln)}
ul.list{list-style:none;padding:0}ul.list li{margin:.25rem 0}details{margin:.6rem 0}summary{cursor:pointer;font:600 1.05rem system-ui,sans-serif}`;

function shell({ lang, title, desc, canon, alts, body, ld }) {
  const alt = alts.map(([l, u]) => `<link rel="alternate" hreflang="${l}" href="${u}">`).join("\n");
  return `<!doctype html>
<html lang="${lang}" dir="${T[lang].dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#0b0f1a">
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
<style>${CSS}</style>
</head>
<body>
<header class="top"><div><a href="/">Pearls</a></div></header>
<main>
${body}
</main>
</body>
</html>
`;
}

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
  const body = [
    `<h1>${esc(tt.full)}</h1>`,
    `<p class="credit">${t.credit} <a href="${ph}" rel="noopener">${t.onph} ↗</a></p>`,
    kindLine(lang, p.kind) ? `<p class="label">${esc(kindLine(lang, p.kind))}</p>` : "",
    `<p><a class="btn" href="${appUrl(lang, ch)}">${t.open}</a></p>`,
    secs.length ? `<h2>${t.sec}</h2>\n<ol class="secs">${secs.map(s => `<li>${esc(s)}</li>`).join("")}</ol>` : "",
    ex ? `<h2>${t.opening}${firstSec ? ": " + esc(firstSec) : ""}</h2>\n<div class="text" lang="${lang}">${ex}</div>\n<p class="notes">${t.notes}</p>\n<p><a class="btn" href="${appUrl(lang, ch)}">${t.cont}</a></p>` : "",
    avail.length > 1 ? `<nav class="langs" aria-label="${esc(t.others)}"><b>${esc(t.others)}:</b> ${avail.filter(l => l !== lang).map(l => `<a href="${rel(url(l, ch))}" hreflang="${l}" lang="${l}">${NATIVE[l]}</a>`).join(" ")}</nav>` : "",
    `<nav class="pn">${prev ? `<a href="${rel(url(lang, prev))}">← ${esc(t.prev)}</a>` : "<span></span>"}${next ? `<a href="${rel(url(lang, next))}">${esc(t.next)} →</a>` : "<span></span>"}</nav>`,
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
  return shell({ lang, title: pageTitle(ch, lang), desc, canon: here, alts, body, ld });
}

function hubPage(lang) {
  const t = T[lang], list = chapters.filter(c => c.per[lang]), byVol = new Map();
  for (const c of list) { if (!byVol.has(c.book)) byVol.set(c.book, []); byVol.get(c.book).push(c); }
  const body = [`<h1>${esc(t.hubT)}</h1>`, `<p>${esc(t.hubP)}</p>`,
    `<p class="credit">${t.credit}</p>`, `<p><a class="btn" href="/?read=${lang}">${t.open}</a></p>`,
    ...[...byVol].map(([b, cs]) => `<details open><summary>${esc(chTitle(cs[0], lang).vol)}</summary><ul class="list">${cs.map(c => `<li><a href="${rel(url(lang, c))}">${esc(chTitle(c, lang).full)}</a></li>`).join("")}</ul></details>`),
    `<nav class="langs">${LANGS.filter(l => l !== lang).map(l => `<a href="${rel(hub(l))}" hreflang="${l}" lang="${l}">${NATIVE[l]}</a>`).join(" ")}</nav>`,
    `<footer><p class="credit">${t.credit} <a href="https://ph.yhb.org.il/${lang === "es" || lang === "fr" || lang === "en" ? lang + "/" : ""}" rel="noopener">ph.yhb.org.il ↗</a></p></footer>`].join("\n");
  const alts = LANGS.map(l => [l, hub(l)]); alts.push(["x-default", hub("en")]);
  const ld = [{ "@context": "https://schema.org", "@type": "CollectionPage", name: t.hubT, inLanguage: lang, url: hub(lang), isAccessibleForFree: true }];
  return shell({ lang, title: `${t.hubT} · Pearls`, desc: t.hubD, canon: hub(lang), alts, body, ld });
}
function rootPage() {
  const body = [`<h1>Pearls · Peninei Halakha</h1>`, `<p>Choose a language to see every chapter.</p>`, `<ul class="list">${LANGS.map(l => `<li><a href="${rel(hub(l))}" hreflang="${l}" lang="${l}">${NATIVE[l]}</a></li>`).join("")}</ul>`,
    `<p class="credit">${T.en.credit} <a href="https://ph.yhb.org.il/" rel="noopener">ph.yhb.org.il ↗</a></p>`].join("\n");
  return shell({ lang: "en", title: "Peninei Halakha, every chapter · Pearls", desc: T.en.hubD, canon: SITE + "/read", alts: [], body,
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
