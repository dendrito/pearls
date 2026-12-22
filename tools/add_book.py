#!/usr/bin/env python3
"""Bring a new Hebrew book or chapter from ph.yhb.org.il into work/he, exactly as Har Bracha publishes it. No AI, nothing paid.

    python3 tools/add_book.py 22           # every chapter of book 22
    python3 tools/add_book.py 22-03        # one chapter
    python3 tools/add_book.py 22 --check   # compare work/he with the site, write nothing

Each section's words are compared with the site's after the conversion (the test the daily refresh uses), and nothing is
written unless all of them match. It also records in www/audio.js which chapters have every section recorded in Hebrew.
A new BOOK then needs its name and looks by hand: make_he_books.py (VOLUMES, ORDER), www/data.js (PH_META), www/covers.js,
VOL_XL in www/app.js. Then: python3 tools/add_book.py --build"""
import json, os, re, subprocess, sys
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path[:0] = [HERE, os.path.join(HERE, "tools")]
import make_he_en as conv, weekly_refresh as wr
BUILD = [["python3", "make_catalog.py"], ["python3", "make_xl_books.py"], ["python3", "make_he_books.py"], ["python3", "tools/make_he_titles.py"],
         ["python3", "tools/make_note_counts.py"], ["python3", "tools/make_search_index.py"], ["node", "tools/make_chapter_pages.mjs"],
         ["python3", "patch_webfonts.py"], ["python3", "test_fonts.py"],
         ["python3", "tools/stamp_assets.py"]]

def main():
    if "--build" in sys.argv:
        for c in BUILD: print("$", " ".join(c), flush=True); subprocess.run(c, cwd=HERE, check=True)
        return 0
    want = next((a for a in sys.argv[1:] if re.fullmatch(r"\d\d(-\d\d)?", a)), None)
    if not want: print(__doc__); return 1
    cats = conv.paged("categories", "id,name,slug,parent")
    by = {}
    for s in wr.list_modified("he"):
        if re.fullmatch(r"\d\d-\d\d-\d\d", s) and s.startswith(want): by.setdefault(s[:5], []).append(s)
    if not by: print(f"nothing on the site for {want}"); return 1
    made, bad = {}, []
    for cid, slugs in sorted(by.items()):
        posts = wr.fetch_chapter("he", slugs); d = made[cid] = conv.chapter(cid, posts, cats)
        site = {p["slug"]: wr.he_key(p["content"]["rendered"]) for p in posts if wr.full(p)}
        for s in d["sections"]:
            ours = wr.he_key(s["body_he"] + "".join((n["he"]).lstrip(" .") for n in s["notes_he"]))
            marks = [int(n) for n in re.findall(r"<sup>(\d+)</sup>", s["body_he"])]
            if ours != site.pop(s["slug"], None): bad.append(f"{s['slug']}: the words differ from the site's")
            if marks != [n["n"] for n in s["notes_he"]]: bad.append(f"{s['slug']}: note marks {marks}, notes {[n['n'] for n in s['notes_he']]}")
        bad += [f"{s}: missing" for s in site]
        print(f"{cid}: {len(d['sections'])} sections, {sum(len(s['notes_he']) for s in d['sections'])} notes, {d['words']} words · {d['chapter_he']}", flush=True)
    if bad: print("\n".join(bad)); print("nothing written"); return 1
    if "--check" in sys.argv:
        diff = [c for c, d in made.items() if wr.jload(os.path.join(HERE, "work", "he", c + ".json")) != d]
        print("different from work/he: " + (", ".join(diff) or "none")); return bool(diff)
    for c, d in made.items():
        json.dump(d, open(os.path.join(HERE, "work", "he", c + ".json"), "w"), ensure_ascii=False, indent=0)
    aud = wr.audio_map(); new = 0
    for c, d in made.items():
        rec = [wr.exists(f"{wr.CDN}/{s['slug']}.mp3") for s in d["sections"]]
        if all(rec): aud[c] = [1, (aud.get(c) or [0, 0])[1]]; new += 1
        else: print(f"{c}: {sum(rec)} of {len(rec)} sections have a Hebrew recording")
    wr.write_audio(dict(sorted(aud.items())))
    print(f"wrote {len(made)} chapters to work/he, {new} of them recorded in Hebrew"); return 0

if __name__ == "__main__": sys.exit(main())
