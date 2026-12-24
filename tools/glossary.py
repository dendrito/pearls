#!/usr/bin/env python3
"""One spelling per word in the AI translations, decided and enforced by counting, not by anyone's word for it.

    python3 tools/glossary.py measure            # count, choose, and write docs/glossary.md
    python3 tools/glossary.py check              # against origin/main; exit 1 if the translations got worse
    python3 tools/glossary.py rules              # against origin/main; exit 1 if a rule was loosened or a decision added
    python3 tools/glossary.py prompt pt          # the chosen forms, as make_xl.py gives them to the translator

work/glossary/forms.json lists, for a Hebrew word, the forms seen in each language. It says nothing about which is right:
this script counts them in Har Bracha's own published translation and in ours, and picks
  1. the form Curió decided ("curio" in forms.json), else
  2. the form Har Bracha uses (at least MIN times, and at least SHARE of the time), else
  3. where Har Bracha has too little to go by, the form we use most (same bar), else
  4. nothing: the word is listed as open, for Curió.
A second word (not a second spelling) is allowed where Har Bracha uses it too (OTHER), or where they give no answer.

`check` fails when
  - a form that was not chosen is written more often than on main;
  - a word is newly written a second way (any word, listed or not: the consonants are matched to the Hebrew);
  - a listed form does not stand for its Hebrew word (it appears where the Hebrew lacks the word);
  - Curió's decision names a form that is not listed, or docs/glossary.md is not what the texts say.

Counted: the running text of chapters. Not counted: notes, anything in brackets, a word followed by a number (citations and
titles keep their house form, so that links work), and a person's name after a rabbi's title or before "ben".
"""
import collections, difflib, functools, glob, html, io, json, os, re, subprocess, sys, tarfile, tempfile, unicodedata

HERE = os.environ.get("PEARLS_ROOT") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))   # the gate runs main's copy of this script on a change
LANGS = {"en": "English", "es": "Spanish", "fr": "French", "pt": "Portuguese"}
MIN, SHARE, OTHER = 5, 0.6, 0.03
FORMS, DOC, NAMES = "work/glossary/forms.json", "docs/glossary.md", "work/glossary/names.json"
GATE = ["tools/glossary.py", "tools/review_xl.py", "tools/xl_lint.py", "work/check.py", "test_glossary.py",
        ".github/workflows/translation-gate.yml"]

# ---------------------------------------------------------------- texts

def plain(h):
    return unicodedata.normalize("NFC", html.unescape(re.sub(r"<[^>]+>", " ", h or ""))).replace("\u05f4", '"').replace("\u05f3", "'").replace("´", "’")

def paras(body):
    p = [plain(x) for x in re.findall(r"<p[^>]*>(.*?)</p>", re.split(r"<hr", body or "")[0], re.S)]
    return [x for x in p if x.strip()] or [plain(body)]

def he_clean(t):
    return re.sub(r"[\u0591-\u05c7]", "", t)

class Tree:
    """The texts of one copy of the repository: paragraphs beside their Hebrew, per language, ours and Har Bracha's."""
    def __init__(self, root):
        self.root = root
        self.names = load_names(root)
        self.he, self.raw = {}, {}
        for d in ("he-en", "he"):
            for f in sorted(glob.glob(os.path.join(root, "work", d, "*.json"))):
                for s in json.load(open(f, encoding="utf8"))["sections"]: self.he[s["slug"]] = s
        self.units = {}
        for l in LANGS:
            official = {}
            for f in glob.glob(os.path.join(root, "www/xl", l, "[0-9]*.js")):
                t = open(f, encoding="utf8").read()
                d = json.loads(t[t.index("(") + 1:t.rindex(")")])
                if d.get("translator") == "official": official[d["id"]] = [(s["slug"], s["body"]) for s in d["sections"]]
            if l == "en":
                for f in glob.glob(os.path.join(root, "www/en", "[0-9]*.js")):
                    t = open(f, encoding="utf8").read()
                    official[os.path.basename(f)[:-3]] = [(s["slug"], s["content"]["rendered"]) for s in json.loads(t[t.index("(") + 1:t.rindex(")")])]
            ours = {}
            for f in glob.glob(os.path.join(root, "work", l, "[0-9]*.json")):
                cid = os.path.basename(f)[:-5]
                if cid not in official:
                    ours[cid] = [(s["slug"], s.get(f"body_{l}", "")) for s in json.load(open(f, encoding="utf8"))["sections"]]
            ai = self.pair(ours)
            self.raw[l] = ai
            self.units[l] = {"hb": self.pair(official), "ai": [(g, h, mask(t, self.names, l)) for g, h, t in ai]}

    def pair(self, chapters):
        out = []
        for cid in sorted(chapters):
            for slug, body in chapters[cid]:
                b = paras(body)
                h = self.he.get(slug)
                a = [he_clean(x) for x in paras(h["body_he"])] if h else []
                if len(a) == len(b): out += [(slug, x, y) for x, y in zip(a, b)]
                else: out.append((slug, " ".join(a), " ".join(b)))
        return out

