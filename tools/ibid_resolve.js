// node tools/ibid_resolve.js [--fetch] [--lang en|es|pt|fr] [--only 01-05]
//
// Contextual citation search for "ibid." (ibíd.). The in-app rule (`ibids()` in www/pearls-cite-links.js) links an
// ibid. only when the antecedent is plain. This tool takes the ones it leaves, and for each one:
//   1. collects the candidate places the author could mean: the citations before it in the same section (across
//      paragraphs), read in each way a bare number can be read (siman or se'if, folio or verse, a commentator's own
//      comment on the place);
//   2. looks each candidate up on Sefaria and scores its text against the words the author quotes or discusses
//      just before the ibid.;
//   3. keeps it only when one candidate clearly wins ("high": the quoted words are in that text and in no rival's).
//      Everything else goes to docs/ibid-review.md for a person to look at. Nothing is guessed.
// The result is www/ibid-map.js: chapter -> [context, ref, how, score]. The page's text is never touched; the map
// only says where a link goes. A line whose context no longer matches (text updated) simply stays unlinked.
'use strict';
global.window = global;
global.localStorage = { getItem: () => null, setItem() {}, removeItem() {}, key: () => null, length: 0 };
const fs = require('fs'), path = require('path'), cp = require('child_process');
const R = path.join(__dirname, '..', 'www') + '/';
const args = process.argv.slice(2);
const FETCH = args.includes('--fetch');
const LANG = args.includes('--lang') ? args[args.indexOf('--lang') + 1] : 'en';
const ONLY = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
require(R + 'meldar-cite.js'); if (!process.env.NOMAP) require(R + 'ibid-map.js'); require(R + 'zohar-daf.js'); require(R + 'pearls-cite-links.js'); require(R + 'sefaria.js');
const CACHE_FILE = process.env.IBID_CACHE || '/tmp/ibid-sefaria-cache.json';
let cache = {}; try { cache = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')); } catch (e) {}

const plain = h => h.replace(/<\/(p|li|div|blockquote|h\d)>/g, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#8217;/g, '’');
const norm = s => String(s).toLowerCase().replace(/[^a-z0-9à-ɏЀ-ӿ]/g, '');
const IBID = /(^|[^A-Za-zÀ-ɏЀ-ӿ])(ibid|ibíd|ibidem|ídem|там же)\.?(?:,?\s*(?:vv?\.\s*)?(\d+[ab]?(?::\d+)?(?:\s*[-–]\s*\d+[ab]?(?::\d+)?)?))?/gi;
const OK_BEFORE = /(?:^|[(;\[“‘"'—–]|\b(?:see|See|cf|Cf|and|And|also|Also|voir|Voir|véase|Véase|vea|ver|veja|y|e|et|también|também|aussi|likewise|similarly|igualmente|asimismo|análogamente|de même|ainsi|\d+\))\.?)\s*$/;

// ── Sefaria ─────────────────────────────────────────────────────────────────────────────────────────
function sefGet(ref) {
  if (ref in cache) return cache[ref];
  if (!FETCH) return undefined;
  let out;
  try {
    const u = 'https://www.sefaria.org/api/texts/' + encodeURIComponent(ref).replace(/%20/g, '_') + '?context=0&commentary=0&pad=0';
    const j = JSON.parse(cp.execFileSync('curl', ['-s', '-m', '25', u], { maxBuffer: 1 << 24 }).toString());
    const flat = x => Array.isArray(x) ? x.map(flat).join(' ') : String(x || '');
    out = j.error ? { err: j.error } : { en: flat(j.text).replace(/<[^>]+>/g, ' '), he: flat(j.he).replace(/<[^>]+>/g, ' '), ref: j.ref };
  } catch (e) { out = { err: String(e.message).slice(0, 80) }; }
  cache[ref] = out;
  return out;
}
const STOP = new Set('that this with from they them their there which would should shall have were been when than then also into only even such what will must does said says each other these those about because however while both whether where upon over under after before'.split(' '));
const words = s => (String(s).toLowerCase().match(/[a-z]{4,}/g) || []).filter(w => !STOP.has(w));
const stem = w => w.replace(/(ing|ed|es|s)$/, '');
function score(quote, target) {
  const q = Array.from(new Set(words(quote).map(stem)));
  if (q.length < 4) return null;
  const t = new Set(words(target).map(stem));
  let n = 0; q.forEach(w => { if (t.has(w)) n++; });
  return n / q.length;
}

// ── sources: one list of sections per chapter, each section a list of blocks ───────────────────
function loadChapters() {
  const dirs = LANG === 'en' ? ['en', 'books'] : ['xl/' + LANG];
  const out = [];
  let cur; global.PH_BOOK_LOAD = d => { cur = d; };
  dirs.forEach(dir => fs.readdirSync(R + dir).filter(f => /^\d\d-\d\d\.js$/.test(f)).forEach(f => {
    const id = f.slice(0, -3);
    if (ONLY && id !== ONLY) return;
    cur = null; (0, eval)(fs.readFileSync(R + dir + '/' + f, 'utf8'));
    const d = cur; if (!d) return;
    const sec = window.PH_SEFARIA[id.slice(0, 2)]; if (!sec) return;
    const chapRef = 'Peninei Halakhah, ' + sec.t + ' ' + (+id.slice(3));
    let sections;
    if (Array.isArray(d)) sections = d.map(x => plain(x.content.rendered).split('\n'));
    else sections = (d.sections || []).map(s => (plain(s.body_en || s.body || '') + '\n' + (s.notes_en || s.notes || []).map(n => plain(n.t || n.en || '')).join('\n')).split('\n'));
    out.push({ id, chapRef, sections });
  }));
  return out;
}

// ── helpers on refs ─────────────────────────────────────────────────────────────────────────────────
const TNKRE = /^(Genesis|Exodus|Leviticus|Numbers|Deuteronomy|Joshua|Judges|I Samuel|II Samuel|I Kings|II Kings|Isaiah|Jeremiah|Ezekiel|Hosea|Joel|Amos|Obadiah|Jonah|Micah|Nahum|Habakkuk|Zephaniah|Haggai|Zechariah|Malachi|Psalms|Proverbs|Job|Song of Songs|Ruth|Lamentations|Ecclesiastes|Esther|Daniel|Ezra|Nehemiah|I Chronicles|II Chronicles) (\d+):(\d+)(?:-\d+)?$/;
const FOLIO = /^([A-Z][A-Za-z' ]+?) (\d+)[ab]$/;
const SIMANWORK = /^(.+?) (\d+):(\d+)(?:-\d+)?$/;          // work siman:se'if
const SIMANONLY = /^((?:Tur|Beit Yosef|Bach|Shulchan Arukh|Arukh HaShulchan|Mishnah Berurah)[^\d]*) (\d+)$/;
// every way a bare "ibid. N" or "ibid. x:y" can be read on top of an antecedent ref
function readings(ref, loc) {
  const r = []; let m;
  loc = (loc || '').replace(/\s*[-–]\s*/, '-');
  if (!loc) return [ref];
  if ((m = TNKRE.exec(ref))) {
    const book = ref.replace(/ \d+:.*$/, '');
    if (/^\d+(?:-\d+)?$/.test(loc)) r.push(book + ' ' + m[2] + ':' + loc);
    if (/^\d+:\d+(?:-\d+)?$/.test(loc)) r.push(book + ' ' + loc);
    return r;
  }
  if ((m = FOLIO.exec(ref)) && !/^Mishnah /.test(ref)) {
    if (/^\d+[ab](?:-\d+[ab]?)?$/.test(loc)) r.push(m[1] + ' ' + loc);
    return r;
  }
  if ((m = SIMANWORK.exec(ref)) || (m = SIMANONLY.exec(ref) && [0, SIMANONLY.exec(ref)[1], SIMANONLY.exec(ref)[2]])) {
    const work = m[1], siman = m[2];
    if (/^\d+:\d+(?:-\d+)?$/.test(loc)) r.push(work + ' ' + loc);
    else if (/^\d+(?:-\d+)?$/.test(loc)) { r.push(work + ' ' + siman + ':' + loc); r.push(work + ' ' + loc); }   // se'if of this siman, or another siman
  }
  return r;
}
// the words the author quotes or discusses just before the ibid.
function quoteBefore(text, at) {
  const before = text.slice(0, at);
  const q = /[“"]([^”"]{25,600})[”"][^“”"]*$/.exec(before);
  if (q) return q[1];
  const sent = before.slice(Math.max(0, before.lastIndexOf('. ', at - 1) + 1));
  return sent.length > 40 ? sent : '';
}

// ── main ────────────────────────────────────────────────────────────────────────────────────────────
const NOUNS = /^(?:Shabbat|Yom Tov|Shabbat Amida|Amida|Pesaḥ|Lord|God|Jews|Shema|Minḥa|Minĥa|Pesukei De-zimra|Torah|Israel|Halakha|Rosh Ha-shana|Yom Kippur|Sukkot|Shavu’ot|Ḥanuka|Purim|Hashem|Gemara|Mishna)$/;
const NAMEFAM = /\b(Peninei Halakha|Peninei Halachah|PH|Rambam|Rema|Rama|Shakh|Taz|Mishnah Berurah|MB|M\.B\.|Magen Avraham|MA|Beit Yosef|Bach|Kaf Ha-ḥayim|Kaf HaChaim|Rashi|Tosafot|Ritva|Ran|Rosh|Rashba|Meiri|Rif|Ramban|Ha-Rosh|Ha-Rambam)\b/;
// An authority's own comment on the place cited just before: the base text is not what he wrote, so these are searched
// (every candidate fetched and scored against the sentence) and never linked to the base. Only works Sefaria holds in
// English, because the quoted words are English; the others stay unlinked.
const TORAH_VERSE = /^(?:Genesis|Exodus|Leviticus|Numbers|Deuteronomy) \d+:\d+/;
function sefLinks(ref) {
  const k = 'links:' + ref; if (k in cache) return cache[k];
  if (!FETCH) return [];
  let out = [];
  try { const j = JSON.parse(cp.execFileSync('curl', ['-s', '-m', '30', 'https://www.sefaria.org/api/links/' + ref.replace(/^(.+) (\d+):(\d+).*$/, '$1.$2.$3').replace(/ /g, '_') + '?with_text=0'], { maxBuffer: 1 << 26 }).toString()); out = Array.isArray(j) ? j.map(l => l.ref) : []; } catch (e) { return []; }
  cache[k] = out; return out;
}
const COMM = [
  { re: /^(?:Rashi|Rash"i)$/, host: /^[A-Z][A-Za-z' ]+ \d+[ab]$/, kind: 'folio', title: 'Rashi' },
  { re: /^Tosafot$/, host: /^[A-Z][A-Za-z' ]+ \d+[ab]$/, kind: 'folio', title: 'Tosafot' },
  // a midrash on the verse cited before: the places Sefaria links to that verse from the work
  { re: /^Sifra$/, host: TORAH_VERSE, kind: 'verse', title: /^Sifra, /, max: 6 },
  { re: /^Sifrei$/, host: TORAH_VERSE, kind: 'verse', title: /^Sifrei (?:Devarim|Bamidbar) /, max: 6 },
  { re: /^Mekhilta$/, host: TORAH_VERSE, kind: 'verse', title: /^Mekhilta d'Rabbi Yishmael, /, max: 6 },
  { re: /^(?:Kesef Mishneh|Kessef Mishneh|Kesef Mishne)$/, host: /^Mishneh Torah, .+ \d+:\d+(?:-\d+)?$/, kind: 'mt', title: 'Kessef Mishneh' },
];
const commFor = n => COMM.find(c => c.re.test(String(n).trim()));
function commCands(c, hostRef, loc) {
  if (c.kind === 'verse') return Array.from(new Set(sefLinks(hostRef).filter(r => c.title.test(r)))).slice(0, c.max);
  if (c.kind === 'folio') {
    const m = /^(.+) (\d+)([ab])$/.exec(hostRef); if (!m) return [];
    const d = +m[2], am = m[3], out = [m[1] + ' ' + d + am];
    out.push(m[1] + ' ' + d + (am === 'a' ? 'b' : 'a'));
    if (am === 'b') out.push(m[1] + ' ' + (d + 1) + 'a'); else if (d > 2) out.push(m[1] + ' ' + (d - 1) + 'b');
    return out.map(x => c.title + ' on ' + x);
  }
  const m = /^(Mishneh Torah, .+) (\d+):(\d+)(?:-\d+)?$/.exec(hostRef); if (!m) return [];
  const h = +m[3], out = [m[2] + ':' + h, m[2] + ':' + (h + 1)]; if (h > 1) out.push(m[2] + ':' + (h - 1));
  return out.map(x => c.title + ' on ' + m[1] + ' ' + x);
}
function famOf(n) { return /Peninei|^PH$/.test(n) ? 'ph' : /Rambam/.test(n) ? 'mt' : /Rema|Rama|Shakh|Taz|Berurah|^MB|M\.B|Magen|^MA$|Beit Yosef|Bach|Kaf/.test(n) ? 'code' : 'folio'; }
const NAMES = /\b(Rema|Rambam|Ramban|Ritva|Ran|Rosh|Rashba|Meiri|Rif|Rashi|Tosafot|Shakh|Taz|MB|MA|Magen Avraham|Mishnah Berurah|Beit Yosef|Bach|Tur|Rabbeinu Yonah|Kaf Ha-ḥayim|Ḥida|Birkei Yosef|Pitchei Teshuvah|PH|Peninei Halakha|Halakha|Halachah)\b/;
const results = [], review = [], stats = {};
const bump = k => { stats[k] = (stats[k] || 0) + 1; };

if (args.includes('--ords')) {         // every ibid. of every section in this language, in order: used to carry decisions across languages
  const dump = {};
  loadChapters().forEach(ch => ch.sections.forEach((blocks, si) => {
    let o = 0; const list = [];
    let seen = [];                      // every citation so far in the section: the antecedent is the nearest one before the ibid.
    blocks.forEach(text => {
      const hits = PEARLS_CITE.find(text, { ref: ch.chapRef });
      const re = new RegExp(IBID.source, 'gi'); let m;
      while ((m = re.exec(text))) {
        const at = m.index + m[1].length, end = m.index + m[0].length;
        const me = hits.find(h => h.ibid && h.start <= at && h.end >= end - 1);
        const ante = [...hits.filter(h => h.resolved && h.end <= at && !h.ibid), ...seen.slice(-1)].filter(h => h.end <= at || true).slice(-1)[0];
        const prevH = hits.filter(h => h.resolved && h.end <= at && !h.ibid).slice(-1)[0] || seen[seen.length - 1];
        list.push({ o: o++, loc: (m[3] || '').replace(/\s+/g, ''), key: norm(text.slice(Math.max(0, at - 60), at)).slice(-36) + '|' + norm(m[0].slice(m[1].length)), ante: prevH ? prevH.ref : '', linked: me ? me.ref : '', pre: text.slice(Math.max(0, at - 30), at), post: text.slice(end, end + 40) });
      }
      const last = hits.filter(h => h.resolved && !h.ibid).slice(-1)[0]; if (last) seen.push(last);
    });
    if (list.length) (dump[ch.chapRef] = dump[ch.chapRef] || {})[si + 1] = list;
  }));
  const ids = {}; loadChapters().forEach(c => { ids[c.chapRef] = c.id; });
  fs.writeFileSync('/tmp/ibid-ids-' + LANG + '.json', JSON.stringify(ids));
  fs.writeFileSync('/tmp/ibid-ords-' + LANG + '.json', JSON.stringify(dump)); process.exit(0);
}
loadChapters().forEach(ch => {
  ch.sections.forEach((blocks, si) => {
    let ordN = 0;
    const prior = [];                     // [{h, bi}] every citation so far in this section, in order
    blocks.forEach((text, bi) => {
      if (!text.trim()) return;
      // spellings the grammar does not know are read as their usual form, same length-agnostic: only used to find the
      // antecedent, never written back to the page
      const readable = text.replace(/\bRama\b/g, 'Rema').replace(/\bMishna Berura\b/g, 'Mishnah Berurah').replace(/\bM\.B\./g, 'MB').replace(/\bS\.A\./g, 'SA').replace(/\bO\.C\./g, 'OC').replace(/\bY\.D\./g, 'YD').replace(/\bShulchan Aruch\b/g, 'Shulchan Arukh').replace(/\bB\.H\./g, 'BHL').replace(/\bPirkei Avot\b/g, 'Avot');
      const hits = PEARLS_CITE.find(text, { ref: ch.chapRef });
      const hitsR = readable === text ? hits : PEARLS_CITE.find(readable, { ref: ch.chapRef });
      hitsR.forEach(h => prior.push({ h, bi }));
      let m; const re = new RegExp(IBID.source, 'gi');
      while ((m = re.exec(text))) {
        const ord = ordN++;
        const s = m.index + m[1].length, e = m.index + m[0].length, loc = m[3] || '';
        if (hits.some(h => h.ibid && h.start <= s && h.end >= e - 1)) { bump('linked by rule'); if (args.includes('--linked')) { const hh = hits.find(h => h.ibid && h.start <= s && h.end >= e - 1); console.log(ch.id, '|', text.slice(Math.max(0, s - 70), e + 10).replace(/\s+/g, ' '), '=>', hh.ref); } continue; }
        if (hits.some(h => s < h.end && e > h.start)) { bump('inside another link'); continue; }
        const rec = { id: ch.id, chapRef: ch.chapRef, sec: si + 1, ord, ctx: text.slice(Math.max(0, s - 100), e + 40).replace(/\s+/g, ' '), key: norm(text.slice(Math.max(0, s - 60), s)).slice(-36) + '|' + norm(m[0].slice(m[1].length)) };
        // what stands in front of it: a name ("the Rema wrote (ibid.", "Rambam, ibid.") or nothing but a bracket
        const before = text.slice(Math.max(0, s - 20), s);
        // the word right in front of it decides: a known authority ("Rambam ibid."), an unknown name ("Perishah (ibid. 1)"),
        // or nothing at all ("(ibid. 5)", "; ibid.")
        const lead = text.slice(Math.max(0, s - 40), s).replace(/[\s,(;:]+$/, '');
        const dm = /(?:^|[\s(“‘"])((?:[A-ZḤ][\w’'ḥĥ.\-]*)(?:\s+(?:Ha-|Ha |Be-)?[A-Zḥ][\w’'ḥĥ.\-]*)?)$/.exec(lead);
        let fam = '', nm = '', unk = null;
        if (dm && OK_BEFORE.test(before) === false || (dm && /[A-Za-zḥĥ’']$/.test(lead))) {
          const full = dm[1], parts = full.split(/\s+/);
          const last = parts[parts.length - 1], one = NAMEFAM.exec(last) || NAMEFAM.exec(full);
          const prevWord = /([A-Za-zḥĥ’'\-]+)\s+$/.exec(lead.slice(0, lead.length - last.length));
          if (one && one.index === full.indexOf(one[1]) + 0 || (one && full.endsWith(one[1]))) {
            nm = one[1]; fam = famOf(nm);
            // "Tosafot Ha-Rosh", "Gaon Rambam": a compound name is another work
            if (parts.length > 1 && full !== nm && !/^(?:the|and|of|on|by)$/i.test(parts[0]) && NAMEFAM.exec(parts[0]) === null) { unk = full; fam = ''; }
            else if (parts.length > 1 && NAMEFAM.exec(parts[0]) && parts[0] !== nm) { unk = full; fam = ''; }
          } else if (!/^(?:See|Cf|And|Also|The|In|On|As|If|But|This|Thus|It|He|She)\.?$/.test(last) && !NOUNS.test(full)) unk = full;
        }
        // "(Megilla, ibid.)": a tractate named on its own stands for the page of that tractate cited earlier
        let tractName = '';
        if (unk && /(?:^|[(;.]\s*)$/.test(lead.slice(0, lead.length - unk.length)) && !/^\s*,?\s*s\.v\./.test(text.slice(e)) && !/[A-ZḤ][\w’'ḥ.\-]*\s*\($/.test(lead.slice(0, lead.length - unk.length))) {
          const tn = PEARLS_CITE.find(unk + ' 2a', {}).filter(h => h.resolved && FOLIO.test(h.ref) && h.text.replace(/ 2a$/, '') === unk);
          if (tn[0]) { tractName = tn[0].ref.replace(/ \d+[ab]$/, ''); unk = null; }
        }
        if (!unk && /\b(?:[A-Z]\.){1,3}[A-Z]?\.?[,\s]*\($/.test(before.trimEnd().replace(/\s+$/,''))) unk = 'abbreviated name';
        const unknownName = unk && [0, unk];
        const named = !OK_BEFORE.test(before) || !!fam;
        const after = text.slice(e, e + 14);
        // nearest earlier citations (this paragraph first, then the paragraphs before it in the section)
        const before_h = prior.filter(p => p.bi < bi || (p.bi === bi && p.h.end <= s + (readable.length - text.length)));
        const near = before_h.slice(-1)[0];
        let quote = quoteBefore(text, s);
        const qa = /^[)\]]?\s*[:,.]?\s*[“"‘]([^”"’]{25,500})[”"’]/.exec(text.slice(e));
        if (qa) quote = qa[1];
        rec._real = !!(qa || /[“"]([^”"]{25,600})[”"][^“”"]*$/.test(text.slice(0, s)));
        const lastSent = text.slice(0, s).split(/(?<=[.!?])\s+/).slice(-2).join(' ');
        rec.name = nm; rec.fam = fam; rec.loc = loc; rec.quote = quote.slice(0, 120);
        const fin = (cat, why, cand) => { rec.cat = cat; rec.why = why; if (cand) Object.assign(rec, cand); (cand && cand.ref ? results : review).push(rec); bump(cat); };
        const ctxText = quote + ' ' + lastSent;
        let cm = fam ? commFor(nm) : (unknownName ? commFor(unknownName[1]) : null);
        if (unknownName && !cm) { fin('after a name we do not follow: ' + unknownName[1], ''); continue; }
        if (cm && !nm) nm = unknownName[1];
        // "Tosafot Sota, ibid." names a tractate of its own: the place cited before is not the one meant
        if (cm && dm && dm[1].trim() !== nm.trim()) { fin('names a commentary on a tractate of its own: ' + dm[1].trim(), ''); continue; }

        if (/^[\s,]*(§|n\.|nn\.|ch\.|chap|part\b|vol\b|sec\b|siman\b|halakha|halacha)/i.test(after)) { fin('names a section or note we do not read', after.trim()); continue; }
        if (!near) { fin('no earlier citation in this section', ''); continue; }

        // which earlier citation does it stand for?
        let a = null, pool = null;
        if (cm) {
          a = [...before_h].reverse().map(p => p.h).find(h => h.resolved && !h.internal && cm.host.test(h.ref));
          if (!a) { fin('commentary: no earlier ' + cm.kind + ' place to search', ''); continue; }
        } else if (fam === 'ph') {
          a = [...before_h].reverse().map(p => p.h).find(h => h.internal);
        } else if (fam === 'mt') {
          pool = before_h.map(p => p.h).filter(h => h.resolved && /^Mishneh Torah, /.test(h.ref));
        } else if (fam === 'code') {
          pool = before_h.map(p => p.h).filter(h => h.resolved && /^(?:Shulchan Arukh|Shulchan Arukh HaRav|Tur|Beit Yosef|Mishnah Berurah|Magen Avraham|Turei Zahav|Arukh HaShulchan|Kaf HaChaim)\b.* \d+(?::\d+)?(?:-\d+)?$/.test(h.ref) && !/ on Shulchan/.test(h.ref) || h.resolved && /Shulchan Arukh,/.test(h.ref));
        } else if (fam === 'folio') {
          pool = before_h.map(p => p.h).filter(h => h.resolved && FOLIO.test(h.ref) && !/^Mishnah /.test(h.ref));
        } else if (tractName) {
          a = [...before_h].reverse().map(p => p.h).find(h => h.resolved && h.ref.startsWith(tractName + ' ') && FOLIO.test(h.ref));
        } else if (named) {
          fin('after a name we do not follow: ' + (nm || before.trim()), ''); continue;
        } else a = near.h;
        if (pool) { a = pool[pool.length - 1] || null; rec.rivals = Array.from(new Set(pool.map(h => h.ref.replace(/:\d+(?:-\d+)?$/, '')))).length; }
        if (!a) { fin('no earlier ' + (fam || 'plain') + ' citation to stand for', ''); continue; }
        if (!a.resolved) { fin('earlier citation could not be read', a.text); continue; }
        // every other earlier citation of the same kind in this section (for the widened search below)
        rec._q = quote; rec._a = a.ref; rec._b = before.slice(-60) + ' ' + text.slice(e, e + 14);
        rec._ants = Array.from(new Set(before_h.map(p => p.h).filter(h => h.resolved && !h.internal && !/ on /.test(h.ref) && !h.base && !/^Mishnah /.test(h.ref)).map(h => h.ref).reverse())).slice(0, 8);
        if (a.internal) {
          const mm = /^(Peninei Halakhah, .+?) (\d+):(\d+)$/.exec(a.ref);
          if (mm && /^\d+:\d+$/.test(loc)) { fin('PH page', 'same book', { ref: mm[1] + ' ' + loc, internal: true, how: 'PH book', score: 1 }); continue; }
          fin('PH page (no chapter:section given)', a.ref); continue;
        }
        if (!cm && !fam && (/ on /.test(a.ref) || a.base)) { fin('earlier citation is a commentary', a.ref); continue; }

        // every way the number can be read, as refs
        let cands = [];
        if (cm) cands = commCands(cm, a.ref, loc);
        else if (fam === 'code' || fam === 'folio') {
          const place = fam === 'code' ? (/(\d+)(?::\d+)?(?:-\d+)?$/.exec(a.ref) || [])[1] : a.ref;
          let synth;
          if (fam === 'code') synth = loc ? (/:/.test(loc) ? [nm + ' ' + loc] : [nm + ' ' + place + ':' + loc, nm + ' ' + loc]) : [nm + ' ' + (/\d+:\d+/.test(a.ref) ? a.ref.replace(/^.*? (\d+:\d+(?:-\d+)?)$/, '$1') : place)];
          else synth = [nm + ' ' + (loc && /^\d+[ab]/.test(loc) ? a.ref.replace(/ \d+[ab]$/, '') + ' ' + loc : a.ref)];
          synth.forEach(t => { const hh = PEARLS_CITE.find(t, { ref: ch.chapRef }).filter(h => h.resolved && !h.internal); if (hh[0]) cands.push(hh[0].ref); });
        } else cands = readings(a.ref, loc);
        cands = Array.from(new Set(cands));
        if (!cands.length) { fin('number cannot be applied to ' + a.ref, loc); continue; }
        const sameBlock = near.bi === bi; rec.same = sameBlock; rec.nc = cands.length; rec.dist = text.length ? (near.bi === bi ? s - near.h.end : -1) : 0;
        const sc = cands.map(c => {
          const t = FETCH || (c in cache) ? sefGet(c) : undefined;
          if (!t || t.err || !(t.en || t.he)) return { ref: c, ok: t ? false : null, score: null, shared: 0 };
          const tw = new Set(words(t.en).map(stem)); const cw = Array.from(new Set(words(ctxText).map(stem)));
          const sh = cw.filter(w => tw.has(w)).length; return { ref: c, ok: true, score: score(quote, t.en), shared: sh, cos: sh / Math.sqrt(Math.max(1, tw.size) * Math.max(1, cw.length)), tv: tw.size, en: !!t.en };
        });
        rec.cands = sc.map(x => x.ref + ' q=' + (x.score == null ? '-' : x.score.toFixed(2)) + ' shared=' + x.shared + '/' + (x.tv || 0) + ' cos=' + (x.cos || 0).toFixed(2) + (x.ok === false ? ' (no text)' : ''));
        const live = sc.filter(x => x.ok !== false && (!cm || x.en));
        if (!live.length) { fin(cm ? 'commentary: no English text to search' : 'no candidate exists on Sefaria', ''); continue; }
        const byCos = [...live].sort((p, q) => q.cos - p.cos);
        const byQuote = live.filter(x => x.score != null).sort((p, q) => q.score - p.score);
        const quoteOk = byQuote.length && byQuote[0].score >= 0.5 && (byQuote.length === 1 || byQuote[0].score - byQuote[1].score >= 0.2);
        const topicOk = live.length > 1 && byCos[0].shared >= 3 && byCos[0].cos >= 0.12 && byCos[0].cos >= 2 * byCos[1].cos;
        const rival = live.length > 1 ? byCos[1] : null;
        const lone = live.length === 1 && cands.length === 1 && (fam ? rec.rivals === 1 : sameBlock);
        // a bare number after a Shulchan Arukh siman:se'if is the se'if of that siman in every case the text decides (see
        // docs/ibid-review.md); where it does not decide, that reading is kept as "medium" and not linked unless asked
        const seif = live.find(x => /:\d+(?:-\d+)?$/.test(x.ref) && live.length > 1);
        if (cm) {
          if (quoteOk) fin('commentary chosen by the quoted words', '', { ref: byQuote[0].ref, how: 'quote', score: byQuote[0].score });
          else if (topicOk) fin('commentary chosen by the topic words', '', { ref: byCos[0].ref, how: 'topic', score: byCos[0].cos });
          else fin('commentary: nothing confirms a place', '', { ref: byCos[0].ref, how: 'weak', weak: true });
        }
        else if (quoteOk && (live.length === 1 || byQuote[0].ref === byCos[0].ref || !topicOk)) fin('chosen by the quoted words', '', { ref: byQuote[0].ref, how: 'quote', score: byQuote[0].score });
        else if (topicOk) fin('chosen by the topic words', '', { ref: byCos[0].ref, how: 'topic', score: byCos[0].cos });
        else if (lone && quote && words(quote).length >= 4 && live[0].score != null && live[0].score < 0.25 && live[0].en) fin('quoted words not found in the only reading', '', { ref: live[0].ref, how: 'rejected', weak: true });
        else if (lone && /\b(?:Rema|Ḥida|Rashi|Ramban|Tosafot|Ritva|Rosh|Rashba|Ran|wrote|writes|s\.v\.)/.test(before.slice(-50) + ' ' + text.slice(e, e + 14))) fin('names an author or a commentary; the nearest page is not his', '', { ref: live[0].ref, how: 'structure', weak: true });
        else if (lone && (fam === 'folio' || fam === 'mt' && /\bon the\b|Ḥida|Rema|Pri/.test(before.slice(-60)))) fin('names a commentator; the base text is only the nearest page', '', { ref: live[0].ref, how: 'structure', weak: true });
        else if (lone) fin('only reading, only antecedent', '', { ref: live[0].ref, how: 'structure', score: live[0].score });
        else if (seif && !(rival && rival.cos > seif.cos * 1.5 && rival.shared >= 3)) fin('se\'if reading, text does not decide', '', { ref: seif.ref, how: 'convention', weak: true });
        else if (live.length === 1) fin('one reading, nothing confirms it', '', { ref: live[0].ref, how: 'weak', weak: true });
        else fin('readings tie', '', { weak: true });
      }
    });
  });
});

// ── Widened search ─────────────────────────────────────────────────────────────────────────────────
// Where the nearest earlier citation gave nothing sure, read the number against every earlier citation of the section
// (nearest first, at most 8) and take a reading only when its quoted words are found (>= 0.5) and beat every other reading
// from every antecedent by 0.2. The quote is the one evidence that does not depend on distance, so a far antecedent cannot win
// on position alone. Tested first on the links already decided by their quote: how often would the widened search agree?
function widen(rec) {
  // only a real quotation (in quotation marks) counts, never a sentence of Pearls' own, and never after a named author or "wrote"
  if (!rec._ants || !rec._q || !rec._real || words(rec._q).length < 5 || /\b(?:Rema|Ḥida|Rashi|Ramban|Rambam|Rosh|Rashba|Ran|Ritva|Tosafot|Magen Avraham|Mishnah Berurah|wrote|writes|ruled|rules|explained)\b/.test(rec._b || '')) return null;
  const all = [];
  rec._ants.forEach((ar, i) => readings(ar, rec.loc).forEach(c => { if (!all.find(x => x.ref === c)) { const t = (FETCH || (c in cache)) ? sefGet(c) : undefined; if (t && !t.err && t.en && (FOLIO.test(c) || TNKRE.test(c) || SIMANWORK.test(c) && /^(?:Shulchan Arukh|Mishneh Torah)/.test(c))) all.push({ ref: c, ant: i, score: score(rec._q, t.en) }); } }));
  const by = all.sort((p, q) => q.score - p.score);
  if (by.length && by[0].score >= 0.5 && (by.length === 1 || by[0].score - by[1].score >= 0.2)) return by[0];
  return null;
}
const WSTAT = { fired: 0, agree: 0, differ: 0, took: 0, farTook: 0 };
results.filter(r => !r.weak && r.how === 'quote' && r._ants).forEach(r => { const w = widen(r); if (w) { WSTAT.fired++; w.ref === r.ref ? WSTAT.agree++ : WSTAT.differ++; } });
[...results, ...review].filter(r => r.weak && r.ref !== undefined || r.cat === 'readings tie').forEach(r => {
  if (!r.weak) return; const w = widen(r);
  if (w && (!r.ref || w.ref === r.ref || w.ant > 0)) { r.ref = w.ref; r.how = 'back'; r.weak = false; r.score = w.score; r.cat = 'chosen by the quoted words, from ' + (w.ant ? 'an earlier citation in the section' : 'the nearest citation'); WSTAT.took++; if (w.ant) WSTAT.farTook++; }
});
for (let i = review.length - 1; i >= 0; i--) if (review[i].how === 'back') results.push(review.splice(i, 1)[0]);
console.log('Widened search', JSON.stringify(WSTAT));

// ── Hebrew pass ─────────────────────────────────────────────────────────────────────────────────────
// Where Pearls holds the Hebrew original (work/he: the Hebrew-only volumes), the footnote the ibid. sits in has a Hebrew
// twin with the same number. Its words are scored against Sefaria's Hebrew for each candidate, which decides readings the
// English could not (a commentary Sefaria holds only in Hebrew, a reading nothing in the English confirms). A candidate
// is taken only when it shares >= 3 of the note's rarer words and at least twice the runner-up's rate.
const PROBE = process.env.HPROBE ? [] : null, HCONF = +(process.env.HCONF || 5);
function hebrewPass(list) {
  const hedir = path.join(__dirname, '..', 'work', 'he'), endir = path.join(__dirname, '..', 'work', 'en');
  if (LANG !== 'en' || !fs.existsSync(hedir)) return 0;
  const strip = t => t.replace(/[֑-ׇ]/g, '').replace(/[׳'"״]/g, '');
  const toks = t => strip(t).match(/[א-ת]{3,}/g) || [];
  const pre = w => w.replace(/^(?:ו|ה|ב|ל|מ|ש|כ|וה|וב|ול|שה|מה|לה)(?=[א-ת]{3,})/, '');
  const HE = {}, df = {}; let N = 0;
  fs.readdirSync(hedir).forEach(f => { const j = JSON.parse(fs.readFileSync(path.join(hedir, f), 'utf8')); HE[f.slice(0, -5)] = j; j.sections.forEach(sx => (sx.notes_he || []).forEach(n => { N++; new Set(toks(n.he).map(pre)).forEach(w => df[w] = (df[w] || 0) + 1); })); });
  // official-English volumes: Hebrew footnotes by post slug and number (tools/ph_notes_he.py -> src/yhb-notes)
  const ynDir = path.join(__dirname, '..', 'src', 'yhb-notes'), YN = {};
  if (fs.existsSync(ynDir)) fs.readdirSync(ynDir).forEach(f => { const j = JSON.parse(fs.readFileSync(path.join(ynDir, f), 'utf8')); YN[f.slice(0, -5)] = j; Object.values(j).forEach(po => Object.values(po.notes).concat(po.paras).forEach(t => { N++; new Set(toks(t).map(pre)).forEach(w => df[w] = (df[w] || 0) + 1); })); });
  const enNotes = html => { const m = html.match(/<hr[^>]*\/?>/); if (!m) return []; const parts = html.slice(m.index + m[0].length).split(/\[(\d+)\]<\/a>\.?/), o = []; for (let i = 1; i < parts.length - 1; i += 2) o.push({ n: parts[i], t: plain(parts[i + 1]).replace(/\s+/g, ' ') }); return o; };
  let took = 0, tookOff = 0, body = 0;
  list.forEach(x => {
    const elig = x.cands && x.cands.length >= 2 && !(x.ref && !x.weak), single = x.cands && x.cands.length === 1 && x.weak && !!x.ref;
    if (!elig && !single && !(PROBE && x.cands && x.cands.length)) return;
    const key = x.ctx.replace(/\s+/g, ' ').slice(40, 75);
    let hn = null, off = false;
    if (HE[x.id] && fs.existsSync(path.join(endir, x.id + '.json'))) {
      const en = JSON.parse(fs.readFileSync(path.join(endir, x.id + '.json'), 'utf8'));
      let note = null, sec = null;
      en.sections.forEach(sx => (sx.notes_en || []).forEach(n => { if (n.en.replace(/\s+/g, ' ').includes(key)) { note = n; sec = sx.slug; } }));
      if (!note) return;
      const hs = HE[x.id].sections.find(sx => sx.slug === sec); hn = hs && (hs.notes_he || []).find(n => n.n === note.n);
    } else if (YN[x.id] && fs.existsSync(path.join(__dirname, '..', 'src', 'en', x.id + '.json'))) {
      off = true;
      JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'en', x.id + '.json'), 'utf8')).forEach(po => {
        const he = YN[x.id][po.slug]; if (!he) return;
        enNotes(po.content.rendered).forEach(n => { if (n.t.includes(key) && he.notes[n.n]) hn = { he: he.notes[n.n] }; });
        const h = po.content.rendered, m = h.match(/<hr[^>]*\/?>/), ps = (h.slice(0, m ? m.index : h.length).match(/<p[^>]*>[\s\S]*?<\/p>/g) || []).map(q => plain(q).replace(/\s+/g, ' ').trim()).filter(Boolean);
        const i = ps.findIndex(q => q.includes(key));
        if (i >= 0 && ps.length === he.paras.length) { hn = { he: he.paras[i] }; body++; }
      });
    }
    if (!hn) return;
    const hw = Array.from(new Set(toks(hn.he).map(pre))).filter(w => (df[w] || 0) <= Math.max(8, N * 0.004));
    const hebSh = ref => { const t = cache[ref]; if (!t || !t.he) return 0; const tw = new Set(toks(t.he).map(pre)); return hw.filter(w => tw.has(w)).length; };
    if (PROBE) {
      // control: the same Hebrew note against a candidate that belongs to a different ibid. of the same chapter
      const other = list.filter(y => y !== x && y.id === x.id && y.cands && y.cands.length).map(y => y.cands[0].replace(/ q=.*$/, '')).filter(r => !x.cands.some(c => c.startsWith(r + ' q=')));
      PROBE.push({ st: x.weak ? 'weak' : (x.ref ? 'strong' : 'none'), nc: x.cands.length, hw: hw.length, sh: Math.max(...x.cands.map(c => hebSh(c.replace(/ q=.*$/, '')))), ctrl: other.length ? Math.max(...other.map(hebSh)) : null });
      if (!elig && !single) return;
    }
    if (single && !elig) {
      // one reading, nothing confirms it in English: the Hebrew words of the note must be found in that passage
      const ref = x.cands[0].replace(/ q=.*$/, ''), sh = hebSh(ref);
      // and clearly more than the same note's best score against another place cited in this chapter
      const oth = list.filter(y => y !== x && y.id === x.id && y.cands && y.cands.length).map(y => hebSh(y.cands[0].replace(/ q=.*$/, ''))), ctrl = oth.length ? Math.max(...oth) : 0;
      if ((x.how === 'weak' || x.how === 'convention') && sh >= HCONF && sh >= ctrl + 4 && ref === x.ref) { x.how = 'hebrew'; x.weak = false; x.score = sh; x.cat = 'confirmed by the Hebrew original'; took++; if (off) tookOff++; }
      return;
    }
    const sc = x.cands.map(c => {
      const ref = c.replace(/ q=.*$/, ''), t = cache[ref];
      if (!t || !t.he) return { ref, sh: 0, s: 0 };
      const tw = new Set(toks(t.he).map(pre)), sh = hw.filter(w => tw.has(w)).length;
      return { ref, sh, s: sh / Math.sqrt(tw.size || 1) };
    }).sort((a, b) => b.s - a.s);
    if (sc[0].sh >= 3 && sc[0].s >= 2 * (sc[1] ? sc[1].s : 0) && (!x.ref || x.ref === sc[0].ref)) {
      x.ref = sc[0].ref; x.how = 'hebrew'; x.weak = false; x.score = sc[0].s; x.cat = 'chosen by the Hebrew original'; took++; if (off) tookOff++;
    }
  });
  console.log('  of which on official-English volumes', tookOff, '(aligned by paragraph:', body, ')');
  return took;
}
const heTook = hebrewPass([...results, ...review]);
for (let i = review.length - 1; i >= 0; i--) if (review[i].how === 'hebrew') results.push(review.splice(i, 1)[0]);
console.log('Hebrew pass took', heTook);
if (PROBE) fs.writeFileSync('/tmp/hprobe.json', JSON.stringify(PROBE));
try { fs.writeFileSync(CACHE_FILE, JSON.stringify(cache)); } catch (e) {}
fs.writeFileSync('/tmp/ibid-results-' + LANG + '.json', JSON.stringify({ results, review, stats }, null, 1));
console.log(JSON.stringify(stats, null, 1));
console.log('resolved candidates', results.length, 'for review', review.length);
if (process.env.WDEBUG) { const ws = [...results, ...review].filter(r => r.weak && r._ants); console.log('weak with antecedents', ws.length, 'with quote>=5 words', ws.filter(r => words(r._q || '').length >= 5).length, 'with >1 antecedent', ws.filter(r => r._ants.length > 1).length); }
