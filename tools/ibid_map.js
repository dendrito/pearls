// Writes www/ibid-map.js and docs/ibid-review.md from the results of tools/ibid_resolve.js (English).
// Only the high-confidence links go into the map; the rest are listed for a person to read.
const fs = require('fs');
const { results, review, stats } = JSON.parse(fs.readFileSync('/tmp/ibid-results-en.json', 'utf8'));
const map = {}, clash = new Set();
results.filter(r => !r.weak).forEach(r => {
  const m = map[r.chapRef] = map[r.chapRef] || {};
  const v = r.internal ? [r.ref, 1] : [r.ref];
  if (m[r.key] && m[r.key][0] !== v[0]) clash.add(r.chapRef + '|' + r.key); else m[r.key] = v;
});
// the other languages: the same chapter and section, the same ibid. in the same order with the same number, so the same ref.
// (Sefaria's text is English and Hebrew, so a Spanish, Portuguese or French quotation cannot be searched; this carries the English decision over)
const ords = l => { try { return JSON.parse(fs.readFileSync('/tmp/ibid-ords-' + l + '.json', 'utf8')); } catch (e) { return {}; } };
// Align a section's ibid. tokens in two languages (the same section says the same things in the same order, but one language may
// write a few more or fewer ibid.s, or place a citation in a note where another keeps it in the text). Longest common subsequence
// on the number. A pair is kept when its number is explicit (the same number in the same order), or, for a bare "ibid.", only
// when the pair sits in a run of agreeing neighbours (the previous and next tokens pair up too), so a bare one is never guessed.
const norm2 = x => x.loc.replace(/[–-]/g, '-');
function align(a, b) {
  const n = a.length, m = b.length, L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = norm2(a[i]) === norm2(b[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = {}; let i = 0, j = 0; const pr = [];
  while (i < n && j < m) { if (norm2(a[i]) === norm2(b[j])) { pr.push([i, j]); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++; }
  pr.forEach(([i, j], k) => {
    if (norm2(a[i])) { out[i] = j; return; }
    const pv = pr[k - 1], nx = pr[k + 1];
    const okp = !pv ? (i === 0 && j === 0) : (pv[0] === i - 1 && pv[1] === j - 1), okn = !nx ? (i === n - 1 && j === m - 1) : (nx[0] === i + 1 && nx[1] === j + 1);
    if (okp && okn) out[i] = j;
  });
  return out;
}
const en = ords('en'), carried = {};
['es', 'pt', 'fr'].forEach(l => {
  const t = ords(l); carried[l] = 0;
  results.filter(r => !r.weak && r.ord != null).forEach(r => {
    const a = (en[r.chapRef] || {})[r.sec] || [], b = (t[r.chapRef] || {})[r.sec] || [];
    if (!a.length || !b.length) return;
    const pair = align(a, b)[r.ord];
    if (pair == null) return;
    const m = map[r.chapRef] = map[r.chapRef] || {};
    const v = r.internal ? [r.ref, 1] : [r.ref], k = b[pair].key;
    if (m[k] && m[k][0] !== v[0]) { clash.add(r.chapRef + '|' + k); return; }
    if (!m[k]) { m[k] = v; carried[l]++; }
  });
});
console.log('carried to other languages', JSON.stringify(carried));
clash.forEach(k => { const [c, key] = k.split('|'); delete map[c][key + (k.split('|')[2] ? '' : '')]; });
clash.forEach(k => { const i = k.indexOf('|'); delete (map[k.slice(0, i)] || {})[k.slice(i + 1)]; });
// entries a person read (tools/ibid-hand.json): they win over the search's own
const hand = JSON.parse(fs.readFileSync(__dirname + '/ibid-hand.json', 'utf8'));
Object.keys(hand).filter(c => c[0] !== '_').forEach(c => { map[c] = Object.assign(map[c] || {}, hand[c]); });
let n = 0; Object.values(map).forEach(m => n += Object.keys(m).length);
fs.writeFileSync('www/ibid-map.js', '// "ibid." links read by context and search (tools/ibid_resolve.js, tools/ibid_map.js). Display only: the text is never changed.\n// chapter ref -> { words before + "|" + ibid and number -> [ref, 1 if a Peninei Halakha page] }. Only high-confidence entries.\nwindow.PEARLS_IBID_MAP = ' + JSON.stringify(map) + ';\n');
const by = {}; results.forEach(r => { const k = (r.weak ? 'review (weak): ' : 'linked: ') + r.cat; by[k] = (by[k] || 0) + 1; });
const carriedNote = JSON.stringify(carried);
let md = '# “ibid.” citations read by context\n\nEnglish chapters, official and AI. `node tools/ibid_resolve.js --fetch` then `node tools/ibid_map.js`.\n\n';
md += '- Linked by the plain rule (`ibids()` in `www/pearls-cite-links.js`): ' + (stats['linked by rule'] || 0) + '\n- Linked by context and search (`www/ibid-map.js`): ' + n + '\n- Listed below, not linked: ' + (review.length + results.filter(r => r.weak).length) + '\n- Of those, carried to es / pt / fr by position: ' + carriedNote + '\n\n## Counts by reason\n\n';
Object.entries(Object.assign({}, stats, by)).sort().forEach(([k, v]) => md += '- ' + k + ': ' + v + '\n');
md += '\n## Readings that were found but are not linked (weak)\n\nA bare number after a Shulḥan Arukh siman is, wherever the text decides, the se’if of that siman, but where it does not decide the link is left out.\n\n';
results.filter(r => r.weak).forEach(r => md += '- **' + r.id + '** ' + r.chapRef + ' — …' + r.ctx.slice(60, 150) + '… → ' + r.ref + ' (' + r.cat + ')\n');
md += '\n## Not resolved\n\n';
review.forEach(r => md += '- **' + r.id + '** …' + r.ctx.slice(60, 150) + '… — ' + r.cat + '\n');
fs.writeFileSync('docs/ibid-review.md', md);
console.log('map entries', n, 'clashes', clash.size);
