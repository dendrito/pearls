"""Practise this chapter (www/practice.js): off unless FEATURES.practice (the study site); on, the four ways open from the
chapter's end, every sentence they show stands word for word in the chapter as the reader reads it, the right answer
can always be shown, the credit and link come with it, nothing is kept, and it works in Spanish (AI, labelled) and in
Hebrew (right to left) with the interface in that language. Must end "practice: N/N"."""
import os, re, sys, json, urllib.parse
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); W = os.path.join(here, "www")
url = "file://" + os.path.join(W, "index.html")
CHROME = os.environ.get("CHROME") or next((p for p in ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium"] if os.path.exists(p)), None)
ok, total = 0, 0
def check(cond, label):
    global ok, total
    total += 1; ok += bool(cond); print(("ok  " if cond else "FAIL"), label)
norm = lambda s: re.sub(r"\s+", " ", s or "").strip()
errors = []

def chapter_text(pg):
    # the reading text of the chapter, footnote marks left out, as practice.js reads it
    return pg.evaluate("""() => [...document.querySelectorAll('#reader > section[id^="sec-"]')].map(s => {
      const he = document.documentElement.lang === 'he' || (JSON.parse(localStorage.getItem('pearls:prefs')||'{}').read === 'he');
      const b = he ? [...s.querySelectorAll(':scope > .hebslot, :scope > .heb-orig')].find(x => x.querySelector('p')) : s.querySelector(':scope > .en-body, :scope > .ai-sec');
      if (!b) return ''; const c = b.cloneNode(true); c.querySelectorAll('sup,.fn,.aitag,button,h3').forEach(e => e.remove());
      return [...c.querySelectorAll('p,li')].map(p => p.textContent.replace(/\\s+/g,' ').trim()).join(' ');
    }).join(' ')""")

def start(pg, read, ch="01-04", feat=True):
    pg.goto(url)
    pg.evaluate(f"""() => {{ localStorage.clear(); localStorage.setItem('pearls:prefs', JSON.stringify({{read: '{read}', readSet: true, secView: 'all', onboarded: true}})); }}""")
    pg.goto(url + "#ch-" + ch); pg.reload(); pg.wait_for_timeout(900)
    if pg.query_selector("#onbGo"):
        pg.click("#onbGo"); pg.wait_for_timeout(300); pg.goto(url + "#ch-" + ch); pg.wait_for_timeout(900)

SHOTS = os.environ.get("SHOTS")
def shot(pg, name):
    if SHOTS: pg.screenshot(path=os.path.join(SHOTS, name + ".png"))
def openbox(pg):   # the box is one fold, closed until the reader opens it
    if pg.query_selector("details.practbox:not([open])"): pg.click("details.practbox > summary"); pg.wait_for_timeout(150)
def opendlg(pg, k):
    openbox(pg)
    pg.click(f'[data-act="practice"][data-k="{k}"]'); pg.wait_for_timeout(250)
    return pg.query_selector(".dialog .practice")

with sync_playwright() as p:
    b = p.chromium.launch(**({"executable_path": CHROME} if CHROME else {}), args=["--allow-file-access-from-files"])
    pg = b.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2 if os.environ.get("SHOTS") else 1); pg.on("pageerror", lambda e: errors.append(str(e)))
    rd = lambda f: json.load(open(f, encoding="utf-8"))
    def posts(slugs):   # Har Bracha's Hebrew, from our copy, as their site would answer (as test_language.py does)
        out = []
        for cid in {s[:5] for s in slugs}:
            f = next((q for q in (f"{here}/work/{d}/{cid}.json" for d in ("he-en", "he")) if os.path.exists(q)), None)
            out += [{"slug": s["slug"], "link": f"https://ph.yhb.org.il/{s['slug']}/", "title": {"rendered": s["title_he"]}, "content": {"rendered": s["body_he"]}} for s in (rd(f)["sections"] if f else []) if s["slug"] in slugs]
        return out
    def route(r):
        u = r.request.url
        if not u.startswith("http"): return r.continue_()
        q = urllib.parse.parse_qs(urllib.parse.urlparse(u).query)
        if "wp-json" in u and "slug" in q: return r.fulfill(status=200, headers={"access-control-allow-origin": "*"}, content_type="application/json", body=json.dumps(posts(set(q["slug"][0].split(",")))))
        return r.abort()
    pg.route("**/*", route)

    start(pg, "en")
    check(pg.query_selector(".practbox") is None, "off by default: no practice box on the main site")

    pg.add_init_script("window.PEARLS_FEATURES = Object.assign({ practice: true }, window.PEARLS_FEATURES || {})")
    start(pg, "en")
    check(pg.query_selector("details.practbox:not([open])") is not None, "the box is one fold, closed at first, so the chapter's end stays quiet")
    openbox(pg)
    check(pg.query_selector("details.practbox[open]") is not None and json.loads(pg.evaluate("localStorage.getItem('pearls:prefs')")).get("practOpen") is True, "opening it is remembered")
    pg.reload(); pg.wait_for_timeout(900)
    check(pg.query_selector("details.practbox[open]") is not None, "and stays open on the next chapter")
    kinds = pg.eval_on_selector_all('.practbox [data-act="practice"]', "bs => bs.map(b => b.dataset.k)")
    check(kinds == ["gap", "order", "section", "match", "recall", "cards", "challenge"], f"the box offers the four, Link them up, flashcards and the challenge ({kinds})")
    check(pg.query_selector('.practbox a[href="#mycards"]') is not None, "the box leads to My cards")
    if SHOTS: pg.query_selector(".practbox").scroll_into_view_if_needed(); pg.evaluate("scrollBy(0, 200)"); pg.wait_for_timeout(200); shot(pg, "1-box-en")
    text = norm(chapter_text(pg))
    before = pg.evaluate("() => JSON.stringify(Object.keys(localStorage).sort().map(k => [k, k === 'pearls:prefs' ? '' : localStorage.getItem(k)]))")

    # Fill the gap: the word typed in is checked; Show me always works; the sentence is the book's own
    d = opendlg(pg, "gap")
    check(d is not None and "round 1 of" in d.inner_text().lower(), "Fill the gap opens at round 1")
    check(pg.query_selector(".dialog .pr-blank") is not None, "one word is hidden")
    pg.fill("#prIn", "zzzz"); pg.click('.dialog .pr-form [type="submit"]'); pg.wait_for_timeout(100)
    check("not that one" in pg.inner_text(".dialog .pr-msg").lower(), "a wrong word says so gently and lets you try again")
    shot(pg, "2-gap-en")
    pg.click(".dialog [data-pr-hint]"); pg.wait_for_timeout(50)
    hint = pg.inner_text(".dialog .pr-blank")
    check(hint[:1] != "_", f"First letter shows the first letter ({hint[:3]})")
    pg.click(".dialog [data-pr-show]"); pg.wait_for_timeout(100)
    s1 = norm(pg.inner_text(".dialog .pr-text"))
    check(s1 in text, f"the whole sentence stands word for word in the chapter ({s1[:50]})")
    href = pg.get_attribute(".dialog .phcredit a", "href") or ""
    check("Rabbi Eliezer Melamed" in pg.inner_text(".dialog .phcredit") and href.startswith("https://ph.yhb.org.il/"), f"credit and link back ({href})")
    pg.click(".dialog [data-pr-next]"); pg.wait_for_timeout(100)
    pg.click(".dialog [data-pr-show]"); pg.wait_for_timeout(50)
    rounds = 2
    while pg.query_selector(".dialog [data-pr-next]") and rounds < 8:
        last = pg.inner_text(".dialog [data-pr-next]").strip().lower() == "finish"
        pg.click(".dialog [data-pr-next]"); pg.wait_for_timeout(80); rounds += 1
        if last: break
        if pg.query_selector(".dialog [data-pr-show]"): pg.click(".dialog [data-pr-show]"); pg.wait_for_timeout(50)
    check("that's the set" in pg.inner_text(".dialog").lower() and "score" not in pg.inner_text(".dialog").lower().replace("nothing is scored", ""), "the set ends with no score")
    pg.click(".dialog [data-pr-close]"); pg.wait_for_timeout(100)

    # typing the right word, in another case, is accepted
    d = opendlg(pg, "gap")
    w = pg.evaluate("() => PEARLS_PRACTICE._test.last.hide.core")
    pg.fill("#prIn", w.upper()); pg.click('.dialog .pr-form [type="submit"]'); pg.wait_for_timeout(80)
    check("that's the word" in pg.inner_text(".dialog .pr-msg").lower(), f"the right word, in any case, is accepted ({w})")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(100)
    check(pg.query_selector(".dialog") is None, "Escape closes it")

    # Put it in order
    d = opendlg(pg, "order")
    n_tiles = len(pg.query_selector_all(".dialog [data-pr-put]"))
    check(3 <= n_tiles <= 5, f"the sentence is cut into 3 to 5 pieces ({n_tiles})")
    tiles = pg.eval_on_selector_all(".dialog [data-pr-put]", "bs => bs.map(b => b.textContent)")
    pg.click(".dialog [data-pr-show]"); pg.wait_for_timeout(80)
    s2 = norm(pg.inner_text(".dialog .pr-text"))
    check(s2 in text and norm(" ".join(sorted(tiles, key=lambda x: s2.index(x)))) == s2, "the pieces are the book's sentence, every word kept")
    pg.click(".dialog [data-pr-next]"); pg.wait_for_timeout(80)
    # play one by tapping the pieces in their order, after one wrong tap
    parts = pg.evaluate("() => PEARLS_PRACTICE._test.last.parts")
    tap = lambda t: pg.evaluate("(t) => [...document.querySelectorAll('.dialog [data-pr-put]')].find(b => b.textContent === t).click()", t)
    tap(parts[0]); pg.wait_for_timeout(30); shot(pg, "3-order-en"); pg.click(".dialog [data-pr-back]"); pg.wait_for_timeout(30)
    for t in reversed(parts): tap(t); pg.wait_for_timeout(30)
    check("not quite" in pg.inner_text(".dialog .pr-msg").lower() and len(pg.query_selector_all(".dialog [data-pr-put]")) >= 1, "a wrong order sends the pieces back from the first one out of place")
    while pg.query_selector(".dialog [data-pr-back]"): pg.click(".dialog [data-pr-back] >> nth=0"); pg.wait_for_timeout(20)
    for t in parts: tap(t); pg.wait_for_timeout(30)
    check("that's the sentence" in pg.inner_text(".dialog .pr-msg").lower(), "tapping the pieces in order completes it")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(100)

    # Which section?
    d = opendlg(pg, "section")
    opts = pg.query_selector_all(".dialog [data-pr-opt]")
    check(2 <= len(opts) <= 4, f"2 to 4 of the chapter's own section titles ({len(opts)})")
    quote = norm(pg.inner_text(".dialog .pr-quote"))
    pg.click(".dialog [data-pr-show]"); pg.wait_for_timeout(80); shot(pg, "4-section-en")
    sec_n = int(re.search(r"(\d+)", pg.inner_text(".dialog .pr-msg")).group(1))
    in_sec = pg.evaluate("(n) => document.querySelector('#sec-' + n + ' .en-body, #sec-' + n + ' .ai-sec').textContent.replace(/\\s+/g,' ')", sec_n)
    check(quote in norm(in_sec), f"the line is from the section named (section {sec_n})")
    check(pg.query_selector(".dialog .opt.on") is not None, "the right section is marked")
    pg.click(".dialog [data-pr-go]"); pg.wait_for_timeout(500)
    check(pg.query_selector(".dialog") is None and "#ch-01-04" in pg.url, "Read it in section N goes back to the chapter")

    # Say it back
    d = opendlg(pg, "recall")
    pg.click('.dialog [data-pr-sec="1"]'); pg.wait_for_timeout(80)
    pg.fill("#prNote", "the candles honour Shabbat"); pg.click(".dialog [data-pr-see]"); pg.wait_for_timeout(80)
    shot(pg, "5-sayback-en")
    sect = norm(pg.inner_text(".dialog .pr-sectext"))
    check(len(sect) > 200 and sect[:60] in text, "Show the section shows the section's text beside your notes")
    check(pg.input_value("#prNote") == "the candles honour Shabbat", "your notes stay on screen to compare")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(100)
    after = pg.evaluate("() => JSON.stringify(Object.keys(localStorage).sort().map(k => [k, k === 'pearls:prefs' ? '' : localStorage.getItem(k)]))")
    check("the candles honour" not in after, "nothing written is kept on the device")


    # Flashcards: a cloze deck from the chapter's own sentences; Again puts a card back, Got it takes it out; no export while it is off
    d = opendlg(pg, "cards")
    eb = pg.inner_text(".dialog .eyebrow")
    check(re.search(r"Flashcards · \d+ cards to go", eb, re.I), f"cards: a deck, with how many are left ({eb})")
    n0 = int(re.search(r"(\d+) cards", eb, re.I).group(1))
    check(norm(pg.evaluate("() => PEARLS_PRACTICE._test.last.s")) in text, "cards: the card is the chapter's own sentence")
    pg.click(".dialog [data-flip]"); pg.wait_for_timeout(60)
    core = pg.evaluate("() => PEARLS_PRACTICE._test.last.hide.core")
    check(pg.inner_text(".dialog .pr-fill") == core and pg.query_selector(".dialog .phcredit") is not None, "cards: Show the answer gives the word, the section link and the credit")
    shot(pg, "14-card-en")
    pg.click('.dialog [data-card="again"]'); pg.wait_for_timeout(60)
    check(str(n0) in pg.inner_text(".dialog .eyebrow"), "cards: Again keeps the card in the deck")
    pg.click(".dialog [data-flip]"); pg.click('.dialog [data-card="got"]'); pg.wait_for_timeout(60)
    check(str(n0 - 1) in pg.inner_text(".dialog .eyebrow") or "last card" in pg.inner_text(".dialog .eyebrow").lower(), "cards: Got it takes it out")
    for _ in range(n0 + 2):
        if not pg.query_selector(".dialog [data-flip]"): break
        pg.click(".dialog [data-flip]"); pg.click('.dialog [data-card="got"]'); pg.wait_for_timeout(30)
    check("That's the deck." in pg.inner_text(".dialog") and pg.query_selector(".dialog [data-anki]") is None, "cards: the deck ends, and there is no Anki export while it is switched off")
    f = pg.evaluate("""() => { const c = { title: 'Test chapter', page: n => 'https://ph.yhb.org.il/01-04-0' + n + '/' };
      return PEARLS_PRACTICE._test.ankiFile(c, [PEARLS_PRACTICE._test.last]); }""")
    lines = f.strip().split("\n")
    check(lines[:3] == ["#separator:tab", "#html:true", "#notetype:Cloze"] and lines[3] == "#deck:Pearls::Test chapter", f"Anki file: Anki's own headers ({lines[:4]})")
    row = lines[-1].split("\t")
    check(len(row) == 3 and "{{c1::" in row[0] and "Rabbi Eliezer Melamed" in row[1] and "ph.yhb.org.il" in row[1], "Anki file: a cloze card with the credit and the link back")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(100)

    # Challenges against the clock: chosen on purpose, pausable, a best kept on this device only
    T = "PEARLS_PRACTICE._test"
    d = opendlg(pg, "challenge")
    chs = pg.eval_on_selector_all(".dialog [data-ch]", "bs => bs.map(b => b.dataset.ch)")
    check(chs == ["dash", "race", "sprint"], f"challenge: three to pick from ({chs})")
    check(len(pg.query_selector_all(".dialog [data-len]")) == 3 and pg.query_selector('.dialog [data-len="60"][aria-pressed="true"]') is not None, "challenge: 1, 2 or 3 minutes, 1 chosen")
    shot(pg, "9-challenge-menu-en")
    pg.click('.dialog [data-ch="dash"]'); pg.wait_for_timeout(400)
    clk = pg.inner_text(".dialog .pr-clock")
    check(clk in ("1:00", "0:59"), f"dash: the clock counts down from the time chosen ({clk})")
    quote = norm(pg.evaluate(f"() => {T}.last.s"))
    check(quote in text, "dash: the line is the chapter's own")
    pg.click(f'.dialog [data-dash="{pg.evaluate(f"() => {T}.last.sec.n")}"]'); pg.wait_for_timeout(80)
    check(pg.inner_text(".dialog .pr-msg") == "Right. 1 so far.", f"dash: a right answer counts and the next line comes ({pg.inner_text('.dialog .pr-msg')})")
    wrong = pg.evaluate(f"() => [...document.querySelectorAll('.dialog [data-dash]')].map(b => +b.dataset.dash).find(n => n !== {T}.last.sec.n)")
    pg.click(f'.dialog [data-dash="{wrong}"]'); pg.wait_for_timeout(80)
    check(pg.inner_text(".dialog .pr-msg").startswith("It was section"), "dash: a wrong one says where the line was from")
    shot(pg, "10-dash-en")
    pg.click(".dialog [data-pause]"); pg.wait_for_timeout(100)
    c1 = pg.inner_text(".dialog .pr-clock"); pg.wait_for_timeout(1300); c2 = pg.inner_text(".dialog .pr-clock")
    check(c1 == c2 and not pg.is_visible(".dialog .pr-play") and pg.is_visible(".dialog .pr-paused"), f"dash: Pause stops the clock and hides the line ({c1} {c2})")
    pg.click(".dialog [data-pause]"); pg.wait_for_timeout(100)
    check(pg.is_visible(".dialog .pr-play"), "dash: Go on shows it again")
    pg.evaluate(f"() => {{ {T}.clock.left = 300; }}"); pg.wait_for_timeout(700)
    dl = norm(pg.inner_text(".dialog"))
    check("Time is up." in dl and "1 line in its section" in dl, f"dash: when time is up it says how many ({dl[:80]})")
    best = pg.evaluate("() => JSON.parse(localStorage.getItem('pearls.practiceBest') || '{}')")
    check(best.get("01-04", {}).get("dash") == 1, f"dash: the best is kept on the device, per chapter ({best})")
    shot(pg, "11-dash-end-en")
    pg.click(".dialog [data-menu]"); pg.wait_for_timeout(80)
    check("Your best in this chapter: 1" in pg.inner_text('.dialog [data-ch="dash"]'), "challenge: the menu shows your best")
    pg.click('.dialog [data-len="120"]'); pg.click('.dialog [data-ch="race"]'); pg.wait_for_timeout(300)
    check(pg.inner_text(".dialog .pr-clock") in ("2:00", "1:59"), "race: the length chosen is used")
    core = pg.evaluate(f"() => {T}.last.hide.core")
    check(norm(pg.evaluate(f"() => {T}.last.s")) in text, "race: the sentence is the chapter's own")
    pg.fill("#prRace", core); pg.press("#prRace", "Enter"); pg.wait_for_timeout(80)
    check(pg.inner_text(".dialog .pr-msg") == "Right. 1 so far.", "race: the right word counts")
    shot(pg, "12-race-en")
    pg.click(".dialog [data-skip]"); pg.wait_for_timeout(80)
    check(pg.inner_text(".dialog .pr-msg").startswith("The word was"), "race: Skip shows the word and moves on")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(150)
    check(pg.query_selector(".dialog") is None and not pg.evaluate(f"() => {T}.running()"), "closing the dialog stops the clock")
    d = opendlg(pg, "challenge"); pg.click('.dialog [data-ch="sprint"]'); pg.wait_for_timeout(200)
    for _ in range(3):
        n = pg.evaluate(f"() => {T}.last.parts.length")
        for k in range(n): pg.click(f'.dialog [data-pr-put="{k}"]'); pg.wait_for_timeout(30)
        pg.wait_for_timeout(60)
    dl = norm(pg.inner_text(".dialog"))
    check("Done!" in dl and re.search(r"All three in \d+:\d\d", dl), f"sprint: three sentences, timed ({dl[:60]})")
    best = pg.evaluate("() => JSON.parse(localStorage.getItem('pearls.practiceBest') || '{}')")
    check(isinstance(best.get("01-04", {}).get("sprint"), (int, float)), "sprint: the time is kept as the best")
    pg.click(".dialog [data-menu]"); pg.wait_for_timeout(50); pg.click(".dialog [data-clear]"); pg.wait_for_timeout(50)
    best = pg.evaluate("() => JSON.parse(localStorage.getItem('pearls.practiceBest') || '{}')")
    check("01-04" not in best and pg.query_selector(".dialog [data-clear]") is None, "Clear my bests here removes them")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(100)

    # Link them up, in the chapter: its section titles and a line from each; Show me joins them with matching numbers
    pg.goto(url + "#ch-01-04"); pg.wait_for_timeout(900)
    d = opendlg(pg, "match")
    pairs = pg.evaluate("() => PEARLS_PRACTICE._test.last.map(x => [x.l.text, x.r.text, x.sec.title])")
    check(len(pairs) >= 3 and all(a == c and b in text for a, b, c in pairs), f"link them up: titles and their own lines ({len(pairs)} pairs)")
    l0 = pg.evaluate("() => PEARLS_PRACTICE._test.last.findIndex(() => true)")
    pg.click('[data-ml="1"]'); pg.click('[data-mr="0"]'); pg.wait_for_timeout(100)
    check("Not those two" in pg.inner_text(".dialog .pr-msg") and not pg.query_selector('[data-ml="1"]').is_disabled(), "a wrong pair is said, and nothing is locked")
    pg.click('[data-ml="0"]'); pg.click('[data-mr="0"]'); pg.wait_for_timeout(100)
    check(pg.query_selector('[data-ml="0"]').is_disabled() and pg.inner_text('[data-ml="0"] .pr-n') == pg.inner_text('[data-mr="0"] .pr-n') == "1", "a right pair locks, with the same number on both sides")
    pg.click("[data-pr-show]"); pg.wait_for_timeout(100)
    check(all(pg.query_selector(f'[data-ml="{i}"]').is_disabled() for i in range(len(pairs))) and "ph.yhb.org.il" in pg.inner_text(".dialog"), "Show me joins the rest, with the credit and link")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(100)

    # My cards: selected words go on a card's question or answer side, keep their source, and make the reader's own decks
    def selp(sec, i):
        pg.evaluate(f"""() => {{ const p = document.querySelectorAll('#sec-{sec} .en-body p')[{i}]; const r = document.createRange(); r.selectNodeContents(p); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }}"""); pg.wait_for_timeout(200)
    selp(1, 0)
    check(pg.query_selector(".cardpill:not([hidden])") is not None, "selecting words offers Add to a card")
    pg.click(".cardpill"); pg.wait_for_timeout(200)
    check(pg.query_selector(".sharepill:not([hidden]), .reppill:not(.cardpill):not([hidden])") is None and "Shabbat 4:1" in pg.inner_text(".dialog"), "the add dialog shows the words and where they are from, the other pills hidden")
    pg.click('[data-myc-side="q"]'); pg.wait_for_timeout(200)
    for sec, i, side in [(2, 0, "a"), (2, 1, "q"), (3, 0, "a"), (3, 1, "q"), (1, 1, "a"), (4, 0, "q")]:
        selp(sec, i); pg.click(".cardpill"); pg.wait_for_timeout(150); pg.click(f'[data-myc-side="{side}"]'); pg.wait_for_timeout(150)
    mc = json.loads(pg.evaluate("localStorage.getItem('pearls.myCards')"))
    cs = mc["decks"][0]["cards"]
    check(len(mc["decks"]) == 1 and [bool(c.get("q")) and bool(c.get("a")) for c in cs] == [True, True, True, False], f"an answer finishes the card waiting for one; a question starts a new card ({len(cs)} cards)")
    q0 = cs[0]["q"]
    check(q0["ch"] == "01-04" and q0["sec"] == 1 and q0["url"].startswith("https://ph.yhb.org.il/") and q0["text"] in text, "a side keeps its chapter, section, link and the book's own words")
    pg.goto(url + "#mycards"); pg.wait_for_timeout(500)
    body = pg.inner_text(".mycards")
    check("My cards" in body and "Shabbat 4:1" in body and "ph.yhb.org.il" in body and "Yeshivat Har Bracha" in body, "My cards lists the deck, each side with its source and the credit")
    pg.fill(f'#myc-{cs[3]["id"]}-a', "Light before Shabbat"); pg.click(f'form.mycown[data-card="{cs[3]["id"]}"] button'); pg.wait_for_timeout(200)
    check("Your words" in pg.inner_text(".mycards") and json.loads(pg.evaluate("localStorage.getItem('pearls.myCards')"))["decks"][0]["cards"][3]["a"]["own"] is True, "a side can be the reader's own words, labelled as theirs")
    pg.click('[data-myc-do="own"]'); pg.wait_for_timeout(400)
    check(pg.query_selector(".dialog .pr-cards") is not None and "Question" in pg.inner_text(".dialog"), "the deck opens as flashcards")
    pg.click("[data-flip]"); pg.wait_for_timeout(100)
    check("Answer" in pg.inner_text(".dialog") and pg.query_selector('.dialog [data-card="got"]') is not None, "Show the answer, then Again or Got it")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(100)
    pg.click('[data-myc-do="match"]'); pg.wait_for_timeout(400)
    check(pg.query_selector(".dialog .pr-match") is not None and "Which answer goes with which question?" in pg.inner_text(".dialog"), "the deck's questions link to its answers")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(100)
    pg.click('[data-myc-do="gap"]'); pg.wait_for_timeout(400)
    x = pg.evaluate("() => PEARLS_PRACTICE._test.last && PEARLS_PRACTICE._test.last.s")
    check(pg.query_selector(".dialog .practice") is not None and x and x in text, "Fill the gap runs on the deck's own excerpts")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(100)
    b0 = pg.query_selector("[data-myc-drop]"); b0.click(); pg.wait_for_timeout(100)
    check(json.loads(pg.evaluate("localStorage.getItem('pearls.myCards')"))["decks"] and "Tap again" in b0.inner_text(), "deleting a deck takes two taps")
    b0.click(); pg.wait_for_timeout(200)
    check(not json.loads(pg.evaluate("localStorage.getItem('pearls.myCards')"))["decks"], "the second tap deletes it")

    # Spanish (AI translation): the text is Spanish and labelled, the interface Spanish
    start(pg, "es")
    check(pg.query_selector(".practbox") is not None, "es: the box is there")
    openbox(pg)
    pg.evaluate("localStorage.setItem('pearls.myCards', JSON.stringify({v:1,decks:[{id:'d1',name:'Mazo',cards:[{id:'c1',q:{text:'x',own:true,lang:'es'}}]}]}))")
    pg.goto(url + "#mycards"); pg.wait_for_timeout(500)
    mt = pg.inner_text(".mycards")
    check(all(w not in mt for w in ["My cards", "Question", "Answer", "Type the answer", "Delete this deck", "Select words"]) and "Mis tarjetas" in mt, f"es: My cards is in Spanish ({norm(mt)[:70]})")
    pg.goto(url + "#ch-01-04"); pg.wait_for_timeout(900)
    check("Which section?" not in pg.inner_text(".practbox") and "Practise" not in pg.inner_text(".practbox"), f"es: the box is in Spanish ({norm(pg.inner_text('.practbox'))[:60]})")
    d = opendlg(pg, "section")
    check(pg.get_attribute(".dialog .pr-quote", "lang") == "es", "es: the line is the Spanish text")
    is_ai = pg.evaluate("() => { const n = PEARLS_PRACTICE._test.last.sec.n, b = document.querySelector('#sec-' + n + ' > .ai-sec'); return !!b && !b.matches('.off-sec'); }")
    check((pg.query_selector(".dialog .aitag") is not None) == is_ai, f"es: labelled AI translation exactly when it is ours (AI: {is_ai})")
    dl = pg.inner_text(".dialog")
    check(not re.search(r"Which section|Round \d|Show me|Not that one", dl), f"es: no English in the dialog ({norm(dl)[:80]})")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(100)
    d = opendlg(pg, "gap")
    dl = pg.inner_text(".dialog")
    shot(pg, "6-gap-es")
    check(not re.search(r"Which word|missing|First letter|Check\b", dl), f"es: Fill the gap in Spanish ({norm(dl)[:80]})")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(100)
    d = opendlg(pg, "challenge"); dl = pg.inner_text(".dialog")
    check(not re.search(r"challenge|Section dash|Word race|minute|device", dl, re.I), f"es: the challenges are in Spanish ({norm(dl)[:80]})")
    pg.click('.dialog [data-ch="dash"]'); pg.wait_for_timeout(200)
    pg.click(".dialog [data-pause]"); pg.wait_for_timeout(100); dl = pg.inner_text(".dialog")
    shot(pg, "13-dash-paused-es")
    check(not re.search(r"Pause|Paused|Go on|Which section", dl), f"es: the dash and its pause in Spanish ({norm(dl)[:80]})")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(100)

    # French: the box and a dialog in French
    start(pg, "fr")
    openbox(pg)
    check("Practise" not in pg.inner_text(".practbox") and "exercer" in pg.inner_text(".practbox"), "fr: the box is in French")
    d = opendlg(pg, "order"); dl = pg.inner_text(".dialog")
    check(not re.search(r"Put the sentence|Show me|Round \d", dl), f"fr: the dialog is in French ({norm(dl)[:60]})")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(100)

    # Portuguese (our AI translation from the Hebrew): the line carries the AI label
    start(pg, "pt")
    d = opendlg(pg, "section")
    is_ai = pg.evaluate("() => { const n = PEARLS_PRACTICE._test.last.sec.n, b = document.querySelector('#sec-' + n + ' > .ai-sec'); return !!b && !b.matches('.off-sec'); }")
    check(pg.get_attribute(".dialog .pr-quote", "lang") == "pt" and is_ai and pg.query_selector(".dialog .aitag") is not None, "pt: the AI translation is labelled as one")
    shot(pg, "7-section-pt")
    check("tradução por ia" in pg.inner_text(".dialog").lower(), f"pt: the label is in Portuguese ({[x.inner_text() for x in pg.query_selector_all('.dialog .aitag')]})")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(100)

    # Hebrew: right to left, the Hebrew text, the interface in Hebrew
    start(pg, "he")
    pg.wait_for_timeout(1500)
    check(pg.query_selector(".practbox") is not None, "he: the box is there")
    if pg.query_selector('[data-act="practice"][data-k="order"]'):
        d = opendlg(pg, "order")
        if d:
            shot(pg, "8-order-he")
            lang = pg.get_attribute(".dialog [data-pr-put]", "lang"); dr = pg.get_attribute(".dialog [data-pr-put]", "dir")
            check(lang == "he" and dr == "rtl", f"he: the pieces are Hebrew, right to left ({lang} {dr})")
            dl = pg.inner_text(".dialog")
            check(not re.search(r"Put the sentence|Show me|Round \d", dl), f"he: the dialog is in Hebrew ({norm(dl)[:60]})")
            pg.keyboard.press("Escape"); pg.wait_for_timeout(100)
            d = opendlg(pg, "challenge"); dl = pg.inner_text(".dialog")
            check(not re.search(r"challenge|Section dash|minute", dl, re.I), f"he: the challenges are in Hebrew ({norm(dl)[:60]})")
            pg.keyboard.press("Escape")
        else: check(False, "he: Put it in order opened (Hebrew text not reachable offline?)")
    check(not errors, f"no page errors {errors[:2]}")
    b.close()
print(f"practice: {ok}/{total}")
sys.exit(0 if ok == total else 1)
