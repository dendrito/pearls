"""Install Pearls from the website: the offer on a phone's browser, and never elsewhere. Must end 'install: N/N'."""
import http.server, threading, functools, json
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a, **k): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory="www")); threading.Thread(target=srv.serve_forever, daemon=True).start()
U = f"http://127.0.0.1:{srv.server_port}/"
ok = 0; total = 0
def chk(n, c):
    global ok, total; total += 1; ok += bool(c); print(("  ok  " if c else "  FAIL ") + n)
IOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1"
AND = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36"
FIRE = "setTimeout(()=>{const e=new Event('beforeinstallprompt');e.prompt=()=>{window.__prompted=(window.__prompted||0)+1;return Promise.resolve()};e.userChoice=Promise.resolve({outcome:'dismissed'});window.dispatchEvent(e)},300)"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/opt/pw-browsers/chromium-1243/chrome-linux64/chrome")
    def page(ua=None, w=390, init="", prefs=None, touch=True):
        c = b.new_context(user_agent=ua, viewport={"width": w, "height": 800}, has_touch=touch, is_mobile=touch)
        pg = c.new_page(); pg.add_init_script("localStorage.setItem('pearls:interests','[\"shabbat\"]');" + (f"localStorage.setItem('pearls:prefs',{json.dumps(json.dumps(prefs))});" if prefs else "") + init)
        pg.goto(U); pg.wait_for_timeout(1500); return pg
    has = lambda pg: pg.locator(".installcard").count() > 0
    # iPhone
    pg = page(IOS); chk("iPhone browser: the offer shows on Home", has(pg))
    chk("it is slim (under 110px)", pg.locator(".installcard").bounding_box()["height"] < 110)
    an = "getComputedStyle(document.querySelector('.installcard .ins-go')).animationName"
    chk("Install pulses once when the card first shows", pg.evaluate(an) == "inspulse" and pg.evaluate("getComputedStyle(document.querySelector('.installcard .ins-go')).animationIterationCount") == "1")
    rm = b.new_context(user_agent=IOS, viewport={"width": 390, "height": 800}, has_touch=True, is_mobile=True, reduced_motion="reduce").new_page()
    rm.add_init_script("localStorage.setItem('pearls:interests','[\"shabbat\"]');"); rm.goto(U); rm.wait_for_timeout(1500)
    chk("and not at all under reduced motion", rm.evaluate(an) == "none")
    pg.screenshot(path="/tmp/ins-ios.png")
    pg.click("[data-act=installhow]"); chk("iPhone: three steps open in place", pg.locator(".installcard .ins-steps li").count() == 3 and "Add to Home Screen" in pg.inner_text(".installcard"))
    chk("iPhone: each step has its picture", pg.locator(".installcard .ins-fig").count() == 3)
    pg.screenshot(path="/tmp/ins-ios-steps.png")
    pg.click(".installcard .ins-link"); chk("No thanks removes it", not has(pg))
    pg.reload(); pg.wait_for_timeout(1000); chk("and it stays away after a reload", not has(pg))
    # iPhone, the x button
    pg = page(IOS); pg.click(".installcard .ins-x"); pg.reload(); pg.wait_for_timeout(1000); chk("the x is remembered too", not has(pg))
    CHR = IOS.replace("Version/17.5 Mobile/15E148 Safari/604.1", "CriOS/126.0.6478.153 Mobile/15E148 Safari/604.1")
    FXI = IOS.replace("Version/17.5 Mobile/15E148 Safari/604.1", "FxiOS/127.0 Mobile/15E148 Safari/605.1.15")
    pg = page(IOS); pg.click("[data-act=installhow]"); chk("Safari: three steps, each with a picture, ⋯ first and the toolbar tip", pg.locator(".installcard .ins-fig").count() == 3 and "toolbar" in pg.inner_text(".installcard") and "⋯" in pg.locator(".installcard .ins-steps li").first.inner_text())
    pg = page(CHR); pg.click("[data-act=installhow]"); tx = pg.inner_text(".installcard")
    chk("Chrome on iPhone: address bar, scroll down, Edit Actions", "address bar" in tx and "Scroll down" in tx and "Edit Actions" in tx and pg.locator(".installcard .ins-fig").count() == 3)
    pg.screenshot(path="/tmp/ins-chrome-steps.png")
    pg = page(FXI); pg.click("[data-act=installhow]"); chk("Firefox on iPhone: same steps, address-bar wording", has(pg) and "address bar" in pg.inner_text(".installcard"))
    FFA = "Mozilla/5.0 (Android 14; Mobile; rv:127.0) Gecko/127.0 Firefox/127.0"
    pg = page(FFA); pg.click("[data-act=installhow]"); chk("Firefox on Android: the ⋮ menu, then Add to Home screen", "⋮" in pg.inner_text(".installcard") and "Add to Home screen" in pg.inner_text(".installcard") and pg.locator(".installcard .ins-steps li").count() == 2)
    # Android
    pg = page(AND, init=FIRE); chk("Android: the offer shows once the browser allows it", has(pg))
    pg.screenshot(path="/tmp/ins-android.png")
    pg.click("[data-act=installgo]"); pg.wait_for_timeout(300); chk("Android: Install opens the browser's own prompt", pg.evaluate("window.__prompted") == 1)
    pg = page(AND); chk("Android with no prompt from the browser: nothing to offer", not has(pg))
    # never
    chk("a computer: no offer", not has(page(init=FIRE, touch=False, w=1200)))
    chk("an installed app (standalone): no offer", not has(page(IOS, init="const mm=matchMedia.bind(window);window.matchMedia=q=>/display-mode/.test(q)?{matches:true,addEventListener(){},removeEventListener(){}}:mm(q)")))
    chk("iOS home-screen app (navigator.standalone): no offer", not has(page(IOS, init="Object.defineProperty(navigator,'standalone',{value:true})")))
    chk("the Android app (PearlsNative): no offer", not has(page(AND, init="window.PearlsNative={info:()=>'{}'};" + FIRE)))
    chk("the Apple / Windows apps (PEARLS_SHELL): no offer", not has(page(IOS, init="window.PEARLS_SHELL='ios'")))
    chk("an iPad browser (wide, touch): offered", has(page(IOS, w=820)))
    # languages
    for lang, word in [("es", "Instalar Pearls"), ("pt", "Instalar o Pearls"), ("fr", "Installer Pearls"), ("he", "להתקין את Pearls")]:
        pg = page(IOS, prefs={"read": lang}); chk(f"{lang}: {word}", word in pg.inner_text(".installcard"))
    pg = page(IOS, prefs={"read": "he"}); chk("he: right to left", pg.get_attribute(".installcard", "dir") == "rtl"); pg.screenshot(path="/tmp/ins-he.png")
    pg.click("[data-act=installhow]"); chk("he: steps in Hebrew", "הוספה למסך הבית" in pg.inner_text(".installcard")); pg.screenshot(path="/tmp/ins-he-steps.png")
    pg = page(IOS, prefs={"read": "both"}); chk("Both reads as English", "Install Pearls" in pg.inner_text(".installcard"))
    # the apps are coming soon: in the card, else at the foot of Home, on the website only
    foot = lambda pg: pg.locator(".appsoon").count()
    pg = page(IOS); chk("coming soon: the card says it, and the foot doesn't repeat it", "coming soon" in pg.inner_text(".installcard") and foot(pg) == 0)
    pg.click(".installcard .ins-x"); pg.wait_for_timeout(400); chk("card closed: the note is at the foot", foot(pg) == 1)
    for lang, word in [("en", "coming soon"), ("es", "llegarán pronto"), ("pt", "em breve"), ("fr", "bientôt"), ("he", "בקרוב"), ("both", "coming soon")]:
        pg = page(touch=False, w=1200, prefs={"read": lang}); l = "en" if lang == "both" else lang
        chk(f"a computer, {lang}: the note, with a link to a real page", word in pg.inner_text(".appsoon") and pg.get_attribute(".appsoon", "href") == f"/read/{l}/peninei-halakha-app/" and pg.evaluate("fetch(document.querySelector('.appsoon').href).then(r=>r.ok)"))
    pg = page(IOS, init="Object.defineProperty(navigator,'standalone',{value:true})"); chk("opened from the home screen: the news, no how-to link", foot(pg) == 1 and pg.get_attribute(".appsoon", "href") is None)
    chk("never in the Android app", foot(page(AND, init="window.PearlsNative={info:()=>'{}'};")) == 0)
    chk("never in the Apple / Windows apps", foot(page(IOS, init="window.PEARLS_SHELL='ios'")) == 0)
    chk("study edition: the note too", foot(page(touch=False, w=1200, init="window.PEARLS_EDITION='study'")) == 1)
    # all the books: a closed line at the foot of Home and of the welcome page, linking the page Google shows for each book
    import os
    onpage = lambda l: sorted(f"/read/{l}/{d}/" for d in os.listdir(f"www/read/{l}") if os.path.exists(f"www/read/{l}/{d}/index.html") and d != "peninei-halakha-app")
    hrefs = lambda pg: pg.evaluate("[...document.querySelectorAll('.booksfoot a')].map(a => a.getAttribute('href'))")
    for lang in ["en", "es", "pt", "fr", "he", "both"]:
        pg = page(touch=False, w=1200, prefs={"read": lang}); l = "en" if lang == "both" else lang
        chk(f"{lang}: Home links every book's page in the reader's language, folded", sorted(hrefs(pg)) == onpage(l) and not pg.evaluate("document.querySelector('.booksfoot').open"))
    pg.click(".booksfoot summary"); pg.click(".booksfoot a"); pg.wait_for_timeout(500); chk("a tap opens the book in the app", pg.url.endswith("#vol-01") and pg.evaluate("!!window.PEARLS"))
    new = b.new_context(locale="pt-BR").new_page(); new.goto(U); new.wait_for_timeout(1500)
    chk("a first visit (how Google sees Home) has the links too", sorted(hrefs(new)) == onpage("pt"))
    new.click('#onbLang [data-read="fr"]'); new.wait_for_timeout(1500); chk("and they follow the language chosen there", all(h.startswith("/read/fr/") for h in hrefs(new)) and len(hrefs(new)) > 19)
    none = lambda **k: not hrefs(page(**k))
    chk("not in the apps, nor on the study site", none(ua=AND, init="window.PearlsNative={info:()=>'{}'};") and none(ua=IOS, init="window.PEARLS_SHELL='ios'") and none(init="window.PEARLS_EDITION='study'"))
    # the study edition's Home
    pg = page(IOS, init="window.PEARLS_EDITION='study'"); chk("study edition Home has it too", has(pg))
    # manifest, icons, service worker
    pg = page(AND, init="window.PEARLS_SW_FORCE=1;" + FIRE); pg.wait_for_timeout(1500)
    m = pg.evaluate("fetch('manifest.webmanifest').then(r=>r.json())")
    chk("manifest: name, standalone, start_url, scope", m["name"] and m["display"] == "standalone" and m["start_url"] and m["scope"])
    chk("manifest: 192, 512 and a maskable 512", {(i["sizes"], i.get("purpose")) for i in m["icons"]} >= {("192x192", "any"), ("512x512", "any"), ("512x512", "maskable")})
    st = pg.evaluate("Promise.all(%s.map(i=>fetch(i).then(r=>r.status+r.headers.get('content-type'))))" % json.dumps(["icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png"]))
    chk("all four icons are served as PNG", all(s == "200image/png" for s in st))
    chk("apple-touch-icon is linked", pg.evaluate("!!document.querySelector('link[rel=apple-touch-icon]')"))
    chk("service worker registers", pg.evaluate("navigator.serviceWorker.ready.then(r=>!!r.active)"))
    chk("it keeps nothing: the Cache API is empty", pg.evaluate("caches.keys().then(k=>k.length)") == 0)
    pg.context.set_offline(True)
    try: pg.goto(U + "?fresh=1", wait_until="domcontentloaded")
    except Exception: pass
    chk("offline: a short note, not the browser's error page", "needs a connection" in pg.content() and "Pearls app" in pg.content())
    b.close()
print(f"install: {ok}/{total}")
