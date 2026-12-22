"""Package the AI translations into other languages (Spanish now; Portuguese, French later) for Pearls.

work/he/BB-CC.json or work/he-en/BB-CC.json (Hebrew from ph.yhb.org.il, CC BY 4.0) + work/<lang>/BB-CC.json (AI translation,
shape {book, chapter, chapter_<lang>, sections:[{slug, title_<lang>, body_<lang>, notes_<lang>:[{n, <lang>}]}]})
  -> www/xl/<lang>/BB-CC.js  (one file per chapter, loaded when the chapter is opened in that language)
  -> www/xl/index.js         (which chapters have which languages, with their translated chapter and section titles)
  -> www/xl/langs.js         (just the languages' names, loaded at startup)

Where Har Bracha publishes its own translation of a chapter (src/<lang>/BB-CC.json, fetched by fetch_xl_official.py
from ph.yhb.org.il/<lang>, CC BY 4.0), that official text ships instead of the AI one and is labelled official.

The rules (Curió, 21 Dec 2026):
  1. The Hebrew is the original. Every translation, English included, is an edition of it with its own sections; no
     translation is measured against, cut to or filled from another.
  2. An official translation ships only when it covers every Hebrew section, and then whole: all its sections, its own order.
     Otherwise the whole chapter is our AI translation. The two are never mixed in one chapter.
  3. Two editions are set side by side only where their sections are known to match: the same pages, or src/editions.json.
  -> www/editions.js   (how each edition's sections sit on the Hebrew's, for the app)
Only AI chapters that pass `work/check.py --lang <lang>` ship, as make_he_books.py does for English.
To add a language: translate into work/<lang>/, add it to LANGS below, and run this script (build.sh does)."""
import glob, html, json, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.path.join(HERE, "work"); OUT = os.path.join(HERE, "www", "xl")

# code -> name shown in the language pickers (in the language itself) and the note for a missing chapter
LANGS = {
    "es": {"name": "Español", "short": "ES", "english": "Spanish"},
    "pt": {"name": "Português", "short": "PT", "english": "Portuguese"},
    "fr": {"name": "Français", "short": "FR", "english": "French"},
}

EN_VOLS = {"01", "02", "03", "04", "05", "12", "13", "14", "15"}   # the volumes Har Bracha has in English, whose text is src/en

GREEK = re.compile(r"[\u0370-\u03FF]+(?:[ \u00A0]+[\u0370-\u03FF]+)*")
def mark_scripts(h):
    """Wrap Greek words in <span lang="el"> so app.css draws them in the bundled Noto (the fonts rule, test_fonts.py).
    Markup only: the letters are untouched. Text already inside a lang span is left alone."""
    if not h or not GREEK.search(h): return h
    out, depth = [], 0
    for part in re.split(r"(<[^>]+>)", h):
        if part.startswith("<"):
            if re.match(r'<span\b[^>]*\blang=', part): depth += 1
            elif depth and part.startswith("</span"): depth -= 1
            out.append(part)
        else: out.append(part if depth else GREEK.sub(lambda m: f'<span lang="el">{m.group(0)}</span>', part))
    return "".join(out)

def valid(lang, cid):
    r = subprocess.run([sys.executable, "-I", os.path.join(WORK, "check.py"), "--lang", lang, cid], capture_output=True, text=True)
    return r.returncode == 0, r.stdout.strip()

def clean(h, lang):
    """Drop check-padding (empty paragraphs) and video placeholders, and set image placeholders apart, as clean_en does for English."""
    if not h: return h or ""
    h = re.sub(r"<p>\s*</p>", "", h)
    # a video paragraph is dropped: the app removes the video from Har Bracha's Hebrew page (Curió, 5 Nov 2026), so the
    # line would point at nothing (20 Dec 2026 audit, T5). Described images and maps keep their bracket.
    h = re.sub(r"<p>(?:<i>)?\[V[íi]d[ée]o\](?:</i>)?</p>\s*", "", h)
    h = re.sub(r"<p>(?:<i>)?(\[[^\]<]{1,60}\])(?:</i>)?</p>", r'<p class="ph-media"><i>\1</i></p>', h)
    return h