def base_tree(ref):
    """main's copy of the texts and the rules, unpacked in a temporary folder (None if there is no such ref)"""
    paths = [p for p in ("work", "www/xl", "www/en", "docs/glossary.md", "tools", "test_glossary.py", ".github/workflows")
             if subprocess.run(["git", "cat-file", "-e", f"{ref}:{p}"], cwd=HERE, capture_output=True).returncode == 0]
    if not paths: return None
    data = subprocess.run(["git", "archive", ref] + paths, cwd=HERE, capture_output=True, check=True).stdout
    tmp = tempfile.TemporaryDirectory()
    with tarfile.open(fileobj=io.BytesIO(data)) as t: t.extractall(tmp.name, filter="data")
    return tmp

def load_names(root):
    """the names of people, places and works our text writes (work/glossary/names.json): not counted as words, but each
    written one way only"""
    p = os.path.join(root, NAMES)
    return json.load(open(p, encoding="utf8"))["names"] if os.path.exists(p) else []

@functools.lru_cache(None)
def name_rx(names, l):
    fs = sorted({n for g, n in names if g == l}, key=len, reverse=True)
    return re.compile(r"(?<![\wʿʾ-])(?:%s)(?![\w-]|[’‘']\w)" % "|".join(map(re.escape, fs))) if fs else None

def mask(t, names, l):
    """the text with every listed name blanked out, so its words are not read as ordinary words"""
    rx = name_rx(tuple((n["lang"], n["name"]) for n in names), l)
    return rx.sub(lambda m: " " * len(m.group()), t) if rx else t

def name_variants(units, names, l):
    """{(name, other spelling): times}: a listed name written another way (Yonadav Zer for Yonadav Zar). Only the same
    number of words, each with the same consonants, and close in letters"""
    mine = [n["name"] for n in names if n["lang"] == l]
    if not mine: return collections.Counter()
    listed = set(mine)
    rx = name_rx(tuple((x["lang"], x["name"]) for x in names), l)
    toks, spans, held = [], [], []
    for _, _, t in units:
        ms = list(WORD.finditer(t))
        toks.append([m.group() for m in ms]); spans.append([m.span() for m in ms])
        held.append([m.span() for m in rx.finditer(t)])
    where = collections.defaultdict(list)
    for i, ws in enumerate(toks):
        for j, w in enumerate(ws):
            if w[:1].isupper(): where[bones(w, l)].append((i, j))
    inside = lambda i, a, b: any(x <= a and b <= y for x, y in held[i])      # part of a name that is itself listed
    out = collections.Counter()
    for n in mine:
        nw = [m.group() for m in WORD.finditer(n)]
        if not nw: continue
        k = max(range(len(nw)), key=lambda x: len(nw[x]))
        nb = [bones(w, l) for w in nw]
        if len(nb[k]) < 2: continue
        for i, j in where.get(nb[k], ()):
            ws = toks[i][j - k:j - k + len(nw)]
            if j < k or len(ws) < len(nw) or [bones(w, l) for w in ws] != nb: continue
            x = " ".join(ws)
            if inside(i, spans[i][j - k][0], spans[i][j - k + len(nw) - 1][1]): continue
            if x == " ".join(nw) or x in listed or x.lower() == " ".join(nw).lower(): continue
            if difflib.SequenceMatcher(None, letters(x), letters(" ".join(nw))).ratio() >= .75: out[(n, x)] += 1
    return out

