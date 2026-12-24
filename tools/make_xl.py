#!/usr/bin/env python3
"""AI translations of whole chapters from the Hebrew, through the Message Batches API (half price), for the chapters
the reading languages are missing: the 153 chapters of the official-English volumes in Portuguese, and any chapter
whose official translation lacks a section (French 02-02).

The source is Har Bracha's Hebrew: work/he-en/BB-CC.json (official-English volumes, made by tools/make_he_en.py) or
work/he/BB-CC.json. The brief is work/TRANSLATE.md plus work/TRANSLATE-<lang>.md, word for word. Har Bracha's own
translation in the nearest language (src/es for Portuguese and Spanish, src/fr for French) goes along as a helper only.
Each section is one request; the answers wait in work/xl-batch/<lang>/<slug>.json, and a chapter is written to
work/<lang>/BB-CC.json once every section is back. Nothing ships until `python3 -I work/check.py --lang <lang> BB-CC`
passes (make_xl_books.py skips a chapter that fails). The glossary's settled forms go along too (tools/glossary.py).

    python3 tools/make_xl.py plan --lang pt                 # what it will send, and the rough cost
    python3 tools/make_xl.py submit --lang pt --only 01-02  # a trial: one chapter
    python3 tools/make_xl.py submit --lang pt               # everything still missing
    python3 tools/make_xl.py fetch                          # when a batch has ended: writes the chapters, runs the check
    python3 tools/make_xl.py submit --lang pt --redo 01-02-03,01-02-05   # those sections again, with what check.py said

Runs on GitHub (.github/workflows/translate.yml, command in work/xl-batch/run.txt) with the ANTHROPIC_API_KEY secret.
"""
import argparse, functools, html, json, os, re, subprocess, sys, time
import glossary

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORK = os.path.join(HERE, "work")
OUT = os.path.join(WORK, "xl-batch")
STATE = os.path.join(OUT, ".batches.json")
NAME = {"en": "English", "es": "Spanish", "pt": "Brazilian Portuguese", "fr": "French"}
HELPER = {"en": "es", "es": "es", "pt": "es", "fr": "fr"}   # Har Bracha's own translation that goes along as a helper
HELPER_NAME = {"es": "Spanish", "fr": "French"}

def he_file(cid):
    for d in ("he-en", "he"):
        p = os.path.join(WORK, d, f"{cid}.json")
        if os.path.exists(p): return p

def chapters(only, src):
    ids = sorted(f[:-5] for f in os.listdir(os.path.join(WORK, src)) if re.match(r"^\d\d-\d\d\.json$", f))
    return [c for c in ids if not only or any(c.startswith(o) for o in only.split(","))]

def plain(h):
    h = re.sub(r"<sup>\s*<a [^>]*>\s*\[?(\d+)\]?\s*</a>\s*</sup>", r"[\1]", h or "")
    h = re.sub(r"</p>|<br\s*/?>", "\n", h)
    return re.sub(r"\n\s*\n+", "\n", html.unescape(re.sub(r"<[^>]+>", "", h))).strip()

def helper(lang, cid):
    """{section number: text} of Har Bracha's own translation of this chapter, if they have one"""
    p = os.path.join(HERE, "src", HELPER[lang], f"{cid}.json")
    if not os.path.exists(p): return {}
    out = {}
    for x in json.load(open(p, encoding="utf8")).get("posts", []):
        m = re.match(r"^\d\d-\d\d-(\d\d)$", x.get("slug", ""))
        if m: out[int(m.group(1))] = plain(x["title"]["rendered"]) + "\n\n" + plain(x["content"]["rendered"])
    return out

# what the trial showed the briefs leave open (21 Dec 2026): the Portuguese mixed Isaiah, Isaías and Yeshayahu in one chapter;
# Curió chose the Hebrew names for books on 22 Dec, and the list of names for people the same day
EXTRA = {"pt": """Books of the Bible go by their Hebrew names, spelled like this: Bereshit, Shemot, Vayikra, Bamidbar, Devarim, Yehoshua, Shoftim, I Shmuel, II Shmuel, I Melachim, II Melachim, Yeshayahu, Yirmiyahu, Yechezkel, Hoshea, Yoel, Amos, Ovadia, Yoná, Micha, Nachum, Chavakuk, Tsefania, Chagai, Zecharia, Malachi, Tehilim, Mishlei, Iyov, Shir HaShirim, Rut, Eichá, Kohelet, Ester, Daniel, Ezra, Nechemia, I Divrei HaYamim, II Divrei HaYamim. Never the Portuguese (Gênesis, Salmos, Isaías) or the English (Genesis, Psalms). A person is not a book: people of the Bible follow the list in the Portuguese brief (o profeta Isaías, o profeta Jeremias, Abraham, Yaacov), while the book stays Hebrew (Yeshayahu 58:13). Other works keep their house forms, as the brief says.

"""}

