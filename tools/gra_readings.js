// node tools/gra_readings.js [--xl www/xl] [--fr work/fr] [--only BB-CC] [--cache DIR] > gra.txt
// The Gra's numbers in Peninei Halakha ("Bi’ur Ha-Gra, YD 331:52", "Gra 649:5", "גר"א רכה, ג") are read two ways:
//  - as his se'if katan, his own running comment number on the siman (how Sefaria numbers him on YD, EH and CM);
//  - as the se'if of the Shulchan Arukh he comments on (on OC Sefaria numbers him Siman:Se'if:Comment).
// For every Gra place the citation layer finds (PEARLS_CITE.graPlaces), this fetches both readings from Sefaria and prints
// them beside the sentence that cites him, so a person can read which one fits. The choice goes into RISHON_MAP in
// www/pearls-cite-links.js as 'gra S:N', and only where one reading clearly wins (docs/citation-audit-rishonim.md).
'use strict';
const fs = require('fs'), path = require('path');
global.window = global;
global.document = {documentElement: {classList: {toggle() {}}}, body: null};
global.localStorage = {getItem: () => null, setItem() {}, removeItem() {}, key: () => null, length: 0};
const ROOT = path.join(__dirname, '..');
require(path.join(ROOT, 'www/meldar-cite.js'));
require(path.join(ROOT, 'www/zohar-daf.js'));
require(path.join(ROOT, 'www/pearls-cite-links.js'));
const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const CACHE = opt('--cache') || '/tmp/gra-readings-cache';
fs.mkdirSync(CACHE, {recursive: true});

function load(file) {
  let got; const f = new Function('window', 'PH_BOOK_LOAD', fs.readFileSync(file, 'utf8'));
  const cb = x => { got = x; }; f({PH_BOOK_LOAD: cb}, cb); return got;
}
const ENT = {amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…'};
function runs(html) {
  return String(html || '').replace(/<sup[^>]*>[\s\S]*?<\/sup>/gi, '\n')
    .replace(/<\/?(p|div|li|ul|ol|blockquote|h\d|br|tr|td|table|section)[^>]*>/gi, '\n').replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (m, n) => String.fromCharCode(+n)).replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENT[n] != null ? ENT[n] : m)
    .split(/\n+/).map(s => s.trim()).filter(s => s.length > 2);
}
const SEF = (() => { const w = {}; new Function('window', fs.readFileSync(path.join(ROOT, 'www/sefaria.js'), 'utf8'))(w); return w.PH_SEFARIA; })();
const pageRef = id => { const [b, n] = id.split('-'); const m = SEF[b]; return m && +n ? `Peninei Halakhah, ${m.t} ${+n}` : ''; };
const docs = [];
const add = (lang, id, htmls) => docs.push({lang, id, runs: htmls.flatMap(runs)});
for (const f of fs.readdirSync(path.join(ROOT, 'www/en')).sort()) {
  const d = load(path.join(ROOT, 'www/en', f)); add('en', f.slice(0, 5), (Array.isArray(d) ? d : d.sections || []).map(s => s.content ? s.content.rendered : ''));
}
for (const f of fs.readdirSync(path.join(ROOT, 'www/books')).sort()) {
  const d = load(path.join(ROOT, 'www/books', f)); add('ai-en', d.id, d.sections.flatMap(s => [s.body_en].concat((s.notes_en || []).map(n => n.en))));
}
for (const f of fs.readdirSync(path.join(ROOT, 'work/he')).sort()) {
  const d = JSON.parse(fs.readFileSync(path.join(ROOT, 'work/he', f), 'utf8'));
  add('he', f.slice(0, 5), d.sections.flatMap(s => [s.body_he].concat((s.notes_he || s.notes || []).map(n => n.he || n.text || ''))));
}
const xl = opt('--xl');
if (xl) for (const lang of ['es', 'pt']) {
  const dir = path.join(xl, lang); if (!fs.existsSync(dir)) continue;
  for (const f of fs.readdirSync(dir).sort()) { const d = load(path.join(dir, f)); add(lang, d.id, d.sections.flatMap(s => [s.body].concat((s.notes || []).map(n => n.t || n.text || '')))); }
}
const fr = opt('--fr');
if (fr) for (const f of fs.readdirSync(fr).sort()) {
  const d = JSON.parse(fs.readFileSync(path.join(fr, f), 'utf8'));
  add('fr', f.slice(0, 5), d.sections.flatMap(s => [s.body_fr].concat((s.notes_fr || []).map(n => n.fr || n.t || n.text || ''))));
}

