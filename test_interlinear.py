"""Word by word (the second site, PEARLS_EDITION "study"; www/interlinear.js): the Language bar offers Transliteration
and Translation, each Hebrew word gets its line(s) underneath from il/BB-CC.js, the section is labelled AI translation,
the Hebrew text itself is unchanged, and turning both off puts the page back exactly as it was. The main edition shows
none of it. Offline, like test_app.py, with a stand-in www/il/21-01.js (removed afterwards).
Must end "interlinear: N/N"."""
import json, os, re
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__))
url = "file://" + os.path.join(here, "www", "index.html")
FIX = os.path.join(here, "www", "il", "21-01.js"); made_dir = not os.path.isdir(os.path.dirname(FIX)); KEEP = FIX + ".keep"
if os.path.exists(FIX): os.replace(FIX, KEEP)
os.makedirs(os.path.dirname(FIX), exist_ok=True)
he = json.load(open(os.path.join(here, "work", "he", "21-01.json"), encoding="utf8"))
POINTS = re.compile("[֑-ֽֿ-ׇ]")
body = re.sub("<[^>]+>", " ", he["sections"][0]["body_he"])
forms = []
for w in re.findall("[א-ת֑-ֽֿ-ׇ]+", body):
    f = POINTS.sub("", w)
    if f not in forms: forms.append(f)
    if len(forms) == 6: break
open(FIX, "w", encoding="utf8").write("PEARLS_IL.put(%s, %s);\n" % (json.dumps("21-01"), json.dumps(
    {"1": {f: [f"tr{i}", f"gloss{i}", "", "", ""] for i, f in enumerate(forms)}}, ensure_ascii=False)))
# the Hebrew of a chapter comes from ph.yhb.org.il: a stand-in answers with the chapter's own Hebrew from work/he
POSTS = json.dumps([{"slug": x["slug"], "link": x.get("link", ""), "title": {"rendered": x["title_he"]}, "content": {"rendered": x["body_he"]}}
    for x in he["sections"]], ensure_ascii=False)
def net(r):
    u = r.request.url
    if u.startswith("https://ph.yhb.org.il/wp-json/"): return r.fulfill(status=200, content_type="application/json", body=POSTS)
    return r.abort() if u.startswith("http") else r.continue_()
ok, fails, errors = 0, [], []
def check(name, cond):
    global ok
    if cond: ok += 1
    else: fails.append(name)
    print(("  ok   " if cond else "  FAIL ") + name)
try:
  with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", args=["--allow-file-access-from-files"])
    def page(edition):
        pg = b.new_page(viewport={"width": 390, "height": 844})
        pg.on("pageerror", lambda e: errors.append(str(e)))
        if edition: pg.add_init_script(f"window.PEARLS_EDITION = {json.dumps(edition)};")
        pg.route("**/*", net)
        pg.goto(url); pg.wait_for_timeout(400)
        if pg.query_selector("#onbGo"): pg.click('#onbChips [data-tag="shabbat"]'); pg.click("#onbGo"); pg.wait_for_timeout(300)
        return pg
    def sheet(pg):
        x = pg.query_selector('.dialog [data-x]')
        if x: x.click(); pg.wait_for_timeout(200)
        pg.click('[data-act="langsheet"]'); pg.wait_for_timeout(250)

    main = page(None)
    main.goto(url + "#ch-21-01"); main.wait_for_timeout(600); sheet(main)
    check("main site: no word-by-word switch", not main.query_selector('[data-act="iltog"]'))
    main.goto(url + "#home"); main.wait_for_timeout(400)
    check("main site: no word-by-word card on Home", "word by word" not in main.inner_text("body").lower())
    main.close()

    pg = page("study")
    pg.goto(url + "#home"); pg.wait_for_timeout(400)
    check("study site: Home explains word by word and what is AI", "word by word" in pg.inner_text("body").lower() and "ai translation" in pg.inner_text("body").lower())
    pg.evaluate("document.querySelector('.moremod') && (document.querySelector('.moremod').open = true)"); pg.wait_for_timeout(200)   # the study Home keeps the quiz in its More fold
    check("study site: the quiz is there", "quiz" in pg.inner_text("body").lower())
    pg.goto(url + "#ch-21-01"); pg.wait_for_timeout(700)
    sheet(pg)
    btns = pg.query_selector_all('.langbar [data-act="iltog"]')
    check("Language bar offers Transliteration and Translation", [x.text_content() for x in btns] == ["Transliteration", "Translation"])
    pg.click('.langbar [data-act="iltog"][data-k="ilTr"]'); pg.wait_for_timeout(600)
    s1 = '.heb-orig[data-sec="1"]'
    check("Hebrew shown beside the reading language", pg.eval_on_selector(s1, "e => !e.hidden"))
    check("every Hebrew word wrapped", pg.eval_on_selector(s1, "e => e.querySelectorAll('.il-w').length > 20"))
    t0 = pg.eval_on_selector(s1, "e => [...e.querySelectorAll(':scope > :not(h3) .il-w, :scope > .il-w')].slice(0,6).map(w => w.children[1].textContent)")
    check("transliteration under the first words", t0[:2] == ["tr0", "tr1"])
    check("no gloss line yet", pg.eval_on_selector(s1, "e => getComputedStyle(e.querySelector('.il-g')).display === 'none'"))
    note = pg.eval_on_selector(s1, "e => (e.querySelector('.il-note')||{}).textContent || ''")
    check("section labelled AI translation, Hebrew Har Bracha's", "AI translation" in note and "Har Bracha" in note)
    check("words with nothing yet say so", "isn't ready" in note or "no word-by-word" in note)
    pg.click('.langbar [data-act="iltog"][data-k="ilGl"]'); pg.wait_for_timeout(500)
    g0 = pg.eval_on_selector(s1, "e => [...e.querySelectorAll(':scope > :not(h3) .il-w, :scope > .il-w')].slice(0,2).map(w => w.children[2].textContent)")
    check("English meaning under the words", g0 == ["gloss0", "gloss1"])
    # the page with the AI lines taken out is the Hebrew as delivered, word for word
    he1 = pg.eval_on_selector(s1, "e => { const c = e.cloneNode(true); c.querySelectorAll('.il-t,.il-g,.il-note').forEach(x => x.remove()); return c.textContent; }")
    src = re.sub(r"\s+", "", re.sub("<[^>]+>", "", he["sections"][0]["body_he"]))
    check("the Hebrew words themselves unchanged", src[:200] in re.sub(r"\s+", "", he1))
    pg.click('.langbar [data-act="iltog"][data-k="ilTr"]'); pg.click('.langbar [data-act="iltog"][data-k="ilGl"]'); pg.wait_for_timeout(500)
    check("both off: the page is back as it was", pg.eval_on_selector(s1, "e => !e.querySelector('.il-w,.il-note') && e.textContent") == he1)
    pg.reload(); pg.wait_for_timeout(700)
    check("off stays off after a reload", not pg.query_selector(".il-w"))
    check("no page errors", not errors)
    b.close()
finally:
    os.remove(FIX)
    if os.path.exists(KEEP): os.replace(KEEP, FIX)
    elif made_dir and not os.listdir(os.path.dirname(FIX)): os.rmdir(os.path.dirname(FIX))
print("errors:", errors or "none")
print(f"interlinear: {ok}/{ok + len(fails)}")
