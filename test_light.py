"""How to light the ḥanukiya (www/light.js): the card on Home during Ḥanuka (preview), the steps and captions in order,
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
    check(pg.query_selector(".lightcard") is not None, "card on Home during Ḥanuka")
    check(pg.eval_on_selector(".lightcard", "e=>e.dataset.night") == "3", "starts at tonight's night (3)")
    check(pg.eval_on_selector_all(".lightcard .hbt", "l=>l.map(e=>e.textContent).join(',')") == "1,2,3", "three order badges, 1 on the left")
    check(len(pg.query_selector_all(".lightcard .lc-art rect.mk[y='34']")) == 3, "only tonight's candles stand in the cups")
    check(len(pg.query_selector_all(".lightcard .lc-b.off")) == 1, "night 3: She-heḥeyanu dimmed")
    check(pg.evaluate("document.documentElement.scrollWidth") <= 390, "no horizontal overflow on Home")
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
    check(len(pg.query_selector_all('.lightcard .lc-hy a[href*="halachayomit.co.il"]')) == 4, "Halacha Yomit links")
    pg.screenshot(path=f"{shots}/light-home.png")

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

    # before Ḥanuka: the card shows in the run-up, with the Ḥanuka hero, starting at night 1
    pg = page()
    onboard(pg, "?preview=pre-hanuka")
    check(pg.query_selector(".lightcard") is not None and "Ḥanuka" in pg.eval_on_selector(".poster .hello", "e=>e.textContent"), "before Ḥanuka: card on Home with the Ḥanuka hero")
    check(pg.eval_on_selector(".lightcard", "e=>e.dataset.night") == "1", "before Ḥanuka: starts at night 1")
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
