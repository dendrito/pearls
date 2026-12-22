"""Har Bracha's conditions (8 Dec 2026), as the app ships by default (window.PEARLS_HB not set):
1. credit and a link back to the matching ph.yhb.org.il page wherever their text or recordings appear;
2. their text exactly as published (no respelling, no ĥ shown as ḥ, no footnote mending, Zemanim from their site),
   and none of our own halakhic content (guides, How to light);
3. printing limited to a section or a few sections, and one chapter's recordings kept on the device at a time.
Offline, with a stand-in for the Android bridge. Must end "har bracha: N/N"."""
import json, os, re
from playwright.sync_api import sync_playwright

here = os.path.dirname(os.path.abspath(__file__))
url = "file://" + os.path.join(here, "www", "index.html")
ok, fails, errors = 0, [], []
def check(cond, name, info=""):
    global ok
    if cond: ok += 1
    else: fails.append(name); print("FAIL:", name, info)

src_0103 = json.load(open(os.path.join(here, "src", "en", "01-03.json")))
het_word = re.search(r"\w*ĥ\w*", src_0103[0]["content"]["rendered"]).group()   # a word Har Bracha spells with ĥ

MOCK = """(() => {
  const S = { files: {}, active: {}, text: {} }; window.__mock = S; window.__removed = [];
  window.PearlsNative = {
    info: () => JSON.stringify({ ok: true, dir: "file:///dl/", free: 5e9, online: true, metered: false }),
    enqueue(json) { let n = 0; for (const j of JSON.parse(json)) { if (S.files[j.name]) continue; S.files[j.name] = 2e6; n++; } return n; },
    status: () => JSON.stringify({ active: [], finished: [], failed: [] }),
    list: () => JSON.stringify(Object.entries(S.files).map(([n, s]) => ({ n, s }))),
    remove(json) { let k = 0; for (const n of JSON.parse(json)) { if (S.files[n]) { delete S.files[n]; k++; } window.__removed.push(n); } return k; },
    cancelAll() {}, readText: k => S.text[k] || null, writeText(k, v) { S.text[k] = v; return true; },
    textList: () => "[]", clearText: () => 0, setBars() {}, mediaState() {}
  };
})();"""

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", args=["--allow-file-access-from-files"])
    def page(native=False, hb=None):
        pg = b.new_page(viewport={"width": 390, "height": 844})
        if native: pg.add_init_script(MOCK)
        if hb: pg.add_init_script("window.PEARLS_HB = " + json.dumps(hb))
        pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.route("**/*", lambda r: r.abort() if r.request.url.startswith("http") else r.continue_())
        pg.goto(url); pg.wait_for_timeout(300)
        if pg.query_selector("#onbGo"):
            for tag in ["shabbat", "kiddush"]: pg.click(f'#onbChips [data-tag="{tag}"]')
            pg.click("#onbGo"); pg.wait_for_timeout(300)
        return pg
    def go(pg, h): pg.evaluate(f"location.hash = '{h}'"); pg.wait_for_timeout(500)

    pg = page()
    hb = pg.evaluate("window.PEARLS_HB")
    check(hb == {"asPublished": True, "spelling": False, "ownHalakha": False, "print": "off", "downloads": "off"}, "the defaults are Har Bracha's terms", hb)

    # 1 + 2: an official chapter, as published, credited and linked
    go(pg, "#ch-01-03")
    txt = pg.inner_text("#view")
    check(het_word in txt, f"official text keeps Har Bracha's ĥ ({het_word})")
    check(het_word.replace("ĥ", "ḥ") not in txt, "ĥ is not shown as ḥ")
    check(src_0103[0]["title"]["rendered"].split(". ", 1)[-1] in txt, "section title as published")
    cr = pg.query_selector("#view .phcredit a")
    check(cr is not None and cr.get_attribute("href") == "https://ph.yhb.org.il/en/01-03-01/", "chapter credit links to its page on ph.yhb.org.il",
          cr and cr.get_attribute("href"))
    credit = pg.inner_text("#view .phcredit") if cr else ""
    check("Rabbi Eliezer Melamed" in credit and "Yeshivat Har Bracha" in credit and "Peninei Halakha" in credit, "the credit names the book, the author and the yeshiva")
    secl = pg.eval_on_selector_all("#view a.tool[href*='ph.yhb.org.il']", "l => l.map(a => a.getAttribute('href'))")
    check(len(secl) >= 2 and "https://ph.yhb.org.il/en/01-03-02/" in secl, "every section links to its own page", secl[:3])
    foot = pg.inner_text("#view .foot") if pg.query_selector("#view .foot") else ""
    check("CC BY 4.0" in foot and "ph.yhb.org.il/en/01-03" in foot, "the chapter foot has the licence and the link", foot[:160])
    check(not pg.query_selector("#view [data-act='spelling']") and "Neo-Classic" not in txt, "no spelling chip on an official chapter")
    go(pg, "#spelling")
    check("Neo-Classic" not in pg.inner_text("#view"), "the spelling page is off")

    # Zemanim from ph.yhb.org.il, not Sefaria
    go(pg, "#ch-05-01")
    z = pg.inner_text("#view")
    check("Sefaria" not in pg.inner_text("#view .foot") and "ph.yhb.org.il/en/05-01" in pg.inner_text("#view .foot"), "Zemanim names ph.yhb.org.il, not Sefaria")
    check("Ĥodesh" in z or "Chodesh" in z, "Zemanim shows Har Bracha's own text (their spelling)")

    # Pearls' own labels spell ח as the book beside them does: ĥ (Shabbat, Women's Prayer, Zemanim 8, 11-17), ch (Prayer,
    # Zemanim 1-7, 9, 10), ḥ elsewhere (docs/har-bracha-het-spelling.md)
    chips = lambda: pg.eval_on_selector_all("#view span.chip.chmeta", "l => l.map(e => e.textContent)")
    go(pg, "#ch-05-01"); check("Rosh Chodesh" in chips(), "a Zemanim 1 chip says Rosh Chodesh, as that chapter does", chips())
    go(pg, "#ch-05-14"); check("Rosh Ĥodesh" in chips(), "a Zemanim 14 chip says Rosh Ĥodesh, as that chapter does", chips())
    go(pg, "#ch-04-02"); check("Ḥametz" in chips(), "a Pesach chip says Ḥametz, as that book does", chips())
    names = pg.evaluate("(PEARLS.PRESETS || []).map(p => p.name)")
    check("Pesaḥ Countdown" in names, "the Pesach playlist is spelled as the book spells it", names)
    check(pg.evaluate("PEARLS.VOLS.find(v => v.book === '14').short") == "Simḥat Ha-bayit", "the short name of Simḥat Ha-bayit as Har Bracha spell it")
    check(pg.evaluate("PH_CAL.EVENTS.find(e => e.id === 'hanuka').name") == "Ĥanuka", "the calendar's Ĥanuka is spelled as Zemanim 11-13 spell it")

    # titles exactly as the site publishes them: their spelling may differ from the body (Chanukah here, Ĥanuka there)
    go(pg, "#ch-05-12")
    z = pg.inner_text("#view")
    check("Lighting the Chanukah Candles" in z and "Ĥanuka" in z, "a chapter title keeps its own spelling, the text its own (Zemanim 12)")
    go(pg, "#ch-04-08")
    z = pg.inner_text("#view")
    check("Laws of Kashrut on Pesaḥ" in z and "Pesaĥ Kashrut" not in z, "Pesach chapter titles are the site's current ones")
    st = pg.evaluate("PH_CATALOG.volumes.find(v => v.book === '05').chapters.find(c => c.n === 16).sectionTitles[3]")
    check(st == "Mishlo’aĥ Manot", "section titles keep the site's apostrophes", st)

    # 2: none of our own halakhic content
    go(pg, "")
    check(not pg.query_selector("#view .guideshelf, #view .lightcard"), "no guides or How to light on Home")
    for h in ("#guides", "#light", "#guide-shabbat-kiddush"):
        go(pg, h)
        check(not pg.query_selector("#view .lc-step, #view .lightcard, #view .guidecard"), f"{h} shows nothing of ours")
    go(pg, "#settings")
    gs = pg.query_selector("#view [data-guides]")
    check(gs is None or not gs.is_visible(), "no guides switch in Settings")
    check(pg.evaluate("PEARLS.SYNC === null && !document.querySelector('[data-sync]')"), "sync is off: no Sync in Settings, nothing sent")
    check(pg.evaluate("document.body.innerHTML.includes('halachayomit')") is False, "no Halacha Yomit link anywhere on the page")

    # 3: printing is off by default (Curió, 15 Dec): no Print anywhere
    go(pg, "#ch-01-03")
    check(not pg.query_selector("#view [data-act='print'], #view [data-act='printsec']") and "Print" not in pg.inner_text("#view .tools") if pg.query_selector("#view .tools") else not pg.query_selector("#view [data-act='print'], #view [data-act='printsec']"), "no Print button on a chapter or section")
    go(pg, "#settings")
    check("Print for Shabbat" not in pg.inner_text("#view") and not pg.query_selector("[data-act='printshabbat']"), "no Print in Settings or Home")
    pg = page(hb={"print": "limited"}); go(pg, "#ch-01-03")
    specs = pg.evaluate("PEARLS.printSpecs('ch', '01-03', 2).map(s => [s.key, s.secs && s.secs['01-03']])")
    check([s[0] for s in specs] == ["s1", "s2", "s3"] and specs[2][1] == [2, 3, 4], "print offers this section or a few from it", specs)
    check(pg.evaluate("PEARLS.printSpecs('vol', '01').length") == 0 and pg.evaluate("PEARLS.printSpecs('pl', 'x').length") == 0, "no whole book or playlist printing")
    doc = pg.evaluate("PEARLS.printGather({ ids: ['01-03'], title: 'x' }, { lang: 'en' }).then(d => d ? (d.chapters || d.parts || []).length : 0)")
    check(not doc, "a whole chapter is not printed", doc)
    sh = pg.evaluate("PEARLS.shabbatSpec()")
    check(all(sh["secs"].get(i) for i in sh["ids"]), "the Shabbat printout holds sections, never whole chapters", sh)
    pg.evaluate("localStorage.setItem('pearls.printLog', JSON.stringify([{at: Date.now() - 86400000, n: 11}]))")
    check(pg.evaluate("PEARLS.printSpecs('ch', '01-03', 2).length") == 1, "11 of 12 sections used this week: one section left to print")
    pg.evaluate("localStorage.setItem('pearls.printLog', JSON.stringify([{at: Date.now() - 86400000, n: 12}]))")
    check(pg.evaluate("PEARLS.printSpecs('ch', '01-03', 2).length") == 0, "12 sections used this week: nothing more to print")
    pg.evaluate("localStorage.setItem('pearls.printLog', JSON.stringify([{at: Date.now() - 8 * 86400000, n: 12}]))")
    check(pg.evaluate("PEARLS.printSpecs('ch', '01-03', 2).length") == 3, "a week later printing opens again")
    pg.evaluate("localStorage.removeItem('pearls.printLog')")

    # 3: downloads are off by default (Curió, 14 Dec); "one" keeps one chapter at a time
    pg = page(native=True)
    check(pg.evaluate("PEARLS.downloadTrack(PEARLS.BYID['01-01'])") is False and not pg.evaluate("Object.keys(PEARLS.DL.idx)"), "audio downloads are off by default")
    go(pg, "#downloads"); d = pg.inner_text("#view")
    check("aren't downloaded" in d and "shop.yhb.org.il" in pg.inner_html("#view"), "Downloads says the recordings stream and links the shop")
    pg = page(native=True, hb={"downloads": "one"})
    check(pg.evaluate("PEARLS.downloadTrack(PEARLS.BYID['01-01'], { auto: true })") is False, "no smart (automatic) downloads")
    pg.evaluate("PEARLS.downloadTrack(PEARLS.BYID['01-01'])")
    check(list(pg.evaluate("Object.keys(PEARLS.DL.idx)")) == ["01-01"], "a chapter can be kept for offline")
    pg.evaluate("PEARLS.downloadTrack(PEARLS.BYID['01-02'])"); pg.wait_for_timeout(200)
    idx = pg.evaluate("Object.keys(PEARLS.DL.idx)")
    files = pg.evaluate("Object.keys(__mock.files)")
    check(idx == ["01-02"], "downloading another chapter replaces it", idx)
    check(files and all(f.startswith("01-02-") for f in files), "the previous chapter's files are removed", files[:3])
    go(pg, "#downloads")
    d = pg.inner_text("#view")
    check("listening offline" in d.lower() and "smart downloads" not in d.lower() and "shop.yhb.org.il" in pg.inner_html("#view"), "Downloads explains the one-chapter rule and links the shop")

    # 1 on the screens added 16-17 Dec: the Read page's kept sentences, car mode and the export file
    pg = page()
    pg.evaluate("""() => { PEARLS.state.pearls['01-03:1'] = { at: Date.now(), how: 'read', s: 'In the Torah, night precedes day for all matters.', k: 'o' };
      PEARLS.state.pearls['06-01:2'] = { at: Date.now(), how: 'heard', s: 'A sentence kept from an AI chapter.', k: 'a' }; }""")
    go(pg, "#read")
    cites = pg.evaluate("[...document.querySelectorAll('#view .readitem')].map(e => { const c = e.querySelector('.sp-cite'); return c ? [c.innerText, c.querySelector('a').href] : null; })")
    check(len(cites) == 2 and all(c and "Yeshivat Har Bracha" in c[0] and "Melamed" in c[0] for c in cites), "the Read page credits every kept sentence", cites)
    check(sorted(c[1] for c in cites) == ["https://ph.yhb.org.il/", "https://ph.yhb.org.il/en/01-03-01/"], "each kept sentence links its section on ph.yhb.org.il (the site itself where Har Bracha took the page down)", cites)
    check(["AI translation" in c[0].replace("AI TRANSLATION", "AI translation") for c in sorted(cites, key=lambda c: c[1])] == [True, False], "a sentence from an AI chapter is labelled AI, an official one is not", cites)
    ex = pg.evaluate("PEARLS.exportDoc()")
    check("Yeshivat Har Bracha" in ex.get("credit", "") and all("Yeshivat Har Bracha" in p.get("from", "") and "ph.yhb.org.il" in p["from"] for p in ex["pearls"].values()), "the export file credits each kept sentence", ex.get("pearls"))
    check("(AI translation)" in ex["pearls"]["06-01:2"]["from"] and "AI" not in ex["pearls"]["01-03:1"]["from"], "the export file marks the AI sentence")
    import io, wave
    buf = io.BytesIO(); w = wave.open(buf, "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(8000); w.writeframes(b"\x00\x08" * 8000 * 20); w.close()
    pg.route("**/*.mp3", lambda r: r.fulfill(status=200, body=buf.getvalue(), headers={"content-type": "audio/wav", "access-control-allow-origin": "*", "accept-ranges": "bytes"}))
    go(pg, "#ch-01-03")
    pg.click("#view [data-act='playch']")
    for _ in range(20):
        pg.wait_for_timeout(150); pg.evaluate("PEARLS.carMode(true)")
        if pg.query_selector("#carmode"): break
    car = pg.evaluate("(() => { const c = document.querySelector('#carmode .car-f'); return c ? [c.innerText, c.querySelector('a').href] : null; })()")
    check(car and "Yeshivat Har Bracha" in car[0] and "Melamed" in car[0] and car[1].startswith("https://ph.yhb.org.il/") and car[1].endswith("01-03-01/"), "car mode credits the recording and links back", car)
    pg.evaluate("PEARLS.carMode(false)")

    b.close()

if errors: print("errors:", errors[:5])
total = ok + len(fails)
print(f"har bracha: {ok}/{total}" + ("" if not errors else " (page errors)"))
