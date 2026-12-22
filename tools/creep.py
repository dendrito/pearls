#!/usr/bin/env python3
"""Words of another language that slipped into our AI translations (Spanish inside the Portuguese, English inside any),
and Peninei Halakha's own books called by another language's name ("Prayer 3:2" in a French note).

    python3 tools/creep.py            # check every language; exit 1 on a word nobody has looked at
    python3 tools/creep.py list pt    # the words, with where each first stands

A word is listed when it is clearly commoner in the other language than in the one the chapter is written in. Many are
right (a word both languages share, a Hebrew term), so each one that was read and is right goes in
work/glossary/creep-ok.json. A book has one name in each language (BOOKS). Anything new fails until someone reads it. Needs: pip install wordfreq."""
import collections, glob, json, os, re, sys
from wordfreq import zipf_frequency as z
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FROM = {"pt": ["es", "en"], "es": ["pt", "en"], "fr": ["en", "es"]}
OK = os.path.join(ROOT, "work/glossary/creep-ok.json")
# Never right in the language, whatever a word list says
NEVER = {"pt": r"[ñ¿¡]|\b\w+ci[óo]n(?:es)?\b|(?<![\w-])(?:y|los|las|pero|también|según|muy|desde luego|sin embargo|demás|hacia|así|después|además)\b",
         "es": r"[ãõç]|\b\w+ções\b|\b(?:não|uma|também|você|muito)\b", "fr": r"[ñ¿¡ãõ]"}

# The one name of each book in a reference ("Peninei Halakha, Prière 3:2"): Har Bracha's Spanish and French ways of naming
# them; Portuguese, which Har Bracha doesn't publish, uses the Hebrew names as the Spanish does. www/pearls-cite-links.js
# must know every name here, or the reference stops being a link.
BOOKS = {
    "pt": "Shabat|Tefilá|Tefilat Nashim|Pessach|Zemanim|HaAm VeHaArets|Likutim(?: I{1,3})?|Berachot|Mishpachá|Moadim|Sucot|Simchat HaBait UVircható|"
          "Yamim Noraim|Sheviit VeYovel|Kashrut|Taharat HaMishpachá|Guiur|Emuná UMitsvoteha|Chafetzei Kodesh|Torá, Am VaArets|Likutim BeInyanei Mishpachá",
    "es": "Shabat|Tefilá|Tefilat Nashim|Pésaj|Zemanim|HaAm VeHaAretz|Likutim(?: I{1,3})?|Berajot|Mishpajá|Moadim|Sucot|Simjat HaBait UVirjató|"
          "Yamim Noraim|Sheviit VeYovel|Kashrut|Taharat HaMishpajá|Guiur|Emuná uMitzvoteiha|Jafetzei Kodesh|Likutim BeInianei Mishpajá",
    "fr": "Chabbat|Prière|Prière des femmes|Pessa’h|Zemanim|La nation et la terre|Likoutim(?: I{1,3})?|Berakhot|Famille|Fêtes|Souccot|"
          "Sim’hat Habayit Ouvirkhato|Jours redoutables|Chévi’it et Yovel|Cacheroute|Taharat hamichpa’ha|Guiyour|La émouna et ses mitsvot|"
          "Torah, peuple et terre|Likoutim be-Inyanei Michpa’ha"}
SELF = re.compile(r"(?:Peninei Hala(?:kha|já|chá|cha)|Pniné Halakha)\s?[:,]?\s?[“\"«]?\s?((?:[^\W\d_]|[’'‘ʼ \-–,])+?)\s?[”\"»]?,?\s?(?=\d{1,2}[:.,])")
# English names on their own, as in "(Peninei Halakha, Chabbat 5:1; Festivals 1:5)"
ALONE = re.compile(r"(?<!of )(?<!MT, )\b(?:Women[’']s Prayer|The Nation and the Land|Family Purity|Days of Awe|Shemitah and Yovel|Festivals|Prayer|Family|Conversion),? (?=\d)")

