// node tools/make_cite_works.mjs — asks Sefaria for the shape of every work in GEN_WORKS (www/pearls-cite-links.js):
// how many chapters (or simanim) each has and how many sections each chapter holds, and writes the table between
// the CITE-WORKS markers (WORKS_BOUNDS, used by genRef() so that only a place Sefaria has is linked).
import fs from 'fs';
import vm from 'vm';
const F = new URL('../www/pearls-cite-links.js', import.meta.url);
let src = fs.readFileSync(F, 'utf8');
const box = {localStorage: {getItem: () => null, setItem() {}, removeItem() {}, key: () => null, length: 0}};
box.window = box;
vm.createContext(box);
vm.runInContext(fs.readFileSync(new URL('../www/meldar-cite.js', import.meta.url), 'utf8'), box);
vm.runInContext(src, box);
const titles = [...new Set(box.PEARLS_CITE.workTitles())];
async function shape(t) {
  await new Promise(s => setTimeout(s, 1500));   // gently: one request at a time
  for (let i = 0; i < 6; i++) {
    try {
      const r = await fetch('https://www.sefaria.org/api/shape/' + encodeURIComponent(t.replace(/ /g, '_')), {headers: {'User-Agent': 'PearlsCiteBounds/1.0 (builds a table of book ends)'}});
      if (r.ok) { const j = await r.json(); const s = Array.isArray(j) ? j[0] : j; return s && !s.error ? s : null; }
      if (r.status === 404) return null;
    } catch (e) {}
    await new Promise(s => setTimeout(s, 5000 * (i + 1)));
  }
  throw new Error('no shape for ' + t);
}
const out = {};
for (const t of titles) {
  const s = await shape(t);
  if (!s || s.isComplex || !Array.isArray(s.chapters) || s.title !== t) { console.error('skipped (no simple shape):', t); continue; }
  // per chapter: its number of sections (a depth-3 work counts the second level)
  out[t] = s.chapters.map(c => Array.isArray(c) ? c.length : c).join('.');
}
const block = '  // CITE-WORKS (made by tools/make_cite_works.mjs from Sefaria\'s /api/shape, ' + new Date().toISOString().slice(0, 10) + ')\n'
  + '  var WORKS_BOUNDS = ' + JSON.stringify(out) + ';\n  // /CITE-WORKS\n';
if (!/\/\/ CITE-WORKS[\s\S]*?\/\/ \/CITE-WORKS\n/.test(src)) throw new Error('markers missing');
src = src.replace(/  \/\/ CITE-WORKS[\s\S]*?\/\/ \/CITE-WORKS\n/, block);
fs.writeFileSync(F, src);
console.log('works', Object.keys(out).length, 'of', titles.length);