def site_posts(lang, cid):
    """Har Bracha's own sections of a chapter in a language (src/<lang>), in the site's order, without empty ones."""
    p = os.path.join(HERE, "src", lang, f"{cid}.json")
    if not os.path.exists(p): return []
    raw = json.load(open(p)); raw = raw.get("posts", []) if isinstance(raw, dict) else raw
    return sorted((q for q in raw if (q.get("content") or {}).get("rendered", "").strip()), key=lambda q: q["slug"])

def hebrew(cid):
    """The original every translation is made from and measured against: work/he, or work/he-en for a volume that also has
    official English. Never the English site's list: English is one more translation of the Hebrew."""
    for d in ("he", "he-en"):
        p = os.path.join(WORK, d, f"{cid}.json")
        if os.path.exists(p): return json.load(open(p))
    return None

ED = json.load(open(os.path.join(HERE, "src", "editions.json")))
def ed_map(cid, lang):
    """The checked list of Hebrew positions behind an edition's sections (src/editions.json): None when there is none, 0 when
    the two can't be matched."""
    for langs, m in ED["map"].get(cid, {}).items():
        if lang in langs.split(","): return m
    return None
def ed_ok(cid, m, n, heb):
    """Does the list have one entry for each of the edition's n sections, and account for every Hebrew section?"""
    if m == 0: return True
    want = set(range(1, len(heb) + 1)); got = {x for e in m for x in (e if isinstance(e, list) else [e])}
    return len(m) == n and got <= want and got | set(ED["only_he"].get(cid, [])) == want

def mostly_hebrew(h):
    t = re.sub(r"<[^>]+>", " ", h)
    return len(re.findall("[א-ת]", t)) > len(re.findall("[A-Za-zÀ-ÿ]", t))

def official(lang, cid, he):
    """Har Bracha's own translation of a chapter, whole and in its own order: (sections, introduction), None when there is
    none, or a sentence saying why it can't ship (the AI translation stays whole; the two are never mixed).
    It is complete when it has exactly the Hebrew's sections, or when src/editions.json accounts for every one of them.
    Every section the site publishes ships: nothing is left out to fit another edition."""
    posts = site_posts(lang, cid)
    if not posts: return None
    heb = [s["slug"] for s in he["sections"]]
    intro = [q for q in posts if q["slug"].endswith("-00") and q["slug"] not in heb]   # a chapter's unnumbered introduction
    if len(intro) < len(posts): posts = [q for q in posts if q not in intro]
    else: intro = []
    slugs, m = [q["slug"] for q in posts], ed_map(cid, lang)
    wrong = [q["slug"] for q in posts if mostly_hebrew(q["content"]["rendered"])]   # a page the site filled with Hebrew by mistake: that section isn't translated
    if wrong: return f"official translation is not complete ({', '.join(wrong)} is in Hebrew on the site), AI kept"
    if m is None and slugs != heb:
        lack, more = [s for s in heb if s not in slugs], [s for s in slugs if s not in heb]
        if not more: return f"official translation is not complete (no {', '.join(lack)}), AI kept"
        return f"CHECK BY HAND, AI kept: Har Bracha divides this chapter differently from the Hebrew (extra {', '.join(more)}; missing {', '.join(lack) or 'none'}): match its sections in src/editions.json"
    if m is not None and not ed_ok(cid, m, len(posts), heb):
        return f"CHECK BY HAND, AI kept: src/editions.json no longer fits this chapter ({len(posts)} sections, {len(heb)} in the Hebrew)"
    now = list(ED["he_now"].get(cid, heb))
    def link(i):   # the Hebrew page behind section i; the chapter's first page when the two can't be matched
        if m == 0: return f"https://ph.yhb.org.il/{now[0]}/"
        e = m[i] if m else i + 1
        return he["sections"][(e[0] if isinstance(e, list) else e) - 1]["link"]
    def pack(q, i):
        body = re.sub(r"(?is)<(script|style|iframe|form)\b.*?</\1>", "", q["content"]["rendered"])
        title = sec_title(html.unescape(re.sub(r"<[^>]+>", "", q["title"]["rendered"])).strip())   # the site numbers its section titles; the app numbers them itself
        return {"slug": q["slug"], "link": link(i), "src": q.get("link") or "", "title": title, "body": mark_scripts(body.strip()), "notes": []}
    return [pack(q, i) for i, q in enumerate(posts)], (pack(intro[0], 0) if intro else None)

