"""The daily refresh (tools/weekly_refresh.py) against made-up answers from Har Bracha's site: an emptied, placeholder,
error or much shorter section never replaces our copy, a kept chapter keeps its old dates (so it is fetched again), and a
real revision is written; Hebrew that only changed its formatting asks for no translation work. Offline. Must end "refresh: N/N"."""
import copy, json, os, shutil, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, "tools"))
import weekly_refresh as wr

tmp = tempfile.mkdtemp(); os.makedirs(os.path.join(tmp, "src", "en"))
shutil.copy(os.path.join(HERE, "catalog_en.json"), tmp)
SRC = os.path.join(tmp, "src", "en", "01-02.json")
ORIG = json.load(open(os.path.join(HERE, "src", "en", "01-02.json")))
wr.HERE = tmp; wr.EN_TITLES = os.path.join(tmp, "src", "en_titles.json"); wr.say = lambda *a: None
slugs = [p["slug"] for p in ORIG]
listing = {s: "2026-12-19T10:00:00" for s in slugs}; old_state = {s: "2026-11-01T10:00:00" for s in slugs}
ok = total = 0
def check(name, cond):
    global ok, total; total += 1; ok += bool(cond); print(("ok   " if cond else "FAIL ") + name)

def run(edit):
    json.dump(ORIG, open(SRC, "w"))
    posts = copy.deepcopy(ORIG); edit(posts)
    wr.fetch_chapter = lambda lang, s: copy.deepcopy(posts)
    report = {"kept": [], "notes": [], "he_changed_ai": []}; kept = []
    w = wr.refresh_lang("en", listing, old_state, ["01-02"], report, False, kept)
    return w, kept, report, json.load(open(SRC)) == ORIG

def setc(i, html):
    def f(ps): ps[i]["content"]["rendered"] = html
    return f
