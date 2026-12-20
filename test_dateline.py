"""Home's date line (the line above the poster: "14 Nisan 5787 · Pesaḥ in 3 days") in every interface language, through
a whole Hebrew year (5787, a leap year, plus Shevat to Nisan of 5788, a common year, for plain Adar).
The clock is moved day by day (Playwright's fake clock), Home is reloaded and the line is read in English, then the page
is read again in es, pt, fr and he on one day of each Hebrew month. Every English label seen, and the same calendar
names with "today", "tomorrow", "in N days" and "day N of M", must have a translation in each language, and the
rendered Hebrew line must have no Latin letters. Offline, like test_app.py. Must end "dateline: N/N"."""
import datetime, os, re, sys
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__))
url = "file://" + os.path.join(here, "www", "index.html")
LANGS = ["es", "pt", "fr", "he"]
SPANS = [(datetime.date(2026, 9, 12), datetime.date(2027, 10, 2)), (datetime.date(2028, 1, 28), datetime.date(2028, 4, 26))]
STEP = 2
ok = total = 0
def check(name, cond, detail=""):
    global ok, total
    total += 1
    if cond: ok += 1
    else: print("FAIL", name, detail)
LINE = "(() => { const e = document.querySelector('.poster-body .eyebrow'); if (!e) return null; const h = e.querySelector('.hebdate'); return [h ? h.textContent : '', [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.nodeValue).join('').trim(), e.textContent]; })()"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", args=["--allow-file-access-from-files"])
    pg = b.new_page(viewport={"width": 390, "height": 844})
    errors = []
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.route("**/*", lambda r: r.abort() if r.request.url.startswith("http") else r.continue_())
    pg.clock.install(time=datetime.datetime(2026, 12, 22, 12))
    pg.goto(url); pg.wait_for_timeout(400)
    try:
        pg.click('#onbChips [data-tag="shabbat"]'); pg.click("#onbGo"); pg.wait_for_timeout(300)
    except Exception: pass
    pg.evaluate("PEARLS.setLang('en')")
    labels, months, names = {}, {}, set()   # English label -> first date; Hebrew month -> a date in it; calendar names
    for a, z in SPANS:
        d = a
        while d <= z:
            pg.clock.set_system_time(datetime.datetime(d.year, d.month, d.day, 12)); pg.reload()
            pg.wait_for_selector(".poster-body .eyebrow")
            heb, lab, _ = pg.evaluate(LINE)
            labels.setdefault(lab, d)
            mo = re.sub(r"^\d+ | \d+$", "", heb); months.setdefault(mo, d)
            for n in pg.evaluate("(window.PH_CAL ? PH_CAL.upcoming(new Date()) : []).map(o => o.name)"): names.add(n)
            d += datetime.timedelta(days=STEP)
    check("English labels found", len(labels) > 20, str(len(labels)))
    check("Hebrew months found (leap year and plain Adar)", {"Adar I", "Adar II", "Adar"} <= set(months), str(sorted(months)))
    # every label, and every calendar name in every form the line can take, has a translation
    forms = set(labels) | {f"{n} {w}" for n in names for w in ("today", "tomorrow", "in 12 days", "day 3 of 8")}
    for lang in LANGS:
        pg.evaluate("l => PEARLS.setLang(l)", lang); pg.wait_for_timeout(200)
        miss = pg.evaluate("ss => ss.filter(s => PEARLS_UI.t(s) === s && !PEARLS_UI.D[s] && !/^\\d/.test(s))", sorted(forms))
        check(f"[{lang}] every date-line label translated", not miss, "\n  " + "\n  ".join(miss[:40]))
        if lang == "he":
            latin = pg.evaluate("ss => ss.map(s => [s, PEARLS_UI.t(s)]).filter(([s, t]) => /[A-Za-z]/.test(t))", sorted(forms))
            check("[he] no Latin letters in a translated label", not latin, "\n  " + "\n  ".join(f"{s} -> {t}" for s, t in latin[:40]))
    # the rendered line, one day in each Hebrew month, in each language
    for mo, d in sorted(months.items(), key=lambda x: x[1]):
        pg.clock.set_system_time(datetime.datetime(d.year, d.month, d.day, 12)); pg.reload(); pg.wait_for_selector(".poster-body .eyebrow")
        for lang in LANGS:
            pg.evaluate("l => PEARLS.setLang(l)", lang); pg.wait_for_timeout(150)
            heb, lab, whole = pg.evaluate(LINE)
            pg.evaluate("PEARLS.setLang('en')"); pg.wait_for_timeout(100)
            en = pg.evaluate(LINE)[1]
            check(f"[{lang}] {d} ({mo}) line translated", lab != en or pg.evaluate("s => !!PEARLS_UI.D[s]", en), f"{whole!r}")
            if lang == "he": check(f"[he] {d} ({mo}) no Latin letters", not re.search("[A-Za-z]", whole), repr(whole))
    check("no page errors", not errors, "\n".join(errors[:5]))
    b.close()
print(f"dateline: {ok}/{total}")
sys.exit(0 if ok == total else 1)
