#!/usr/bin/env python3
"""English in the places the other checks never open (Curió, 22 Dec 2026: "english creeping all over"). test_language.py reads
every page and chapter; this presses every button. It plays a reader in Spanish, Portuguese, French or Hebrew whose device has
been used (chapters heard and read, lists, playlists, a study plan, saved passages, reports waiting, voices downloaded) and:
  - goes to each page, then presses every kind of button once, in the page, in the dialogs that open and in the dialogs those open;
  - does it on the web, offline, and in the iPad app (a stand-in for its Swift side);
  - reads all the app put on screen on the way: labels, tooltips, messages that vanish, browser confirm boxes, shared text.
A phrase that reads as English fails. What was read and is right goes in work/glossary/states-ok.json, with the reason.

    python3 test_language_states.py          # the four languages side by side, about 3 minutes
    python3 test_language_states.py pt       # one language
    python3 test_language_states.py pt web   # one language, one place (web, offline, app)

Needs: pip install wordfreq. Must end "language, every button: N/N"."""
import glob, json, os, re, subprocess, sys, time, urllib.parse
from concurrent.futures import ThreadPoolExecutor
here = os.path.dirname(os.path.abspath(__file__))
WWW = os.environ.get("PEARLS_WWW", os.path.join(here, "www"))
LANGS, PLACES = ["es", "pt", "fr", "he"], ["web", "offline", "app"]
args = sys.argv[1:]; langs = [a for a in args if a in LANGS] or LANGS; places = [a for a in args if a in PLACES] or PLACES

if len(langs) * len(places) > 1:
    def one(j):
        out = subprocess.run([sys.executable, os.path.abspath(__file__), *j], capture_output=True, text=True); return j, out.stdout + out.stderr[-1500:]
    good = all_ = 0
    with ThreadPoolExecutor(max(2, min(4, os.cpu_count() or 2))) as ex:
        for j, out in ex.map(one, [(l, p) for l in langs for p in places]):
            print(f"===== {' '.join(j)} =====\n{out.rstrip()}", flush=True); m = re.search(r"every button: (\d+)/(\d+)\s*$", out)
            good += int(m[1]) if m else 0; all_ += int(m[2]) if m else 1
    print(f"language, every button: {good}/{all_}"); sys.exit(good != all_)

from playwright.sync_api import sync_playwright
from wordfreq import zipf_frequency
L, PLACE = langs[0], places[0]
OK = json.load(open(os.path.join(here, "work/glossary/states-ok.json"), encoding="utf-8")) if os.path.exists(os.path.join(here, "work/glossary/states-ok.json")) else {}
WORD = re.compile(r"(?<![\w’'‘.@/-])[A-Za-zÀ-ÿ]+(?![\w@/]|[’'‘]\w|\.\w)")

NAMES = re.compile(r"(?<![A-Za-z])(?:Peninei Halakha|Har Bracha|Pearls(?: FM)?|Hi-Fi|Mix|Creative Commons|Atkinson Hyperlegible|Frank Ruhl Libre|David Libre|Ḥazon Ish|Night & Pearl|Wi-Fi|Enter|Esc|Linux|Apple|Joshua(?: Lochner)?|Benjamin|Leah|Reuben|Ezra|Gideon|Hannah|Miriam|Esther|Naomi|piper-[\w-]+|phonemizer\.js|jsDelivr|WebAssembly|WhatsApp|Google Fonts|Google|Apache|Piper|Kokoro|Microsoft|Electron|all-the-cities|tz-lookup|Telegram|Facebook Messenger|Instagram|electron(?:-builder)?|pearls-[\d-]+\.json)(?![A-Za-z])")
SAME = {"may", "ago", "sept", "sex", "player", "beta", "apps", "look", "focus", "mike"}   # the reader's own word too: months and days cut short, and words es/pt/fr use every day
def english(s):
    """the words of a phrase that are English and not the reader's language (names, inside a sentence, don't count)"""
    s = NAMES.sub(" ", re.sub(r"[\u2066-\u2069]|https?://\S+", "", s)); hits = []
    for seg in re.split(r"\s·\s|[.!?…:;]\s|[“”«»()\n]", s):
        for i, w in enumerate(WORD.findall(seg)):
            if i and w[0].isupper() or len(w) < 2 or w.isupper() or w.lower() in SAME: continue
            e = zipf_frequency(w, "en"); own = 0 if L == "he" else zipf_frequency(w, L)
            if e >= 3.3 and e - own >= (1.0 if len(w) > 2 else 2.0) and (L == "he" or own < 4.2): hits.append(w)
    n = len(WORD.findall(s))   # one odd word in a long phrase, or only words that open a part of it, is a name
    return hits if len(hits) > 1 and any(w[0].islower() for w in hits) or hits and n < (4 if hits[0][0].isupper() else 9) else []

