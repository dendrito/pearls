#!/usr/bin/env python3
"""Word-by-word glosses for the second site (pearls-study): every Hebrew word of Peninei Halakha, its transliteration and
its meaning, written once by an AI model through the Message Batches API (half price), then shipped as www/il/BB-CC.js.

The Hebrew is Har Bracha's text; nothing here changes it. Glosses are an AI translation and the app labels them so.

    pip3 install anthropic
    export ANTHROPIC_API_KEY=...            # or: ant auth login
    python3 tools/make_il.py plan           # what it will send, and the rough cost
    python3 tools/make_il.py submit         # sends the batch (English); keeps its id in work/il/.batches.json
    python3 tools/make_il.py fetch          # when the batch has ended: writes work/il/BB-CC.json and www/il/BB-CC.js
    python3 tools/make_il.py submit --missing   # only the words a first run left out

Options: --lang en (default; es/pt/fr later), --only 01-04 (one chapter or book prefix, for a trial), --model.
Sources: src/yhb-notes/BB-CC.json (official-English volumes: paragraphs and footnotes) and work/he/BB-CC.json
(Hebrew-only volumes). A word is keyed by its unpointed form, the same way www/interlinear.js looks it up.
"""
import argparse, html, json, os, re, sys, time

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, "work", "il")
WWW = os.path.join(HERE, "www", "il")
STATE = os.path.join(OUT, ".batches.json")
COLS = ["tr", "en", "es", "pt", "fr"]
CHUNK = 150
LANG_NAME = {"en": "English", "es": "Spanish", "pt": "Brazilian Portuguese", "fr": "French"}

# the same tokenizer and key as www/interlinear.js
WORD = re.compile(r"[א-ת֑-ֽֿ-ׇ]+(?:[\"'׳״][א-ת֑-ֽֿ-ׇ]+)*['׳]?")
def norm(w):
    w = re.sub(r"[֑-ֽֿ-ׇ]", "", w).replace("״", '"').replace("׳", "'")
    return re.sub(r'"+$', "", re.sub(r"^[\"']+", "", w))
def plain(h):
    h = re.sub(r"<sup.*?</sup>", " ", h or "", flags=re.S)
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", h))).strip()

def sections():
    """yield (chapter id, section number, Hebrew text) for every section of the library"""
    d = os.path.join(HERE, "src", "yhb-notes")
    for f in sorted(os.listdir(d)):
        if not f.endswith(".json"): continue
        j = json.load(open(os.path.join(d, f), encoding="utf8"))
        for slug in sorted(j):
            v = j[slug]; parts = [plain(p) for p in v.get("paras", [])]
            parts += [plain(n if isinstance(n, str) else json.dumps(n, ensure_ascii=False)) for n in (v.get("notes") or {}).values()]
            yield slug[:5], int(slug.split("-")[-1]), "\n".join(parts)
    d = os.path.join(HERE, "work", "he")
    for f in sorted(os.listdir(d)):
        if not f.endswith(".json"): continue
        j = json.load(open(os.path.join(d, f), encoding="utf8"))
        for s in j.get("sections", []):
            parts = [plain(s.get("title_he", "")), plain(s.get("body_he", ""))] + [plain(n.get("he", "")) for n in s.get("notes_he") or []]
            yield s["slug"][:5], int(s["slug"].split("-")[-1]), "\n".join(parts)

