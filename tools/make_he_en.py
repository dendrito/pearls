#!/usr/bin/env python3
"""The Hebrew of the nine volumes that have Har Bracha's official English (01-05, 12-15), in the work/he shape, so that a
reading language Har Bracha has not translated a chapter into can still get a full AI translation from the Hebrew
(Curió, 21 Dec 2026: a chapter is never shown in another language as a stand-in).

    python3 tools/make_he_en.py            # fetch every section from ph.yhb.org.il and write work/he-en/BB-CC.json
    python3 tools/make_he_en.py --check    # convert src/yhb (the Hebrew-only volumes) and compare with work/he

The files go in work/he-en, not work/he: work/he is the list of Hebrew-only volumes (make_he_books.py, the daily refresh,
the word-by-word tool), and these volumes are not Hebrew-only. Har Bracha's text is unchanged: entities are decoded,
footnote anchors become <sup>N</sup> and the notes are split off, exactly as work/he has them.
Licence: ph.yhb.org.il terms, section 2.1, CC BY 4.0 (פניני הלכה, הרב אליעזר מלמד, מכון הר ברכה)."""
import html, json, os, re, sys, time, urllib.request

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, "work", "he-en")
SITE = "https://ph.yhb.org.il/wp-json/wp/v2"
ENGLISH = {"01", "02", "03", "04", "05", "12", "13", "14", "15"}
UA = {"User-Agent": "Mozilla/5.0 (Pearls reader; github.com/dendrito)"}

def get(url):
    for attempt in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=90) as r:
                return json.loads(r.read().decode("utf-8")), dict(r.headers)
        except Exception as e:
            print("retry", attempt, url, e, file=sys.stderr); time.sleep(5 * (attempt + 1))
    raise SystemExit(f"failed: {url}")

def paged(endpoint, fields):
    page, out = 1, []
    while True:
        data, hdr = get(f"{SITE}/{endpoint}?per_page=100&page={page}&_fields={fields}")
        out += data
        total = int(hdr.get("X-WP-TotalPages") or hdr.get("x-wp-totalpages") or 1)
        print(endpoint, "page", page, "of", total, file=sys.stderr)
        if page >= total: return out
        page += 1; time.sleep(0.7)

# the notes start at the rule followed by the first note's back link (a page may have other rules in its text)
FOOT = re.compile(r"(?:<div[^>]*>\s*)?<hr[^>]*>(?=(?:\s|</?(?:div|p)[^>]*>|&nbsp;|&lt;)*<a [^>]*href=['\"]#[^'\"]*(?:ftnref|ref_))(.*)$", re.S)
NOTE = re.compile(r"<a [^>]*href=['\"]#[^'\"]*(?:ftnref|ref_)[^'\"]*['\"][^>]*>\s*(?:<sup>\s*)?\[(\d+)\]\s*(?:</sup>\s*)?</a>\s*\.?\s*")   # Zemanim puts <sup> inside the link
VIDEO = re.compile(r"<div class=\"epyt-video-wrapper\">.*?</button>\s*</div>\s*</div>", re.S)

def section(content):
    """(body_he, notes_he) from a section page of ph.yhb.org.il"""
    content = VIDEO.sub("", content)
    m = FOOT.search(content); body, foot = (content[:m.start()], m.group(1)) if m else (content, "")
    body = re.sub(r"<p\s[^>]*>", "<p>", body)
    body = re.sub(r"<sup>\s*<a [^>]*>\s*\[(\d+)\]\s*</a>\s*</sup>", r"<sup>\1</sup>", body)
    body = re.sub(r"<a [^>]*>\s*(?:<sup>\s*)?\[(\d+)\]\s*(?:</sup>\s*)?</a>", r"<sup>\1</sup>", body)
    notes = []
    parts = NOTE.split(foot)   # [before, n1, text1, n2, text2, ...]
    for i in range(1, len(parts), 2):
        t = re.sub(r"</?(?:div|p)[^>]*>", "\n", parts[i + 1])
        t = re.sub(r"\n\s*\n+", "\n", t).strip()
        notes.append({"n": int(parts[i]), "he": html.unescape(t)})
    return html.unescape(body.strip()), notes

