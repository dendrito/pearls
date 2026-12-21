"""Package the AI translations into other languages (Spanish now; Portuguese, French later) for Pearls.

work/he/BB-CC.json (Hebrew from ph.yhb.org.il, CC BY 4.0) + work/<lang>/BB-CC.json (AI translation,
shape {book, chapter, chapter_<lang>, sections:[{slug, title_<lang>, body_<lang>, notes_<lang>:[{n, <lang>}]}]})
  -> www/xl/<lang>/BB-CC.js  (one file per chapter, loaded when the chapter is opened in that language)
  -> www/xl/index.js         (which chapters have which languages, with their translated chapter and section titles)
  -> www/xl/langs.js         (just the languages' names, loaded at startup)

Where Har Bracha publishes its own translation of a chapter (src/<lang>/BB-CC.json, fetched by fetch_xl_official.py
from ph.yhb.org.il/<lang>, CC BY 4.0), that official text ships instead of the AI one and is labelled official; a
chapter ships official only if every section of the Hebrew has its official counterpart.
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

def official(lang, cid, he):
    """The official translation of a chapter, section by section; None if there is none, False if the site lacks a section,
    "extra:<slugs>" if it has a section the Hebrew list does not (never dropped silently; for an official-English volume,
    where the list is the English site's, the chapter still ships and main() reports what was left out)."""
    p = os.path.join(HERE, "src", lang, f"{cid}.json")
    if not os.path.exists(p): return None
    raw = json.load(open(p)); raw = raw.get("posts", []) if isinstance(raw, dict) else raw
    posts = {q["slug"]: q for q in raw if (q.get("content") or {}).get("rendered", "").strip()}
    if not posts: return None
    extra = sorted(set(posts) - {s["slug"] for s in he["sections"]})
    if extra and not he.get("fromEn"): return "extra:" + ", ".join(extra)   # the site has a section the Hebrew list lacks: matching by slug could ship the wrong page, so the AI chapter stays
    secs = []
    for s in he["sections"]:
        q = posts.get(s["slug"])
        if not q: return False   # partial: the AI chapter stays
        body = re.sub(r"(?is)<(script|style|iframe|form)\b.*?</\1>", "", q["content"]["rendered"])
        title = html.unescape(re.sub(r"<[^>]+>", "", q["title"]["rendered"])).strip()
        title = sec_title(title)   # the site numbers its section titles; the app numbers them itself
        secs.append({"slug": s["slug"], "link": s["link"], "src": q.get("link") or "", "title": title, "body": mark_scripts(body.strip()), "notes": []})
    return secs

HE_NUM = {c: v for c, v in zip("אבגדהוזחטיכלמנסעפצקרשת", [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 200, 300, 400])}
def he_number(t):   # "ח – קטנים" -> 8, "יא – ..." -> 11
    m = re.match(r"^\s*([א-ת]{1,3})['׳\"״]?\s*[-–—]", t or "")
    return sum(HE_NUM.get(c, 0) for c in m.group(1)) if m else None

def official_by_number(lang, cid, hen):
    """An official translation that follows a newer Hebrew edition than the English (es 03-05: the English has nine
    sections, the Hebrew and Har Bracha's Spanish eight): match its sections to work/he-en by their printed numbers.
    Only when every Hebrew section has exactly one counterpart and nothing is left over; otherwise None."""
    p = os.path.join(HERE, "src", lang, f"{cid}.json")
    if not os.path.exists(p) or not hen: return None
    raw = json.load(open(p)); raw = raw.get("posts", []) if isinstance(raw, dict) else raw
    posts = [q for q in raw if (q.get("content") or {}).get("rendered", "").strip()]
    by = {}
    for q in posts:
        m = re.match(r"^\s*(\d{1,2})\s*[\.\)–—-]", html.unescape(re.sub(r"<[^>]+>", "", q["title"]["rendered"])))
        if not m or int(m.group(1)) in by: return None
        by[int(m.group(1))] = q
    nums = [he_number(s["title_he"]) for s in hen["sections"]]
    if None in nums or len(set(nums)) != len(nums) or set(nums) != set(by): return None
    secs = []
    for s, n in zip(hen["sections"], nums):
        q = by[n]
        body = re.sub(r"(?is)<(script|style|iframe|form)\b.*?</\1>", "", q["content"]["rendered"])
        title = sec_title(html.unescape(re.sub(r"<[^>]+>", "", q["title"]["rendered"])).strip())
        secs.append({"slug": s["slug"], "link": s["link"], "src": q.get("link") or "", "title": title, "body": mark_scripts(body.strip()), "notes": []})
    return secs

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
            hp = os.path.join(WORK, "he", f"{cid}.json")
            hep = os.path.join(WORK, "he-en", f"{cid}.json")   # Har Bracha's Hebrew of an official-English volume (tools/make_he_en.py)
            hen = json.load(open(hep)) if os.path.exists(hep) else None
            if os.path.exists(hp): he = json.load(open(hp))
            else:   # a volume with official English: Har Bracha's translation into this language can ship as official too
                ep = os.path.join(HERE, "src", "en", f"{cid}.json")
                if not os.path.exists(ep): report.append(f"{cid}: no Hebrew source"); continue
                he = {"sections": [{"slug": q["slug"], "link": f"https://ph.yhb.org.il/{q['slug']}/"} for q in json.load(open(ep))
                                   if (q.get("content") or {}).get("rendered", "").strip()], "fromEn": True}
            off = official(lang, cid, he)
            if off is False and he.get("fromEn"):
                off = official_by_number(lang, cid, hen) or False
                if off: report.append(f"{cid}: official shipped, its sections matched to the Hebrew by number ({len(off)} sections)")
            if off is False: report.append(f"{cid}: official translation lacks a section, AI kept")
            if isinstance(off, str):   # loud: Har Bracha's own translation exists and is not shown until someone checks it
                report.append(f"{cid}: CHECK BY HAND, AI kept: the official translation has sections the Hebrew lacks ({off[6:]})"); off = None
            if off:
                src = json.load(open(os.path.join(HERE, "src", lang, f"{cid}.json")))
                data = {"id": cid, "lang": lang, "translator": "official", "sections": off,
                        "title": ch_title((src.get("chapter") if isinstance(src, dict) else "") or "")}
                open(os.path.join(d, f"{cid}.js"), "w").write("window.PH_BOOK_LOAD(" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ");\n")
                index["ch"].setdefault(cid, {})[lang] = {"t": data["title"], "s": [s["title"] for s in off], "o": 1}
                if he.get("fromEn"):   # an official-English volume: sections the English site lacks have nothing to sit beside, said out loud
                    raw = src.get("posts", []) if isinstance(src, dict) else src
                    used = {re.sub(r"^.*/(\d\d-\d\d-\d\d)/?$", r"\1", s.get("src") or "") for s in off} | {s["slug"] for s in off}
                    left = sorted({q["slug"] for q in raw if (q.get("content") or {}).get("rendered", "").strip()} - used)
                    if left: report.append(f"{cid}: official shipped without {', '.join(left)} (no English section to match)")
                shipped += 1; n_off += 1; continue
            if not os.path.exists(f): continue
            if not os.path.exists(hp):
                if not hen: continue
                he = hen   # an AI chapter of an official-English volume follows Har Bracha's Hebrew sections
            ok, msg = valid(lang, cid)
            if not ok: report.append(f"{cid}: failing checks, not shipped\n{msg}"); continue
            xl = json.load(open(f))
            by = {s["slug"]: s for s in xl.get("sections", [])}
            secs = []
            for s in he["sections"]:
                t = by[s["slug"]]
                secs.append({"slug": s["slug"], "link": s["link"], "title": sec_title(t.get(f"title_{lang}")),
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

if __name__ == "__main__":
    main()
