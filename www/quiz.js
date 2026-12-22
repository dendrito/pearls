/* Har Bracha's own question under a section (22 Dec 2026; Curió: "use their own material").
   The question, the answers and the check come live from the quiz on ph.yhb.org.il (through /api/quiz), and every word
   the reader sees in the fold is theirs, apart from the credit line. Nothing is bundled, so nothing goes out of date.
   In English, Spanish, French and Portuguese the question is our AI translation of their Hebrew, labelled so, made ahead
   of time (tools/make_quiz.py, www/quiz-xl/); only the check of an answer asks their server, so a question they have
   changed since is refused there. A section without a question shows nothing.
   A section is asked about when its end comes near the screen, one at a time. Nothing is scored or kept: the only thing
   saved on the device is the random number their quiz needs (localStorage "pearls.quizId"). */
window.PEARLS_QUIZ = (() => {
  const WORDS = {
    he: {   // theirs, as on ph.yhb.org.il, then the few that are Pearls' own
      title: "שאלה על ההלכה", send: "שליחה", checking: "בודק את תשובתך…", unavailable: "השאלה אינה זמינה כרגע.",
      answerError: "אירעה תקלה בבדיקת התשובה.", retry: "נסה שוב", wait: "הגעת למגבלת השימוש. אפשר לנסות שוב כשההמתנה תסתיים.",
      refresh: "אירעה תקלה, נא לרענן ולנסות שוב.", right: "תשובה נכונה", wrong: "תשובה שגויה",
      correct: "כל הכבוד! התשובה היא אכן %s.", incorrect: "הפעם לא צדקת. התשובה היא %s.", loading: "השאלה בטעינה…",
      chapter: "שאלות על הפרק", of: "מדור %1 מתוך %2", next: "השאלה הבאה", done: "אלה כל השאלות בפרק.", close: "סגירה",
      kept: "המדור נשמר ברשימה ״חזרה״.", undo: "ביטול", removed: "בוטל.",
      credit: "מתוך פניני הלכה, הרב אליעזר מלמד, מכון הר ברכה", link: "למדור באתר פניני הלכה ↗",
      /* "Question first": the question before the section, checked once the reader has read to its end */
      before: "בחרו תשובה לפני הקריאה. הבדיקה תיפתח כשתגיעו לסוף המדור.",
      reached: "הגעתם לסוף המדור. אפשר לבדוק את התשובה.",
      waiting: "התשובה שבחרתם לשאלה שבראש המדור מחכה לבדיקה.", toCheck: "לבדיקת התשובה"
    },
    en: {
      title: "A question on this section", ai: "AI translation", send: "Check my answer", checking: "Checking your answer…",
      unavailable: "The question isn’t available right now.", answerError: "Your answer couldn’t be checked.", retry: "Try again",
      wait: "That’s the limit for now. Try again in a little while.", refresh: "This question has changed since it was translated, so it can’t be checked here.",
      right: "Right answer", wrong: "Your answer", correct: "Well done! The answer is %s.", incorrect: "Not this time. The answer is %s.",
      loading: "Loading the question…", chapter: "Questions on this chapter", of: "Section %1 of %2", next: "Next question",
      done: "Those are all the questions for this chapter so far.", close: "Close", kept: "This section is now on your Review list.",
      undo: "Undo", removed: "Removed.", credit: "From Peninei Halakha, Rabbi Eliezer Melamed, Yeshivat Har Bracha", link: "This section in Hebrew ↗",
      before: "Choose an answer before you read. You can check it when you reach the end of the section.",
      reached: "You’ve reached the end of the section. You can check your answer now.",
      waiting: "Your answer to the question at the top of this section is waiting to be checked.", toCheck: "Go to my answer"
    },
    es: {
      title: "Una pregunta sobre esta sección", ai: "Traducción con IA", send: "Comprobar mi respuesta", checking: "Comprobando tu respuesta…",
      unavailable: "La pregunta no está disponible ahora.", answerError: "No se pudo comprobar tu respuesta.", retry: "Intentar de nuevo",
      wait: "Has llegado al límite por ahora. Vuelve a intentarlo dentro de un rato.", refresh: "Esta pregunta cambió después de traducirse, así que no se puede comprobar aquí.",
      right: "Respuesta correcta", wrong: "Tu respuesta", correct: "¡Muy bien! La respuesta es %s.", incorrect: "Esta vez no. La respuesta es %s.",
      loading: "Cargando la pregunta…", chapter: "Preguntas sobre este capítulo", of: "Sección %1 de %2", next: "Siguiente pregunta",
      done: "Estas son todas las preguntas de este capítulo por ahora.", close: "Cerrar", kept: "Esta sección está ahora en tu lista Repasar.",
      undo: "Deshacer", removed: "Quitada.", credit: "De Peninei Halajá, rabino Eliezer Melamed, Yeshivat Har Bracha", link: "Esta sección en hebreo ↗",
      before: "Elige una respuesta antes de leer. Podrás comprobarla cuando llegues al final de la sección.",
      reached: "Has llegado al final de la sección. Ya puedes comprobar tu respuesta.",
      waiting: "Tu respuesta a la pregunta del principio de esta sección está pendiente de comprobar.", toCheck: "Ir a mi respuesta"
    },
    pt: {
      title: "Uma pergunta sobre esta seção", ai: "Tradução por IA", send: "Conferir minha resposta", checking: "Conferindo sua resposta…",
      unavailable: "A pergunta não está disponível agora.", answerError: "Não foi possível conferir sua resposta.", retry: "Tentar de novo",
      wait: "Você chegou ao limite por enquanto. Tente de novo daqui a pouco.", refresh: "Esta pergunta mudou depois de traduzida, por isso não pode ser conferida aqui.",
      right: "Resposta certa", wrong: "Sua resposta", correct: "Muito bem! A resposta é %s.", incorrect: "Desta vez não. A resposta é %s.",
      loading: "Carregando a pergunta…", chapter: "Perguntas sobre este capítulo", of: "Seção %1 de %2", next: "Próxima pergunta",
      done: "Essas são todas as perguntas deste capítulo por enquanto.", close: "Fechar", kept: "Esta seção agora está na sua lista Revisar.",
      undo: "Desfazer", removed: "Removida.", credit: "De Peninei Halakha, rabino Eliezer Melamed, Yeshivat Har Bracha", link: "Esta seção em hebraico ↗",
      before: "Escolha uma resposta antes de ler. Você poderá conferi-la quando chegar ao fim da seção.",
      reached: "Você chegou ao fim da seção. Já pode conferir sua resposta.",
      waiting: "Sua resposta à pergunta do início desta seção ainda não foi conferida.", toCheck: "Ir para minha resposta"
    },
    fr: {
      title: "Une question sur cette section", ai: "Traduction par IA", send: "Vérifier ma réponse", checking: "Vérification de votre réponse…",
      unavailable: "La question n’est pas disponible pour le moment.", answerError: "Votre réponse n’a pas pu être vérifiée.", retry: "Réessayer",
      wait: "Vous avez atteint la limite pour le moment. Réessayez un peu plus tard.", refresh: "Cette question a changé depuis sa traduction : elle ne peut pas être vérifiée ici.",
      right: "Bonne réponse", wrong: "Votre réponse", correct: "Bravo ! La réponse est %s.", incorrect: "Pas cette fois. La réponse est %s.",
      loading: "Chargement de la question…", chapter: "Questions sur ce chapitre", of: "Section %1 sur %2", next: "Question suivante",
      done: "Voilà toutes les questions de ce chapitre pour le moment.", close: "Fermer", kept: "Cette section est maintenant dans votre liste Réviser.",
      undo: "Annuler", removed: "Retirée.", credit: "Extrait de Peniné Halakha, Rav Eliezer Melamed, Yeshivat Har Bracha", link: "Cette section en hébreu ↗",
      before: "Choisissez une réponse avant de lire. Vous pourrez la vérifier à la fin de la section.",
      reached: "Vous êtes à la fin de la section. Vous pouvez maintenant vérifier votre réponse.",
      waiting: "Votre réponse à la question posée au début de cette section n’a pas encore été vérifiée.", toCheck: "Aller à ma réponse"
    }
  };
  const W = info => WORDS[info.lang || "he"];
  const dirOf = info => info.lang && info.lang !== "he" ? "ltr" : "rtl";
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
    const S = W(info), d = el("details", "phq" + (info.first ? " phq-first" : "")); d.lang = info.lang || "he"; d.dir = dirOf(info);
    const sum = el("summary", "", S.title); if (S.ai) sum.append(" ", el("span", "aitag sm", S.ai));
    d.append(sum);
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
    const S = W(info), end = el("div", "phq-end"); end.lang = info.lang || "he"; end.dir = dirOf(info); info.el.append(end);
    const show = () => {
      if (!g.reached || !g.picked || end.firstChild || !d.isConnected || !d.querySelector("button[type=submit]")) return;
      const p = el("p", "phq-status", S.waiting + " "), b = el("button", "linkbtn", S.toCheck); b.type = "button";
      b.onclick = () => { d.open = true; d.scrollIntoView({ block: "start" }); const s = d.querySelector("button[type=submit]"); if (s) s.focus({ preventScroll: true }); end.replaceChildren(); };
      p.append(b); end.append(p);
    };
    const seenEnd = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { g.reached = true; seenEnd.disconnect(); if (g.on) g.on(); show(); } });
    seenEnd.observe(end);
    g.chose = () => { g.picked = true; show(); };
    return g;
  }
  function draw(info, body, q, after, g) {
    const S = W(info), form = el("form"), set = el("fieldset"), name = "phq" + (++n);
    set.append(el("legend", "", q.question));
    q.answers.forEach(a => {
      const label = el("label", "phq-a"), radio = el("input"); radio.type = "radio"; radio.name = name; radio.value = a.id;
      label.append(radio, el("span", "", a.text), el("span", "phq-mark")); set.append(label);
    });
    const send = el("button", "btn line", S.send); send.type = "submit"; send.disabled = true;
    const status = el("p", "phq-status"); status.setAttribute("role", "status"); status.tabIndex = -1;
    const credit = el("p", "phq-credit", `${S.credit} · ${info.ref} · `);
    const a = el("a", "", S.link); a.href = info.url; a.target = "_blank"; a.rel = "noopener"; credit.append(a);
    form.append(set, send); body.replaceChildren(form, status, credit);
    form.onchange = () => { if (g) g.chose(); send.disabled = !!g && !g.reached; };
    if (g && !g.reached) {
      status.textContent = S.before;
      g.on = () => { status.textContent = S.reached; send.disabled = !form.querySelector("input:checked"); };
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
        status.textContent = (right ? S.correct : S.incorrect).replace("%s", () => (q.answers.find(x => x.id === res.correct.id) || res.correct).text.replace(/[.!?…]+$/, ""));
        if (!right && info.missed) keep(info, status);
        if (after) after();

      } catch (err) {
        if ([404, 409].includes(err.status)) return info.q ? stale(info, body) : again(info, body, S.refresh);   // they changed the question meanwhile
        status.textContent = err.status === 429 ? S.wait : S.answerError;
        set.disabled = false; send.disabled = false;
      }
      status.focus({ preventScroll: true });
    };
  }
  /* a missed question puts its chapter on Review (app.js says how); said on screen, with a way to take it off again */
  function keep(info, status) {
    const undo = info.missed(); if (!undo) return;
    const S = W(info), p = el("p", "phq-kept", S.kept + " "), b = el("button", "linkbtn", S.undo); b.type = "button";
    b.onclick = () => { undo(); p.textContent = S.removed; p.tabIndex = -1; p.focus({ preventScroll: true }); };
    p.append(b); status.after(p);
  }
  /* The questions of a whole chapter, one after another: a button at the chapter's end, offered once one of its sections
     is known to have a question. Each section is asked about only when the reader reaches it, so opening the chapter's
     questions is one request, not the whole chapter at once (their quiz limits how fast it is asked). Nothing is scored
     or counted up; "section 3 of 12" only says how far the end is. */
  function chapterBox(box, sections) {
    if (box.firstChild || !sections.length) return;
    const start = el("button", "btn gold", W(sections[0]).chapter); start.type = "button";
    box.append(start);
    start.onclick = () => { start.disabled = true; step(box, sections, 0, false); };
  }
  function closer(box, sections) {
    const close = el("button", "btn line", W(sections[0]).close); close.type = "button";
    close.onclick = () => { box.replaceChildren(); chapterBox(box, sections); box.firstChild.focus({ preventScroll: true }); };
    return close;
  }
  /* the next section from `from` that has a question; a limit or a failure says so and offers to go on from there */
  async function step(box, sections, from, moved) {
    const S = W(sections[0]), wait = el("p", "phq-status", S.loading); wait.setAttribute("role", "status"); box.replaceChildren(wait, closer(box, sections));
    for (let k = from; k < sections.length; k++) {
      const info = sections[k];
      let q = info.q || seen.get(info.slug), why = "";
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
      const head = el("p", "phq-of", S.of.replace("%1", k + 1).replace("%2", sections.length)); head.tabIndex = -1;
      const body = el("div", "phq-body"), next = el("button", "btn gold", S.next); next.type = "button"; next.hidden = true;
      next.onclick = () => step(box, sections, k + 1, true);
      const row = el("div", "phq-row"); row.append(next, closer(box, sections));
      box.replaceChildren(head, body, row);
      draw(info, body, q, () => { next.hidden = false; });
      if (moved) head.focus({ preventScroll: true });
      return;
    }
    const p = el("p", "phq-status", S.done); p.tabIndex = -1;
    box.replaceChildren(p, closer(box, sections)); p.focus({ preventScroll: true });
  }
  function stale(info, body) {   // a translation of a question they have since changed
    const p = el("p", "phq-status", W(info).refresh); p.setAttribute("role", "status"); p.tabIndex = -1;
    body.replaceChildren(p); p.focus({ preventScroll: true });
  }
  function again(info, body, message) {
    const S = W(info); seen.delete(info.slug);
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
      if (!info.mark.isConnected || (!info.q && Date.now() < waitUntil)) return;
      let q = info.q || seen.get(info.slug);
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