cases = [
    ("an emptied section (<p></p>)", setc(3, "<p></p>")),
    ("a section of spaces and tags", setc(3, "<p>&nbsp;</p>\n<p> </p>")),
    ("an error sentence", setc(3, "<p>Error establishing a database connection</p>")),
    ("a maintenance page", setc(0, "<h1>Briefly unavailable for scheduled maintenance. Check back in a minute.</h1>")),
    ("a section that lost most of its text", lambda ps: ps[2]["content"].__setitem__("rendered", ps[2]["content"]["rendered"][:len(ps[2]["content"]["rendered"]) // 4] + "</p>")),
    ("no posts", lambda ps: ps.clear()),
]
for name, edit in cases:
    w, kept, report, same = run(edit)
    check(f"{name}: our copy is kept", not w and same)
    if name != "no posts": check(f"{name}: reported and its dates not taken", report["kept"] and kept == ["01-02"])

w, kept, report, same = run(lambda ps: ps[1]["content"].__setitem__("rendered", ps[1]["content"]["rendered"].replace("</p>", " (revised)</p>", 1)))
check("a real revision is written", w == ["01-02"] and not same and not report["kept"])

st = wr.keep_dates({"01-02-01": "new", "01-03-01": "new", "01-02-09": "new"}, {"01-02-01": "old", "01-03-01": "old"}, ["01-02"])
check("a kept chapter keeps its old dates and drops new ones", st == {"01-02-01": "old", "01-03-01": "new"})

# the Hebrew under an AI translation: Har Bracha's site moves the footnotes after an <hr> and writes "[2] ." before each,
# which is formatting; only a change of wording asks for the AI translation to be updated (Kashrut 20, 14-17 Dec 2026)
wr.HERE = HERE
HE = json.load(open(os.path.join(HERE, "work", "he", "17-20.json")))
def site(sections):
    return [{"slug": s["slug"], "title": {"rendered": s["title_he"]}, "content": {"rendered":
             s["body_he"].replace("<p>", "<p dir='rtl'>") + "<div><hr size=\"1\" /><div>" + "".join(
             f'<p><a id="_ka17ftn20_{n['n']}" href="#">[{n['n']}]</a> . {n['he']}</p>' for n in s.get("notes_he") or []) + "</div></div>"}}
            for s in sections]
check("Hebrew with its footnotes laid out the site's way: formatting only", wr.he_revised("17-20", site(HE["sections"])) == [])
alt = copy.deepcopy(HE["sections"]); alt[4]["body_he"] = alt[4]["body_he"].replace("טריפה", "נבילה", 1)
check("a changed word is found, in its own section", wr.he_revised("17-20", site(alt)) == ["17-20-05"])
alt = copy.deepcopy(HE["sections"]); alt[1]["notes_he"][0]["he"] += " ועוד."
check("a changed footnote is found too", wr.he_revised("17-20", site(alt)) == ["17-20-02"])
check("a section the site dropped is listed", wr.he_revised("17-20", site(HE["sections"][:-1])) == ["17-20-16"])
check("official translations wait for Har Bracha, AI ones follow the Hebrew",
      wr.translations("17-20", set(), {("es", "17-20")}) == (["en", "pt", "fr"], ["es"]))

# the chapters with an official English are watched too, for the languages we translate ourselves (their Hebrew is in work/he-en)
HE2 = json.load(open(os.path.join(HERE, "work", "he-en", "01-05.json")))
check("work/he-en: the Hebrew as we translated it is not a revision", wr.he_revised("01-05", site(HE2["sections"])) == [])
alt = copy.deepcopy(HE2["sections"]); alt[2]["body_he"] += "<p>ועוד.</p>"
check("work/he-en: a changed section is found", wr.he_revised("01-05", site(alt)) == [HE2["sections"][2]["slug"]])
new = [{"slug": "02-22-01", "title": {"rendered": "א"}, "content": {"rendered": "<p>" + "נוסח חדש של ההלכה. " * 20 + "</p>"}}]
check("Prayer 22, rewritten since we translated it, is listed when it changes again", "02-22-01" in wr.he_revised("02-22", new))
wr.he_print = lambda site: "3d77fc5e7f951dc2"
check("... and not every time the site touches it", wr.he_revised("02-22", new) == [])

# books, chapters and sections Har Bracha adds or takes down (tools/site_watch.py)
import site_watch as sw
have = {f"{b:02}-{c:02}-{s:02}" for b in (1, 2) for c in range(1, 11) for s in range(1, 6)}
CH, BK = {s[:5] for s in have}, {"01", "02"}
def seen(add=(), drop=(), lang="he", ack=()):
    site = {s: "d" for s in (have | set(add)) - set(drop)} | {"about": "d", "preface-12-00": "d"}
    return [(f["kind"], f["what"], f["id"], len(f["slugs"])) for f in sw.compare(lang, site, have, CH, BK, ack)]
check("site watch: nothing new, nothing to say", seen() == [])
check("site watch: a new book is one line", seen(["22-00-00", "22-01-01", "22-01-02"]) == [("new", "book", "22", 3)])
check("site watch: a new chapter and a new section", seen(["01-11-01", "01-11-02", "02-03-06"]) == [("new", "chapter", "01-11", 2), ("new", "section", "02-03-06", 1)])
check("site watch: a removed chapter and a removed section", seen(drop=[f"01-04-0{i}" for i in range(1, 6)] + ["02-02-05"]) == [("gone", "chapter", "01-04", 5), ("gone", "section", "02-02-05", 1)])
check("site watch: what site-known.json explains is left out", seen(["22-01-01", "01-11-01"], ["02-02-05"], ack={"22": "", "01-11": "", "02-02-05": ""}) == [])
check("site watch: a broken list is not a removal", [x[:2] for x in seen(drop=[s for s in have if s[:2] == "02"])] == [("listing", "listing")])
check("site watch: a chapter Pearls has a place for in another language is the refresh's own work", seen(["01-02-06"], lang="es") == [])
rep = tempfile.mkdtemp(); os.makedirs(os.path.join(rep, "work", "he")); os.makedirs(os.path.join(rep, "src"))
json.dump({"sections": [{"slug": "01-01-01"}]}, open(os.path.join(rep, "work", "he", "01-01.json"), "w"))
lines, keys = sw.report({"he": {"01-01-01": "d", "22-01-01": "d"}}, rep, lambda f: ("Torah", ", published 2026-10-01"))
check("site watch: the line names the book, its size, its date and its page", lines == ["New in Hebrew: book 22, Torah, 1 chapter, 1 section, published 2026-10-01. https://ph.yhb.org.il/22-01-01/"])
json.dump(keys, open(os.path.join(rep, "src", "site-reported.json"), "w"))
check("site watch: it is reported once", sw.report({"he": {"01-01-01": "d", "22-01-01": "d"}}, rep)[0] == [])
check("site watch: and again when it grows", len(sw.report({"he": {"01-01-01": "d", "22-01-01": "d", "22-02-01": "d"}}, rep)[0]) == 1)
shutil.rmtree(rep)

shutil.rmtree(tmp)
print(f"refresh: {ok}/{total}")
sys.exit(ok != total)
