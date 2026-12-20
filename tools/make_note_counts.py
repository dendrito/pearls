#!/usr/bin/env python3
"""How many footnotes each chapter has, per reading language -> www/note-counts.js (PH_NOTES).

Peninei Halakha numbers notes through the chapter, so "see above 1, note 8" is chapter 1's note 8. A cross-reference
past a chapter's last note (an author's slip, or one language numbering differently) stays plain text instead of
opening a chapter that does not have it. Run by build.sh and the weekly refresh after the books are made.
"""
import glob, json, os, re

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WWW = os.path.join(HERE, "www")


def load_js(path):
    s = open(path, encoding="utf-8").read()
    return json.loads(s[s.index("(") + 1:s.rindex(")")])


def max_ftn(html):
    mx = 0
    for m in re.finditer(r"id=['\"][^'\"]*(?:ftn|fen)(?!ref)[^'\"]*['\"][^>]*>\s*\[?(\d+)\]?", html or "", re.I):
        mx = max(mx, int(m.group(1)))
    for m in re.finditer(r"href=['\"]#[^'\"]*(?:ftnref|fenref)[^'\"]*['\"][^>]*>\s*\[?(\d+)\]?", html or "", re.I):
        mx = max(mx, int(m.group(1)))
    return mx


def fd_count(html):   # Women's Prayer / Zemanim: <div class='footnotes'><ol><li id='fn-…'> numbered per section
    return len(re.findall(r"<li id=['\"]fn-\d+-\d+['\"]", html or ""))


out = {"en": {}, "he": {}, "es": {}, "pt": {}, "fr": {}}
for f in sorted(glob.glob(os.path.join(WWW, "en", "*.js"))):
    secs = load_js(f)
    secs = secs if isinstance(secs, list) else secs.get("sections", [])
    html = [((s.get("content") or {}).get("rendered") or "") for s in secs]
    n = max([max_ftn(h) for h in html] + [sum(fd_count(h) for h in html)] + [0])
    if n: out["en"][os.path.basename(f)[:5]] = n
for f in sorted(glob.glob(os.path.join(WWW, "books", "*.js"))):
    d = load_js(f)
    n = max([int(x.get("n") or 0) for s in d["sections"] for x in (s.get("notes_en") or [])] + [0])
    if n and d["id"] not in out["en"]: out["en"][d["id"]] = n
for lang in ("es", "pt", "fr"):
    for f in sorted(glob.glob(os.path.join(WWW, "xl", lang, "*.js"))):
        d = load_js(f)
        n = max([int(x.get("n") or 0) for s in d["sections"] for x in (s.get("notes") or [])] +
                [max_ftn(s.get("body")) for s in d["sections"]] + [0])
        if n: out[lang][d["id"]] = n
for f in sorted(glob.glob(os.path.join(HERE, "work", "he", "*.json"))):
    d = json.load(open(f, encoding="utf-8"))
    n = max([int(x.get("n") or 0) for s in d["sections"] for x in (s.get("notes_he") or [])] + [0])
    if n: out["he"][os.path.basename(f)[:5]] = n
for f in sorted(glob.glob(os.path.join(HERE, "src", "yhb-notes", "*.json"))):
    d = json.load(open(f, encoding="utf-8"))
    ns = [int(k) for sec in d.values() for k in (sec.get("notes") or {}) if str(k).isdigit()]
    cid = os.path.basename(f)[:5]
    if ns and cid not in out["he"]: out["he"][cid] = max(ns)

with open(os.path.join(WWW, "note-counts.js"), "w", encoding="utf-8") as w:
    w.write("// How many footnotes each chapter has, per reading language (tools/make_note_counts.py). Made by the build.\n")
    w.write("window.PH_NOTES = " + json.dumps(out, separators=(",", ":"), sort_keys=True) + ";\n")
print("note counts:", {k: len(v) for k, v in out.items()})
