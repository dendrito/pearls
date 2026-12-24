#!/usr/bin/env python3
"""The app never picks another language over the reader's (Curió, 22 Dec 2026: "the review isn't just about the glossary, but
about how the app picks English over the translation of a language... I just don't want any more surprises").

For a reader in Spanish, Portuguese, French or Hebrew this opens every page, every book and every chapter and checks what is
really on the screen, block by block, not only the interface words (test_ui_english.py looks at those and skips the text):
  words    no sentence in English, nor in another of our languages (Spanish in a Portuguese page), in the text, the titles, the
           labels and tooltips, or the browser tab;
  text     each chapter shows the reader's language, whole: every section there, marked with its language;
  links    a link to Har Bracha's English pages only where the words beside it say it is in English;
  sound    Listen on every chapter: a voice in the reader's language, the Hebrew recording for a Hebrew reader, or a
           question first. No English recording is ever asked for;
  Google   the pages a search engine finds (www/read), which the app itself never opens;
  search   the results of real searches; citations: the name on every link, and the sheets; Both and Side by side; a first
           visit from a browser in that language.

    python3 test_language.py            # all four, about 5 minutes each (they run side by side)
    python3 test_language.py pt         # one language
    python3 test_language.py pt --quick # every page, and one chapter of each book

Hebrew text comes from work/he and work/he-en, since the live site can't be reached here. Must end "language: N/N"."""
import glob, json, os, re, subprocess, sys, urllib.parse
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__))
url = "file://" + os.path.join(here, "www", "index.html")
LANGS = ["es", "pt", "fr", "he"]
QUICK = "--quick" in sys.argv
want = [a for a in sys.argv[1:] if a in LANGS]

if len(want) != 1:   # one process for each language, side by side
    ps = [(l, subprocess.Popen([sys.executable, os.path.abspath(__file__), l] + (["--quick"] if QUICK else []), stdout=subprocess.PIPE, text=True)) for l in (want or LANGS)]
    good = all_ = 0
    for l, p in ps:
        out = p.communicate()[0]; print(f"===== {l} =====\n{out.rstrip()}")
        m = re.search(r"language: (\d+)/(\d+)\s*$", out)
        if m: good += int(m[1]); all_ += int(m[2])
        else: all_ += 1
    print(f"language: {good}/{all_}"); sys.exit(good != all_)
L = want[0]

# Small words that only one of the languages has. Two of them in a block of text (or one in a short label) means that language.
ONLY = {
    "en": "the and of with that this which from your you is was were are not have it its to they when will would who there been because into she her their them then what how where only read listen next about",
    "es": "y el los las pero también según muy usted hay sus esto eso desde hasta donde cuando porque aunque hacia así después además entonces siempre mismo quien cual otro está están hace hacer dice puede debe del al",
    "pt": "não uma também você muito são há isso isto até onde quando porque embora então sempre mesmo quem qual outro está estão faz fazer diz pode deve do da dos das ao pelo pela em nos nas seu sua mais depois segundo",
    "fr": "le les des une est sont dans avec pour qui mais aussi selon très vous il elle ils cette cet ces du au aux ne pas où quand parce alors toujours même quel autre fait faire dit peut doit sur par ou"}
words = {k: set(v.split()) for k, v in ONLY.items()}
EXTRA = {"es": "en no una por para se con lo más si es ser como que un a o e la de su ya", "pt": "no por para se com o mais é ser como que um a e os as de já lo la las los por del al y el muy", "fr": "à de en la que un si on ce se y plus leur son sa ses l d qu c n s j es la", "he": ""}
own = (words.get(L, set()) | set(EXTRA[L].split()))
if L == "pt": own -= {"y", "el", "los", "las", "del", "muy", "al"}
FOREIGN = {k: sorted(v - own) for k, v in words.items() if k != L}
# Names that hold such a word and are right in every language
NAMES = r"Desde El|El Al|LA|Bet El|Beit El|Beth El|El Shad|Kel|Los Angeles"