def load_forms(root):
    p = os.path.join(root, FORMS)
    return json.load(open(p, encoding="utf8")) if os.path.exists(p) else {"words": [], "curio": [], "different": []}

# ---------------------------------------------------------------- counting the listed forms

TITLE = re.compile(r"(?:Rab[ií]|Rav|HaRav|Rabbi|Rabino?|rab[ií]|rabbi|rabino|R\.|Rebe|ben|bar|bin|Ibn|Rab[eê]i?nu|Rabbénou|Rabbenou|Beit|Magu?én?|Yalkut|"
                   r"Birkei|Sefer|Ḥatam|Torat|LeDavid|Divrei|Abb?a)\s+(?:\w[\w’‘-]+\s+)?$"
                   # a name inside the title of a work (Eshel Avraham, Shevut Yaakov) or a book of the Bible (o livro de Yeshayahu)
                   r"|(?:Magu?en|Meguill?at|Elokei|Rabb?enu|Eshel|Nishmat|Mishnat|Maḥ?ch?azeh?|Machazê|Machazé|Maasé|VaYaan|Vayaan|Shema|Lev|Ohale?i?|Shevut|Shvut|Mishkenot|"
                   r"[ḤC]h?elkat|C?[hḤ]ok|Bikk?urei|Kol|Minch?ḥ?at|She[vl]|Shav|Yeshu’?ot|Tsur|Iyun|Tola’at|Zichron|Ein|Nachalat|She’elat|Chedvat|"
                   r"Yad|Mishpetê|Gu?ivat|Monte|Kenesset|Knesset|Mar’eh|Mar’ê|Chazon|Benei|Kanfei|[Ss]hel|[Ll]ivro de|haftará de|[Ee]m|parte de|pouco de)\s+$")
AFTER = re.compile(r"\s+(?:ben|bar|HaLev|Ha-|Isserle|Feinst|Karo|de |Kook|Kuk|Zalman)")

def finder(words, lang):
    """one pattern per kind of matching; a form belongs to one word"""
    own, exact, loose = {}, [], []
    for w in words:
        for f in w.get(lang, []):
            cased = w["kind"] == "person" or bool(w.get("case"))
            k = (cased, f if cased else f.lower())
            if k in own: raise SystemExit(f"forms.json: “{f}” is listed for both {own[k][0]} and {w['he']} ({lang})")
            own[k] = (w["he"], f, w["kind"])
            (exact if cased else loose).append(f)
    def rx(fs, flags=0):
        if not fs: return None
        alt = "|".join(re.escape(f) for f in sorted(fs, key=len, reverse=True))
        return re.compile(r"(?<![\w’‘'-])(?:[dlnscjDLNSCJ]’|[Qq]u’)?(%s)(?![\w-]|[’‘']\w)" % alt, flags)
    return own, rx(exact), rx(loose, re.I)

def count(units, words, lang):
    """{hebrew: {form: times}} and {(hebrew, form): [sections with the form, of those with the Hebrew word]}"""
    own, exact, loose = finder(words, lang)
    n, seen = collections.defaultdict(collections.Counter), collections.defaultdict(set)
    body = collections.defaultdict(str)
    for slug, h, t in units:
        body[slug] += h + " "
        t = re.sub(r"\([^()]*\)", lambda m: " " * len(m.group()), t)
        for rx, cased in ((exact, True), (loose, False)):
            if not rx: continue
            for m in rx.finditer(t):
                f = m.group(1)
                he, form, kind = own[(cased, f if cased else f.lower())]
                if re.match(r"[^.;«»,]{0,14}\d", t[m.end():m.end() + 16]): continue
                if kind == "person" and (TITLE.search(t[max(0, m.start() - 28):m.start()]) or AFTER.match(t[m.end():m.end() + 16])): continue
                n[he][form] += 1
                if h: seen[(he, form)].add(slug)
    match = {w["he"]: w.get("match") or [w["he"]] for w in words}
    ev = {k: (len(s), sum(any(x in body[g] for x in match[k[0]]) for g in s)) for k, s in seen.items()}
    return n, ev

