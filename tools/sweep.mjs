// node tools/sweep.mjs [--notes] [--sefaria] [--langs en,es,pt,fr] [--chapters 01-04,05-06] [--workers 4]
//                      [--xref-clicks all|N] [--www DIR] [--out build/sweep] [--cache .sweep-cache] [--max-minutes 100]
//
// The weekly sweep. No AI, no paid service, nothing in the repository is changed. Serves www/ on a local port, opens every
// chapter in every shipped reading language in a real browser (Playwright, offline except for the local server) and checks:
//   1. notes: every footnote mark opens a note of the same number in the same chapter (and never changes the page), and every
//      note's number goes back to its own mark (never Home or another route);
//   2. cross-references: every "see below 3, note 4" / "above 12:7" opens a chapter, section or note that exists, and its
//      "Back to where you were" returns to the link;
//   3. Sefaria: every distinct citation link the readers can tap is looked up on Sefaria (v3 texts, the same call the citation
//      sheet makes): the place must exist and have text. Answers are kept in a cache file (a good answer for 28 days, a bad one
//      is asked again every run) and the requests are throttled, so a first run is slow and later runs are short.
// Output: <out>/report.md (short, for the job summary and the issue) and <out>/report.json (everything). Exit code 0 when the
// sweep ran, even with failures (the workflow decides what to do with them); 2 when the sweep itself could not run.
//
// On a Mac: `npm i playwright && npx playwright install chromium`, then `node tools/sweep.mjs --notes --langs en --chapters 01-04`
// for a quick look, or no flags for the lot. `--sefaria` alone (no browser) reads the citation links from tools/cite_audit.js.
// Hebrew chapters are fetched live from ph.yhb.org.il and are not part of the offline text, so they are not swept here.
import http from 'http'; import fs from 'fs'; import path from 'path'; import os from 'os';
import crypto from 'crypto'; import {createRequire} from 'module'; import {fileURLToPath} from 'url'; import {execFileSync} from 'child_process';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : d; }, flag = k => args.includes(k);
const OUT = path.resolve(opt('--out', path.join(ROOT, 'build/sweep')));
const CACHE = path.resolve(opt('--cache', path.join(ROOT, '.sweep-cache')));
const WWW = path.resolve(opt('--www', path.join(ROOT, 'www')));   // a different copy of the site (test_sweep.mjs breaks one on purpose)
const WORKERS = +opt('--workers', 4), MAXMIN = +opt('--max-minutes', 100);
const XCLICKS = opt('--xref-clicks', 'all');
const only = flag('--notes') || flag('--sefaria');
const DO_NOTES = !only || flag('--notes'), DO_SEF = !only || flag('--sefaria');
const LANGS = opt('--langs', 'en,es,pt,fr').split(',');
const CHAPS = opt('--chapters', '') ? opt('--chapters').split(',') : null;
fs.mkdirSync(OUT, {recursive: true}); fs.mkdirSync(CACHE, {recursive: true});
const t0 = Date.now(), log = (...a) => console.error(`[${((Date.now() - t0) / 1000).toFixed(0)}s]`, ...a);

const report = {when: new Date().toISOString(), langs: LANGS, notes: {}, xrefs: {}, sefaria: null, skipped: [], fails: {notes: [], back: [], xref: [], sefaria: [], page: []}, warns: {orphan: []}, unchecked: 0};

