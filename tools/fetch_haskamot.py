#!/usr/bin/env python3
"""Har Bracha's rabbinic endorsements (haskamot), as they publish them, for Credits -> Endorsements (#haskamot).

Reads ph.yhb.org.il/<lang>/ph1/ (Hebrew, English, Spanish, French: there is no Portuguese) and writes
www/haskamot.js. The words are copied, never edited; the photos are not taken.

    python3 tools/fetch_haskamot.py            # fetches and writes
    python3 tools/fetch_haskamot.py DIR        # reads DIR/<lang>.html instead
"""
import html, json, os, re, sys, urllib.request
from html.parser import HTMLParser

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URLS = {"he": "https://ph.yhb.org.il/ph1/", "en": "https://ph.yhb.org.il/en/ph1/",
        "es": "https://ph.yhb.org.il/es/ph1/", "fr": "https://ph.yhb.org.il/fr/ph1/"}
VOID = {"img", "br", "hr", "input", "meta", "link", "source", "wbr"}
BLOCK = {"p", "div", "h1", "h2", "h3", "h4", "li", "br", "blockquote"}


class Widgets(HTMLParser):
    """The page's Elementor widgets in order: (kind, css classes, text split into paragraphs)."""
    def __init__(self):
        super().__init__()
        self.depth, self.at, self.out, self.inside, self.skip, self.page = 0, None, [], None, 0, None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in VOID:
            if tag == "br" and self.inside:
                self.inside[2].append("\n")
            return
        self.depth += 1
        if a.get("data-elementor-type") == "wp-page":
            self.page = self.depth
        if self.page and not self.inside and a.get("data-widget_type"):
            self.inside = [a["data-widget_type"].split(".")[0], a.get("class", ""), []]
            self.at = self.depth
        if tag in ("script", "style", "noscript"):
            self.skip += 1
        if self.inside and tag in BLOCK:
            self.inside[2].append("\n")

    def handle_endtag(self, tag):
        if tag in VOID:
            return
        if tag in ("script", "style", "noscript"):
            self.skip -= 1
        if self.inside:
            if tag in BLOCK:
                self.inside[2].append("\n")
            if self.depth == self.at:
                kind, cls, bits = self.inside
                paras = [" ".join(p.split()) for p in "".join(bits).split("\n")]
                self.out.append((kind, cls, [p for p in paras if p]))
                self.inside = None
        if self.page and self.depth == self.page:
            self.page = None
        self.depth -= 1

    def handle_data(self, data):
        if self.inside and not self.skip:
            self.inside[2].append(data.replace("\n", " "))


def plain(x):
    return " ".join(html.unescape(re.sub(r"<[^>]+>", " ", x)).split())


def parse(text, lang):
    w = Widgets(); w.feed(text)
    page = {"url": URLS[lang], "title": "", "note": "", "list": []}
    cur = None
    for kind, cls, paras in w.out:
        if not paras:
            continue
        if "rav-name" in cls:
            cur = {"name": " ".join(paras), "role": "", "words": []}; page["list"].append(cur)
        elif cur and "rav-title" in cls:
            cur["role"] = " ".join(paras)
        elif cur and "p-content" in cls and kind == "text-editor":
            cur["words"] += paras
        elif not cur and kind == "heading" and not page["title"]:
            page["title"] = " ".join(paras)
        elif not cur and kind == "text-editor" and not page["note"]:
            page["note"] = " ".join(paras)
    if "<div class='rabanim'>" in text:   # the Hebrew page holds them all in one HTML block of its own
        page["list"] = []
        parts = re.split(r"<div class='rabanim( rabanim-en)?'>", text)[1:]
        for english, block in zip(parts[::2], parts[1::2]):   # two of them are written in English
            name = re.search(r"class='rav-name1'>(.*?)</div>", block, re.S)
            role = re.search(r"class='rav-name2'>(.*?)</div>", block, re.S)
            words = re.findall(r"<p class='p-content'>(.*?)</p>", block, re.S)
            rav = {"name": plain(name[1]) if name else "", "role": plain(role[1]) if role else "",
                   "words": [t for x in words for t in [plain(x)] if t]}
            if english:
                rav["lang"] = "en"
            page["list"].append(rav)
    # their French page carries the English date line: one language on a page, so it is left out
    if lang == "fr" and page["note"].startswith("Delivered in"):
        page["note"] = ""
    return page


def main():
    out = {}
    for lang, url in URLS.items():
        if len(sys.argv) > 1:
            text = open(os.path.join(sys.argv[1], lang + ".html"), encoding="utf8").read()
        else:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            text = urllib.request.urlopen(req, timeout=60).read().decode("utf8")
        out[lang] = parse(text, lang)
        empty = [r["name"] for r in out[lang]["list"] if not r["words"]]
        print(lang, len(out[lang]["list"]), "rabbis;", "without words:", empty or "none")
        if len(out[lang]["list"]) < 10:
            sys.exit(f"{lang}: the page has changed, nothing written")
    with open(os.path.join(ROOT, "www", "haskamot.js"), "w", encoding="utf8") as f:
        f.write("/* Made by tools/fetch_haskamot.py from Har Bracha's own pages, word for word. Don't edit by hand. */\n")
        f.write("window.PEARLS_HASKAMOT = " + json.dumps(out, ensure_ascii=False, indent=0) + ";\n")


if __name__ == "__main__":
    main()