def choose(word, lang, hb, ai, curio):
    """(form, why)"""
    for c in curio:
        if c["lang"] == lang and c["he"] == word["he"]: return c["use"], "curio"
    def top(n):
        s = sum(n.values())
        f, k = max(n.items(), key=lambda x: x[1]) if s else ("", 0)
        return (f, s) if s >= MIN and k / s >= SHARE else ("", s)
    f, s = top(hb)
    if f: return f, "har-bracha"
    if s >= MIN: return "", "open"
    f, s = top(ai)
    return (f, "ours") if f else ("", "open" if s >= MIN else "rare")

def wrong(r):
    """the forms of a word our text should not use. Another spelling is always wrong. Another word (commandement beside
    mitsva) is right where Har Bracha uses it too, at least OTHER of the time: which one depends on the sentence."""
    if not r["use"]: return {}
    hb = sum(r["hb"].values())
    return {f: k for f, k in r["ai"].items() if f != r["use"] and not (
        r["kind"] == "term" and r["why"] != "curio" and not same_word(f, r["use"]) and (r["why"] == "ours" or r["hb"].get(f, 0) / hb >= OTHER))}

def table(tree, forms):
    rows, problems = [], []
    for l in LANGS:
        words = [w for w in forms["words"] if w.get(l)]
        hb, ev1 = count(tree.units[l]["hb"], words, l)
        ai, ev2 = count(tree.units[l]["ai"], words, l)
        if tree.names: ev2 = count(tree.raw[l], words, l)[1]     # a listed name still shows whether the form goes with its Hebrew word
        for w in words:
            use, why = choose(w, l, hb[w["he"]], ai[w["he"]], forms["curio"])
            rows.append({"lang": l, "he": w["he"], "name": w["name"], "kind": w["kind"], "forms": w[l], "use": use, "why": why,
                         "hb": dict(hb[w["he"]]), "ai": dict(ai[w["he"]])})
            for f in w[l]:
                a, b = ev1.get((w["he"], f), (0, 0)), ev2.get((w["he"], f), (0, 0))
                n, k = a[0] + b[0], a[1] + b[1]
                if n >= MIN and k / n < 0.5:
                    problems.append(f"{l}: “{f}” is listed for {w['he']}, but only {k} of the {n} sections with it have that Hebrew word")
    for c in forms["curio"]:
        if not any(r["lang"] == c["lang"] and r["he"] == c["he"] and c["use"] in r["forms"] for r in rows):
            problems.append(f"{c['lang']}: Curió's decision for {c['he']} (“{c['use']}”) is not among the listed forms")
    return rows, problems

# ---------------------------------------------------------------- any word written two ways, listed or not

HW = re.compile(r"[א-ת][א-ת'\"]*")
WORD = re.compile(r"[^\W\d_]+(?:[’'‘ʿʾ-][^\W\d_]+)*")
WORD_FR = re.compile("(?:(?<![^\\W\\d_])[’'‘](?=h))?" + WORD.pattern)          # ‘hamets: the mark before the h is het
HMAP = dict(zip("בגדזחטכךלמםנןסעפףצץקרשתאהוי", "BGDZKTKKLMMNNS PPCCKRST    "))
LMAP = {"en": [("sh", "S"), ("tz", "C"), ("ts", "C"), ("ch", "K"), ("kh", "K"), ("qu", "K"), ("ph", "P")],
        "es": [("sh", "S"), ("tz", "C"), ("ts", "C"), ("ch", "S"), ("kh", "K"), ("qu", "K"), ("gu", "G"), ("j", "K"), ("ph", "P")],
        "pt": [("sh", "S"), ("tz", "C"), ("ts", "C"), ("ch", "K"), ("kh", "K"), ("qu", "K"), ("gu", "G"), ("ph", "P")],
        "fr": [("sh", "S"), ("ch", "S"), ("tz", "C"), ("ts", "C"), ("kh", "K"), ("qu", "K"), ("gu", "G"), ("ph", "P"), ("‘h", "K"), ("’h", "K"), ("'h", "K")]}