SYSTEM = """You write the word-by-word layer of an interlinear reader for Peninei Halakha, the halakha series by Rabbi Eliezer Melamed (Yeshivat Har Bracha). The reader sees the Hebrew word, and under it your transliteration and your gloss. You are given one section of the Hebrew text for context and a list of word forms from it (unpointed, as printed). For every form in the list, return exactly one entry: w (the form exactly as given), tr, g.

tr: how the word is read in this context, in Sephardi transliteration (Modern London S&P, as the S&P community's SPIN prints it):
- ב is always b (with or without dagesh). ח is h. כּ and ק are k; כ without dagesh is kh. צ is ts. ת is t. ו as a consonant is v. Consonant yod is y.
- No accents, macrons, dots or other diacritics. Apostrophe for ayin or alef between vowels (re'eh, ma'ariv, te'amim) and for alef after a silent sheva (mal'akh).
- Sheva is sounded at the start of a word (except after the prefix u-), as the second of two shevas mid-word, under a letter with dagesh hazak, under the first of two identical letters, and after a long vowel; it is silent after a short vowel, after u-, before a begadkefat letter with dagesh lene, and at the end of a word.
- Join a one-letter prefix with a hyphen: ve-, u-, ha-, be-, ba-, le-, la-, mi-, me-, she-, ke-, ka- (ve-ha-bayit, ba-shabbat, she-amru).
- Lowercase, except names of people, places, books and festivals (Rambam, Yerushalayim, Shulhan Arukh, Pesah).
- The Name: ה' or ה׳ and any written Name of God is read as "Hashem"; א-לוהים and similar forms with a dash are read "Elokim" (as Har Bracha writes it).
- Abbreviations and acronyms (with " or ', e.g. שו"ע, מ"ב, רמב"ם, ר', סי'): give the full reading (Shulhan Arukh, Mishna Berura, Rambam, Rabbi, siman).
- Numbers written as letters (סעיף ג, דף כא): give the number's Hebrew reading (gimel, kaf-alef).

g: the meaning of the word in this sentence, in {LANG}: short (1 to 4 words, at most 6), including what its prefixes add ("and the house", "on Shabbat", "that they said"). Translate only what the word says; add no opinion, explanation of the law or source. Keep the words an English reader of Peninei Halakha keeps: Shabbat, Yom Tov, mitzva, halakha, berakha, kiddush, havdala, muktzeh, eruv, Ḥanuka, Pesaḥ, Sukkot, kashrut, tefillin, tzitzit, mezuza, Kohen; give a technical term with a short meaning when it helps ("muktzeh (set aside)"). Names of books and people: the name ("Mishna Berura", "Rabbi Akiva"). For an abbreviation, the expanded meaning. For a number, the number ("3", "21"). For the Name, "Hashem".
Return every listed form exactly once, in the order given."""

SCHEMA = {"type": "object", "additionalProperties": False, "required": ["words"], "properties": {"words": {"type": "array", "items": {
    "type": "object", "additionalProperties": False, "required": ["w", "tr", "g"],
    "properties": {"w": {"type": "string"}, "tr": {"type": "string"}, "g": {"type": "string"}}}}}}

def have(lang):
    """forms already glossed, per chapter: {id: {sec: {form: row}}}"""
    got = {}
    if os.path.isdir(OUT):
        for f in os.listdir(OUT):
            if re.match(r"^\d\d-\d\d\.json$", f): got[f[:5]] = json.load(open(os.path.join(OUT, f), encoding="utf8"))
    return got

def requests(lang, only, missing, model):
    got = have(lang) if missing else {}
    out, chseen = [], {}
    for cid, sec, text in sections():
        if only and not cid.startswith(only): continue
        # a word is glossed once per chapter, in the first section it appears in; the app looks a word up in its own
        # section first and then anywhere in the chapter
        forms, seen = [], chseen.setdefault(cid, set())
        for m in WORD.finditer(text):
            f = norm(m.group(0))
            if f and f not in seen: seen.add(f); forms.append(f)
        if missing:
            i = COLS.index(lang)
            done = {f for r2 in (got.get(cid) or {}).values() for f, e in r2.items() if e[0] and e[i]}
            forms = [f for f in forms if f not in done]
        for k in range(0, len(forms), CHUNK):
            part = forms[k:k + CHUNK]
            out.append({"custom_id": f"{cid}-{sec:02d}-{lang}-{k // CHUNK}", "params": {
                "model": model, "max_tokens": 32000,
                "output_config": {"effort": "low", "format": {"type": "json_schema", "schema": SCHEMA}},
                "system": [{"type": "text", "text": SYSTEM.replace("{LANG}", LANG_NAME[lang]), "cache_control": {"type": "ephemeral"}}],
                "messages": [{"role": "user", "content": f"Section {cid}-{sec:02d}:\n\n{text[:20000]}\n\nWord forms ({len(part)}):\n" + "\n".join(part)}]}})
    return out