# The English names of our books are never right on another language's page, and hold none of the small words above ("Family Purity")
BOOKS_EN = ["Women['’]s Prayer", "Family Purity", "Nation & Land", "The Nation and the Land", "Days of Awe", "Likkutim I", "Laws of [A-Z]"]
SCAN = r"""([F, NAMES, LANG, BOOKS]) => {
  const S = {}; for (const k in F) S[k] = new Set(F[k]);
  const out = [], nm = new RegExp("\\b(?:" + NAMES + ")\\b", "g"), bk = new RegExp("\\b(?:" + BOOKS.join("|") + ")");
  const judge = (s, where, lg) => {
    s = s.replace(/\s+/g, " ").replace(nm, " ").replace(/\bIs(?=\.? \d)/g, " ").replace(/\([^()]*Project Authors[^()]*\)/g, " ").trim();   // "Is 1, 2": Isaiah in French
    if (!/[A-Za-z]{2}/.test(s) || /^Copyright .*Project Authors/.test(s)) return;   // (names of authors and copyright lines stay as their authors wrote them)
    if (bk.test(s)) out.push(["english book name", where, s.slice(0, 170), s.match(bk)[0]]);
    const ws = (s.match(/(?<![\p{L}’'‘´-])[\p{L}]+(?:[’'‘´][\p{L}]+)*(?![\p{L}´-])/gu) || []).map(x => x.toLowerCase());
    for (const k in S) { const h = ws.filter(x => S[k].has(x));
      if (k === "en" ? h.length >= 2 || (h.length && ws.length < 9) : h.length >= 3 && h.length / ws.length > .12 && new Set(h).size > 1) out.push([k + " words", where, s.slice(0, 170), h.slice(0, 6).join(" ")]); } };
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT); let e;
  while ((e = w.nextNode())) {
    if (/^(SCRIPT|STYLE|SVG|TEMPLATE)$/i.test(e.tagName) || !e.getClientRects().length || e.closest("[data-noui][lang=en],pre")) continue;
    const cls = ((e.closest("[class]") || {}).className || "").toString().slice(0, 40);
    const direct = [...e.childNodes].some(n => n.nodeType === 3 && /[A-Za-z]{2}/.test(n.nodeValue));
    if (direct && !/^(I|B|EM|STRONG)$/.test(e.tagName)) judge([...e.childNodes].map(n => n.nodeType === 3 ? n.nodeValue : /^(I|B|EM|STRONG)$/.test(n.nodeName) ? n.textContent : " ").join(""), e.tagName + "." + cls);
    for (const a of ["aria-label", "title", "placeholder", "alt"]) { const v = e.getAttribute(a); if (v) judge(v, "@" + a + "." + cls); }
    if (e.tagName === "A" && /yhb\.org\.il\/(?:en\/|pninayomit-en)/.test(e.href) && !/\((en inglés|em inglês|en anglais|באנגלית)\)|inglés|inglês|anglais|אנגלית/i.test((e.closest("li,p") || e).textContent)) out.push(["english link", cls, e.href, e.textContent.slice(0, 60)]);
    if (e.matches("a.pc-cite[title]") && LANG === "he" && /[A-Za-z]{2}/.test(e.title) && /[\u05d0-\u05ea]/.test(e.textContent) && e.dataset.ref && !/^\s*שם/.test(e.textContent)) out.push(["latin name", cls, e.title, e.textContent]);
    if (e.matches("a.pc-cite[data-ref][title]") && /\b(?:Genesis|Exodus|Leviticus|Numbers|Deuteronomy|Joshua|Judges|Kings|Isaiah|Jeremiah|Ezekiel|Psalms|Proverbs|Lamentations|Ecclesiastes|Chronicles|Repentance|Blessings|Prayer|Festivals|Sabbath|Jerusalem Talmud|Volume|Part One|Part Two)\b/.test(e.title)) out.push(["english name", cls, e.title, e.textContent]);
  }
  judge(document.title, "the browser tab"); if (document.documentElement.lang !== LANG && !(LANG === "pt" && /^pt/.test(document.documentElement.lang))) out.push(["page language", "html", document.documentElement.lang, ""]);
  return out; }"""

