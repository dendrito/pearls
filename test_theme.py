"""Default look and the header appearance switch. Must end "theme: 8/8"."""
import http.server, threading, functools
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a, **k): pass
H = functools.partial(Q, directory="www")
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
U = f"http://127.0.0.1:{srv.server_port}/"
ok = 0
def chk(n, c):
    global ok; ok += bool(c); print(("  ok  " if c else "  FAIL ") + n)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"); 
    c = b.new_context(color_scheme="dark", viewport={"width": 390, "height": 800}); pg = c.new_page(); pg.goto(U); pg.wait_for_timeout(1200)
    st = lambda: pg.evaluate("[document.body.dataset.skin||'', document.body.classList.contains('light'), document.body.dataset.alt||'']")
    chk("new user: Night & Pearl, light", st() == ["nightpearl", True, "light"])
    chk("switch is visible on Home", pg.is_visible("#themeBtn"))
    pg.click("#themeBtn"); chk("one tap gives dark", st()[1] is False)
    pg.reload(); pg.wait_for_timeout(800); chk("the choice is remembered", st()[1] is False)
    pg.click("#themeBtn")
    chk("auto follows a dark device", st()[1] is False and pg.evaluate("document.getElementById('themeBtn').dataset.cur") == "auto")
    pg.emulate_media(color_scheme="light"); pg.wait_for_timeout(300); chk("auto follows a light device", st()[1] is True)
    pg.click("#themeBtn"); chk("one more tap is light again", pg.evaluate("document.getElementById('themeBtn').dataset.cur") == "light")
    c2 = b.new_context(); p2 = c2.new_page(); p2.add_init_script("localStorage.setItem('pearls:prefs', JSON.stringify({skin:'nightpearl'}))"); p2.goto(U); p2.wait_for_timeout(1200)
    chk("existing user without a choice is not changed", p2.evaluate("!document.body.classList.contains('light')"))
    b.close()
print(f"theme: {ok}/8")
