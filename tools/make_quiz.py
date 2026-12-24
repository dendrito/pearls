#!/usr/bin/env python3
"""The translated quiz questions: check them, and make what the website reads.

    python3 tools/make_quiz.py             # check work/quiz/ and write www/quiz-xl/
    python3 tools/make_quiz.py --todo es   # the questions not yet translated into a language, as JSON
    python3 tools/make_quiz.py --check     # check only; exit 1 on any problem

src/quiz/he/BB-CC.json is Har Bracha's Hebrew (tools/quiz_collect.py). work/quiz/<lang>/BB-CC.json is our AI translation:
{slug: {"version": "1", "question": "…", "answers": {"<their answer id>": "…"}}}. A question ships only whole: the same
version and exactly their answer ids, so the check of an answer on their server still means what the reader read."""
import glob, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import glossary

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LANGS = ["en", "es", "pt", "fr"]
HEB = re.compile(r"[א-ת]")
LAT = re.compile(r"[A-Za-zÀ-ɏḀ-ỿ]")
TITLES = ["Yisma’h Moché", "Magen Avraham", "Maguen Avraham", "Rabbi Yehouda", "Rabbi Chimon"]   # names of prayers, books and sages as Har Bracha prints them: the glossary form for the biblical person isn't meant here
MODERN = {"01-25-02": ["Yehouda"], "01-26-07": ["Moché"], "01-27-15": ["Moché"]}   # people in a question's story, not the biblical ones

def load(path):
    with open(path, encoding="utf-8") as f: return json.load(f)

def hebrew():
    return {os.path.basename(f)[:-5]: load(f) for f in sorted(glob.glob(os.path.join(HERE, "src", "quiz", "he", "*.json")))}

def done(lang, ch):
    p = os.path.join(HERE, "work", "quiz", lang, ch + ".json")
    return load(p) if os.path.exists(p) else {}

def wrong_forms(lang):
    """forms the glossary says not to write (tools/glossary.py), matched as whole words"""
    rows, _ = glossary.table(glossary.Tree(HERE), glossary.load_forms(HERE))
    out = {}
    for r in rows:
        if r["lang"] != lang or not r["use"]: continue
        bad = glossary.wrong({**r, "ai": dict.fromkeys(r["forms"], 1)})
        for f in r["forms"]:
            if f in bad: out[f] = r["use"]
    return out

def problems(lang, he, tr, bad, skip=()):
    if tr.get("version") != he["version"]: return ["translated from another version"]
    if set(tr.get("answers", {})) != {a["id"] for a in he["answers"]}: return ["the answers don't match theirs"]
    out = []
    for text in [tr.get("question", "")] + list(tr["answers"].values()):
        if not text.strip(): out.append("an empty text")
        elif len(HEB.findall(text)) > len(LAT.findall(text)): out.append(f"mostly Hebrew: {text[:40]}")
        for t in [*TITLES, *skip]: text = text.replace(t, "")
        for f, use in bad.items():
            if re.search(r"(?<![\w’'-])%s(?![\w-])" % re.escape(f), text): out.append(f"“{f}” should be “{use}”")
    if len(set(tr["answers"].values())) != len(tr["answers"]): out.append("two answers read the same")
    return out

def main(argv):
    he = hebrew()
    if argv[:1] == ["--todo"]:
        lang = argv[1]
        print(json.dumps({ch: {s: q for s, q in qs.items() if s not in done(lang, ch)} for ch, qs in he.items()
                          if set(qs) - set(done(lang, ch))}, ensure_ascii=False, indent=1))
        return 0
    bad_total, index, out = 0, {}, os.path.join(HERE, "www", "quiz-xl")
    for lang in LANGS:
        bad, n = wrong_forms(lang), 0
        for ch, qs in he.items():
            tr, ok = done(lang, ch), {}
            for slug, t in tr.items():
                why = problems(lang, qs[slug], t, bad, MODERN.get(slug, ())) if slug in qs else ["no such question"]
                if why:
                    bad_total += 1
                    print(f"{lang} {slug}: {'; '.join(why)}")
                    continue
                q = qs[slug]   # their order of answers
                ok[slug] = {"version": q["version"], "question": t["question"], "answers": [{"id": a["id"], "text": t["answers"][a["id"]]} for a in q["answers"]]}
            if ok:
                index.setdefault(lang, []).append(ch); n += len(ok)
                if "--check" not in argv:
                    os.makedirs(os.path.join(out, lang), exist_ok=True)
                    with open(os.path.join(out, lang, ch + ".json"), "w", encoding="utf-8") as f: json.dump(ok, f, ensure_ascii=False, separators=(",", ":"))
        print(f"{lang}: {n} of {sum(map(len, he.values()))} collected questions translated")
    if "--check" not in argv:
        os.makedirs(out, exist_ok=True)
        with open(os.path.join(out, "index.json"), "w", encoding="utf-8") as f: json.dump(index, f, separators=(",", ":"))
    print("quiz translations: " + ("all pass" if not bad_total else f"{bad_total} to fix"))
    return 1 if bad_total else 0

if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
