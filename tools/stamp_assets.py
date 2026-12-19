#!/usr/bin/env python3
"""Version stamps for the app's code and styles (19 Dec 2026, the slow-phone check).

Reopening Pearls on a slow phone took ~3 seconds because the browser asked the site about each of ~60 files, one
round trip each, before it would use its own copy. With a stamp in the name (app.js?v=1a2b3c4d5e, the start of the
file's SHA-256) a copy can be kept for a year: a new version of a file has a new stamp, so it is fetched at once.
functions/_middleware.js gives the year only when the stamp matches the file it serves, so a stale stamp is never cached.

Har Bracha's text and recordings lists are not stamped and stay "live reads" (asked every time): the catalogue,
the recordings list, What's new, the language index, the sayings, the quiz, the Daily Pearl schedule and the
Hebrew titles. edition.js is not stamped either: each Pages project answers it differently.

    python3 tools/stamp_assets.py           # writes the stamps into www/index.html (build.sh runs it)
    python3 tools/stamp_assets.py --check   # exits 1 if a stamp is out of date (test_stamps.py)
"""
import hashlib, json, os, re, sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WWW = os.path.join(HERE, "www")
INDEX = os.path.join(WWW, "index.html")
LIVE = {"edition.js", "catalog.js", "catalog_he.js", "audio.js", "updates.js", "content.js", "sayings.js",
        "xl/index.js", "titles-he.js", "quiz.js", "daily-pearl.js"}

def stamp(path):
    with open(os.path.join(WWW, path), "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()[:10]

def files(html):
    """every script and stylesheet index.html names, and every file lazy.js can load"""
    out = re.findall(r'(?:src|href)="([^"?#:]+\.(?:js|css))(?:\?v=[0-9a-f]+)?"', html)
    lazy = open(os.path.join(WWW, "lazy.js"), encoding="utf8").read()
    groups = lazy[lazy.index("var G = {"):lazy.index("};", lazy.index("var G = {"))]
    out += re.findall(r'"([\w/.-]+\.js)"', groups) + ["study.css", "review.css", "print.css"]
    seen = []
    for f in out:
        if f not in seen and os.path.exists(os.path.join(WWW, f)): seen.append(f)
    return seen

def build():
    html = open(INDEX, encoding="utf8").read()
    V = {f: stamp(f) for f in files(html) if f not in LIVE}
    def tag(m):
        f = m.group(2)
        return f'{m.group(1)}="{f}?v={V[f]}"' if f in V else f'{m.group(1)}="{f}"'
    new = re.sub(r'(src|href)="([^"?#:]+\.(?:js|css))(?:\?v=[0-9a-f]+)?"', tag, html)
    new = re.sub(r"<script>window\.PEARLS_V = \{.*?\};</script>",
                 "<script>window.PEARLS_V = " + json.dumps(V, separators=(",", ":")) + ";</script>", new, flags=re.S)
    return html, new

if __name__ == "__main__":
    old, new = build()
    if "--check" in sys.argv:
        if old != new:
            print("stamps: out of date. Run python3 tools/stamp_assets.py"); sys.exit(1)
        print("stamps: up to date"); sys.exit(0)
    if old != new:
        open(INDEX, "w", encoding="utf8").write(new)
    print("stamps: written" if old != new else "stamps: already up to date")
