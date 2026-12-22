#!/usr/bin/env python3
"""What starts playing is always in a language the reader chose (Curió, 22 Dec 2026: "check for english texts or audios in wrong
places too", "do that for other languages too"). test_language.py checks the Listen button on every chapter; this one checks every
other way sound starts, for a reader of each language, in each state a device can be in, and looks at what the player really
asked for, not at the labels. Must end "listen language, every reader: N/N"."""
import os, re, subprocess, sys
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); url = "file://" + os.path.join(os.environ.get("PEARLS_WWW", os.path.join(here, "www")), "index.html")
src = open(os.path.join(here, "test_voice.py"), encoding="utf8").read(); STUB = re.search(r'STUB = """(.*?)"""', src, re.S)[1]   # the same stand-in for the voices
VOICE = {"es": "p:es_ES-davefx-medium", "pt": "p:pt_BR-faber-medium", "fr": "p:fr_FR-mls-medium#1590"}
READS = ("en", "es", "pt", "fr", "he", "both")
if len(sys.argv) < 2:   # one process for each reader, a few at a time
    good = all_ = 0; rest = list(READS); live = []
    while rest or live:
        while rest and len(live) < 3: r = rest.pop(0); live.append(subprocess.Popen([sys.executable, os.path.abspath(__file__), r], stdout=subprocess.PIPE, text=True))
        out = live.pop(0).communicate()[0]; print(out.rstrip(), flush=True); m = re.search(r"listen language: (\d+)/(\d+)\s*$", out)
        if m: good += int(m[1]); all_ += int(m[2])
        else: all_ += 1
    print(f"listen language, every reader: {good}/{all_}"); sys.exit(good != all_)
good = all_ = 0
def check(name, cond, info=""):
    global good, all_; all_ += 1; good += bool(cond); print("OK " if cond else "BAD", name, "" if cond else info)

# every time the player is told to play, what it plays: "voice pt", "rec en", "rec he"
SPY = """() => { window.__heard = []; window.__on = false;
  const a = PEARLS.audio, play = a.play, pause = a.pause;
  const now = () => { const s = String(a.getAttribute('src') || a.src), m = /^speech:[^:]*:[^:]*(?::(\\w+))?/.exec(s); return PEARLS.P.queue[PEARLS.P.idx] + ' ' + (m ? 'voice ' + (m[1] || 'en') : 'rec ' + PEARLS.P.lang); };
  a.play = function () { window.__on = true; __heard.push(now()); return Promise.resolve(); };
  a.pause = function () { window.__on = false; return pause.call(a); };
  Object.defineProperty(a, 'paused', { configurable: true, get: () => !window.__on });
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => !!window.__hidden });
  window.__left = () => (__on ? [...__heard, now()] : __heard); }"""
