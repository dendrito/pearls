// The search-readable chapter pages (21 Dec 2026, tools/make_chapter_pages.mjs): one per chapter and language, with the
// credit and link back Har Bracha asks for, hreflang between the languages, the sitemap, and the app opening in the
// page's language. Run: node test_chapter_pages.mjs. It must end "chapter pages: N/N".
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { execFileSync } from "node:child_process";

let ok = 0, n = 0;
const check = (name, cond) => { n++; if (cond) ok++; else console.log("FAIL", name); };
const WWW = path.resolve("www"), SITE = "https://pearlsph.com";

// 1. what is on disk is what the generator writes now (a revised chapter must reach its page: the daily refresh runs it)
let fresh = true;
try { execFileSync("node", ["tools/make_chapter_pages.mjs", "--check"], { stdio: "pipe" }); } catch { fresh = false; }
check("pages and sitemap are up to date (node tools/make_chapter_pages.mjs)", fresh);

const pages = [];   // {file, lang, html}
const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name === "index.html") pages.push(p); } };
walk(path.join(WWW, "read"));
const chap = pages.filter(f => path.relative(path.join(WWW, "read"), f).split(path.sep).length === 4).map(file => ({ file, html: fs.readFileSync(file, "utf8"), lang: path.relative(path.join(WWW, "read"), file).split(path.sep)[0] }));
const byLang = l => chap.filter(c => c.lang === l);
check("every chapter has an English page (343, forewords included)", byLang("en").length === 343);
for (const l of ["es", "pt", "fr", "he"]) check(`${l}: pages exist`, byLang(l).length > 150);

// 2. each page: its own canonical, a title, a description, no noindex, the credit and the link back on ph.yhb.org.il
const bad = { canon: [], title: [], desc: [], noindex: [], credit: [], phlink: [], open: [], lang: [], label: [], long: [] };
for (const c of chap) {
  const rel = path.relative(path.join(WWW, "read"), path.dirname(c.file)).split(path.sep).join("/");
  const canon = `${SITE}/read/${rel}/`;
  if (!c.html.includes(`<link rel="canonical" href="${canon}">`)) bad.canon.push(rel);
  const t = (c.html.match(/<title>([^<]*)<\/title>/) || [])[1];
  if (!t || !/Pearls$/.test(t) || t.replace(/&quot;/g, '"').length > 130) bad.title.push(rel);
  const d = (c.html.match(/<meta name="description" content="([^"]*)"/) || [])[1];
  const dl = (d || "").replace(/&quot;/g, '"').replace(/&amp;/g, "&").length;
  if (!d || dl < 60 || dl > 175) bad.desc.push(rel + " " + dl);
  if (/noindex/i.test(c.html)) bad.noindex.push(rel);
  if (!/<p class="credit">[^]*Rabbi Eliezer Melamed|<p class="credit">[^]*הרב אליעזר מלמד|<p class="credit">[^]*Rav Eli[eé]zer Melamed|<p class="credit">[^]*Rav Eliezer Melamed/.test(c.html) || !/Yeshivat Har Bracha|ישיבת הר ברכה/.test(c.html)) bad.credit.push(rel);
  // a chapter Har Bracha took off its site has no page there: it links to the site itself, and only it does
  const gone = /^\w\w\/(nation-and-land|likkutim-1\/[0-3]$)/.test(rel), own = /href="https:\/\/ph\.yhb\.org\.il\/(en\/|es\/|fr\/)?\d\d-\d\d-\d\d\/"/.test(c.html);
  if (gone ? own || !c.html.includes('href="https://ph.yhb.org.il/"') : !own) bad.phlink.push(rel);
  if (!new RegExp(`href="/\\?read=${c.lang}#ch-\\d\\d-\\d\\d"`).test(c.html)) bad.open.push(rel);
  if (!c.html.includes(`<html lang="${c.lang}" dir="${c.lang === "he" ? "rtl" : "ltr"}">`)) bad.lang.push(rel);
  // AI translations are labelled; official ones say whose they are
  const ai = /AI translation|Traducción con IA|Tradução feita por IA|Traduction par IA/.test(c.html), off = /Official English translation|Traducción oficial|Traduction française officielle/.test(c.html);
  if (c.lang !== "he" && ai === off) bad.label.push(rel);
  if (/<img\b|<script src|download|\bprint\b/i.test(c.html.replace(/<div class="text"[^]*?<\/div>/, "").replace(/<style>[^]*?<\/style>/, "").replace(/<script type="application\/ld\+json">[^]*?<\/script>/, "").replace('<img class="logo" src="/logo.svg" alt="Pearls"', ""))) bad.long.push(rel);   // the logo is the one picture
}
for (const [k, v] of Object.entries(bad)) check(`every page has its ${k} right${v.length ? ": " + v.slice(0, 3).join(", ") : ""}`, !v.length);

