#!/usr/bin/env python3
"""Slim Hebrew footnotes (by post slug and note number) for the nine volumes that have an official English edition.
Input: the Hebrew posts (WordPress API, via fetch_ph_hebrew.paged). Output: src/yhb-notes/BB-CC.json = {slug: {notes: {n: text}, paras: [paragraph text]}}.
Used by tools/ibid_resolve.js to score an ibid. against the Hebrew footnote. Run where ph.yhb.org.il is reachable."""
import json, os, re, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import fetch_ph_hebrew as F
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "yhb-notes")
TAG = re.compile(r"<[^>]+>")
def notes(html):
    m = re.search(r"<hr[^>]*/?>", html)
    if not m: return {}
    parts = re.split(r"\[(\d+)\]</a>\.?", html[m.end():])
    out = {}
    for i in range(1, len(parts) - 1, 2):
        t = TAG.sub("", parts[i + 1]).replace("&quot;", '"').replace("&#8217;", "’").replace("&amp;", "&").strip()
        if t: out[parts[i]] = t
    return out
def paras(html):
    m = re.search(r"<hr[^>]*/?>", html)
    body = html[:m.start()] if m else html
    return [t for t in (TAG.sub("", x).replace("&quot;", '"').replace("&amp;", "&").strip() for x in re.findall(r"<p[^>]*>(.*?)</p>", body, re.S)) if t]
def main():
    os.makedirs(OUT, exist_ok=True)
    chap = {}
    for p in F.paged("posts", "slug,content"):
        m = re.match(r"^(\d\d)-(\d\d)-(\d\d)", p["slug"])
        if not m or m.group(1) not in F.ENGLISH: continue
        h = p["content"]["rendered"]
        chap.setdefault(m.group(1) + "-" + m.group(2), {})[p["slug"]] = {"notes": notes(h), "paras": paras(h)}
    for c, d in chap.items(): json.dump(d, open(os.path.join(OUT, c + ".json"), "w"), ensure_ascii=False)
    print(len(chap), "chapters,", sum(len(v["notes"]) for d in chap.values() for v in d.values()), "notes")
if __name__ == "__main__": main()
