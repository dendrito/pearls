"""catalog_en.json (extracted from ph.yhb.org.il/en) -> www/catalog.js"""
import json, os, re
here = os.path.dirname(os.path.abspath(__file__))
cat = json.load(open(os.path.join(here, "catalog_en.json")))
order = ["01", "02", "03", "04", "05", "12", "13", "14", "15"]
vols = sorted(cat["volumes"], key=lambda v: order.index(v["book"]) if v["book"] in order else 99)
# Titles stay as Har Bracha publishes them, ĥ included (their condition, 8 Dec 2026: the official text as published).
# The app shows ĥ as ḥ only if HB.asPublished is turned off (www/app.js); set AS_PUBLISHED = False to bake that in here.
AS_PUBLISHED = True
het = (lambda s: s) if AS_PUBLISHED else (lambda s: s.replace("ĥ", "ḥ").replace("Ĥ", "Ḥ") if isinstance(s, str) else s)
EDMAP = json.load(open(os.path.join(here, "src", "editions.json")))["map"]
def has_english(cid, he):
    """Har Bracha's own English of the chapter is here: every numbered section, or for a foreword (which the English edition
    may write its own way) or a chapter src/editions.json matches to the Hebrew, any page."""
    p = os.path.join(here, "src", "en", cid + ".json")
    n = sum(bool(((q.get("content") or {}).get("rendered") or "").strip()) for q in json.load(open(p))) if os.path.exists(p) else 0
    return n > 0 and (cid.endswith("-00") or n >= len(he["sections"]) or any("en" in k.split(",") for k in EDMAP.get(cid, {})))
def ai_en(cid):
    """our AI English of a chapter Har Bracha left out of its English edition (work/en, made by tools/make_xl.py --lang en),
    if it passes work/check.py; make_he_books.py writes it to www/books/ and the app labels it as an AI translation"""
    import subprocess, sys
    p = os.path.join(here, "work", "en", cid + ".json")
    if not os.path.exists(p): return None
    r = subprocess.run([sys.executable, "-I", os.path.join(here, "work", "check.py"), cid], capture_output=True, text=True)
    return json.load(open(p)) if r.returncode == 0 else None
def he_num(s): return re.sub(r"^\s*[א-ת\"׳״']{1,4}\s*[-–]\s*", "", s or "").strip()
for v in vols:
    v["title"] = v["title"].split("–")[-1].strip()
    v["title"] = het({"Shabbat": "Laws of Shabbat", "Prayer": "Laws of Prayer", "Zemanim": "Zemanim", "Sukkot": "Laws of Sukkot"}.get(v["title"], v["title"]))
    for c in v["chapters"]:
        c["title"] = (c.get("title") or "").strip() or None
        c["sectionTitles"] = [s.strip() for s in c.get("sectionTitles") or [] if s and s.strip()]
        c["sections"] = c.get("sections") or len(c["sectionTitles"])
        # a chapter Har Bracha has not put in English (14-10, most forewords): the app shows its Hebrew, asking first (heVol in app.js)
        hp = os.path.join(here, "work", "he-en", f'{v["book"]}-{c["n"]:02d}.json')
        he = json.load(open(hp)) if os.path.exists(hp) else None
        if he and not has_english(os.path.basename(hp)[:-5], he):
            c.update(he=True, translated=False, titleHe=he_num(he["chapter_he"]), title="Preface" if c["n"] == 0 else None,
                     sections=len(he["sections"]), sectionTitles=[he_num(s["title_he"]) for s in he["sections"]])
            en = ai_en(os.path.basename(hp)[:-5])
            if en:   # all of it in our AI English: it reads like a chapter of a Hebrew-only book (heVol in app.js)
                c.update(translated=True, title="Preface" if c["n"] == 0 else en["chapter_en"],
                         sectionTitles=["Preface"] if c["n"] == 0 else [re.sub(r"^\s*\d{1,2}\s*\.\s+", "", x["title_en"]).strip() for x in en["sections"]])
        c["title"] = het(c["title"]); c["sectionTitles"] = [het(s) for s in c["sectionTitles"]]
out = "window.PH_CATALOG = " + json.dumps({"volumes": vols}, ensure_ascii=False, separators=(",", ":")) + ";\n"
open(os.path.join(here, "www", "catalog.js"), "w").write(out)
print(len(vols), "volumes,", sum(len(v["chapters"]) for v in vols), "chapters,", len(out) // 1024, "KB")
