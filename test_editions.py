"""Editions (src/editions.json, www/editions.js; the rules are in CLAUDE.md "Editions"): the Hebrew is the original, each
translation has its own sections, and a section number is never carried from one edition to another. Reads the chapters
Har Bracha divides differently in Hebrew, English, Spanish and Portuguese, and checks titles, the Hebrew beside a section,
links back, recordings and switching language. ph.yhb.org.il is answered from work/he-en. Must end "editions: N/N"."""
import glob, json, os, re, sys, urllib.parse
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); url = "file://" + os.path.join(here, "www", "index.html")
rd = lambda *p: json.load(open(os.path.join(here, *p)))
ok = total = 0
def check(name, cond):
    global ok, total; total += 1; ok += bool(cond); print(("  ok   " if cond else "  FAIL ") + name, flush=True)

# ---- the data: every entry of the map fits both editions
ED = json.loads(re.search(r"PEARLS_ED\s*=\s*(\{.*\})", open(os.path.join(here, "www", "editions.js")).read(), re.S).group(1))
bad = []
for cid, langs in ED["map"].items():
    n_he = len(ED["he"].get(cid) or (rd("work", "he-en", cid + ".json") if os.path.exists(os.path.join(here, "work", "he-en", cid + ".json")) else rd("work", "he", cid + ".json"))["sections"])
    for l, m in langs.items():
        if not m: continue
        n = len(rd("src", "en", cid + ".json")) if l == "en" else len(m)   # the other languages: next check
        flat = [x for e in m for x in (e if isinstance(e, list) else [e])]
        if len(m) != n or min(flat) < 1 or max(flat) > n_he: bad.append((cid, l))
check("every entry covers its edition's sections and points inside the Hebrew", ED["map"] and not bad)
idx = json.loads(re.search(r"PH_XL\s*=\s*(\{.*\})", open(os.path.join(here, "www", "xl", "index.js")).read(), re.S).group(1))["ch"]
check("the Spanish and French lists are as long as the map says", all(len(m) == len(idx[c][l]["s"]) for c, ls in ED["map"].items() for l, m in ls.items() if m and l != "en"))
short = []
for l in ("es", "fr"):   # official chapters ship every section Har Bracha publishes
    for c, x in idx.items():
        if not (l in x and x[l].get("o")): continue
        posts = [p for p in rd("src", l, c + ".json")["posts"] if len(re.sub(r"<[^>]+>|\s", "", p["content"]["rendered"])) > 40]
        if len(x[l]["s"]) < len(posts) - 1: short.append((l, c))   # an introduction (page 00) isn't a section
check("no official translation is cut short", not short)

def posts(slugs):
    out = []
    for cid in {s[:5] for s in slugs}:
        f = next((p for p in (os.path.join(here, "work", d, cid + ".json") for d in ("he-en", "he")) if os.path.exists(p)), None)
        for s in (rd(f)["sections"] if f else []):
            if s["slug"] in slugs and not (cid == "02-22" and s["slug"] > "02-22-03"):   # the site has three sections of it now
                out.append({"slug": s["slug"], "link": f"https://ph.yhb.org.il/{s['slug']}/", "title": {"rendered": s["title_he"]}, "content": {"rendered": s["body_he"]}})
    return out
