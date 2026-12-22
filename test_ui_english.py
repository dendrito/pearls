"""No English on the interface in es / pt / fr / he (Curió, 17 Dec 2026: "no mixing of languages on any page").

Opens every page, then every dialog, sheet and tab reachable from it, with the interface in each of the four languages,
and fails if any English interface text is on the screen. What counts as English:
  - a phrase PEARLS_UI could translate (an exact phrase or a pattern in ui-words.js / ui-lang.js) that was left as it was;
  - in es / pt / fr: a word that only English has (the, your, nothing, finish…, list at ENGLISH below);
  (the same word list for he: names, fonts and licence ids written in Latin letters are not English words, so they pass).
Never read as English (the same containers ui-lang.js leaves alone): Har Bracha's text, our AI translations, footnotes,
the sayings, anything marked data-noui, text boxes, and any element whose lang is not the page's own.
Also left alone: a citation's name (Sefaria's own title), a quotation of Har Bracha's text, and the page of an
official-English chapter that has no translation (it is Har Bracha's English, titles included, under a note that is checked).
Licence texts on #licences stay English by design (legal texts) and are skipped.
Offline, like test_app.py. Must end "ui english: N/N"."""
import glob, json, os, re, sys
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__))
url = "file://" + os.path.join(here, "www", "index.html")
LANGS = ["es", "pt", "fr", "he"]

# Words only English has (none of them is a word in Spanish, Portuguese or French).
ENGLISH = set("""the and your you yours with this that these those are was were will would should could have has had been being translation translations
not nothing can here there what when where which who whom whose why how from into onto about after before while until
more most some any each every other another then than just only also very much many few new old own same such too
again still yet already once twice always never maybe please sorry thanks thank open close closed find finish finished
start started stop stopped keep kept save saved share shared choose chosen pick picked turn tap tapped press pressed
click hold drag drop next previous back forward skip play played playing paused pause listen listening read reading
reads show shown hide hidden off on tip tips note notes help hints hint settings setting section sections chapter
chapters book books page pages list lists text texts word words line lines sentence sentences day days week weeks
month months year years hour hours minute minutes second seconds time times today tomorrow yesterday tonight morning
evening night sleep timer bedtime sunset sunrise voice voices speed fast slow louder quieter volume sound audio
recording recordings download downloads downloaded storage space device computer phone tablet install app apps
offline online connection network wifi internet account sign signed link links copy copied paste print printed
printing sheet card cards button buttons menu menus tab tabs bar screen window dialog scroll top bottom left right
middle first last second third best better good great right wrong sure ready done complete completed empty full
small large big little long short high low free paid open opened closed used use using user users reader readers
learn learning study studying studied review reviews quiz question questions answer answers hear heard say said
tell told ask asked know known need needed want wanted like liked love loved favorite favorites favourite
recommended recommend recommendations popular daily weekly monthly yearly festival festivals fast fasts holiday
holidays calendar date dates upcoming past present future soon later earlier recent recently history happened
name names title titles credit credits thanks licence licences license licenses terms privacy contact report reports
problem problems error errors failed fails failure retry try tried trying wait waiting loading loaded unable
couldn't can't won't don't doesn't isn't aren't wasn't weren't didn't hasn't haven't you'll you're you've
it's that's there's here's let's what's how's who's""".split())
# English words that are also words (or parts of names) in the other languages: never counted on their own.
NOT_ONLY_ENGLISH = set("""a no sin pause play top menu open sound audio sign time off on are as of last second book
question questions error problem morning name list use text ten tab tips bar card cards link links hint hints help note notes second middle fast best
open past present future popular festival festivals tip print printing report reports sheet moment""".split())
ENGLISH -= NOT_ONLY_ENGLISH

