#!/usr/bin/env python3
"""Plants mistakes in a small copy of the texts and in made-up reviewer answers, and proves the translation gate catches each
one (tools/glossary.py, tools/review_xl.py). Must end "translation gate: 31/31"."""
import copy, json, os, random, shutil, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "tools"))
import glossary as G, review_xl as R

ok = n = 0
def t(name, good):
    global ok, n
    n += 1; ok += bool(good)
    print(("  ok  " if good else "FAIL  ") + name)

# --- a small library: 12 chapters by Har Bracha, 12 of ours
FORMS = {"words": [{"he": "משה", "name": "Moses", "kind": "person", "es": ["Moshé", "Moisés"]},
                   {"he": "כהן", "name": "priest", "kind": "term", "es": ["cohen", "cohén"]},
                   {"he": "שבת", "name": "Sabbath", "kind": "term", "es": ["Shabat", "Sábado"]},
                   {"he": "גר", "name": "convert", "kind": "term", "es": ["guer", "converso"]}],
         "curio": [{"lang": "es", "he": "גר", "use": "guer", "date": "2026-01-01", "decision": "guer"}], "different": []}
HEB = "<p>משה אמר אל הכהן בשבת על הגר</p>"
def write(root, forms, official, ours, names=None):
    shutil.rmtree(root, ignore_errors=True)
    for d in ("work/he", "work/es", "www/xl/es", "work/glossary", "docs"): os.makedirs(os.path.join(root, d))
    put = lambda p, x: open(os.path.join(root, p), "w", encoding="utf8").write(x)
    for i in range(24):
        cid, slug = f"01-{i:02d}", f"01-{i:02d}-01"
        put(f"work/he/{cid}.json", json.dumps({"sections": [{"slug": slug, "body_he": HEB + ("<p>המזוזה בפתח</p>" if i > 21 else ""), "notes_he": []}]}))
        if i < 12: put(f"www/xl/es/{cid}.js", "X(" + json.dumps({"id": cid, "translator": "official", "sections": [{"slug": slug, "body": official}]}) + ")")
        else: put(f"work/es/{cid}.json", json.dumps({"sections": [{"slug": slug, "body_es": ours[i - 12], "notes_es": []}]}))
    put(G.FORMS, json.dumps(forms))
    if names: put(G.NAMES, json.dumps({"names": names}))
    tree = G.Tree(root)
    put(G.DOC, G.write_doc(G.table(tree, forms)[0], forms, tree.names))
    return tree
HB = "<p>Moshé dijo al cohen en Shabat sobre el guer.</p>"
US = [HB.replace("Moshé", "Moisés")] * 2 + [HB] * 8 + [HB + "<p>La mezuzá en la puerta.</p>"] * 2    # two old mistakes, waiting to be corrected

with tempfile.TemporaryDirectory() as tmp:
    old, new = os.path.join(tmp, "old"), os.path.join(tmp, "new")
    base = write(old, FORMS, HB, US)
    def gate(ours=US, forms=FORMS, official=HB, spoil=None, names=None):
        tree = write(new, forms, official, ours, names)
        if spoil: spoil()
        return G.check(tree, base)[1]
    says = lambda bad, *w: any(all(x in b for x in w) for b in bad)
    one = lambda a, b: US[:11] + [US[11].replace(a, b)]

    t("an unchanged library passes", gate() == [])
    t("an old mistake corrected passes", gate([HB] * 2 + US[2:]) == [])
    rows = {r["he"]: r for r in G.check(base, None)[0] if r["lang"] == "es"}
    t("the form comes from Har Bracha's text", (rows["משה"]["use"], rows["משה"]["why"]) == ("Moshé", "har-bracha"))
    t("Curió's decision comes first", (rows["גר"]["use"], rows["גר"]["why"]) == ("guer", "curio"))
    t("caught: a name written the wrong way once more", says(gate(one("Moshé", "Moisés")), "Moisés", "from 2 to 3"))
    t("caught: a term with the wrong accent", says(gate(one("cohen", "cohén")), "cohén", "from 0 to 1"))
    t("caught: a word nobody listed, newly written two ways", says(gate(one("mezuzá", "mezuzah")), "mezuzah", "mezuzá"))
    t("caught: a new spelling the section's Hebrew doesn't show", G.near("hametz", {"jametz": "חמץ"}, "es") == ("חמץ", "jametz"))
    t("an ordinary new word is left alone", G.near("humano", {"jametz": "חמץ", "mezuzá": "מזוזה"}, "es") is None)
    t("caught: Curió's decision ignored", says(gate(one("guer", "converso")), "converso"))
    t("not counted: a citation or a rabbi's name", gate(one("Moshé dijo", "Rabí Moisés dijo (Moisés 3:2)")) == [])
    f = copy.deepcopy(FORMS); f["words"][1]["he"] = "לולב"
    t("caught: a form listed for a word that is not in the Hebrew", says(gate(forms=f), "cohen", "לולב"))
    f = copy.deepcopy(FORMS); f["curio"][0]["use"] = "prosélito"
    t("caught: a decision that names an unlisted form", says(gate(forms=f), "prosélito"))
    t("caught: a number typed into the table by hand", says(gate(spoil=lambda: open(os.path.join(new, G.DOC), "a").write("Moshé 999")), "not what the texts say"))

    ZAR = [{"lang": "es", "name": "Yonadav Zar", "kind": "person"}, {"lang": "es", "name": "Kiryat Moisés", "kind": "place"}]
    thanks = lambda *w: US[:11] + [US[11] + "".join(f"<p>Gracias a {x}.</p>" for x in w)]
    t("not counted: a word inside a listed name", gate(one("Moshé dijo", "Kiryat Moisés dijo"), names=ZAR) == [])
    t("caught: the same word outside the listed name", says(gate(one("Moshé dijo", "Kiryat Moisés dijo"), names=ZAR[:1]), "Moisés"))
    t("caught: a listed name written another way", says(gate(thanks("Yonadav Zar", "Yonadav Zer"), names=ZAR), "Yonadav Zar", "Yonadav Zer"))
    t("a listed name written its one way passes", gate(thanks("Yonadav Zar", "Yonadav Zar"), names=ZAR) == [])

    def rule(f):
        write(new, f, HB, US); return G.rules(new, old)
    t("rules unchanged: nothing to approve", rule(FORMS) == [])
    f = copy.deepcopy(FORMS); f["words"][0]["es"].remove("Moisés")
    t("caught: a wrong form quietly taken off the list", says(rule(f), "no longer checked", "Moisés"))
    f = copy.deepcopy(FORMS); f["curio"].append({"lang": "es", "he": "משה", "use": "Moisés", "date": "2026-01-02", "decision": "invented"})
    t("caught: a decision recorded in Curió's name", says(rule(f), "Curió's decision", "Moisés"))
    f = copy.deepcopy(FORMS); f["different"].append({"lang": "es", "he": "מזוזה", "form": "mezuzah"})
    t("caught: a word excused from the check", says(rule(f), "excused", "mezuzah"))
    write(new, FORMS, HB, US, ZAR)
    t("caught: a name added to the list", says(G.rules(new, old), "listed as a name", "Yonadav Zar"))
    write(new, FORMS, HB, US); os.makedirs(os.path.join(new, "tools")); open(os.path.join(new, "tools/glossary.py"), "w").write("pass")
    t("caught: the checking itself changed", says(G.rules(new, old), "checking itself changed"))

