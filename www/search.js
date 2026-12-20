/* Search inside the chapters, in every reading language, forgiving spelling (PEARLS_SEARCH).

   Ahead of time, tools/make_search_index.py writes www/search/<lang>.js (every word a language's chapters use, and
   which chapters and sections hold it: no text) and www/search/dict.js (concepts and translations). This file loads
   them the first time someone searches, only the languages the search needs, and answers in a few milliseconds.
   The lists of where each word is are split into parts (www/search/<lang>/<n>.js): a search downloads only the parts
   of the words it looks up, and is run again when they arrive (pending()). A part that doesn't load (offline) is not
   asked for again for a while, and offline() says so, so the page can say the text wasn't searched.

   A query word is looked up in four steps, each only if the one before found nothing:
   1. the word itself (Hebrew: also without a joined prefix ו ה ב ל מ ש כ when the books use that word far more, and
      then with the yud and vav a short spelling leaves out: חנכה is חנוכה);
   2. its concept: every spelling and translation of the same Hebrew term (Shabbos = Shabbat = Sabbath = Šabat = שבת);
   3. its sound key: transliterations reduced by the rules of every tradition (Ashkenazi, Sephardi, S&P London and
      de Sola–Gaster, Amsterdam and Dutch, Pérez's Brazilian, Spanish j, French 'h and ou) to their consonants;
   4. a typo: the closest words by a weighted Damerau–Levenshtein distance, the likelier word winning (a noisy-channel
      score: how often the books use a word, against how unlikely the slip is).
   Chapters are then ranked with BM25 (app.js puts title and section-title matches first). */
