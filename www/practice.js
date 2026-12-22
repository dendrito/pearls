/* Practise what you read (22 Dec 2026; Curió: "build educational options that use material from the quiz and the
   PH itself"). Four ways to go back over a chapter, each made only from the chapter's own text as the reader is
   reading it (Har Bracha's text, or our AI translation, labelled as one), never a sentence or a wrong answer of ours:

   - gap:     one of its sentences with one word hidden; type it, ask for its first letter, or show it (retrieval practice);
   - order:   one of its sentences cut into pieces, to put back in order;
   - section: one of its lines, and which of the chapter's section titles it comes from (the chapter's shape);
   - recall:  a section hides, the reader writes or says what it said, then compares (free recall). Nothing is kept.

   No timer, no score, nothing counted up, and every step has a way to see the answer. A set is at most 5 rounds;
   "round 2 of 5" only says how far the end is. The text is shown exactly as it stands in the chapter: a word is hidden,
   or a sentence cut into pieces, and nothing is ever reworded.

   app.js gives open(kind, ctx): ctx = { sections: [{n, title, body, lang, ai}], credit(n) -> html, go(n), done() }.
   Every word of the interface here is English and goes through ui-lang.js like the rest of the app; the text of the book
   carries its own lang, so the interface translator leaves it alone. */