# --- the reviewer: its answers are checked, not believed
h = {"p1": "אסור לבשל בשבת. ומותר לאכול מאכל קר ביום.", "n1": "כן כתב הרמב״ם בהלכות שבת."}
x = {"p1": "Está prohibido cocinar en Shabat. Y está permitido comer comida fría durante el día.", "n1": "Así escribió el Rambam en Hiljot Shabat."}
READ = [{"part": "p1", "hebrew": "לאכול מאכל קר ביום.", "translation": "comida fría durante el día."}, {"part": "n1", "hebrew": 'הרמב"ם בהלכות שבת', "translation": "Rambam en Hiljot Shabat."}]
find = dict(part="p1", kind="wrong_meaning", hebrew="אסור לבשל בשבת", translation="Está prohibido cocinar", problem="…")
v = lambda f=(), read=READ: R.verify({"read": read, "findings": list(f)}, h, x)
t("a finding with true quotes is kept", len(v([find])[0]) == 1 and not v([find])[2])
t("caught: a Hebrew quote the reviewer invented", "Hebrew quote is not" in v([{**find, "hebrew": "אסור לטחון בשבת"}])[1][0]["thrown_out"])
t("caught: a translation quote the reviewer invented", "not in the translation" in v([{**find, "translation": "Está permitido cocinar"}])[1][0]["thrown_out"])
t("caught: a footnote the reviewer skipped", v(read=READ[:1])[2] == ["n1"])
long = {"p1": "Está prohibido cocinar en Shabat. Por eso se prepara todo el alimento necesario antes de la entrada del día. Y se come frío."}
got = {bool(p[3]): p for p in (R.plant(long, "es", random.Random(i)) for i in range(20))}
t("a planted mistake really changes the text, both kinds", len(got) == 2 and all(p[0] != long for p in got.values()))
def run(found):
    trap = {"where": "p1", "what": "", "new": "Está permitido", "parts": {**x, "p1": x["p1"].replace("Está prohibido", "Está permitido")}}
    b = {"id": "b", "model": "m", "traps": {"01-01-01": trap}, "stamps": {"01-01-01": R.stamp(h, x)}}
    a = {"01-01-01": {"read": READ, "findings": []}, "01-01-01x": {"read": READ, "findings": [{**find, "translation": "Está permitido cocinar"}] if found else []}}
    return R.settle(b, a, {"01-01-01": (h, x)})
t("a run that finds the planted mistake counts; one that misses it is void", run(True)[0] and not run(False)[0])
b = {"id": "b", "model": "m", "traps": {}, "stamps": {"01-01-01": R.stamp(h, {**x, "n1": "otra cosa"})}}
t("a review of an older text is not kept", R.settle(b, {"01-01-01": {"read": READ, "findings": []}}, {"01-01-01": (h, x)})[2] == {})

print(f"translation gate: {ok}/{n}")
sys.exit(ok != n)
