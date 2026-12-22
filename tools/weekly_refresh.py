#!/usr/bin/env python3
"""The daily refresh of Har Bracha's own content. A plain script: no AI, nothing paid. Run by .github/workflows/weekly-refresh.yml.

Yeshivat Har Bracha keeps improving ph.yhb.org.il: it reviews translations, adds new ones (English Kashrut, Spanish and French
chapters) and adds recordings. Once a day (GitHub Actions, free) this script
  1. lists every post on each language site with its "modified" date (about 80 small requests in all), and compares the
     dates with src/ph-modified.json, so it fetches only the chapters Har Bracha touched;
  2. re-fetches those chapters (English, Spanish, French) and keeps the new text only when it really differs, and never when
     the site now returns less than we have (a half-published or failed page keeps our copy, and says so);
  3. re-reads Zemanim's English from Sefaria while fetch_en_text.py leaves that volume to fetch_en_sefaria.py;
  4. looks for new recordings on cdn1.yhb.org.il for chapters that had none;
  5. rebuilds the app's data (official always replaces AI: make_he_books.py and make_xl_books.py switch a chapter to Har Bracha's
     translation as soon as every section of it is published), writes www/content.js (what the apps compare to pull updates),
     adds a plain-language entry to the What's new page (www/updates.js) and a line to src/refresh-log.md.
Every run also compares the whole list of pages with what Pearls has (tools/site_watch.py): a book, chapter or section that
is new on the site, or gone from it, goes in the log and the GitHub issue once, in every language.
A day with nothing new writes nothing at all: no log line, no new manifest timestamp, no audio or What's new entry, so the
workflow finds no diff and makes no commit (and Cloudflare Pages does not redeploy).
The Hebrew of chapters we translated with AI is never changed here (work/ is only edited by hand). When Har Bracha touches
the Hebrew of such a chapter, its words are compared with the Hebrew it was translated from, work/he or work/he-en (footnote numbers, spaces and markup aside): a change of
formatting only is a note in the log, and a real change of wording lists the chapter, its sections and its AI translations in
the log and in a GitHub issue so those translations can be brought up to date. Translations that are Har Bracha's own stay as
they are until Har Bracha revises them (Curió, 20 Dec 2026): only our AI translations follow a revised Hebrew.

Har Bracha's words are saved exactly as the site sends them. Nothing here edits text.

    python3 tools/weekly_refresh.py              # fetch, rebuild, write the report to build/refresh-report.json
    python3 tools/weekly_refresh.py --dry-run    # fetch and report, change nothing in the repo
Exit codes: 0 done (changed or not), 2 the site refused us (bot check or errors): nothing is written."""
import argparse, collections, datetime, glob, hashlib, html, json, os, re, subprocess, sys, time, urllib.error, urllib.request

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://ph.yhb.org.il"
CDN = "https://cdn1.yhb.org.il/mp3"
UA = {"User-Agent": "Mozilla/5.0 (compatible; Pearls weekly refresh; +https://github.com/dendrito)", "Accept": "application/json"}
STATE = os.path.join(HERE, "src", "ph-modified.json")
EN_TITLES = os.path.join(HERE, "src", "en_titles.json")   # Har Bracha's English chapter titles for the Hebrew-only volumes
SITE_REPORTED = os.path.join(HERE, "src", "site-reported.json")   # what site_watch.py has already reported
LOG = os.path.join(HERE, "src", "refresh-log.md")
REPORT = os.path.join(HERE, "build", "refresh-report.json")
SIGN_ERROR = ""   # set by sign_manifest when CONTENT_SIGNING_KEY doesn't sign
FIRST_RUN_SINCE = "2026-11-20T00:00:00"   # our copies were fetched 22 Nov: on the first run, only newer edits are re-fetched
PAUSE = 1.0
CID = re.compile(r"^(\d\d-\d\d)-\d\d$")

class Blocked(Exception): pass

def say(*a): print(*a, flush=True)