def load_state():
    return json.load(open(STATE)) if os.path.exists(STATE) else {"batches": []}

def write_www():
    os.makedirs(WWW, exist_ok=True); n = 0
    for cid, data in sorted(have("en").items()):
        with open(os.path.join(WWW, cid + ".js"), "w", encoding="utf8") as f:
            f.write("/* generated by tools/make_il.py from work/il: AI translation, word by word */\nPEARLS_IL.put(" + json.dumps(cid) + "," + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ");\n")
        n += 1
    print(f"wrote {n} chapters to www/il/")

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["plan", "submit", "fetch", "www"])
    ap.add_argument("--lang", default="en", choices=["en", "es", "pt", "fr"])
    ap.add_argument("--only", default="")
    ap.add_argument("--model", default="claude-opus-5-5")
    ap.add_argument("--missing", action="store_true")
    a = ap.parse_args()
    os.makedirs(OUT, exist_ok=True)
    if a.cmd == "www": return write_www()
    if a.cmd in ("plan", "submit"):
        reqs = requests(a.lang, a.only, a.missing, a.model)
        words = sum(int(re.search(r"Word forms \((\d+)\)", r["params"]["messages"][0]["content"]).group(1)) for r in reqs)
        # rough: ~14 output tokens a word plus thinking; input ~ section text + 3k system (cached)
        out_tok = words * 14 * 1.4; in_tok = sum(len(r["params"]["messages"][0]["content"]) / 2.2 for r in reqs)
        cost = (in_tok * 4 + out_tok * 20) / 1e6 / 2   # Opus 5.5 $4/$20 per million, batches half price
        print(f"{len(reqs)} requests, {words:,} words to gloss, about {in_tok/1e6:.1f}M input and {out_tok/1e6:.1f}M output tokens, roughly ${cost:,.0f} (batch price)")
        if a.cmd == "plan" or not reqs: return
        import anthropic
        client = anthropic.Anthropic()
        st = load_state()
        for k in range(0, len(reqs), 10000):          # a batch holds up to 100,000 requests and 256 MB; keep each well under
            b = client.messages.batches.create(requests=reqs[k:k + 10000])
            st["batches"].append({"id": b.id, "lang": a.lang, "n": len(reqs[k:k + 10000]), "at": time.strftime("%Y-%m-%d %H:%M"), "done": False})
            json.dump(st, open(STATE, "w"), indent=1); print("submitted", b.id)
        print("Now wait (usually under an hour, at most 24 hours) and run: python3 tools/make_il.py fetch")
        return
    import anthropic
    client = anthropic.Anthropic()
    st = load_state(); got = have(a.lang); bad = 0; left = 0
    for b in st["batches"]:
        if b["done"]: continue
        info = client.messages.batches.retrieve(b["id"])
        if info.processing_status != "ended":
            c = info.request_counts; left += 1
            print(f"{b['id']}: still running ({c.succeeded} done, {c.processing} to go)"); continue
        for r in client.messages.batches.results(b["id"]):
            cid, sec = r.custom_id[:5], str(int(r.custom_id[6:8])); lang = r.custom_id[9:11]; i = COLS.index(lang)
            if r.result.type != "succeeded": bad += 1; continue
            msg = r.result.message
            txt = "".join(x.text for x in msg.content if x.type == "text")
            try: words = json.loads(txt)["words"]
            except Exception: bad += 1; continue
            row = got.setdefault(cid, {}).setdefault(sec, {})
            for w in words:
                f = norm(w.get("w", ""))
                if not f: continue
                e = row.get(f) or [""] * len(COLS)
                e[0] = e[0] or w.get("tr", "").strip(); e[i] = w.get("g", "").strip(); row[f] = e
        b["done"] = True
    for cid, data in got.items():
        json.dump(data, open(os.path.join(OUT, cid + ".json"), "w", encoding="utf8"), ensure_ascii=False, indent=0, sort_keys=True)
    json.dump(st, open(STATE, "w"), indent=1)
    if bad: print(f"{bad} requests failed; run: python3 tools/make_il.py submit --missing")
    if left: print(f"{left} batch(es) still running; run fetch again later")
    write_www()

if __name__ == "__main__":
    main()
