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
        pg.fill("#q", q); pg.dispatch_event("#q", "input"); pg.wait_for_timeout(60)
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
    r = run("fish meat"); check(r and all(pg.evaluate("id => { const t = PEARLS.BYID[id], h = (t.title + ' ' + t.sectionTitles.join(' ')).toLowerCase(); return /fish/.test(h) && /meat/.test(h) }", i) for i in r), "fish meat: every chapter has both")
    check(not most(), "fish meat: no fallback line")
    # quotes, OR and minus still work
    r = run('"fish with milk"'); check(r[:1] == ["17-36"], "a quoted phrase finds Dangers (Fish with Milk)")
    r = run("kiddush OR havdala"); check("01-06" in r[:3] and "01-08" in r[:3], "OR finds either word")
    r = run("fish -bones"); check(r and "§" in (why(r[0]) or ""), "minus still leaves results")
    # the fallback: no chapter has every word, so the chapters with most of them, most first, under a line that says so
    r = run("mourning customs for a parent during the omer"); check(most(), "nothing has every word: the fallback line shows")
    check(r[:1] == ["05-03"], "the chapter with the most words comes first")
    check(pg.inner_text("#results .searchmost") == "No chapter has all your words. These have some of them, most words first.", "the fallback line's wording")
    r = run("zzzz qqqq"); check(not r and not most() and "Nothing matches" in pg.inner_text("#results"), "nothing at all: the usual empty note")
    r = run("shofar"); check(r[:1] == ["15-04"], "a single word is unchanged")
    r = run("קידוש"); check("01-06" in r[:3], "Hebrew search still works")
    check(not errors, "no page errors: " + "; ".join(errors))
    b.close()
n = ok + len(fails)
print(f"search: {ok}/{n}")
