"""Search: every word must be in the chapter (AND, the default), OR, quotes and minus still work, the everyday word
list (www/search-words.js) finds chapters titled in Hebrew, and only when no chapter has every word does search show
the chapters with most of them, under a line that says so. Offline. Must end "search: N/N"."""
import os, re
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__))
url = "file://" + os.path.join(here, "www", "index.html")
ok, fails, errors = 0, [], []
def check(c, n):
    global ok
    if c: ok += 1
    else: fails.append(n); print("FAIL:", n)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", args=["--allow-file-access-from-files"])
    pg = b.new_page(viewport={"width": 390, "height": 844})
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.route("**/*", lambda r: r.abort() if r.request.url.startswith("http") else r.continue_())
    pg.goto(url); pg.wait_for_timeout(500)
    pg.evaluate("location.hash='#search'"); pg.wait_for_selector("#q")
    def run(q):
        pg.fill("#q", q); pg.dispatch_event("#q", "input"); pg.wait_for_timeout(450)
        return pg.eval_on_selector_all("#results .trk[data-id]", "es => es.map(e => e.dataset.id)")
    most = lambda: pg.query_selector("#results .searchmost") is not None
    why = lambda i: pg.evaluate(f"(document.querySelector('#results .trk[data-id=\"{i}\"] .why') || {{}}).textContent || ''")
    # the word list: chapters titled in Hebrew are found by the words people type
    r = run("carrying outside on shabbat"); check(r[:1] == ["01-21"], "carrying outside on shabbat -> Hotza'ah first")
    r = run("can I carry my keys"); check(r[:1] == ["01-21"], "a question in a sentence -> Hotza'ah first")
    r = run("tevilat kelim"); check(r[:1] == ["17-31"], "tevilat kelim -> Immersion of Vessels")
    r = run("grace after meals"); check("10-04" in r[:3], "grace after meals -> Birkat Ha-mazon")
    r = run("waiting between meat and milk"); check(r[:1] == ["17-26"], "waiting between meat and milk -> The Laws of the Interval")
    check("words we list for this chapter" in (why("17-26") or ""), "a chapter found through the list says so")
    check("“waiting”, “between”" in (why("17-26") or ""), "and names the words as typed")
    check(not most(), "a chapter with every word: no fallback line")
    # AND stays the default: "fish meat" finds only chapters with both
    # (the chapters' text counts too since the full-text index: chapters with both words in their titles come first, then the text)
    r = run("fish meat"); pg.wait_for_timeout(2500); r = run("fish meat")
    both = [pg.evaluate("id => { const t = PEARLS.BYID[id], h = (t.title + ' ' + t.sectionTitles.join(' ')).toLowerCase(); return /fish/.test(h) && /meat/.test(h) }", i) for i in r]
    check(r and both[0] and both == sorted(both, reverse=True), "fish meat: chapters with both words in their titles come first")
    check(not most(), "fish meat: no fallback line")
    # quotes, OR and minus still work
    r = run('"fish with milk"'); check(r[:1] == ["17-36"], "a quoted phrase finds Dangers (Fish with Milk)")
    r = run("kiddush OR havdala"); check("01-06" in r[:3] and "01-08" in r[:3], "OR finds either word")
    r = run("fish -bones"); check(r and "§" in (why(r[0]) or ""), "minus still leaves results")
    # the fallback: no chapter has every word, so the chapters with most of them, most first, under a line that says so
    r = run("mourning customs for a parent during the omer zqxj"); check(most(), "nothing has every word: the fallback line shows")
    check(r[:1] == ["05-03"], "the chapter with the most words comes first")
    check(most() and pg.inner_text("#results .searchmost") == "No chapter has all your words. These have some of them, most words first.", "the fallback line's wording")
    r = run("zzzz qqqq"); check(not r and not most() and "Nothing matches" in pg.inner_text("#results"), "nothing at all: the usual empty note")
    r = run("shofar"); check(r[:1] == ["15-04"], "a single word is unchanged")
    r = run("קידוש"); check("01-06" in r[:3], "Hebrew search still works")
    # the text of every chapter (www/search.js + www/search/*.js): spellings of every tradition, translations, typos
    run("shabbat"); pg.wait_for_timeout(3000)   # the word indexes load on the first search
    note = lambda: " ".join(pg.eval_on_selector_all("#results .searchfix", "es => es.map(e => e.innerText)"))
    r1 = run("shabbos"); r2 = run("sabbath"); r3 = run("shabbat")
    check(len(set(r1[:20]) & set(r3[:20])) >= 15 and len(set(r2[:20]) & set(r3[:20])) >= 15, "Shabbos, Sabbath and Shabbat find mostly the same chapters first")
    check(not note(), "an other tradition's spelling found in the books: no correction line")
    r = run("passover"); check(any(t for t in r[:5] if "Pesa" in pg.evaluate("id => PEARLS.BYID[id].title", t)), "passover finds the Pesaḥ chapters")
    r = run("candles"); check(r[:1] == run("candle")[:1], "one candle or many: the same first chapter")
    r = run("milc fish"); check(r and note().startswith("Showing results for milk") and "Search for “milc” instead" in note(), "a typo: Showing results for milk · Search for “milc” instead")
    pg.click("#results [data-exact]"); pg.wait_for_timeout(100); check("Showing results" not in note(), "“instead” searches the word as typed")
    r = run("Esrog"); check(r and note().startswith("Showing results for Etrog"), "Esrog (not in the books) shows Etrog")
    r = run("Pinhos"); check(r and "Pinḥas" in note(), "Pinhos finds Pinḥas")
    r = run("sabbath candles"); check("in the text" in " ".join(why(i) for i in r[:40]), "a match in the text says so")
    # recent searches: kept on Enter, shown under the empty box, removable
    pg.evaluate("localStorage.removeItem('pearls.searches')")
    run("havdala"); pg.press("#q", "Enter"); run("")
    check(pg.eval_on_selector_all(".recentq [data-rq]", "es => es.map(e => e.dataset.rq)") == ["havdala"], "Enter keeps a search; the empty box lists it")
    pg.click('[data-rqx="havdala"]'); pg.wait_for_timeout(100); check(not pg.query_selector(".recentq"), "× removes it")
    # a Portuguese reader: sucos is juice beside fruta, Sukkot beside cabana
    pg.evaluate("PEARLS.state.prefs.read = 'pt'"); pg.evaluate("location.hash='#home'"); pg.wait_for_timeout(200); pg.evaluate("location.hash='#search'"); pg.wait_for_selector("#q")
    run("leite"); pg.wait_for_timeout(3000)
    top = lambda: pg.evaluate("(document.querySelector('#results .trk') || {}).innerText || ''")
    run("sucos fruta"); check("Suco de frutas" in top(), "sucos fruta: juices, now that every chapter is in Portuguese")
    run("sucos cabana"); check("sucá" in top(), "sucos cabana: the sukka")
    r = run("caxerut"); check(r and "kashrut" in note().lower(), "caxerut (Pérez x = sh) finds Kashrut")
    pg.evaluate("PEARLS.state.prefs.read = 'en'"); pg.evaluate("location.hash='#home'"); pg.wait_for_timeout(200); pg.evaluate("location.hash='#search'"); pg.wait_for_selector("#q")
    # like a music app: suggestions as you type, a word still being typed is not "corrected", a book row, a top result, keys, clear, right-click
    pg.focus("#q"); run("kash"); pg.wait_for_timeout(2500); r = run("kash")
    sg = pg.eval_on_selector_all("#suggs .sugg", "es => es.map(e => e.innerText)")
    check(sg and sg[0] == "Kashrut" and len(sg) <= 4, f"kash: suggestions {sg}")
    top = pg.eval_on_selector("#results .trk", "e => e.innerText")
    check(not note() and "Kash" in top and "Wash" not in top, f"kash: searched as typed, not corrected to wash ({top[:60]!r})")
    check("Kashrut" in " ".join(pg.eval_on_selector_all("#results .brow", "es => es.map(e => e.innerText)")), "kash: the Kashrut book is listed")
    check(pg.query_selector("#results .trk.top") is not None and top.startswith("TOP RESULT"), "a top result card")
    pg.focus("#q"); pg.keyboard.press("ArrowDown"); check(pg.evaluate("document.activeElement.classList.contains('sugg')"), "↓ from the box goes to the first suggestion")
    pg.keyboard.press("Enter"); pg.wait_for_timeout(100); v = pg.input_value("#q"); check(v == "Kashrut", f"Enter on a suggestion fills the box ({v!r}, {pg.evaluate('document.activeElement.outerHTML.slice(0,80)')})")
    pg.click(".sclear"); check(pg.input_value("#q") == "" and pg.is_hidden(".sclear"), "× clears the box")
    run("havdala"); pg.click("#results .trk .txt", button="right"); pg.wait_for_timeout(150)
    check(pg.query_selector(".dialog [data-a='book']") is not None, "right-click on a result opens its menu")
    box = pg.eval_on_selector(".dialog.tmenu", "e => e.getBoundingClientRect().toJSON()")
    pt = pg.eval_on_selector("#results .trk .txt", "e => e.getBoundingClientRect().toJSON()")
    check(abs(box["top"] - (pt["top"] + pt["height"] / 2)) < 40 or box["bottom"] <= 900, f"the right-click menu opens at the pointer ({int(box['top'])})")
    pg.keyboard.press("Escape")
    # steady while typing: the word being typed is completed, never "corrected", and suggestions float over the results
    def rows(): return pg.eval_on_selector_all("#results .trk", "es => es.length")
    for part in ["shabbo", "cand"]:
        run(part); check(not note() and rows() >= 10, f"{part}: completed as typed, {rows()} rows, no correction ({note()[:50]!r})")
    run("shabbos"); full = rows(); run("shabbo"); check(abs(rows() - full) <= 5, f"shabbo and shabbos give about the same results ({rows()} / {full})")
    pg.focus("#q"); run("kash"); y0 = pg.eval_on_selector("#results", "e => e.getBoundingClientRect().top")
    vis = pg.evaluate("!document.querySelector('#suggs').hidden"); pg.keyboard.press("Escape")
    y1 = pg.eval_on_selector("#results", "e => e.getBoundingClientRect().top")
    check(vis and y0 == y1 and pg.is_hidden("#suggs"), f"suggestions float over the results and Esc closes them ({y0} -> {y1})")
    pg.click(".sclear"); pg.wait_for_timeout(250)
    h = pg.eval_on_selector("#topics", "e => e.getBoundingClientRect().height")
    check(pg.is_hidden(".kindchips") and h < 60 and pg.query_selector(".recentq") is not None, f"empty page is compact: no filter, one row of topics ({h}px), recent searches")
    check(not errors, "no page errors: " + "; ".join(errors))
    b.close()
n = ok + len(fails)
print(f"search: {ok}/{n}")
