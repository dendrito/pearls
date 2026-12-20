// node tools/make_cite_commentary.mjs — asks Sefaria which verses of the Torah each commentator in COMMS
// (www/pearls-cite-links.js) comments on, and writes the table between the CITE-COMMENTARY markers
// (COMMENTED, used by commentOn() so that a verse the commentator skips opens his whole chapter instead of a
// "no text" error). Run with NODE_USE_ENV_PROXY=1 in the cloud sandbox.
import fs from 'fs';
const F = new URL('../www/pearls-cite-links.js', import.meta.url);
let src = fs.readFileSync(F, 'utf8');
const BOOKS = ['Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy'];
const NAMES = ['Rashi', 'Ramban', 'Ibn Ezra', 'Sforno', 'Or HaChaim', 'Rashbam', 'Kli Yakar', 'Baal HaTurim'];
async function shape(t) {
  await new Promise(s => setTimeout(s, 1200));
  for (let i = 0; i < 6; i++) {
    try {
      const r = await fetch('https://www.sefaria.org/api/shape/' + encodeURIComponent(t.replace(/ /g, '_')), {headers: {'User-Agent': 'PearlsCiteBounds/1.0 (which verses a commentator comments on)'}});
      if (r.ok) { const j = await r.json(); const s = Array.isArray(j) ? j[0] : j; return s && !s.error ? s : null; }
      if (r.status === 404) return null;
    } catch (e) {}
    await new Promise(s => setTimeout(s, 5000 * (i + 1)));
  }
  throw new Error('no shape for ' + t);
}
const ranges = a => { const out = []; let i = 0; while (i < a.length) { let j = i; while (j + 1 < a.length && a[j + 1] === a[j] + 1) j++; out.push(j > i ? a[i] + '-' + a[j] : '' + a[i]); i = j + 1; } return out.join(','); };
const out = {};
for (const n of NAMES) for (const b of BOOKS) {
  const t = n + ' on ' + b, s = await shape(t);
  if (!s || !Array.isArray(s.chapters) || s.title !== t) { console.error('skipped:', t); continue; }
  // per chapter: the verses that carry at least one comment ("1-3,5"); chapters are separated by "."
  (out[n] = out[n] || {})[b] = s.chapters.map(c => ranges((Array.isArray(c) ? c : []).map((x, i) => (Array.isArray(x) ? x.length : x) ? i + 1 : 0).filter(Boolean))).join('.');
}
const block = '  // CITE-COMMENTARY (made by tools/make_cite_commentary.mjs from Sefaria\'s /api/shape, ' + new Date().toISOString().slice(0, 10) + ')\n'
  + '  var COMMENTED = ' + JSON.stringify(out) + ';\n  // /CITE-COMMENTARY\n';
if (/\/\/ CITE-COMMENTARY[\s\S]*?\/\/ \/CITE-COMMENTARY\n/.test(src)) src = src.replace(/  \/\/ CITE-COMMENTARY[\s\S]*?\/\/ \/CITE-COMMENTARY\n/, block);
else { const k = src.indexOf('  function commentOn('); if (k < 0) throw new Error('commentOn missing'); src = src.slice(0, k) + block + src.slice(k); }
fs.writeFileSync(F, src);
console.log('commentators', Object.keys(out).length, 'books', Object.values(out).reduce((a, o) => a + Object.keys(o).length, 0));