def get(url, want_json=True, method="GET"):
    """One polite request. The site answers a bot check with an HTML page: wait and try again, then give up (Blocked)."""
    last = None
    for attempt in range(5):
        try:
            req = urllib.request.Request(url, headers=UA, method=method)
            with urllib.request.urlopen(req, timeout=60) as r:
                body = r.read()
                if not want_json: return r.status, dict(r.headers), body
                try: return r.status, dict(r.headers), json.loads(body.decode("utf-8"))
                except ValueError: last = "not JSON (bot check?)"
        except urllib.error.HTTPError as e:
            if not want_json and e.code in (403, 404, 410): return e.code, dict(e.headers or {}), b""
            if e.code == 400 and want_json:
                try: return 400, dict(e.headers or {}), json.loads(e.read().decode("utf-8"))
                except Exception: pass
            last = f"HTTP {e.code}"
        except Exception as e:
            last = str(e)
        wait = 20 * (attempt + 1)
        say(f"  retry in {wait}s ({last}): {url[:140]}")
        time.sleep(wait)
    raise Blocked(f"{url[:140]}: {last}")

def api(lang): return f"{SITE}/wp-json/wp/v2" if lang == "he" else f"{SITE}/{lang}/wp-json/wp/v2"

def list_modified(lang):
    """{slug: modified} for every post on that language's site."""
    out, page = {}, 1
    while True:
        status, hdr, data = get(f"{api(lang)}/posts?per_page=100&page={page}&_fields=slug,modified&orderby=id&order=asc")
        if status == 400: break   # past the last page
        if not isinstance(data, list): raise Blocked(f"{lang} listing page {page}: unexpected answer")
        for p in data: out[p["slug"]] = p.get("modified") or ""
        total = int({k.lower(): v for k, v in hdr.items()}.get("x-wp-totalpages") or page)
        if page >= total or not data: break
        page += 1; time.sleep(PAUSE)
    say(f"{lang}: {len(out)} posts listed")
    return out

def fetch_chapter(lang, slugs):
    slugs = sorted(slugs)
    posts = []
    for i in range(0, len(slugs), 50):
        _, _, data = get(f"{api(lang)}/posts?per_page=50&_fields=slug,title,content,link,categories&slug={','.join(slugs[i:i + 50])}")
        if not isinstance(data, list): raise Blocked(f"{lang} {slugs[0]}: unexpected answer")
        posts += data; time.sleep(PAUSE)
    return sorted(posts, key=lambda p: p["slug"])

cat_names = {}
def category_name(lang, cid_):
    if (lang, cid_) in cat_names: return cat_names[(lang, cid_)]
    _, _, c = get(f"{api(lang)}/categories/{cid_}?_fields=name"); time.sleep(PAUSE)
    name = re.sub(r"^\s*(?:chapter\s*|chapitre\s*|cap[ií]tulo\s*|глава\s*)?\d{1,2}\s*[\.\)–—:-]\s*", "", html.unescape(c.get("name", "") if isinstance(c, dict) else ""), flags=re.I).strip()
    cat_names[(lang, cid_)] = name
    return name

def full(p): return bool(((p.get("content") or {}).get("rendered") or "").strip())
def letters(p):   # how much text a section really has: tags, entities and spaces are not text (<p></p> has none)
    t = html.unescape(re.sub(r"<[^>]+>", " ", (p.get("content") or {}).get("rendered") or ""))
    return len(re.findall(r"\w", t))
# what a site sends when something broke on its side; never a section of Peninei Halakha
BROKEN = re.compile(r"error establishing a database connection|briefly unavailable for scheduled maintenance|"
                    r"there has been a critical error|fatal error|page not found|404 not found|service unavailable|"
                    r"lorem ipsum|bad gateway|gateway time-?out", re.I)
MIN_LETTERS = 40   # every section Pearls has holds well over 80 letters (measured 20 Dec 2026)
def faults(posts, old_posts):
    """Why a fetched chapter must not replace ours: a section that is empty, a placeholder or an error page, or one that
    lost more than half its text. [] when it is fine."""
    old = {q["slug"]: letters(q) for q in old_posts if full(q)}; out = []
    for q in posts:
        if not full(q): continue
        n = letters(q); text = html.unescape(re.sub(r"<[^>]+>", " ", q["content"]["rendered"]))
        if n < MIN_LETTERS: out.append(f"{q['slug']} has only {n} letters")
        elif n < 400 and BROKEN.search(text): out.append(f"{q['slug']} reads like an error page")
        elif old.get(q["slug"]) and n < old[q["slug"]] / 2: out.append(f"{q['slug']} fell from {old[q['slug']]} to {n} letters")
    return out
