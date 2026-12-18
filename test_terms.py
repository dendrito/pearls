"""Hebrew terms explained (www/terms.js, 17 Dec 2026): in an AI Portuguese chapter, Hebrew terms the translation keeps
have a dotted underline and open a card with their meaning and how to say them; the first lechatchilá / bediavad in a
section carries its meaning in brackets; Settings → Language → "Explain Hebrew terms" off removes both. Must end
"terms: N/N"."""
import os, pathlib
from playwright.sync_api import sync_playwright
url = pathlib.Path(__file__).parent.joinpath("www/index.html").resolve().as_uri()
results, errors = [], []
def check(name, ok): results.append(ok); print(("ok   " if ok else "FAIL ") + name)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", args=["--allow-file-access-from-files"])
    pg = b.new_page(viewport={"width": 390, "height": 844})
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.route("**/*", lambda r: r.abort() if r.request.url.startswith("http") else r.continue_())
    pg.goto(url); pg.wait_for_timeout(400)
    pg.click('#onbChips [data-tag="shabbat"]'); pg.click("#onbGo"); pg.wait_for_timeout(300)
    pg.evaluate("PEARLS.setLang('pt')"); pg.goto(url + "#ch-17-30"); pg.wait_for_timeout(900)
    n = pg.evaluate("document.querySelectorAll('#reader .ai-sec .hterm').length")
    check(f"terms are marked in an AI chapter ({n})", n > 5)
    check("lechatchilá is a term", pg.evaluate("[...document.querySelectorAll('#reader .hterm')].some(i => i.dataset.term === 'lechatchilá')"))
    check("its meaning in brackets at first use", pg.evaluate("[...document.querySelectorAll('#reader .hterm')].some(i => i.dataset.term === 'lechatchilá' && (i.nextSibling||{}).data && i.nextSibling.data.startsWith(' (idealmente)'))"))
    check("terms are focusable buttons", pg.evaluate("(() => { const i = document.querySelector('#reader .hterm'); return i.getAttribute('role') === 'button' && i.tabIndex === 0; })()"))
    pg.evaluate("[...document.querySelectorAll('#reader .hterm')].find(i => i.dataset.term === 'lechatchilá').click()"); pg.wait_for_timeout(200)
    card = pg.evaluate("(document.querySelector('.dialog .hterm-card')||{}).innerText || ''")
    check("tapping opens the card with meaning and how to say it", "le-chat-chi-LÁ" in card and "ideal" in card and "לכתחילה" in card)
    check("the card is in Portuguese", pg.evaluate("document.querySelector('.dialog .hterm-card').lang") == "pt")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(150)
    check("Escape closes it", pg.evaluate("!document.querySelector('.dialog')"))
    pg.evaluate("[...document.querySelectorAll('#reader .hterm')].find(i => i.checkVisibility()).focus()"); pg.keyboard.press("Enter"); pg.wait_for_timeout(200)
    check("Enter on a term opens the card", pg.evaluate("!!document.querySelector('.dialog .hterm-card')"))
    pg.keyboard.press("Escape")
    pg.evaluate("PEARLS.state.prefs.terms = false; PEARLS.render && PEARLS.render()"); pg.goto(url + "#ch-07-12"); pg.goto(url + "#ch-17-30"); pg.wait_for_timeout(900)
    check("switch off: no marks", pg.evaluate("document.querySelectorAll('#reader .hterm').length") == 0)
    check("switch off: no meanings in brackets", pg.evaluate("!/(idealmente)|(depois de feito)/.test(document.querySelector('#reader').innerText.replace(/[()]/g, m => m))") and pg.evaluate("!document.querySelector('#reader').innerText.includes('(idealmente)')"))
    pg.evaluate("PEARLS.state.prefs.terms = true; PEARLS.setLang('en')"); pg.goto(url + "#ch-01-06"); pg.wait_for_timeout(700)
    check("official English gets nothing", pg.evaluate("document.querySelectorAll('#reader .hterm').length") == 0)
    # the cards say what a word means and leave the rules to the book (Har Bracha: no halakhic content of our own)
    rules = pg.evaluate("PEARLS_TERMS.list('pt').filter(e => /24 horas|proibid|palha|quil[oô]metro|nunca se anula|não se anula|cm\\b|metro|castigo|puni[çc]/.test(e.m)).map(e => e.f[0])")
    check("no card states a rule or a measure", rules == [])
    if rules: print(rules)
    check("meonen is the soothsayer (מעונן), as every chapter uses it", pg.evaluate("(() => { const e = PEARLS_TERMS.list('pt').find(e => e.f[0] === 'meonen'); return e.he === 'מעונן' && /adivinh/i.test(e.m); })()"))
    pg.evaluate("PEARLS.setLang('pt')"); pg.goto(url + "#ch-20-20"); pg.wait_for_timeout(900)
    check("a term the sentence explains itself gets no card (stam = anonymous ruling, 20-20)",
          pg.evaluate("[...document.querySelectorAll('#reader .ai-sec i')].some(i => i.textContent === 'stam' && /anônimo \\($/.test((i.previousSibling||{}).data||'') && !i.classList.contains('hterm'))"))
    pg.goto(url + "#ch-17-32"); pg.wait_for_timeout(900)
    check("nor where a closing quote stands between the term and its meaning (“ben yomo” (do mesmo dia), 17-32)",
          pg.evaluate("[...document.querySelectorAll('#reader .ai-sec i')].some(i => i.textContent === 'ben yomo' && /^” \\(do mesmo dia\\)/.test((i.nextSibling||{}).data||'') && !i.classList.contains('hterm'))"))
    pg.evaluate("PEARLS.setLang('en')")
    check("no page errors", not errors)
    if errors: print(errors[:3])
    b.close()
print(f"terms: {sum(results)}/{len(results)}")
