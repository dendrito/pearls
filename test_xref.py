"""Peninei Halakha's own cross-references ("see below 3, note 4", "above 12:7", "לעיל הערה 13") open that place in
Pearls, and "Back to where you were" returns to the link. Offline. Must end "xref: N/N"."""
import os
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
    def go(h): pg.evaluate(f"location.hash='{h}'"); pg.wait_for_selector("#reader > section", timeout=8000); pg.wait_for_function("!document.querySelector('#reader [data-cl]')", timeout=8000); pg.wait_for_timeout(300)
    link = lambda t: f"#reader a.pc-cite-internal:text-is('{t}')"
    # Berakhot 1 (an AI chapter): "see below 3, note 4" opens chapter 3's notes at note 4
    go("#ch-10-01")
    a = pg.query_selector(link("see below 3, note 4"))
    check(a is not None, "the cross-reference is a link")
    check(a and a.get_attribute("data-note") == "4" and a.get_attribute("data-ref") == "Peninei Halakhah, Berakhot 3:1", "it points at Berakhot 3, note 4")
    check(pg.query_selector(link("below 12:7")) is not None, "below 12:7 is a link")
    a.scroll_into_view_if_needed(); y0 = pg.evaluate("scrollY"); a.click(); pg.wait_for_timeout(1500)
    check(pg.evaluate("location.hash") == "#ch-10-03", "opens chapter 3")
    li = pg.query_selector("#reader .fnpanel li[value='4']")
    check(li is not None and li.is_visible(), "note 4 is open and on screen")
    check(pg.evaluate("document.activeElement && document.activeElement.getAttribute('value')") == "4", "focus moves to the note")
    check(pg.is_visible("body > .xrback .xrgo"), "a back button shows")
    pg.click("body > .xrback .xrgo"); pg.wait_for_timeout(1200)
    check(pg.evaluate("location.hash") == "#ch-10-01", "back returns to chapter 1")
    check(abs(pg.evaluate("scrollY") - y0) < 40, "back returns to the same place on the page")
    check(pg.evaluate("document.activeElement && document.activeElement.textContent") == "see below 3, note 4", "back puts focus on the link you followed")
    check(pg.query_selector("body > .xrback") is None, "the back button goes once used")
    # a section in another chapter: below 12:7
    pg.click(link("below 12:7")); pg.wait_for_timeout(1500)
    check(pg.evaluate("location.hash") == "#ch-10-12", "below 12:7 opens chapter 12")
    s7 = pg.evaluate("(()=>{const r=document.getElementById('sec-7').getBoundingClientRect();return r.top})()")
    check(-5 < s7 < 300, f"section 7 is at the top of the screen ({s7})")
    # leaving the chapter some other way removes the back button
    pg.evaluate("location.hash='#books'"); pg.wait_for_timeout(400)
    check(pg.query_selector("body > .xrback") is None, "the back button leaves with the chapter")
    # an official English chapter: Shabbat 17 "see above, 4:5 and n. 3" opens Shabbat 4 at its note 3
    go("#ch-01-17")
    a = pg.query_selector(link("see above, 4:5 and n. 3"))
    check(a is not None, "official English: a section-and-note reference is a link")
    if a:
        a.scroll_into_view_if_needed(); a.click(); pg.wait_for_timeout(1500)
        check(pg.evaluate("location.hash") == "#ch-01-04", "opens Shabbat 4")
        n3 = pg.evaluate("(()=>{const e=[...document.querySelectorAll('#reader .fnpanel a[id*=ftn i]')].find(x=>!/ftnref/i.test(x.id)&&x.textContent.replace(/\\D/g,'')==='3');if(!e)return null;const p=e.closest('.fnpanel');const r=e.getBoundingClientRect();return {open:!p.hidden&&p.offsetParent!==null,top:r.top}})()")
        check(bool(n3) and n3["open"] and 0 < n3["top"] < 844, f"official note 3 is open and on screen ({n3})")
    # a note in the same chapter: Shabbat 21 "n. 10 above" stays in the chapter and opens note 10
    go("#ch-01-21")
    a = pg.query_selector(link("n. 10 above"))
    check(a is not None, "same-chapter note reference is a link")
    if a:
        a.scroll_into_view_if_needed(); a.click(); pg.wait_for_timeout(1200)
        check(pg.evaluate("location.hash") == "#ch-01-21", "a note in the same chapter stays in the chapter")
        check(pg.evaluate("!!(document.activeElement && document.activeElement.closest('.fnpanel'))"), "focus moves into the open notes")
        check(pg.is_visible("body > .xrback .xrgo"), "back is offered in the same chapter too")
        pg.click("body > .xrback .xrx"); pg.wait_for_timeout(200)
        check(pg.query_selector("body > .xrback") is None, "the close button dismisses it")
    # the AI translations name the note too ("nota" / "note"), so a section-and-note reference links there (audit T6)
    for lang, ch, t, ref, n in [("pt", "#ch-06-08", "acima, 5:5, nota 4", "5:5", "4"), ("es", "#ch-16-07", "más adelante 11, nota 2", "11:1", "2"),
                                ("fr", "#ch-20-12", "plus haut 11:8, note 9", "11:8", "9")]:
        pg.evaluate(f"PEARLS.setLang('{lang}')"); pg.wait_for_timeout(300); go(ch)
        a = pg.query_selector(link(t))
        check(a is not None and a.get_attribute("data-note") == n and a.get_attribute("data-ref").endswith(" " + ref), f"{lang}: {t} links note {n}")
    pg.evaluate("PEARLS.setLang('en')"); pg.wait_for_timeout(300)
    # a footnote mark opens its note and never leaves the chapter (Curió, 20 Dec 2026: Zemanim 6:3 [2] opened Home):
    # the endnote ids of Zemanim 6 (…fen6_2) and the editor's note [*] of Festivals 1
    go("#ch-05-06")
    m = pg.query_selector("#sec-3 sup a:text-is('[2]')")
    check(m is not None, "Zemanim 6:3 has note mark [2]")
    if m:
        m.scroll_into_view_if_needed(); m.click(); pg.wait_for_timeout(900)
        check(pg.evaluate("location.hash") == "#ch-05-06", "the note mark stays in the chapter")
        n2 = pg.evaluate("(()=>{const e=document.getElementById('_te01fen6_2');if(!e)return null;const p=e.closest('.fnpanel');const r=e.getBoundingClientRect();return {open:!!p&&!p.hidden,top:r.top}})()")
        check(bool(n2) and n2["open"] and 0 < n2["top"] < 844, f"note 2 is open and on screen ({n2})")
    go("#ch-12-01")
    m = pg.query_selector("#sec-1 sup a:text-is('[*]')")
    if m: m.scroll_into_view_if_needed(); m.click(); pg.wait_for_timeout(600)
    check(m is not None and pg.evaluate("location.hash") == "#ch-12-01", "the editor's note [*] stays in the chapter")
    # nothing overflows on a phone with the back button up
    check(pg.evaluate("document.documentElement.scrollWidth") <= 390, "no overflow")
    check(not errors, f"no page errors {errors}")
    b.close()
print(f"xref: {ok}/{ok+len(fails)}" if not fails else "FAILED " + str(fails))
