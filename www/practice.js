/* Practise what you read (22 Dec 2026; Curió: "build educational options that use material from the quiz and the
   PH itself"). Four ways to go back over a chapter, each made only from the chapter's own text as the reader is
   reading it (Har Bracha's text, or our AI translation, labelled as one), never a sentence or a wrong answer of ours:

   - gap:     one of its sentences with one word hidden; type it, ask for its first letter, or show it (retrieval practice);
   - order:   one of its sentences cut into pieces, to put back in order;
   - section: one of its lines, and which of the chapter's section titles it comes from (the chapter's shape);
   - recall:  a section hides, the reader writes or says what it said, then compares (free recall). Nothing is kept.

   These four have no timer, no score, nothing counted up, and every step has a way to see the answer (the challenges
   further down are the timed ones, chosen on purpose). A set is at most 5 rounds;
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
  function gapItems(ctx, n = ROUNDS) {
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
    return { items: spread(items, n), lang };
  }
  /* order: 3 to 5 pieces, cut after a comma where there is one near the even cut */
  function orderItems(ctx, n = ROUNDS) {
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
    return { items: spread(items, n) };
  }
  /* section: a line from somewhere in a section, not its first one (the title would give the first away) */
  function sectionItems(ctx, n = ROUNDS) {
    const items = [];
    ctx.sections.forEach(sec => { const ss = sentences(sec.body).filter(s => { const n = words(s).length; return n >= 8 && n <= 40; }); if (ss.length > 1) ss.slice(1).forEach(s => items.push({ sec, s })); });
    return { items: spread(items, n) };
  }

  const head = (title, i, n) => `<div class="eyebrow">${esc(title)}${n ? ` · Round ${i + 1} of ${n}` : ""}</div>`;
  const ai = sec => sec.ai ? ` <span class="aitag sm">AI translation</span>` : "";
  const textAttrs = sec => `lang="${sec.lang}" dir="${isHe(sec.lang) ? "rtl" : "ltr"}"`;
  const where = (ctx, sec) => `<p class="pr-where"><button class="linkbtn" data-pr-go="${sec.n}">${sec.goLabel ? esc(sec.goLabel) : `Read it in section ${sec.n}`}</button>${ai(sec)}</p>${ctx.credit(sec.n)}`;

  function open(kind, ctx) {
    if (!ctx.sections.length) return false;
    if (kind === "challenge") return challenge(ctx);
    if (kind === "cards") return cards(ctx);
    if (kind === "match") return match(ctx);
    if (kind === "own") return own(ctx);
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
              <div class="row"><button class="btn gold" type="submit">Check</button><button class="btn line" type="button" data-pr-hint>First letter</button><button class="btn line" type="button" data-pr-show>Show me</button><button class="btn line" type="button" data-pr-close>Close</button></div></form>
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
            <p class="pr-msg" role="status"></p><div class="row pr-show"><button class="btn line" type="button" data-pr-show>Show me</button><button class="btn line" type="button" data-pr-close>Close</button></div><div class="pr-after"></div>`;
          box.querySelector("[data-pr-show]").onclick = () => done(false);
          paint();
        },
        section(x, i, n) {
          const others = shuffle(ctx.sections.filter(s => s !== x.sec)).slice(0, 3), opts = [x.sec, ...others].sort((a, b) => a.n - b.n);
          box.innerHTML = `${head(TITLE.section, i, n)}<h3>Which section is this from?</h3>
            <blockquote class="pr-quote" ${textAttrs(x.sec)}>${esc(x.s)}</blockquote>${ai(x.sec)}
            <div class="pr-opts">${opts.map(o => `<button class="opt" type="button" data-pr-opt="${o.n}"><span class="pr-n">${o.n}</span><span ${textAttrs(o)}>${esc(o.title)}</span></button>`).join("")}</div>
            <p class="pr-msg" role="status"></p><div class="row pr-show"><button class="btn line" type="button" data-pr-show>Show me</button><button class="btn line" type="button" data-pr-close>Close</button></div><div class="pr-after"></div>`;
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
  /* Challenges (Curió, 22 Dec 2026: "build more with timers and challenges"): the same games against a clock, for whoever
     wants one. Chosen, never the default. The clock can be paused at any time (the question hides while it is) and its
     length chosen; nothing flashes or moves, so a reduced-motion or Calm reader sees the same page. A best is kept on this
     device only, per chapter (localStorage "pearls.practiceBest"), and "Clear my bests here" removes it. Only the chapter's
     own words, as in the calm games. */
  const BEST_KEY = "pearls.practiceBest";
  const bests = () => { try { return JSON.parse(localStorage.getItem(BEST_KEY) || "{}") || {}; } catch { return {}; } };
  const bestOf = (id, k) => (bests()[id] || {})[k];
  function setBest(id, k, v, better) {
    const all = bests(), cur = (all[id] || {})[k];
    if (cur != null && !better(v, cur)) return false;
    all[id] = Object.assign(all[id] || {}, { [k]: v });
    try { localStorage.setItem(BEST_KEY, JSON.stringify(all)); } catch {}
    return true;
  }
  const CH = {
    dash: { title: "Section dash", what: "Place as many lines as you can in their section before the time is up.", need: c => c.sections.length >= 3 && sectionItems(c, 99).items.length >= 3 },
    race: { title: "Word race", what: "Find as many missing words as you can before the time is up.", need: c => gapItems(c, 99).items.length >= 3 },
    sprint: { title: "Sentence sprint", what: "Put three sentences back in order as fast as you can. A skip adds 10 seconds.", need: c => orderItems(c, 3).items.length >= 3 }
  };
  const mmss = ms => { const t = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`; };
  const showBest = (k, v) => k === "sprint" ? mmss(v) : `${v}`;
  function challenge(ctx) {
    const avail = Object.keys(CH).filter(k => CH[k].need(ctx));
    if (!avail.length) return false;
    ctx.dialog(`<div class="practice pr-chal" aria-live="polite"></div>`, (s, close) => {
      const box = s.querySelector(".practice");
      let clock = null, len = 60;
      T.running = () => !!clock && clock.iv != null && s.isConnected;
      const stop = () => { if (clock) { clearInterval(clock.iv); clock = null; } };
      const focus = () => { const h = box.querySelector("h3"); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } };
      const menu = () => {
        stop();
        const mine = bests()[ctx.id] || {};
        box.innerHTML = `<div class="eyebrow">Challenge</div><h3>Pick a challenge</h3>
          <p class="note">The chapter's own words, against the clock. You can pause at any time. Your best is kept on this device only.</p>
          <div class="pr-opts">${avail.map(k => `<button class="opt" type="button" data-ch="${k}"><span class="pr-chwhat"><b>${CH[k].title}</b><span class="note">${CH[k].what}</span>${mine[k] != null ? `<span class="note">Your best in this chapter: ${showBest(k, mine[k])}</span>` : ""}</span></button>`).join("")}</div>
          ${avail.some(k => k !== "sprint") ? `<div class="field"><label id="prLenL">Time for the section dash and the word race</label><div class="chips" role="group" aria-labelledby="prLenL">${[[60, "1 minute"], [120, "2 minutes"], [180, "3 minutes"]].map(([v, l]) => `<button class="chip${v === len ? " on" : ""}" type="button" data-len="${v}" aria-pressed="${v === len}">${l}</button>`).join("")}</div></div>` : ""}
          <div class="row"><button class="btn line" type="button" data-pr-close>Close</button>${Object.keys(mine).length ? `<button class="btn line" type="button" data-clear>Clear my bests here</button>` : ""}</div>`;
        focus();
      };
      /* the clock counts down (dash, race) or up (sprint); Pause stops it and hides the question */
      const startClock = (down, ms, onEnd) => {
        stop();
        const c = clock = { down, left: ms, at: Date.now(), paused: false, onEnd };
        c.tick = () => {
          if (clock !== c || c.paused) return;
          const now = Date.now(), d = now - c.at; c.at = now;
          c.left += down ? -d : d;
          const el = box.querySelector(".pr-clock"); if (el) el.textContent = mmss(c.left);
          if (down && c.left <= 0) { stop(); onEnd(); }
        };
        c.iv = setInterval(c.tick, 250); c.tick(); T.clock = c;
      };
      const live = () => clock && !clock.paused;
      const frame = (k, h, hidden) => `<div class="pr-bar"><span class="eyebrow">${CH[k].title}</span><span class="pr-clock" role="timer" aria-live="off">0:00</span><button class="btn line" type="button" data-pause>Pause</button></div>
        <h3>${h}</h3><div class="pr-play"></div><p class="pr-paused" hidden>Paused. ${hidden} until you go on.</p><p class="pr-msg" role="status"></p>`;
      const pause = () => {
        if (!clock) return;
        clock.tick(); clock.paused = !clock.paused; clock.at = Date.now();
        box.querySelector(".pr-play").hidden = clock.paused; box.querySelector(".pr-paused").hidden = !clock.paused;
        const b = box.querySelector("[data-pause]"); b.textContent = clock.paused ? "Go on" : "Pause";
        if (!clock.paused) { const f = box.querySelector(".pr-play button, .pr-play input"); if (f) f.focus({ preventScroll: true }); }
      };
      const finish = (k, v, line) => {
        stop();
        const was = bestOf(ctx.id, k), counts = k === "sprint" || v > 0;
        const isBest = counts && setBest(ctx.id, k, v, k === "sprint" ? (a, b) => a < b : (a, b) => a > b);
        box.innerHTML = `<div class="eyebrow">${CH[k].title}</div><h3>${k === "sprint" ? "Done!" : "Time is up."}</h3>
          <p class="pr-big">${line}</p>
          ${isBest && was != null ? `<p class="pr-msg">A new best for this chapter.</p>` : isBest ? `<p class="note">Your first best in this chapter.</p>` : was != null ? `<p class="note">Your best in this chapter: ${showBest(k, was)}</p>` : ""}
          <div class="row"><button class="btn gold" type="button" data-ch="${k}">Try again</button><button class="btn line" type="button" data-menu>Other challenges</button><button class="btn line" type="button" data-pr-close>Close</button></div>`;
        focus();
      };
      const feed = make => { let q = []; return () => { if (!q.length) q = make(); return q.shift(); }; };
      const runDash = () => {
        let right = 0; const next = feed(() => sectionItems(ctx, 99).items);
        box.innerHTML = frame("dash", "Which section is this from?", "The line is hidden");
        const play = box.querySelector(".pr-play"), msg = box.querySelector(".pr-msg");
        const draw = () => {
          const x = next(), opts = [x.sec, ...shuffle(ctx.sections.filter(o => o !== x.sec)).slice(0, 3)].sort((a, b) => a.n - b.n);
          T.last = x;
          play.innerHTML = `<blockquote class="pr-quote" ${textAttrs(x.sec)}>${esc(x.s)}</blockquote>${ai(x.sec)}
            <div class="pr-opts">${opts.map(o => `<button class="opt" type="button" data-dash="${o.n}"><span class="pr-n">${o.n}</span><span ${textAttrs(o)}>${esc(o.title)}</span></button>`).join("")}</div>`;
          play.querySelectorAll("[data-dash]").forEach(b => b.onclick = () => {
            if (!live()) return;
            const ok = +b.dataset.dash === x.sec.n; if (ok) right++;
            msg.textContent = ok ? `Right. ${right} so far.` : `It was section ${x.sec.n}. ${right} so far.`;
            draw(); const f = play.querySelector("[data-dash]"); if (f) f.focus({ preventScroll: true });
          });
        };
        draw();
        startClock(true, len * 1000, () => finish("dash", right, right === 1 ? "1 line in its section" : `${right} lines in their section`));
        focus();
      };
      const runRace = () => {
        let right = 0; const next = feed(() => gapItems(ctx, 99).items);
        box.innerHTML = frame("race", "Which word is missing?", "The sentence is hidden");
        const play = box.querySelector(".pr-play"), msg = box.querySelector(".pr-msg");
        const draw = () => {
          const x = next(); T.last = x;
          const shown = x.ws.map((w, j) => j === x.hide.i ? esc(w).replace(esc(x.hide.core), `<span class="pr-blank" aria-label="missing word">${esc(x.hide.core[0])}${"_".repeat(Math.min(9, Math.max(3, x.hide.core.length - 1)))}</span>`) : esc(w)).join(" ");
          play.innerHTML = `<p class="pr-text" ${textAttrs(x.sec)}>${shown}</p>${ai(x.sec)}
            <form class="pr-form"><label for="prRace">The missing word</label><input id="prRace" ${textAttrs(x.sec)} autocomplete="off" autocapitalize="off" spellcheck="false">
            <div class="row"><button class="btn gold" type="submit">Check</button><button class="btn line" type="button" data-skip>Skip</button></div></form>`;
          const inp = play.querySelector("input");
          play.querySelector("form").onsubmit = e => {
            e.preventDefault(); if (!live() || !inp.value.trim()) return;
            if (fold(inp.value) === fold(x.hide.core)) { right++; msg.textContent = `Right. ${right} so far.`; draw(); }
            else { msg.textContent = "Not that one. Try again, or skip it."; inp.select(); }
          };
          play.querySelector("[data-skip]").onclick = () => { if (!live()) return; msg.textContent = `The word was “${x.hide.core}”.`; draw(); };
          setTimeout(() => { if (inp.isConnected) inp.focus({ preventScroll: true }); }, 30);
        };
        draw();
        startClock(true, len * 1000, () => finish("race", right, right === 1 ? "1 word found" : `${right} words found`));
        focus();
      };
      const runSprint = () => {
        const set = orderItems(ctx, 3).items; let i = 0;
        box.innerHTML = frame("sprint", "Put the sentence back in order", "The pieces are hidden");
        const play = box.querySelector(".pr-play"), msg = box.querySelector(".pr-msg");
        const draw = () => {
          const x = set[i]; T.last = x;
          let mix = shuffle(x.parts.map((p, k) => k)); if (mix.every((k, j) => k === j)) mix.reverse();
          const placed = [];
          play.innerHTML = `<p class="note">Sentence ${i + 1} of ${set.length}</p><div class="pr-board"><div class="pr-placed" aria-label="Your sentence"></div><div class="pr-left" aria-label="Pieces left"></div></div>${ai(x.sec)}
            <div class="row"><button class="btn line" type="button" data-skip>Skip (10 seconds added)</button></div>`;
          const paint = () => {
            const tile = (k, w) => `<button class="pr-tile" type="button" data-pr-${w}="${k}" ${textAttrs(x.sec)}>${esc(x.parts[k])}</button>`;
            play.querySelector(".pr-placed").innerHTML = placed.length ? placed.map(k => tile(k, "back")).join("") : `<span class="note">Tap the pieces below in order.</span>`;
            play.querySelector(".pr-left").innerHTML = mix.filter(k => !placed.includes(k)).map(k => tile(k, "put")).join("");
            play.querySelectorAll("[data-pr-put]").forEach(b => b.onclick = () => { if (!live()) return; placed.push(+b.dataset.prPut); paint(); check(); const f = play.querySelector("[data-pr-put]"); if (f) f.focus(); });
            play.querySelectorAll("[data-pr-back]").forEach(b => b.onclick = () => { if (!live()) return; placed.splice(placed.indexOf(+b.dataset.prBack), 1); paint(); });
          };
          const done = () => {
            i++;
            if (i >= set.length) { clock.tick(); const t = clock.left; finish("sprint", t, `All three in ${mmss(t)}`); }
            else { draw(); const f = play.querySelector("[data-pr-put]"); if (f) f.focus(); }
          };
          const check = () => {
            if (placed.length < x.parts.length) return;
            const bad = placed.findIndex((k, j) => k !== j);
            if (bad < 0) { msg.textContent = "That's the sentence."; return done(); }
            placed.splice(bad); paint(); msg.textContent = "Not quite. The pieces from the first wrong one have gone back.";
          };
          play.querySelector("[data-skip]").onclick = () => { if (!live()) return; clock.left += 10000; msg.textContent = "Skipped. 10 seconds added."; done(); };
          paint();
        };
        draw();
        startClock(false, 0, () => {});
        focus();
      };
      const RUN = { dash: runDash, race: runRace, sprint: runSprint };
      box.addEventListener("click", e => {
        const b = e.target.closest("button"); if (!b) return;
        if (b.matches("[data-ch]")) RUN[b.dataset.ch]();
        else if (b.matches("[data-len]")) { len = +b.dataset.len; box.querySelectorAll("[data-len]").forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); }); }
        else if (b.matches("[data-pause]")) pause();
        else if (b.matches("[data-menu]")) menu();
        else if (b.matches("[data-clear]")) { const all = bests(); delete all[ctx.id]; try { localStorage.setItem(BEST_KEY, JSON.stringify(all)); } catch {} menu(); }
        else if (b.matches("[data-pr-close]")) { stop(); close(); }
      });
      /* a dialog closed any other way (Escape, a tap outside) stops its clock */
      new MutationObserver((m, o) => { if (!s.isConnected) { stop(); o.disconnect(); } }).observe(document.body, { childList: true });
      menu();
    });
    return true;
  }
  /* Flashcards (Curió, 22 Dec 2026): a deck from the chapter's own sentences, each with one word to recall (a cloze card,
     as in Anki). Show the answer, then "Again" (it comes back later in this deck) or "Got it" (it leaves the deck).
     Nothing is kept. The Anki export is written and tested but off (ctx.anki false) until Har Bracha agree: a file of
     their text is a download, and they said no downloads (15 Dec 2026). It holds Anki's own headers (tab separated,
     HTML, the Cloze note type, a deck per chapter), and every card carries the section, the credit and the link back. */
  const DECK = 12;
  function ankiFile(ctx, items) {
    const cell = s => String(s).replace(/[\t\r\n]+/g, " ");
    const lines = ["#separator:tab", "#html:true", "#notetype:Cloze", `#deck:Pearls::${cell(ctx.title).replace(/::/g, ":")}`, "#columns:Text\tExtra\tTags"];
    items.forEach(x => {
      const text = x.ws.map((w, j) => j === x.hide.i ? esc(w).replace(esc(x.hide.core), `{{c1::${esc(x.hide.core)}}}`) : esc(w)).join(" ");
      const extra = `${esc(x.sec.title)}${x.sec.ai ? " (AI translation)" : ""}<br>From <i>Peninei Halakha</i> by Rabbi Eliezer Melamed, Yeshivat Har Bracha · CC BY 4.0 · <a href="${esc(ctx.page(x.sec.n))}">${esc(ctx.page(x.sec.n))}</a>`;
      lines.push([text, extra, "Pearls"].map(cell).join("\t"));
    });
    return lines.join("\n") + "\n";
  }
  function cards(ctx) {
    const deck = gapItems(ctx, DECK).items;
    if (!deck.length) return false;
    ctx.dialog(`<div class="practice pr-cards" aria-live="polite"></div>`, (s, close) => {
      const box = s.querySelector(".practice");
      let q = deck.slice();
      const focus = () => { const h = box.querySelector("h3"); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } };
      const exportRow = () => ctx.anki ? `<button class="btn line" type="button" data-anki>Export for Anki</button>` : "";
      const end = () => {
        box.innerHTML = `<div class="eyebrow">Flashcards</div><h3>That's the deck.</h3>
          <p class="note">Nothing is kept. Come back to it whenever you like.</p>
          <div class="row"><button class="btn gold" type="button" data-again-deck>Another deck</button>${exportRow()}<button class="btn line" type="button" data-pr-close>Close</button></div>`;
        focus();
      };
      const draw = () => {
        if (!q.length) return end();
        const x = q[0]; T.last = x;
        const shown = x.ws.map((w, j) => j === x.hide.i ? esc(w).replace(esc(x.hide.core), `<span class="pr-blank" aria-label="missing word">${"_".repeat(Math.min(10, Math.max(4, x.hide.core.length)))}</span>`) : esc(w)).join(" ");
        box.innerHTML = `<div class="eyebrow">Flashcards · ${q.length === 1 ? "Last card" : `${q.length} cards to go`}</div><h3>What is the missing word?</h3>
          <div class="pr-card"><p class="pr-text" ${textAttrs(x.sec)}>${shown}</p>${ai(x.sec)}</div>
          <div class="pr-after"><div class="row"><button class="btn gold" type="button" data-flip>Show the answer</button><button class="btn line" type="button" data-pr-close>Close</button></div></div>`;
        focus();
      };
      const flip = () => {
        const x = q[0];
        box.querySelector(".pr-card .pr-blank").outerHTML = `<b class="pr-fill">${esc(x.hide.core)}</b>`;
        box.querySelector(".pr-after").innerHTML = `${where(ctx, x.sec)}<div class="row"><button class="btn line" type="button" data-card="again">Again</button><button class="btn gold" type="button" data-card="got">Got it</button></div>
          <p class="note">Again brings it back later in this deck.</p>`;
        box.querySelector('[data-card="got"]').focus({ preventScroll: true });
      };
      box.addEventListener("click", e => {
        const b = e.target.closest("button"); if (!b) return;
        if (b.matches("[data-flip]")) flip();
        else if (b.matches("[data-card]")) { const x = q.shift(); if (b.dataset.card === "again") q.push(x); draw(); }
        else if (b.matches("[data-again-deck]")) { const fresh = gapItems(ctx, DECK).items; deck.splice(0, deck.length, ...fresh); q = deck.slice(); draw(); }
        else if (b.matches("[data-anki]")) {
          const blob = new Blob([ankiFile(ctx, deck)], { type: "text/plain;charset=utf-8" }), a = document.createElement("a");
          a.href = URL.createObjectURL(blob); a.download = `Pearls ${ctx.title.replace(/[\\/:*?"<>|]+/g, " ")}.txt`; document.body.appendChild(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        }
        else if (b.matches("[data-pr-go]")) { close(); ctx.go(+b.dataset.prGo); }
        else if (b.matches("[data-pr-close]")) close();
      });
      draw();
    });
    return true;
  }

  /* Link them up (Curió, 22 Dec 2026: "link words too"): pairs to join. In a chapter, its section titles and one line
     from each; in a reader's own deck (ctx.pairs), each card's question and answer. Tap one on the left, then the one it
     goes with. A pair found gets the same number on both sides, so it never rests on colour alone. No clock, nothing kept,
     and Show me joins them all. */
  function matchItems(ctx, n = ROUNDS) {
    if (ctx.pairs) return { items: shuffle(ctx.pairs.slice()).slice(0, n) };
    const items = [];
    ctx.sections.forEach(sec => {
      const ss = shuffle(sentences(sec.body).filter(s => { const k = words(s).length; return k >= 6 && k <= 24; }));
      if (ss.length) items.push({ sec, l: { text: sec.title, lang: sec.lang }, r: { text: ss[0], lang: sec.lang } });
    });
    return { items: shuffle(items).slice(0, n) };
  }
  function match(ctx) {
    let set = matchItems(ctx).items;
    if (set.length < 3) return false;
    const say = x => `lang="${x.lang || "en"}" dir="${isHe(x.lang) ? "rtl" : "ltr"}"`;
    ctx.dialog(`<div class="practice pr-match" aria-live="polite"></div>`, (s, close) => {
      const box = s.querySelector(".practice");
      let right = [], found = 0, selL = null, selR = null;
      const draw = () => {
        right = shuffle(set.map((x, i) => i)); found = 0; selL = selR = null; T.last = set;
        box.innerHTML = `<div class="eyebrow">${esc(TITLE.match)}</div><h3>${ctx.pairs ? "Which answer goes with which question?" : "Which line comes from which section?"}</h3>
          <p class="note">Tap one on the left, then the one it goes with.</p>
          <div class="pr-cols"><div class="pr-col" aria-label="${ctx.pairs ? "Questions" : "Sections"}">${set.map((x, i) => `<button class="opt" type="button" data-ml="${i}"><span class="pr-n" aria-hidden="true"></span><span ${say(x.l)}>${esc(x.l.text)}</span></button>`).join("")}</div>
            <div class="pr-col" aria-label="${ctx.pairs ? "Answers" : "Lines"}">${right.map(i => `<button class="opt" type="button" data-mr="${i}"><span class="pr-n" aria-hidden="true"></span><span ${say(set[i].r)}>${esc(set[i].r.text)}</span></button>`).join("")}</div></div>
          <p class="pr-msg" role="status"></p><div class="row pr-show"><button class="btn line" type="button" data-pr-show>Show me</button><button class="btn line" type="button" data-pr-close>Close</button></div><div class="pr-after"></div>`;
        const h = box.querySelector("h3"); h.tabIndex = -1; h.focus({ preventScroll: true });
      };
      const join = i => {
        found++;
        [box.querySelector(`[data-ml="${i}"]`), box.querySelector(`[data-mr="${i}"]`)].forEach(b => { b.disabled = true; b.classList.add("on"); b.classList.remove("pr-sel"); b.querySelector(".pr-n").textContent = String(found); });
      };
      const finish = shown => {
        box.querySelector(".pr-msg").textContent = shown ? "Here they are, joined." : "All joined.";
        const sh = box.querySelector(".pr-show"); if (sh) sh.remove();
        box.querySelector(".pr-after").innerHTML = `${ctx.matchFoot ? ctx.matchFoot(set) : ctx.credit(null)}<div class="row"><button class="btn gold" type="button" data-again-match>Another set</button><button class="btn line" type="button" data-pr-close>Close</button></div>`;
      };
      const tryPair = () => {
        if (selL == null || selR == null) return;
        const msg = box.querySelector(".pr-msg");
        if (selL === selR) { join(selL); msg.textContent = "They go together."; }
        else { msg.textContent = "Not those two. Try another."; box.querySelectorAll(".pr-sel").forEach(b => b.classList.remove("pr-sel")); }
        selL = selR = null;
        if (found === set.length) finish(false);
      };
      box.addEventListener("click", e => {
        const b = e.target.closest("button"); if (!b) return;
        if (b.matches("[data-ml]")) { box.querySelectorAll("[data-ml].pr-sel").forEach(x => x.classList.remove("pr-sel")); b.classList.add("pr-sel"); selL = +b.dataset.ml; tryPair(); }
        else if (b.matches("[data-mr]")) { box.querySelectorAll("[data-mr].pr-sel").forEach(x => x.classList.remove("pr-sel")); b.classList.add("pr-sel"); selR = +b.dataset.mr; tryPair(); }
        else if (b.matches("[data-pr-show]")) { set.forEach((x, i) => { if (!box.querySelector(`[data-ml="${i}"]`).disabled) join(i); }); finish(true); }
        else if (b.matches("[data-again-match]")) { set = matchItems(ctx).items; draw(); }
        else if (b.matches("[data-pr-go]")) { close(); ctx.go(+b.dataset.prGo); }
        else if (b.matches("[data-pr-close]")) close();
      });
      draw();
    });
    return true;
  }
  /* A reader's own deck as flashcards (Curió, 22 Dec 2026: readers build their own decks from words they select). Each
     card is the reader's: a question side and an answer side, each words selected in a chapter (with where they come from)
     or words of the reader's own. app.js draws a side (ctx.side) and owns the deck; here it is only studied: Show the
     answer, then Again or Got it, as in the chapter's flashcards. Nothing about the session is kept. */
  function own(ctx) {
    const deck = (ctx.cards || []).slice();
    if (!deck.length) return false;
    ctx.dialog(`<div class="practice pr-cards" aria-live="polite"></div>`, (s, close) => {
      const box = s.querySelector(".practice");
      let q = shuffle(deck.slice());
      const focus = () => { const h = box.querySelector("h3"); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } };
      const draw = () => {
        if (!q.length) {
          box.innerHTML = `<div class="eyebrow">${esc(ctx.title)}</div><h3>That's the deck.</h3>
            <p class="note">Come back to it whenever you like.</p>
            <div class="row"><button class="btn gold" type="button" data-again-deck>Go through it again</button><button class="btn line" type="button" data-pr-close>Close</button></div>`;
          return focus();
        }
        T.last = q[0];
        box.innerHTML = `<div class="eyebrow">${esc(ctx.title)} · ${q.length === 1 ? "Last card" : `${q.length} cards to go`}</div><h3>Question</h3>
          <div class="pr-card">${ctx.side(q[0].q)}</div>
          <div class="pr-after"><div class="row"><button class="btn gold" type="button" data-flip>Show the answer</button><button class="btn line" type="button" data-pr-close>Close</button></div></div>`;
        focus();
      };
      const flip = () => {
        box.querySelector(".pr-after").innerHTML = `<p class="pr-lab">Answer</p><div class="pr-card">${ctx.side(q[0].a)}</div>
          <div class="row"><button class="btn line" type="button" data-card="again">Again</button><button class="btn gold" type="button" data-card="got">Got it</button></div>
          <p class="note">Again brings it back later in this deck.</p>`;
        box.querySelector('[data-card="got"]').focus({ preventScroll: true });
      };
      box.addEventListener("click", e => {
        const b = e.target.closest("button, a"); if (!b) return;
        if (b.matches("[data-flip]")) flip();
        else if (b.matches("[data-card]")) { const x = q.shift(); if (b.dataset.card === "again") q.push(x); draw(); }
        else if (b.matches("[data-again-deck]")) { q = shuffle(deck.slice()); draw(); }
        else if (b.matches("[data-pr-close]")) close();
      });
      draw();
    });
    return true;
  }
  const TITLE = { gap: "Fill the gap", order: "Put it in order", section: "Which section?", recall: "Say it back", challenge: "Challenge", cards: "Flashcards", match: "Link them up" };
  /* what a chapter can offer: every kind needs text, and "Which section?" needs three sections to choose from */
  function kinds(ctx) {
    const k = [];
    if (gapItems(ctx).items.length) k.push("gap");
    if (orderItems(ctx).items.length) k.push("order");
    if (ctx.sections.length >= 3 && sectionItems(ctx).items.length) k.push("section");
    if (ctx.sections.length) k.push("recall");
    if (gapItems(ctx).items.length) k.push("cards");
    if (ctx.sections.length >= 3 && matchItems(ctx).items.length >= 3) k.push("match");
    if (Object.keys(CH).some(c => CH[c].need(ctx))) k.push("challenge");
    return k;
  }
  const T = { sentences, fold, gapItems, orderItems, sectionItems, matchItems, last: null, BEST_KEY, ankiFile };   // for test_practice.py
  return { open, kinds, TITLE, _test: T };
})();