DAY = 86400000; now = int(time.time() * 1000)
iso = lambda d: time.strftime("%Y-%m-%d", time.localtime(now / 1000 - 86400 * d))
SEED = {"onb": 1, "interests": ["Shabbat", "Prayer"], "prefs": {"read": L, "secView": "one"},
        "plays": {"01-01": {"sec": 900, "pos": 120, "part": 1, "done": True, "n": 2, "last": now - DAY}, "01-02": {"sec": 300, "pos": 60, "part": 1, "done": False, "n": 1, "last": now - 3600000}, "20-01": {"sec": 100, "pos": 30, "part": 0, "done": False, "n": 1, "last": now - 7200000}},
        "read": {"01-03": now - DAY, "20-02": now}, "days": {iso(0): {"min": 12, "ch": ["01-02"]}, iso(1): {"min": 30, "ch": ["01-01", "01-03"]}, iso(2): {"min": 5, "ch": []}},
        "likes": ["01-01", "20-01"], "mine": [{"id": "m1", "name": "Mix", "tracks": ["01-01", "01-02", "20-01"], "created": now - 5 * DAY}],
        "lists": {"review": [{"id": "01-01", "at": now - 9 * DAY, "due": now - DAY, "step": 1}, {"id": "01-03", "at": now - DAY, "due": now + 3 * DAY, "step": 2}], "later": [{"id": "20-01", "part": 1, "pos": 12, "at": now - DAY}]},
        "plan": {"book": "01", "per": 1, "start": now - 3 * DAY}, "history": [{"id": "01-02", "sec": 2, "at": now - 3600000}, {"id": "01-01", "sec": 1, "at": now - DAY}], "where": {"id": "01-02", "sec": 2, "at": now - 3600000},
        "saved": [{"ref": "", "id": "01-02", "sec": 1, "title": "✓", "note": "✓", "text": "✓ ✓ ✓", "at": now - DAY}],
        "lastQueue": {"ids": ["01-02", "01-03", "20-01"], "i": 0}}
BOOT = {"info": {"ok": True, "dir": "pearls://app/dl/", "free": 8e9, "online": True, "metered": False}, "status": {"active": [], "failed": []}, "list": [], "texts": ["01-02"]}
APP = """window.PEARLS_SHELL='ipad';window.webkit={messageHandlers:{pearls:{postMessage(b){setTimeout(()=>window.PEARLS_NATIVE_PUSH&&PEARLS_NATIVE_PUSH({list:[],status:{active:[],failed:[]},ack:b.seq}),20)}}}};"""
HOOK = """(() => { const S = new Set(); window.__seen = []; window.__at = '';
  window.PEARLS_UI_SEEN = (t, el, a) => { const U = window.PEARLS_UI; if (!U || U.lang === 'en' || !/[A-Za-z]{2}/.test(t)) return; t = t.replace(/\\s+/g, ' ').trim(); if (S.has(t)) return;
    if (a === 'title' && el.matches('a.pc-cite') || el.closest('.lictext,.reader.read-he .en-body,.reader.read-he .ai-sec')) return;   // a source's own name; the licences' legal texts; the English a Hebrew page holds, hidden
    if (/^\\s*English\\b/.test(t) && el.closest('[data-read],[data-pair],[data-act=setread],[data-act=setpair],[data-act=flagpick],[data-m]')) return;   // each language in its own name
    S.add(t); __seen.push([U.t(t), t, a || '', el.tagName + '.' + ((el.closest('[class]') || {}).className || '').toString().slice(0, 40), __at]); };
  const say = (k, s) => { if (s && /[A-Za-z]{2}/.test(s)) __seen.push([String(s), String(s), k, k, __at]); };
  window.confirm = s => { say('confirm', s); return true; }; window.alert = s => say('alert', s); window.prompt = s => { say('prompt', s); return null; };
  window.open = () => null; window.print = () => {};
  try { Object.defineProperty(navigator, 'share', { configurable: true, value: async d => { say('share', d.title); say('share', d.text); } }); } catch {}
  try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async s => say('copy', s) } }); } catch {}
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href]'); if (a && !/^#/.test(a.getAttribute('href'))) e.preventDefault(); }, true); })();"""
CRAWL = """async ([pages, lang, ms]) => {
  const wait = n => new Promise(r => setTimeout(r, n)), done = new Set(), end = Date.now() + ms; let presses = 0, skipped = 0;
  const NO = '.langbar,[data-read],[data-pair],[data-act="setread"],[data-act="setpair"],[data-act="flagpick"],[data-act="setlang"],[data-m],input[type=file],.pc-cite';
  const sig = e => { const d = Object.keys(e.dataset).filter(k => k !== 'id').sort().map(k => k + (/^(act|sgtab|chip|kind|dlpref|qall|v|k|t|tab|m)$/.test(k) ? '=' + e.dataset[k] : '')).join(','), a = e.tagName === 'A' ? 'a:' + (e.getAttribute('href') || '').replace(/[\\d:-]+/g, '#') : ''; return (e.closest('.dialog,.sheet,[role=dialog]') ? 'D|' : '') + (d || e.id || a || String(e.className)) + (d ? '' : a); };
  const open = () => [...document.querySelectorAll('.scrim,.dialog,.sheet,[role=dialog],.flagpop,.pc-sheet')].filter(x => x.getClientRects().length);
  const shut = async () => { for (let i = 0; i < 4 && open().length; i++) { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(40); } document.querySelectorAll('.scrim,.flagpop,.pc-sheet').forEach(x => x.remove()); document.body.style.overflow = ''; };
  const list = root => [...root.querySelectorAll('button,[data-act],a[href^="#"],summary,[role=button],[role=radio],select')].filter(e => !e.disabled && e.getClientRects().length && !e.matches(NO) && !e.closest(NO));
  const press = async (e, at, depth) => { const s = sig(e); if (done.has(s) || Date.now() > end) { if (Date.now() > end) skipped++; return; } done.add(s); presses++; __at = at + ' > ' + s.slice(0, 60);
    const h = location.hash, before = open().length; try { if (e.tagName === 'SELECT') { e.selectedIndex = (e.selectedIndex + 1) % e.options.length; e.dispatchEvent(new Event('change', { bubbles: true })); } else e.click(); } catch {} await wait(90);
    if (PEARLS_UI.lang !== lang) { PEARLS.setLang(lang); await wait(150); }
    const top = open().at(-1);
    if (top && depth < 4) { for (let k = 0; k < 60; k++) { const n = list(open().at(-1) || document.createElement('i')).find(x => !done.has(sig(x)) && !/data-x\\b/.test(x.outerHTML.slice(0, 80))); if (!n || Date.now() > end) break; await press(n, __at, depth + 1); if (!open().length) { if (location.hash !== h) location.hash = h; await wait(60); try { if (e.isConnected) e.click(); } catch {} await wait(80); if (!open().length) break; } } }
    if (depth === 0) { await shut(); if (location.hash !== h) { await wait(150); location.hash = h; await wait(200); } } };
  for (const p of pages) { location.hash = p; __at = '#' + p; await wait(p.startsWith('ch-') ? 900 : 300);
    for (let k = 0; k < 160; k++) { const n = list(document.body).find(x => !done.has(sig(x))); if (!n || Date.now() > end) break; await press(n, '#' + p, 0); } await shut(); }
  return { presses, skipped, late: Date.now() > end }; }"""