rd = lambda f: json.load(open(f, encoding="utf-8"))
def posts(slugs):
    out = []
    for cid in {s[:5] for s in slugs}:
        f = next((p for p in (f"{here}/work/{d}/{cid}.json" for d in ("he-en", "he")) if os.path.exists(p)), None)
        out += [{"slug": s["slug"], "link": f"https://ph.yhb.org.il/{s['slug']}/", "title": {"rendered": s["title_he"]}, "content": {"rendered": s["body_he"]}} for s in (rd(f)["sections"] if f else []) if s["slug"] in slugs]
    return out

ok = tot = 0
def check(name, cond, detail=""):
    global ok, tot
    tot += 1; ok += bool(cond); print(("ok   " if cond else "FAIL ") + name + ("" if cond else f"\n     {detail}"), flush=True)
found = {}
def scan(pg, where):
    for r in pg.evaluate(SCAN, [FOREIGN, NAMES, L, BOOKS_EN]): found.setdefault(tuple(r[:2]) + (re.sub(r"\d+", "#", r[2]), r[3]), []).append(where)
def report(name):
    rows = sorted(found.items(), key=lambda x: -len(x[1]))
    check(name, not rows, f"{len(rows)} different:\n     " + "\n     ".join(f"{len(v)}x from {v[0]}: {' | '.join(k)}" for k, v in rows[:40])); found.clear()

SEARCHES = {"es": ["velas de shabat", "carne y leche", "bendiciones", "ayuno", "tefilin", "muktze"], "pt": ["velas de shabat", "carne e leite", "bênçãos", "jejum", "tefilin", "muktsê"],
            "fr": ["bougies de chabbat", "viande et lait", "bénédictions", "jeûne", "téphilines", "mouktsé"], "he": ["נרות שבת", "בשר וחלב", "ברכות", "תענית", "תפילין", "מוקצה"]}[L]
VOICE_STUB = """have => {
  const dl = new Set(have), all = have.length > 0;
  window.Voice = Object.assign({}, window.Voice, { needsDownload: id => !dl.has(id), wifiOnly: () => true, setWifiOnly() {},
    status: async () => ({ bytes: 373e6 }), mayDownload: () => ({ ok: true }), sizeMb: () => 63, remove: async id => { dl.delete(id); } });
  PEARLS.NE.load = (k, o = {}) => { if (o.onBytes) o.onBytes({ url: 'x', loaded: 5e6 }); return new Promise(() => {}); };   // a download that is still running
  if (all) for (const v of ['en_US-mike-medium', 'pt_BR-faber-medium', 'es_ES-davefx-medium']) PEARLS.VHAVE.set('p:' + v, true);
}"""
VOICE = {"es": "es_ES-davefx-medium", "pt": "pt_BR-faber-medium", "fr": "fr_FR-mls-medium#1590", "he": ""}[L]
PAGES = ["", "books", "books-official", "books-ai", "books-he", "library", "progress", "search", "credits", "licences", "haskamot", "updates", "missing", "calendar", "daily", "read", "history", "downloads", "spelling", "pl-daily-mix", "pl-later"]