def core(posts): return [(p["slug"], (p.get("title") or {}).get("rendered", ""), (p.get("content") or {}).get("rendered", "")) for p in posts if full(p)]
def slim(p): return {"slug": p["slug"], "link": p.get("link", ""), "title": {"rendered": p["title"]["rendered"]}, "content": {"rendered": p["content"]["rendered"]}}
def jload(p, default=None):
    try: return json.load(open(p))
    except Exception: return default
def sha(path): return hashlib.sha256(open(path, "rb").read()).hexdigest() if os.path.exists(path) else None

# ---------- what Pearls has ----------
def he_ids(): return sorted(os.path.basename(f)[:-5] for f in glob.glob(os.path.join(HERE, "work", "he", "*.json")))
def he_sections(cid_):
    d = jload(os.path.join(HERE, "work", "he", cid_ + ".json"), {})
    return [s["slug"] for s in d.get("sections", [])]
def en_catalog():
    return {f'{v["book"]}-{c["n"]:02d}': c for v in jload(os.path.join(HERE, "catalog_en.json"))["volumes"] for c in v["chapters"]}
def he_source(cid_):
    """The Hebrew our AI translations of a chapter were made from: work/he (books Har Bracha has only in Hebrew) or
    work/he-en (chapters with an official English)."""
    return jload(os.path.join(HERE, "work", "he", cid_ + ".json")) or jload(os.path.join(HERE, "work", "he-en", cid_ + ".json"), {})
def ai_translated():
    """Chapters whose English, Spanish, Portuguese or French is our AI translation from the Hebrew (he_source)."""
    return {os.path.basename(f)[:-5] for d in ("en", "es", "pt", "fr") for f in glob.glob(os.path.join(HERE, "work", d, "*.json"))}

def he_key(h):
    """The words of a Hebrew section as a comparable string: no footnote marks or numbers, no tags, no spaces.
    Har Bracha's site moves footnotes into a <div> after an <hr> and writes "[2] ." before each; work/he keeps them apart."""
    h = re.sub(r"<sup[^>]*>.*?</sup>", "", h, flags=re.S)
    h = html.unescape(re.sub(r"<[^>]+>", " ", h))
    h = re.sub(r"\[\d+\][\s.]*", "", h)
    return re.sub(r"\s+", "", h)
def he_revised(cid_, posts):
    """Sections of chapter cid_ whose Hebrew words differ from ours (or that were added or removed). [] = formatting only.
    A chapter Har Bracha has already rewritten since our translation ("he_now" in src/editions.json) is known: it is listed
    again only when it changes once more (its "key")."""
    d = he_source(cid_)
    ours = {s["slug"]: he_key(s.get("body_he", "") + "".join((n.get("he") or "").lstrip(" .") for n in s.get("notes_he") or []))
            for s in d.get("sections", [])}
    site = {p["slug"]: he_key((p.get("content") or {}).get("rendered") or "") for p in posts if full(p)}
    known = (jload(os.path.join(HERE, "src", "editions.json"), {}).get("he_now_key") or {}).get(cid_)
    if known and known == he_print(site): return []
    return sorted(s for s in set(ours) | set(site) if ours.get(s) != site.get(s))
def he_print(site):
    return hashlib.sha256("\n".join(f"{s} {site[s]}" for s in sorted(site)).encode()).hexdigest()[:16]
def translations(cid_, off_en, off_xl):
    """(AI, official) languages of a chapter that Pearls has: AI ones follow a revised Hebrew, official ones wait for Har Bracha."""
    ai, off = [], []
    for l in ("en", "es", "pt", "fr"):
        if not os.path.exists(os.path.join(HERE, "work", l, cid_ + ".json")): continue
        (off if (cid_ in off_en if l == "en" else (l, cid_) in off_xl) else ai).append(l)
    return ai, off