SCAN = r"""
([lang, ENGLISH]) => {
  const SKIP = ".en-body,.he-body,ol.fn,.fn,.say-q,[data-noui],script,style,svg,textarea,input,[contenteditable],.ai-sec,.credits-lic,.lic-text,pre";
  const root = document.documentElement, out = [], ENG = new Set(ENGLISH);
  const skip = el => !el || !!el.closest(SKIP) || (el.closest("[lang]") && el.closest("[lang]") !== root && el.closest("[lang]").getAttribute("lang") !== lang);
  const words = s => (s.replace(/\b[A-Z]{2,5}-\d[\w.+-]*/g, " ").match(/[\p{L}][\p{L}’']*/gu) || []).map(w => w.replace(/’/g, "'"));
  const isLatinOnlyName = s => !/[a-z]{2}/.test(s) && !/\s/.test(s);   // "AI", "FM", "ES", "5787"
  function judge(raw, where) {
    const s = raw.replace(/\s+/g, " ").trim(); if (!s || !/[A-Za-z]/.test(s) || /^[“"]/.test(s)) return;   // a quotation of Har Bracha's text is not interface
    const w = words(s);
    const t = window.PEARLS_UI.t(s);
    if (t !== s) { out.push([where, s, "could be translated: " + t]); return; }
    const hits = w.filter(x => ENG.has(x.toLowerCase()) && !NATIVE.has(x.toLowerCase()));
    if (hits.length) out.push([where, s, "english: " + hits.join(" ")]);
  }
  const PICK = '[data-read],[data-pair],[data-act="setread"],[data-act="setpair"],[data-act="flagpick"],[data-m]';
  const IX = { es: 0, pt: 1, fr: 2, he: 3 }[lang], NATIVE = new Set();   // words this language itself uses: never counted as English
  for (const k in PEARLS_UI.D) words(PEARLS_UI.D[k][IX] || "").forEach(x => NATIVE.add(x.toLowerCase()));
  for (const p of PEARLS_UI.P) if (typeof p[IX + 1] === "string") words(p[IX + 1]).forEach(x => NATIVE.add(x.toLowerCase()));
  const fallback = document.querySelector("#reader .xlmissing");   // an official-English chapter with no translation: the page is Har Bracha's English, titles included
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let n;
  while ((n = walker.nextNode())) {
    if (n.nodeType === 3) {
      const p = n.parentElement; if (!p || skip(p) || p.closest(PICK) || (fallback && p.closest("#reader,.chhead,.toc") && !p.closest(".xlmissing"))) continue;
      if (!p.getClientRects().length) continue;   // not on screen (display none, hidden, a closed fold)
      judge(n.nodeValue, (p.className || p.tagName || "").toString().slice(0, 40));
    } else {
      const el = n; if (el.closest("[data-noui],script,style") || el.matches("a.pc-cite") || (fallback && el.closest("#reader,.chhead,.toc") && !el.closest(".xlmissing"))) continue;   // a citation's name is Sefaria's own
      if (!el.getClientRects().length) continue;
      for (const a of ["aria-label", "title", "placeholder"]) { const v = el.getAttribute(a); if (v) judge(v, "@" + a + " " + (el.className || el.tagName).toString().slice(0, 30)); }
    }
  }
  return out;
}
"""

VOICE_STUB = """() => { if (!window.Voice) window.Voice = { needsDownload: () => true, wifiOnly: () => true, setWifiOnly() {},
  status: async () => ({ bytes: 0 }), mayDownload: () => ({ ok: true }), sizeMb: () => 93, SIZE_MB: 370, remove: async () => {} }; }"""

ok, fails, errors = 0, [], []
LIM = 900 if os.environ.get("FULL") else 120   # FULL=1 prints each leak whole
def check(name, cond, detail=""):
    global ok
    if cond: ok += 1
    else: fails.append(name)
    print(("  ok   " if cond else "  FAIL ") + name + ("" if cond else "\n         " + detail.replace("\n", "\n         ")))

