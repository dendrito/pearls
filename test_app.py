"""Smoke test: drive the app in headless Chromium at phone size and screenshot key screens."""
import os, re, subprocess, sys
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__))
shots = os.path.join(here, "shots"); os.makedirs(shots, exist_ok=True)
url = "file://" + os.path.join(here, "www", "index.html")
errors = []
# index.html's version stamps must match the files (tools/stamp_assets.py), or browsers keep an old copy for a year
if subprocess.run([sys.executable, os.path.join(here, "tools", "stamp_assets.py"), "--check"], capture_output=True).returncode:
    errors.append("version stamps out of date: run python3 tools/stamp_assets.py")
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", args=["--allow-file-access-from-files"])
    pg = b.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.on("console", lambda m: m.type == "error" and "net::" not in m.text and "Failed to load resource" not in m.text and errors.append(m.text))
    pg.route("**/*", lambda r: r.abort() if r.request.url.startswith("http") else r.continue_())  # offline: no external hosts here
    pg.goto(url); pg.wait_for_timeout(400)
    pg.screenshot(path=f"{shots}/0-onboard.png")
    for tag in ["shabbat", "kiddush", "teshuva", "food"]:
        pg.click(f'#onbChips [data-tag="{tag}"]')
    pg.click("#onbGo"); pg.wait_for_timeout(300)
    pg.screenshot(path=f"{shots}/1-home.png", full_page=True)
    recs = pg.evaluate("PEARLS.recommend(6).map(r=>r.t.id+' | '+r.t.title+' | '+r.why)")
    print("recs:", *recs, sep="\n  ")
    # play from hero -> mini player shows
    if pg.query_selector('.hero [data-act="play"]'): pg.click('.hero [data-act="play"]')
    else: pg.goto(url + "#ch-01-06"); pg.wait_for_timeout(400); pg.click('[data-act="playch"]')
    pg.wait_for_timeout(300)
    assert pg.is_visible("#mini"), "mini player hidden"
    pg.click('#mini [data-act="np"]'); pg.wait_for_timeout(300)
    pg.screenshot(path=f"{shots}/2-nowplaying.png")
    pg.click('.sheet [data-act="speed"]'); pg.click('[data-act="npclose"]'); pg.wait_for_timeout(300)
    # create playlist and add a chapter to it
    pg.click('.tabs [data-tab="library"]'); pg.wait_for_timeout(200)
    pg.click('[data-act="newpl"]'); pg.fill("#plName", "Friday prep"); pg.click("[data-ok]"); pg.wait_for_timeout(200)
    pg.click('.tabs [data-tab="books"]'); pg.wait_for_timeout(200)
    pg.click('.volcard[data-id="01"]'); pg.wait_for_timeout(200)
    pg.screenshot(path=f"{shots}/3-volume.png")
    first = pg.eval_on_selector('.trk[data-id]', "e=>e.dataset.id")
    pg.click(f'.trk[data-id="{first}"] [data-act="trackmenu"]'); pg.click('[data-a="add"]'); pg.click("[data-pl]"); pg.wait_for_timeout(200)
    mine = pg.evaluate("PEARLS.state.mine.map(p=>p.name+':'+p.tracks.join(','))"); print("mine:", mine)
    assert mine and first in mine[0], "add to playlist failed"
    pg.goto(url + "#ch-01-06"); pg.wait_for_timeout(500)
    pg.screenshot(path=f"{shots}/4-chapter.png")
    pg.goto(url + "#library"); pg.wait_for_timeout(300)
    pg.screenshot(path=f"{shots}/5-playlists.png", full_page=True)
    pg.goto(url + "#search"); pg.fill("#q", "candle"); pg.wait_for_timeout(450)
    print("search hits:", pg.eval_on_selector_all("#results .trk", "els=>els.length"))
    pg.screenshot(path=f"{shots}/6-search.png")
    # a section a reader remembers is found by its own words, first (a tester could not find "Meat and Fish" / "Fish and Milk")
    for q, want in [("meat and fish", "Meat and Fish Together"), ("fish and milk", "Fish with Milk"), ("rain", "Rain"), ('"fish with milk"', "Fish with Milk"), ("fish NOT bones", "FISH"), ("pescado leche", "Fish with Milk"), ("poisson ET lait", "Fish with Milk"), ("שופר", "Shofar")]:
        pg.fill("#q", q); pg.wait_for_timeout(450)
        top = pg.eval_on_selector("#results .trk", "e=>e.innerText")
        if want not in top: errors.append(f"search {q!r}: top result is {top!r}")
    # OR: either word may lead; both kinds of chapter are listed
    pg.fill("#q", "shofar OR lulav"); pg.wait_for_timeout(450)
    top = pg.eval_on_selector("#results .trk", "e=>e.innerText"); allr = pg.inner_text("#results")
    if not ("Shofar" in top or "Lulav" in top) or "Lulav" not in allr or "Shofar" not in allr: errors.append(f"search 'shofar OR lulav': top {top!r}")
    # several words: chapters with both in their titles come before one that has fish only in its text ("Eating Meat")
    pg.fill("#q", "fish, meat"); pg.wait_for_timeout(450)
    top = pg.eval_on_selector("#results .trk", "e=>e.innerText")
    if "Eating Meat" in top or "Fish" not in top: errors.append(f"search 'fish, meat': top result is {top!r}")
    # History: a chapter opened above is listed, and the empty Search page shows it
    pg.goto(url + "#history"); pg.wait_for_timeout(200)
    if not pg.query_selector(".view .readsec"): errors.append("history: empty after opening chapters")
    pg.goto(url + "#search"); pg.wait_for_timeout(200)
    if "Recently opened" not in pg.inner_text("#results"): errors.append("search: no Recently opened")
    w = pg.evaluate("document.documentElement.scrollWidth"); print("scrollWidth", w)
    # the HTML cleaner is inert and drops handlers and javascript: links (security audit S5); the words stay
    out = pg.evaluate("""() => { window.__c = 0; const h = PEARLS.cleanHTML('<p>Shabbat <b>shalom</b></p><img src=nope onerror="window.__c=1"><a href="javascript:window.__c=2">l</a><a href=" JaVa\\tScript:x">m</a><svg onload="window.__c=3"></svg><a href="https://ph.yhb.org.il/x" onclick="window.__c=4">ok</a><a href="#ftn1">1</a>');
      return new Promise(r => setTimeout(() => r({ c: window.__c, h }), 400)); }""")
    if out["c"]: errors.append(f"cleanHTML ran a planted handler ({out['c']})")
    if re.search(r"\son\w+=|javascript:", out["h"], re.I): errors.append(f"cleanHTML kept a handler or javascript: link: {out['h']}")
    if "Shabbat <b>shalom</b>" not in out["h"] or 'href="https://ph.yhb.org.il/x"' not in out["h"] or 'href="#ftn1"' not in out["h"]: errors.append(f"cleanHTML changed the text or a good link: {out['h']}")
    b.close()
print("errors:", errors or "none")
sys.exit(1 if errors else 0)