def names():
    """chapter id -> a short readable name ("Kashrut 5", "Shabbat 21")."""
    sys.path.insert(0, HERE)
    vol = {}
    for v in jload(os.path.join(HERE, "catalog_en.json"))["volumes"]:
        vol[v["book"]] = v["title"].split("–")[-1].strip().replace("ĥ", "ḥ").replace("Ĥ", "Ḥ")
    try:
        import make_he_books
        vol.update(make_he_books.VOLUMES)
    except Exception: pass
    return vol

def readable(ids):
    """['17-00','17-01','17-02','17-03','01-21'] -> 'Shabbat 21; Kashrut 1–3 and its preface'."""
    vol = names(); by = collections.OrderedDict()
    for c in sorted(set(ids)): by.setdefault(c[:2], []).append(int(c[3:]))
    parts = []
    for b, ns in by.items():
        name = vol.get(b, "Book " + b); pre = 0 in ns; ns = sorted(n for n in ns if n)
        runs = []
        for n in ns:
            if runs and n == runs[-1][-1] + 1: runs[-1].append(n)
            else: runs.append([n])
        txt = [str(r[0]) if len(r) == 1 else f"{r[0]}–{r[-1]}" for r in runs]
        nums = ", ".join(txt[:-1]) + " and " + txt[-1] if len(txt) > 1 else (txt[0] if txt else "")
        parts.append(f"{name} {nums}" + (" and its preface" if pre else "") if nums else f"the preface to {name}")
    return "; ".join(parts)

# ---------- 1-2. text ----------
def refresh_lang(lang, listing, old_state, ids, report, dry, kept=None):
    """Fetch the chapters of `ids` that changed on the site; write src/<lang>/BB-CC.json. Returns the ids written.
    A chapter whose new text is refused goes on `kept`, so main() keeps its old dates and it is fetched again next run."""
    kept = [] if kept is None else kept
    by_ch = collections.defaultdict(dict)
    for slug, mod in listing.items():
        m = CID.match(slug)
        if m: by_ch[m.group(1)][slug] = mod
    out_dir = os.path.join(HERE, "src", lang); written = []
    for cid_ in ids:
        now = by_ch.get(cid_)
        if not now: continue
        path = os.path.join(out_dir, cid_ + ".json")
        have = jload(path)
        if old_state is not None:
            before = {s: old_state.get(s) for s in now}
            changed = any(before[s] != now[s] for s in now) or any(s.startswith(cid_ + "-") and s not in now for s in old_state)
        else:
            changed = have is None or any(m > FIRST_RUN_SINCE for m in now.values())
        if not changed: continue
        posts = fetch_chapter(lang, now.keys())
        old_posts = (have.get("posts", []) if isinstance(have, dict) else have) or []
        if core(posts) == core(old_posts): continue
        if sum(map(full, posts)) < sum(map(full, old_posts)):
            report["kept"].append(f"{lang} {cid_}: the site now has {sum(map(full, posts))} sections with text where we had "
                                  f"{sum(map(full, old_posts))}; our copy is kept")
            kept.append(cid_); continue
        bad = faults(posts, old_posts)
        if bad:   # an emptied, placeholder or error section is never shipped: our copy stays and the dates are not taken
            report["kept"].append(f"{lang} {cid_}: {'; '.join(bad)}; our copy is kept")
            kept.append(cid_); continue
        say(f"  {lang} {cid_}: {'new' if not old_posts else 'updated'} ({sum(map(full, posts))} sections)")
        written.append(cid_)
        if dry: continue
        os.makedirs(out_dir, exist_ok=True)
        if lang == "en":
            json.dump([slim(p) for p in posts], open(path, "w"), ensure_ascii=False)
            if cid_[:2] in HE_BOOKS and posts and posts[0].get("categories"):
                titles = jload(EN_TITLES, {}); titles[cid_] = category_name("en", posts[0]["categories"][0])
                json.dump(dict(sorted(titles.items())), open(EN_TITLES, "w"), ensure_ascii=False, indent=0)
            elif posts: catalog_titles(cid_, posts)
        else:
            chapter = category_name(lang, posts[0]["categories"][0]) if posts and posts[0].get("categories") else ""
            if not chapter and isinstance(have, dict): chapter = have.get("chapter", "")
            json.dump({"chapter": chapter,
                       "posts": [dict(slim(p), categories=p.get("categories", [])) for p in posts]}, open(path, "w"), ensure_ascii=False)
    return written

