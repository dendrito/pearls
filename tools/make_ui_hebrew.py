#!/usr/bin/env python3
"""Write www/fonts/web/ui-hebrew.css from fonts.css: a Hebrew face (U+0590-05FF) for every bundled Latin family, so a
label in any skin font draws its Hebrew with a bundled Hebrew typeface (Frank Ruhl Libre under serif families,
Assistant under the rest). Each Hebrew face copies the font-weight of a Latin face of the same family and style
exactly: Chromium matches by weight before unicode-range, and a Hebrew face with its own weight range wins the match
and leaves the Latin letters to a fallback font. Run after fetch_webfonts.py adds a family."""
import os, re
here = os.path.dirname(os.path.abspath(__file__))
web = os.path.join(here, "..", "www", "fonts", "web")
HEBREW = {"Frank Ruhl Libre", "Assistant", "David Libre", "Rubik", "Bellefair", "Suez One", "Noto Sans Hebrew", "Noto Serif Hebrew"}
SERIF = {"Cormorant Garamond", "EB Garamond", "Instrument Serif", "Newsreader", "Noto Serif", "Fraunces",
         "Libre Baskerville", "Lora", "Playfair Display", "Source Serif 4", "Crimson Pro", "Spectral"}
RANGE = "U+0590-05FF,U+FB1D-FB4F,U+20AA"
css = open(os.path.join(web, "fonts.css"), encoding="utf-8").read()
faces = set()
for b in re.findall(r"@font-face\s*\{(.*?)\}", css, re.S):
    fam = re.search(r"font-family:\s*'([^']+)'", b).group(1)
    if fam in HEBREW or "Arabic" in fam or "Cyrillic" in fam: continue
    style = re.search(r"font-style:\s*(\w+)", b).group(1)
    weight = re.search(r"font-weight:\s*([^;]+);", b).group(1).strip()
    faces.add((fam, style, weight))
out = [l for l in open(os.path.join(web, "ui-hebrew.css"), encoding="utf-8").read().split("\n") if l.startswith(("/*", " ")) and "@font-face" not in l]
for fam, style, weight in sorted(faces):
    src = "frank-ruhl-libre-hebrew-wght-normal.woff2" if fam in SERIF else "assistant-hebrew-wght-normal.woff2"
    out.append(f"@font-face{{font-family:'{fam}';font-style:{style};font-display:swap;font-weight:{weight};src:url({src}) format('woff2');unicode-range:{RANGE}}}")
open(os.path.join(web, "ui-hebrew.css"), "w", encoding="utf-8").write("\n".join(out) + "\n")
print(len(faces), "Hebrew faces")
