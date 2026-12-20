// node tools/make_cite_rishonim.mjs — asks Sefaria which places of the Rosh (on each tractate and his Hilkhot Ketanot), the Rosh's
// responsa, the Rashba's responsa and novellae, and the Bi'ur HaGra on Yoreh De'ah, Even HaEzer and Choshen Mishpat have text, and writes the
// table between the CITE-RISHONIM markers in www/pearls-cite-links.js (used by rishonim()). A "1" or "0" per place: has text or not.
import fs from 'fs';
const F = new URL('../www/pearls-cite-links.js', import.meta.url);
let src = fs.readFileSync(F, 'utf8');
async function get(u) {
  await new Promise(s => setTimeout(s, 1500));   // gently: one request at a time
  for (let i = 0; i < 6; i++) {
    try { const r = await fetch(u, {headers: {'User-Agent': 'PearlsCiteBounds/1.0 (builds a table of book ends)'}});
      if (r.ok) return await r.json(); if (r.status === 404) return null; }
    catch (e) {}
    await new Promise(s => setTimeout(s, 5000 * (i + 1)));
  }
  throw new Error('no answer for ' + u);
}
async function shape(t) { const j = await get('https://www.sefaria.org/api/shape/' + encodeURIComponent(t.replace(/ /g, '_')));
  const s = Array.isArray(j) ? j.find(x => x.title === t) || j[0] : j; return s && !s.error && s.title === t ? s : null; }
const has = x => (Array.isArray(x) ? x.some(has) : x > 0);
const bits = a => a.map(x => has(x) ? '1' : '0').join('');
const out = {rosh: {}, rk: {}, tr: '', rb: {}, rbt: {}, rit: {}, tos: {}, trh: {}, gra: {}};
const titles = (await get('https://www.sefaria.org/api/index/titles')).books;
for (const t of titles.filter(t => /^Rosh on (?!Torah)[^,]+$/.test(t)).sort()) {
  const s = await shape(t); if (s) out.rosh[t.slice(8)] = s.chapters.map(c => Array.isArray(c) ? bits(c) : '').join('.');
}
// the Rashba's novellae, by folio: a "1"/"0" per amud from 1a
for (const t of titles.filter(t => /^Rashba on [^,]+$/.test(t)).sort()) {
  const s = await shape(t); if (s) out.rbt[t.slice(10)] = bits(s.chapters);
}
// the Ritva's novellae, by folio, the same way
for (const t of titles.filter(t => /^Ritva on [^,]+$/.test(t)).sort()) {
  const s = await shape(t); if (s) out.rit[t.slice(9)] = bits(s.chapters);
}
// Tosafot, by folio, for "Tosafot (Yevamot 103a)" where the grammar keeps only the folio
for (const t of titles.filter(t => /^Tosafot on [^,]+$/.test(t)).sort()) {
  const s = await shape(t); if (s) out.tos[t.slice(11)] = bits(s.chapters);
}
// Tosafot HaRosh (four tractates on Sefaria), by folio
for (const t of titles.filter(t => /^Tosafot HaRosh on [^,]+$/.test(t)).sort()) {
  const s = await shape(t); if (s) out.trh[t.slice(18)] = bits(s.chapters);
}
// Hilkhot Ketanot, printed after Menachot and Niddah: "Rosh, Tefillin 18"
for (const [k, t] of [['Tefillin', 'Rosh on Menachot, Hilchot Tefilin'], ['Tzitzit', 'Rosh on Menachot, Hilchot Tzitzit'],
  ['Mezuza', 'Rosh on Menachot, Hilchot Mezuza'], ['Sefer Torah', 'Rosh on Menachot, Hilchot Sefer Torah'],
  ['Mikvaot', 'Rosh on Niddah, Hilchot Mikvaot']]) { const s = await shape(t); if (s) out.rk[k] = [t, bits(s.chapters)]; }
out.tr = (await shape('Teshuvot HaRosh')).chapters.map(c => Array.isArray(c) ? bits(c) : '').join('.');
for (const [n, p] of [[1, 'I'], [2, 'II'], [3, 'III'], [4, 'IV'], [5, 'V'], [6, 'VI'], [7, 'VII']]) {
  const s = await shape('Teshuvot haRashba part ' + p); if (s && has(s.chapters)) out.rb[n] = bits(s.chapters);
}
for (const [k, t] of [['YD', "Beur HaGra on Shulchan Arukh, Yoreh De'ah"], ['EH', 'Beur HaGra on Shulchan Arukh, Even HaEzer'],
  ['CM', 'Beur HaGra on Shulchan Arukh, Choshen Mishpat']]) out.gra[k] = (await shape(t)).chapters.map(c => Array.isArray(c) ? bits(c) : bits(Array(c).fill(1))).join('.');
const block = '  // CITE-RISHONIM (made by tools/make_cite_rishonim.mjs from Sefaria\'s /api/shape, ' + new Date().toISOString().slice(0, 10) + ')\n'
  + '  var RISHONIM = ' + JSON.stringify(out) + ';\n  // /CITE-RISHONIM\n';
if (!/\/\/ CITE-RISHONIM[\s\S]*?\/\/ \/CITE-RISHONIM\n/.test(src)) throw new Error('markers missing');
src = src.replace(/  \/\/ CITE-RISHONIM[\s\S]*?\/\/ \/CITE-RISHONIM\n/, block);
fs.writeFileSync(F, src);
console.log('rosh', Object.keys(out.rosh).length, 'rashba novellae', Object.keys(out.rbt).length, 'ketanot', Object.keys(out.rk).length, 'rashba parts', Object.keys(out.rb).join(','), 'gra', Object.keys(out.gra).join(','));
