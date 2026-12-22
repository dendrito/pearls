#!/usr/bin/env python3
"""Second look at an AI translation, after work/check.py has passed: things a reader would call a mistake that a count
of sections and footnotes cannot see. It flags a section for a second try (make_xl.py submit --redo ... --effort high);
it never changes a file.

    python3 tools/xl_lint.py --lang pt 01-02 01-03      # or: all
    python3 tools/xl_lint.py --lang pt all --slugs      # only the flagged section slugs, comma separated, for --redo

What it looks for, per section:
  - forms the brief forbids (Deus, a priori, tz, Pêssach, English or Portuguese Bible book names before chapter:verse...);
  - [?], the mark the brief asks for where the translator was unsure of the Hebrew: a person or a second try should settle it;
  - a paragraph or a footnote much shorter than its Hebrew (words per Hebrew word below the 1st percentile of the 180
    chapters already published, numbers left out of the count): a sentence may be missing;
  - a place the Hebrew cites (siman, folio, chapter:verse, read by Meldar's grammar) whose numbers the translation lacks
    (tools/xl_cites.js). The Hebrew grammar sometimes misreads a place, so this one is a pointer, not a verdict.
"""
import argparse, glob, json, os, re, subprocess, sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORK = os.path.join(HERE, "work")

BIBLE_EN = r"Genesis|Exodus|Leviticus|Numbers|Deuteronomy|Joshua|Judges|Isaiah|Jeremiah|Ezekiel|Hosea|Micah|Habakkuk|Zechariah|Malachi|Psalms?|Proverbs|Ecclesiastes|Lamentations|Song of Songs|Nehemiah|Chronicles"
BIBLE_PT = r"G[êe]nesis|[ÊE]xodo|Lev[íi]tico|N[úu]meros|Deuteron[ôo]mio|Josu[ée]|Ju[íi]zes|I?I Samuel|I?I Reis|Isa[íi]as|Jeremias|Ezequiel|Os[ée]ias|Joel|Am[óo]s|Obadias|Jonas|Miqu[ée]ias|Naum|Habacuque?|Sofonias|Ageu|Zacarias|Malaquias|Salmos?|Prov[ée]rbios|C[âa]nticos?|Rute|Lamentações|Eclesiastes|Neemias|Esdras|Cr[ôo]nicas"
FORBIDDEN = {
    "pt": [
        (r"\bDeus\b", "Deus (the brief: D’us)"),
        (r"\b(?:Adonai|Elohim)\b", "Adonai/Elohim (the brief: Ad-onai, Elokim, HaShem)"),
        (r"\b[Aa] (?:priori|posteriori)\b", "a priori / a posteriori (the brief: lechatchilá, bediavad)"),
        (r"\b(?:depois do fato)\b", "depois do fato (the brief: bediavad)"),
        # titles keep their spelling (Sefer Ha-mitzvot, Hilkhot Tzitzit, Eretz Tzvi), so only a lower-case word in prose
        (r"(?<![-\w])(?:mitzv\w*|matz[áo]t?|tzitzit|tzedak\w*)\b(?!\s*\d)", "tz (the brief: ts — mitsvá, matsá, tsitsit, tsedacá)"),
        (r"\bPêssach\b", "Pêssach (the brief: Pessach)"),
        (r"\b(?:juristas?|decisores)\b", "juristas/decisores (the brief: posekim)"),
        (r"\bgentios?\b", "gentio (the brief: não-judeu)"),
        (r"\bnão judeus?\b", "não judeu without the hyphen (the brief: não-judeu)"),
        (r"\bterefá\b", "terefá (the brief: trefá)"),
        (r"\babatedor", "abatedor (the brief: shochet)"),
        (r"\bTossafot\b", "Tossafot (the brief: Tosafot)"),
        (r"\bPeninei Halach", "Peninei Halacha (the series is Peninei Halakha)"),
        (r"\b(?:%s) \d+:\d" % BIBLE_EN, "a Bible book named in English (Curió, 22 Dec 2026: Hebrew names, Bereshit, Tehilim)"),
        (r"\b(?:%s) \d+:\d" % BIBLE_PT, "a Bible book named in Portuguese (Curió, 22 Dec 2026: Hebrew names, Bereshit, Tehilim)"),
    ],
    # es and fr keep Har Bracha's "a priori" for לכתחילה (TRANSLATE-es.md, TRANSLATE-fr.md)
    "es": [(r"\b[Ll]ejatjil[aá]\b", "lejatjilá (the brief: a priori)"),
           (r"\bP(?:e)?ninei Hala(?:ch|j)", "the series is Peninei Halakha")],
    "fr": [(r"\bP(?:e)?ninei Halach", "the series is Peninei Halakha")],
}
LOW = {"pt": 1.1, "es": 1.15, "fr": 1.2}   # well below the 1st percentile (1.27–1.30 of 7,892 paragraphs, 1,732 notes): a missing sentence drops a paragraph far lower; nearer the median only false alarms (checked 21 Dec)

