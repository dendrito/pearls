"""How-to guides (www/guides.js): the Home shelf and #guides, each Shabbat rite's page, the berakha-before/after custom, the steps
in order, tapping a step, the 39 melakhot and their groups, every section link pointing at a real section, the chapter folds,
reduced motion, the Settings switch (which also hides the Ḥanuka card) and no overflow at phone width. Offline.
Must end "guides: N/N"."""
import os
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
    def go(pg, h): pg.evaluate(f"location.hash='{h}'"); pg.wait_for_timeout(250)
    def wide(pg): return pg.evaluate("document.documentElement.scrollWidth") <= 390

    pg = page()
    onboard(pg)
    pg.click('[data-act="homechip"][data-v="guides"]'); pg.wait_for_timeout(200)   # Home's Guides chip
    tiles = pg.eval_on_selector_all(".gtile", "l=>l.map(a=>a.getAttribute('href'))")
    shab = ["#guide-shabbat-candles", "#guide-shabbat-kiddush", "#guide-shabbat-meal", "#guide-shabbat-havdala", "#guide-shabbat-melakhot"]
    check(all(h in tiles for h in shab) and "#light" in tiles and any(h.startswith("#guide-") and not h.startswith("#guide-shabbat") for h in tiles),
          f"Home shelf: the nearest festival's guides, the five Shabbat guides and Ḥanuka ({tiles})")
    go(pg, "#guides")
    check(len(pg.query_selector_all(".gtiles .gtile")) == 32, "#guides lists all thirty-two guides")
    heads = pg.eval_on_selector_all(".gd-idx h2", "l=>l.map(e=>e.textContent)")
    check(len(heads) == 12 and heads[-2].startswith("Kashrut") and heads[0].startswith("Shabbat") and heads[-1].startswith("Ĥanuka"),
          f"grouped by festival, Shabbat then the nearest ({heads})")
    check(wide(pg), "no overflow on #guides")
    pg.screenshot(path=os.path.join(shots, "guides-index.png"))

    # every section link in every rite points at a section that exists
    bad = pg.evaluate("""() => { const G = PEARLS_GUIDES, out = [], BYID = {};
      [window.PH_CATALOG, window.PH_CATALOG_HE].forEach(c => ((c || {}).volumes || []).forEach(v => v.chapters.forEach(ch => { BYID[v.book + '-' + String(ch.n).padStart(2, '0')] = ch; })));
      const chk = (l, where) => (l || []).forEach(([id, sec]) => { const t = BYID[id]; if (!t || !(sec >= 1 && sec <= t.sectionTitles.length)) out.push(where + ' ' + id + ':' + sec); });
      G.GUIDES.forEach(gd => gd.rites.forEach(r => { chk(r.src, r.id); (r.steps || []).forEach(x => chk(x.src, r.id + '/' + x.id));
        (r.before || []).forEach(x => chk(x[2], r.id + ' before')); }));
      G.MEL.forEach(([g, l]) => l.forEach(m => chk(m[4], m[0]))); return out; }""")
    check(bad == [], f"every section link is a real section ({bad})")

    # Shabbat lights: the custom, the steps, the berakha
    go(pg, "#guide-shabbat-candles")
    card = ".guidecard"
    check(pg.query_selector(f"{card}[data-rite='candles']") is not None and pg.query_selector(".gd-tabs a.chip.on[href='#guide-shabbat-candles']") is not None, "the lights page, its tab marked")
    steps = lambda: pg.eval_on_selector_all(".gd-steps li", "l=>l.map(e=>e.dataset.step).join()")
    check(steps() == "time,place,bless,light,pray", f"berakha first by default ({steps()})")
    seen = []
    for _ in range(64):
        st = pg.eval_on_selector_all(".gd-steps li.now", "l=>l.map(e=>e.dataset.step).join()")
        if st and (not seen or seen[-1] != st): seen.append(st)
        pg.wait_for_timeout(250)
    check(seen == ["time", "place", "bless", "light", "pray"], f"Show me: the steps in order ({seen})")
    check(pg.eval_on_selector(".gd-art [data-k='flames']", "e=>e.dataset.s") == "on", "the lights are lit at the end")
    pg.click('[data-act="guidecustom"][data-v="after"]'); pg.wait_for_timeout(150)
    check(steps() == "time,place,light2,cover,look,pray", f"after lighting: light, cover the eyes, berakha, look ({steps()})")
    pg.click('.gd-steps li[data-step="cover"] .gd-n'); pg.wait_for_timeout(150)
    check(pg.eval_on_selector(".gd-art [data-k='hands']", "e=>e.dataset.s") == "on" and pg.eval_on_selector(".gd-steps li.now", "e=>e.dataset.step") == "cover",
          "tapping a step shows it: hands over the eyes")
    check("Cover your eyes" in pg.inner_text(".guidecard .lc-cap"), "and its caption")
    check(pg.query_selector(".guidecard .lc-b, .guidecard .lc-he, .guidecard .lc-bless") is None, "no berakha texts from a siddur (trimmed 8 Dec 2026)")
    check("lehadlik ner shel Shabbat" in pg.inner_text(".gd-steps") and pg.query_selector(".gd-steps li[data-step='cover'] .lc-src[data-id='01-04'][data-sec='4']") is not None, "the step names the berakha and links Shabbat 4:4")
    check(pg.query_selector(".lc-ovadia, a[href*='halachayomit.co.il']") is None, "no Rav Ovadia / Halacha Yomit note (removed 8 Dec 2026)")
    check(wide(pg), "no overflow on the lights page")
    pg.screenshot(path=os.path.join(shots, "guide-candles.png"), full_page=True)

    # Kiddush, washing, Havdala: the berakhot and the drawings
    go(pg, "#guide-shabbat-kiddush")
    txt = pg.inner_text(".guidecard")
    check("Sephardi" not in txt and "Ashkenaz" not in txt and "Savri" not in txt and pg.query_selector(".lc-he") is None, "Kiddush: no Sephardi/Ashkenazi notes, no siddur texts")
    pg.click('.gd-steps li[data-step="lift"] .gd-n'); pg.wait_for_timeout(100)
    check(pg.eval_on_selector(".gd-art [data-k='cup']", "e=>e.dataset.s") == "up" and pg.eval_on_selector(".gd-art [data-k='wine']", "e=>e.dataset.s") == "on", "Kiddush: the full cup lifted")
    check(wide(pg), "no overflow on Kiddush")
    pg.screenshot(path=os.path.join(shots, "guide-kiddush.png"))
    go(pg, "#guide-shabbat-meal")
    check(pg.eval_on_selector_all(".gd-steps li", "l=>l.length") == 6 and pg.query_selector(".lc-src[data-id='10-02'][data-sec='11']") is not None, "washing: six steps, right twice and left twice from Berakhot 2:11")
    pg.click('.gd-steps li[data-step="wash"] .gd-n'); pg.wait_for_timeout(100)
    check(pg.eval_on_selector(".gd-art [data-k='natla']", "e=>e.dataset.s") == "tilt", "washing: the cup pours")
    go(pg, "#guide-shabbat-havdala")
    check(pg.eval_on_selector_all(".lc-b, .gd-alt", "l=>l.length") == 0 and "berakha on fragrance" in pg.inner_text(".gd-steps"), "Havdala: the berakhot named in the steps, no siddur texts")
    check(pg.eval_on_selector_all(".gd-steps li", "l=>l.map(e=>e.dataset.step).join()") == "fill,light,verses,gafen,spice,fire,mavdil,drink", "Havdala: the order")
    pg.screenshot(path=os.path.join(shots, "guide-havdala.png"), full_page=True)

    # the 39 melakhot
    go(pg, "#guide-shabbat-melakhot")
    check(len(pg.query_selector_all(".gd-mel")) == 39 and len(pg.query_selector_all(".gd-art [data-tg]")) == 39, "39 melakhot, 39 tiles")
    check(pg.eval_on_selector_all(".gd-grp", "l=>l.map(g=>g.querySelectorAll('.gd-mel').length).join()") == "11,13,9,6", "groups of 11, 13, 9, 6")
    pg.click('.melcard [data-act="guidecustom"][data-v="4"]'); pg.wait_for_timeout(100)
    vis = pg.eval_on_selector_all(".gd-mel", "l=>l.filter(e=>e.offsetParent).length")
    check(vis == 6, f"the Building and fire group alone ({vis})")
    pg.click('.melcard [data-act="guidecustom"][data-v="0"]'); pg.wait_for_timeout(100)
    m = pg.query_selector_all(".gd-mel")[6]; m.click(); pg.wait_for_timeout(100)
    check(pg.eval_on_selector_all(".gd-mel[open] .lc-src", "l=>l.length") >= 1, "a melakha opens with its sections")
    check(len(pg.query_selector_all(".gd-mel summary .gd-mi svg")) == 39 and pg.eval_on_selector_all(".gd-mel .gd-mi .gd-mv", "l=>l.filter(e=>e.children.length).length") == 39, "every melakha has its own picture")
    anim = pg.eval_on_selector(".gd-mel[open] .gd-big .gd-mv", "e=>getComputedStyle(e).animationName")
    still = pg.eval_on_selector(".gd-mel:not([open]) .gd-mi .gd-mv", "e=>getComputedStyle(e).animationName")
    check(anim.startswith("gm-") and still == "none", f"an opened melakha plays its animation ({anim}), closed ones stay still")
    check(wide(pg), "no overflow on the melakhot")
    pg.screenshot(path=os.path.join(shots, "guide-melakhot.png"))

    # the festivals: every rite's page, its steps, its berakhot, no overflow
    rites = pg.evaluate("PEARLS_GUIDES.GUIDES.slice(1).flatMap(g => g.rites.map(r => [g.id, r.id, r.steps.length, (r.bless||[]).length]))")
    badpage = []
    for gid, rid, ns, nb in rites:
        go(pg, f"#guide-{gid}-{rid}")
        if not (pg.query_selector(f".guidecard[data-rite='{rid}'] .gd-art svg") and len(pg.query_selector_all(".gd-steps li")) == ns
                and len(pg.query_selector_all(".lc-b")) == nb == 0 and "Sephardi" not in pg.inner_text(".guidecard") and wide(pg)): badpage.append(rid)
    check(len(rites) == 26 and badpage == [], f"twenty-six festival, fast, month and kashrut pages, each with its drawing and steps, no siddur texts or Sephardi notes, no overflow ({badpage})")
    go(pg, "#guide-pesah-seder")
    check(pg.eval_on_selector_all(".gd-steps li", "l=>l.map(e=>e.dataset.step).join()") == "kadesh,urhatz,karpas,yahatz,magid,rahtza,matza,maror,korekh,shulhan,tzafun,barekh,hallel,nirtza", "the Seder: Kadesh to Nirtza")
    pg.screenshot(path=os.path.join(shots, "guide-seder.png"), full_page=True)
    go(pg, "#guide-sukkot-lulav")
    pg.click('.gd-steps li[data-step="hold"] .gd-n'); pg.wait_for_timeout(100)
    check(pg.eval_on_selector(".gd-art [data-k='etrog']", "e=>e.dataset.s") == "flip", "lulav: the etrog held upside down")
    pg.click('.gd-steps li[data-step="shake"] .gd-n'); pg.wait_for_timeout(100)
    check(pg.eval_on_selector(".gd-art [data-k='bundle']", "e=>getComputedStyle(e).animationName") == "gd-shake", "lulav: the bundle shakes")
    pg.screenshot(path=os.path.join(shots, "guide-lulav.png"))
    go(pg, "#guide-awe-shofar")
    pg.click('.gd-steps li[data-step="tarat"] .gd-n'); pg.wait_for_timeout(100)
    check(pg.eval_on_selector(".gd-art [data-k='tr']", "e=>getComputedStyle(e).animationName") == "gd-go" and pg.eval_on_selector(".gd-art [data-k='sh']", "e=>e.dataset.s") == "dim",
          "shofar: tarat sounds teki'a and teru'a, shevarim dimmed")
    check("lishmo’a kol shofar" in pg.inner_text(".gd-steps"), "shofar: the step names lishmo’a kol shofar")
    pg.screenshot(path=os.path.join(shots, "guide-shofar.png"), full_page=True)
    go(pg, "#guide-purim-megilla")
    check("three berakhot" in pg.inner_text(".gd-steps") and pg.query_selector(".lc-b") is None, "Megilla: the three berakhot named in the steps")
    go(pg, "#guide-kashrut-meatmilk")
    pg.click('.gd-steps li[data-step="wait"] .gd-n'); pg.wait_for_timeout(100)
    check(pg.eval_on_selector(".gd-art [data-k='clock']", "e=>e.dataset.s") == "on" and "Six hours" in pg.inner_text(".guidecard .lc-cap"), "meat and milk: the six hours")
    check(pg.query_selector(".lc-ovadia") is None, "meat and milk: no Rav Ovadia note")
    go(pg, "#guide-kashrut-tevila")
    pg.click('.gd-steps li[data-step="dip"] .gd-n'); pg.wait_for_timeout(100)
    check(pg.eval_on_selector(".gd-art [data-k='pot']", "e=>e.dataset.s") == "dip" and "al tevilat kelim" in pg.inner_text(".gd-steps"), "tevilat kelim: into the mikveh, al tevilat kelim")
    pg.screenshot(path=os.path.join(shots, "guide-tevila.png"), full_page=True)
    go(pg, "#guide-kashrut-halla")
    check("Edot" not in pg.inner_text(".guidecard") and pg.query_selector(".lc-src[data-id='17-11'][data-sec='6']") is not None, "ḥalla: no Edot Ha-mizraḥ wording, the measure linked")
    pg.screenshot(path=os.path.join(shots, "guide-halla.png"), full_page=True)
    go(pg, "#guide-shavuot-tikkun")
    check(pg.query_selector(".lc-ovadia") is None and pg.query_selector(".lc-src[data-id='12-13'][data-sec='11']") is not None, "Shavu'ot: the Ten Commandments, no Rav Ovadia note")
    go(pg, "#guide-fasts-tishabeav")
    pg.click('.gd-steps li[data-step="eikha"] .gd-n'); pg.wait_for_timeout(100)
    check(pg.eval_on_selector(".gd-art [data-k='eikha']", "e=>e.dataset.s") == "on" and pg.eval_on_selector(".gd-art [data-k='lamp']", "e=>e.dataset.s") == "dim", "Tish'a B'Av: Eikha by a dimmed light")
    pg.screenshot(path=os.path.join(shots, "guide-tishabeav.png"), full_page=True)
    go(pg, "#guide-hodesh-levana")
    check(pg.query_selector(".lc-he") is None and pg.query_selector(".lc-src[data-id='05-01'][data-sec='17']") is not None, "the moon: no siddur text, seeing it clearly linked")
    go(pg, "#guide-tubishvat-fruits")
    pg.click('.gd-steps li[data-step="seven"] .gd-n'); pg.wait_for_timeout(100)
    check(pg.eval_on_selector(".gd-art [data-k='olive']", "e=>e.dataset.s") == "up" and "seven species" in pg.inner_text(".gd-steps"), "Tu bi-Shvat: the olive first, the seven species")
    pg.screenshot(path=os.path.join(shots, "guide-fruits.png"), full_page=True)
    for ch, rid in [("04-16", "seder"), ("13-05", "lulav"), ("15-04", "shofar"), ("12-08", "eruv"), ("17-26", "meatmilk"), ("17-31", "tevila"), ("12-13", "tikkun"), ("05-10", "tishabeav"), ("05-01", "roshhodesh")]:
        go(pg, f"#ch-{ch}"); pg.wait_for_timeout(200)
        check(pg.query_selector(f"details.guidefold .guidecard[data-rite='{rid}']") is not None, f"chapter {ch} folds in the {rid} guide")

    # the chapter folds, and a section link from inside one
    for ch, rid in [("01-04", "candles"), ("01-06", "kiddush"), ("01-08", "havdala"), ("01-09", "melakhot")]:
        go(pg, f"#ch-{ch}"); pg.wait_for_timeout(200)
        check(pg.query_selector(f"details.guidefold .guidecard[data-rite='{rid}']") is not None, f"chapter {ch} folds in the {rid} guide")
    go(pg, "#ch-01-08"); pg.wait_for_timeout(400)
    pg.click("details.guidefold > summary"); pg.wait_for_timeout(100)
    pg.click('details.guidefold li[data-step="spice"] .lc-src[data-id="01-08"][data-sec="5"]'); pg.wait_for_timeout(2500)
    check(pg.evaluate("Math.abs(document.getElementById('sec-5').getBoundingClientRect().top) < 300"), "a section link in the fold scrolls to that section")

    # the switch: off hides the shelf, the folds and the Ḥanuka card; on brings them back
    go(pg, ""); pg.wait_for_timeout(200)
    pg.evaluate("document.querySelector('[data-act=\"spelling\"]').click()"); pg.wait_for_timeout(200)
    pg.click("[data-sg=more] > summary"); pg.click("[data-guides]"); pg.click("[data-ok]"); pg.wait_for_timeout(250)
    check(pg.query_selector(".gtile") is None, "off: no guides on Home")
    go(pg, "#ch-01-06"); pg.wait_for_timeout(200)
    check(pg.query_selector("details.guidefold") is None, "off: no fold in the chapter")
    go(pg, "#guides")
    check(pg.query_selector('[data-act="guideson"]') is not None and pg.query_selector(".gtile") is None, "off: #guides says they're off")
    pg.close()
    pg = page()
    onboard(pg, "?preview=hanuka&night=2")
    pg.evaluate("document.querySelector('[data-act=\"spelling\"]').click()"); pg.wait_for_timeout(200)
    pg.click("[data-sg=more] > summary"); pg.click("[data-guides]"); pg.click("[data-ok]"); pg.wait_for_timeout(250)
    check(pg.query_selector(".poster a.poster-tap") is None and pg.query_selector(".poster .poster-art") is not None, "off: the Ḥanuka poster is not a link")
    go(pg, "#light")
    check(pg.query_selector(".lightcard") is None and pg.query_selector('[data-act="guideson"]') is not None, "off: #light says they're off")
    pg.click('[data-act="guideson"]'); pg.wait_for_timeout(200)
    check(pg.query_selector(".lightcard") is not None, "turning them on again brings the card back")
    pg.close()

    # reduced motion: no Show me, the drawing at its last step
    pg = page("reduce")
    onboard(pg); go(pg, "#guide-shabbat-havdala")
    check(pg.query_selector(".guidecard .lc-play") is None, "reduced motion: no Show me")
    check(pg.eval_on_selector(".gd-art [data-k='flame']", "e=>e.dataset.s") == "on", "reduced motion: the drawing shows the finished rite")
    go(pg, "#guide-sukkot-lulav")
    check(pg.eval_on_selector(".gd-art [data-k='bundle']", "e=>getComputedStyle(e).animationName") == "none", "reduced motion: the lulav does not shake")
    go(pg, "#guide-shabbat-melakhot"); pg.query_selector_all(".gd-mel")[0].click(); pg.wait_for_timeout(100)
    check(pg.eval_on_selector(".gd-mel[open] .gd-big .gd-mv", "e=>getComputedStyle(e).animationName") == "none", "reduced motion: an opened melakha's picture stays still")
    pg.close()
    b.close()

print("errors:", "; ".join(errors) if errors else "none")
total = ok + len(fails)
print(f"guides: {ok}/{total}")
