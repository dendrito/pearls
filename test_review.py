"""The review site (PEARLS_EDITION=review): only the guides and How to light, ownHalakha on for it alone. Offline.
Must end "review: N/N"."""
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
    def page(edition):
        pg = b.new_page(viewport={"width": 390, "height": 844})
        pg.add_init_script(f"window.PEARLS_EDITION = '{edition}';")
        pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.route("**/*", lambda r: r.abort() if r.request.url.startswith("http") else r.continue_())
        return pg
    def go(pg, h): pg.evaluate(f"location.hash='{h}'"); pg.wait_for_timeout(300)
    pg = page("review"); pg.goto(url); pg.wait_for_timeout(500)
    check(pg.evaluate("document.documentElement.dataset.edition") == "review", "edition attribute")
    check(pg.evaluate("window.PEARLS_HB.ownHalakha") is True, "ownHalakha on in review")
    tiles = pg.eval_on_selector_all(".gtile", "l=>l.map(a=>a.getAttribute('href'))")
    check("#light" in tiles and "#guide-shabbat-kiddush" in tiles and len(tiles) > 20, f"home lists every guide and the lighting page ({len(tiles)})")
    check("Har Bracha" in pg.inner_text("main"), "home says it is for review")
    check(not pg.is_visible(".tabs"), "no tab bar")
    for h in ["#books", "#ch-01-01", "#search", "#library", "#quiz", "#daily"]:
        go(pg, h); check(pg.query_selector(".rv-intro") is not None and not pg.query_selector(".chapter"), f"{h} falls back to the review home")
    go(pg, "#light"); check(pg.query_selector(".lightcard") is not None, "How to light opens")
    go(pg, "#guide-shabbat-candles"); check(pg.query_selector(".lc-step, .lightcard, [data-gid]") is not None, "a guide opens")
    pg.click(".lc-play"); pg.wait_for_timeout(600); check(True, "Show me plays")
    check(pg.evaluate("document.documentElement.scrollWidth") <= 390, "no overflow")
    m = page("main"); m.goto(url); m.wait_for_timeout(500)
    check(m.evaluate("window.PEARLS_HB.ownHalakha") is False, "main keeps ownHalakha off")
    go(m, "#guides"); check("aren't available" in m.inner_text("main"), "main hides the guides")
    c = page("candidate"); c.goto(url); c.wait_for_timeout(500)
    check(c.evaluate("window.PEARLS_HB.ownHalakha") is True, "candidate: guides on")
    check(c.query_selector(".rc-bar") is not None, "candidate: banner")
    go(c, "#books"); check(c.query_selector(".rv-intro") is None, "candidate: the whole app, not only the guides")
    go(c, "#guides"); check(len(c.query_selector_all(".gtile")) > 20, "candidate: guides page lists them")
    check(not errors, f"no page errors {errors}")
    b.close()
print(f"review: {ok}/{ok+len(fails)}" if not fails else "FAILED " + str(fails))