HE = {c: rd("work", "he-en", c + ".json")["sections"] for c in ("05-14", "05-08", "03-03")}
errors, audio = [], []
with sync_playwright() as p:
    exe = glob.glob("/opt/pw-browsers/chromium-*/chrome-linux64/chrome")
    b = p.chromium.launch(**({"executable_path": exe[0]} if exe else {}), args=["--allow-file-access-from-files"])
    def route(r):
        u = r.request.url
        if not u.startswith("http"): return r.continue_()
        if u.endswith(".mp3") or ".mp3?" in u: audio.append(u); return r.abort()
        q = urllib.parse.parse_qs(urllib.parse.urlparse(u).query)
        if "wp-json" in u and "slug" in q: return r.fulfill(status=200, headers={"access-control-allow-origin": "*"}, content_type="application/json", body=json.dumps(posts(set(q["slug"][0].split(",")))))
        return r.abort()
    def page(cid, **prefs):
        global pg
        audio.clear()
        ctx = b.new_context(viewport={"width": 390, "height": 844}); ctx.route("**/*", route)
        ctx.add_init_script("if(!localStorage['pearls:onb']){localStorage['pearls:onb']='1';localStorage['pearls:interests']='[\"shabbat\"]';localStorage['pearls:prefs']=%s}" % json.dumps(json.dumps({"secView": "all", **prefs})))
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.goto(url + "#ch-" + cid); pg.wait_for_selector("#sec-1", timeout=8000); pg.wait_for_timeout(700)
        return pg
    secs = lambda: pg.evaluate("document.querySelectorAll('#reader section[id^=sec-]').length")
    text = lambda s: (pg.eval_on_selector(s, "e => e.textContent") if pg.query_selector(s) else "")
    def switch(lang):
        pg.evaluate("document.querySelector('.dialog [data-x]')?.click()"); pg.evaluate("document.querySelector('.langfab, [data-act=langsheet]').click()"); pg.wait_for_timeout(250)
        pg.click(f'.langbar [data-act="setread"][data-v="{lang}"]'); pg.wait_for_timeout(900)
        pg.evaluate("document.querySelector('.dialog [data-x]')?.click()"); pg.wait_for_timeout(200)
    words = lambda h: re.sub(r"<sup.*?</sup>|<[^>]+>", "", h).split()
    lead = lambda s: " ".join(words(s["body_he"])[1:4])

    # Zemanim 14: the English and Spanish leave out the Hebrew's first three sections
    page("05-14", read="es")
    check("Spanish reader: Har Bracha's own ten sections", secs() == 10)
    pg.evaluate("document.querySelector('#sec-1 [data-act=hebsec], #sec-1 [data-heb]').click()"); pg.wait_for_timeout(700)
    check("Hebrew under section 1 is the Hebrew's section 4, which it translates", lead(HE["05-14"][3]) in re.sub(r"\s+", " ", text("#sec-1")))
    page("05-14", read="he")
    toc = text(".toc")
    check("Hebrew reader: all thirteen Hebrew sections, with the Hebrew's titles", secs() == 13 and "ראש השנה" in toc and "ארבע פרשיות" in toc)
    check("... and their Hebrew text, no English", lead(HE["05-14"][0]) in re.sub(r"\s+", " ", text("#sec-1")) and not pg.query_selector("#reader .en-body"))
    check("... each linked to its own page", "05-14-05" in pg.eval_on_selector("#sec-5", "e => e.innerHTML"))
    pg.evaluate("document.querySelector('#sec-5 [data-act=playsec]').click()"); pg.wait_for_timeout(500)
    check("Listen from Hebrew section 5 plays the Hebrew recording of it", any("05-14-05" in u for u in audio))
    page("05-14", read="en")
    pg.evaluate("document.querySelector('#sec-2').scrollIntoView()"); pg.wait_for_timeout(400); switch("he"); pg.wait_for_timeout(700)
    y = pg.evaluate("document.querySelector('#sec-5').getBoundingClientRect().top")
    y2 = pg.evaluate("document.querySelector('#sec-6').getBoundingClientRect().top")
    check("switching from English section 2 to Hebrew lands on the same passage, Hebrew section 5", secs() == 13 and y < 420 and y2 > 0)

    # Zemanim 8: the Hebrew's fifth section is page 6
    page("05-08", read="he")
    check("Hebrew section 5 of Zemanim 8 links to page 06", "05-08-06" in pg.eval_on_selector("#sec-5", "e => e.innerHTML"))
    pg.evaluate("document.querySelector('#sec-5 [data-act=playsec]').click()"); pg.wait_for_timeout(500)
    check("... and plays recording 06: this chapter's recordings follow the earlier Hebrew, as the English does", any("05-08-06" in u for u in audio) and not any("05-08-05" in u for u in audio))
    check("... and knows all 23 recordings, though the Hebrew has 20 sections now", pg.evaluate("[PEARLS.P.ed, PEARLS.P.part]") == ["rec", 5] and pg.evaluate("PEARLS_ED.rec['05-08']") == 23)
    pg.evaluate("document.querySelector('#sec-8 [data-act=playsec]').click()"); pg.wait_for_timeout(500)   # Haircuts: page 10, recording 10
    check("... section 8 (Haircuts) plays recording 10", any("05-08-10" in u for u in audio))
    page("05-02", read="he")
    pg.evaluate("document.querySelector('#sec-8 [data-act=playsec]').click()"); pg.wait_for_timeout(500)
    check("Zemanim 2, Hebrew section 8: the recording that starts it (09), not 08", any("05-02-09" in u for u in audio) and not any("05-02-08" in u for u in audio))

    # Women's Prayer 3: the same count of sections as the Hebrew, in another order
    page("03-03", read="both", pair="en")
    pg.wait_for_timeout(600)
    check("Both: English section 3 has the Hebrew's section 5 beside it", lead(HE["03-03"][4]) in re.sub(r"\s+", " ", text("#sec-3")))
    page("03-03", read="he")
    check("Hebrew titles in the Hebrew's order", re.sub(r"^\S+\s*[–-]\s*", "", HE["03-03"][2]["title_he"])[:12] in text(".toc a:nth-of-type(3), .toc li:nth-of-type(3)") or
          pg.evaluate("(a) => { const t = document.querySelector('.toc').textContent; return t.indexOf(a[0]) >= 0 && t.indexOf(a[0]) < t.indexOf(a[1]); }", [re.sub(r"^\S+\s*[–-]\s*", "", HE["03-03"][i]["title_he"])[:12] for i in (2, 4)]))

    # Pesach 11: Har Bracha's Spanish has more sections than the Hebrew
    page("04-11", read="es")
    check("Spanish Pesach 11: all sixteen of Har Bracha's sections", secs() == 16 and bool(pg.query_selector("#reader .aibanner.official")))

    # Prayer 22: rewritten in Hebrew since every translation was made
    page("02-22", read="pt")
    pg.evaluate("document.querySelector('#sec-5 [data-act=hebsec], #sec-5 [data-heb]').click()"); pg.wait_for_timeout(700)
    check("Prayer 22: the new Hebrew is not set beside the old translation, and the page says why", "reescreveu" in text("#sec-5") or "reescreveu" in text("#reader"))
    page("02-22", read="he")
    check("... and a Hebrew reader gets the three new sections", secs() == 3)

    # an introduction Har Bracha puts before section 1
    page("03-15", read="es")
    check("an introduction before section 1 is shown", len(text("#reader .chintro")) > 40)

    # nobody hears English unasked
    def heard():
        pg.evaluate("document.querySelector('[data-act=playch]').click()"); pg.wait_for_timeout(600)
        return text(".dialog"), list(audio)
    page("03-01", read="he")
    d, a = heard()
    check("Hebrew reader, no Hebrew recording: asked before English plays", ("באנגלית" in d or "English" in d) and not a)
    pg.click(".dialog [data-en]"); pg.wait_for_timeout(600)
    check("... and English plays once it is chosen", pg.evaluate("PEARLS.P.lang") == "tts" and pg.evaluate("PEARLS.state.prefs.listenEn.he") is True and not pg.query_selector(".dialog"))
    page("01-06", read="es", aiVoice=False)
    d, a = heard()
    check("Spanish reader with the AI voice off: asked first", "inglés" in d and not a)
    page("01-06", read="en")
    d, a = heard()
    check("English reader: plays at once, no question", not d and any("01-06" in u for u in a))
    # a chapter that is only in Hebrew so far (volume 22): said on the page, and asked before the Hebrew is shown or played
    for l, word in (("en", "translated into English"), ("es", "español")):
        page("01-06", read=l); pg.evaluate("location.hash='#ch-22-01'"); pg.wait_for_selector("#reader .xlask", timeout=8000); pg.wait_for_timeout(300)
        check(f"only in Hebrew, {l} reader: the page says so and shows no Hebrew unasked", word in text("#reader .xlask") and not pg.query_selector("#sec-1"))
        d, a = heard()
        check("... Listen asks first", bool(pg.query_selector(".dialog [data-he]")) and not a)
        pg.click(".dialog [data-he]"); pg.wait_for_timeout(500)
        check("... and plays the Hebrew recording once chosen", any("22-01-01" in u for u in audio))
    pg.click("#reader .xlask [data-standin='he'], #reader .xlask button"); pg.wait_for_selector("#sec-1", timeout=8000)
    check("... and Read in Hebrew opens all 16 sections", secs() == 16)
    check("a Hebrew-only chapter is never recommended to a reader of another language, and is to a Hebrew reader",
          pg.evaluate("""() => { const of = l => { PEARLS.state.prefs.read = l; return PEARLS.recommend(400).some(x => (x.t || x).id.startsWith('22-')); }; const r = [of('es'), of('he')]; PEARLS.state.prefs.read = 'es'; return !r[0] && r[1]; }"""))
    # a chapter Har Bracha took off its site keeps our translation and points at the newer book
    page("06-03", read="es")
    nv = lambda: pg.evaluate("[...document.querySelectorAll('.newver')].map(e => [e.innerText, [...e.querySelectorAll('a')].map(a => a.getAttribute('href'))])")
    check("a rewritten chapter still opens in the older version", secs() == 21)
    check("... with the new version highlighted, linked and said to be only in Hebrew", len(nv()) == 1 and nv()[0][1] == ["#ch-22-09", "#ch-22-10"] and "Estás leyendo la versión anterior" in nv()[0][0] and "solo en hebreo" in nv()[0][0])
    check("... and no link to a page Har Bracha took down", not pg.query_selector("a[href*='ph.yhb.org.il/06-']"))
    page("06-07", read="es")
    check("a chapter with no newer version says only that it was taken off the site", "retiró este capítulo" in text(".aiflag") and not nv())
    pg.evaluate("location.hash='#ch-22-09'"); pg.wait_for_selector(".newver a[href='#ch-06-03']", timeout=8000)
    check("the new version, not translated yet, offers the older one in the reader's language", len(nv()) == 1 and nv()[0][1] == ["#ch-06-03"])
    page("06-03", read="he")
    check("a Hebrew reader is sent to the new version, which is not called Hebrew only", len(nv()) == 1 and "בינתיים" not in nv()[0][0])
    check("every rewritten chapter names real chapters of the newer book", pg.evaluate("Object.entries(PH_TAKEN_DOWN).every(([k, v]) => PEARLS.BYID[k] && v.every(x => PEARLS.BYID[x]))"))
    page("06-03", read="es"); pg.evaluate("location.hash='#home'"); pg.wait_for_selector(".newver.home", timeout=8000)
    check("Home tells readers about the new version", "solo en hebreo" in nv()[0][0] and nv()[0][1] == ["#vol-22"])
    pg.click(".newver .nv-x"); pg.evaluate("location.hash='#books'"); pg.wait_for_timeout(400); pg.evaluate("location.hash='#home'"); pg.wait_for_timeout(600)
    check("... until the reader closes it", not nv())
    # an "only in Hebrew" filter chosen in another language hides nothing once the reader changes to Portuguese
    pg.evaluate("PEARLS.state.prefs.searchKind='he'; PEARLS.state.prefs.booksKind='he'; PEARLS.setLang('pt').then(() => { location.hash='#books' })"); pg.wait_for_timeout(1500)
    check("Portuguese: Books shows every book, even with an old Hebrew-only filter", pg.evaluate("document.querySelectorAll('.volgrid > *').length") >= 20)
    pg.evaluate("location.hash='#search'"); pg.wait_for_selector("#q"); pg.fill("#q", "velas de shabat"); pg.wait_for_timeout(2500)
    check("Portuguese: Search finds chapters", pg.evaluate("document.querySelectorAll('#results .trk').length") > 0)
    b.close()
errors = sorted(set(errors))
check(f"no script errors {errors[:3] if errors else ''}", not errors)
print(f"editions: {ok}/{total}"); sys.exit(ok != total)
