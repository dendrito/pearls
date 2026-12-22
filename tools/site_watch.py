#!/usr/bin/env python3
"""What Har Bracha added to or took off ph.yhb.org.il: whole books, chapters and sections, in every language Pearls follows.
A plain script: no AI, nothing paid. Part of the daily refresh (tools/weekly_refresh.py), which hands it the list of pages it
already fetched, so it costs no extra requests on a quiet day.

Why it exists (22 Dec 2026): the refresh compared only the chapters Pearls already had, so a whole new book (volume 22) went
into its list of dates without a word, and so did 15 chapters Har Bracha had taken down.

    python3 tools/site_watch.py            # list the site now and print everything Pearls lacks or the site dropped
    python3 tools/site_watch.py --all      # the same, with what src/site-known.json already explains

Each finding is reported once (src/site-reported.json remembers it) and drops off by itself once Pearls catches up. Something
we have looked at and decided to leave goes in src/site-known.json with the reason: {"he": {"01-00": "why"}}; a key is a book
("22"), a chapter ("01-00") or a section ("02-22-04")."""
import collections, glob, html, json, os, re, sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SLUG = re.compile(r"^\d\d-\d\d-\d\d$")
LANG = {"he": "Hebrew", "en": "English", "es": "Spanish", "fr": "French", "ru": "Russian"}
MOST_GONE = 0.15   # more than this share of a language missing is a broken listing, not Har Bracha taking pages down

def jload(p, default):
    try: return json.load(open(p, encoding="utf-8"))
    except (OSError, ValueError): return default

def pearls_has(here=HERE):
    """{lang: {slug}}: every section Pearls holds from the site, in each language."""
    have = collections.defaultdict(set)
    for d in ("he", "he-en"):
        for f in glob.glob(os.path.join(here, "work", d, "*.json")): have["he"].update(s["slug"] for s in jload(f, {}).get("sections", []))
    for l in ("en", "es", "fr", "ru"):
        for f in glob.glob(os.path.join(here, "src", l, "[0-9]*.json")):
            d = jload(f, []); have[l].update(p["slug"] for p in (d.get("posts", []) if isinstance(d, dict) else d))
    return have

def known(ack, slug): return any(k in ack for k in (slug, slug[:5], slug[:2]))

def compare(lang, listing, have, chapters, books, ack=()):
    """[{kind: "new"|"gone", what: "book"|"chapter"|"section", lang, id, slugs}] for one language.
    chapters / books: what Pearls has in any language. A chapter Pearls has a place for but not yet in this language is not
    news here: the refresh fetches it by itself."""
    site = {s for s in listing if SLUG.match(s)}
    out = []
    def add(kind, what, id_, slugs): out.append({"kind": kind, "what": what, "lang": lang, "id": id_, "slugs": sorted(slugs)})
    def split(slugs, whole_book, whole_ch):
        by = collections.defaultdict(lambda: collections.defaultdict(set))
        for s in slugs: by[s[:2]][s[:5]].add(s)
        for b in sorted(by):
            if whole_book(b): yield "book", b, set().union(*by[b].values()); continue
            for c in sorted(by[b]):
                if whole_ch(c): yield "chapter", c, by[b][c]
                else:
                    for s in sorted(by[b][c]): yield "section", s, {s}
    new = {s for s in site - have if not known(ack, s) and (lang == "he" or s[:5] not in chapters)}
    for what, i, sl in split(new, lambda b: b not in books, lambda c: c not in chapters): add("new", what, i, sl)
    gone = have - site
    if have and len(gone) > MOST_GONE * len(have):
        return out + [{"kind": "listing", "what": "listing", "lang": lang, "id": "", "slugs": sorted(gone)}]
    left_b, left_c = {s[:2] for s in site}, {s[:5] for s in site}
    for what, i, sl in split({s for s in gone if not known(ack, s)}, lambda b: b not in left_b, lambda c: c not in left_c): add("gone", what, i, sl)
    return out