def keep_dates(listing, old, kept):
    """The dates to save: a kept chapter keeps its old dates (or none), so its real edit is fetched again on the next run."""
    out = dict(listing)
    for sl in listing:
        m = CID.match(sl)
        if m and m.group(1) in kept:
            if old and sl in old: out[sl] = old[sl]
            else: out.pop(sl)
    return out

def catalog_titles(cid_, posts):
    """A volume with official English keeps its titles in catalog_en.json: set them to the site's own, word for word
    (their spelling and apostrophes; Har Bracha's condition 2). A chapter whose section count changed is left alone."""
    path = os.path.join(HERE, "catalog_en.json"); cat = jload(path)
    ch = next((c for v in cat["volumes"] for c in v["chapters"] if f'{v["book"]}-{c["n"]:02d}' == cid_), None)
    if not ch: return
    changed = False
    if posts[0].get("categories"):
        name = category_name("en", posts[0]["categories"][0])
        if name and name != ch.get("title"): ch["title"] = name; changed = True
    st = ch.get("sectionTitles") or []
    site = [re.sub(r"^\d{1,2}\s*[\.\)–—-]\s*", "", html.unescape(re.sub(r"<[^>]+>", "", (p.get("title") or {}).get("rendered", "")))).strip()
            for p in posts if full(p)]
    if not st and site: ch.update(sectionTitles=site, sections=len(site)); changed = True   # its first English
    elif len(site) == len(st):
        for i, t in enumerate(site):
            # the site's own HTML slips ("[1]" from a note marker, a half-tag "em>") are not titles: keep the clean form
            if t and t != st[i] and not re.search(r"\[\d+\]|^\w+>", t): st[i] = t; changed = True
    if changed: open(path, "w").write(json.dumps(cat, ensure_ascii=False, indent=1))

HE_BOOKS = set()
PH_LANGS = ["es", "fr", "ru"]   # the other languages ph.yhb.org.il publishes (no Portuguese)

# ---------- 4. audio ----------
def audio_map():
    t = open(os.path.join(HERE, "www", "audio.js")).read()
    return json.loads(t[t.index("{"): t.rindex("}") + 1])

def exists(url):
    status, _, _ = get(url, want_json=False, method="HEAD"); time.sleep(0.3)
    return status == 200

def refresh_audio(sections, english, report):
    """sections: {cid: [slug, ...]}; english: ids with official English. New recordings for chapters that had none."""
    aud = audio_map(); new = {"he": [], "en": []}
    for cid_, slugs in sorted(sections.items()):
        if not slugs: continue
        cur = aud.get(cid_, [0, 0])
        for k, lang in ((0, "he"), (1, "en")):
            if cur[k] or (lang == "en" and cid_ not in english): continue
            url = lambda s: f"{CDN}/en/en-{s}.mp3" if lang == "en" else f"{CDN}/{s}.mp3"
            if not exists(url(slugs[0])): continue
            if all(exists(url(s)) for s in slugs[1:]):
                cur = list(cur); cur[k] = 1; aud[cid_] = cur; new[lang].append(cid_)
                say(f"  audio {lang} {cid_}: new recording")
            else:
                report["notes"].append(f"{cid_}: Har Bracha has {('English' if lang == 'en' else 'Hebrew')} recordings of some sections only; "
                                       "Pearls waits until the whole chapter is there")
    return aud, new

def write_audio(aud):
    day = datetime.date.today().isoformat()
    open(os.path.join(HERE, "www", "audio.js"), "w").write(
        f"/* which chapters have Hebrew / English recordings on cdn1.yhb.org.il (checked {day}, tools/weekly_refresh.py) */\n"
        "window.PH_AUDIO = " + json.dumps(aud, separators=(",", ":")) + ";\n")

# ---------- 5. rebuild, manifest, What's new ----------
def run(*cmd):
    say("$", " ".join(cmd))
    r = subprocess.run(cmd, cwd=HERE, capture_output=True, text=True)
    if r.returncode: say(r.stdout[-3000:], r.stderr[-3000:]); raise SystemExit(f"failed: {' '.join(cmd)}")
    return r.stdout