@functools.lru_cache(None)
def system(lang):
    brief = open(os.path.join(WORK, "TRANSLATE.md"), encoding="utf8").read()
    # English has no brief of its own: the general brief is written for it (a chapter of an official-English volume that
    # Har Bracha left out of its English edition, such as a foreword or Simḥat Ha-bayit 10)
    own = "" if lang == "en" else open(os.path.join(WORK, f"TRANSLATE-{lang}.md"), encoding="utf8").read()
    briefs = ("The brief follows (work/TRANSLATE.md). Follow it exactly. This chapter belongs to a volume Har Bracha has published in English, "
              "but they left this chapter out of their English edition, so it is an AI chapter and takes the AI forms the brief gives (ḥ for ח)."
              if lang == "en" else
              f"Two briefs follow: the general one (written for English) and the {NAME[lang]} one, which says where {NAME[lang]} differs. Follow both exactly; where they differ, the {NAME[lang]} brief wins.")
    return f"""You translate Peninei Halakha, by Rabbi Eliezer Melamed (Yeshivat Har Bracha), from the Hebrew into {NAME[lang]}, for Pearls, which labels the result "AI translation". {briefs}

How this job differs from what the briefs say about files: you are given ONE section at a time (its Hebrew title, body and footnotes) and you answer with JSON, not a file. Nobody runs work/check.py for you before your answer is read, so meet its rules yourself: one <p> paragraph for each Hebrew <p>, every <sup>N</sup> footnote marker kept in the same place and order, every footnote translated whole and numbered exactly as the Hebrew numbers it (even where the Hebrew repeats or skips a number), no Hebrew letters left except a word the brief keeps in Hebrew, only the tags p, sup, b, i, br, blockquote and span. You cannot write to work/corrections: where the Hebrew cites a place that plainly does not hold what it quotes, keep the Hebrew's numbers and say nothing. Translate everything; add nothing. "chapter" is the chapter's title in {NAME[lang]}, without its number.

Har Bracha's own {HELPER_NAME[HELPER[lang]]} translation of the same section is attached when it exists, as a helper{"" if lang == "en" else f" the {NAME[lang]} brief describes"}: use it to check your reading of a hard sentence, an abbreviation or a reference, and for Har Bracha's own terms and names. The Hebrew is the source. It can belong to an older edition, so where it and the Hebrew differ, follow the Hebrew, and never carry over a sentence the Hebrew does not have.

{EXTRA.get(lang, "")}{glossary.prompt(lang)}
=== work/TRANSLATE.md ===
{brief}
""" + ("" if lang == "en" else f"""
=== work/TRANSLATE-{lang}.md ===
{own}""")

SCHEMA = {"type": "object", "additionalProperties": False, "required": ["chapter", "title", "body", "notes"], "properties": {
    "chapter": {"type": "string"}, "title": {"type": "string"}, "body": {"type": "string"},
    "notes": {"type": "array", "items": {"type": "object", "additionalProperties": False, "required": ["n", "text"],
                                          "properties": {"n": {"type": "integer"}, "text": {"type": "string"}}}}}}

def section_prompt(he, s, help_txt, fix):
    num = int(s["slug"][-2:])
    parts = [f"Chapter title (Hebrew): {he.get('chapter_he', '')}", f"Section {s['slug']}",
             f"Section title (Hebrew): {s['title_he']}", "Body (Hebrew HTML):\n" + s["body_he"]]
    if s["notes_he"]:
        parts.append("Footnotes (Hebrew):\n" + "\n\n".join(f"[{n['n']}] {n['he']}" for n in s["notes_he"]))
    else:
        parts.append("Footnotes: none (return an empty notes list).")
    if help_txt: parts.append(f"Helper, Har Bracha's own translation of section {num} (may be an older edition):\n" + help_txt)
    if fix: parts.append("A first translation of this section failed the check, which said:\n" + fix + "\nTranslate it again and meet every rule. A [?] should be settled from the Hebrew and its context where you can; keep it only where the Hebrew itself is unclear. A cited place reported missing may be a misreading by the checker: write the places the Hebrew gives, no more and no fewer.")
    return "\n\n".join(parts)

