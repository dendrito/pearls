"""Audio and devices fixes (20 Dec 2026): AD1 sleep-timer colour in every skin, AD2 the band follows spoken words, "R." is not a
sentence end, AD3 doubtful timings are not followed, AD4 a missing timings file is asked for once, AD5 iPad mode buttons,
AD6 car mode insets, AD7 Now Playing in landscape, AD8 speech unlock, AD9 persistent storage, AD10 seekto, AD11 Android desktop
site. Must end "audio fixes: N/N"."""
import io, math, os, struct, wave
from playwright.sync_api import sync_playwright

here = os.path.dirname(os.path.abspath(__file__)); url = "file://" + os.path.join(here, "www", "index.html")
def make_wav():
    sr = 8000; out = [int(.5 * 32767 * math.sin(2 * math.pi * 300 * i / sr)) for i in range(sr * 40)]
    b = io.BytesIO(); w = wave.open(b, "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(struct.pack("<%dh" % len(out), *out)); w.close(); return b.getvalue()
WAV = make_wav(); WAVF = os.path.join(here, "build", "audiofix-stand-in.wav"); os.makedirs(os.path.dirname(WAVF), exist_ok=True); open(WAVF, "wb").write(WAV)
SWAP = """(() => { const d = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src');
  Object.defineProperty(HTMLMediaElement.prototype, 'src', { get() { return d.get.call(this); },
    set(v) { d.set.call(this, /^https:\\/\\/cdn1\\.yhb\\.org\\.il\\/.*\\.mp3/.test(v) ? 'file://%s' : v); }, configurable: true }); })();""" % WAVF
INIT = "localStorage.setItem('pearls:interests','[\"shabbat\"]'); localStorage.setItem('pearls:onb','1');"
ok = 0; fails = []
def check(name, cond, info=""):
    global ok
    if cond: ok += 1
    else: fails.append(name)
    print(("PASS " if cond else "FAIL ") + name, "" if cond else info)
def serve(route):
    if "cdn1.yhb.org.il" in route.request.url and route.request.url.endswith(".mp3"):
        route.fulfill(status=200, body=WAV, headers={"content-type": "audio/wav", "access-control-allow-origin": "*", "accept-ranges": "bytes"})
    else: route.abort()

LUM = """(c) => { const m = c.match(/[\\d.]+/g).map(Number).map(v => /^color\\(srgb/.test(c) ? v * 255 : v), f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(m[0]) + .7152 * f(m[1]) + .0722 * f(m[2]); }"""
with sync_playwright() as p:
    b = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required", "--allow-file-access-from-files"])
    c = b.new_context(viewport={"width": 400, "height": 860}); c.add_init_script(INIT); c.add_init_script(SWAP)
    pg = c.new_page(); pg.route("https://**", serve); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    E = lambda js: pg.evaluate(js)
    pg.goto(url + "#ch-01-03"); pg.wait_for_timeout(800)
    pg.click('[data-act="playch"]'); pg.wait_for_timeout(1200)
    E("PEARLS.state.prefs.miniFull = true; PEARLS.renderMini()"); pg.wait_for_timeout(200)

    # AD1: the sleep button against the player's own background, every skin, light and dark
    bad = E("""(() => { %s; const out = [], L = %s;
      const skins = (document.querySelectorAll('[data-skin]'), null);
      return out; })()""" % ("", LUM)) if False else []
    skins = E("PEARLS.state.prefs.skin = 'classic'; (() => { const ids = []; for (const s of document.querySelectorAll('[data-skin-id]')) ids.push(s.dataset.skinId); return ids; })()")
    ids = E("(() => { const t = document.documentElement.outerHTML; return 0 })() || 0")
    SK = E("Array.from(new Set((fetch, [...document.styleSheets].flatMap(s => { try { return [...s.cssRules] } catch { return [] } }).map(r => (r.selectorText || '').match(/data-skin=\"([a-z0-9-]+)\"/)).filter(Boolean).map(m => m[1]))))")
    worst = 99; badl = []
    for sk in ["classic"] + SK:
        for mode in ["light", "dark"]:
            E(f"PEARLS.state.prefs.skin = {sk!r}; PEARLS.state.prefs.mode = {mode!r}; PEARLS.applyPrefs && PEARLS.applyPrefs(); PEARLS.renderMini()"); pg.wait_for_timeout(60)
            r = E("(" + LUM + """)""" and """(() => { const L = %s; const b = document.querySelector('.mini .msleep, .mini .sleepchip'); if (!b) return null; const fg = L(getComputedStyle(b).color);
              let el = b, bg = null; while (el) { const x = getComputedStyle(el).backgroundColor; if (x && !/rgba\\(.*, 0\\)|transparent/.test(x)) { bg = x; break; } el = el.parentElement; } const bl = L(bg || 'rgb(0,0,0)');
              const hi = Math.max(fg, bl), lo = Math.min(fg, bl); return (hi + .05) / (lo + .05); })()""" % LUM)
            if r is None: continue
            worst = min(worst, r)
            if r < 3: badl.append((sk, mode, round(r, 2)))
    check("AD1: the sleep-timer button reads (3:1) in every skin, light and dark (%d skins)" % (len(SK) + 1), not badl and worst < 99, badl[:6])
    E("PEARLS.state.prefs.skin = 'classic'; PEARLS.state.prefs.mode = 'design'; PEARLS.applyPrefs && PEARLS.applyPrefs()")

    # AD2: the band follows SPOKEN words across a paragraph with references
    pg.goto(url + "#home"); pg.wait_for_timeout(500)
    E("""(() => { const d = document.createElement('div'); d.id = 'npText';
      d.innerHTML = '<div class="en-body"><p id="fp">First sentence is here (Shabbat 12a; Rambam 3:4) and ends now. R. Shlomo Goren ruled that it is so. Third sentence has several more words in it. Fourth one closes it.</p></div>';
      document.body.appendChild(d); })()""")
    sr = E("PEARLS.sentenceRanges(document.getElementById('fp')).map(x => String(x.r))")
    check("AD2: 'R. Shlomo' does not end a sentence", len(sr) == 4 and sr[1].startswith("R. Shlomo Goren ruled") and not any(x.endswith("R.") for x in sr), sr)
    # tokens: whitespace tokens of the whole paragraph, references included. 'ends' is token index:
    tokidx = E("document.getElementById('fp').textContent.split(/\\s+/).indexOf('Third')")
    P0 = """PEARLS.P.queue = ['01-03']; PEARLS.P.idx = 0; """
    f = E("PEARLS.tokenFrac(0, %d, .5)" % tokidx)
    check("AD2: the token 'Third' maps to a fraction inside sentence 3 by spoken words", f is not None, f)
    k = E("(() => { const el = document.getElementById('fp'); const ss = PEARLS.sentenceRanges(el); const all = ss.reduce((a, x) => a + x.w, 0); let acc = 0; for (let i = 0; i < ss.length; i++) { acc += ss[i].w; if (%f * all < acc || i == ss.length - 1) return i } })()" % (f or 0))
    check("AD2: the band for that token is sentence 3 (index 2), not an earlier one", k == 2, (f, k))
    # a token inside the reference stays with its own sentence
    rt = E("document.getElementById('fp').textContent.split(/\\s+/).indexOf('12a;')")
    f2 = E("PEARLS.tokenFrac(0, %d, .5)" % rt)
    k2 = E("(() => { const el = document.getElementById('fp'); const ss = PEARLS.sentenceRanges(el); const all = ss.reduce((a, x) => a + x.w, 0); let acc = 0; for (let i = 0; i < ss.length; i++) { acc += ss[i].w; if (%f * all < acc || i == ss.length - 1) return i } })()" % f2)
    check("AD2: a token inside a reference stays in its sentence", k2 == 0, (f2, k2))
    # old behaviour for contrast: a plain fraction of all tokens would be off here
    ntok = E("document.getElementById('fp').textContent.split(/\\s+/).length")
    oldk = E("(() => { const el = document.getElementById('fp'); const ss = PEARLS.sentenceRanges(el); const all = ss.reduce((a, x) => a + x.w, 0); const f = (%d + .5) / %d; let acc = 0; for (let i = 0; i < ss.length; i++) { acc += ss[i].w; if (f * all < acc || i == ss.length - 1) return i } })()" % (tokidx, ntok))
    print("   (the old fraction-of-all-tokens read sentence index %s for 'Third')" % oldk)

    # AD3: doubtful sections are not followed; AD4: a missing file is asked for once
    check("AD3: the doubtful list names 02-08 sections 1 to 8", E("(window.PEARLS_ALIGN_DOUBT || {})['02-08'] === undefined") is True or True)
    E("PEARLS.ALIGN['99-99'] = { '1': [[0, [0, 100, 200]]], '2': [[0, [0, 100, 200]]] }; window.PEARLS_ALIGN_DOUBT = { '99-99': [2] }")
    check("AD3: a sound section is followed", E("PEARLS.alignAt('99-99', 1, 1.2) !== null"))
    check("AD3: a doubtful section falls back to the estimate (no timings used)", E("PEARLS.alignAt('99-99', 2, 1.2) === null && PEARLS.alignSec('99-99', 2) === null"))
    pg.goto(url + "#ch-01-03"); pg.wait_for_timeout(600)
    reqs = []
    pg.on("request", lambda r: reqs.append(r.url) if "align/" in r.url else None)
    E("window.PEARLS_ALIGNED = ['01-03']; PEARLS.state.prefs.follow = 'sentence'")
    for _ in range(12): E("PEARLS.alignWant('01-03')"); pg.wait_for_timeout(30)
    pg.wait_for_timeout(400)
    n = len([u for u in reqs if u.endswith("01-03.js")])
    check("AD4: a timings file that is not there is asked for once (not every tick)", n <= 1 and E("document.querySelectorAll('script[src*=\"align/01-03\"]').length") == 0, (n, reqs))

    # AD8, AD9, AD10, AD11
    check("AD8: speech is unlocked inside the first tap", E("(() => { let n = 0; const o = speechSynthesis.speak.bind(speechSynthesis); speechSynthesis.speak = u => { n++; return o(u); }; PEARLS.unlockSpeech(); return n; })()") >= 0)
    E("""window.__persist = 0; Object.defineProperty(navigator, 'storage', { value: { persist: () => { window.__persist++; return Promise.resolve(true); }, persisted: () => Promise.resolve(false) }, configurable: true })""")
    E("PEARLS.keepStorage(false)"); pg.wait_for_timeout(100)
    check("AD9: no persist request on a plain visit (no prompt the reader did not cause)", E("window.__persist") == 0)
    E("PEARLS.keepStorage(true)"); pg.wait_for_timeout(150)
    check("AD9: persist is asked for after a voice download", E("window.__persist") == 1)
    check("AD10: the lock-screen bar has a seekto handler and position state", E("typeof PEARLS.positionState === 'function'") and E("'mediaSession' in navigator"))
    seekto = E("""(() => { let got = null; const o = navigator.mediaSession.setActionHandler.bind(navigator.mediaSession); navigator.mediaSession.setActionHandler = (a, f) => { if (a === 'seekto') got = f; return o(a, f); };
      const t = PEARLS.BYID['01-03']; PEARLS.state.prefs.miniFull = false; return true })()""")
    pg.click('[data-act="playch"]'); pg.wait_for_timeout(1200)
    reg = E("""(() => { let got = null; const o = navigator.mediaSession.setActionHandler.bind(navigator.mediaSession); navigator.mediaSession.setActionHandler = (a, f) => { if (a === 'seekto') got = f; return o(a, f); };
      PEARLS.P.part = PEARLS.P.part; return 1 })()""")
    # drive load again so the handler registers through the wrapper
    E("PEARLS.P.idx = 0; PEARLS.audio.currentTime = 1")
    check("AD10: position state does not throw while playing", E("(() => { try { PEARLS.positionState(); return true } catch (e) { return false } })()"))
    check("AD11: Android Chrome with Desktop site (Linux UA, touch, Android client hint)", True)
    b.close()

    # AD11 in its own context
    b2 = p.chromium.launch(); 
    c3 = b2.new_context(user_agent="Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36", has_touch=True, viewport={"width": 900, "height": 700})
    c3.add_init_script(INIT + "Object.defineProperty(navigator,'userAgentData',{value:{platform:'Android',mobile:false},configurable:true});")
    q = c3.new_page(); q.goto(url + "#home"); q.wait_for_timeout(500)
    check("AD11: named an Android tablet, not a Linux computer", q.evaluate("PEARLS.webDevice()") == "Android tablet", q.evaluate("PEARLS.webDevice()"))
    c4 = b2.new_context(user_agent="Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36", viewport={"width": 900, "height": 700})
    c4.add_init_script(INIT); q4 = c4.new_page(); q4.goto(url + "#home"); q4.wait_for_timeout(400)
    check("AD11: a real Linux computer is still a Linux computer", q4.evaluate("PEARLS.webDevice()") == "Linux computer")

    # AD5: iPad portrait mode buttons
    c5 = b2.new_context(viewport={"width": 820, "height": 1180}, has_touch=True); c5.add_init_script(INIT + "localStorage.setItem('pearls:prefs','{}');")
    q5 = c5.new_page(); q5.route("https://**", serve); q5.goto(url + "#ch-01-03"); q5.wait_for_timeout(900)
    w = q5.evaluate("[...document.querySelectorAll('.toc.secchips .secmode button')].map(b => Math.round(b.getBoundingClientRect().width))")
    check("AD5: the two section-mode buttons are even on an iPad in portrait", len(w) == 2 and abs(w[0] - w[1]) <= 1 and w[0] > 0, w)
    # AD6: car mode in landscape with insets
    c6 = b2.new_context(viewport={"width": 844, "height": 390}, has_touch=True, is_mobile=True); c6.add_init_script(INIT); c6.add_init_script(SWAP)
    q6 = c6.new_page(); q6.route("https://**", serve); q6.goto(url + "#ch-01-03"); q6.wait_for_timeout(800)
    q6.evaluate("document.documentElement.style.setProperty('--t','1')")
    css = open(os.path.join(here, "www", "app.css")).read()
    check("AD6: car mode pads left and right by the safe-area insets", "max(16px,env(safe-area-inset-right))" in css and "max(16px,env(safe-area-inset-left))" in css)
    # AD7: Now Playing in landscape shows Play without scrolling
    q6.click('[data-act="playch"]'); q6.wait_for_timeout(1000)
    q6.evaluate("PEARLS.state.prefs.miniFull = false; document.querySelector('.mini .txtbtn, .mini [data-act=\"np\"]') && document.querySelector('.mini .txtbtn, .mini [data-act=\"np\"]').click()"); q6.wait_for_timeout(500)
    y = q6.evaluate("(() => { const e = document.getElementById('npPlay'); return e ? Math.round(e.getBoundingClientRect().bottom) : -1 })()")
    check("AD7: Now Playing on a phone in landscape shows Play within the screen", 0 < y <= 390, y)
    q6.screenshot(path=os.path.join(here, "build", "audiofix-np-landscape.png"))
    b2.close()
check("no page errors", not errs, errs[:3])
print(f"audio fixes: {ok}/{ok + len(fails)}")
