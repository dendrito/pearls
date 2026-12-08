"""How to light the ḥanukiya (www/light.js): the Home ḥanukiya opening the page (preview), the steps and captions in order,
the berakhot by night, the fold in the Ḥanuka chapters and its section links, Spanish, Portuguese and French with the AI
label, reduced motion, and no overflow at phone width. Offline. Must end "light: N/N"."""
import os, sys
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__))
shots = os.path.join(here, "shots"); os.makedirs(shots, exist_ok=True)
url = "file://" + os.path.join(here, "www", "index.html")
ok, fails, errors = 0, [], []
def check(cond, name):
    global ok
    if cond: ok += 1
    else: fails.append(name); print("FAIL:", name)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", args=["--allow-file-access-from-files"])
    def page(motion="no-preference"):
        pg = b.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=1, reduced_motion=motion)
        pg.add_init_script("window.PEARLS_HB = {ownHalakha:true};")   # this suite tests the switch turned on; test_hb.py tests the defaults
        pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.on("console", lambda m: m.type == "error" and "net::" not in m.text and "Failed to load resource" not in m.text and errors.append(m.text))
        pg.route("**/*", lambda r: r.abort() if r.request.url.startswith("http") else r.continue_())
        return pg
    def onboard(pg, q=""):
        pg.goto(url + q); pg.wait_for_timeout(300)
        if pg.query_selector("#onbGo"):
            for tag in ["shabbat", "kiddush"]: pg.click(f'#onbChips [data-tag="{tag}"]')
            pg.click("#onbGo"); pg.wait_for_timeout(300)

    pg = page()
    onboard(pg, "?preview=hanuka&night=3")
    check(pg.query_selector(".lightcard") is None, "no How to light card on Home")
    tap = pg.query_selector(".poster a.poster-tap[href='#light']")
    check(tap is not None and "How to light" in (tap.get_attribute("aria-label") or ""), "the Home ḥanukiya is a labelled link to How to light")
    check(pg.query_selector(".poster .poster-hint") is not None, "the ḥanukiya says it can be tapped")
    pg.click(".poster a.poster-tap"); pg.wait_for_timeout(300)
    check(pg.evaluate("location.hash") == "#light" and pg.query_selector("#view .lightcard") is not None, "tapping it opens How to light")
    check(pg.eval_on_selector(".lightcard", "e=>e.dataset.night") == "3", "starts at tonight's night (3)")
    check(pg.eval_on_selector_all(".lightcard .hbt", "l=>l.map(e=>e.textContent).join(',')") == "1,2,3", "three order badges, 1 on the left")
    check(len(pg.query_selector_all(".lightcard .lc-art [data-light]")) == 3, "only tonight's cups hold a wick")
    check(len(pg.query_selector_all(".lightcard .lc-b.off")) == 1, "night 3: She-heḥeyanu dimmed")
    bl = pg.eval_on_selector_all(".lightcard .lc-b", "l=>l.map(b=>!!b.querySelector('.lc-he[lang=he]') && !!b.querySelector('.lc-tl') && !!b.querySelector('.lc-tr') && !!b.querySelector('[data-act=lightsrc][data-sec=\"5\"]'))")
    check(bl == [True, True, True], "each berakha: Hebrew, transliteration, translation and its Peninei Halakha link")
    check(pg.evaluate("document.documentElement.scrollWidth") <= 390, "no horizontal overflow on How to light")
    check(pg.evaluate("document.documentElement.scrollWidth") <= 390, "no horizontal overflow")
    # the poster and the card animate with their own names
    pg.click('.lightcard [data-act="lightnight"][data-n="1"]'); pg.wait_for_timeout(80)
    names = pg.evaluate("[...document.querySelectorAll('svg.cv style')].map(s=>(s.textContent.match(/@keyframes (h\\w+?)s\\{/)||[])[1]).filter(Boolean)")
    check(len(names) == len(set(names)), "each animated drawing has its own keyframes")
    check(pg.eval_on_selector(".lightcard", "e=>e.dataset.night") == "1" and len(pg.query_selector_all(".lightcard .lc-b.off")) == 0, "night 1: all three berakhot")
    check(not pg.query_selector('.lightcard li[data-step="right"]'), "night 1 has no 'move right' step")
    seen = []
    for _ in range(26):
        st = pg.eval_on_selector_all(".lightcard .lc-steps li.now", "l=>l.map(e=>e.dataset.step).join()")
        if st and (not seen or seen[-1] != st): seen.append(st)
        pg.wait_for_timeout(250)
    check(seen == ["place", "shamash", "bless", "first", "back"], f"night 1 steps in order ({seen})")
    pg.click('.lightcard [data-act="lightnight"][data-n="8"]'); pg.wait_for_timeout(80)
    seen = []
    for _ in range(50):
        st = pg.eval_on_selector_all(".lightcard .lc-steps li.now", "l=>l.map(e=>e.dataset.step).join()")
        if st and (not seen or seen[-1] != st): seen.append(st)
        pg.wait_for_timeout(250)
    check(seen == ["place", "shamash", "bless", "first", "right", "back"], f"night 8 steps in order ({seen})")
    check(pg.eval_on_selector(".lightcard .lc-cap", "e=>e.textContent").startswith("Night 8: 8 lights"), "caption ends on tonight's summary")
    check(pg.evaluate("document.activeElement && document.activeElement.dataset.n") == "8", "focus stays on the night picked")
    check(not pg.query_selector_all('.lightcard a[href*="halachayomit.co.il"]'), "no Halacha Yomit links (removed 8 Dec 2026)")
    check("candle" not in pg.eval_on_selector(".lightcard .lc-steps", "e=>e.textContent.toLowerCase()") and "candle" not in pg.eval_on_selector(".lightcard .lc-cap", "e=>e.textContent.toLowerCase()"), "the steps and captions say lights, not candles")
    what = pg.eval_on_selector(".lightcard .lc-before", "e=>e.open + '|' + e.textContent")
    check(what.startswith("true|") and "Olive oil with a wick is best" in what and "Zemanim 12:7" in what, "What to light: olive oil first, open, linked to 12:7")
    pg.screenshot(path=f"{shots}/light-page.png")

    # the fold in the Ḥanuka chapters, and a section link inside the chapter scrolls to it
    pg.goto(url + "?preview=hanuka&night=3#ch-05-12"); pg.wait_for_timeout(600)
    check(pg.query_selector("details.lightfold .lightcard") is not None, "fold in Zemanim 12")
    pg.goto(url + "#ch-05-13"); pg.wait_for_timeout(400)
    check(pg.query_selector("details.lightfold") is not None, "fold in Zemanim 13")
    pg.goto(url + "#ch-05-14"); pg.wait_for_timeout(400)
    check(pg.query_selector("details.lightfold") is None, "no fold outside the Ḥanuka chapters")
    pg.goto(url + "#ch-05-12"); pg.wait_for_timeout(800)
    pg.click("details.lightfold > summary"); pg.wait_for_timeout(100)
    pg.click('.lightfold li[data-step="first"] [data-act="lightsrc"]'); pg.wait_for_timeout(2500)
    top = pg.evaluate("(()=>{const s=document.getElementById('sec-12'); return s ? s.getBoundingClientRect().top : 9999})()")
    check(top < 300, f"12:12 link scrolls to the section ({top})")
    pg.goto(url + "#light"); pg.wait_for_timeout(300)
    check(pg.query_selector("#view .lightcard") is not None, "#light page")
    pg.click('.lightcard [data-act="lightsrc"][data-sec="11"]'); pg.wait_for_timeout(700)
    check(pg.evaluate("location.hash") == "#ch-05-12", "a section link opens the chapter")

    # other languages
    for lang, word in [("es", "Cómo encender la janukiá"), ("pt", "Como acender a chanukiá"), ("fr", "Comment allumer la ‘hanoukia")]:
        pg.evaluate(f"PEARLS.setLang('{lang}')"); pg.goto(url + "#books"); pg.wait_for_timeout(100); pg.goto(url + "#light"); pg.wait_for_timeout(300)
        check(pg.eval_on_selector(".lightcard .eyebrow", "e=>e.textContent") == word and pg.eval_on_selector(".lightcard", "e=>e.lang") == lang, f"{lang}: card in {lang}")
        check(pg.query_selector(".lightcard .aitag") is not None, f"{lang}: labelled AI translation")
        check(pg.evaluate("document.documentElement.scrollWidth") <= 390, f"{lang}: no overflow")
        pg.screenshot(path=f"{shots}/light-{lang}.png")
    pg.evaluate("PEARLS.setLang('en')"); pg.goto(url + "#books"); pg.wait_for_timeout(100); pg.goto(url + "#light"); pg.wait_for_timeout(300)
    check(pg.query_selector(".lightcard .aitag") is None, "en: no AI label")
    pg.close()

    # before Ḥanuka: the Ḥanuka hero's ḥanukiya opens How to light at night 1
    pg = page()
    onboard(pg, "?preview=pre-hanuka")
    check(pg.query_selector(".lightcard") is None and "Ḥanuka" in pg.eval_on_selector(".poster .hello", "e=>e.textContent"), "before Ḥanuka: the Ḥanuka hero, no card on Home")
    pg.click(".poster a.poster-tap"); pg.wait_for_timeout(300)
    check(pg.eval_on_selector(".lightcard", "e=>e.dataset.night") == "1", "before Ḥanuka: tap opens night 1")
    pg.close()

    # reduced motion: no animation, no Show me, still pickable
    pg = page("reduce")
    onboard(pg, "?preview=hanuka&night=2")
    pg.goto(url + "?preview=hanuka&night=2#light"); pg.wait_for_timeout(300)
    check(pg.query_selector(".lightcard .lc-play") is None, "reduced motion: no Show me")
    pg.click('.lightcard [data-act="lightnight"][data-n="6"]'); pg.wait_for_timeout(100)
    check(pg.query_selector(".lightcard svg style") is None and pg.eval_on_selector_all(".lightcard .hbt", "l=>l.length") == 6, "reduced motion: night 6 drawn still, 6 badges")
    pg.close()
    b.close()

print("errors:", errors or "none")
total = ok + len(fails)
print(f"light: {ok}/{total}")
sys.exit(1 if fails or errors else 0)