(function () {
  const ALPHA = (() => { let s = ""; for (let c = 0x23; c < 0x7f; c++) if (c !== 0x5c) s += String.fromCharCode(c); return s; })();
  const AI = {}; for (let i = 0; i < ALPHA.length; i++) AI[ALPHA[i]] = i;
  const IDX = {}, WAIT = {};
  let DICT = null;
  const base = (document.currentScript && document.currentScript.src || "").replace(/[^/]*$/, "") + "search/";

  // ---------- folding and the sound key ----------
  const ELIDE = /^(?:[ldjmnstc]|qu|jusqu|lorsqu|puisqu)['’]/;
  function fold(w) {
    return String(w).toLowerCase().replace(ELIDE, "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’'ʿʾ‘`-]/g, "");
  }
  const hfold = w => String(w).replace(/[֑-ׇ"'׳״]/g, "");
  const isHe = w => /[א-ת]/.test(w);
  /* Every tradition's spelling of a Hebrew word comes down to the same consonants once these are made equal:
     ḥ / ch / kh / h / j (Spanish) · sh / sj (Dutch) / ch (French, Portuguese) / x (Portuguese, Pérez; x is never ḥ) ·
     k / c / ck / q / ḳ · ts / tz / z / ẓ · f / ph · t / th / and, in Ashkenazi spelling, s for ת (Shabbos, Esrog) ·
     v / b / w (vet; Dutch w) · doubled letters (dagesh) · y / i / j as a vowel · ng / ʿ for ayin · every vowel
     (kamatz a / o, ei / ai / e, oe / ou / u, oy / o, the closing h of -ah). A word can have more than one key (ch is ḥ
     in English and Spanish but sh in French), so keys() returns all of them and the books' words are keyed once. */
  function base1(w) {
    return fold(w).replace(/tsch/g, "zh").replace(/ck|q(?:u(?=[ei]))?/g, "k").replace(/sch/g, "S").replace(/sh|sj/g, "S").replace(/kh|j/g, "h")
      .replace(/ph/g, "f").replace(/th\b/g, "t").replace(/th/g, "t").replace(/tz|ts|tc|z/g, "z")
      .replace(/c(?=[eiy])/g, "s").replace(/c(?!h)/g, "k").replace(/[wv]/g, "b").replace(/oe|ou/g, "u")
      .replace(/(?<=[aeiou])ng\b/g, "").replace(/ngal|^ng/g, "a");
  }
  // a word's spellings with the vowels kept (to measure how close two spellings are) and its keys (vowels dropped, to find them)
  const FORMS = new Map();
  function forms(w) { let r = FORMS.get(w); if (!r) { if (FORMS.size > 20000) FORMS.clear(); FORMS.set(w, r = forms1(w)); } return r; }
  function forms1(w) {
    if (isHe(w)) return [];
    const b = base1(w), out = new Set();
    for (const v of /ch/.test(b) ? [b.replace(/ch/g, "h"), b.replace(/ch/g, "S")] : [b]) {
      const f = v.replace(/x/g, "S").replace(/y/g, "i").replace(/oi(?=[^aeiou])/g, "o").replace(/(.)\1+/g, "$1").replace(/(?<=[aeiou])h$/, "");
      out.add(f); out.add(f[0] + f.slice(1).replace(/s/g, "t"));   // Ashkenazi s for ת (Shabbos, Esrog), never at the start
    }
    return [...out];
  }
  function keys(w) {
    return [...new Set(forms(w).map(f => f.replace(/[aeiou]+/g, "").replace(/(.)\1+/g, "$1").replace(/h$/, "")))].filter(k => k.length > 1);
  }
  const key = w => keys(w)[0] || "";   // the main key of a word from the books
  // how far apart two spellings are once every tradition's letters are made equal; a vowel for a vowel costs half,
  // so Shabbos is close to Shabbat but Shabbat is not Shavuot
  function near(a, b) { let best = 9; for (const x of forms(a)) for (const y of forms(b)) best = Math.min(best, dist(x, y, 2)); return best; }

  // ---------- loading ----------
  function put(d) {
    const words = d.words.split("\n"), shown = new Map(), at = new Map();
    words.forEach((w, i) => { const p = w.indexOf("|"); if (p > 0) { shown.set(i, w.slice(p + 1)); words[i] = w.slice(0, p); } at.set(words[i], i); });
    const len = d.len, avg = len.reduce((a, b) => a + b, 0) / len.length;
    // post[i]: word i's list once its part has arrived; plen[i]: how long that list is, known at once (how common the word is)
    const post = d.post ? d.post.split("\n") : new Array(words.length), plen = d.post ? post.map(x => x.length) : d.plen.split(",").map(x => parseInt(x, 36));
    IDX[d.lang] = { lang: d.lang, ids: d.ids, len, avg, words, shown, at, post, plen, parts: d.post ? 0 : d.parts, b: d.b, wait: {}, cache: new Map(), byKey: null, kat: 0 };
    // the sound keys of every word are worked out a little at a time while the page is idle, not on the first keystroke
    // (all at once it held a slow phone for over a second)
    const idle = window.requestIdleCallback || (f => setTimeout(() => f({ timeRemaining: () => 8 }), 60));
    idle(function go(dl) { while (!keyStep(d.lang)) if (dl.timeRemaining() < 3) return idle(go, { timeout: 1500 }); }, { timeout: 4000 });
  }
  function part(lang, b, s, build) {
    const ix = IDX[lang]; if (!ix) return;
    if (build && ix.b && build !== ix.b) {   // the site was updated since the word list came: fetch the new one, then search again
      if (!ix.stale) { ix.stale = true; delete WAIT[lang];
        const p = script(base + lang + ".js?b=" + build).catch(() => failed()).finally(() => { inflight.delete(p); }); inflight.add(p); batch = null; }
      return;
    }
    s.split("\n").forEach((x, j) => { ix.post[b + j * ix.parts] = x; });
  }
  function dict(s, terms, names) {
    // concepts: each line is one Hebrew term with its spellings and translations, "lang:word:score|…"
    const concept = new Map(), group = [], multi = [], curated = [];
    for (const line of s.split("\n")) {
      if (!line) continue;
      const g = group.length, mem = []; group.push(mem); curated.push(line[0] === "*");
      for (const it of line.replace(/^\*/, "").split("|")) {
        const a = it.lastIndexOf(":"), l = it.slice(0, 2), w = it.slice(3, a), sc = +it.slice(a + 1) / 100, id = l + ":" + w;
        mem.push({ l, w, s: sc });
        if (!concept.has(id)) concept.set(id, []); concept.get(id).push(g);
        if (w.includes(" ")) multi.push({ l, w, g });
      }
    }
    multi.sort((a, b) => b.w.length - a.w.length);
    DICT = { concept, group, multi, curated, terms: new Set(), termWords: new Set((terms || "").split(" ")), names: new Set((names || "").split(" ")) };
    for (const t of DICT.termWords) for (const k of keys(t)) DICT.terms.add(k);
  }
  function script(src) {
    return new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.async = true; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  }
  function need(langs) {
    const all = [...new Set(langs)].filter(l => !IDX[l]).map(l => WAIT[l] = WAIT[l] || script(base + l + ".js").catch(() => { delete WAIT[l]; failed(); }));
    if (!DICT) all.push(WAIT.dict = WAIT.dict || script(base + "dict.js").catch(() => { delete WAIT.dict; failed(); }));
    return Promise.all(all);
  }
  const has = l => !!IDX[l];
  // a file that didn't load (no connection) is not asked for again for a while, or every keystroke would wait on it
  let lastFail = 0;
  const failed = () => { lastFail = Date.now(); }, offline = () => Date.now() - lastFail < 20000;
  window.addEventListener("online", () => { lastFail = 0; });
  // the parts still on their way, as one promise (the same one until another part is asked for), or null
  const inflight = new Set(); let batch = null;
  function want(ix, b) {
    if (ix.wait[b] || offline()) return;
    const p = ix.wait[b] = script(base + ix.lang + "/" + b + ".js" + (ix.b ? "?b=" + ix.b : "")).catch(() => { delete ix.wait[b]; failed(); }).finally(() => { inflight.delete(p); });
    inflight.add(p); batch = null;
  }
  const pending = () => !inflight.size ? null : batch || (batch = Promise.all([...inflight]).then(() => {}));

  // ---------- postings ----------
  function postings(lang, i) {   // [[chapter id, section, tf]]
    const ix = IDX[lang]; let r = ix.cache.get(i); if (r) return r;
    const s = ix.post[i]; r = []; let c = -1, p = 0;
    if (s === undefined) { want(ix, i % ix.parts); return r; }   // its part is on its way: the search runs again when it comes
    const num = () => { const a = s[p++]; if (a !== ALPHA[0]) return AI[a] - 1; const v = AI[s[p]] * ALPHA.length + AI[s[p + 1]]; p += 2; return v; };
    while (p < s.length) {
      c += num() + 1;
      let sec, b; const a = s[p++];
      if (a !== ALPHA[0]) { const v = AI[a] - 1; sec = v >> 2; b = v & 3; } else { sec = AI[s[p]]; b = AI[s[p + 1]]; p += 2; }
      r.push([ix.ids[c], sec, [1, 2, 3.5, 6][b], c]);
    }
    ix.cache.set(i, r); return r;
  }
  function keyStep(lang, n = 400) {   // the next n words' sound keys; true once every word has one
    const ix = IDX[lang]; if (ix.byKey) return true;
    const m = ix.keying || (ix.keying = new Map()), W = ix.words, end = Math.min(W.length, ix.kat + n);
    for (let i = ix.kat; i < end; i++) { const w = W[i]; if (/^[a-z]/.test(w)) { const k = key(w); if (k) { const a = m.get(k); a ? a.push(i) : m.set(k, [i]); } } }
    ix.kat = end; if (end < W.length) return false;
    ix.byKey = m; ix.keying = null; return true;
  }
  function byKey(lang) {
    while (!keyStep(lang, 1e9));
    return IDX[lang].byKey;
  }

  // ---------- typos ----------
  const ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"], POS = {};
  ROWS.forEach((r, y) => [...r].forEach((c, x) => POS[c] = [x + y * .5, y]));
  const VOW = new Set("aeiouy");
  // the vowels the traditions write differently: kamatz a / o (brocho), sheva and tsere e / i / a, holam o / u (Ashkenazi
  // oi, Yiddish u), shuruk u / i (kiddish). Any other pair is a different word more often than not (kiddush is not kaddish).
  const VSUB = { ao: .25, ei: .4, ae: .4, ou: .4, ui: .5, iy: 0 };
  // a vowel added or dropped between two consonants is a sheva (bracha / berakha) and costs half; next to another vowel
  // it changes the word (shabbot is not shavuot)
  const vdel = (s, k) => VOW.has(s[k]) ? (VOW.has(s[k - 1]) || VOW.has(s[k + 1]) ? .8 : .5) : 1;
  function sub(a, b) {
    if (a === b) return 0;
    if (VOW.has(a) && VOW.has(b)) return VSUB[a + b] || VSUB[b + a] || .8;   // a vowel for a vowel: cheap where the traditions differ
    const p = POS[a], q = POS[b];
    if (p && q && Math.abs(p[0] - q[0]) <= 1 && Math.abs(p[1] - q[1]) <= 1) return .6;   // the key next to it
    return 1;
  }
  function dist(a, b, max) {   // weighted Damerau–Levenshtein, given up past max
    const n = a.length, m = b.length; if (Math.abs(n - m) > max) return max + 1;
    let pp = null, p = Array.from({ length: m + 1 }, (_, j) => j), c;
    for (let i = 1; i <= n; i++) {
      c = [i]; let lo = i;
      for (let j = 1; j <= m; j++) {
        // a doubled letter dropped or added costs little, a vowel half (bracha / berakha)
        const da = a[i - 1] === a[i - 2] ? .4 : vdel(a, i - 1), ib = b[j - 1] === b[j - 2] ? .4 : vdel(b, j - 1);
        let v = Math.min(p[j] + da, c[j - 1] + ib, p[j - 1] + sub(a[i - 1], b[j - 1]));
        if (pp && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, pp[j - 2] + .7);
        c[j] = v; if (v < lo) lo = v;
      }
      if (lo > max) return max + 1;
      pp = p; p = c;
    }
    return p[m];
  }
  function typo(w, langs) {
    const he = isHe(w), max = w.length <= 3 ? 0 : w.length <= 5 ? 1 : 2;
    if (!max) return null;
    let best = null;
    for (const l of langs) {
      if (!IDX[l] || (l === "he") !== he) continue;
      const ix = IDX[l];
      for (let i = 0; i < ix.words.length; i++) {
        const v = ix.words[i]; if (Math.abs(v.length - w.length) > max || (he !== isHe(v[0]))) continue;
        const d = dist(w, v, max); if (d > max) continue;
        const df = ix.plen[i] / 2;
        const sc = Math.log(1 + df) - 3 * d;   // noisy channel: P(word) x P(slip | word)
        if (!best || sc > best.sc) best = { sc, l, i, w: v, d };
      }
    }
    return best;
  }

  // ---------- one query word -> the words it stands for ----------
  const HE_PRE = ["ו", "ה", "ב", "ל", "מ", "כ", "ש", "וה", "וב", "ול", "ומ", "וש", "שה", "שב", "של", "בה", "לה", "מה", "כש", "וכ"];
  const plurals = w => w.length < 4 ? [] : [...new Set(/(?:ies)$/.test(w) ? [w.slice(0, -3) + "y"] : /(?:ses|xes|ches|shes|oes)$/.test(w) ? [w.slice(0, -2)]
    : /[^si]s$/.test(w) ? [w.slice(0, -1)]   /* not -is: beis is Beit, not bei */ : /x$/.test(w) ? [w.slice(0, -1)] : /y$/.test(w) ? [w.slice(0, -1) + "ies", w + "s"] : /(?:s|x|z|ch|sh)$/.test(w) ? [w + "es"] : [w + "s", w + "es"])];
  // the same word is looked up on every keystroke while the rest of the query is typed: keep the answers (the indexes never change)
  const MEMO = new Map();
  /* Hebrew written with fewer matres lectionis: the books' words that are the typed word with only ו and י added
     (חנכה: חנוכה; ערוב: עירוב, never ערב). Keyed by the word with every ו and י after its first letter dropped. */
  const heBare = w => w[0] + w.slice(1).replace(/[וי]/g, "");
  function fuller(q) {
    const ix = IDX.he; if (!ix || q.length < 2) return [];
    if (!ix.bare) { ix.bare = new Map(); ix.words.forEach((w, i) => { if (!/[א-ת]/.test(w[0])) return; const k = heBare(w); const a = ix.bare.get(k); a ? a.push(i) : ix.bare.set(k, [i]); }); }
    const sub = (a, b) => { let j = 0; for (const c of b) if (c === a[j]) j++; else if (c !== "ו" && c !== "י") return false; return j === a.length; };
    return (ix.bare.get(heBare(q)) || []).filter(i => ix.words[i].length > q.length && sub(q, ix.words[i])).sort((a, b) => ix.plen[b] - ix.plen[a]).slice(0, 3);
  }
  /* the books' own form of a typed Hebrew word, for app.js to search instead (titles and text alike), or null:
     without a joined prefix when the books use that word far more often (בקידוש: קידוש; שבת stays שבת), else, for a word
     the books don't have, its fuller spelling (ערוב: עירוב, תפלין: תפילין) */
  function heNorm(w) {
    const ix = IDX.he, q = hfold(w); if (!ix || !isHe(q) || q.length < 3 || /["'׳״]/.test(w) || (DICT && DICT.concept.has("he:" + q))) return null;   // an abbreviation (לשה"ר) or a term the dictionary knows is searched as typed
    const f = r => { const i = ix.at.get(r); return i === undefined ? 0 : ix.plen[i]; }, fw = f(q);
    const bare = HE_PRE.filter(p => q.startsWith(p) && q.length - p.length >= 3).map(p => q.slice(p.length)).sort((a, b) => f(b) - f(a));
    if (bare.length && (f(bare[0]) >= 4 * Math.max(1, fw) || (fw <= 80 && f(bare[0]) >= 2 * fw) || (DICT && DICT.concept.has("he:" + bare[0]) && f(bare[0]) > fw))) return bare[0];   // (plen: how long a word's list is, about how many chapters use it; a term the dictionary knows, בהבדלה: הבדלה, needs only to be the commoner one)
    if (fw) return null;
    for (const r of [q, ...bare]) { const i = fuller(r)[0]; if (i !== undefined) return ix.words[i]; }
    return null;
  }
  function lookup(w, langs, opt) {
    const mk = w + "\u0001" + langs.join(",") + (opt && opt.noTypo ? "\u0001n" : "");
    if (MEMO.has(mk)) return MEMO.get(mk);
    const r = lookup1(w, langs, opt); if (MEMO.size > 4000) MEMO.clear(); MEMO.set(mk, r); return r;
  }
  function lookup1(w, langs, opt) {
    const out = new Map(), q = isHe(w) ? hfold(w) : fold(w);
    const take = (l, i, wt, how) => { const id = l + ":" + i, o = out.get(id); if (!o || o.wt < wt) out.set(id, { l, i, wt, how }); };
    const exact = (l, form, wt, how) => { const ix = IDX[l]; if (!ix) return false; const i = ix.at.get(form); if (i === undefined) return false; take(l, i, wt, how); return true; };
    let found = false, fix = null;
    if (isHe(q)) {
      if (exact("he", q, 1, "word")) found = true;
      for (const p of HE_PRE) if (exact("he", p + q, .95, "word")) found = true;
    } else for (const l of langs) if (l !== "he") {
      if (exact(l, q, 1, "word")) found = true;
      // one and many count as the same word, as in every search engine (candle / candles, vela / velas, loi / lois / lieux)
      for (const v of plurals(q)) if (exact(l, v, .95, "word")) found = true;
    }
    // concepts: spellings and translations of the same word count as the word itself (Sabbath finds what Shabbos finds)
    const concepts = new Set(), tryConcept = (l, f, onlyCurated) => { for (const g of (DICT && DICT.concept.get(l + ":" + f)) || []) if ((DICT.curated[g] || !onlyCurated) && DICT.group[g].some((m, j) => m.l === l && m.w === f && (DICT.curated[g] ? m.s >= .85 : j === 0 || m.s >= .95))) concepts.add(g); };
    if (isHe(q)) { tryConcept("he", q); for (const p of HE_PRE) if (q.startsWith(p) && q.length - p.length > 1) tryConcept("he", q.slice(p.length)); }
    if (isHe(q) && IDX.he) {
      const ix = IDX.he, fw = ix.at.has(q) ? ix.plen[ix.at.get(q)] : 0;
      const bare = HE_PRE.filter(p => q.startsWith(p) && q.length - p.length >= 3).map(p => q.slice(p.length));
      // a prefix on the typed word (בקידוש, והקידוש, שבהבדלה): the word without it counts too, but only when the books use
      // that word far more often than the whole one, so a word whose first letter is its own (שבת is not ש + בת) stays itself
      for (const r of bare) { const i = ix.at.get(r); if (i !== undefined && ix.plen[i] >= 4 * Math.max(1, fw)) { take("he", i, .9, "word"); found = true; tryConcept("he", r); } }
      // written without the yud or vav the books add (ktiv ḥaser: חנכה, סכה, תפלין, ערוב): the fuller spellings of it
      if (!found) for (const r of [q, ...bare]) for (const i of fuller(r)) { take("he", i, .85, "spelling"); found = true; tryConcept("he", ix.words[i]); }
    }
    else for (const l of ["en", "es", "pt", "fr"]) tryConcept(l, q);
    if (!found && !isHe(q)) for (const l of langs) if (l !== "he") {
      // a word the books write with its Hebrew article joined on (Ha-gomel, Ha-motzi: hagomel), or with or without the
      // closing h (Onah: Ona, genizah: geniza), is the same word
      for (const v of [q.length > 3 && "ha" + q, /[aeiou]h$/.test(q) && q.slice(0, -1), /[aeiou]$/.test(q) && q + "h"]) if (v && exact(l, v, .95, "spelling")) { found = true; tryConcept(l, v, true); }
    }
    const own = concepts.size;   // concepts of the word itself, before its spellings add theirs
    // the sound key: other spellings of a Hebrew term, in every tradition. Only for Hebrew terms: a real word the books
    // use ("milk", "carne") is not read as a transliteration, or milk would find melekh.
    const T = DICT ? DICT : { terms: new Set(), termWords: new Set() };
    // a candidate spelling must be a Hebrew term: a known one, or a word that stands in the books of two languages
    // (Pinḥas, Shabbat), not a plain French or Spanish word that happens to sound alike (mouche, mâche)
    const termish = v => T.termWords.has(v) || ["en", "es", "pt", "fr"].filter(l => IDX[l] && IDX[l].at.has(v)).length > 1;
    // a word the books already have as typed takes only spellings that sound exactly the same (tefillin: tefilin), not a
    // near one, which is usually another word (shabbat is not Shevat, maaser is not matir, hallel is not ḥalal)
    const spell = (form, wt, tight) => { for (const k of keys(form)) if (T.terms.has(k)) for (const l of langs) { if (l === "he" || !IDX[l]) continue;
      for (const i of byKey(l).get(k) || []) { const v = IDX[l].words[i]; if (!termish(v)) continue;
        const d = near(form, v); if (d > (tight ? .3 : form.length <= 7 ? .6 : form.length <= 10 ? 1 : 1.5)) continue;
        take(l, i, wt * (1 - .15 * d) * (1 - .1 * Math.min(4, dist(form, v, 4))), "spelling");   /* the same letters break ties: shavuout is Shavuot, not Shevut */ found = true; if (d <= .3) tryConcept(l, v, true); } } };   // a spelling joins only checked concepts: a learned pair two steps away is noise
    const inEn = IDX.en && IDX.en.at.has(q);
        // a rare word with no translation of its own (shabbos is in six chapters) is read as a transliteration too
    const rare = !concepts.size && !(IDX.en && IDX.en.at.has(q) && IDX.en.plen[IDX.en.at.get(q)] / 2 > 20);
    // a word not in the books at all, spelled in another tradition (vestos, geirus, beis, pas: Vestot, geirut, Beit, pat):
    // any book word that sounds exactly the same counts, even one the dictionary doesn't list as a Hebrew term. Only an
    // exact sound match (s for ת, a vowel for a vowel), so a misspelled English word is still left to the typo check.
    if (!isHe(q) && !found && q.length > 2) for (const k of keys(q)) for (const l of langs) { if (l === "he" || !IDX[l]) continue;
      for (const i of byKey(l).get(k) || []) { const v = IDX[l].words[i]; if (near(q, v) > .25 || (/w/.test(v) && !/w/.test(q))) continue; take(l, i, .9, "spelling"); found = true; tryConcept(l, v, true); } }   // w is only Dutch for ו: cholov is not hollow
    // (a word the dictionary already knows by name, benching for Birkat Ha-mazon, is not read as a sound-alike: not Benish)
    if (!isHe(q) && ((!found && !own) || T.termWords.has(q) || rare)) spell(q, .95, found);
    for (const g of concepts) for (const m of DICT.group[g]) {
      if (m.s < .85) continue;   // a weak learned pair is not the same word
      if (!langs.includes(m.l)) continue;   // only in the languages being searched (an English reader never sees French text)
      const wt = .9 * Math.min(1, m.s + .1);
      if (m.l === "he") { if (m.w.includes(" ")) continue; if (exact("he", m.w, wt, "translation")) found = true; continue; }
      if (m.w.includes(" ")) continue;   // a phrase member is matched by app.js, word by word
      if (exact(m.l, m.w, wt, "translation")) found = true;
      if (T.termWords.has(m.w)) spell(m.l === "fr" ? m.w.replace(/ch/g, "sh") : m.w, wt * .95);   // French ch is always sh (chavouot is not havot)   // and its spellings in every language (pt cashrut, fr cacherout)
    }
    // a word the dictionary knows (bentching) is not a typo, even when the books only have its phrase (Birkat Ha-mazon):
    // app.js searches the phrases (same()), so it is never "corrected" to a word that merely looks like it (bewitching)
    if (!found && !own && !(opt && opt.noTypo)) {
      const t = typo(q, langs);
      if (t) { fix = IDX[t.l].shown.get(t.i) || t.w; take(t.l, t.i, .8, "typo"); return { ...lookup(t.w, langs), fix, from: w }; }
    }
    // two readings of one word: a plain word of the books (Portuguese pinhos, pine trees) and a Hebrew name or term that
    // sounds the same (Pinḥas). app.js chooses between them by the reader's other words and offers the other reading.
    // (a spelling that only doubles a letter, kaparot for kapparot, is the same word, not a second reading)
    const ex = [...out.values()], plain = ex.some(t => t.how === "word") && !own && !termish(q) && ex.some(t => t.how === "spelling" && IDX[t.l].words[t.i].replace(/(.)\1/g, "$1") !== q.replace(/(.)\1/g, "$1"));
    return { terms: ex, fix, found: out.size > 0, ambig: plain, phrases: [...concepts].flatMap(g => DICT.group[g].filter(m => m.w.includes(" "))) };
  }

  // ---------- chapters for a word, BM25 ----------
  function chapters(terms) {   // Map chapter id -> {s: score, sec, df}
    const res = new Map(), k1 = 1.2, b = .75;
    for (const t of terms) {
      const ix = IDX[t.l], ps = postings(t.l, t.i), N = ix.ids.length, df = ps.length;
      const idf = Math.log(1 + (N - df + .5) / (df + .5));
      for (const [id, sec, tf, c] of ps) {
        const s = t.wt * idf * tf * (k1 + 1) / (tf + k1 * (1 - b + b * ix.len[c] / ix.avg));
        const o = res.get(id);
        if (!o || s > o.s) res.set(id, { s, sec, df, how: t.how, t });
      }
    }
    return res;
  }

  // ---------- a word still being typed: the book words it begins (shabbo -> Shabbos, cand -> candle, candles) ----------
  function prefix(w, langs, max = 12) {
    const q = isHe(w) ? hfold(w) : fold(w), out = [];
    if (q.length < 2) return out;
    for (const l of langs) {
      const ix = IDX[l]; if (!ix || isHe(q) !== (l === "he")) continue;
      if (!ix.sorted) ix.sorted = ix.words.map((x, i) => i).sort((a, b) => ix.words[a] < ix.words[b] ? -1 : ix.words[a] > ix.words[b] ? 1 : 0);
      const S = ix.sorted; let lo = 0, hi = S.length;
      while (lo < hi) { const m = (lo + hi) >> 1; if (ix.words[S[m]] < q) lo = m + 1; else hi = m; }
      const hits = [];
      for (let j = lo; j < S.length && ix.words[S[j]].startsWith(q); j++) hits.push(S[j]);
      // the most used words first: a reader typing "cand" means candles, not candelabra
      hits.sort((a, b) => ix.plen[b] - ix.plen[a]);
      for (const i of hits.slice(0, max)) out.push({ l, i, wt: ix.words[i] === q ? 1 : .85, how: "prefix" });
    }
    return out;
  }

  // the other names of a word or phrase in the dictionary's checked concepts (day of atonement: yom kippur; bentching:
  // birkat hamazon, grace after meals), in English and the given languages, so app.js can look for each in the titles
  function same(text, langs) {
    if (!DICT) return [];
    const he = isHe(text), q = he ? hfold(text) : text.split(/\s+/).map(fold).join(" "), out = new Set();
    for (const l of he ? ["he"] : ["en", "es", "pt", "fr"]) for (const g of DICT.concept.get(l + ":" + q) || []) {
      if (!DICT.curated[g]) continue;
      for (const m of DICT.group[g]) if (m.s >= .85 && m.w !== q && (m.l === "en" || langs.includes(m.l)) && m.l !== "he") out.add(m.w);
    }
    return [...out];
  }
  const isTerm = w => !!DICT && DICT.names.has(fold(w));   // a name the books capitalise (Sukkot, Pinḥas), shown so
  window.PEARLS_SEARCH = { IDX, put, part, dict, need, has, pending, offline, fold, keys, lookup, heNorm, prefix, chapters, dist, near, typo, isTerm, same,
    get ready() { return !!DICT; } };
})();