def books(L):
    good = re.compile(r"(?:Harḥavot(?:,? |$))?(?:(?:%s)(?: I)?(?:,? (?:%s))?(?:,? (?:nas |y sus )?Har[ḥchj]+avot)?)?$" % (BOOKS[L], BOOKS[L]))
    for f in sorted(glob.glob(f"{ROOT}/work/{L}/*.json")):
        for s in strings(json.load(open(f, encoding="utf-8")), L):
            s = re.sub(r"<[^>]+>", "", s)
            for m in SELF.finditer(s):
                n = re.sub(r"\s*–\s*", ", ", re.sub(r",?\s+(?:cap[ií]tulos?|chapitres?|acima|arriba|ci-dessus)$", "", m[1].strip(" ,")))
                if n[:1].isupper() and not good.match(n): yield os.path.basename(f)[:-5], n, s[max(0, m.start() - 10):m.end() + 10]
            for m in ALONE.finditer(s): yield os.path.basename(f)[:-5], m[0].strip(" ,"), s[max(0, m.start() - 45):m.end() + 10]

def strings(o, L):
    if isinstance(o, dict):
        for k, v in o.items():
            if isinstance(v, str):
                if k.endswith("_" + L) or k == L: yield v
            else: yield from strings(v, L)
    elif isinstance(o, list):
        for v in o:
            if not isinstance(v, str): yield from strings(v, L)

def found(L):
    C, ex = collections.Counter(), {}
    def add(w, f, s, a, b):
        C[w] += 1; ex.setdefault(w, []).append((f, s[max(0, a - 45):b + 45].replace("\n", " ")))
    for f in sorted(glob.glob(f"{ROOT}/work/{L}/*.json")):
        slug = os.path.basename(f)[:-5]
        for s in strings(json.load(open(f, encoding="utf-8")), L):
            s = re.sub(r"<[^>]+>", " ", re.sub(r"<(i|em)\b[^>]*>.*?</\1>", " ", s, flags=re.S))
            # whole lowercase words; a part joined by - ’ ' is a Portuguese pronoun (dizê-lo) or a piece of a Hebrew name
            for m in re.finditer(r"(?<![\w’'‘ʼ״”-])[^\W\d_]{2,}(?![\w’'‘ʼ״-])", s):
                if m[0].islower(): add(m[0], slug, s, *m.span())
            for m in re.finditer(NEVER[L], s): add("!" + m[0].lower(), slug, s, *m.span())
    out = {}
    for w, n in C.items():
        if w[0] == "!": out[w] = (n, "?", ex[w]); continue
        a = z(w, L)
        for o in FROM[L]:
            b = z(w, o)
            if b >= 2.2 and b - a >= 1.2: out[w] = (n, o, ex[w]); break
    return out

if __name__ == "__main__":
    ok = json.load(open(OK, encoding="utf-8")) if os.path.exists(OK) else {}
    if sys.argv[1:2] == ["list"]:
        L = sys.argv[2]; known = set(" ".join(ok.get(L, [])).split())
        for w, (n, o, e) in sorted(found(L).items(), key=lambda x: -x[1][0]):
            if w not in known: print(f"{n} {w} [{o}] {e[0][0]}: {e[0][1]}")
        sys.exit()
    bad = 0
    for L in FROM:
        known = set(" ".join(ok.get(L, [])).split())
        new = {w: v for w, v in found(L).items() if w not in known}
        for w, (n, o, e) in sorted(new.items()): print(f"{L} {w.lstrip('!')} x{n} (looks {o}) {e[0][0]}: …{e[0][1]}…")
        names = list(books(L))
        for f, n, e in names: print(f"{L} book named “{n}” {f}: …{e}…")
        bad += len(new) + len(names)
    print("other languages inside: " + ("none" if not bad else f"{bad} to read")); sys.exit(1 if bad else 0)
