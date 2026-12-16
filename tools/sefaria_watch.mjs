// node tools/sefaria_watch.mjs [--snapshot FILE] [--out DIR] [--quick]
// Twice a week (.github/workflows/sefaria-watch.yml): what has Sefaria added, and does any of it let Pearls link a
// citation it could not link before? Three questions, answered from Sefaria's own index, no AI:
//   1. New books: every title in Sefaria's table of contents, compared with the last run's list (--snapshot).
//   2. Missing books now there: every book on Pearls' #missing page (www/cite-missing.js), English and Hebrew names,
//      compared with every title and alternative title Sefaria holds. A match is a candidate, never a link: two books
//      can share a name (Kitzur Shulchan Arukh is not the Shulchan Arukh), so a person checks it before a row is added.
//   3. More text in a book Pearls already links: each book in WORKS_BOUNDS (www/pearls-cite-links.js) asked for its shape
//      again; a chapter that gained text means tools/make_cite_works.mjs should be re-run.
// Writes DIR/sefaria-watch.md (the report) and DIR/sefaria-watch.json, and the new snapshot to --snapshot.
// Exits 0 either way; the report's first line says whether anything needs a person.
import fs from 'fs';
import path from 'path';
import vm from 'vm';

const ROOT = new URL('..', import.meta.url).pathname;
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const SNAP = arg('--snapshot', path.join(ROOT, 'build/sefaria-titles.json'));
const OUT = arg('--out', path.join(ROOT, 'build'));
const UA = {'User-Agent': 'PearlsSefariaWatch/1.0 (checks for new books twice a week)'};

async function get(url) {
  for (let i = 0; i < 6; i++) {
    try { const r = await fetch(url, {headers: UA}); if (r.ok) return await r.json(); if (r.status === 404) return null; } catch (e) {}
    await new Promise(s => setTimeout(s, 5000 * (i + 1)));
  }
  throw new Error('Sefaria did not answer: ' + url);
}

// One key per book across transliterations (Ḥ/Ch/Kh, Ha-/Ha, doubled letters), and one for Hebrew. The vowels stay:
// folding them away (as tools/make_missing_books.js does to group spellings) made Erekh Ha-shulḥan match Arukh HaShulchan.
const fold = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/ch|kh/g, 'h').replace(/[^a-z]/g, '').replace(/y/g, 'i').replace(/([a-z])\1+/g, '$1');
const foldHe = s => String(s).replace(/[֑-ׇ]/g, '').replace(/[^א-ת]/g, '');
const keyOf = s => /[א-ת]/.test(s) ? 'he:' + foldHe(s) : 'en:' + fold(s);

// --- Sefaria's table of contents: primary titles with their Hebrew title and category
const toc = await get('https://www.sefaria.org/api/index');
const works = [];
(function walk(nodes, cat) {
  for (const n of nodes || []) {
    if (n.contents) walk(n.contents, cat.concat(n.category || []));
    else if (n.title) works.push({t: n.title, he: n.heTitle || '', cat: cat.join(' / ')});
  }
})(toc, []);
const alt = ((await get('https://www.sefaria.org/api/index/titles')) || {}).books || [];
if (works.length < 1000) throw new Error('Sefaria returned a short table of contents (' + works.length + ')');

// "Rashi on Genesis", "Kessef Mishneh on Mishneh Torah, Sabbath": one book on many hosts; report the book once.
const base = t => t.replace(/ on .*$/, '');

// --- 1. new books since the last run
let prev = null;
try { prev = new Set(JSON.parse(fs.readFileSync(SNAP, 'utf8')).titles); } catch (e) {}
const newTitles = prev ? works.filter(w => !prev.has(w.t)) : [];
const newBooks = {};
for (const w of newTitles) { const b = base(w.t); (newBooks[b] = newBooks[b] || {book: b, he: w.he, cat: w.cat, titles: []}).titles.push(w.t); }

