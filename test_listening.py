"""Listening extras (17 Dec 2026): the sleep timer's fade, "still listening?" and resume-from-the-paragraph,
stop after 2 or 3 sections, bedtime timer, Friday stop before sunset (KosherJava), step back after a pause,
car mode, the cue between sections, even volume and shorter pauses, Save this moment, and skip lengths.
Recordings are a stand-in WAV served for cdn1.yhb.org.il. Must end "listening: N/N"."""
import io, math, os, struct, wave
from playwright.sync_api import sync_playwright

here = os.path.dirname(os.path.abspath(__file__)); url = "file://" + os.path.join(here, "www", "index.html")
shots = os.path.join(here, "build", "listening"); os.makedirs(shots, exist_ok=True)

def make_wav():   # tone 4 s, silence 2.5 s, tone 4 s, silence 2.5 s, tone 30 s; 8 kHz mono, loud (about -7 dB)
    sr, out = 8000, []
    for d, a in [(4, .6), (2.5, 0), (4, .6), (2.5, 0), (30, .6)]:
        out += [int(a * 32767 * math.sin(2 * math.pi * 300 * i / sr)) for i in range(int(d * sr))]
    b = io.BytesIO(); w = wave.open(b, "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
    w.writeframes(struct.pack("<%dh" % len(out), *out)); w.close(); return b.getvalue()
WAV = make_wav(); WAVF = os.path.join(shots, "stand-in.wav"); open(WAVF, "wb").write(WAV)
# Chromium does not route media requests through Playwright, so recordings are pointed at the stand-in file.
SWAP = """(() => { const d = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src');
  Object.defineProperty(HTMLMediaElement.prototype, 'src', { get() { return d.get.call(this); },
    set(v) { d.set.call(this, /^https:\\/\\/cdn1\\.yhb\\.org\\.il\\/.*\\.mp3/.test(v) ? 'file://%s' : v); }, configurable: true }); })();""" % WAVF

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

with sync_playwright() as p:
    b = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required", "--allow-file-access-from-files"])
    c = b.new_context(viewport={"width": 400, "height": 860}, device_scale_factor=2)
    c.add_init_script("localStorage.setItem('pearls:interests','[\"shabbat\"]'); localStorage.setItem('pearls:onb','1'); window.PEARLS_FEATURES = { sunStop: true }"); c.add_init_script(SWAP)
    pg = c.new_page(); pg.route("https://**", serve); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    E = lambda js: pg.evaluate(js)
    tap = lambda sel: E(f"document.querySelector({sel!r}).click()")
    pg.goto(url + "#ch-01-03"); pg.wait_for_timeout(700)
    pg.click('[data-act="playch"]'); pg.wait_for_timeout(1500)
    check("a stand-in recording plays", E("!PEARLS.audio.paused && PEARLS.audio.currentTime > 0.2"), E("[PEARLS.audio.paused, PEARLS.audio.src]"))

    # 11. skip lengths
    E("PEARLS.state.prefs.skipBack = 10; PEARLS.state.prefs.skipFwd = 45; PEARLS.renderMini()")
    check("skip back length on the mini player", pg.locator('#mini [data-act="b15"]').first.get_attribute("aria-label") == "Back 10 seconds")
    check("the skip icon shows the number", ">10</text>" in pg.locator('#mini [data-act="b15"]').first.inner_html())
    E("PEARLS.audio.currentTime = 20"); tap('#mini [data-act="b15"]'); pg.wait_for_timeout(150)
    check("skip back goes back 10 s", abs(E("PEARLS.audio.currentTime") - 10) < 1.2, E("PEARLS.audio.currentTime"))
    E("PEARLS.state.prefs.skipBack = 15; PEARLS.state.prefs.skipFwd = 30; PEARLS.renderMini()")

    # 1. fade and "still listening?"
    E("PEARLS.sleepSet(10); PEARLS.P.sleepAt = Date.now() + 15000"); pg.wait_for_timeout(700)
    check("last 30 s: the still-listening screen shows", pg.is_visible("#stillBar"))
    check("last 30 s: the volume fades", E("PEARLS.audio.media.volume") < .7, E("PEARLS.audio.media.volume"))
    pg.screenshot(path=f"{shots}/still-listening.png")
    pg.click("#stillBar .still-go"); pg.wait_for_timeout(300)
    check("a tap gives 10 more minutes", E("PEARLS.P.sleepAt - Date.now()") > 9 * 60000 and not pg.is_visible("#stillBar"))
    check("and the volume is back", E("PEARLS.audio.media.volume") > .95, E("PEARLS.audio.media.volume"))

    # 2. stop, then resume from the paragraph
    E("PEARLS.audio.currentTime = 12"); pg.wait_for_timeout(200)
    E("PEARLS.P.sleepAt = Date.now() - 1"); pg.wait_for_timeout(500)
    check("time up: paused", E("PEARLS.audio.paused"))
    check("time up: the place to start from is kept", E("!!PEARLS.P.dozed && PEARLS.P.dozed.to <= 12"), E("PEARLS.P.dozed"))
    tap('#mini [data-act="toggle"]'); pg.wait_for_timeout(400)
    check("Play starts from that paragraph", E("!PEARLS.audio.paused && PEARLS.audio.currentTime < 11.5"), E("PEARLS.audio.currentTime"))

    # 6. step back after a pause
    E("PEARLS.audio.currentTime = 25"); pg.wait_for_timeout(150); E("PEARLS.audio.pause()"); pg.wait_for_timeout(150); E("PEARLS.P.pausedAt = Date.now() - 5000")
    tap('#mini [data-act="toggle"]'); pg.wait_for_timeout(300)
    t = E("PEARLS.audio.currentTime"); check("after a short pause, 3 s back", 21.5 < t < 23, t)
    E("PEARLS.audio.currentTime = 25"); pg.wait_for_timeout(150); E("PEARLS.audio.pause()"); pg.wait_for_timeout(150); E("PEARLS.P.pausedAt = Date.now() - 120000")
    tap('#mini [data-act="toggle"]'); pg.wait_for_timeout(300)
    t = E("PEARLS.audio.currentTime"); check("after a long pause, 10 s back", 14.5 < t < 16, t)
    E("PEARLS.state.prefs.backAfterPause = false; PEARLS.audio.currentTime = 25"); pg.wait_for_timeout(150); E("PEARLS.audio.pause()"); pg.wait_for_timeout(150); E("PEARLS.P.pausedAt = Date.now() - 5000")
    tap('#mini [data-act="toggle"]'); pg.wait_for_timeout(300)
    check("switched off: no step back", E("PEARLS.audio.currentTime") >= 24.9, E("PEARLS.audio.currentTime")); E("PEARLS.state.prefs.backAfterPause = true")

    # 4. stop after 2 or 3 sections
    E("PEARLS.sleepSet('s2')")
    check("after 2 sections: the label", E("PEARLS.sleepLabel()") == "Stops after this section and 1 more", E("PEARLS.sleepLabel()"))
    E("PEARLS.sleepSet('s3')"); check("after 3 sections: the label", E("PEARLS.sleepLabel()") == "Stops after this section and 2 more")
    E("PEARLS.sleepSet('off')")
    tap('#mini [data-act="sleep"]'); pg.wait_for_timeout(300)
    check("the sleep timer dialog offers 2 and 3 sections", pg.locator('.dlg [data-m="s2"], [data-m="s2"]').count() >= 1 and pg.locator('[data-m="s3"]').count() >= 1)
    pg.screenshot(path=f"{shots}/sleep-dialog.png")
    pg.locator('[data-m="s2"]').first.click(); pg.wait_for_timeout(200)
    check("choosing it sets the timer", E("PEARLS.P.sleepSec") == 2)
    E("PEARLS.audio.currentTime = PEARLS.audio.duration - 0.3"); pg.wait_for_timeout(1500)
    check("one section ended: one more to go, still playing", E("PEARLS.P.sleepSec") == 1 and not E("PEARLS.audio.paused"), E("[PEARLS.P.sleepSec, PEARLS.audio.paused, PEARLS.P.part]"))
    E("PEARLS.audio.currentTime = PEARLS.audio.duration - 0.3"); pg.wait_for_timeout(1500)
    check("second section ended: stopped", E("PEARLS.P.sleepSec") == 0 and E("PEARLS.audio.paused"), E("[PEARLS.P.sleepSec, PEARLS.audio.paused]"))

    # 3. bedtime
    E("(() => { const d = new Date(Date.now() - 60000); PEARLS.state.prefs.bedtime = { on: true, at: String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0'), m: '30' }; PEARLS.P.bedNight = null; PEARLS.sleepSet('off'); })()")
    tap('#mini [data-act="toggle"]'); pg.wait_for_timeout(400)
    check("bedtime: Play starts the sleep timer", E("PEARLS.P.sleepAt && PEARLS.P.sleepAt - Date.now() > 29 * 60000"), E("PEARLS.P.sleepAt"))
    E("PEARLS.sleepSet('off'); PEARLS.audio.pause()"); tap('#mini [data-act="toggle"]'); pg.wait_for_timeout(300)
    check("bedtime: only once a night", not E("PEARLS.P.sleepAt"))
    E("(() => { const d = new Date(Date.now() + 3600000); PEARLS.state.prefs.bedtime = { on: true, at: String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0'), m: '30' }; PEARLS.P.bedNight = null; PEARLS.audio.pause(); })()")
    tap('#mini [data-act="toggle"]'); pg.wait_for_timeout(300)
    check("bedtime: not before the chosen time", not E("PEARLS.P.sleepAt") or E("new Date().getHours()") == 23)
    E("PEARLS.state.prefs.bedtime = { on: false }")

    # 5. Friday sunset, from KosherJava
    E("PEARLS.SUN.loc = { n: 'London', cc: 'GB', lat: 51.51, lon: -0.13, z: 'Europe/London' }; PEARLS.SUN.day = ''")
    at = E("PEARLS.sunsetToday()")
    hrs = E(f"(() => {{ const d = new Date({at or 0}); return d.getUTCHours() + d.getUTCMinutes() / 60; }})()")
    check("sunset from kosher-zmanim (London, a plausible hour)", bool(at) and 15.5 < hrs < 21.5, [at, hrs])
    check("kosher-zmanim loaded only when asked", E("!!window.KosherZmanim"))

    # 7. car mode
    E("PEARLS.audio.play()"); pg.wait_for_timeout(300)
    pg.goto(url + "#ch-01-03"); pg.wait_for_timeout(700); pg.click('[data-act="playch"]'); pg.wait_for_timeout(1200)
    E("PEARLS.carMode(true)"); pg.wait_for_timeout(300)
    check("car mode: three big buttons", pg.locator("#carmode .car-b button").count() == 3)
    pg.screenshot(path=f"{shots}/car-mode.png")
    pg.click("#carmode .car-play"); pg.wait_for_timeout(300)
    check("car mode: Play/Pause works and repaints", E("PEARLS.audio.paused") and "Play" in pg.inner_text("#carmode .car-play"))
    pg.click("#carmode .car-x"); pg.wait_for_timeout(200)
    check("car mode: Close", pg.locator("#carmode").count() == 0)

    # 10. save this moment
    E("PEARLS.audio.currentTime = 33"); pg.wait_for_timeout(150); E("PEARLS.saveMoment()")
    sv = E("PEARLS.state.saved[0]")
    check("Save this moment keeps the second", sv and sv.get("t") == 33 and sv.get("ch") == "01-03", sv)
    pg.goto(url + "#library"); pg.wait_for_timeout(600)
    check("Saved passages shows the time and a play button", "at 0:33" in pg.inner_text(".view") and pg.locator('[data-act="playmoment"]').count() >= 1)
    pg.locator('[data-act="playmoment"]').first.click(); pg.wait_for_timeout(1500)
    check("its play button starts there", abs(E("PEARLS.audio.currentTime") - 33) < 2.5, E("PEARLS.audio.currentTime"))

    # 9. even volume and shorter pauses
    E("PEARLS.state.prefs.evenVol = true; PEARLS.state.prefs.shortPause = true; PEARLS.LEVEL.get(PEARLS.audio.src)"); pg.wait_for_timeout(1500)
    d = E("PEARLS.LEVEL.get(PEARLS.audio.src)")
    check("the recording's level and silences are measured", d and len(d["sil"]) == 2, d and d.get("sil"))
    check("even volume brings a loud recording down", E("PEARLS.evenVol()") < .7, E("PEARLS.evenVol()"))
    E("PEARLS.audio.currentTime = 5"); pg.wait_for_timeout(300)
    check("shorter pauses: faster in a silence", E("PEARLS.P.fastSil === true"), E("PEARLS.P.fastSil"))
    E("PEARLS.audio.currentTime = 15"); pg.wait_for_timeout(300)
    check("shorter pauses: back to speed in speech", E("!PEARLS.P.fastSil"))
    E("PEARLS.state.prefs.evenVol = false; PEARLS.state.prefs.shortPause = false")

    # 8. between sections, and the settings
    check("between sections: a chime by default", E("PEARLS.state.prefs.between || 'chime'") == "chime")
    E("PEARLS.audio.pause(); PEARLS.settingsDialog()"); pg.wait_for_timeout(300)
    pg.click('[data-sgtab="listen"]')
    pg.wait_for_timeout(200)
    txt = pg.inner_text("body")
    for w in ["Skip back", "Between sections", "Even volume", "Shorter pauses", "Bedtime sleep timer", "On Fridays, stop before sunset", "Step back a little when you resume"]:
        check(f"Settings → Listening: {w}", w.lower() in txt.lower())
    pg.locator('[data-lx="skipBack"][data-v="5"]').first.click(); pg.wait_for_timeout(100)
    check("a skip chip saves", E("PEARLS.state.prefs.skipBack") == 5)
    pg.locator('[data-lxo="bedtime"]').first.click(); pg.wait_for_timeout(100)
    check("bedtime switch shows its time", pg.is_visible("#lxBedAt") and E("PEARLS.state.prefs.bedtime.on"))
    pg.locator('[data-lxo="bedtime"]').first.scroll_into_view_if_needed(); pg.screenshot(path=f"{shots}/settings-listening.png")
    check("no page errors", not errs, errs[:3])

    # 8b. the Friday stop without any location: minutes, cities (popular, recent, favorites), offline sunset
    E("PEARLS.SUN.loc = null; PEARLS.SUN.day = ''")
    geo = E("(() => { let n = 0; if (navigator.geolocation) { const g = navigator.geolocation.getCurrentPosition; navigator.geolocation.getCurrentPosition = function () { n++; return g.apply(this, arguments); }; window.__geo = () => n; } else window.__geo = () => 0; return 1; })()")
    check("Settings holds one switch, no chips or city", pg.locator('[data-lx="sunStop"]').count() == 0 and pg.locator("[data-sunon]").count() == 1 and not pg.is_visible("[data-sunsheet]"))
    check("Settings has no long privacy paragraph", "KosherJava" not in pg.inner_text("body"))
    pg.locator("[data-sunon]").click(); pg.wait_for_timeout(500)
    check("turning it on opens the sheet", pg.locator("#sunSheet").count() == 1)
    chips = pg.locator('#sunSheet [data-lx="sunStop"]')
    check("sheet minutes: 18, 20, 22, 30, 40, An hour, Other", [chips.nth(i).inner_text().strip().lower() for i in range(chips.count())] == ["18 minutes", "20 minutes", "22 minutes", "30 minutes", "40 minutes", "an hour", "other"], [chips.nth(i).inner_text() for i in range(chips.count())])
    check("it starts at 18 minutes", E("PEARLS.state.prefs.sunStop") == 18)
    check("choosing minutes opens the city list at once", pg.locator("#cityList").count() == 1)
    pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
    pg.locator('[data-lx="sunStop"][data-v="other"]').click(); pg.wait_for_timeout(100)
    check("Other shows a box for the minutes", pg.is_visible("#lxSunMin"))
    pg.fill("#lxSunMin", "3"); pg.dispatch_event("#lxSunMin", "change"); pg.wait_for_timeout(100)
    check("a number under 5 is refused", E("PEARLS.state.prefs.sunStop") == 18, E("PEARLS.state.prefs.sunStop"))
    pg.fill("#lxSunMin", "25"); pg.dispatch_event("#lxSunMin", "change"); pg.wait_for_timeout(200)
    check("a custom number saves", E("PEARLS.state.prefs.sunStop") == 25)
    check("the custom number keeps Other lit", pg.locator('[data-lx="sunStop"][data-v="other"]').get_attribute("aria-pressed") == "true")
    pg.locator("[data-lxcity]").click(); pg.wait_for_timeout(600)
    pop = pg.locator("#cityList .cityrow b").all_inner_texts()
    check("popular: ten for English, Jerusalem and Har Bracha first", len(pop) == 10 and pop[:2] == ["Jerusalem", "Har Bracha"], pop)
    check("popular: English readers get New York and London", "New York City" in pop and "London" in pop, pop)
    check("Popular is the only list at first", pg.locator(".citysec").all_inner_texts() == ["Popular"], pg.locator(".citysec").all_inner_texts())
    pg.fill("#cityQ", "petah tikva"); pg.wait_for_timeout(150)
    check("search finds a city by a common spelling", "Petaẖ Tiqwa" in pg.locator("#cityList .cityrow b").all_inner_texts(), pg.locator("#cityList .cityrow b").all_inner_texts())
    pg.fill("#cityQ", "zurich"); pg.wait_for_timeout(150)
    check("search ignores accents", any("rich" in t for t in pg.locator("#cityList .cityrow b").all_inner_texts()))
    pg.fill("#cityQ", "xqzxqz"); pg.wait_for_timeout(150)
    check("no match says so", "No city matches" in pg.inner_text("#cityList"))
    pg.fill("#cityQ", "melbourne"); pg.wait_for_timeout(150)
    pg.locator('#cityList .cityfav').first.click(force=True); pg.wait_for_timeout(100)
    check("a star adds a favorite", E("JSON.parse(localStorage.getItem('pearls:sunPlace')).fav.length") == 1)
    pg.locator('#cityList [data-pick]').first.click(); pg.wait_for_timeout(300)
    sp = E("JSON.parse(localStorage.getItem('pearls:sunPlace'))")
    check("choosing a city keeps it with its time zone", sp["city"]["n"] == "Melbourne" and sp["city"]["z"] == "Australia/Melbourne", sp["city"])
    check("the chosen city is recent", sp["recent"][0]["n"] == "Melbourne")
    check("the city row names the city", "Melbourne" in pg.inner_text("[data-lxcity]"))
    pg.wait_for_timeout(500)
    check("the line under the city gives next Friday's times", "Next Friday" in pg.inner_text("[data-sunnext]"), pg.inner_text("[data-sunnext]"))
    pg.locator("[data-lxcity]").click(); pg.wait_for_timeout(300)
    secs = pg.locator(".citysec").all_inner_texts()
    check("favorites, recent and popular show in that order", secs == ["Favorites", "Recent", "Popular"], secs)
    pg.screenshot(path=f"{shots}/city-picker.png")
    pg.click("#cityList ~ div [data-x]"); pg.wait_for_timeout(200)
    pg.screenshot(path=f"{shots}/friday-stop-sheet.png")
    pg.click("#sunSheet [data-x]"); pg.wait_for_timeout(200)
    check("Settings summarises: minutes and city", "25 minutes before sunset · Melbourne" in pg.inner_text("[data-sunsheet]"), pg.inner_text("[data-sunsheet]"))
    pg.screenshot(path=f"{shots}/friday-stop.png")
    check("no location was ever requested", E("window.__geo()") == 0)
    check("minutes set before the city are kept", E("PEARLS.state.prefs.sunStop") == 25)
    # the pause follows the city's own Friday, not the device's
    E("PEARLS.SUN.loc = { n: 'Melbourne', cc: 'AU', lat: -37.81, lon: 144.96, z: 'Australia/Melbourne' }; PEARLS.SUN.day = ''")
    at = E("PEARLS.sunsetToday()")
    check("sunset for another city, offline, in its own zone", bool(at), at)
    pg.keyboard.press("Escape"); pg.wait_for_timeout(100)

    # 9. the Friday stop is on hold on the real sites: no setting, no location kept, no pause
    c2 = b.new_context(viewport={"width": 400, "height": 860})
    c2.add_init_script("""localStorage.setItem('pearls:interests','["shabbat"]'); localStorage.setItem('pearls:onb','1'); if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x','1'); localStorage.setItem('pearls:sunLoc','{"lat":51.51,"lon":-0.13}'); }""")
    q = c2.new_page(); q.route("https://**", serve); q.goto(url + "#home"); q.wait_for_timeout(700)
    q.evaluate("PEARLS.settingsDialog()"); q.wait_for_timeout(300); q.click('[data-sgtab="listen"]'); q.wait_for_timeout(200)
    check("on hold: no Friday stop in Settings → Listening", "before sunset" not in q.inner_text("body").lower())
    check("on hold: a location kept by the earlier test version is removed", q.evaluate("localStorage.getItem('pearls:sunLoc') === null && !PEARLS.SUN.loc"))
    b.close()
print(f"listening: {ok}/{ok + len(fails)}")
