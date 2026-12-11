// node test_cite_links.js  -> must end "cite links: 104/104"
global.window = global;
global.localStorage = {getItem: () => null, setItem() {}, removeItem() {}, key: () => null, length: 0};
require('./www/meldar-cite.js');
require('./www/pearls-cite-links.js');
const r = PEARLS_CITE.selftest();
// Hebrew footnote must use the Hebrew scanner even though it starts with a digit and Latin punctuation
const he = PEARLS_CITE.find('2. שו"ע או"ח שלא, ט', {}).map(h => h.ref);
const okHe = he.length === 1 && he[0] === 'Shulchan Arukh, Orach Chayim 331:9';
if (!okHe) r.failures.push({hebrew: he});
// ibid-map.js: an entry read ahead of time by context and search is linked; the same words in another chapter are not
global.window.PEARLS_IBID_MAP = {'Peninei Halakhah, Shabbat 5': {'hemustrepeattheamidafromthebeginning|ibid5': ['Shulchan Arukh, Orach Chayim 268:5']}};
const mt = 'he must repeat the Amida from the beginning (ibid. 5).';
const m1 = PEARLS_CITE.find(mt, {ref: 'Peninei Halakhah, Shabbat 5'}).map(h => h.ref), m2 = PEARLS_CITE.find(mt, {ref: 'Peninei Halakhah, Shabbat 6'}).map(h => h.ref);
const okMap = m1.length === 1 && m1[0] === 'Shulchan Arukh, Orach Chayim 268:5' && m2.length === 0;
if (!okMap) r.failures.push({map: [m1, m2]});
global.window.PEARLS_IBID_MAP = undefined;
const pass = r.pass + (okHe ? 1 : 0) + (okMap ? 1 : 0), total = r.pass + r.fail + 2;
if (r.failures.length) console.log(JSON.stringify(r.failures, null, 1));
console.log('cite links: ' + pass + '/' + total);
process.exit(pass === total ? 0 : 1);