CMAP = dict(b="B", v="B", g="G", d="D", z="Z", t="T", k="K", q="K", c="K", x="K", l="L", m="M", n="N", s="S", p="P", f="P", r="R")
bare = lambda s: "".join(c for c in unicodedata.normalize("NFD", s) if not unicodedata.combining(c))
squeeze = lambda s: re.sub(r"(.)\1+", r"\1", s)
letters = lambda s: re.sub(r"[’'‘ʿʾ-]", "", bare(s.lower()))

@functools.lru_cache(None)
def he_bones(w):
    w = re.sub("['\"]", "", w)
    return {squeeze("".join(v if c == "ו" else HMAP.get(c, "").strip() for c in w)) for v in ("", "B")}

@functools.lru_cache(None)
def bones(t, l):
    t = bare(t.lower().replace("ḥ", "K").replace("ĥ", "K").replace("ç", "s"))
    for a, b in LMAP[l]: t = t.replace(a, b)
    return squeeze("".join(CMAP.get(c, c if c.isupper() else "") for c in t))

def same_word(a, b):
    """two spellings of one word, not a plural, a gender or a Hebrew prefix"""
    p, q = letters(a), letters(b)
    if difflib.SequenceMatcher(None, p, q).ratio() < 0.6: return False
    if p.rstrip("s") == q.rstrip("s") and p != q: return False
    if p == q + "es" or q == p + "es": return False
    if p[:-1] == q[:-1] and {p[-1], q[-1]} == {"a", "o"}: return False
    if any(q == x + p or p == x + q for x in ("ha", "ve", "u", "be", "le")): return False
    return not ({p[-2:], q[-2:]} & {"ot", "im"} and p[-2:] != q[-2:])

def two_ways(tree, l):
    """{(hebrew, spelling): (times, the usual spelling)} for every word our text writes more than one way; every word's count;
    and {spelling: hebrew} for the words that clearly come from the Hebrew"""
    units = tree.units[l]["ai"]
    freq = collections.Counter()
    for _, h, _t in units: freq.update(set(HW.findall(h)))
    def stem(w):
        for _ in range(2):
            if len(w) > 3 and w[0] in "והבלמכשד" and freq[w[1:]] >= max(5, freq[w]): w = w[1:]
        return w
    stems = {w: stem(w.strip("'\"")) for w in freq}
    by = collections.defaultdict(set)
    for w in set(stems.values()):
        for s in he_bones(w): by[s].add(w)
    J, T, C, H = collections.defaultdict(collections.Counter), collections.Counter(), collections.Counter(), collections.Counter()
    for _, h, t in units:
        hs = {stems[w] for w in HW.findall(h)}
        H.update(hs)
        t = re.sub(r"\([^()]*\)", " ", t)
        ws = [re.sub(r"^(?:[dlnscj]|qu)’", "", x.lower()) if l == "fr" else x.lower() for x in (WORD_FR if l == "fr" else WORD).findall(t)]
        C.update(ws)
        for x in set(ws):
            b = bones(x, l)
            if len(b) < 2: continue
            T[x] += 1
            for w in by.get(b, ()):
                if w in hs: J[x][w] += 1
    V, usual = collections.defaultdict(list), {}
    for x, k in J.items():
        w, n = max(k.items(), key=lambda i: (i[1], i[0]))
        if n >= MIN and n / T[x] >= .3 and n / T[x] > 4 * H[w] / len(units): usual[x] = w
        if n / T[x] >= .65 and n / T[x] > 4 * H[w] / len(units): V[w].append(x)
    out = {}
    for w, xs in V.items():
        top = max(xs, key=lambda x: (C[x], x))
        for x in xs:
            if x != top and same_word(top, x): out[(w, x)] = (C[x], top)
    return out, C, usual

def near(x, usual, l):
    """the Hebrew word x spells differently, judged by its letters alone: for a word too new for its section to show it, a plain
    h may stand for het (hametz) or for nothing (avdalá)"""
    if re.search("[’'‘]", x) and l == "fr" and not re.search("[’'‘]h", x): return None
    mine = {bones(x, l), bones(re.sub(r"(?<![sckptg])h", "ḥ", x), l)}
    for top, w in usual.items():
        if mine & {bones(top, l)} and same_word(top, x) and len(x) > 4 and difflib.SequenceMatcher(None, letters(top), letters(x)).ratio() >= .8: return w, top

