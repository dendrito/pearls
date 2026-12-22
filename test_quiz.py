"""Har Bracha's question under a section (www/quiz.js): their words for Hebrew readers, our labelled AI translation for
English, Spanish, French and Portuguese readers (www/quiz-xl/, a stand-in here), on the website only; credit and link, one
answer checked, nothing scored or kept. The site, their text and /api/quiz are stand-ins served by
Playwright, so nothing is sent to Har Bracha. Must end "quiz: N/N"."""
import os, re, sys, json
from urllib.parse import urlsplit, parse_qs, unquote
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); W = os.path.join(here, "www")
SITE = "https://pearlsph.com/"
ok, total = 0, 0
def check(cond, label):
    global ok, total
    total += 1; ok += bool(cond); print(("ok  " if cond else "FAIL"), label)
A, B = "a" * 32, "b" * 32
Q = {"version": "886", "question": "שאלה לבדיקה?", "answers": [{"id": A, "text": "תשובה ראשונה."}, {"id": B, "text": "תשובה שנייה."}]}
asked, posted = [], []
limit = {"on": False, "get": False}
XL = {l: {"05-12-01": {"version": "886", "question": f"Test question {l}?", "answers": [{"id": A, "text": f"First answer {l}."}, {"id": B, "text": f"Second answer {l}."}]}} for l in ("en", "es")}
def serve(route):
    req = route.request; u = urlsplit(req.url)
    if u.path.startswith("/quiz-xl/"):
        if u.path == "/quiz-xl/index.json": return route.fulfill(status=200, json={l: ["05-12"] for l in XL})
        l = u.path.split("/")[2]; return route.fulfill(status=200, json=XL[l]) if l in XL else route.fulfill(status=404, body="")
    if u.path == "/api/quiz":
        s = parse_qs(u.query)["s"][0]; actor = req.headers.get("x-ph-actor", "")
        if req.method == "POST":
            body = json.loads(req.post_data); posted.append((s, body, actor))
            if limit["on"]: return route.fulfill(status=429, headers={"Retry-After": "1"}, json={"code": "ph_quiz_rate_limited"})
            right = {"id": B, "text": "תשובה שנייה."}
            sel = next(a for a in Q["answers"] if a["id"] == body["answer_id"])
            return route.fulfill(status=200, json={"version": "886", "selected": sel, "correct": right, "is_correct": sel["id"] == B})
        asked.append((s, actor))
        if limit["get"] and s != "05-12-01": return route.fulfill(status=429, headers={"Retry-After": "1"}, json={"code": "ph_quiz_rate_limited"})
        return route.fulfill(status=200, json=Q) if s == "05-12-01" else route.fulfill(status=404, json={"code": "ph_quiz_unavailable"})
    if u.path == "/proxy":
        slugs = re.search(r"slug=([\d,-]+)", unquote(u.query))
        posts = [{"slug": x, "title": {"rendered": "כותרת " + x}, "content": {"rendered": "<p>" + "טקסט לבדיקה. " * 20 + "</p>"}, "link": f"https://ph.yhb.org.il/{x}/"}
                 for x in (slugs.group(1).split(",") if slugs else []) if 1 <= int(x[-2:]) <= 3]
        return route.fulfill(status=200, json=posts)
    f = os.path.join(W, unquote(u.path).lstrip("/") or "index.html")
    if not os.path.isfile(f): return route.fulfill(status=404, body="")
    kind = {".js": "text/javascript", ".css": "text/css", ".html": "text/html", ".svg": "image/svg+xml", ".json": "application/json"}.get(os.path.splitext(f)[1])
    route.fulfill(status=200, path=f, **({"content_type": kind + "; charset=utf-8"} if kind else {}))
errors = []
def page(b, lang, extra=""):
    ctx = b.new_context(viewport={"width": 390, "height": 844}, service_workers="block")
    ctx.route("**/*", lambda r: serve(r) if r.request.url.startswith(SITE) else r.abort())
    ctx.add_init_script("localStorage.setItem('pearls:prefs', JSON.stringify({read:'%s',readSet:true,secView:'all'%s}))" % (lang, extra))
    pg = ctx.new_page(); pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.goto(SITE + "#home"); pg.wait_for_timeout(500)
    if pg.query_selector("#onbGo"): pg.click('#onbChips [data-tag="shabbat"]'); pg.click("#onbGo"); pg.wait_for_timeout(300)
    pg.goto(SITE + "#ch-05-12"); pg.wait_for_timeout(1200)
    return pg