# The app numbers chapters and sections itself, so a number at the start (or, in Kashrut, the end) of a title is dropped
# for display: "4 – La opinión…", "Capítulo 04 - Introducción", "La leche y sus derivados - 30". The text is untouched.
def sec_title(t):
    return re.sub(r"^\d{1,2}\s*[\.\)–—-]\s*|^\d{1,2}\s+(?=[^\d\s])", "", (t or "").strip())
def ch_title(t):
    t = re.sub(r"^Cap[ií]tulo\s+\d{1,2}\b\s*[\.\-–—:]?\s*|^Chapitre\s+\d{1,2}\b\s*[\.\-–—:]?\s*", "", (t or "").strip())
    t = re.sub(r"\s+[-–—]\s*\d{1,2}$", "", sec_title(t))
    return t.strip()

def main():
    os.makedirs(OUT, exist_ok=True)
    index = {"langs": {k: {"name": v["name"], "short": v["short"], "english": v["english"]} for k, v in LANGS.items()}, "ch": {}}
    for lang in LANGS:
        d = os.path.join(OUT, lang); os.makedirs(d, exist_ok=True)
        for f in glob.glob(os.path.join(d, "*.js")): os.remove(f)
        shipped, n_off, report = 0, 0, []
        ids = sorted({os.path.basename(f)[:-5] for f in glob.glob(os.path.join(WORK, lang, "*.json"))}
                     | {os.path.basename(f)[:-5] for f in glob.glob(os.path.join(HERE, "src", lang, "*.json"))})
        for cid in ids:
            f = os.path.join(WORK, lang, f"{cid}.json")
            he = hebrew(cid)
            if not he: report.append(f"{cid}: no Hebrew source"); continue
            off = official(lang, cid, he)
            if isinstance(off, str): report.append(f"{cid}: {off}"); off = None
            if off:
                secs, intro = off
                src = json.load(open(os.path.join(HERE, "src", lang, f"{cid}.json")))
                data = {"id": cid, "lang": lang, "translator": "official", "sections": secs,
                        "title": ch_title((src.get("chapter") if isinstance(src, dict) else "") or "")}
                if intro: data["intro"] = intro
                open(os.path.join(d, f"{cid}.js"), "w").write("window.PH_BOOK_LOAD(" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ");\n")
                index["ch"].setdefault(cid, {})[lang] = {"t": data["title"], "s": [s["title"] for s in secs], "o": 1}
                shipped += 1; n_off += 1; continue
            if not os.path.exists(f): continue
            ok, msg = valid(lang, cid)
            if not ok: report.append(f"{cid}: failing checks, not shipped\n{msg}"); continue
            xl = json.load(open(f))
            by = {s["slug"]: s for s in xl.get("sections", [])}
            now = list(ED["he_now"].get(cid, []))   # Hebrew rewritten since: these sections' own pages are gone or say something else
            gone = f"https://ph.yhb.org.il/{now[0]}/" if now else ""
            secs = []
            for s in he["sections"]:
                t = by[s["slug"]]
                secs.append({"slug": s["slug"], "link": gone or s["link"], "title": sec_title(t.get(f"title_{lang}")),
                             "body": clean(t.get(f"body_{lang}"), lang),
                             "notes": [{"n": n.get("n"), "t": (n.get(lang) or "").strip().replace("\n", "<br>")} for n in (t.get(f"notes_{lang}") or [])]})
            data = {"id": cid, "lang": lang, "translator": "AI", "title": ch_title(xl.get(f"chapter_{lang}")), "sections": secs}
            open(os.path.join(d, f"{cid}.js"), "w").write("window.PH_BOOK_LOAD(" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ");\n")
            index["ch"].setdefault(cid, {})[lang] = {"t": data["title"], "s": [s["title"] for s in secs]}
            shipped += 1
        print(f"{lang}: {shipped} chapters shipped, {n_off} of them Har Bracha's official translation")
        for r in report: print(r)
    open(os.path.join(OUT, "index.js"), "w").write(
        "window.PH_XL = " + json.dumps(index, ensure_ascii=False, separators=(",", ":")) + ";\n")
    # the names of the languages alone, loaded at startup (www/lazy.js): index.js itself loads only when it is needed
    open(os.path.join(OUT, "langs.js"), "w").write(
        "// the reading languages, from make_xl_books.py (xl/index.js has their chapter and section titles)\n"
        "window.PH_XL_LANGS = " + json.dumps(index["langs"], ensure_ascii=False, separators=(",", ":")) + ";\n")

    editions(index["ch"])