// --- 2. books on the #missing page that Sefaria now holds
const box = {};
new Function('window', fs.readFileSync(path.join(ROOT, 'www/cite-missing.js'), 'utf8'))(box);
const missing = (box.PEARLS_MISSING || {}).books || [];
const index = new Map();   // key -> titles
const put = (name, t) => { if (!name) return; for (const n of [name, name.split(/, /)[0]]) { const k = keyOf(n); if (k.length < 6) continue; if (!index.has(k)) index.set(k, new Set()); index.get(k).add(t); } };
for (const w of works) { put(w.t, w.t); put(w.he, w.t); put(base(w.t), w.t); }
for (const t of alt) put(t, t);
const found = [];
for (const b of missing) {
  const names = [b.name].concat(b.also || [], b.he ? [b.he] : []);
  const hits = new Set();
  for (const n of names) for (const t of index.get(keyOf(n)) || []) hits.add(t);
  if (hits.size) found.push({name: b.name, he: b.he || '', n: b.n, chapters: b.ch.length, titles: [...hits].slice(0, 8),
    isNew: [...hits].some(t => newTitles.some(w => w.t === t))});
}

// --- 3. books Pearls links whose text grew
const src = fs.readFileSync(path.join(ROOT, 'www/pearls-cite-links.js'), 'utf8');
const wb = JSON.parse((src.match(/var WORKS_BOUNDS = (\{.*?\});/) || [, '{}'])[1]);
const grew = [];
for (const [t, was] of process.argv.includes('--quick') ? [] : Object.entries(wb)) {   // --quick: skip this part
  await new Promise(s => setTimeout(s, 1500));   // gently: one request at a time
  const j = await get('https://www.sefaria.org/api/shape/' + encodeURIComponent(t.replace(/ /g, '_')));
  const s = Array.isArray(j) ? j[0] : j;
  if (!s || s.isComplex || !Array.isArray(s.chapters)) continue;
  const now = s.chapters.map(c => Array.isArray(c) ? c.length : c).join('.');
  if (now !== was) {
    const a = was.split('.').map(Number), b = now.split('.').map(Number);
    const more = b.reduce((n, x, i) => n + (x > (a[i] || 0) ? 1 : 0), 0);
    if (more) grew.push({title: t, chapters: more});
  }
}

// --- report
fs.mkdirSync(OUT, {recursive: true});
fs.mkdirSync(path.dirname(SNAP), {recursive: true});
fs.writeFileSync(SNAP, JSON.stringify({made: new Date().toISOString().slice(0, 10), titles: works.map(w => w.t).sort()}));
const nb = Object.values(newBooks).sort((a, b) => a.book.localeCompare(b.book));
const act = found.length || grew.length;
const L = [];
L.push(act ? `Something to look at: ${found.length} book(s) Pearls lists as missing match a Sefaria title, ${grew.length} linked book(s) gained text.`
  : 'Nothing for Pearls this time.');
L.push('', `Checked ${new Date().toISOString().slice(0, 10)}: ${works.length} titles in Sefaria's table of contents, ${missing.length} books on Pearls' missing list.`);
L.push('', '## Books Pearls could not link that Sefaria now has');
if (!found.length) L.push('', 'None of the missing books matches a Sefaria title.');
else {
  L.push('', 'A match by name only. Open each on Sefaria and check it is the same book (same author, same numbering) before adding a GEN_WORKS row.', '');
  for (const f of found) L.push(`- **${f.name}** ${f.he} (cited ${f.n} times in ${f.chapters} chapters)${f.isNew ? ' · new this time' : ''}: ${f.titles.map(t => `[${t}](https://www.sefaria.org/${encodeURIComponent(t.replace(/ /g, '_'))})`).join(', ')}`);
}
L.push('', '## Books Pearls links that gained text');
if (!grew.length) L.push('', 'No change.');
else { L.push('', 'Run `node tools/make_cite_works.mjs` and `node tools/make_missing_books.js`, then `node test_cite_links.js`.', ''); for (const g of grew) L.push(`- ${g.title}: ${g.chapters} chapter(s) now longer`); }
L.push('', '## New books on Sefaria since the last check');
if (!prev) L.push('', 'First run: this list starts next time.');
else if (!nb.length) L.push('', 'None.');
else { L.push(''); for (const b of nb) L.push(`- ${b.book}${b.he ? ' ' + b.he : ''} (${b.cat || 'no category'})${b.titles.length > 1 ? `, ${b.titles.length} titles` : ''}`); }
fs.writeFileSync(path.join(OUT, 'sefaria-watch.md'), L.join('\n') + '\n');
fs.writeFileSync(path.join(OUT, 'sefaria-watch.json'), JSON.stringify({act: !!act, found, grew, newBooks: nb}, null, 1));
console.log(L.join('\n'));