def done(lang):
    d = os.path.join(OUT, lang)
    return {f[:-5] for f in os.listdir(d) if f.endswith(".json")} if os.path.isdir(d) else set()

def requests(a):
    src = "he" if a.source == "he" else "he-en"
    have = done(a.lang) if not a.redo else set()
    redo = {x.strip(): "" for x in a.redo.split(",") if x.strip()} if a.redo else {}
    if redo:   # what check.py said about each section, so the second try knows what to mend
        for cid in sorted({s[:5] for s in redo}):
            r = subprocess.run([sys.executable, "-I", os.path.join(WORK, "check.py"), "--lang", a.lang, cid], capture_output=True, text=True)
            for line in r.stdout.splitlines():
                m = re.match(r"\s*-\s*(\d\d-\d\d-\d\d): (.*)", line)
                if m and m.group(1) in redo: redo[m.group(1)] += m.group(2) + "\n"
            r = subprocess.run([sys.executable, os.path.join(HERE, "tools", "xl_lint.py"), "--lang", a.lang, cid], capture_output=True, text=True)
            for line in r.stdout.splitlines():   # and what the second look said (tools/xl_lint.py)
                m = re.match(r"\s*-\s*(\d\d-\d\d-\d\d): (.*)", line)
                if m and m.group(1) in redo: redo[m.group(1)] += m.group(2) + "\n"
    out = []
    ids = sorted({s[:5] for s in redo}) if redo else chapters(a.only, src)
    for cid in ids:
        if not redo and os.path.exists(os.path.join(WORK, a.lang, f"{cid}.json")): continue   # never overwrite a chapter we have
        he = json.load(open(he_file(cid), encoding="utf8")); hl = helper(a.lang, cid)
        for s in he["sections"]:
            if redo and s["slug"] not in redo: continue
            if not redo and s["slug"] in have: continue
            out.append({"custom_id": f"{s['slug']}-{a.lang}", "params": {
                "model": a.model, "max_tokens": 64000,
                "output_config": {"effort": a.effort, "format": {"type": "json_schema", "schema": SCHEMA}},
                "system": [{"type": "text", "text": system(a.lang), "cache_control": {"type": "ephemeral"}}],
                "messages": [{"role": "user", "content": section_prompt(he, s, hl.get(int(s["slug"][-2:]), ""), redo.get(s["slug"], ""))}]}})
    return out

def load_state():
    return json.load(open(STATE)) if os.path.exists(STATE) else {"batches": []}