def editions(ch):
    """www/editions.js (PEARLS_ED): what the app needs to move between two editions of a chapter without assuming that their
    section numbers mean the same thing.
      he:  chapter -> the Hebrew page numbers, where they aren't simply 1 to the number of sections the English has
      ht:  chapter -> the Hebrew section titles in the Hebrew's own order, where the English is divided differently
      no:  chapter -> language -> the page numbers of that official translation, where they aren't 1 to its number of sections
      map: chapter -> language -> the Hebrew positions behind each section of the edition Pearls shows (0: not matched)"""
    out, bad = {"he": {}, "ht": {}, "no": {}, "map": {}, "rec": ED["he_rec"]}, []   # rec: Hebrew recordings of the earlier edition
    plain = lambda cid, n: [0] if cid.endswith("-00") else list(range(1, n + 1))   # a foreword is page 00
    ids = sorted({os.path.basename(p)[:-5] for d in ("he", "he-en") for p in glob.glob(os.path.join(WORK, d, "*.json"))})
    for cid in ids:
        heb = [s["slug"] for s in hebrew(cid)["sections"]]
        now, en = ED["he_now"].get(cid, heb), site_posts("en", cid)
        n_en = len(en) if en and (cid[:2] in EN_VOLS or [q["slug"] for q in en] == heb) else len(heb)
        nums = [int(s[-2:]) for s in now]
        if ed_map(cid, "en") is not None and cid[:2] in EN_VOLS:   # the app's other Hebrew titles follow the English order
            out["ht"][cid] = [now[s] for s in now] if isinstance(now, dict) else [
                re.sub(r"^\s*[א-ת]{1,2}\s*[–-]\s*", "", s["title_he"]).strip() for s in hebrew(cid)["sections"]]
        if nums != plain(cid, n_en): out["he"][cid] = nums
        for lang in ("en", *LANGS):
            if lang == "en": n, made = n_en, not (cid[:2] in EN_VOLS)
            else:
                x = ch.get(cid, {}).get(lang)
                if not x: continue
                n, made = len(x["s"]), not x.get("o")
                if not made:
                    no = [int(q["slug"][-2:]) for q in official(lang, cid, hebrew(cid))[0]]
                    if no != plain(cid, n): out["no"].setdefault(cid, {})[lang] = no
            m = ed_map(cid, lang)
            if made and m != 0: m = None   # our own translation is made from these very Hebrew sections
            if m is None and n != len(now): bad.append(f"{cid} {lang}: {n} sections, {len(now)} in the Hebrew, not matched in src/editions.json"); m = 0
            if m and not ed_ok(cid, m, n, heb): bad.append(f"{cid} {lang}: src/editions.json no longer fits"); m = 0
            if m is not None: out["map"].setdefault(cid, {})[lang] = m
    with open(os.path.join(HERE, "www", "editions.js"), "w") as f:
        f.write("// generated by make_xl_books.py from src/editions.json: how the sections of a chapter's translations sit on the Hebrew's\n"
                "window.PEARLS_ED = " + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n")
    print(f"editions: {len(out['map'])} chapters whose translations are divided differently from the Hebrew")
    for b in bad: print("CHECK BY HAND, shown without the Hebrew beside it:", b)

if __name__ == "__main__":
    main()
