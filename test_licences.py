"""Open-source licences: the Credits page lists them, #licences shows every entry with its licence text, and every
licence-text key in www/licences.js exists. Must end "licences: N/N"."""
import os, json, re
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); url = "file://" + os.path.join(here, "www", "index.html")
ok, fails, errors = 0, [], []
def check(c, n):
    global ok
    if c: ok += 1
    else: fails.append(n); print("FAIL:", n)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(); pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.goto(url); pg.wait_for_timeout(800)
    pg.evaluate("window.PEARLS_LAZY ? PEARLS_LAZY.need('licences') : 0")   # the list loads with its page (www/lazy.js)
    d = pg.evaluate("window.PEARLS_LICENCES")
    items = [i for g in d["groups"] for i in g["items"]]
    check(len(items) >= 15, "entries")
    check(all(i["text"] in d["texts"] or i["text"] == "" for i in items), "every text key exists")
    check(all(i["name"] and i["by"] and i["lic"] for i in items), "name, maker and licence on every entry")
    for need in ["Kokoro", "Piper", "eSpeak", "ONNX", "Nakdimon", "Electron", "Shofar", "Open Font", "Sefaria"]:
        check(any(need in i["name"] for i in items), "lists " + need)
    check("Apache License" in d["texts"]["apache"] and "SIL OPEN FONT LICENSE" in d["texts"]["ofl"].upper(), "licence texts")
    pg.evaluate("location.hash='#credits'"); pg.wait_for_timeout(400)
    t = pg.inner_text(".view")
    check("Open-source licences" in t and "Kokoro-82M" in t and "Apache-2.0" in t, "Credits lists them")
    pg.evaluate("location.hash='#licences'"); pg.wait_for_timeout(400)
    t = pg.inner_text(".view")
    check("Open-source licences" in t and "GPL-3.0" in t, "#licences page")
    check(pg.locator(".view details").count() >= 8, "licence text folds")
    pg.locator(".view details summary").first.click()
    check("Apache License" in pg.inner_text(".view details[open] pre") or "Permission" in pg.inner_text(".view details[open] pre"), "fold opens text")
    check(not errors, "no page errors " + str(errors))
    b.close()
print(f"licences: {ok}/{ok+len(fails)}")