// 3. hreflang: every alternate exists, points back, and the languages named are the ones that have the chapter
const url2file = u => path.join(WWW, u.replace(SITE, ""), "index.html");
let hrefBad = 0;
for (const c of chap) for (const m of c.html.matchAll(/<link rel="alternate" hreflang="([a-z-]+)" href="([^"]+)">/g)) {
  const f = url2file(m[2]);
  if (!fs.existsSync(f)) { hrefBad++; continue; }
  if (m[1] !== "x-default" && !fs.readFileSync(f, "utf8").includes(`<html lang="${m[1]}"`)) hrefBad++;
  if (!fs.readFileSync(f, "utf8").includes(`hreflang="${c.lang}" href="${SITE}/read/${path.relative(path.join(WWW, "read"), path.dirname(c.file)).split(path.sep).join("/")}/"`)) hrefBad++;
}
check("hreflang alternates exist and point back", hrefBad === 0);

// 4. the text on a page is the chapter's own: every paragraph of an official excerpt is in Har Bracha's file; an AI one in ours
const plain = s => s.replace(/<[^>]*>/g, "").replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
function sourceText(c) {
  const id = (c.html.match(/#ch-(\d\d-\d\d)"/) || [])[1];
  const f = c.lang === "en" ? (fs.existsSync(`www/en/${id}.js`) ? `www/en/${id}.js` : `www/books/${id}.js`) : `www/xl/${c.lang}/${id}.js`;
  return plain(fs.readFileSync(f, "utf8").replace(/<sup\b[^>]*>[^]*?<\/sup>/gi, "").replace(/\\n/g, " ").replace(/\\"/g, '"').replace(/\\u([0-9a-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))));
}
let textBad = 0, textSeen = 0;
for (const c of chap.filter((_, i) => i % 7 === 0 && c0(_))) {
  const src = sourceText(c);
  for (const m of c.html.matchAll(/<div class="text"[^>]*>([^]*?)<\/div>/g)) for (const p of m[1].matchAll(/<p>([^]*?)<\/p>/g)) { textSeen++; const t = plain(p[1]); if (t && !src.includes(t)) { textBad++; if (textBad < 4) console.log("  not in source:", c.file.slice(-40), t.slice(0, 70)); } }
}
function c0(c) { return c.lang !== "he"; }
check("excerpt paragraphs are the source's own words", textSeen > 100 && textBad === 0);
check("Hebrew pages carry no invented body (titles only)", byLang("he").every(c => !/<div class="text"/.test(c.html)));

// 5. the sitemap names every page once, with its alternates; the apps do not carry these pages
const sm = fs.readFileSync(path.join(WWW, "sitemap.xml"), "utf8"), locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
check("sitemap has no repeats", new Set(locs).size === locs.length);
check("sitemap lists every chapter page", chap.map(c => c.file).every(f => locs.includes(`${SITE}/read/${path.relative(path.join(WWW, "read"), path.dirname(f)).split(path.sep).join("/")}/`)) );
// /read and /read/<lang> send a reader to the app's Books page in that language, and are not in the sitemap (Curió, 21 Dec 2026)
const goes = ["", "en/", "es/", "pt/", "fr/", "he/"].map(l => [l, fs.readFileSync(path.join(WWW, "read", l, "index.html"), "utf8")]);
check("/read and /read/<lang> open the app's Books page", goes.every(([l, h]) => { const to = l ? `/?read=${l.slice(0, 2)}#books` : "/#books";
  return h.includes(`content="0; url=${to}"`) && h.includes(`location.replace("${to}")`) && /noindex/.test(h); }) && !locs.some(u => /\/read(\/[a-z]{2})?$/.test(u)));
check("sitemap keeps Home and privacy", locs.includes(SITE + "/") && locs.includes(SITE + "/privacy.html"));
check("sitemap is under the 50,000 limit", locs.length < 50000);
check("the apps leave these pages out", /read.*sitemap\.xml/.test(fs.readFileSync("android/build_apk.py", "utf8")) && /rm -rf www\/read/.test(fs.readFileSync("apple/sync_www.sh", "utf8")) && /exclude=\.\/read/.test(fs.readFileSync("windows/build_windows.sh", "utf8")));
check("the daily refresh rewrites the pages", /make_chapter_pages\.mjs/.test(fs.readFileSync(".github/workflows/weekly-refresh.yml", "utf8")));

// 5a. every book by its name in the page's own language, the app's (Curió, 23 Dec 2026: "Women's Prayer" stood on Spanish pages)
const dctx = { window: {} }; for (const f of ["data.js", "titles-he.js", "catalog.js", "catalog_he.js"]) vm.runInNewContext(fs.readFileSync(path.join(WWW, f), "utf8"), dctx);
const { PH_META, PH_VOL_XL, PH_TITLES_HE, PH_CATALOG, PH_CATALOG_HE } = dctx.window, books = [...PH_CATALOG.volumes, ...PH_CATALOG_HE.volumes].map(v => v.book);
const ownName = (b, l) => l === "he" ? PH_TITLES_HE.vols[b] : ((PH_VOL_XL[b] || {})[l] || [])[1];
const bookPages = pages.filter(f => path.relative(path.join(WWW, "read"), f).split(path.sep).length === 3 && !f.includes("peninei-halakha-app"))
  .map(file => { const [lang, slug] = path.relative(path.join(WWW, "read"), file).split(path.sep); return { file, lang, slug, html: fs.readFileSync(file, "utf8") }; });
const unesc = s => s.replace(/&quot;/g, '"').replace(/&amp;/g, "&");
for (const l of ["es", "pt", "fr", "he"]) {
  const none = books.filter(b => !ownName(b, l)); check(`${l}: every book has a name in the language${none.length ? ": " + none : ""}`, !none.length);
  const wrong = byLang(l).filter(c => { const b = (c.html.match(/#ch-(\d\d)-\d\d"/) || [])[1], n = ownName(b, l), h = unesc(c.html); return !(n && h.includes(`<title>`) && (h.match(/<title>([^<]*)/) || [])[1].includes(l === "he" ? "פניני הלכה" : "Peninei Halakha") && h.includes(`<span class="bk">${n}</span>`)); });
  check(`${l}: every chapter page calls its book by that name${wrong.length ? ": " + wrong.length + ", " + wrong[0].file : ""}`, !wrong.length);
  const foreign = books.map(b => PH_META[b].short).filter(s => / /.test(s) && !books.some(b => ownName(b, l) === s));
  const seen = [...byLang(l), ...bookPages.filter(p => p.lang === l), { file: "app page", html: fs.readFileSync(path.join(WWW, "read", l, "peninei-halakha-app/index.html"), "utf8") }].filter(c => foreign.some(s => unesc(c.html).includes(s)));
  check(`${l}: no English book name anywhere on a page${seen.length ? ": " + seen.length + ", " + seen[0].file : ""}`, !seen.length);
}

// 5a2. a page for each book in each language (Curió, 24 Dec 2026: "peninei halakha shabbat" never reached Pearls)
for (const l of ["en", "es", "pt", "fr", "he"]) {
  const mine = bookPages.filter(p => p.lang === l), slugs = new Set(byLang(l).map(c => c.file.split(path.sep).at(-3)));
  const gone = /^(nation-and-land|likkutim-1\/[0-3]$)/, want = [...slugs].filter(s => l !== "he" || s !== "nation-and-land");   // not on Har Bracha's site any more, so Hebrew has no page for it
  check(`${l}: every book has its page`, want.length >= 20 && mine.length === want.length && want.every(s => mine.some(p => p.slug === s)));
  const wrong = {}; const no = (k, p, c) => { if (!c) (wrong[k] = wrong[k] || []).push(p.slug); }, titles = new Set();
  for (const p of mine) {
    const h = p.html, u = `${SITE}/read/${l}/${p.slug}/`, title = unesc((h.match(/<title>([^<]*)/) || [])[1] || ""), d = unesc((h.match(/<meta name="description" content="([^"]*)"/) || [])[1] || "");
    const main = h.split('<ol class="rows">')[0], kids = byLang(l).filter(c => c.file.split(path.sep).at(-3) === p.slug && !(l === "he" && gone.test(`${p.slug}/${c.file.split(path.sep).at(-2)}`))), isAi = c => /class="tag ai"/.test(c.html);
    titles.add(title);
    no("address", p, h.includes(`<link rel="canonical" href="${u}">`) && locs.includes(u) && !/noindex/.test(h) && h.includes(`<html lang="${l}" dir="${l === "he" ? "rtl" : "ltr"}">`));
    no("title", p, (l === "he" ? /^פניני הלכה .+ \| Pearls$/ : /^Peninei Halakha .+ \| Pearls$/).test(title) && title.length <= 75);
    no("description", p, d.length >= 60 && d.length <= 175);
    no("credit and link back", p, /<p class="credit">/.test(h) && /href="https:\/\/ph\.yhb\.org\.il\//.test(h) && /Yeshivat Har Bracha|ישיבת הר ברכה/.test(h));
    no("chapters", p, kids.length > 0 && kids.every(c => h.includes(`href="/read/${l}/${p.slug}/${c.file.split(path.sep).at(-2)}/"`)));
    // the label on top, or the row's own tag, says of each chapter what the chapter's page says
    if (l !== "he") no("AI label", p, kids.every(c => { const row = (h.match(new RegExp(`href="/read/${l}/${p.slug}/${c.file.split(path.sep).at(-2)}/"[^]*?</a>`)) || [""])[0]; return isAi(c) === (/class="tag/.test(row) ? /tag ai/.test(row) : /class="tag ai"/.test(main)); }));
    no("links", p, [...h.matchAll(/href="(\/read\/[^"]+)"/g)].every(m => fs.existsSync(path.join(WWW, m[1], "index.html"))) && new RegExp(`href="/\\?read=${l}#vol-\\d\\d"`).test(h));
    no("hreflang", p, [...h.matchAll(/hreflang="([a-z-]+)" href="([^"]+)"/g)].every(m => fs.existsSync(url2file(m[2])) && fs.readFileSync(url2file(m[2]), "utf8").includes(`hreflang="${l}" href="${u}"`)));
    no("clean text", p, !/undefined|NaN|&lt;|\[object/.test(h));
    no("way back from its chapters", p, kids.every(c => c.html.includes(`href="/read/${l}/${p.slug}/"`)));
  }
  check(`${l}: every book page is whole${Object.keys(wrong).length ? ": " + JSON.stringify(wrong) : ""}`, !Object.keys(wrong).length);
  check(`${l}: no two books share a title`, titles.size === mine.length);
}

// 5a3. the other spellings people type ("Peninei Halacha"): once, in plain sight at the foot, and in the page's data; never hidden text
const foot = { en: "Also spelled Peninei Halacha or Pninei Halacha.", es: "También se escribe Peninei Halajá,", pt: "Também se escreve Peninei Halachá,", fr: "S’écrit aussi Peninei Halacha," };
const latin = pages.map(f => ({ l: path.relative(path.join(WWW, "read"), f).split(path.sep)[0], html: fs.readFileSync(f, "utf8") })).filter(p => foot[p.l] && !/noindex/.test(p.html));
check("other spellings: one visible line at the foot of every page, and in its data", latin.length > 1400 && latin.every(p => p.html.split("<footer>")[1].split(foot[p.l]).length === 2 && p.html.split(foot[p.l]).length === 2 && /"alternateName":\["P/.test(p.html)));
check("nothing on a page is hidden from readers", latin.every(p => !/<[^>]+(\shidden[\s>]|style="[^"]*(display:\s*none|font-size:\s*0|opacity:\s*0))/.test(p.html)));

// 5b. the page for people who search for a Peninei Halakha app, one per language (tools/app_page_words.mjs)
for (const l of ["en", "es", "pt", "fr", "he"]) {
  const u = `${SITE}/read/${l}/peninei-halakha-app/`, f = path.join(WWW, "read", l, "peninei-halakha-app/index.html"), h = fs.existsSync(f) ? fs.readFileSync(f, "utf8") : "";
  const title = (h.match(/<title>([^<]*)/) || [])[1] || "", d = (h.match(/<meta name="description" content="([^"]*)"/) || [])[1] || "";
  check(`${l}: app page has its address, title and description, and is in the sitemap`, h.includes(`<link rel="canonical" href="${u}">`) && / \| Pearls$/.test(title) && title.length <= 70 && d.length >= 60 && d.length <= 160 && locs.includes(u));
  check(`${l}: app page says it is not the official app, and links it`, /not their official app|No es su app oficial|Não é o app oficial|pas leur app officielle|אינה האפליקציה הרשמית/.test(h) && h.includes("apps.apple.com/app/id6761426723") && h.includes("id=com.maataim.pniney"));
  check(`${l}: app page credits and links Har Bracha`, /<footer><p class="credit">/.test(h) && /href="https:\/\/ph\.yhb\.org\.il\//.test(h) && !/undefined|NaN/.test(h));
  check(`${l}: app page's own links all lead somewhere`, [...h.matchAll(/href="(\/read\/[^"]+)"/g)].length > 20 && [...h.matchAll(/href="(\/read\/[^"]+)"/g)].every(m => fs.existsSync(path.join(WWW, m[1], "index.html"))));
  check(`${l}: every chapter page links the app page`, byLang(l).every(c => c.html.includes(`href="/read/${l}/peninei-halakha-app/"`)));
}

// 5c. what Google reads on Home (Curió, 23 Dec 2026): the site's name, its icon, and the page for each language
const home = fs.readFileSync(path.join(WWW, "index.html"), "utf8"), linksOf = h => [...h.matchAll(/<link rel="alternate" hreflang="([a-z-]+)" href="([^"]+)">/g)].map(m => m[1] + " " + m[2]).join("\n");
const site = [...home.matchAll(/<script type="application\/ld\+json">([^]*?)<\/script>/g)].map(m => JSON.parse(m[1])).find(x => x["@type"] === "WebSite");
check("Home tells Google the site's name is Pearls", site && site.name === "Pearls" && site.url === SITE + "/");
check("Home names a page for each language, and each names the same list", /^en https:\/\/pearlsph\.com\/$/m.test(linksOf(home)) && ["es", "pt", "fr", "he"].every(l =>
  linksOf(home).includes(`${l} ${SITE}/read/${l}/peninei-halakha-app/`) && linksOf(fs.readFileSync(path.join(WWW, "read", l, "peninei-halakha-app/index.html"), "utf8")) === linksOf(home)));
const png = fs.readFileSync(path.join(WWW, "icon-192.png")), ico = fs.readFileSync(path.join(WWW, "favicon.ico"));
check("the icon is a square PNG of 48 px or more, and /favicon.ico is a real icon", home.includes('href="icon-192.png"') && png.readUInt32BE(16) === png.readUInt32BE(20) && png.readUInt32BE(16) >= 48 && ico.readUInt32LE(0) === 0x00010000);

// 6. the page's button opens the app in the page's language (lazy.js reads ?read= before anything else)
function run(search, stored) {
  const store = new Map(stored ? [["pearls:prefs", JSON.stringify(stored)]] : []);
  let url = "/" + search + "#ch-01-02";
  const w = { PEARLS_EDITION: "main", location: { search, pathname: "/", get hash() { return "#ch-01-02"; } },
    history: { replaceState(_a, _b, u) { url = u; } }, localStorage: { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, v) },
    navigator: { language: "en" }, URLSearchParams, document: { querySelectorAll: () => [], head: { appendChild() {} }, createElement: () => ({}), currentScript: null }, console };
  w.window = w;
  try { vm.runInNewContext(fs.readFileSync("www/lazy.js", "utf8"), w); } catch {}
  return { prefs: store.has("pearls:prefs") ? JSON.parse(store.get("pearls:prefs")) : null, url };
}
let r = run("?read=es", null);
check("?read=es sets the language and keeps a new reader's own defaults", r.prefs && r.prefs.read === "es" && r.prefs.readSet === true && r.prefs.mode === "auto");
check("the address goes back to its plain form", r.url === "/#ch-01-02");
r = run("?read=he&x=1", { skin: "calm", read: "en" });
check("an existing reader's other settings stay", r.prefs.skin === "calm" && r.prefs.read === "he" && r.url === "/?x=1#ch-01-02");
r = run("?read=zz", { read: "fr" });
check("an unknown language changes nothing", r.prefs.read === "fr" && r.url === "/#ch-01-02");

// 7. a section in a page's list opens the app at that section (lazy.js keeps it for app.js, and cleans the address)
{ const store = new Map(); let u = ""; const w = { PEARLS_EDITION: "main", location: { search: "?read=es&sec=3", pathname: "/", hash: "#ch-01-02" },
    history: { replaceState(_a, _b, x) { u = x; } }, localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) },
    navigator: { language: "en" }, URLSearchParams, document: { querySelectorAll: () => [], head: { appendChild() {} }, createElement: () => ({}), currentScript: null }, console };
  w.window = w; try { vm.runInNewContext(fs.readFileSync("www/lazy.js", "utf8"), w); } catch {}
  const pg = chap.find(c => c.lang === "es");
  check("section links open the app at their section", w.PEARLS_GO_SEC === 3 && u === "/#ch-01-02" && /href="\/\?read=es&amp;sec=1#ch-\d\d-\d\d"/.test(pg.html) && /PEARLS_GO_SEC\) goSection\(/.test(fs.readFileSync("www/app.js", "utf8"))); }

console.log(`chapter pages: ${ok}/${n}`);
process.exit(ok === n ? 0 : 1);