def flags():
    """What the app currently ships: official English chapters in the Hebrew-only volumes, and official other-language ones."""
    he = open(os.path.join(HERE, "www", "catalog_he.js")).read()
    he = json.loads(he[he.index("{"): he.rindex("}") + 1])
    en = {f'{v["book"]}-{c["n"]:02d}' for v in he["volumes"] for c in v["chapters"] if c.get("official")}
    xl = open(os.path.join(HERE, "www", "xl", "index.js")).read(); xl = json.loads(xl[xl.index("{"): xl.rindex("}") + 1])
    off = {(l, c) for c, ls in xl["ch"].items() for l, v in ls.items() if v.get("o")}
    flags.any = {(l, c) for c, ls in xl["ch"].items() for l in ls}   # every chapter Pearls has in that language, AI or official
    return en, off, {l: v["english"] for l, v in xl["langs"].items()}

CONTENT_FILES = ["catalog.js", "catalog_he.js", "audio.js", "updates.js", "xl/index.js"]
def write_manifest():
    """www/content.js: every content file the apps can refresh from the site, with its hash and size.
    The apps ship with this file; once a day they compare it with the site's copy and pull what changed (app.js, contentSync)."""
    files = {}
    paths = CONTENT_FILES + sorted(os.path.relpath(f, os.path.join(HERE, "www")) for d in ("en", "books", "xl/es", "xl/pt", "xl/fr", "xl/ru")
                                   for f in glob.glob(os.path.join(HERE, "www", d, "*.js")))
    for p in paths:
        f = os.path.join(HERE, "www", p)
        if not os.path.exists(f): continue
        b = open(f, "rb").read(); files[p.replace(os.sep, "/")] = [hashlib.sha256(b).hexdigest()[:32], len(b)]
    out = os.path.join(HERE, "www", "content.js")
    old = open(out).read() if os.path.exists(out) else ""
    m = re.search(r"window\.PEARLS_CONTENT = (\{.*\});", old, re.S)
    try:
        if m and json.loads(m.group(1)).get("files") == files:   # nothing changed: keep the file (and its timestamp) as it is
            sign_manifest(); return
    except ValueError: pass
    v = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    open(out, "w").write(
        "/* The content files the apps can refresh from the site (tools/weekly_refresh.py; app.js contentSync). */\n"
        "window.PEARLS_CONTENT = " + json.dumps({"v": v, "files": files}, separators=(",", ":")) + ";\n")
    sign_manifest()

def sign_manifest():
    """The apps take the list only with Pearls' signature (tools/content_sign.py, secret CONTENT_SIGNING_KEY)."""
    sys.path.insert(0, os.path.join(HERE, "tools")); import content_sign
    out = os.path.join(HERE, "www", "content.js"); t = open(out).read()
    global SIGN_ERROR
    try:
        s = content_sign.sign_text(t, os.environ.get("CONTENT_SIGNING_KEY", ""))
    except content_sign.SigningError as e:
        # A key that won't sign must not hold back Har Bracha's text: the site still gets today's files, and the apps simply
        # refuse an unsigned list until the key is fixed. The run says so and the issue step reports it.
        SIGN_ERROR = str(e); say("::warning::content.js was not signed: " + SIGN_ERROR); return
    if s != t: open(out, "w").write(s)
    if not os.environ.get("CONTENT_SIGNING_KEY"): say("no CONTENT_SIGNING_KEY: content.js is unsigned, so the apps won't take this week's files")

