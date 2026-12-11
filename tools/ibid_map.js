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
clash.forEach(k => { const [c, key] = k.split('|'); delete map[c][key + (k.split('|')[2] ? '' : '')]; });
clash.forEach(k => { const i = k.indexOf('|'); delete (map[k.slice(0, i)] || {})[k.slice(i + 1)]; });
let n = 0; Object.values(map).forEach(m => n += Object.keys(m).length);
fs.writeFileSync('www/ibid-map.js', '// "ibid." links read by context and search (tools/ibid_resolve.js, tools/ibid_map.js). Display only: the text is never changed.\n// chapter ref -> { words before + "|" + ibid and number -> [ref, 1 if a Peninei Halakha page] }. Only high-confidence entries.\nwindow.PEARLS_IBID_MAP = ' + JSON.stringify(map) + ';\n');
const by = {}; results.forEach(r => { const k = (r.weak ? 'review (weak): ' : 'linked: ') + r.cat; by[k] = (by[k] || 0) + 1; });
let md = '# “ibid.” citations read by context\n\nEnglish chapters, official and AI. `node tools/ibid_resolve.js --fetch` then `node tools/ibid_map.js`.\n\n';
md += '- Linked by the plain rule (`ibids()` in `www/pearls-cite-links.js`): ' + (stats['linked by rule'] || 0) + '\n- Linked by context and search (`www/ibid-map.js`): ' + n + '\n- Listed below, not linked: ' + (review.length + results.filter(r => r.weak).length) + '\n\n## Counts by reason\n\n';
Object.entries(Object.assign({}, stats, by)).sort().forEach(([k, v]) => md += '- ' + k + ': ' + v + '\n');
md += '\n## Readings that were found but are not linked (weak)\n\nA bare number after a Shulḥan Arukh siman is, wherever the text decides, the se’if of that siman, but where it does not decide the link is left out.\n\n';
results.filter(r => r.weak).forEach(r => md += '- **' + r.id + '** ' + r.chapRef + ' — …' + r.ctx.slice(60, 150) + '… → ' + r.ref + ' (' + r.cat + ')\n');
md += '\n## Not resolved\n\n';
review.forEach(r => md += '- **' + r.id + '** …' + r.ctx.slice(60, 150) + '… — ' + r.cat + '\n');
fs.writeFileSync('docs/ibid-review.md', md);
console.log('map entries', n, 'clashes', clash.size);