def walk(pg):
    for el in pg.query_selector_all("#reader > section"):
        el.evaluate("e => scrollTo(0, scrollY + e.getBoundingClientRect().bottom - 500)"); pg.wait_for_timeout(350)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME") or ('/opt/pw-browsers/chromium' if os.path.exists('/opt/pw-browsers/chromium') else None))
    pg = page(b, "en"); walk(pg)
    for l, title, ai, verdict in (("en", "A question on this section", "AI translation", "Not this time. The answer is Second answer en."),
                                  ("es", "Una pregunta sobre esta sección", "Traducción con IA", "Esta vez no. La respuesta es Second answer es.")):
        if l != "en": pg.context.close(); pg = page(b, l); walk(pg)
        d = pg.query_selector("#sec-1 .phq")
        check(d is not None and title in d.query_selector("summary").text_content() and ai in d.query_selector("summary").text_content() and d.get_attribute("dir") == "ltr",
              f"{l}: the translated question, labelled as an AI translation")
        check(pg.eval_on_selector_all(".phq", "els => els.length") == 1 and not asked, f"{l}: only where there is a translation, and their server isn't asked for it")
        d.query_selector("summary").click(); pg.wait_for_timeout(200)
        check(f"Test question {l}?" in d.inner_text() and d.query_selector(".phq-credit a").get_attribute("href") == "https://ph.yhb.org.il/05-12-01/", f"{l}: the question, credit and link back")
        d.query_selector('input[value="%s"]' % A).check(); d.query_selector('button[type="submit"]').click(); pg.wait_for_timeout(400)
        check(posted and posted[-1][:2] == ("05-12-01", {"version": "886", "answer_id": A}) and verdict in d.inner_text(), f"{l}: their quiz checks the answer, the verdict is in {l}")
        if l == "es": pg.screenshot(path="/tmp/quiz-es.png")
    pg.context.close()
    posted.clear()
    pg = page(b, "he"); walk(pg)
    check(len(asked) >= 2 and len(asked) == len({s for s, _ in asked}), f"each section is asked about once {[s for s, _ in asked]}")
    check(pg.eval_on_selector_all(".phq", "els => els.length") == 1, "only the section with a question gets a fold")
    d = pg.query_selector("#sec-1 .phq")
    check(d is not None and d.query_selector("summary").inner_text() == "שאלה על ההלכה" and d.get_attribute("dir") == "rtl" and d.get_attribute("open") is None,
          "closed fold with their title, right to left")
    d.query_selector("summary").click(); pg.wait_for_timeout(200)
    txt = d.inner_text()
    check("שאלה לבדיקה?" in txt and "תשובה ראשונה." in txt, "their question and answers")
    check("מכון הר ברכה" in txt and d.query_selector(".phq-credit a").get_attribute("href") == "https://ph.yhb.org.il/05-12-01/", "credit and link back to the section")
    send = d.query_selector('button[type="submit"]')
    check(send.is_disabled() and not posted, "nothing is sent until an answer is chosen")
    d.query_selector('input[value="%s"]' % A).check(); send.click(); pg.wait_for_timeout(400)
    txt = d.inner_text()
    check(posted and posted[0][1] == {"version": "886", "answer_id": A}, "the answer is checked by their quiz")
    check("✗ תשובה שגויה" in txt and "✓ תשובה נכונה" in txt, "right and wrong are marked in words, not only colour")
    check("הפעם לא צדקת. התשובה היא תשובה שנייה." in txt, "their feedback sentence")
    check(pg.evaluate("document.activeElement.classList.contains('phq-status')"), "focus moves to the result")
    check(d.query_selector("input").is_disabled() and not d.query_selector('button[type="submit"]'), "one answer, no second go")
    ids = {a for _, a in asked} | {a for *_, a in posted}
    check(len(ids) == 1 and re.fullmatch(r"[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}", next(iter(ids))), "one random number per device")
    keys = pg.evaluate("Object.keys(localStorage).filter(k => /quiz/i.test(k))")
    check(keys == ["pearls.quizId"], f"nothing about the answers is kept {keys}")
    pg.reload(); pg.wait_for_timeout(1500); limit["on"] = True
    d = pg.query_selector("#sec-1 .phq")
    if not d: walk(pg); d = pg.query_selector("#sec-1 .phq")
    d.query_selector("summary").click(); d.query_selector('input[value="%s"]' % B).check(); d.query_selector('button[type="submit"]').click(); pg.wait_for_timeout(400)
    check("מגבלת השימוש" in d.inner_text() and not d.query_selector('button[type="submit"]').is_disabled(), "their limit: it says so and lets you try later")
    limit["on"] = False; d.query_selector('button[type="submit"]').click(); pg.wait_for_timeout(400)
    check("כל הכבוד" in d.inner_text(), "a right answer")
    check(not pg.evaluate("document.documentElement.scrollWidth > innerWidth"), "no sideways scroll on a phone")
    pg.screenshot(path="/tmp/quiz-he.png")
    # the chapter's questions at its end, and a missed one going to Review
    r = pg.evaluate("JSON.parse(localStorage.getItem('pearls:lists')).review")
    check([(x["id"], x["secs"]) for x in r] == [("05-12", [1])], "the wrong answer earlier put the chapter on Review")
    pg.evaluate("localStorage.removeItem('pearls:lists')"); pg.reload(); pg.wait_for_timeout(1500); walk(pg)
    start = pg.query_selector("#reader > .phq-chapter > button")
    check(start is not None and start.inner_text() == "שאלות על הפרק", "a button for the chapter's questions at the end")
    before = len({s for s, _ in asked}); start.click(); pg.wait_for_timeout(2500)
    box = pg.query_selector("#reader > .phq-chapter")
    check(len({s for s, _ in asked}) >= before and re.search(r"מדור 1 מתוך \d+", box.inner_text()), "one question at a time, saying how far the end is")
    box.query_selector('input[value="%s"]' % A).check(); box.query_selector('button[type="submit"]').click(); pg.wait_for_timeout(400)
    review = lambda: pg.evaluate("JSON.parse(localStorage.getItem('pearls:lists') || '{}').review || []")
    r = review()
    check(len(r) == 1 and r[0]["id"] == "05-12" and r[0]["secs"] == [1] and r[0]["due"] - r[0]["at"] > 2 * 864e5, f"a missed question puts the section on Review for in a few days {r}")
    check("נשמר ברשימה" in box.inner_text(), "and says so")
    box.query_selector(".phq-kept button").click(); pg.wait_for_timeout(200)
    check(review() == [], "which can be undone")
    box.query_selector("button.btn.gold:has-text('השאלה הבאה')").click(); pg.wait_for_timeout(200)
    check("אלה כל השאלות בפרק." in box.inner_text() and not re.search(r"\d\s*/\s*\d|%", box.inner_text()), "ends plainly, with no score")
    box.query_selector("button").click(); pg.wait_for_timeout(200)
    check(box.inner_text().strip() == "שאלות על הפרק", "closing goes back to the button")
    limit["get"] = True; pg.reload(); pg.wait_for_timeout(1500)
    pg.query_selector("#sec-1").evaluate("e => scrollTo(0, scrollY + e.getBoundingClientRect().bottom - 500)"); pg.wait_for_timeout(900)
    box = pg.query_selector("#reader > .phq-chapter"); n = len(asked); box.query_selector("button").click(); pg.wait_for_timeout(500)
    check(len(asked) == n, "the chapter's first question is already here: no new request")
    box.query_selector('input[value="%s"]' % B).check(); box.query_selector('button[type="submit"]').click(); pg.wait_for_timeout(400)
    box.query_selector("button.btn.gold:has-text('השאלה הבאה')").click(); pg.wait_for_timeout(500)
    check("מגבלת השימוש" in box.inner_text() and "אלה כל השאלות" not in box.inner_text(), "a limit in the middle says so, not that the chapter is over")
    limit["get"] = False; pg.wait_for_timeout(1100); box.query_selector("button.btn.gold:has-text('נסה שוב')").click(); pg.wait_for_timeout(600)
    check("אלה כל השאלות בפרק." in box.inner_text(), "and it goes on from there when tried again")
    pg.context.close()
    # Question first (Settings): the question at the top of the section, open, checked only once its end has been reached
    posted.clear()
    pg = page(b, "he", ",quizFirst:true"); pg.wait_for_timeout(800)
    d = pg.query_selector("#sec-1 .phq")
    order = pg.evaluate("() => { const s = document.querySelector('#sec-1'), k = [...s.children]; return [k.findIndex(e => e.matches('.phq-slot')), k.findIndex(e => e.matches('.hebslot, .heb-orig, .en-body'))]; }")
    check(d is not None and d.get_attribute("open") is not None and order[0] < order[1], f"the question sits open at the top of the section {order}")
    d.query_selector('input[value="%s"]' % B).check(); pg.wait_for_timeout(100)
    send = d.query_selector('button[type="submit"]')
    check(send.is_disabled() and "לפני הקריאה" in d.inner_text() and not posted, "an answer can be chosen, but the check waits for the end of the section")
    pg.query_selector("#sec-1 > .phq-end").scroll_into_view_if_needed(); pg.wait_for_timeout(400)
    end = pg.inner_text("#sec-1 > .phq-end")
    check("מחכה לבדיקה" in end and not send.is_disabled() and "הגעתם לסוף המדור" in d.inner_text(), "at the end it says the answer is waiting, and the check opens")
    pg.click("#sec-1 > .phq-end button"); pg.wait_for_timeout(300)
    check(pg.evaluate("document.activeElement.type === 'submit'"), "the button there takes you back to Send")
    send.click(); pg.wait_for_timeout(400)
    check(posted and "כל הכבוד" in d.inner_text(), "then their quiz checks it as usual")
    pg.context.close()
    pg = page(b, "en", ",quizFirst:true"); pg.wait_for_timeout(800)
    d = pg.query_selector("#sec-1 .phq")
    d.query_selector('input[value="%s"]' % B).check(); pg.wait_for_timeout(100)
    check(d.get_attribute("open") is not None and "before you read" in d.inner_text() and d.query_selector('button[type="submit"]').is_disabled(), "question first works in a translation, in its language")
    pg.query_selector("#sec-1 > .phq-end").scroll_into_view_if_needed(); pg.wait_for_timeout(400)
    check("Go to my answer" in pg.inner_text("#sec-1 > .phq-end"), "and the line at the end is in that language too")
    pg.context.close()
    check(not errors, f"no page errors {errors[:2]}")
    b.close()
print(f"quiz: {ok}/{total}")
sys.exit(0 if ok == total else 1)