def add_update_entry(items):
    path = os.path.join(HERE, "www", "updates.js")
    if not os.path.exists(path): say("no www/updates.js yet: the What's new entry is in the log only"); return
    t = open(path).read(); m = re.search(r"window\.PEARLS_UPDATES\s*=\s*\[[ \t]*\n", t)
    if not m: say("www/updates.js has an unexpected shape: entry skipped"); return
    entry = ("  { date: " + json.dumps(datetime.date.today().isoformat()) + ", title: \"New from Yeshivat Har Bracha\",\n    items: [\n"
             + ",\n".join("      " + json.dumps(i, ensure_ascii=False) for i in items) + "\n    ] },\n")
    open(path, "w").write(t[:m.end()] + entry + t[m.end():])

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--dry-run", action="store_true"); ap.add_argument("--no-audio", action="store_true")
    a = ap.parse_args(); dry = a.dry_run
    report = {"kept": [], "notes": [], "he_changed_ai": [], "he_revised": {}, "site_changes": []}
    state = jload(STATE, {}); new_state = dict(state)
    ids_he = he_ids(); HE_BOOKS.update(c[:2] for c in ids_he); cat = en_catalog()
    # Zemanim's English: from Sefaria while fetch_en_text.py skips volume 05 (Curió's choice of 1 Dec), else from ph.yhb.org.il
    zem_sefaria = 'v["book"] == "05": continue' in open(os.path.join(HERE, "fetch_en_text.py")).read()
    en_ids = sorted(c for c in cat if not (zem_sefaria and c.startswith("05-"))) + ids_he
    all_ids = sorted(set(cat) | set(ids_he))
    before_en, before_xl, _ = flags(); before_any = flags.any
    _, _, shown = flags()
    xl_langs = [l for l in PH_LANGS if l in shown]   # Har Bracha's languages that Pearls offers as reading languages
    written, listings = {}, {}
    try:
        for lang in ["en"] + xl_langs + ["he"]:
            listing = list_modified(lang); old = state.get(lang); listings[lang] = listing
            if lang == "he":
                if old is not None:
                    changed = {CID.match(s).group(1) for s, m in listing.items() if CID.match(s) and old.get(s) != m}
                    for c in sorted(changed & ai_translated()):
                        slugs = set(he_sections(c)) | {s for s in listing if s.startswith(c + "-") and CID.match(s)}
                        revised = he_revised(c, fetch_chapter("he", slugs))
                        if not revised:
                            report["notes"].append(f"{c}: Har Bracha touched the Hebrew, but its words are unchanged (formatting only): nothing to translate")
                            continue
                        ai, off = translations(c, before_en, before_xl)
                        if not ai:
                            report["notes"].append(f"{c}: Har Bracha changed the Hebrew of sections {', '.join(s[-2:] for s in revised)}; "
                                                   "every translation of it Pearls shows is Har Bracha's own, so nothing of ours to update")
                            continue
                        report["he_changed_ai"].append(c)
                        report["he_revised"][c] = {"sections": revised, "ai": ai, "official": off}
            else:
                kept = []
                written[lang] = refresh_lang(lang, listing, old, en_ids if lang == "en" else all_ids, report, dry, kept)
                listing = keep_dates(listing, old, kept)
            new_state[lang] = dict(sorted(listing.items()))
        import site_watch   # beside this file; books, chapters and sections that are new on the site or gone from it
        report["site_changes"], site_keys = site_watch.report(listings, HERE, site_watch.describer(get, api))
    except Blocked as e:
        say("The site refused us; nothing is written this week:", e)
        os.makedirs(os.path.dirname(REPORT), exist_ok=True); json.dump({"blocked": str(e)}, open(REPORT, "w"))
        return 2

    # 3. Zemanim from Sefaria
    zem = {}
    if not dry and zem_sefaria:
        before = {f: sha(f) for f in glob.glob(os.path.join(HERE, "src", "en", "05-*.json"))}
        try:
            run(sys.executable, "fetch_en_sefaria.py")
            zem = [os.path.basename(f)[:-5] for f in glob.glob(os.path.join(HERE, "src", "en", "05-*.json")) if before.get(f) != sha(f)]
        except SystemExit as e:
            report["notes"].append(f"Zemanim from Sefaria was not refreshed: {e}")
            subprocess.run(["git", "checkout", "--", "src/en", "catalog_en.json"], cwd=HERE)
            zem = []
    zem = sorted(zem) if zem else []

    if dry:
        say(json.dumps({"written": written, **report}, ensure_ascii=False, indent=1)); return 0

    json.dump(new_state, open(STATE, "w"), ensure_ascii=False, indent=0, sort_keys=True)
    json.dump(site_keys, open(SITE_REPORTED, "w"), ensure_ascii=False, indent=0)
    run(sys.executable, "make_catalog.py"); run(sys.executable, "make_en_books.py")
    run(sys.executable, "make_he_books.py"); run(sys.executable, "make_xl_books.py")
    run(sys.executable, os.path.join("tools", "make_note_counts.py"))
    after_en, after_xl, lang_names = flags()

    # 4. recordings (after the rebuild, so a chapter that just became official English is looked for too)
    new_audio = {"he": [], "en": []}
    if not a.no_audio:
        sections = {c: [f"{c}-{i:02d}" for i in range(1, (cat[c].get("sections") or len(cat[c].get("sectionTitles") or [])) + 1)]
                    or [s["slug"] for s in he_source(c).get("sections", [])] for c in cat}
        sections.update({c: he_sections(c) for c in ids_he})
        english = {c for c in cat if os.path.exists(os.path.join(HERE, "src", "en", c + ".json"))} | after_en
        try:
            aud, new_audio = refresh_audio(sections, english, report)
            if any(new_audio.values()): write_audio(aud)
        except Blocked as e:
            report["notes"].append(f"Recordings not checked this week: {e}")

    # what readers will notice
    items = []
    off_en = sorted(after_en - before_en)
    if off_en: items.append(f"Har Bracha's own English translation now replaces the AI translation in {readable(off_en)}.")
    upd_en = sorted({c for c in written.get("en", []) if c[:2] not in HE_BOOKS or (c in after_en and c in before_en)} | set(zem))
    if upd_en: items.append(f"Har Bracha's latest corrections to the English of {readable(upd_en)}.")
    for l in xl_langs:
        off = sorted(c for (ll, c) in after_xl - before_xl if ll == l)
        swap = [c for c in off if (l, c) in before_any]; first = [c for c in off if (l, c) not in before_any]
        if swap: items.append(f"Har Bracha's own {lang_names.get(l, l)} translation now replaces the AI translation in {readable(swap)}.")
        if first: items.append(f"New in {lang_names.get(l, l)}, in Har Bracha's own translation: {readable(first)}.")
        upd = sorted(c for c in written.get(l, []) if (l, c) in after_xl and c not in off)
        if upd: items.append(f"Har Bracha's latest corrections to the {lang_names.get(l, l)} of {readable(upd)}.")
    if new_audio["en"]: items.append(f"New English recordings from Har Bracha: {readable(new_audio['en'])}.")
    if new_audio["he"]: items.append(f"New Hebrew recordings from Har Bracha: {readable(new_audio['he'])}.")

    if items: add_update_entry(items)
    write_manifest()
    run(sys.executable, os.path.join("tools", "stamp_assets.py"))   # a rebuilt file gets its new stamp in index.html
    day = datetime.date.today().isoformat()
    log = [f"## {day}"] + [f"- {i}" for i in items] + \
          [f"- Hebrew wording revised by Har Bracha in {c} (sections {', '.join(s[-2:] for s in r['sections'])}): update our AI "
           f"translation ({', '.join(r['ai']) or 'none'}) from the new Hebrew; the Hebrew kept in work/ is left as it was"
           + (f"; Har Bracha's own translation ({', '.join(r['official'])}) stays as it is until they revise it" if r["official"] else "")
           for c, r in report["he_revised"].items()] + \
          [f"- On Har Bracha's site: {c}" for c in report["site_changes"]] + \
          [f"- Kept our copy: {k}" for k in report["kept"]] + [f"- Note: {n}" for n in report["notes"]]
    if items or report["he_changed_ai"] or report["kept"] or report["site_changes"]:   # a day with nothing for readers writes no log line
        old_log = open(LOG).read() if os.path.exists(LOG) else "# Daily refresh of Har Bracha's content\n\nNewest first. Written by tools/weekly_refresh.py.\n\n"
        head, _, rest = old_log.partition("\n## ")
        open(LOG, "w").write(head.rstrip("\n") + "\n\n" + "\n".join(log) + "\n" + ("\n## " + rest if rest else ""))
    os.makedirs(os.path.dirname(REPORT), exist_ok=True)
    json.dump({"items": items, "written": written, "zemanim": zem, "audio": new_audio, "sign_error": SIGN_ERROR, **report}, open(REPORT, "w"), ensure_ascii=False, indent=1)
    say("\n".join(log))
    return 0

if __name__ == "__main__":
    sys.exit(main())
