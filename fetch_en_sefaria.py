"""NOT USED since 8 Dec 2026: Har Bracha asked that Pearls show their text as published on ph.yhb.org.il, so Zemanim's
English comes from their site like every other volume (fetch_en_text.py). Kept for reference only; do not run it.

Zemanim's English from Sefaria, into src/en/05-CC.json in the same shape fetch_en_text.py writes (WordPress posts).

Why Sefaria for this one volume: chapters 1-10 on ph.yhb.org.il/en are still the 2010 translation (Chodesh, Tish'a B'Av,
lower-case "sa 390:5"), while Sefaria holds Har Bracha's later edit of the whole volume in the house style the other
volumes use (Rosh Hodesh, Tisha Be-Av, "SA 390:5"). It is the same translation: Sefaria's version is "Peninei Halakhah,
English ed. Yeshivat Har Bracha", source ph.yhb.org.il/en, licence as Sefaria states it (CC-BY-NC). Curio chose it,
1 Dec 2026 (spelling review, pearls-audit/spelling-review-2026-12-01). fetch_en_text.py skips the volume.

The text is not edited. Only the markup changes:
  - each section's first line "<b>Chapter / Section</b>" becomes the section title ("N – Section");
  - Sefaria's inline footnotes (<sup class="footnote-marker">n</sup><i class="footnote">...</i>) become a marker and a
    notes block at the end of the section, in the shape the official pages use, so "Show notes" folds them;
  - chapter and section titles go into catalog_en.json.
Re-run to refresh: python3 fetch_en_sefaria.py && python3 make_catalog.py && python3 make_en_books.py"""
import html, json, os, re, sys, urllib.parse, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
BOOK, TITLE = "05", "Peninei Halakhah, Zemanim"
VERSION = "Peninei Halakhah, English ed. Yeshivat Har Bracha"
URL = "https://www.sefaria.org/download/version/" + urllib.parse.quote(f"{TITLE} - en - {VERSION}.json")
PAGE = "https://www.sefaria.org/{}.{}.{}?lang=en&ven=" + urllib.parse.quote(VERSION.replace(" ", "_"))

def split_notes(t):
    """Pull every <i class="footnote">...</i> out of a paragraph (they can hold <i> of their own); return text, notes."""
    out, notes, i = "", [], 0
    while True:
        j = t.find('<i class="footnote">', i)
        if j < 0: return out + t[i:], notes
        out += t[i:j]; k = m = j + len('<i class="footnote">'); depth = 1
        while depth and m < len(t):
            a, b = t.find("<i", m), t.find("</i>", m)
            if b < 0: m = len(t); break
            if 0 <= a < b and t[a + 2] in " >": depth += 1; m = a + 2
            else: depth -= 1; m = b + 4
        notes.append(t[k:m - 4].strip()); out += "\u0000"; i = m   # \0 marks where the note was

def section(c, s, paras):
    head = re.sub(r"</?b>", "", paras[0]).strip()
    chap, _, title = head.partition(" / ")
    if not title: sys.exit(f"{c}:{s} has no 'Chapter / Section' heading: {head[:80]}")
    body, notes, nums = [], [], []
    for p in paras[1:]:
        text, ns = split_notes(p)
        # the marker Sefaria puts before each note: <sup class="footnote-marker">n</sup>\0
        def mark(m):
            n = m.group(1); nums.append(n)
            return f'<sup><a id="_z{c:02d}ftnref{n}" href="#_z{c:02d}ftn{n}">[{n}]</a></sup>'
        text = re.sub(r'<sup class="footnote-marker">([^<]+)</sup>\u0000', mark, text)
        if "\u0000" in text or len(nums) - len(notes) != len(ns): sys.exit(f"{c}:{s} a footnote without its marker")
        notes += ns
        text = text.strip()
        if text.startswith("<img"):   # the one figure (12:12, how the candles are set up and lit)
            text = text.replace("<img ", '<img alt="How the candles are set up and lit on each night of Ḥanuka" ', 1)
        if text: body.append(f"<p>{text}</p>")
    if notes:
        body.append('<div>\n<hr size="1" />\n' + "\n".join(
            f"<div><a href='#_z{c:02d}ftnref{n}' id='_z{c:02d}ftn{n}'>[{n}]</a> {t}</div>" for n, t in zip(nums, notes)) + "\n</div>")
    slug = f"{BOOK}-{c:02d}-{s:02d}"
    post = {"slug": slug, "link": PAGE.format(TITLE.replace(" ", "_").replace(",", "%2C"), c, s),
            "title": {"rendered": f"{s} – {title.strip()}"}, "content": {"rendered": "\n".join(body)}}
    return chap.strip(), title.strip(), post

def plain(h): return html.unescape(re.sub(r"<[^>]+>", "", h)).strip()

def main():
    req = urllib.request.Request(URL, headers={"User-Agent": "Pearls (offline text build)"})
    with urllib.request.urlopen(req, timeout=120) as r: data = json.load(r)
    if data.get("versionTitle") != VERSION: sys.exit("unexpected version: " + str(data.get("versionTitle")))
    chapters = data["text"][""]
    cat_path = os.path.join(HERE, "catalog_en.json"); cat = json.load(open(cat_path))
    vol = next(v for v in cat["volumes"] if v["book"] == BOOK)
    if len(chapters) != len(vol["chapters"]): sys.exit("chapter count differs from the catalogue")
    for c, secs in enumerate(chapters, 1):
        cc = vol["chapters"][c - 1]
        if cc["n"] != c or cc["sections"] != len(secs): sys.exit(f"chapter {c}: section count differs from the catalogue")
        posts, titles, chap = [], [], None
        for s, paras in enumerate(secs, 1):
            ch, title, post = section(c, s, paras)
            chap = chap or ch; posts.append(post); titles.append(plain(title))
        json.dump(posts, open(os.path.join(HERE, "src", "en", f"{BOOK}-{c:02d}.json"), "w"), ensure_ascii=False)
        cc["title"], cc["sectionTitles"] = plain(chap), titles
        cc["source"] = "sefaria"
    json.dump(cat, open(cat_path, "w"), ensure_ascii=False, indent=1)
    print(len(chapters), "Zemanim chapters from Sefaria,", sum(len(s) for s in chapters), "sections")

if __name__ == "__main__":
    main()
