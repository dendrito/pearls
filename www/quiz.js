/* Har Bracha's own question under a Hebrew section (22 Dec 2026; Curió: "use their own material").
   The question, the answers and the check come live from the quiz on ph.yhb.org.il (through /api/quiz), and every word
   the reader sees in the fold is theirs, apart from the credit line. Nothing is bundled, so nothing goes out of date.
   It is Hebrew only, because their quiz is shown here in Hebrew only; a section without a question shows nothing.
   A section is asked about when its end comes near the screen, one at a time. Nothing is scored or kept: the only thing
   saved on the device is the random number their quiz needs (localStorage "pearls.quizId"). */
window.PEARLS_QUIZ = (() => {
  const S = {   // their wording, as on ph.yhb.org.il
    title: "שאלה על ההלכה", send: "שליחה", checking: "בודק את תשובתך…", unavailable: "השאלה אינה זמינה כרגע.",
    answerError: "אירעה תקלה בבדיקת התשובה.", retry: "נסה שוב", wait: "הגעת למגבלת השימוש. אפשר לנסות שוב כשההמתנה תסתיים.",
    refresh: "אירעה תקלה, נא לרענן ולנסות שוב.", right: "תשובה נכונה", wrong: "תשובה שגויה",
    correct: "כל הכבוד! התשובה היא אכן %s.", incorrect: "הפעם לא צדקת. התשובה היא %s.", loading: "השאלה בטעינה…"
  };
  const OURS = {   // the few words that are Pearls' own
    chapter: "שאלות על הפרק", of: "מדור %1 מתוך %2", next: "השאלה הבאה", done: "אלה כל השאלות בפרק.", close: "סגירה",
    kept: "המדור נשמר ברשימה ״חזרה״.", undo: "ביטול", removed: "בוטל.",
    /* "Question first": the question before the section, checked once the reader has read to its end */
    before: "בחרו תשובה לפני הקריאה. הבדיקה תיפתח כשתגיעו לסוף המדור.",
    reached: "הגעתם לסוף המדור. אפשר לבדוק את התשובה.",
    waiting: "התשובה שבחרתם לשאלה שבראש המדור מחכה לבדיקה.", toCheck: "לבדיקת התשובה"
  };
  const seen = new Map();   // slug -> question, or null when the section has none
  let actorId = "", waitUntil = 0, queue = Promise.resolve(), io = null, n = 0;
  const actor = () => {
    if (actorId) return actorId;
    try { actorId = localStorage.getItem("pearls.quizId") || ""; } catch {}
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(actorId)) {
      const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
      actorId = Array.from(b, x => x.toString(16).padStart(2, "0")).join("").replace(/^(.{8})(.{4})(.{4})(.{4})/, "$1-$2-$3-$4-");
      try { localStorage.setItem("pearls.quizId", actorId); } catch {}
    }
    return actorId;
  };
  async function call(slug, body) {
    const headers = { "X-PH-Actor": actor() };
    if (body) headers["Content-Type"] = "application/json";
    const r = await fetch(`/api/quiz?s=${slug}`, { method: body ? "POST" : "GET", headers, body: body && JSON.stringify(body) });
    const data = await r.json().catch(() => null);
    if (r.status === 429 || r.status === 503) waitUntil = Date.now() + 1000 * (+r.headers.get("Retry-After") || 60);
    if (!r.ok) throw Object.assign(new Error("quiz " + r.status), { status: r.status, code: data && data.code });
    return data;
  }
  const isAnswer = a => a && /^[0-9a-f]{32}$/.test(a.id) && typeof a.text === "string";
  const isQuestion = q => q && typeof q.version === "string" && typeof q.question === "string" && Array.isArray(q.answers) && q.answers.length > 1 && q.answers.every(isAnswer);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

  function fold(info, q) {
    const d = el("details", "phq" + (info.first ? " phq-first" : "")); d.lang = "he"; d.dir = "rtl";
    d.append(el("summary", "", S.title));
    const body = el("div", "phq-body"); d.append(body);
    if (info.first) d.open = true;
    draw(info, body, q, null, info.first ? gate(info, d) : null);
    return d;
  }
  /* Question first: trying an answer before reading helps the reader remember that point (the pretesting effect), so the
     question sits at the top of the section, open, and Send waits until the end of the section has been on the screen.
     Their check is not asked until then. At the end, a line says an answer is waiting and takes the reader back to it. */
  function gate(info, d) {
    const g = { reached: false, picked: false, on: null };
    const end = el("div", "phq-end"); end.lang = "he"; end.dir = "rtl"; info.el.append(end);
    const show = () => {
      if (!g.reached || !g.picked || end.firstChild || !d.isConnected || !d.querySelector("button[type=submit]")) return;
      const p = el("p", "phq-status", OURS.waiting + " "), b = el("button", "linkbtn", OURS.toCheck); b.type = "button";
      b.onclick = () => { d.open = true; d.scrollIntoView({ block: "start" }); const s = d.querySelector("button[type=submit]"); if (s) s.focus({ preventScroll: true }); end.replaceChildren(); };
      p.append(b); end.append(p);
    };
    const seenEnd = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { g.reached = true; seenEnd.disconnect(); if (g.on) g.on(); show(); } });
    seenEnd.observe(end);
    g.chose = () => { g.picked = true; show(); };
    return g;
  }
  function draw(info, body, q, after, g) {
    const form = el("form"), set = el("fieldset"), name = "phq" + (++n);
    set.append(el("legend", "", q.question));
    q.answers.forEach(a => {
      const label = el("label", "phq-a"), radio = el("input"); radio.type = "radio"; radio.name = name; radio.value = a.id;
      label.append(radio, el("span", "", a.text), el("span", "phq-mark")); set.append(label);
    });
    const send = el("button", "btn line", S.send); send.type = "submit"; send.disabled = true;
    const status = el("p", "phq-status"); status.setAttribute("role", "status"); status.tabIndex = -1;
    const credit = el("p", "phq-credit", `מתוך פניני הלכה, הרב אליעזר מלמד, מכון הר ברכה · ${info.ref} · `);
    const a = el("a", "", "למדור באתר פניני הלכה ↗"); a.href = info.url; a.target = "_blank"; a.rel = "noopener"; credit.append(a);
    form.append(set, send); body.replaceChildren(form, status, credit);
    form.onchange = () => { if (g) g.chose(); send.disabled = !!g && !g.reached; };
    if (g && !g.reached) {
      status.textContent = OURS.before;
      g.on = () => { status.textContent = OURS.reached; send.disabled = !form.querySelector("input:checked"); };
    }
    form.onsubmit = async e => {
      e.preventDefault();
      const picked = form.querySelector("input:checked"); if (!picked || set.disabled) return;
      set.disabled = true; send.disabled = true; status.textContent = S.checking;
      try {
        const res = await call(info.slug, { version: q.version, answer_id: picked.value });
        if (!res || !isAnswer(res.correct)) throw new Error("bad answer");
        const right = res.correct.id === picked.value;
        set.querySelectorAll("label").forEach(l => {
          const v = l.querySelector("input").value, mark = l.querySelector(".phq-mark");
          if (v === res.correct.id) { l.classList.add("right"); mark.textContent = "✓ " + S.right; }
          else if (v === picked.value) { l.classList.add("wrong"); mark.textContent = "✗ " + S.wrong; }
        });
        send.remove();
        status.textContent = (right ? S.correct : S.incorrect).replace("%s", () => res.correct.text.replace(/[.!?…]+$/, ""));
        if (!right && info.missed) keep(info, status);
        if (after) after();

      } catch (err) {
        if ([404, 409].includes(err.status)) return again(info, body, S.refresh);   // they changed the question meanwhile
        status.textContent = err.status === 429 ? S.wait : S.answerError;
        set.disabled = false; send.disabled = false;
      }
      status.focus({ preventScroll: true });
    };
  }
  /* a missed question puts its chapter on Review (app.js says how); said on screen, with a way to take it off again */
  function keep(info, status) {
    const undo = info.missed(); if (!undo) return;
    const p = el("p", "phq-kept", OURS.kept + " "), b = el("button", "linkbtn", OURS.undo); b.type = "button";
    b.onclick = () => { undo(); p.textContent = OURS.removed; p.tabIndex = -1; p.focus({ preventScroll: true }); };
    p.append(b); status.after(p);
  }
  /* The questions of a whole chapter, one after another: a button at the chapter's end, offered once one of its sections
     is known to have a question. Each section is asked about only when the reader reaches it, so opening the chapter's
     questions is one request, not the whole chapter at once (their quiz limits how fast it is asked). Nothing is scored
     or counted up; "section 3 of 12" only says how far the end is. */
  function chapterBox(box, sections) {
    if (box.firstChild) return;
    const start = el("button", "btn gold", OURS.chapter); start.type = "button";
    box.append(start);
    start.onclick = () => { start.disabled = true; step(box, sections, 0, false); };
  }
  function closer(box, sections) {
    const close = el("button", "btn line", OURS.close); close.type = "button";
    close.onclick = () => { box.replaceChildren(); chapterBox(box, sections); box.firstChild.focus({ preventScroll: true }); };
    return close;
  }
  /* the next section from `from` that has a question; a limit or a failure says so and offers to go on from there */
  async function step(box, sections, from, moved) {
    const wait = el("p", "phq-status", S.loading); wait.setAttribute("role", "status"); box.replaceChildren(wait, closer(box, sections));
    for (let k = from; k < sections.length; k++) {
      const info = sections[k];
      let q = seen.get(info.slug), why = "";
      if (q === undefined) {
        if (Date.now() < waitUntil) why = S.wait;
        else try { q = await call(info.slug); if (!isQuestion(q)) q = null; seen.set(info.slug, q); }
        catch (e) { if (e.status === 404) seen.set(info.slug, q = null); else why = e.status === 429 ? S.wait : S.unavailable; }
      }
      if (!wait.isConnected) return;   // closed while it was loading
      if (why) {
        const p = el("p", "phq-status", why), again = el("button", "btn gold", S.retry); again.type = "button"; p.tabIndex = -1;
        again.onclick = () => step(box, sections, k, true);
        const row = el("div", "phq-row"); row.append(again, closer(box, sections));
        box.replaceChildren(p, row); p.focus({ preventScroll: true }); return;
      }
      if (!q) continue;
      const head = el("p", "phq-of", OURS.of.replace("%1", k + 1).replace("%2", sections.length)); head.tabIndex = -1;
      const body = el("div", "phq-body"), next = el("button", "btn gold", OURS.next); next.type = "button"; next.hidden = true;
      next.onclick = () => step(box, sections, k + 1, true);
      const row = el("div", "phq-row"); row.append(next, closer(box, sections));
      box.replaceChildren(head, body, row);
      draw(info, body, q, () => { next.hidden = false; });
      if (moved) head.focus({ preventScroll: true });
      return;
    }
    const p = el("p", "phq-status", OURS.done); p.tabIndex = -1;
    box.replaceChildren(p, closer(box, sections)); p.focus({ preventScroll: true });
  }
  function again(info, body, message) {
    seen.delete(info.slug);
    const b = el("button", "btn line", S.retry); b.type = "button";
    const p = el("p", "phq-status", message); p.setAttribute("role", "status"); p.tabIndex = -1;
    b.onclick = async () => {
      b.disabled = true;
      try { const q = await call(info.slug); if (!isQuestion(q)) throw new Error("no question"); seen.set(info.slug, q); draw(info, body, q); body.querySelector("input").focus({ preventScroll: true }); }
      catch { b.disabled = false; p.textContent = S.unavailable; }
    };
    body.replaceChildren(p, b); p.focus({ preventScroll: true });
  }
  function load(info, found) {
    queue = queue.then(async () => {
      if (!info.mark.isConnected || Date.now() < waitUntil) return;
      let q = seen.get(info.slug);
      if (q === undefined) {
        try { q = await call(info.slug); if (!isQuestion(q)) q = null; }
        catch (e) { if (e.status !== 404) return; q = null; }   // offline or busy: asked again when it next comes into view
        seen.set(info.slug, q);
      }
      io.unobserve(info.mark);
      if (q && info.mark.isConnected) { info.mark.replaceChildren(fold(info, q)); found(); }
    }).catch(() => {});
  }
  /* sections: [{el, slug, url, ref, missed}]; end: where the chapter's questions go; first: each question at the top of
     its section, to try before reading (Settings → Language → Question first) */
  function watch(sections, end, first) {
    const marks = new WeakMap();
    if (io) io.disconnect();
    io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) load(marks.get(e.target), () => end && chapterBox(end, sections)); }), { rootMargin: "0px 0px 400px 0px" });
    sections.forEach(s => {
      let mark = s.el.querySelector(":scope > .phq-slot");
      if (mark && !!first !== mark.classList.contains("phq-top")) { mark.remove(); s.el.querySelectorAll(":scope > .phq-end").forEach(x => x.remove()); mark = null; }
      if (mark && mark.firstChild) return;
      if (!mark) {
        mark = el("div", "phq-slot" + (first ? " phq-top" : ""));
        const bar = first && s.el.querySelector(":scope > .sectools");
        if (!first) s.el.append(mark); else if (bar) bar.after(mark); else s.el.prepend(mark);
      }
      marks.set(mark, { ...s, mark, first: !!first }); io.observe(mark);
    });
  }
  return { watch };
})();