def assemble(lang):
    """write work/<lang>/BB-CC.json for every chapter whose sections are all back; returns the chapters written"""
    got = done(lang); wrote = []
    for cid in sorted({s[:5] for s in got}):
        he = json.load(open(he_file(cid), encoding="utf8"))
        if not all(s["slug"] in got for s in he["sections"]): continue
        secs, title = [], ""
        for s in he["sections"]:
            r = json.load(open(os.path.join(OUT, lang, s["slug"] + ".json"), encoding="utf8"))
            title = title or r.get("chapter", "")
            secs.append({"slug": s["slug"], f"title_{lang}": r["title"].strip(), f"body_{lang}": r["body"].strip(),
                         f"notes_{lang}": [{"n": n["n"], lang: n["text"].strip()} for n in r["notes"]]})
        doc = {"book": cid[:2], "chapter": cid[3:], f"chapter_{lang}": re.sub(r"^\s*\d+\s*[.\-–]\s*", "", title).strip(), "sections": secs}
        p = os.path.join(WORK, lang, f"{cid}.json")
        new = json.dumps(doc, ensure_ascii=False, indent=1)
        if not os.path.exists(p) or open(p, encoding="utf8").read() != new:
            open(p, "w", encoding="utf8").write(new); wrote.append(cid)
    return wrote

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["plan", "submit", "fetch", "assemble"])
    ap.add_argument("--lang", default="pt", choices=["en", "es", "pt", "fr"])
    ap.add_argument("--only", default="", help="chapter ids or prefixes, comma separated (01-02, 01)")
    ap.add_argument("--source", default="he-en", choices=["he-en", "he"])
    ap.add_argument("--redo", default="", help="section slugs to translate again, comma separated")
    ap.add_argument("--model", default="claude-opus-5-5")
    ap.add_argument("--effort", default="medium")
    a = ap.parse_args()
    os.makedirs(OUT, exist_ok=True)
    if a.cmd in ("plan", "submit"):
        reqs = requests(a)
        in_tok = sum(len(r["params"]["messages"][0]["content"]) / 2.4 for r in reqs)
        he_words = sum(len(re.sub(r"<[^>]+>", " ", r["params"]["messages"][0]["content"].split("Helper,")[0]).split()) for r in reqs)
        out_tok = he_words * 2.2 * 1.5                     # ~1.5 words per Hebrew word, ~2.2 tokens a word, plus some thinking
        sys_tok = len(system(a.lang)) / 3.5 * len(reqs)
        cost = (in_tok * 4 + sys_tok * 0.4 + out_tok * 20) / 1e6 / 2   # Opus 5.5 $4/$20 per million (cache reads $0.40), batches half
        print(f"{len(reqs)} sections in {len({r['custom_id'][:5] for r in reqs})} chapters, about {he_words:,} Hebrew words; "
              f"about {in_tok/1e6:.1f}M input and {out_tok/1e6:.1f}M output tokens, roughly ${cost:,.0f} at batch prices")
        if a.cmd == "plan" or not reqs: return
        import anthropic
        client = anthropic.Anthropic()
        st = load_state()
        for k in range(0, len(reqs), 2000):
            part = reqs[k:k + 2000]
            b = client.messages.batches.create(requests=part)
            st["batches"].append({"id": b.id, "lang": a.lang, "n": len(part), "at": time.strftime("%Y-%m-%d %H:%M"), "done": False})
            json.dump(st, open(STATE, "w"), indent=1); print("submitted", b.id)
        print("Now wait (usually under an hour, at most 24 hours) and run: python3 tools/make_xl.py fetch")
        return
    langs = {a.lang}
    if a.cmd == "fetch":
        import anthropic
        client = anthropic.Anthropic()
        st = load_state(); bad = []; left = 0; cost_in = cost_out = 0
        for b in st["batches"]:
            if b["done"]: continue
            info = client.messages.batches.retrieve(b["id"])
            if info.processing_status != "ended":
                c = info.request_counts; left += 1
                print(f"{b['id']}: still running ({c.succeeded} done, {c.processing} to go)"); continue
            for r in client.messages.batches.results(b["id"]):
                slug, lang = r.custom_id[:8], r.custom_id[9:]
                langs.add(lang)
                if r.result.type != "succeeded": bad.append(f"{slug} ({r.result.type})"); continue
                msg = r.result.message; u = msg.usage
                cost_in += (u.input_tokens or 0) + (u.cache_creation_input_tokens or 0) * 1.25 + (u.cache_read_input_tokens or 0) * 0.1
                cost_out += u.output_tokens or 0
                if msg.stop_reason not in ("end_turn", "stop_sequence"): bad.append(f"{slug} (stopped: {msg.stop_reason})"); continue
                try: j = json.loads("".join(x.text for x in msg.content if x.type == "text"))
                except Exception: bad.append(f"{slug} (not JSON)"); continue
                os.makedirs(os.path.join(OUT, lang), exist_ok=True)
                json.dump(j, open(os.path.join(OUT, lang, slug + ".json"), "w", encoding="utf8"), ensure_ascii=False, indent=1)
            b["done"] = True
            b["usage"] = {"input": round(cost_in), "output": cost_out}
        json.dump(st, open(STATE, "w"), indent=1)
        if cost_in or cost_out:
            print(f"used about {cost_in/1e6:.2f}M input and {cost_out/1e6:.2f}M output tokens, about ${(cost_in*4+cost_out*20)/1e6/2:,.2f} at batch prices")
        if bad: print(f"{len(bad)} sections failed, submit again (they are still missing): " + ", ".join(bad))
        if left: print(f"{left} batch(es) still running; run fetch again later")
    for lang in sorted(langs):
        wrote = assemble(lang)
        if not wrote: continue
        r = subprocess.run([sys.executable, "-I", os.path.join(WORK, "check.py"), "--lang", lang] + wrote, capture_output=True, text=True)
        print(r.stdout.strip())
        open(os.path.join(OUT, f"check-{lang}.txt"), "w", encoding="utf8").write(r.stdout)

if __name__ == "__main__":
    main()