const SEC = {OC: 'Orach Chayim', YD: "Yoreh De'ah", EH: 'Even HaEzer', CM: 'Choshen Mishpat'};
async function get(url) {
  const p = path.join(CACHE, url.replace(/[^\w]+/g, '_').slice(-180) + '.json');
  if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, 'utf8'));
  for (let a = 0; ; a++) {
    try {
      const r = await fetch(url, {headers: {'User-Agent': 'PearlsCiteCheck/1.0'}});
      const d = await r.json(); fs.writeFileSync(p, JSON.stringify(d)); await new Promise(z => setTimeout(z, 600)); return d;
    } catch (e) { if (a >= 2) throw e; await new Promise(z => setTimeout(z, 3000)); }
  }
}
const strip = s => String(s || '').replace(/<[^>]+>/g, '');
async function text(ref) { const d = await get('https://www.sefaria.org/api/v3/texts/' + encodeURIComponent(ref) + '?version=hebrew'); return (d.versions || [])[0] ? d.versions[0].text : []; }

(async () => {
  const only = opt('--only'), places = new Map();
  for (const d of docs) {
    if (only && d.id !== only) continue;
    for (const t of d.runs) for (const g of window.PEARLS_CITE.graPlaces(t, {ref: pageRef(d.id), id: d.id})) {
      if (!g.place) continue;
      const k = d.id + ' ' + g.place.sec + ' ' + g.place.key, e = places.get(k) || {id: d.id, place: g.place, ctx: {}};
      e.ctx[d.lang] = e.ctx[d.lang] || t.slice(Math.max(0, g.start - 220), g.start + 120);
      places.set(k, e);
    }
  }
  for (const e of places.values()) {
    const {s, n} = e.place, out = [];
    for (const sec of e.place.sec ? [e.place.sec] : ['OC', 'YD']) {   // no section given (after the Levush): both
    const base = `Beur HaGra on Shulchan Arukh, ${SEC[sec]} ${s}`, t = await text(base);
    if (Array.isArray(t[0]) || sec === 'OC') {   // Siman:Se'if:Comment
      const flat = []; t.forEach((se, i) => (se || []).forEach((c, j) => flat.push([i + 1, j + 1, c])));
      if (n <= flat.length) { const [i, j, c] = flat[n - 1]; out.push(`  as se'if katan ${n}: ${base}:${i}:${j}\n    ${strip(c)}`); }
      if (t[n - 1] && t[n - 1].length) out.push(`  as se'if ${n}: ${base}:${n}\n    ${t[n - 1].map(strip).join(' || ')}`);
    } else {   // Siman:Se'if katan, each tied to its se'if by Sefaria's links
      const L = await get('https://www.sefaria.org/api/links/' + encodeURIComponent(base) + '?with_text=0'), on = [];
      for (const l of Array.isArray(L) ? L : []) {
        const a = /(\d+):(\d+)$/.exec(l.anchorRef || ''), o = /^Shulchan Arukh, [A-Za-z' ]+ (\d+):(\d+)/.exec(l.ref || '');
        if (a && o && +a[1] === s && +o[1] === s && +o[2] === n && !on.includes(+a[2])) on.push(+a[2]);
      }
      if (t[n - 1]) out.push(`  as se'if katan ${n}: ${base}:${n}\n    ${strip(t[n - 1])}`);
      if (on.length) out.push(`  as se'if ${n}: ${base}:${on.sort((x, y) => x - y).join(',')}\n    ${on.map(k => strip(t[k - 1])).join(' || ')}`);
    }
    }
    const now = window.PEARLS_CITE.rishonMap && window.PEARLS_CITE.rishonMap[e.id];
    console.log(`\n${e.id} ${e.place.sec || '(no section)'} ${s}:${n}` + (now && now[e.place.key] ? `  (linked: ${now[e.place.key]})` : '  (not linked)'));
    for (const [lang, c] of Object.entries(e.ctx)) console.log(`  [${lang}] …${c.replace(/\s+/g, ' ')}…`);
    console.log(out.length ? out.join('\n') : '  neither reading exists on Sefaria');
  }
})();