window.PEARLS_PRACTICE = (() => {
  const ROUNDS = 5;
  const STOP = {   // short function words never hidden (the long, rare words of a sentence are the ones worth recalling)
    en: "about after again against also although another because before being between both cannot could does doing during each either every first from have having however into itself just later made many might more most much must never only other should since some still such than that their them then there these they thing things this those though through under until upon very were what when where whether which while whom whose will with within without would your",
    es: "aunque antes cada como cuando desde después donde durante entre esta este esto estos estas hasta luego mientras mismo misma nuestro nuestra otra otro otros otras para pero porque puede pueden según siempre sobre solo también tanto todas todos todo una unos unas",
    pt: "ainda antes assim cada como contudo depois desde durante entre esta este isto estes estas mesmo mesma nosso nossa outra outro outros outras para pela pelo pelos pelas pode podem porque quando segundo sempre sobre somente também tanto todas todos todo umas uns",
    fr: "afin ainsi alors après aussi autre autres avant avec cela celle celui cette comme dans depuis donc elle elles encore entre leur leurs lorsque mais même nous parce pendant peut peuvent pour quand quelque sans selon sont sous toujours tous tout toute toutes très",
    he: "אבל אולם אחרי אינו אינה אלא אשר במקום הוא היא הם הן היה היו הזה הזאת כאשר כדי כיוון לכן לפני משום עוד עליו עליה שהוא שהיא שלא שיש"
  };
  const stops = {};
  const stopFor = l => stops[l] || (stops[l] = new Set((STOP[l] || STOP.en).split(" ")));
  const fold = s => String(s || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "")
    .replace(/[ךםןףץ]/g, c => "כמנפצ"["ךםןףץ".indexOf(c)]);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const isHe = l => l === "he";

  /* the sentences of a section's text, footnote marks and notes left out, as written */
  function sentences(body) {
    const out = [];
    if (!body) return out;
    for (const p of body.querySelectorAll(":scope > p, :scope > ul > li, :scope > ol > li, :scope > blockquote > p")) {
      if (p.closest(".footnotes, .fnfold, .secfoot, .phcredit, .foot, .note")) continue;
      const c = p.cloneNode(true); c.querySelectorAll("sup, .fn, .aitag, button, script, style").forEach(e => e.remove());
      const txt = c.textContent.replace(/\s+/g, " ").trim(); if (!txt) continue;
      for (const m of txt.split(/(?<=[.!?…:;]["”’»)\]]?)\s+/u)) { const x = m.trim(); if (x) out.push(x); }
    }
    return out;
  }
  const words = s => s.split(" ").filter(Boolean);
  /* A sentence that reads well alone: whole, not a reference list, not a heading. */
  const plain = s => !/\d/.test(s) && !/[()[\]]/.test(s) && /[.!?…]["”’»]?$/.test(s);
  function pool(ctx, min, max) {
    const all = [];
    ctx.sections.forEach(sec => sentences(sec.body).forEach(s => { const n = words(s).length; if (n >= min && n <= max) all.push({ sec, s }); }));
    const good = all.filter(x => plain(x.s));
    return good.length >= 3 ? good : all;
  }
  /* each set takes its rounds from as many different sections as it can */
  function spread(items, n) {
    const by = new Map(); shuffle(items).forEach(x => { if (!by.has(x.sec.n)) by.set(x.sec.n, []); by.get(x.sec.n).push(x); });
    const lists = shuffle([...by.values()]), out = [];
    while (out.length < n && lists.some(l => l.length)) lists.forEach(l => { if (l.length && out.length < n) out.push(l.shift()); });
    return out;
  }

  /* gap: the rarest long word of the sentence in this chapter is the one hidden */
  function gapItems(ctx) {
    const freq = new Map(), lang = ctx.sections[0] && ctx.sections[0].lang;
    ctx.sections.forEach(sec => sentences(sec.body).forEach(s => words(s).forEach(w => { const f = fold(w); freq.set(f, (freq.get(f) || 0) + 1); })));
    const items = [];
    pool(ctx, 8, 40).forEach(x => {
      const ws = words(x.s), stop = stopFor(x.sec.lang), minLen = isHe(x.sec.lang) ? 4 : 6;
      const cands = ws.map((w, i) => ({ w, i, core: (w.match(/[\p{L}\p{M}'’״׳"-]+/u) || [""])[0].replace(/^[-'’"]+|[-'’"]+$/g, "") }))
        .filter(c => c.i > 0 && c.core.length >= minLen && !stop.has(fold(c.core)) && !/^\p{Lu}/u.test(c.core) && (freq.get(fold(c.w)) || 0) <= 4);
      if (!cands.length) return;
      cands.sort((a, b) => (freq.get(fold(a.w)) - freq.get(fold(b.w))) || (b.core.length - a.core.length));
      items.push({ ...x, ws, hide: cands[0] });
    });
    return { items: spread(items, ROUNDS), lang };
  }
  /* order: 3 to 5 pieces, cut after a comma where there is one near the even cut */
  function orderItems(ctx) {
    const items = pool(ctx, 8, 26).map(x => {
      const ws = words(x.s), k = Math.max(3, Math.min(5, Math.round(ws.length / 5))), cuts = [];
      for (let j = 1; j < k; j++) {
        const even = Math.round(j * ws.length / k);
        let at = even;
        for (const d of [0, 1, -1, 2, -2]) { const c = even + d; if (c > (cuts[cuts.length - 1] || 0) && c < ws.length && /[,;:]$/.test(ws[c - 1])) { at = c; break; } }
        if (at > (cuts[cuts.length - 1] || 0) && at < ws.length) cuts.push(at);
      }
      const parts = []; let from = 0; [...cuts, ws.length].forEach(c => { parts.push(ws.slice(from, c).join(" ")); from = c; });
      return { ...x, parts };
    }).filter(x => x.parts.length >= 3 && new Set(x.parts.map(fold)).size === x.parts.length);
    return { items: spread(items, ROUNDS) };
  }
  /* section: a line from somewhere in a section, not its first one (the title would give the first away) */
  function sectionItems(ctx) {
    const items = [];
    ctx.sections.forEach(sec => { const ss = sentences(sec.body).filter(s => { const n = words(s).length; return n >= 8 && n <= 40; }); if (ss.length > 1) ss.slice(1).forEach(s => items.push({ sec, s })); });
    return { items: spread(items, ROUNDS) };
  }

  const head = (title, i, n) => `<div class="eyebrow">${esc(title)}${n ? ` · Round ${i + 1} of ${n}` : ""}</div>`;
  const ai = sec => sec.ai ? ` <span class="aitag sm">AI translation</span>` : "";
  const textAttrs = sec => `lang="${sec.lang}" dir="${isHe(sec.lang) ? "rtl" : "ltr"}"`;
  const where = (ctx, sec) => `<p class="pr-where"><button class="linkbtn" data-pr-go="${sec.n}">Read it in section ${sec.n}</button>${ai(sec)}</p>${ctx.credit(sec.n)}`;

  function open(kind, ctx) {
    if (!ctx.sections.length) return false;
    const made = { gap: gapItems, order: orderItems, section: sectionItems }[kind];
    const set = made ? made(ctx).items : null;
    if (made && !set.length) return false;
    ctx.dialog(`<div class="practice" aria-live="polite"></div>`, (s, close) => {
      const box = s.querySelector(".practice");
      const st = { i: 0 };
      const end = () => {
        box.innerHTML = `<div class="eyebrow">${esc(TITLE[kind])}</div><h3>That's the set.</h3>
          <p class="note">Nothing is scored or kept. Come back to it whenever you like.</p>
          <div class="row"><button class="btn gold" data-pr-again>Another set</button><button class="btn line" data-pr-close>Close</button></div>`;
        focus();
      };
      const focus = () => { const h = box.querySelector("h3, [data-pr-focus]"); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } };
      const next = () => { st.i++; if (set && st.i >= set.length) end(); else draw(); };
      const draw = () => {
        if (kind === "recall") drawRecall(); else { T.last = set[st.i]; DRAW[kind](set[st.i], st.i, set.length); }
        focus();
      };
      const nextRow = last => `<div class="row"><button class="btn gold" data-pr-next>${last ? "Finish" : "Next"}</button><button class="btn line" data-pr-close>Close</button></div>`;
      const DRAW = {
        gap(x, i, n) {
          const shown = x.ws.map((w, j) => j === x.hide.i ? esc(w).replace(esc(x.hide.core), `<span class="pr-blank" aria-label="missing word">${"_".repeat(Math.min(10, Math.max(4, x.hide.core.length)))}</span>`) : esc(w)).join(" ");
          box.innerHTML = `${head(TITLE.gap, i, n)}<h3>Which word is missing?</h3>
            <p class="pr-text" ${textAttrs(x.sec)}>${shown}</p>
            <form class="pr-form"><label for="prIn">The missing word</label><input id="prIn" ${textAttrs(x.sec)} autocomplete="off" autocapitalize="off" spellcheck="false">
              <div class="row"><button class="btn gold" type="submit">Check</button><button class="btn line" type="button" data-pr-hint>First letter</button><button class="btn line" type="button" data-pr-show>Show me</button></div></form>
            <p class="pr-msg" role="status"></p><div class="pr-after"></div>`;
          const inp = box.querySelector("#prIn"), msg = box.querySelector(".pr-msg");
          const reveal = right => {
            box.querySelector(".pr-text .pr-blank").outerHTML = `<b class="pr-fill">${esc(x.hide.core)}</b>`;
            box.querySelector(".pr-form").remove();
            msg.textContent = right ? "That's the word." : "Here is the word.";
            box.querySelector(".pr-after").innerHTML = where(ctx, x.sec) + nextRow(i + 1 >= n);
          };
          box.querySelector(".pr-form").onsubmit = e => {
            e.preventDefault();
            if (!inp.value.trim()) { inp.focus(); return; }
            if (fold(inp.value) === fold(x.hide.core)) reveal(true);
            else { msg.textContent = "Not that one. Try again, ask for the first letter, or show it."; inp.select(); }
          };
          box.querySelector("[data-pr-hint]").onclick = () => { msg.textContent = ""; const p = box.querySelector(".pr-blank"); p.textContent = x.hide.core[0] + p.textContent.slice(1); inp.focus(); };
          box.querySelector("[data-pr-show]").onclick = () => reveal(false);
          setTimeout(() => inp.focus({ preventScroll: true }), 60);
        },
        order(x, i, n) {
          let mix = shuffle(x.parts.map((p, k) => k)); if (mix.every((k, j) => k === j)) mix.reverse();
          const placed = [];
          const paint = () => {
            const tile = (k, where) => `<button class="pr-tile" type="button" data-pr-${where}="${k}" ${textAttrs(x.sec)}>${esc(x.parts[k])}</button>`;
            box.querySelector(".pr-placed").innerHTML = placed.length ? placed.map(k => tile(k, "back")).join("") : `<span class="note">Tap the pieces below in order.</span>`;
            box.querySelector(".pr-left").innerHTML = mix.filter(k => !placed.includes(k)).map(k => tile(k, "put")).join("");
            box.querySelectorAll("[data-pr-put]").forEach(b => b.onclick = () => { placed.push(+b.dataset.prPut); paint(); check(); const f = box.querySelector("[data-pr-put]"); if (f) f.focus(); });
            box.querySelectorAll("[data-pr-back]").forEach(b => b.onclick = () => { placed.splice(placed.indexOf(+b.dataset.prBack), 1); paint(); const f = box.querySelector("[data-pr-put]"); if (f) f.focus(); });
          };
          const done = right => {
            box.querySelector(".pr-board").outerHTML = `<p class="pr-text" ${textAttrs(x.sec)}>${esc(x.s)}</p>`;
            box.querySelector(".pr-msg").textContent = right ? "That's the sentence." : "Here is the sentence.";
            box.querySelector(".pr-show").remove();
            box.querySelector(".pr-after").innerHTML = where(ctx, x.sec) + nextRow(i + 1 >= n);
          };
          const check = () => {
            if (placed.length < x.parts.length) return;
            const bad = placed.findIndex((k, j) => k !== j);
            if (bad < 0) return done(true);
            placed.splice(bad);   // the pieces from the first one out of place go back; the right start stays
            paint(); box.querySelector(".pr-msg").textContent = "Not quite. The pieces from the first wrong one have gone back.";
          };
          box.innerHTML = `${head(TITLE.order, i, n)}<h3>Put the sentence back in order</h3>
            <div class="pr-board"><div class="pr-placed" aria-label="Your sentence"></div><div class="pr-left" aria-label="Pieces left"></div></div>
            <p class="pr-msg" role="status"></p><div class="row pr-show"><button class="btn line" type="button" data-pr-show>Show me</button></div><div class="pr-after"></div>`;
          box.querySelector("[data-pr-show]").onclick = () => done(false);
          paint();
        },
        section(x, i, n) {
          const others = shuffle(ctx.sections.filter(s => s !== x.sec)).slice(0, 3), opts = [x.sec, ...others].sort((a, b) => a.n - b.n);
          box.innerHTML = `${head(TITLE.section, i, n)}<h3>Which section is this from?</h3>
            <blockquote class="pr-quote" ${textAttrs(x.sec)}>${esc(x.s)}</blockquote>${ai(x.sec)}
            <div class="pr-opts">${opts.map(o => `<button class="opt" type="button" data-pr-opt="${o.n}"><span class="pr-n">${o.n}</span><span ${textAttrs(o)}>${esc(o.title)}</span></button>`).join("")}</div>
            <p class="pr-msg" role="status"></p><div class="row pr-show"><button class="btn line" type="button" data-pr-show>Show me</button></div><div class="pr-after"></div>`;
          const done = picked => {
            box.querySelectorAll("[data-pr-opt]").forEach(b => { b.disabled = true; const k = +b.dataset.prOpt; if (k === x.sec.n) b.classList.add("on"); else if (k === picked) b.classList.add("pr-no"); });
            box.querySelector(".pr-msg").textContent = picked == null ? `It's from section ${x.sec.n}.` : picked === x.sec.n ? `Yes, section ${x.sec.n}.` : `Not that one. It's from section ${x.sec.n}.`;
            box.querySelector(".pr-show").remove();
            box.querySelector(".pr-after").innerHTML = where(ctx, x.sec) + nextRow(i + 1 >= n);
          };
          box.querySelectorAll("[data-pr-opt]").forEach(b => b.onclick = () => done(+b.dataset.prOpt));
          box.querySelector("[data-pr-show]").onclick = () => done(null);
        }
      };
      /* recall: pick a section, write or say what it said, then see it; the notes stay in this box only */
      const drawRecall = () => {
        box.innerHTML = `<div class="eyebrow">${esc(TITLE.recall)}</div><h3>Which section would you like to say back?</h3>
          <div class="pr-opts">${ctx.sections.map(o => `<button class="opt" type="button" data-pr-sec="${o.n}"><span class="pr-n">${o.n}</span><span ${textAttrs(o)}>${esc(o.title)}</span></button>`).join("")}</div>
          <div class="row"><button class="btn line" data-pr-close>Close</button></div>`;
        box.querySelectorAll("[data-pr-sec]").forEach(b => b.onclick = () => recallOne(ctx.sections.find(o => o.n === +b.dataset.prSec)));
      };
      const recallOne = sec => {
        box.innerHTML = `<div class="eyebrow">${esc(TITLE.recall)} · Section ${sec.n}</div><h3 ${textAttrs(sec)}>${esc(sec.title)}</h3>
          <p class="note">Without looking, write down or say aloud what this section says. Nothing you write is saved or sent.</p>
          <label for="prNote" class="pr-lab">What you remember</label><textarea id="prNote" rows="6"></textarea>
          <div class="row"><button class="btn gold" data-pr-see>Show the section</button><button class="btn line" data-pr-pick>Another section</button></div>
          <div class="pr-after"></div>`;
        const see = box.querySelector("[data-pr-see]");
        see.onclick = () => {
          const c = sec.body.cloneNode(true);
          c.querySelectorAll("h3, sup, .fn, .footnotes, .fnfold, .secfoot, button, .phq-slot, .phq-chapter, .pr-skip").forEach(e => e.remove());
          c.querySelectorAll("a").forEach(a => a.replaceWith(...a.childNodes));
          box.querySelector(".pr-after").innerHTML = `<p class="pr-lab" data-pr-focus>The section${ai(sec)}</p><div class="pr-sectext" ${textAttrs(sec)}>${c.innerHTML}</div>
            <p class="note">Compare it with what you wrote. What did you leave out?</p>${ctx.credit(sec.n)}
            <div class="row"><button class="btn gold" data-pr-pick>Another section</button><button class="btn line" data-pr-close>Close</button></div>`;
          see.remove(); box.querySelector(".pr-after [data-pr-focus]").tabIndex = -1; box.querySelector(".pr-after [data-pr-focus]").focus();
        };
        setTimeout(() => box.querySelector("#prNote").focus({ preventScroll: true }), 60);
      };
      box.addEventListener("click", e => {
        const b = e.target.closest("button"); if (!b) return;
        if (b.matches("[data-pr-next]")) next();
        else if (b.matches("[data-pr-close]")) close();
        else if (b.matches("[data-pr-pick]")) { drawRecall(); focus(); }
        else if (b.matches("[data-pr-again]")) { const fresh = made ? made(ctx).items : null; if (fresh) set.splice(0, set.length, ...fresh); st.i = 0; draw(); }
        else if (b.matches("[data-pr-go]")) { close(); ctx.go(+b.dataset.prGo); }
      });
      draw();
    });
    return true;
  }
  const TITLE = { gap: "Fill the gap", order: "Put it in order", section: "Which section?", recall: "Say it back" };
  /* what a chapter can offer: every kind needs text, and "Which section?" needs three sections to choose from */
  function kinds(ctx) {
    const k = [];
    if (gapItems(ctx).items.length) k.push("gap");
    if (orderItems(ctx).items.length) k.push("order");
    if (ctx.sections.length >= 3 && sectionItems(ctx).items.length) k.push("section");
    if (ctx.sections.length) k.push("recall");
    return k;
  }
  const T = { sentences, fold, gapItems, orderItems, sectionItems, last: null };   // for test_practice.py
  return { open, kinds, TITLE, _test: T };
})();