def words(t):
    return [w for w in re.sub(r"<[^>]+>", " ", t or "").split() if not re.search(r"\d", w)]

def paras(b):
    return [p for p in re.findall(r"<p[^>]*>(.*?)</p>", b or "", re.S) if words(p)]

def he_file(cid):
    for d in ("he", "he-en"):
        p = os.path.join(WORK, d, f"{cid}.json")
        if os.path.exists(p): return p

def lint(cid, lang):
    he_p, xl_p = he_file(cid), os.path.join(WORK, lang, f"{cid}.json")
    if not he_p or not os.path.exists(xl_p): return {}, set()
    he, xl = json.load(open(he_p, encoding="utf8")), json.load(open(xl_p, encoding="utf8"))
    X = {s["slug"]: s for s in xl["sections"]}
    out, redo = {}, set()
    def flag(slug, why, again=True):
        out.setdefault(slug, []).append(why)
        if again: redo.add(slug)
    for s in he["sections"]:
        t = X.get(s["slug"])
        if not t: continue
        body, notes = t.get(f"body_{lang}", ""), t.get(f"notes_{lang}", [])
        text = re.sub(r"<[^>]+>", " ", body + " " + t.get(f"title_{lang}", "") + " " + " ".join(n.get(lang, "") for n in notes))
        for rx, why in FORBIDDEN.get(lang, []):
            for m in re.finditer(rx, text): flag(s["slug"], f"{why}: “{text[max(0, m.start() - 30):m.end() + 20].strip()}”")
        q = text.count("[?]")
        if q: flag(s["slug"], f"{q} × [?] (the translator was unsure of the Hebrew there)")
        a, b = paras(s["body_he"]), paras(body)
        if len(a) == len(b):
            for i, (x, y) in enumerate(zip(a, b), 1):
                if len(words(x)) >= 30 and len(words(y)) / len(words(x)) < LOW[lang]:
                    flag(s["slug"], f"paragraph {i} looks short ({len(words(y))} words for {len(words(x))} Hebrew): a sentence may be missing")
        for x, y in zip(s["notes_he"], notes):
            if len(words(x["he"])) >= 30 and len(words(y.get(lang, ""))) / len(words(x["he"])) < LOW[lang]:
                flag(s["slug"], f"note {y.get('n')} looks short ({len(words(y.get(lang, '')))} words for {len(words(x['he']))} Hebrew)")
    try:
        r = subprocess.run(["node", os.path.join(HERE, "tools", "xl_cites.js"), he_p, xl_p, lang], capture_output=True, text=True, timeout=120)
        for slug, miss in json.loads(r.stdout or "{}").items():
            flag(slug, "the Hebrew cites " + "; ".join(miss) + ", not found in the translation (read it: the Hebrew reader often misreads a word as a place, so this alone is not redone)", again=False)
    except Exception as e:
        print(f"{cid}: citation check skipped ({e})", file=sys.stderr)
    return out, redo

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("ids", nargs="+")
    ap.add_argument("--lang", default="pt", choices=["es", "pt", "fr"])
    ap.add_argument("--slugs", action="store_true", help="print only the flagged section slugs, comma separated")
    a = ap.parse_args()
    ids = a.ids
    if ids == ["all"]: ids = sorted(os.path.basename(f)[:-5] for f in glob.glob(os.path.join(WORK, a.lang, "*.json")))
    flagged = []
    for cid in ids:
        res, redo = lint(cid, a.lang) or ({}, set())
        flagged += sorted(redo)
        if a.slugs: continue
        print(f"{cid}: {'OK' if not res else str(len(res)) + ' section(s) to look at'}")
        for slug in sorted(res):
            for why in res[slug]: print(f"  - {slug}: {why}")
    if a.slugs: print(",".join(flagged))
    elif len(ids) > 1: print(f"\n{len(flagged)} section(s) to redo at high effort, in {len(ids)} chapter(s)")
