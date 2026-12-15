"""Piper and the device voices read Hebrew words through eSpeak's English rules, so Pearls gives them a list of
respellings (www/pearls-lexicon-piper.tsv, made by tools/make_piper_lexicon.py) on top of Estante's own. Served over
http, as on the web: the list loads beside Estante's, Estante keeps its words, Kokoro doesn't get it, a sentence comes
out respelled, and a long section is prepared quickly. Must end "piper lexicon: N/N"."""
import os, threading, http.server, functools, re
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__))
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=os.path.join(here, "www")))
http.server.SimpleHTTPRequestHandler.log_message = lambda *a: None
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{srv.server_port}/index.html"
ok = total = 0
def check(name, cond, info=""):
    global ok, total
    total += 1; ok += bool(cond); print(("PASS " if cond else "FAIL ") + name + ("" if cond else f"  [{info}]"))
rows = [l.rstrip("\n").split("\t") for l in open(os.path.join(here, "www", "pearls-lexicon-piper.tsv"), encoding="utf-8") if "\t" in l and not l.startswith("#")]
check("the list has the books' Hebrew words", len(rows) > 1500 and {"shabbat", "berakha", "peninei", "halakha", "mitzva"} <= {r[0] for r in rows}, len(rows))
check("every respelling is plain letters and hyphens, so no voice spells it out", all(re.fullmatch(r"[a-z][a-z-]*", r[1]) for r in rows), [r for r in rows if not re.fullmatch(r"[a-z][a-z-]*", r[1])][:3])
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route(re.compile(r"^https://"), lambda r: r.abort())
    pg.goto(url); pg.wait_for_function("!!(window.PEARLS && window.Voice && Voice.prepare)")
    n = pg.evaluate("PEARLS.voiceLex('piper').then(l => l.length)")
    k = pg.evaluate("PEARLS.voiceLex('kokoro').then(l => l.length)")
    check("Piper gets Estante's list and Pearls' (each word also capitalised)", n > 3000, n)
    check("Kokoro keeps only its own list", 0 < k < 200, k)
    s = pg.evaluate("""PEARLS.voiceLex('piper').then(lex => PEARLS.forEngine('piper', Voice.prepare(
      'On Shabbat, Moshe says the berakha over the ḥalla, as Peninei Halakha explains (SA OḤ 167:1).', 'eng', lex)))""")
    check("a sentence comes out respelled, Estante's Moshe kept", all(w in s for w in ("Shah-baht", "Mo-sheh", "beh-rah-hah", "hah-lah", "Peh-nee-nay Hah-lah-hah")), s)
    ms = pg.evaluate("""(async () => { const lex = await PEARLS.voiceLex('piper'); const t = 'Shabbat and the berakhot of Pesaḥ. '.repeat(60);
      const t0 = performance.now(); for (let i = 0; i < 5; i++) Voice.prepare(t, 'eng', lex); return (performance.now() - t0) / 5; })()""")
    check("a 2,000-letter section is prepared in under 150 ms", ms < 150, f"{ms:.0f} ms")
    check("no page errors", not errs, errs)
    b.close()
srv.shutdown()
print(f"piper lexicon: {ok}/{total}")
