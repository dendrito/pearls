"""Share (a section, or selected words): native share sheet with copy as the fallback; every share is short, carries the
credit and the ph.yhb.org.il link, marks AI translations, and never links the private site. Offline. Must end "share: N/N"."""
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
    def run(native, ch):
        pg = b.new_page(viewport={"width": 390, "height": 844}, user_agent=("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1" if native else None) or None)
        pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.route("**/*", lambda r: r.abort() if r.request.url.startswith("http") else r.continue_())
        pg.add_init_script("window.__sh=[];window.__cp=[];" + ("navigator.share=async d=>{window.__sh.push(d)};" if native else "Object.defineProperty(navigator,'share',{value:undefined});") +
            "Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>{window.__cp.push(t)}}});")
        pg.goto(url); pg.wait_for_timeout(300)
        if pg.query_selector("#onbGo"): pg.click("#onbGo"); pg.wait_for_timeout(300)
        pg.evaluate(f"location.hash='#ch-{ch}'"); pg.wait_for_timeout(1500)
        return pg
    for ch, label, ai in [("05-01", "official", False), ("20-01", "AI", True)]:
        pg = run(True, ch)
        if not pg.query_selector('[data-act="sharesec"]'): pg.wait_for_timeout(2000)
        pg.click('#sec-1 [data-act="sharesec"]'); pg.wait_for_timeout(300)
        sh = pg.evaluate("window.__sh")
        check(len(sh) == 1, f"{label}: Share opens the native sheet")
        t = sh[0]["text"] if sh else ""
        check("Rabbi Eliezer Melamed" in t and "Yeshivat Har Bracha" in t, f"{label}: credit")
        check(f"https://ph.yhb.org.il/" in t and f"{ch}-01/" in t and "pearlsph.com/#ch-" in t and "pearls.pages" not in t, f"{label}: links to the PH page and to Pearls")
        check(len(t) < 600, f"{label}: short ({len(t)} letters)")
        check(("AI translation" in t) == ai, f"{label}: AI label {'present' if ai else 'absent'}")
        check("Save" not in t.split("\n\n—")[0][-12:] and "Report" not in t, f"{label}: no button words")
        # selection
        pg.evaluate("""()=>{const s=document.querySelector('#sec-1 p');const r=document.createRange();r.selectNodeContents(s);const x=getSelection();x.removeAllRanges();x.addRange(r)}""")
        pg.wait_for_timeout(300)
        check(pg.is_visible(".sharepill") and pg.is_visible(".reppill:not(.sharepill)"), f"{label}: selecting offers Share these words and Report")
        pg.click(".sharepill"); pg.wait_for_timeout(300)
        sh = pg.evaluate("window.__sh")
        check(len(sh) == 2 and "Peninei Halakha" in sh[1]["text"] and ("AI translation" in sh[1]["text"]) == ai, f"{label}: selection share carries credit{' and AI label' if ai else ''}")
        pg.close()
    # a computer whose browser HAS navigator.share (Mac Chrome) still gets Pearls' own sheet first
    pg = b.new_page(viewport={"width": 1100, "height": 800})
    pg.add_init_script("window.__sh=[];navigator.share=async d=>{window.__sh.push(d)};")
    pg.route("**/*", lambda r: r.abort() if r.request.url.startswith("http") else r.continue_())
    pg.goto(url); pg.wait_for_timeout(300)
    if pg.query_selector("#onbGo"): pg.click("#onbGo"); pg.wait_for_timeout(300)
    pg.evaluate("location.hash='#ch-05-01'"); pg.wait_for_timeout(1800)
    pg.click('#sec-1 [data-act="sharesec"]'); pg.wait_for_timeout(300)
    check(pg.is_visible(".dialog >> text=WhatsApp") and not pg.evaluate("window.__sh").__len__(), "computer with navigator.share: our sheet opens, not the system's copy-link sheet")
    pg.screenshot(path="/tmp/share-desktop.png")
    pg.click(".dialog [data-shmore]"); pg.wait_for_timeout(200)
    check(len(pg.evaluate("window.__sh")) == 1, "More… reaches the system share sheet")
    pg.close()
    pg = run(False, "05-01")
    pg.click('#sec-1 [data-act="sharesec"]'); pg.wait_for_timeout(300)
    check(pg.is_visible(".dialog") and all(pg.is_visible(f".dialog >> text={n}") for n in ["WhatsApp", "Email", "Telegram", "Instagram"]), "no native share: a sheet offers WhatsApp, Telegram, Email, Instagram")
    pg.evaluate("window.__open=[];window.open=(u)=>{window.__open.push(u)}")
    pg.click('.dialog [data-sh="0"]'); pg.wait_for_timeout(200)
    op = pg.evaluate("window.__open")
    check(bool(op) and (op[-1] or "").startswith("https://wa.me/?text=") and "ph.yhb.org.il" in op[-1], "WhatsApp opens with the text filled in")
    pg.click('#sec-1 [data-act="sharesec"]'); pg.wait_for_timeout(300); pg.click('.dialog [data-shcopy]'); pg.wait_for_timeout(300)
    cp = pg.evaluate("window.__cp")
    check(len(cp) == 1 and "ph.yhb.org.il" in cp[0], "Copy text copies with credit and link")
    # long selection is capped
    pg.evaluate("""()=>{const s=document.querySelector('#sec-1');const r=document.createRange();r.selectNodeContents(s);const x=getSelection();x.removeAllRanges();x.addRange(r)}""")
    pg.wait_for_timeout(300); pg.click(".sharepill"); pg.wait_for_timeout(300); pg.click('.dialog [data-shcopy]'); pg.wait_for_timeout(300)
    cp = pg.evaluate("window.__cp")
    check(len(cp) == 2 and len(cp[1]) < 600, "a huge selection is cut short")
    check(not errors, f"no page errors {errors}")
    b.close()
print(f"share: {ok}/{ok+len(fails)}")
