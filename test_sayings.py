"""Home's saying card: the sayings are word for word from the sections they cite, AI ones are marked AI, the card
offers "A pearl for you", credits and links back, shows only short sayings in Har Bracha's own translation, follows the reading language and doesn't repeat a recent saying.
Must end "sayings: N/N"."""
import os, re, json, html
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); W = os.path.join(here, "www")
shots = os.path.join(here, "shots"); os.makedirs(shots, exist_ok=True)
url = "file://" + os.path.join(W, "index.html")
ok, total = 0, 0
def check(cond, label):
    global ok, total
    total += 1; ok += bool(cond); print(("ok  " if cond else "FAIL"), label)

# 1. the data: every saying stands word for word in its section, with the right kind
def plain(h):
    h = re.sub(r"<sup.*?</sup>", "", h, flags=re.S); h = re.sub(r"<[^>]+>", "", h); return re.sub(r"\s+", " ", html.unescape(h))
def load(path):
    t = open(path, encoding="utf8").read(); return json.loads(t[t.index("(") + 1:t.rindex(")")]) if "PH_BOOK_LOAD" in t[:200] else json.loads(t[t.index("{"):t.rindex("}") + 1])
def section(lang, ch, sec):
    num = lambda s: int(s["slug"].split("-")[-1])
    if lang == "en":
        p = os.path.join(W, "en", ch + ".js")
        if os.path.exists(p): return "o", next((plain(s["content"]["rendered"]) for s in load(p) if num(s) == sec), "")
        j = load(os.path.join(W, "books", ch + ".js"))
        return "a", next((plain(s["body_en"]) for s in j["sections"] if num(s) == sec), "")
    j = load(os.path.join(W, "xl", lang, ch + ".js"))
    return ("o" if j.get("translator") == "official" else "a"), next((plain(s["body"]) for s in j["sections"] if num(s) == sec), "")
src = open(os.path.join(W, "sayings.js"), encoding="utf8").read()
S = json.loads(src[src.index("{"):src.rindex("}") + 1])
for lang in ["en", "es", "pt", "fr"]:
    bad, kind = [], []
    for ch, sec, text, by in S.get(lang, []):
        k, body = section(lang, ch, sec)
        if re.sub(r"\s+", " ", text) not in body: bad.append(f"{ch}:{sec} {text[:40]}")
        if k != by: kind.append(f"{ch}:{sec}")
    check(len(S.get(lang, [])) >= 50, f"{lang}: {len(S.get(lang, []))} sayings")
    check(not bad, f"{lang}: every saying is word for word in its section {bad[:3]}")
    check(not kind, f"{lang}: official and AI marked as their chapters are {kind[:3]}")
    check(len({e[2] for e in S[lang]}) == len(S[lang]), f"{lang}: no saying twice")

# 2. the card
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", args=["--allow-file-access-from-files"])
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    pg = ctx.new_page(); pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.route("**/*", lambda r: r.abort() if r.request.url.startswith("http") else r.continue_())
    pg.goto(url); pg.wait_for_timeout(300)
    if pg.query_selector("#onbGo"):
        pg.click('#onbChips [data-tag="shabbat"]'); pg.click("#onbGo"); pg.wait_for_timeout(300)
    first = pg.evaluate("[...document.querySelector('.view').children].find(e => !e.matches('.homechips, .newver')).className")   # under the filter chips and the "New version" notice, which is there until it is closed
    check("saying" in first, f"the card opens Home ({first})")
    card = lambda: pg.query_selector(".saying")
    check("A pearl for you" in card().inner_text() and "Hey Pearl" not in card().inner_text(), "offers A pearl for you (Hey Pearl! was removed)")
    q = lambda: pg.inner_text(".say-q")
    t0 = q(); e0 = next((e for e in S["en"] if e[2] == t0), None)
    check(e0 is not None, "the quote is one of the English sayings, unchanged")
    cred = pg.get_attribute(".saying .phcredit a", "href") or ""
    check("Rabbi Eliezer Melamed" in pg.inner_text(".saying .phcredit") and cred.startswith("https://ph.yhb.org.il/"), f"credit and link back ({cred})")
    if e0: check(cred.endswith(f"{e0[0]}-{e0[1]:02d}/") and (("/en/" in cred) == (e0[3] == "o")), "the link is that section, in English for official text, Hebrew behind AI")
    check(e0 and e0[3] == "o" and len(e0[2]) <= 140 and "ai translation" not in card().inner_text().lower(), "a short saying in Har Bracha's own words, no AI")
    check("every learner" not in card().inner_text().lower() and not pg.query_selector(".say-sub"), "no 'every learner is a pearl' line")
    card().screenshot(path=f"{shots}/saying-en.png")
    pg.click(".saying [data-act=saynext]"); pg.wait_for_timeout(100)
    check(q() != t0, "Another saying changes it")
    pg.goto(url + "#library"); pg.wait_for_timeout(200); pg.goto(url + "#home"); pg.wait_for_timeout(200)
    t1 = q(); check(t1 != t0, "the same open keeps the saying it chose (after Another)")
    seen = {t0, t1}
    for _ in range(6):
        pg.reload(); pg.wait_for_timeout(250); seen.add(q())
    check(len(seen) == 8, f"eight opens, eight different sayings ({len(seen)})")
    pg.click(".saying [data-act=resumeread]"); pg.wait_for_timeout(500)
    check(pg.evaluate("location.hash").startswith("#ch-"), "Read it opens the chapter")
    # Spanish reader
    pg.evaluate("""() => { const p = JSON.parse(localStorage.getItem('pearls:prefs') || '{}'); p.read = 'es'; localStorage.setItem('pearls:prefs', JSON.stringify(p)); }""")
    pg.goto(url + "#home"); pg.reload(); pg.wait_for_timeout(300)
    check("Una perla para ti" in card().inner_text() and "Hola, Perla" not in card().inner_text(), "Español offers Una perla para ti")
    te = q(); ee = next((e for e in S["es"] if e[2] == te), None)
    check(ee is not None and pg.get_attribute(".say-q", "lang") == "es", "and quotes a Spanish saying")
    if ee: check(ee[3] == "o" and len(ee[2]) <= 160 and "official translation" in pg.evaluate("PEARLS_UI.en(document.querySelector('.saying'))").lower() and "ai translation" not in pg.evaluate("PEARLS_UI.en(document.querySelector('.saying'))").lower(), "Spanish: short, official, labelled official")
    card().screenshot(path=f"{shots}/saying-es.png")
    pg.evaluate("""() => { const p = JSON.parse(localStorage.getItem('pearls:prefs') || '{}'); p.read = 'pt'; localStorage.setItem('pearls:prefs', JSON.stringify(p)); }""")
    pg.reload(); pg.wait_for_timeout(300)
    check(not pg.query_selector(".saying"), "Português (no official saying yet): no card, rather than English in a Portuguese interface")
    pg.evaluate("""() => { const p = JSON.parse(localStorage.getItem('pearls:prefs') || '{}'); p.read = 'he'; localStorage.setItem('pearls:prefs', JSON.stringify(p)); }""")
    pg.reload(); pg.wait_for_timeout(300)
    check(not pg.query_selector(".saying"), "Hebrew reading: no card (the Hebrew isn't bundled), rather than English in a Hebrew interface")
    ow = pg.evaluate("document.documentElement.scrollWidth")
    check(ow <= 390, f"no overflow ({ow})")
    pg.emulate_media(color_scheme="dark")
    b.close()
check(not errors, f"no page errors {errors[:2]}")
print(f"sayings: {ok}/{total}")