WAYS = {
  "Listen": "id => PEARLS.playQueue([id], 0)",
  "a playlist": "id => PEARLS.playQueue([id, '01-02', '20-03'], 0, 'x')",
  "Pearls FM": "() => PEARLS.radioStart()",
  "one section": "id => PEARLS.playQueue([id], 0, null, 1)",
  "play after a restart": "id => { Object.assign(PEARLS.P, { queue: [id], idx: 0, part: 0 }); PEARLS.load(false, true); PEARLS.toggle(); }",
  "the lock screen's play": "id => { Object.assign(PEARLS.P, { queue: [id], idx: 0, part: 0 }); PEARLS.load(false, true); window.__hidden = true; PEARLS_MEDIA('play'); window.__hidden = false; }",
  "the next chapter of the book": "id => { PEARLS.setPlayMode('book'); Object.assign(PEARLS.P, { queue: [id], idx: 0, part: 0 }); PEARLS.load(false, true); __heard.length = 0; PEARLS.nextTrack(false); }",
  "the next chapter of a list": "id => { PEARLS.setPlayMode('order'); Object.assign(PEARLS.P, { queue: ['01-01', id, '20-03'], idx: 0, part: 0 }); PEARLS.load(false, true); __heard.length = 0; PEARLS.nextTrack(false); }",
  "after a list ends": "id => { PEARLS.setPlayMode('order'); Object.assign(PEARLS.P, { queue: [id], idx: 0, part: 0 }); PEARLS.load(false, true); __heard.length = 0; PEARLS.nextTrack(false); }",
  "back to the chapter before": "id => { Object.assign(PEARLS.P, { queue: [id, '01-01'], idx: 1, part: 0 }); PEARLS.load(false, true); __heard.length = 0; PEARLS.prev(); }",
  "a language changed while English plays": "id => { const l = PEARLS.state.prefs.read; PEARLS.setLang('en'); PEARLS.playQueue([id], 0); __heard.length = 0; PEARLS.setLang(l); }",
  "a recording or a voice that fails": "id => { PEARLS.playQueue([id], 0); window.__fail = true; }",   # the network is cut here, so every recording fails by itself
}
with sync_playwright() as p:
    b = p.chromium.launch()
    def visit(read, have=(), prefs=None):
        c = b.new_context(); pg = c.new_page(); pg.route("https://**", lambda r: r.abort()); pg.goto(url); pg.wait_for_function("window.PEARLS")
        pg.evaluate("o => { localStorage.setItem('pearls:prefs', JSON.stringify(Object.assign(JSON.parse(localStorage.getItem('pearls:prefs') || '{}'), o))); }", {"read": read, "readSet": True, "onb": True, **(prefs or {})})
        pg.reload(); pg.wait_for_function("window.PEARLS"); pg.evaluate("h => { window.__have = h; }", [])
        pg.evaluate(STUB); pg.evaluate("ids => { for (const i of ids) PEARLS.VHAVE.set(i, true); }", list(have)); pg.evaluate("l => PEARLS.setLang(l)", read); pg.wait_for_timeout(500); pg.evaluate(SPY)
        return pg
    ids = None
    for read in sys.argv[1:]:
        states = [("no voice", (), {})] + ([("its voice", (VOICE[read],), {}), ("only the voices of the other languages", [v for k, v in VOICE.items() if k != read], {})] if read in VOICE else [])
        states.append(("the AI voice off", (), {"aiVoice": False}))
        for state, have, prefs in states:
            pg = visit(read, have, prefs)
            if ids is None:   # one chapter of each kind there is
                ids = pg.evaluate("""() => { const T = PEARLS.TRACKS, has = (t, k) => !!t.parts && (k === 'en' ? PEARLS.hasEn(t) : PEARLS.hasHe(t)), f = (e, h) => (T.find(t => PEARLS.hasEn(t) === e && PEARLS.hasHe(t) === h) || {}).id;
                  return { both: f(true, true), 'only Hebrew': f(false, true), 'only English': f(true, false), none: f(false, false) }; }"""); print("chapters:", ids)
            allowed = {"en": {"voice en", "rec en"}, "he": {"rec he"}, "both": {"voice en", "rec en", "rec he"}}.get(read, {"voice " + read})
            for way, js in WAYS.items():
                bad = []; plays = 0
                for kind, i in ids.items():
                    if not i: continue
                    pg.evaluate("() => { __heard.length = 0; __on = false; document.querySelectorAll('.sheet,.dialog,.scrim').forEach(x => x.remove()); }")
                    try: pg.evaluate(js, i)
                    except Exception as e: bad.append((kind, "error", str(e)[:200])); continue
                    pg.wait_for_timeout(500 if 'fails' in way else 30)
                    heard = pg.evaluate("__left()"); plays += len(heard)
                    bad += [(kind, h) for h in heard if h.split(" ", 1)[1] not in allowed]
                check(f"{read}, {state}: {way}", not bad, bad)
                if state == "its voice" or (read in ("en", "he", "both") and state == "no voice"): check(f"{read}, {state}: {way}: something plays", plays > 0)
            pg.context.close()
    b.close()
print(f"listen language: {good}/{all_}")