with sync_playwright() as p:
    exe = glob.glob("/opt/pw-browsers/chromium-*/chrome-linux64/chrome")
    b = p.chromium.launch(**({"executable_path": exe[0]} if exe else {}), args=["--allow-file-access-from-files"])
    pg = b.new_page(viewport={"width": 390, "height": 844})
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.route("**/*", lambda r: r.abort() if r.request.url.startswith("http") else r.continue_())
    pg.goto(url); pg.wait_for_timeout(400)
    try:
        pg.click('#onbChips [data-tag="shabbat"]'); pg.click("#onbGo"); pg.wait_for_timeout(300)
    except Exception: pass
    # a few chapters that differ in kind: Har Bracha's English (with and without their own es/fr), AI-only, Hebrew-only
    pg.evaluate("window.PEARLS_LAZY ? PEARLS_LAZY.need('xl') : 0")   # the language index loads when it is needed (www/lazy.js)
    ids = pg.evaluate("""() => { const T = PEARLS.TRACKS, X = (window.PH_XL||{}).ch || {};
      const off = T.find(t => !t.vol.he && !(X[t.id] && X[t.id].es)), offEs = T.find(t => !t.vol.he && X[t.id] && X[t.id].es && X[t.id].es.o),
            ai = T.find(t => t.vol.he && X[t.id] && X[t.id].es && !X[t.id].es.o);
      return { off: off && off.id, offEs: offEs && offEs.id, ai: ai && ai.id, vol: T[0].vol.book, volHe: (T.find(t => t.vol.he) || {vol:{}}).vol.book }; }""")
    print("chapters used:", ids)
    routes = ["", "books", "books-official", "books-ai", "books-he", "library", "progress", "search", "credits", "licences", "haskamot", "updates",
              "missing", "calendar", "daily", "read", "history", "guides", "guide-shabbat-lights", "guide-shabbat-kiddush", "light", "downloads"]
    for k in ("off", "offEs", "ai"):
        if ids.get(k): routes.append("ch-" + ids[k])
    for k in ("vol", "volHe"):
        if ids.get(k): routes.append("vol-" + str(ids[k]))
    routes += ["pl-daily-mix", "pl-later"]

    # buttons that open a sheet or dialog: the ones every page has, tried on Home and one chapter; the ones about a chapter, on a chapter and the library
    EVERY = ["spelling", "langsheet", "sleep", "plan", "np", "miniexp", "carmode", "radio"]
    CHAPTER = ["trackmenu", "addto", "reportsec", "sharesec", "voice", "savesec"]
    DIALOGS = {"": EVERY, "library": EVERY[:1] + CHAPTER, "search": ["np"]}
    if ids.get("ai"): DIALOGS["ch-" + ids["ai"]] = EVERY[1:3] + CHAPTER
    if ids.get("offEs"): DIALOGS["ch-" + ids["offEs"]] = CHAPTER[:3]
    seen = {}   # (language, text) -> already reported; a leak that sits on every page is reported once, where it first shows

    def scan(lang, label):
        res = pg.evaluate(SCAN, [lang, sorted(ENGLISH)])
        new = []
        for r in res:
            if (lang, r[1]) in seen: continue
            seen[(lang, r[1])] = label; new.append(r)
        check(f"[{lang}] {label}", not new, "\n".join(f"{w} | {s[:LIM]} | {why[:90]}" for w, s, why in new[:25]) + (f"\n... and {len(new) - 25} more" if len(new) > 25 else ""))

    def close_all():
        pg.evaluate("document.querySelectorAll('.scrim').forEach(s => s.remove())")
        pg.keyboard.press("Escape")

    for lang in LANGS:
        pg.evaluate("l => { PEARLS.setLang(l); }", lang); pg.wait_for_timeout(500)
        for r in routes:
            pg.evaluate("h => { location.hash = h }", r); pg.wait_for_timeout(500)
            scan(lang, "#" + r)
            for act in DIALOGS.get(r, []):
                try:
                    pg.evaluate("a => { const e = [...document.querySelectorAll(`[data-act='${a}']`)].find(x => !x.closest('[hidden]')); if (e) e.click(); }", act)
                    pg.wait_for_timeout(250)
                except Exception: continue
                if pg.evaluate("!!document.querySelector('.scrim, #np, .np, .carmode')"):
                    tabs = pg.evaluate("[...document.querySelectorAll('[data-sgtab]')].map(t => t.dataset.sgtab)")
                    if tabs:
                        for t in tabs:
                            pg.evaluate("t => document.querySelector(`[data-sgtab='${t}']`).click()", t); pg.wait_for_timeout(150)
                            scan(lang, f"#{r} · {act} · tab {t}")
                    else:
                        scan(lang, f"#{r} · {act}")
                # with no voice for this language yet, Listen asks first: choose English, so the player's own dialogs open below
                if act == "radio": pg.evaluate("(document.querySelector('.scrim [data-en]') || { click() {} }).click()"); pg.wait_for_timeout(300)
                close_all(); pg.evaluate("h => { if (location.hash !== '#' + h) location.hash = h }", r); pg.wait_for_timeout(150)
        # the quick Voice dialog and the welcome screen's voice offer, with a voice engine on hand (a stand-in for voice.js,
        # as in test_voice.py, when its models can't load here), so both are drawn in full
        pg.evaluate("location.hash = ''"); pg.wait_for_timeout(300)
        pg.evaluate(VOICE_STUB)
        pg.evaluate("PEARLS.quickVoice()"); pg.wait_for_timeout(300)
        scan(lang, "quick voice")
        for eng in pg.evaluate("[...document.querySelectorAll('[data-qch]')].map(b => b.dataset.qch)"):
            pg.evaluate("e => document.querySelector(`[data-qch='${e}']`).click()", eng); pg.wait_for_timeout(200)
            scan(lang, "quick voice · speakers " + eng)
        close_all()
        pg.evaluate("""() => { const d = document.createElement('div'); d.id = 'onbtest';
          d.innerHTML = [true, false].map(n => `<div class="voicetip onbvoice"><span class="vt-t">${PEARLS.onbVoiceWords(n)}</span>
            <span class="vt-b"><button class="btn line">Download · 63 MB</button><button class="btn line">Not now</button></span></div>`).join('');
          document.querySelector('main, #view, body').prepend(d); }""")
        pg.wait_for_timeout(200)
        scan(lang, "welcome voice offer")
        pg.evaluate("document.getElementById('onbtest').remove()"); pg.wait_for_timeout(100)
    b.close()

check("no script errors", not errors, "\n".join(errors[:5]))
print(f"ui english: {ok}/{ok + len(fails)}")
if fails: sys.exit(1)