def words(h): return len(re.sub(r"<[^>]+>", " ", h or "").split())

def chapter(cid, posts, cats):
    secs = []
    for p in sorted(posts, key=lambda x: x["slug"]):
        c = (p.get("content") or {}).get("rendered", "") if isinstance(p.get("content"), dict) else p.get("content", "")
        if not c.strip(): continue
        t = p["title"]["rendered"] if isinstance(p.get("title"), dict) else p.get("title", "")
        body, notes = section(c)
        secs.append({"slug": p["slug"], "title_he": " ".join(html.unescape(t).split()), "link": p.get("link") or f"https://ph.yhb.org.il/{p['slug']}/",
                     "body_he": body, "notes_he": notes})
    ch = vol = ""
    used = {c for p in posts for c in p.get("categories", [])}
    for c in cats:
        if c["id"] in used and c.get("parent"):
            ch = html.unescape(c["name"]); vol = html.unescape(next((x["name"] for x in cats if x["id"] == c["parent"]), ""))
    return {"book": cid[:2], "chapter": cid[3:], "volume_he": [vol] if vol else [], "chapter_he": ch,
            "words": sum(words(s["body_he"]) + sum(words(n["he"]) for n in s["notes_he"]) for s in secs), "sections": secs}

def plain(h):   # the words alone: tags, attributes and spacing are not the text
    h = re.sub(r"\[(\d+)\]", r"<sup>\1</sup>", h or "")
    return " ".join(re.sub(r"<[^>]+>", " ", h).split())

def check():
    """the converter against work/he, which was made from the same site: every section's words and note numbers should
    match. A few differ for reasons that are not the converter's (Har Bracha revised the page since, or our copy was
    mended by hand), so it passes at 99%."""
    bad = n = 0
    for f in sorted(os.listdir(os.path.join(HERE, "src", "yhb"))):
        if not re.match(r"\d\d\.json$", f): continue
        d = json.load(open(os.path.join(HERE, "src", "yhb", f)))
        by = {}
        for p in d["posts"]: by.setdefault(p["slug"][:5], []).append(p)
        for cid, ps in sorted(by.items()):
            wp = os.path.join(HERE, "work", "he", f"{cid}.json")
            if not os.path.exists(wp): continue
            ours = {s["slug"]: s for s in chapter(cid, ps, d.get("categories", []))["sections"]}
            for s in json.load(open(wp))["sections"]:
                n += 1; o = ours.get(s["slug"])
                same = o and plain(o["body_he"]) == plain(s["body_he"]) and [x["n"] for x in o["notes_he"]] == [x["n"] for x in s["notes_he"]] \
                    and all(plain(a["he"]) == plain(b["he"]) for a, b in zip(o["notes_he"], s["notes_he"]))
                if not same: bad += 1; print("differs:", s["slug"])
    print(f"converter check: {n - bad}/{n} sections match work/he")
    return bad <= n // 100

def main():
    if "--check" in sys.argv: sys.exit(0 if check() else 1)
    os.makedirs(OUT, exist_ok=True)
    cats = paged("categories", "id,name,slug,parent")
    posts = paged("posts", "slug,title,content,link,categories")
    by = {}
    for p in posts:
        if re.match(r"^\d\d-\d\d-\d\d$", p["slug"]) and p["slug"][:2] in ENGLISH: by.setdefault(p["slug"][:5], []).append(p)
    en = {f[:-5] for f in os.listdir(os.path.join(HERE, "src", "en")) if f[:2] in ENGLISH}
    for cid, ps in sorted(by.items()):
        if cid not in en: continue   # an introduction or a chapter the app has no place for
        json.dump(chapter(cid, ps, cats), open(os.path.join(OUT, f"{cid}.json"), "w"), ensure_ascii=False, indent=1)
    print(f"wrote {len([c for c in by if c in en])} chapters to work/he-en")

if __name__ == "__main__":
    main()
