"""Search sweep: a fixed list of real searches in en, es, pt, fr and he, each with the chapter that must come first
(or, where two chapters are a fair answer, that must be among the first N). Any change to the search, the word lists
or the concept dictionary that moves one of them fails here. Offline. Must end "search sweep: N/N".
Add a search the moment a reader finds one that goes wrong: put it in SWEEP with the chapter it should find."""
import os, sys
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__))
url = "file://" + os.path.join(here, "www", "index.html")
# (language, typed, chapter id, how many results from the top it may sit in: 1 = first)
SWEEP = [
 ("en", "kiddush", "01-06", 1), ("en", "havdala", "01-08", 1), ("en", "shofar", "15-04", 1), ("en", "tefillin", "21-03", 1),
 ("en", "tzitzit", "21-01", 1), ("en", "shehecheyanu", "10-17", 1), ("en", "bensching", "10-04", 1),
 ("en", "grace after meals", "10-04", 1), ("en", "lighting candles friday", "01-04", 1), ("en", "candle lighting", "01-04", 1),
 ("en", "sabbath candles", "01-04", 1), ("en", "muktzeh", "01-23", 1), ("en", "eruv", "01-29", 3), ("en", "tachanun", "03-17", 1),
 ("en", "lashon hara", "08-01", 1), ("en", "tevilat kelim", "17-31", 1), ("en", "waiting between meat and milk", "17-26", 1),
 ("en", "mikveh", "18-10", 1), ("en", "niddah", "18-01", 1), ("en", "sukka", "13-02", 1), ("en", "megilla", "05-15", 1),
 ("en", "omer", "05-02", 1), ("en", "chametz", "04-02", 3), ("en", "passover seder", "04-16", 1), ("en", "lulav", "13-04", 2),
 ("en", "yom kippur", "15-06", 1), ("en", "tisha b'av", "05-09", 2), ("en", "carrying outside on shabbat", "01-21", 1),
 ("en", "can I carry my keys", "01-21", 1), ("en", "amidah", "02-17", 1), ("en", "kaddish", "02-04", 1), ("en", "mourning", "11-10", 1),
 ("en", "hanukkah", "05-11", 1), ("en", "conversion", "19-01", 1), ("en", "blessings before eating", "10-01", 1),
 ("en", "fruit blessing", "10-08", 1), ("en", "fish with milk", "17-36", 3), ("en", "taxes", "06-06", 1),
 ("es", "kidush", "01-06", 1), ("es", "ayuno", "05-07", 2), ("es", "oración", "02-17", 1), ("es", "velas de shabat", "01-04", 1),
 ("es", "carne y leche", "17-26", 2), ("es", "luto", "11-10", 1), ("es", "tefilín", "21-03", 1), ("es", "lavado de manos", "10-02", 1),
 ("pt", "jejum", "05-07", 2), ("pt", "velas de shabat", "01-04", 1), ("pt", "carne e leite", "17-25", 2), ("pt", "luto", "11-10", 1),
 ("pt", "tefilin", "21-03", 1), ("pt", "cashrut", "17-22", 3),
 # Bible books: the Portuguese text has the Hebrew names, readers may type the Portuguese ones
 ("pt", "salmos", "02-23", 1), ("pt", "tehilim", "02-23", 1), ("pt", "lamentações", "05-10", 2), ("pt", "eichá", "05-10", 2),
 ("fr", "allumage des bougies", "01-04", 1), ("fr", "viande et lait", "17-26", 2), ("fr", "deuil", "11-10", 1),
 ("fr", "jeûne", "05-07", 2), ("fr", "téfillines", "21-03", 1),
 ("he", "קידוש", "01-06", 3), ("he", "הבדלה", "01-08", 1), ("he", "תענית", "05-07", 4), ("he", "הדלקת נרות", "01-04", 3),
 ("he", "מוקצה", "01-23", 2), ("he", "בשר בחלב", "17-25", 2), ("he", "תפילין", "21-03", 1), ("he", "ציצית", "21-01", 1),
 ("he", "שופר", "15-04", 1), ("he", "אבלות", "11-10", 1), ("he", "נידה", "18-01", 1), ("he", "ברכת המזון", "10-04", 1),
 ("he", "עירוב", "01-29", 3),
 # a joined prefix, a shorter spelling, points, abbreviations (Hebrew audit, 20 Dec 2026)
 ("he", "בקידוש", "01-06", 3), ("he", "לקידוש", "01-06", 3), ("he", "שקידוש", "01-06", 3), ("he", "והקידוש", "01-06", 3),
 ("he", "בהבדלה", "01-08", 1), ("he", "ותפילין", "21-03", 1), ("he", "בשופר", "15-04", 1), ("he", "המגילה", "05-15", 1),
 ("he", "חנכה", "05-11", 2), ("he", "חֲנֻכָּה", "05-11", 2), ("he", "סכה", "13-02", 2), ("he", "סֻכָּה", "13-02", 2),
 ("he", "קדוש", "01-06", 3), ("he", "תפלין", "21-03", 2), ("he", "תְּפִלִּין", "21-03", 2), ("he", "מגלה", "05-15", 1),
 ("he", "ערוב", "01-29", 3), ("he", 'לשה"ר', "08-01", 1), ("he", "לשה״ר", "08-01", 1), ("he", 'יוה"כ', "15-06", 2),
 ("he", 'ברהמ"ז', "10-04", 1), ("he", "שמיטה", "16-01", 1), ("he", 'ר"ה', "15-03", 1), ("he", 'חוה"מ', "12-10", 2),
]
ok, fails, errors = 0, [], []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", args=["--allow-file-access-from-files"])
    pg = b.new_page(viewport={"width": 390, "height": 844})
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.route("**/*", lambda r: r.abort() if r.request.url.startswith("http") else r.continue_())
    pg.goto(url); pg.wait_for_timeout(500)
    cur = None
    for lang, q, want, top in SWEEP:
        if lang != cur:   # one reading language at a time; the word indexes load on the first search
            pg.evaluate(f"PEARLS.state.prefs.read = '{lang}'"); pg.evaluate("location.hash='#home'"); pg.wait_for_timeout(200)
            pg.evaluate("location.hash='#search'"); pg.wait_for_selector("#q"); cur = lang
            pg.fill("#q", "shabbat"); pg.dispatch_event("#q", "input"); pg.wait_for_timeout(3000)
        pg.fill("#q", q); pg.dispatch_event("#q", "input"); pg.wait_for_timeout(450)
        r = pg.eval_on_selector_all("#results .trk[data-id]", "es => es.map(e => e.dataset.id)")[:top]
        if want in r: ok += 1
        else:
            fails.append((lang, q)); print(f"FAIL: {lang} “{q}” should find {want} in the first {top}; got {r}")
    b.close()
for e in errors: print("page error:", e)
print(f"search sweep: {ok}/{len(SWEEP)}" if not fails and not errors else f"search sweep: {ok}/{len(SWEEP)} ({len(fails)} wrong, {len(errors)} page errors)")
sys.exit(1 if fails or errors else 0)