# ---------------------------------------------------------------- the readable table

def write_doc(rows, forms, names=()):
    why = {"curio": "Curió decided", "har-bracha": "Har Bracha's form", "ours": "our usual form", "open": "**open**", "rare": "too rare to settle"}
    show = lambda n: ", ".join(f"{f} {k}" for f, k in sorted(n.items(), key=lambda x: -x[1])) or "none"
    o = ["# Glossary: one form for each word", "",
         "Written by `python3 tools/glossary.py measure`. Every number is a count taken by the script from the chapters' running text",
         "(notes, brackets, citations and rabbis' names left out). Don't edit it by hand: the check compares it with the texts.", ""]
    for l, name in LANGS.items():
        R = [r for r in rows if r["lang"] == l]
        left = sum(sum(wrong(r).values()) for r in R)
        o += [f"## {name}", "",
              f"{sum(1 for r in R if r['use'])} words settled, {sum(1 for r in R if r['why'] == 'open')} open. {left} places in our AI chapters still use another form.", "",
              "| Word | Hebrew | We write | Why | Har Bracha's text | Our AI text | To change |", "|---|---|---|---|---|---|---|"]
        for r in sorted(R, key=lambda r: (bool(r["use"]), r["kind"], r["name"])):
            n = ", ".join(f"{f} {k}" for f, k in sorted(wrong(r).items(), key=lambda x: -x[1])) or ("" if r["use"] else "?")
            hb = "no official Portuguese" if l == "pt" else show(r["hb"])
            o.append(f"| {r['name']} | {r['he']} | {r['use'] or '?'} | {why[r['why']]} | {hb} | {show(r['ai'])} | {n} |")
        o.append("")
    o += ["## Curió's decisions", "", "| Language | Hebrew | Form | Date | Decision |", "|---|---|---|---|---|"]
    o += [f"| {LANGS[c['lang']]} | {c['he']} | {c['use']} | {c['date']} | {c['decision']} |" for c in forms["curio"]]
    if names:
        o += ["", "## Names", "", f"People, places and works, from `{NAMES}`. Their words are not counted as ordinary words, but each name",
              "is written one way only: the check fails on another spelling of it.", "",
              "| Language | Name | Kind | Source |", "|---|---|---|---|"]
        o += [f"| {LANGS[n['lang']]} | {n['name']} | {n.get('kind', '')} | {n.get('source', '')} |" for n in sorted(names, key=lambda n: (n["lang"], n["name"]))]
    return "\n".join(o) + "\n"

# ---------------------------------------------------------------- the two gates

def check(tree, base):
    """what makes the translations worse than base (a Tree, or None the first time)"""
    forms = load_forms(tree.root)
    rows, bad = table(tree, forms)
    p = os.path.join(tree.root, DOC)
    if not os.path.exists(p) or open(p, encoding="utf8").read() != write_doc(rows, forms, tree.names):
        bad.append(f"{DOC} is not what the texts say: run `python3 tools/glossary.py measure`")
    if not base: return rows, bad
    different = {(d["lang"], d["he"], d["form"].lower()) for d in forms["different"]}
    for l in LANGS:
        words = [w for w in forms["words"] if w.get(l)]
        was, _ = count(base.units[l]["ai"], words, l)
        for r in (r for r in rows if r["lang"] == l and r["use"]):
            for f, k in wrong(r).items():
                if k > was[r["he"]][f]:
                    bad.append(f"{l}: {r['he']} is “{r['use']}”, but “{f}” went from {was[r['he']][f]} to {k}")
        was_n = name_variants(base.raw[l], tree.names, l)
        for (n, x), k in sorted(name_variants(tree.raw[l], tree.names, l).items()):
            if k > was_n[(n, x)]: bad.append(f"{l}: the name “{n}” is also written “{x}” ({k})")
        if tree.units[l]["ai"] == base.units[l]["ai"]: continue
        now, after, _ = two_ways(tree, l)
        _, before, usual = two_ways(base, l)
        for x in after:
            if not before[x] and x not in {k[1] for k in now} and x not in usual and (hit := near(x, usual, l)): now[(hit[0], x)] = (after[x], hit[1])
        listed = {f.lower() for w in words for f in w[l]}
        for (w, x), (k, top) in sorted(now.items()):
            if k > before[x] and before[x] == 0 and x not in listed and (l, w, x) not in different:
                bad.append(f"{l}: {w} is newly written “{x}” ({k}); the text writes “{top}”")
    return rows, bad