// ---------------------------------------------------------------- the browser part
function loadPlaywright() {
  const tries = [process.cwd(), ROOT];
  try { tries.push(execFileSync('npm', ['root', '-g'], {encoding: 'utf8'}).trim()); } catch {}
  for (const d of tries) { try { return createRequire(path.join(d, 'x.js'))('playwright'); } catch {} }
  return null;
}
const MIME = {'.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/json', '.tsv': 'text/plain', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf'};
function serve() {
  const www = WWW;
  const s = http.createServer((q, r) => {
    let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(www, p);
    if (!f.startsWith(www) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; return r.end(); }
    r.setHeader('content-type', MIME[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(r);
  });
  return new Promise(res => s.listen(0, '127.0.0.1', () => res({s, port: s.address().port})));
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

// runs in the page: marks, notes, back links, and the citation and cross-reference links this chapter shows
const PAGE_SWEEP = async () => {
  const r = document.querySelector('#reader'), out = {marks: 0, notes: 0, backs: 0, fails: [], back: [], orphans: [], refs: [], xrefs: []};
  const tick = ms => new Promise(res => setTimeout(res, ms)), digits = t => (String(t || '').match(/\d+/) || [])[0];
  const secOf = el => { const s = el && el.closest("section[id^='sec-']"); return s ? +s.id.slice(4) : 0; };
  const BLK = ".ai-sec,.heb-orig,.en-body,.hebslot,section";
  const liNum = li => { const ol = li.parentElement; let v = +(ol && ol.getAttribute('start')) || 1; for (const c of ol ? ol.children : []) { if (c.tagName !== 'LI') continue; if (c.hasAttribute('value')) v = +c.getAttribute('value'); if (c === li) return v; v++; } return 0; };
  const closeAll = () => r.querySelectorAll('.fnfold .fnbtn[aria-expanded="true"]').forEach(b => b.click());
  const marks = [...r.querySelectorAll('sup')].filter(s => !s.closest('.fnpanel') && (digits(s.textContent) || (s.querySelector('a') && s.querySelector('a').hash) || /\[\*\]/.test(s.textContent)));
  const hash0 = location.hash, refd = new Set();
  let moved = false;
  const where = el => ({sec: secOf(el)});
  for (const m of marks) {
    if (moved) break;
    out.marks++;
    const a = m.querySelector('a'), n = digits(m.textContent), blk = m.closest(BLK) || r, label = (m.textContent || '').trim();
    closeAll(); await tick(10);
    // where the note ought to be, found without the page's own click code
    let want = null;
    if (a && a.hash) { let id = a.hash.slice(1); try { id = decodeURIComponent(id); } catch {} want = document.getElementById(id); }
    if (!want && n) want = [...blk.querySelectorAll(`.fnpanel li[value="${n}"]`)][0] || null;
    (a || m).click(); await tick(40);
    if (location.hash !== hash0) { out.fails.push({...where(m), what: `mark ${label} took the reader to ${location.hash}`}); moved = true; break; }
    if (!want || !want.closest('.fnpanel')) { out.fails.push({...where(m), what: `mark ${label} has no note ${n || ''} in this chapter`}); continue; }
    refd.add(want);
    const panel = want.closest('.fnpanel');
    if (panel.hidden) { out.fails.push({...where(m), what: `mark ${label} did not open its note`}); continue; }
    const have = want.tagName === 'LI' ? String(liNum(want)) : digits(want.textContent);
    if (n && have && have !== n) out.fails.push({...where(m), what: `mark ${label} opened note ${have}`});
  }
  if (!moved) {
    // the way back from each note
    for (const b of [...r.querySelectorAll(".fnpanel a[href^='#']")].filter(x => /(ftn|fen|fn)-?ref/i.test(x.getAttribute('href')))) {
      out.backs++;
      const p = b.closest('.fnpanel'), w = p.closest('.fnfold'), n = digits(b.textContent), li = b.closest('li');
      refd.add(b.closest('li') || b);
      if (p.hidden && w) { const btn = w.querySelector('.fnbtn'); if (btn) btn.click(); await tick(10); }
      r.querySelectorAll('.flash').forEach(e => e.classList.remove('flash'));
      let h = b.getAttribute('href').slice(1); try { h = decodeURIComponent(h); } catch {}
      const target = document.getElementById(h) || [...(b.closest(".ai-sec,.heb-orig,.en-body,.hebslot,section") || r).querySelectorAll('sup')].find(s => !s.closest('.fnpanel') && digits(s.textContent) === n);
      b.click(); await tick(40);
      if (location.hash !== hash0) { out.back.push({...where(b), what: `note ${n || b.textContent.trim()}: the way back took the reader to ${location.hash}`}); moved = true; break; }
      if (!target) { out.back.push({...where(b), what: `note ${n || b.textContent.trim()}: its mark is not in the text`}); continue; }
      const at = target.closest('sup') || target;
      if (!at.classList.contains('flash')) out.back.push({...where(b), what: `note ${n || b.textContent.trim()}: the way back did not reach its mark`});
      else if (n && digits(at.textContent) && digits(at.textContent) !== n) out.back.push({...where(b), what: `note ${n}: the way back reached mark ${digits(at.textContent)}`});
    }
  }
  // notes nothing points to (information only: a note can be a stray copy)
  const all = [...r.querySelectorAll('.fnpanel li')].filter(li => !li.parentElement.closest('li'));
  out.notes = all.length + r.querySelectorAll(".fnpanel a[id*='ftn' i]:not([id*='ftnref' i]), .fnpanel a[id*='fen' i]:not([id*='fenref' i])").length;
  if (!moved && marks.length) all.forEach(li => { if (!refd.has(li) && ![...li.querySelectorAll('a')].some(x => refd.has(x))) out.orphans.push({...where(li), what: `note ${liNum(li)} has no mark`}); });
  // links the reader can tap
  r.querySelectorAll('a.pc-cite[data-ref]').forEach(a => out.refs.push({ref: a.dataset.ref, text: a.textContent.trim().slice(0, 60), sec: secOf(a)}));
  r.querySelectorAll('a.pc-cite-internal').forEach((a, i) => out.xrefs.push({i, ref: a.dataset.ref, note: +a.dataset.note || 0, text: a.textContent.trim().slice(0, 60), sec: secOf(a)}));
  out.moved = moved;
  return out;
};

async function runBrowser() {
  const pw = loadPlaywright();
  if (!pw) { log('Playwright is not installed: `npm i playwright && npx playwright install chromium`'); return null; }
  const {s, port} = await serve(), base = `http://127.0.0.1:${port}/`;
  const browser = await pw.chromium.launch(process.env.CHROME ? {executablePath: process.env.CHROME} : {});
  const ctx = await browser.newContext({viewport: {width: 390, height: 844}});
  await ctx.route('**/*', r => r.request().url().startsWith(base) ? r.continue() : r.abort());
  // the chapter list and which chapters each language has
  const probe = await ctx.newPage(); await probe.goto(base); await probe.waitForFunction('window.PH_CATALOG && window.PEARLS', null, {timeout: 20000});
  await probe.evaluate(() => PEARLS.setLang('es')); await probe.waitForTimeout(800);
  const cat = await probe.evaluate(() => {
    const T = Object.values(PEARLS.BYID).filter(t => /^\d\d-\d\d$/.test(t.id));
    return {
      ids: T.filter(t => t.official || t.translated).map(t => t.id),
      xl: window.PH_XL ? Object.fromEntries(Object.entries(PH_XL.ch).map(([k, v]) => [k, Object.keys(v).filter(l => v[l] && (v[l].t || v[l].s))])) : {},
      secs: Object.fromEntries(T.map(t => [t.id, Math.max((t.sectionTitles || []).length, t.sections || 0, 1)])),
      vols: window.PH_SEFARIA ? Object.fromEntries(Object.entries(PH_SEFARIA).map(([b, m]) => [m.t, b])) : {},
      notes: window.PH_NOTES || {},
    };
  });
  await probe.close();
  const jobs = [];
  for (const lang of LANGS) for (const id of cat.ids) {
    if (CHAPS && !CHAPS.includes(id)) continue;
    if (lang !== 'en' && !(cat.xl[id] || []).includes(lang)) { report.skipped.push({lang, id}); continue; }
    jobs.push({lang, id});
  }
  log(`${jobs.length} chapter views to sweep (${report.skipped.length} chapter/language pairs have no such translation and are skipped)`);
  const refs = new Map(), xrefJobs = [];
  let next = 0, done = 0;
  const worker = async () => {
    const pg = await ctx.newPage(), errs = []; let lang = null;
    pg.on('pageerror', e => errs.push(String(e.message || e).slice(0, 160)));
    await pg.goto(base); await pg.waitForFunction('window.PEARLS', null, {timeout: 20000});
    const go = async (id) => {
      await pg.evaluate(() => { location.hash = '#books'; }); await pg.waitForTimeout(150);
      await pg.evaluate(h => { location.hash = h; }, '#ch-' + id);
      await pg.waitForSelector('#reader > section', {timeout: 15000});
      await pg.waitForFunction(() => !document.querySelector('#reader [data-cl]'), null, {timeout: 15000}).catch(() => {});
      await pg.waitForTimeout(150);
    };
    while (next < jobs.length) {
      const j = jobs[next++];
      try {
        if (j.lang !== lang) { await pg.evaluate(l => PEARLS.setLang(l), j.lang); lang = j.lang; await pg.waitForTimeout(500); }
        errs.length = 0; await go(j.id);
        const o = await pg.evaluate(PAGE_SWEEP);
        const k = `${j.lang}`, N = report.notes[k] || (report.notes[k] = {chapters: 0, marks: 0, notes: 0, backs: 0});
        N.chapters++; N.marks += o.marks; N.notes += o.notes; N.backs += o.backs;
        for (const f of o.fails) report.fails.notes.push({lang: j.lang, id: j.id, ...f});
        for (const f of o.back) report.fails.back.push({lang: j.lang, id: j.id, ...f});
        for (const f of o.orphans) report.warns.orphan.push({lang: j.lang, id: j.id, ...f});
        for (const e of errs) report.fails.page.push({lang: j.lang, id: j.id, what: e});
        for (const x of o.refs) { const e = refs.get(x.ref) || {ref: x.ref, n: 0, where: []}; e.n++; if (e.where.length < 6) e.where.push({lang: j.lang, id: j.id, sec: x.sec, text: x.text}); refs.set(x.ref, e); }
        // cross-references: first the static look, then (below) a real tap
        const X = report.xrefs[j.lang] || (report.xrefs[j.lang] = {links: 0, tapped: 0});
        X.links += o.xrefs.length;
        const todo = XCLICKS === 'all' ? o.xrefs : o.xrefs.slice(0, +XCLICKS || 0);
        for (const x of o.xrefs) {
          const m = /^Peninei Halakhah, (.+?) (\d+):(\d+)$/.exec(x.ref || ''), b = m && cat.vols[m[1]], tid = b && `${b}-${String(+m[2]).padStart(2, '0')}`;
          let bad = '';
          if (!m) bad = `"${x.text}" points at "${x.ref}", which is not a Peninei Halakha place`;
          else if (!tid || !cat.secs[tid]) bad = `"${x.text}" points at ${x.ref}, a chapter that does not exist`;
          else if (+m[3] > cat.secs[tid]) bad = `"${x.text}" points at section ${m[3]} of ${tid}, which has ${cat.secs[tid]}`;
          else { const max = x.note && (cat.notes[j.lang] || {})[tid]; if (max && x.note > max) bad = `"${x.text}" points at note ${x.note} of ${tid}, which has ${max}`; }
          if (bad) report.fails.xref.push({lang: j.lang, id: j.id, sec: x.sec, what: bad});
        }
        for (const x of todo) {
          const reg = {lang: j.lang, id: j.id, sec: x.sec};
          try {
            if (location_changed(await pg.evaluate(() => location.hash), '#ch-' + j.id)) await go(j.id);
            const res = await pg.evaluate(async ([i, note, total]) => {
              const tick = ms => new Promise(r => setTimeout(r, ms));
              for (let t = 0; t < 40 && (document.querySelector('#reader [data-cl]') || document.querySelectorAll('#reader a.pc-cite-internal').length < total); t++) await tick(100);
              const a = document.querySelectorAll('#reader a.pc-cite-internal')[i]; if (!a) return {err: 'link not found on the page'};
              const from = location.hash; document.querySelectorAll('.toast').forEach(e => e.remove()); a.scrollIntoView({block: 'center'}); a.click();
              let hit = null;
              for (let t = 0; t < 50 && !hit; t++) {
                await tick(100);
                const toast = [...document.querySelectorAll('.toast, [role=status]')].map(e => e.textContent).find(t => /isn.t in the text/i.test(t) && (!note || t.includes(`Note ${note} `)));
                if (toast) return {err: toast.trim().slice(0, 120), hash: location.hash};
                if (note) { const li = [...document.querySelectorAll(`#reader .fnpanel li[value="${note}"], #reader .fnpanel a[id*="ftn" i]:not([id*="ftnref" i]), #reader .fnpanel a[id*="fen" i]:not([id*="fenref" i])`)].find(e => (e.tagName === 'LI' || (e.textContent.match(/\d+/) || [])[0] === String(note)) && !e.closest('.fnpanel').hidden); if (li && document.querySelector('body > .xrback')) hit = {hash: location.hash}; }
                else if (document.querySelector('body > .xrback') && document.querySelector('#reader > section')) hit = {hash: location.hash};
              }
              if (!hit) return {err: 'nothing opened', hash: location.hash};
              hit.back = !!document.querySelector('body > .xrback .xrgo'); hit.from = from;
              return hit;
            }, [x.i, x.note, o.xrefs.length]);
            X.tapped++;
            if (res.err) { report.fails.xref.push({...reg, what: `"${x.text}" (${x.ref}${x.note ? ', note ' + x.note : ''}): ${res.err}`}); continue; }
            const m = /^Peninei Halakhah, (.+?) (\d+):/.exec(x.ref), want = cat.vols[m[1]] + '-' + String(+m[2]).padStart(2, '0');
            if (res.hash !== '#ch-' + want) report.fails.xref.push({...reg, what: `"${x.text}" opened ${res.hash}, not ${want}`});
            if (!res.back) report.fails.xref.push({...reg, what: `"${x.text}": no "Back to where you were" offered`});
            else {
              await pg.evaluate(() => document.querySelector('body > .xrback .xrgo').click());
              await pg.waitForFunction(h => location.hash === h && document.querySelector('#reader > section') && !document.querySelector('body > .xrback'), '#ch-' + j.id, {timeout: 8000})
                .catch(() => report.fails.xref.push({...reg, what: `"${x.text}": "Back to where you were" did not return to ${j.id}`}));
              await pg.waitForTimeout(150);
            }
          } catch (e) { report.fails.xref.push({...reg, what: `"${x.text}": ${String(e.message).split('\n')[0].slice(0, 100)}`}); try { await go(j.id); } catch {} }
        }
      } catch (e) { report.fails.page.push({lang: j.lang, id: j.id, what: String(e.message).split('\n')[0].slice(0, 140)}); }
      if (++done % 25 === 0) log(`${done}/${jobs.length} chapter views`);
    }
    await pg.close();
  };
  await Promise.all(Array.from({length: Math.min(WORKERS, Math.max(1, jobs.length))}, worker));
  await browser.close(); s.close();
  return refs;
}
function location_changed(a, b) { return a !== b; }

// ---------------------------------------------------------------- Sefaria
function refsFromAudit() {   // no browser: the links the citation layer makes over the text we hold
  const f = path.join(OUT, 'audit-refs.json'), a = ['tools/cite_audit.js', '--refs', f, '--top', '1'];
  if (fs.existsSync(path.join(ROOT, 'www/xl'))) a.push('--xl', path.join(ROOT, 'www/xl'));
  execFileSync('node', a, {cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit']});
  const j = JSON.parse(fs.readFileSync(f, 'utf8')), m = new Map();
  for (const [ref, v] of Object.entries(j)) if (!/^Peninei Halakhah, /.test(ref)) m.set(ref, {ref, n: v.n, where: v.ex.map(e => ({lang: Object.keys(v.langs)[0], id: e.split(' ')[0], sec: 0, text: e.split(' ').slice(1).join(' ').slice(0, 60)}))});   // a Peninei Halakha place opens Pearls itself: the browser sweep taps those
  return m;
}
const nums = s => (String(s).match(/\d+/g) || []);
async function checkSefaria(refs) {
  const file = path.join(CACHE, 'sefaria.json'), DAY = 864e5, FRESH = 28 * DAY, RECHECK = 3000;
  let cache = {}; try { cache = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {}
  const now = Date.now(), list = [...refs.keys()];
  const stale = list.filter(r => cache[r] && cache[r].ok && now - cache[r].ts > FRESH).sort((a, b) => cache[a].ts - cache[b].ts).slice(0, RECHECK);
  const queue = [...list.filter(r => !cache[r] || !cache[r].ok), ...stale];   // new ones, earlier failures, then the oldest good answers
  log(`Sefaria: ${list.length} distinct links, ${list.filter(r => cache[r] && cache[r].ok).length} already known good, ${queue.length} to ask`);
  let i = 0, asked = 0, flaky = 0, last = 0, stop = false;
  const headers = {'User-Agent': 'PearlsLinkSweep/1.0 (weekly check that citation links in a free reading app point at real text)'};
  const GAP = 120, CONC = +opt('--sefaria-conc', 4);
  const ask = async ref => {
    const base = 'https://www.sefaria.org/api/v3/texts/' + encodeURIComponent(ref.replace(/\s+/g, '_'));
    const get = async q => {
      for (let a = 0; a < 4; a++) {
        const wait = Math.max(0, last + GAP - Date.now()); last = Date.now() + wait; if (wait) await sleep(wait);
        try {
          const r = await fetch(base + q, {headers, signal: AbortSignal.timeout(30000)});
          if (r.status === 429 || r.status >= 500) { await sleep(2000 * (a + 1) * (a + 1)); continue; }
          return {status: r.status, j: await r.json().catch(() => null)};
        } catch { await sleep(1500 * (a + 1)); }
      }
      return null;
    };
    let r = await get('?version=primary&version=translation&return_format=text_only');
    if (!r) return {unchecked: true};
    let j = r.j, vs = (j && j.versions) || [];
    const has = v => v.some(x => x.text && (Array.isArray(x.text) ? x.text.flat(3).some(t => String(t).trim()) : String(x.text).trim()));
    if (!j || j.error) { const e = j && j.error; if (!e) return r.status >= 400 ? {ok: false, why: `Sefaria answered ${r.status}`} : {unchecked: true}; if (/object has no attribute|Traceback|Internal Server|timed out/i.test(String(e))) return {unchecked: true}; return {ok: false, why: String(e).replace(/<[^>]+>/g, '').slice(0, 140)}; }   // a fault on Sefaria's side is not a finding about our link
    if (!has(vs)) { r = await get('?return_format=text_only'); if (!r) return {unchecked: true}; j = r.j; vs = (j && j.versions) || []; }
    if (!has(vs)) return {ok: false, why: 'no text at this place'};
    // the echo must be the place we asked for, not a whole work or another place
    const want = nums(ref), got = nums(j.ref || '');
    if (want.length && got.length && want.some((n, k) => got[k] !== n && !(k === want.length - 1 && /-/.test(ref)))) return {ok: false, why: `Sefaria gave ${j.ref}, not this place`};
    return {ok: true};
  };
  const t1 = Date.now();
  await Promise.all(Array.from({length: CONC}, async () => {
    while (i < queue.length && !stop) {
      const ref = queue[i++];
      if ((Date.now() - t0) / 6e4 > MAXMIN) { stop = true; break; }
      const res = await ask(ref); asked++;
      if (res.unchecked) { flaky++; continue; }
      cache[ref] = {ok: res.ok, why: res.why || '', ts: Date.now()};
      if (asked % 500 === 0) { log(`Sefaria ${asked}/${queue.length} (${(asked / ((Date.now() - t1) / 1000)).toFixed(1)}/s)`); fs.writeFileSync(file, JSON.stringify(cache)); }
    }
  }));
  fs.writeFileSync(file, JSON.stringify(cache));
  const left = queue.length - i;
  const fails = [];
  for (const [ref, e] of refs) if (cache[ref] && !cache[ref].ok) fails.push({ref, why: cache[ref].why, n: e.n, where: e.where});
  const unknown = list.filter(r => !cache[r]).length;
  return {distinct: list.length, good: list.filter(r => cache[r] && cache[r].ok).length, bad: fails.length, unknown, asked, couldNotReach: flaky, notReached: left, fails};
}

// ---------------------------------------------------------------- run
let refs = null;
if (DO_NOTES) { refs = await runBrowser(); if (!refs && !DO_SEF) { fs.writeFileSync(path.join(OUT, 'report.md'), '# Sweep could not run\n\nPlaywright is missing.\n'); process.exit(2); } }
if (DO_SEF) {
  if (!refs) refs = refsFromAudit();
  report.sefaria = await checkSefaria(refs);
  for (const f of report.sefaria.fails) report.fails.sefaria.push({lang: (f.where[0] || {}).lang, id: (f.where[0] || {}).id, sec: (f.where[0] || {}).sec, what: `${f.ref} — ${f.why}`, ref: f.ref, n: f.n, where: f.where});
}

// ---------------------------------------------------------------- report
const cap = (arr, n) => arr.slice(0, n), place = f => `${f.id || '?'}${f.sec ? ' §' + f.sec : ''} (${f.lang || '?'})`;
const total = Object.values(report.fails).reduce((a, b) => a + b.length, 0);
report.failures = total;
report.fingerprint = crypto.createHash('sha256').update(JSON.stringify(Object.entries(report.fails).map(([k, v]) => [k, v.map(f => [f.lang, f.id, f.sec, f.what])]))).digest('hex').slice(0, 16);
let md = `# Weekly sweep of notes and citation links\n\n${report.when.slice(0, 10)}. ${total ? `**${total} thing${total === 1 ? '' : 's'} to look at.**` : '**Nothing to look at.**'}\n\n`;
if (DO_NOTES) {
  md += `## What was checked\n\n| Language | Chapters | Note marks | Notes | Ways back | Cross-references | Tapped |\n|---|---|---|---|---|---|---|\n`;
  for (const l of LANGS) { const N = report.notes[l] || {chapters: 0, marks: 0, notes: 0, backs: 0}, X = report.xrefs[l] || {links: 0, tapped: 0}; md += `| ${l} | ${N.chapters} | ${N.marks} | ${N.notes} | ${N.backs} | ${X.links} | ${X.tapped} |\n`; }
  md += `\nChapters with no translation in a language are skipped (${report.skipped.length} chapter/language pairs). Hebrew is fetched live and is not swept.\n\n`;
}
if (report.sefaria) { const S = report.sefaria; md += `## Sefaria\n\n${S.distinct} distinct citation links: ${S.good} confirmed on Sefaria, ${S.bad} not, ${S.unknown} not yet checked${S.couldNotReach ? ` (${S.couldNotReach} times Sefaria could not be reached)` : ''}.${S.notReached ? ` The run stopped before asking about ${S.notReached} more; they are asked next time.` : ''}\n\n`; }
const sections = [['notes', 'Footnote marks that do not open their note'], ['back', 'Notes whose way back does not reach their mark'], ['xref', 'Cross-references that do not open an existing place'], ['sefaria', 'Citation links Sefaria has no text for'], ['page', 'Chapters that raised an error']];
for (const [k, title] of sections) {
  const f = report.fails[k]; if (!f.length) continue;
  md += `## ${title} (${f.length})\n\n`;
  for (const x of cap(f, 40)) md += `- ${k === 'sefaria' ? `\`${x.ref}\` — ${x.what.split(' — ')[1]} · ${x.n} link${x.n === 1 ? '' : 's'}, e.g. ${x.where.slice(0, 3).map(w => `${w.id}${w.sec ? ' §' + w.sec : ''} (${w.lang})`).join(', ')}` : `${place(x)}: ${x.what}`}\n`;
  if (f.length > 40) md += `- … and ${f.length - 40} more, all in report.json\n`;
  md += '\n';
}
if (report.warns.orphan.length) md += `Information only: ${report.warns.orphan.length} notes have no mark pointing at them (stray copies are normal), listed in report.json.\n`;
fs.writeFileSync(path.join(OUT, 'report.md'), md); fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
console.log(md);
const unchecked = report.sefaria ? report.sefaria.couldNotReach + report.sefaria.unknown : 0;
// a run that could not ask Sefaria about most of the links is a broken run, not a clean one
process.exit(report.sefaria && report.sefaria.distinct && unchecked > report.sefaria.distinct * 0.1 && !report.sefaria.notReached ? 3 : 0);