with sync_playwright() as p:
    exe = glob.glob("/opt/pw-browsers/chromium-*/chrome-linux64/chrome")
    b = p.chromium.launch(**({"executable_path": exe[0]} if exe else {}), args=["--allow-file-access-from-files"])
    sound = []
    def route(r):
        u = r.request.url
        if not u.startswith("http"): return r.continue_()
        if re.search(r"\.(?:mp3|m4a|wav)\b", u): sound.append(u); return r.abort()
        q = urllib.parse.parse_qs(urllib.parse.urlparse(u).query)
        if "wp-json" in u and "slug" in q: return r.fulfill(status=200, headers={"access-control-allow-origin": "*"}, content_type="application/json", body=json.dumps(posts(set(q["slug"][0].split(",")))))
        return r.abort()
    def visit(prefs, locale=None):
        c = b.new_context(viewport={"width": 390, "height": 844}, **({"locale": locale} if locale else {})); c.route("**/*", route)
        if prefs is not None:
            c.add_init_script("if(!localStorage['pearls:onb']){localStorage['pearls:onb']='1';localStorage['pearls:interests']='[\"shabbat\"]';localStorage['pearls:prefs']=%s}" % json.dumps(json.dumps(prefs)))
        g = c.new_page(); g.on("pageerror", lambda e: errs.append(str(e))); g.goto(url); g.wait_for_timeout(1500); return g
    errs = []
    pg = visit({"secView": "all", "read": L})
    go = lambda h, ms=450: (pg.evaluate("h=>{location.hash=h}", h), pg.wait_for_timeout(ms))
    ids = pg.evaluate("PEARLS.TRACKS.map(t=>t.id)"); vols = pg.evaluate("PEARLS.VOLS.map(v=>v.book)")
    if QUICK: ids = [next(i for i in ids if i.startswith(v)) for v in vols]
    for h in PAGES + ["vol-" + v for v in vols]: go(h); scan(pg, "#" + h)
    report(f"{len(PAGES) + len(vols)} pages: nothing in another language")

    # every chapter
    # a chapter that exists only in Hebrew so far, or a foreword Har Bracha hasn't translated into this language, says so and asks: that is the right page for it, and the only chapters that may
    bad = []; heonly = [] if L == "he" else pg.evaluate("l => PEARLS.TRACKS.filter(t => (t.n === 0 || (t.vol.he || t.he) && !t.official && !t.translated) && !(PH_XL.ch[t.id] || {})[l]).map(t => t.id)", L)
    print("     not in this language yet:", len(heonly), heonly)
    # nothing to hear: no recording at all, and no text a voice could read to this reader
    silent = pg.evaluate("l => PEARLS.TRACKS.filter(t => !PEARLS.hasHe(t) && !PEARLS.hasEn(t) && !(PH_XL.ch[t.id] || {})[l] && (t.vol.he || t.he) && !t.official && !t.translated).map(t => t.id)", L)
    for i in [i for i in ids if i in heonly]:
        go("ch-" + i, 250); scan(pg, "ch-" + i)
        if not pg.locator("#reader .xlask").count() or pg.locator("#sec-1").count(): bad.append((i, "does not ask"))
    for i in [i for i in ids if i not in heonly]:
        pg.evaluate("h=>{location.hash=h}", "ch-" + i)
        try: pg.wait_for_function("i=>location.hash==='#ch-'+i&&document.querySelector('#sec-1')&&!document.querySelector('#reader .loading')", arg=i, timeout=20000)
        except Exception: bad.append((i, "no text")); continue
        pg.wait_for_timeout(120); scan(pg, "ch-" + i)
        r = pg.evaluate("""l => { const S = [...document.querySelectorAll('#reader section[id^=sec-]')], vis = e => e.getClientRects().length && e.textContent.trim().length > 40;
          const body = s => [...s.querySelectorAll('.ai-sec,.en-body,.xl-body,.hebslot,.heb-orig,[lang]')].filter(vis);
          const none = S.filter(s => !body(s).length).map(s => s.id);
          const wrong = S.filter(s => { const t = body(s).map(e => e.textContent).join(' '), he = (t.match(/[\\u05d0-\\u05ea]/g) || []).length, la = (t.match(/[a-zà-ÿ]/gi) || []).length; return l === 'he' ? he < la : la < he; }).map(s => s.id);
          return { n: S.length, none, wrong, ask: !!document.querySelector('#reader .xlask') }; }""", L)
        if not r["n"] or r["none"] or r["wrong"] or r["ask"]: bad.append((i, r))
    check(f"{len(ids)} chapters: each opens whole in {L}", not bad, bad[:12])
    report(f"{len(ids)} chapters: no sentence, label, name or link in another language")

    # sound: with no voice for the language on the device, then with one
    LISTEN = """async ([ids, l]) => { const out = []; const wait = ms => new Promise(r => setTimeout(r, ms));
      for (const i of ids) { const t = PEARLS.BYID[i]; location.hash = 'ch-' + i;
        for (let k = 0; k < 40 && !document.querySelector(`[data-act="playch"][data-id="${i}"]`); k++) await wait(25);
        const b = document.querySelector(`[data-act="playch"][data-id="${i}"]`); if (!b) { out.push([i, 'no Listen button']); continue; }
        b.click(); await wait(30);
        const ask = document.querySelector('[data-xlask]') || [...document.querySelectorAll('dialog,.dialog,.sheet,[role=dialog]')].some(d => d.querySelector('[data-en],[data-he]')), src = PEARLS.audio.src || '';
        const how = ask ? 'asks' : /^speech:/.test(src) ? 'voice ' + src.split(':')[3] : /\\/he\\/|_he|-he/.test(src) || PEARLS.P.lang === 'he' ? 'he' : PEARLS.P.lang;
        out.push([i, how]); const x = document.querySelector('[data-xlask]') ; document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(20);
        document.querySelectorAll('.dlg,.scrim,.overlay').forEach(() => {}); PEARLS.audio.pause && PEARLS.audio.pause(); }
      return out; }"""
    sound.clear()
    for have in ([False] if L == "he" else [False, True]):
        if have: pg.evaluate("v => PEARLS.VHAVE.set('p:' + v, true)", VOICE)
        kinds = {}
        for i, h in pg.evaluate(LISTEN, [ids, L]): kinds.setdefault("asks: only in Hebrew" if h == "asks" and i in heonly else "nothing to hear" if h == "no Listen button" and i in silent else h, []).append(i)
        print("     Listen:", {k: len(v) for k, v in kinds.items()})
        fine = {"asks", "he"} if L == "he" else {"voice " + L} if have else {"asks"}
        if L != "he" and set(heonly) & set(ids): fine.add("asks: only in Hebrew")
        check("Listen on every chapter" + (", a voice on the device: it reads the reader's language" if have else ": the Hebrew recording, or a question first" if L == "he" else ", no voice yet: a question first"), set(kinds) - {"nothing to hear"} == fine, {k: v[:8] for k, v in kinds.items() if k not in fine})
    eng = [u for u in sound if re.search(r"/en/|[-_]en[-_.]", u)]
    check("no English recording was asked for", not eng, eng[:5])
    pg.close(); pg = visit({"secView": "all", "read": L})

    # search
    go("search"); thin = []
    for q in SEARCHES:
        pg.fill("#q", ""); pg.fill("#q", q); pg.wait_for_timeout(1500); scan(pg, "search " + q)
        if pg.locator("#view [data-id], #view a[href^='#ch-']").count() < 2: thin.append(q)
    check("real searches find chapters", not thin, thin); report("search results in the reader's language")

    # citation sheets, and every dialog of a chapter that opens the same way
    go("ch-01-02", 1800); n = pg.locator("#reader a.pc-cite[data-ref]:not(.pc-cite-internal)").count(); seen = 0
    for k in range(0, n, max(1, n // 12)):
        a = pg.locator("#reader a.pc-cite[data-ref]:not(.pc-cite-internal)").nth(k)
        a.evaluate("e => e.click()"); pg.wait_for_timeout(120)
        if pg.locator(".pc-sheet").count(): seen += 1; scan(pg, "citation sheet")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(60)
    check("citation sheets open", seen >= 6, (n, seen)); report("citation sheets in the reader's language")

    # Both and Side by side keep the language you were reading
    if L != "he":
        for m in ("both", "side"):
            pg.evaluate("l => PEARLS.setLang(l)", L); pg.evaluate("m => PEARLS.setLang(m)", m); pg.wait_for_timeout(900); scan(pg, m)
            check(f"“{m}”: the Hebrew beside {L}", pg.evaluate("PEARLS.state.prefs.pair") == L, pg.evaluate("PEARLS.state.prefs.pair"))
        report("Both and Side by side: nothing in another language")
    pg.close()

    # the Voice dialog and Settings → Listening as a real device shows them: nothing downloaded, everything downloaded (with
    # the old compact model, Natural measured slow or fast), a Remove asked for and a download running. A browser with no voice
    # on it shows none of these, which is how English stayed there (22 Dec 2026).
    EN_NAMES = r"\b(?:Reuben|Asher|Ezra|Gideon|Hannah|Miriam|Esther|Naomi|Joshua|Benjamin|Leah)\b"
    english = set()
    for state, have, rtf in (("no voice", [], 0), ("all voices, Natural fast", ["natural", "piper"], 1.8), ("all voices, Natural slow", ["natural", "piper"], 0.5)):
        pg = visit({"secView": "all", "read": L}); pg.evaluate("r => r && localStorage.setItem('pearls.voiceRtf', JSON.stringify({ natural: r }))", rtf)
        pg.evaluate(VOICE_STUB, have); pg.wait_for_timeout(300)
        def shown(where):
            pg.wait_for_timeout(400); scan(pg, where)
            if pg.locator(".dialog").count() and L in ("es", "pt", "fr"): english.update(re.findall(EN_NAMES, pg.inner_text(".dialog")))
        def again():   # the states only a tap reaches
            for sel in ("[data-vrm], [data-rmask='natural']", "[data-vdl], [data-xlvdl]"):
                e = pg.locator(".dialog").locator(sel).locator("visible=true")
                if e.count(): e.first.evaluate("e => e.click()"); shown(state + ", after a tap")
        def close():
            pg.evaluate("document.querySelectorAll('.scrim').forEach(s => s.remove())")
        pg.evaluate("PEARLS.quickVoice()"); pg.wait_for_timeout(300)
        if pg.locator(".dialog [data-qall]").count(): pg.locator(".dialog [data-qall]").evaluate("e => e.click()")
        pg.wait_for_timeout(700); pg.evaluate("h => PEARLS.haveCompact(h)", bool(have))
        check(f"the Voice dialog opens ({state})", pg.locator(".dialog").count() == 1, pg.locator(".dialog").count()); shown("Voice dialog, " + state); again(); close()
        pg.evaluate("PEARLS.settingsDialog()"); pg.wait_for_timeout(500)
        pg.evaluate("document.querySelector(\"[data-sgtab='listen']\").click()"); shown("Settings, Listening, " + state); close()
        pg.close()
    report("the Voice dialog and Settings → Listening in the reader's language")
    if L in ("es", "pt", "fr"): check("no English voice offered to this reader there", not english, sorted(english))

    # the pages Google finds (www/read, tools/make_chapter_pages.mjs). They are not part of the app, so nothing above opens them:
    # that is how English book names stayed on them until 23 Dec 2026.
    c = b.new_context(viewport={"width": 390, "height": 844}); c.route("**/*", lambda r: r.continue_() if r.request.url.endswith(".html") else r.abort())
    pg = c.new_page(); books = sorted(glob.glob(f"{here}/www/read/{L}/*/index.html")); files = sorted(glob.glob(f"{here}/www/read/{L}/*/*/index.html"))
    for f in (files[::12] if QUICK else files) + books:   # the book pages and the page about the app
        pg.goto("file://" + f, wait_until="domcontentloaded"); scan(pg, f[len(here) + 5:-11])
    check("the pages Google finds are there", len(files) > 300 and len(books) > 20, (len(files), len(books))); report(f"{len(files) + len(books)} pages Google finds: nothing in another language"); pg.close()

    # a first visit from a browser in this language
    pg = visit(None, {"es": "es-ES", "pt": "pt-BR", "fr": "fr-FR", "he": "he-IL"}[L]); pg.wait_for_timeout(600); scan(pg, "first visit")
    report("a first visit in the browser's language")
    check("no script errors", not errs, errs[:4]); b.close()
print(f"language: {ok}/{tot}"); sys.exit(ok != tot)