def rules(root, base_root):
    """changes to the rules or to the gate that only Curió can approve"""
    new, old = load_forms(root), load_forms(base_root)
    out = []
    W = {w["he"]: w for w in new["words"]}
    for w in old["words"]:
        for l in LANGS:
            for f in w.get(l, []):
                if f not in W.get(w["he"], {}).get(l, []): out.append(f"no longer checked: {l} “{f}” for {w['he']}")
    k = lambda c: (c["lang"], c["he"])
    N, O = {k(c): c for c in new["curio"]}, {k(c): c for c in old["curio"]}
    for x in sorted(set(N) | set(O)):
        if N.get(x) != O.get(x):
            say = lambda c: f"“{c['use']}” ({c['date']}: {c['decision']})" if c else "nothing"
            out.append(f"recorded as Curió's decision, {x[0]} {x[1]}: {say(N.get(x))}; before: {say(O.get(x))}")
    for d in new["different"]:
        if d not in old["different"]: out.append(f"excused as a different word: {d['lang']} “{d['form']}” for {d['he']} ({d.get('why', 'no reason given')})")
    nn, on = load_names(root), load_names(base_root)
    key = lambda n: (n["lang"], n["name"])
    ok = {key(n) for n in on}
    out += [f"listed as a name, written one way only: {n['lang']} “{n['name']}” ({n.get('kind', '?')})" for n in nn if key(n) not in ok]
    now = {key(n) for n in nn}
    out += [f"no longer listed as a name: {n['lang']} “{n['name']}”" for n in on if key(n) not in now]
    read = lambda r, p: open(os.path.join(r, p), "rb").read() if os.path.exists(os.path.join(r, p)) else None
    out += [f"the checking itself changed: {p}" for p in GATE if read(root, p) != read(base_root, p)]
    return out

@functools.lru_cache(None)
def prompt(lang, root=HERE):
    """the settled forms, for the translator's instructions"""
    rows, _ = table(Tree(root), load_forms(root))
    L = [f"- {r['he']} ({r['name']}): {r['use']}" + (f"; never {', '.join(bad)}" if (bad := [f for f in r["forms"] if f in wrong({**r, "ai": dict.fromkeys(r["forms"], 1)})]) else "") for r in rows if r["lang"] == lang and r["use"]]
    N = [f"- {n['name']}" for n in load_names(root) if n["lang"] == lang]
    return ("One form for each of these words in running text (citations, titles of works and rabbis' names keep their house form):\n" + "\n".join(L) + "\n"
            + ("Names of people, places and works, written exactly so wherever they appear:\n" + "\n".join(N) + "\n" if N else ""))

def report(title, items, ok):
    print(f"{title}: " + (ok if not items else f"{len(items)} to look at"))
    for x in items: print("  - " + x)

if __name__ == "__main__":
    a = sys.argv[1:] or ["check"]
    if a[0] == "measure":
        forms, tree = load_forms(HERE), Tree(HERE)
        rows, bad = table(tree, forms)
        open(os.path.join(HERE, DOC), "w", encoding="utf8").write(write_doc(rows, forms, tree.names))
        report("Glossary", bad, f"{len(rows)} entries counted, {DOC} written")
        sys.exit(bool(bad))
    if a[0] == "prompt": print(prompt(a[1])); sys.exit(0)
    tmp = base_tree(a[1] if len(a) > 1 else "origin/main")
    if a[0] == "rules":
        items = rules(HERE, tmp.name) if tmp else ["nothing on main to compare with"]
        report("Rules and decisions", items, "unchanged")
        sys.exit(bool(items))
    if a[0] == "check":
        rows, bad = check(Tree(HERE), Tree(tmp.name) if tmp else None)
        report("Glossary check", bad, "the translations are no worse than main")
        sys.exit(bool(bad))
    raise SystemExit(__doc__)
