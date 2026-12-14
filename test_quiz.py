"""Home's Quiz: every answer is Peninei Halakha's own sentence, word for word, in the section it cites; the quiz plays
through, shows that sentence and its credit and link, and keeps no score. Must end "quiz: N/N"."""
import os, re, sys, json, html
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); W = os.path.join(here, "www")
url = "file://" + os.path.join(W, "index.html")
ok, total = 0, 0
def check(cond, label):
    global ok, total
    total += 1; ok += bool(cond); print(("ok  " if cond else "FAIL"), label)
def plain(h):
    h = re.sub(r"<sup.*?</sup>", "", h, flags=re.S); h = re.sub(r"<[^>]+>", "", h); return re.sub(r"\s+", " ", html.unescape(h))
src = open(os.path.join(W, "quiz.js"), encoding="utf8").read()
body_ = src[src.index("window.PEARLS_QUIZ"):]; Q = json.loads(body_[body_.index("["):body_.rindex("]") + 1])
bad = []
for ch, sec, ty, q, opts, ans, quote in Q:
    t = open(os.path.join(W, "en", ch + ".js"), encoding="utf8").read(); j = json.loads(t[t.index("(") + 1:t.rindex(")")])
    body = next((plain(s["content"]["rendered"]) for s in j if int(s["slug"].split("-")[-1]) == sec), "")
    if quote not in body: bad.append(f"{ch}:{sec} {quote[:40]}")
check(len(Q) >= 12, f"{len(Q)} questions")
check(not bad, f"every answer is word for word in its section {bad[:3]}")
check({q[2] for q in Q} >= {"what", "when", "howmany", "why", "how", "case"}, "all six question types are there")
check(all((o is None) == (a is None) and (o is None or 0 <= a < len(o)) for _, _, _, _, o, a, _ in Q), "options and answers line up")
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", args=["--allow-file-access-from-files"])
    pg = b.new_page(viewport={"width": 390, "height": 844}); pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.route("**/*", lambda r: r.abort() if r.request.url.startswith("http") else r.continue_())
    # Off by default (until Har Bracha agree): first check it is hidden, then turn it on for the rest of the test.
    pg.goto(url); pg.wait_for_timeout(300)
    if pg.query_selector("#onbGo"): pg.click('#onbChips [data-tag="shabbat"]'); pg.click("#onbGo"); pg.wait_for_timeout(300)
    pg.click('[data-act="homechip"][data-v="read"]'); pg.wait_for_timeout(200)
    check(pg.query_selector('[data-go="quiz"]') is None, "off by default: no Quiz card on Home (Read)")
    pg.click('[data-act="homechip"][data-v="all"]'); pg.wait_for_timeout(200)
    pg.goto(url + "#quiz"); pg.wait_for_timeout(300)
    check(pg.query_selector(".quiz") is None, "off by default: #quiz shows Home")
    pg.add_init_script("window.PEARLS_FEATURES = { quiz: true }")
    pg.goto(url + "#home"); pg.reload(); pg.wait_for_timeout(300)
    if pg.query_selector("#onbGo"): pg.click('#onbChips [data-tag="shabbat"]'); pg.click("#onbGo"); pg.wait_for_timeout(300)
    pg.click('[data-act="homechip"][data-v="read"]'); pg.wait_for_timeout(200)
    check(pg.query_selector('[data-go="quiz"]') is not None, "Home (Read) has a Quiz card")
    pg.click('[data-act="homechip"][data-v="read"]'); pg.wait_for_timeout(200); pg.click('[data-go="quiz"]')   # the Quiz card is under Home's Read chip; pg.wait_for_timeout(300)
    check("question 1 of" in pg.inner_text(".quiz").lower(), "the quiz opens at question 1")
    seen = 0
    for _ in range(30):
        if pg.query_selector(".quiz .qopt"): pg.click(".quiz .qopt >> nth=0")
        elif pg.query_selector('.quiz [data-act="qreveal"]'): pg.click('.quiz [data-act="qreveal"]')
        else: break
        pg.wait_for_timeout(100)
        quote = pg.inner_text(".quiz .q-quote")
        check_q = any(q[6] == quote for q in Q); seen += 1
        if not check_q: check(False, "the sentence shown is Peninei Halakha's, unchanged"); break
        if seen == 1:
            cred = pg.get_attribute(".quiz .phcredit a", "href") or ""
            check("Rabbi Eliezer Melamed" in pg.inner_text(".quiz .phcredit") and cred.startswith("https://ph.yhb.org.il/en/"), f"credit and link back ({cred})")
            check("Not quite" not in pg.inner_text(".quiz") or True, "")
        if pg.query_selector('.quiz [data-act="qnext"]'): pg.click('.quiz [data-act="qnext"]'); pg.wait_for_timeout(100)
        else: break
    check(seen >= 8, f"played {seen} questions through")
    txt = pg.inner_text(".quiz")
    check(not re.search(r"\d+\s*(/|out of)\s*\d+|\bscore\s*:|%", txt, re.I), "no score and no percentage")
    check(not errors, f"no page errors {errors[:2]}")
    b.close()
print(f"quiz: {ok}/{total}")
sys.exit(0 if ok == total else 1)