PAGES = ["", "ch-01-02", "ch-20-01", "library", "books", "vol-01", "vol-20", "search", "progress", "history", "calendar", "daily", "read", "credits", "downloads", "missing", "licences", "updates", "pl-m1", "pl-review", "pl-later", "pl-liked", "pl-daily-mix"]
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
with sync_playwright() as p:
    exe = glob.glob("/opt/pw-browsers/chromium-*/chrome-linux64/chrome"); errs = []
    b = p.chromium.launch(**({"executable_path": exe[0]} if exe else {}), args=["--allow-file-access-from-files"])
    c = b.new_context(viewport={"width": 1180, "height": 820} if PLACE == "app" else {"width": 390, "height": 844}, locale="en-US")   # an English device: dates and times must follow the reader all the same
    def route(r):
        u = r.request.url
        if not u.startswith("http"): return r.continue_()
        q = urllib.parse.parse_qs(urllib.parse.urlparse(u).query)
        if PLACE != "offline" and "wp-json" in u and "slug" in q: return r.fulfill(status=200, headers={"access-control-allow-origin": "*"}, content_type="application/json", body=json.dumps(posts(set(q["slug"][0].split(",")))))
        return r.abort()
    c.route("**/*", route)
    c.add_init_script("if(!localStorage['pearls:onb']){const S=%s;for(const k in S)localStorage['pearls:'+k]=JSON.stringify(S[k])}" % json.dumps(SEED))
    c.add_init_script(HOOK)
    if PLACE == "app": c.add_init_script(APP); c.add_init_script(open(f"{here}/apple/Pearls/native-shim.js", encoding="utf-8").read().replace("__BOOT__", json.dumps(BOOT)))
    if PLACE == "offline": c.add_init_script("Object.defineProperty(navigator,'onLine',{get:()=>false,configurable:true})")
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e))); pg.goto("file://" + os.path.join(WWW, "index.html")); pg.wait_for_timeout(1500)
    if PLACE == "offline": pg.evaluate("dispatchEvent(new Event('offline'))")
    r = pg.evaluate(CRAWL, [PAGES, L, 150000]); seen = pg.evaluate("__seen")
    print(f"     {r['presses']} buttons pressed, {len(seen):,} phrases read")
    check(f"{L}, {PLACE}: the whole app was opened", r["presses"] > 85 and not r["late"], r)
    bad = [x for x in seen if x[0] not in OK and english(x[0])]
    if os.environ.get("DUMP"): json.dump(bad, open(os.environ["DUMP"] + f"-{L}-{PLACE}.json", "w"), ensure_ascii=False)   # to write states-ok.json from
    check(f"{L}, {PLACE}: no phrase in English", not bad, f"{len(bad)}:\n     " + "\n     ".join(f"{x[0][:220]}   [{' '.join(english(x[0])[:4])}] {x[2] or x[3]} at {x[4][:110]}" for x in bad))
    check(f"{L}, {PLACE}: no script errors", not errs, errs[:4]); b.close()
print(f"language, every button: {ok}/{tot}"); sys.exit(ok != tot)
