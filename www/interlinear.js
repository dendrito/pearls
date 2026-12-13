/* Word by word (second site only, FEATURES.interlinear): under each Hebrew word of Peninei Halakha, its transliteration
   and/or its meaning in the reader's language. The Hebrew is Har Bracha's text exactly as published; nothing in it changes.
   The words are only wrapped so a gloss can sit under each one, and the glosses are labelled "AI translation" (no
   official word-by-word translation exists: Har Bracha translates sentence by sentence).

   Where the glosses come from, in order:
   1. il/BB-CC.js, made ahead of time (tools/make_il.py from work/il/BB-CC.json): PEARLS_IL.put(id, {sec: {form: [tr, en, es, pt, fr]}}).
   2. /api/gloss (functions/api/gloss.js), which writes a section the first time anyone opens it and keeps it for everyone.
      It answers 503 when no API key is set, and then the section says its glosses aren't ready yet.
   A word is looked up by its form without vowel points or cantillation, first in its own section, then in the chapter. */
(() => {
  "use strict";
  const COLS = ["tr", "en", "es", "pt", "fr"];
  const WORD = /[א-ת֑-ֽֿ-ׇ]+(?:["'׳״][א-ת֑-ֽֿ-ׇ]+)*['׳]?/g;
  const norm = w => w.replace(/[֑-ֽֿ-ׇ]/g, "").replace(/״/g, '"').replace(/׳/g, "'").replace(/^["']+|"+$/g, "");
  const store = {};          // id -> sec -> form -> {tr, en, ...}
  const tried = {};          // id -> Promise for the static file
  const asked = {};          // id:sec:lang -> Promise for the API
  function put(id, data) {
    const ch = store[id] || (store[id] = {});
    for (const sec in data) {
      const s = ch[sec] || (ch[sec] = {});
      for (const f in data[sec]) { const row = data[sec][f], o = s[f] || (s[f] = {}); COLS.forEach((c, i) => { if (row[i]) o[c] = row[i]; }); }
    }
  }
  function loadStatic(id) {
    if (tried[id]) return tried[id];
    return (tried[id] = new Promise(res => {
      const s = document.createElement("script"); s.src = `il/${id}.js`; s.async = true;
      s.onload = () => res(true); s.onerror = () => { s.remove(); res(false); };
      document.head.appendChild(s);
    }));
  }
  const api = () => /^https?:$/.test(location.protocol) && window.PEARLS_EDITION === "study";
  function look(id, sec, f) {
    const ch = store[id]; if (!ch) return null;
    if (ch[sec] && ch[sec][f]) return ch[sec][f];
    for (const k in ch) if (ch[k][f]) return ch[k][f];
    return null;
  }
  function missing(el, id, sec, lang, need) {
    return [...new Set([...el.querySelectorAll(".il-w")].map(w => w.dataset.f))].filter(f => { const e = look(id, sec, f); return !e || !e.tr || (need === "gl" && !e[lang]); });
  }
  async function askApi(el, id, sec, lang, forms) {
    const k = `${id}:${sec}:${lang}`;
    if (!asked[k]) asked[k] = (async () => {
      const text = [...el.querySelectorAll(".il-h")].map(x => x.textContent).join(" ");
      const r = await fetch("/api/gloss", { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ id, sec, lang, words: forms, text: text.slice(0, 20000) }) });
      if (!r.ok) { const e = new Error("gloss " + r.status); e.status = r.status; throw e; }
      const j = await r.json(), add = {};
      for (const w of j.words || []) add[w.w] = [w.tr, lang === "en" ? w.g : "", lang === "es" ? w.g : "", lang === "pt" ? w.g : "", lang === "fr" ? w.g : ""];
      put(id, { [sec]: add });
    })();
    return asked[k];
  }
  /* wrap every Hebrew word of el once; footnote markers, links' href and anything already wrapped stay as they are */
  function wrap(el) {
    if (el.dataset.ilw) return; el.dataset.ilw = 1;
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodes = [];
    while (w.nextNode()) { const n = w.currentNode; if (/[א-ת]/.test(n.nodeValue) && !n.parentElement.closest(".il-w,.il-note,script,style,sup,button")) nodes.push(n); }
    for (const n of nodes) {
      const frag = document.createDocumentFragment(), s = n.nodeValue; let last = 0, m;
      WORD.lastIndex = 0;
      while ((m = WORD.exec(s))) {
        if (m.index > last) frag.appendChild(document.createTextNode(s.slice(last, m.index)));
        const sp = document.createElement("span"); sp.className = "il-w"; sp.dataset.f = norm(m[0]);
        sp.innerHTML = `<span class="il-h"></span><span class="il-t" lang="en"></span><span class="il-g"></span>`;
        sp.firstChild.textContent = m[0]; frag.appendChild(sp); last = m.index + m[0].length;
      }
      if (last < s.length) frag.appendChild(document.createTextNode(s.slice(last)));
      n.replaceWith(frag);
    }
  }
  function fill(el, id, sec, lang) {
    let n = 0, had = 0;
    el.querySelectorAll(".il-w").forEach(w => {
      const e = look(id, sec, w.dataset.f); n++;
      w.children[1].textContent = (e && e.tr) || ""; w.children[2].textContent = (e && e[lang]) || ""; w.children[2].lang = lang;
      if (e && e.tr) had++;
    });
    return { n, had };
  }
  const NOTE = {
    on: "Word by word: the Hebrew is Har Bracha's text, unchanged. The transliteration and the meaning under each word are an AI translation, not Har Bracha's.",
    wait: "Writing the word-by-word translation for this section…",
    none: "The word-by-word translation of this section isn't ready yet.",
    part: "Some words in this section have no word-by-word translation yet.",
    off: "The word-by-word translation needs a connection the first time a section is opened."
  };
  function note(el, kind) {
    let p = el.querySelector(":scope > .il-note");
    if (!p) { p = document.createElement("p"); p.className = "il-note"; p.lang = "en"; p.dir = "ltr"; el.prepend(p); }
    p.innerHTML = `<span class="aitag sm">AI translation</span> <span></span>`;
    p.lastChild.textContent = NOTE.on + (kind && kind !== "on" ? " " + NOTE[kind] : "");
  }
  /* opts: {id, sec, lang, tr, gl}. Returns a promise that settles when the section has what it can get. */
  async function apply(el, o) {
    if (!el || !(o.tr || o.gl)) return;
    const sec = String(o.sec || el.dataset.sec || 0);
    wrap(el); el.classList.add("il"); el.classList.toggle("il-tr", !!o.tr); el.classList.toggle("il-gl", !!o.gl);
    await loadStatic(o.id);
    let f = fill(el, o.id, sec, o.lang), need = missing(el, o.id, sec, o.lang, o.gl ? "gl" : "tr");
    if (!need.length) { note(el, "on"); return; }
    if (!api()) { note(el, f.had ? "part" : "none"); return; }
    note(el, "wait");
    try { await askApi(el, o.id, sec, o.lang, need); f = fill(el, o.id, sec, o.lang); need = missing(el, o.id, sec, o.lang, o.gl ? "gl" : "tr"); note(el, need.length ? "part" : "on"); }
    catch (e) { delete asked[`${o.id}:${sec}:${o.lang}`]; note(el, e.status ? (f.had ? "part" : "none") : "off"); }
  }
  /* turn it off again: the words go back to plain text, exactly as the page had them */
  function unwrap(el) {
    if (!el || !el.dataset.ilw) return;
    el.querySelectorAll(".il-w").forEach(w => w.replaceWith(document.createTextNode(w.firstChild.textContent)));
    el.querySelectorAll(":scope > .il-note").forEach(p => p.remove());
    el.classList.remove("il", "il-tr", "il-gl"); delete el.dataset.ilw; el.normalize();
  }
  window.PEARLS_IL = { put, apply, unwrap, norm, store, COLS };
})();