def key(f): return f"{f['kind']} {f['lang']} {f['id']} {len(f['slugs'])}"

def sentence(f, name="", extra=""):
    """One plain line for the issue and the log."""
    l, n = LANG[f["lang"]], len(f["slugs"])
    if f["kind"] == "listing": return f"{l}: {n} sections Pearls has were not in the site's list today. That many at once looks like a broken list, so nothing is reported as removed."
    where = {"book": f"book {f['id']}", "chapter": f"chapter {f['id']}", "section": f"section {f['id']}"}[f["what"]]
    size = "" if f["what"] == "section" else f", {n} section{'s' if n > 1 else ''}"
    if f["what"] == "book":
        c = len({s[:5] for s in f["slugs"]}); size = f", {c} chapter{'s' if c > 1 else ''}{size}"
    url = f"https://ph.yhb.org.il/{'' if f['lang'] == 'he' else f['lang'] + '/'}{f['slugs'][0]}/"
    head = f"{'New' if f['kind'] == 'new' else 'Removed'} in {l}: {where}" + (f", {name}" if name else "") + size
    return head + (f"{extra}. {url}" if f["kind"] == "new" else ". Pearls still has it.")

def report(listings, here=HERE, describe=None, everything=False):
    """(lines for findings not reported before, the keys to remember). describe(finding) -> (name, extra) asks the site for a
    new page's title; it is called only for findings that are new today."""
    have = pearls_has(here); chapters = {s[:5] for v in have.values() for s in v}
    chapters |= {os.path.basename(f)[:5] for d in ("he", "he-en", "en", "es", "pt", "fr") for f in glob.glob(os.path.join(here, "work", d, "*.json"))}
    books = {c[:2] for c in chapters}
    ack = {} if everything else jload(os.path.join(here, "src", "site-known.json"), {})
    seen = set() if everything else set(jload(os.path.join(here, "src", "site-reported.json"), []))
    lines, keys = [], []
    for lang, listing in listings.items():
        for f in compare(lang, listing, have[lang], chapters, books, ack.get(lang, {})):
            keys.append(key(f))
            if key(f) in seen: continue
            lines.append(sentence(f, *(describe(f) if describe and f["kind"] == "new" else ("", ""))))
    return lines, sorted(keys)

def describer(get, api):
    """Names for new pages, from the site: the book's or chapter's category, a section's own title, its date and recording."""
    cats = {}
    def describe(f):
        try:
            _, _, p = get(f"{api(f['lang'])}/posts?slug={f['slugs'][0]}&_fields=title,date,categories")
            p = p[0]; name = html.unescape(re.sub(r"<[^>]+>", "", p["title"]["rendered"])).strip()
            if f["what"] != "section" and p.get("categories"):
                c = p["categories"][0]
                for _ in range(2 if f["what"] == "book" else 1):
                    if (f["lang"], c) not in cats: cats[(f["lang"], c)] = get(f"{api(f['lang'])}/categories/{c}?_fields=name,parent")[2]
                    k = cats[(f["lang"], c)]; name = html.unescape(k["name"]).strip(); c = k.get("parent") or c
            extra = f", published {p['date'][:10]}"
            if f["lang"] == "he":
                s = next((s for s in f["slugs"] if s[3:5] != "00"), f["slugs"][0])   # a foreword is seldom recorded
                if get(f"https://cdn1.yhb.org.il/mp3/{s}.mp3", want_json=False, method="HEAD")[0] == 200: extra += ", with recordings"
            return name, extra
        except Exception: return "", ""   # the finding matters more than its name
    return describe

if __name__ == "__main__":
    sys.path.insert(0, os.path.join(HERE, "tools")); import weekly_refresh as wr
    lines, _ = report({l: wr.list_modified(l) for l in ("he", "en", "es", "fr")}, describe=describer(wr.get, wr.api), everything="--all" in sys.argv)
    print("\n".join("- " + l for l in lines) or "Pearls has everything on the site, or src/site-known.json says why not.")
