#!/usr/bin/env python3
"""Search indexes and the search dictionary, made ahead of time so search reads the chapters' words on the device.

    python3 tools/make_search_index.py            # writes www/search/{en,es,pt,fr,he}.js, www/search/<lang>/*.js and www/search/dict.js

www/search/<lang>.js: every word the chapters use in that language; www/search/<lang>/<n>.js: for each word the chapters
it is in, the first section it appears in and how often (no text, only words and where they are). www/search.js loads
a language's words the first time a reader searches, and only the lists of the words a search looks up.

www/search/dict.js: a translation dictionary between English, Spanish, Portuguese, French and Hebrew, learned from the
books themselves: every section exists in two or more languages, and words that keep turning up in the same sections
(far more often than chance, measured with the Dice coefficient and a log-likelihood test) are counted as translations
of each other. Section titles count more than section text. Seeded with the glossaries (work/glossary-*.json if any,
spelling lemmas) and the study site's word-by-word glosses (work/il). Transliteration variants (Shabbos, Shabbat,
Šabat) are not listed here: www/search.js reduces every word to a sound key at search time.

Sources: www/en (official English), www/books (AI English), www/xl/<lang> (es, pt, fr), src/yhb-notes and work/he (Hebrew).
"""
import hashlib, glob, html, json, math, os, re, sys, unicodedata
from collections import Counter, defaultdict

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, "www", "search")
LANGS = ["en", "es", "pt", "fr", "he"]
known_shown = {}
caps = defaultdict(lambda: defaultdict(Counter))   # lang -> word -> {capitalised mid-sentence: count}

# 91 printable characters that need no escaping in a JS string ("\\" and '"' left out): one character per small number
ALPHA = "".join(chr(c) for c in range(0x23, 0x7F) if chr(c) not in '\\"')
B = len(ALPHA)

STOP = set("""a an and or of the in on at to for with by from is are its it as about be been was were this that these those
not no but if so do does did has have had he she they we you i his her their our your him them who whom which what when
where how all any each every some such than then there here also only even more most one two may can will would should
must into out up down over under after before between through during without within upon one's
y o de del la el los las en con por para un una al su sus que se lo le les es son no si ni mas más ya este esta estos
estas ese esa como cuando donde entre sin sobre hasta desde porque pero tambien también muy
e do da dos das os as em com no na nos nas um uma ao seu sua seus suas pelo pela pelos pelas é são não mas ou
et du des le les l d au aux avec pour une sur dans par ce cette ces qui est sont pas ne se il ils elle elles mais ou
où plus que qu n s c y en
של עם על את אל או גם כי לא אם הוא היא הם הן זה זו זאת אשר כל כך אבל רק עוד יש אין""".split())

def plain(h):
    h = re.sub(r"<sup.*?</sup>", " ", h or "", flags=re.S)
    return html.unescape(re.sub(r"<[^>]+>", " ", h))

def fold(w):
    """the index form of a Latin word: lower case, no accents or apostrophes (ḥ -> h, Ma’asrot -> maasrot)"""
    w = unicodedata.normalize("NFD", w.lower())
    w = "".join(c for c in w if not unicodedata.combining(c))
    return re.sub(r"[’'ʿʾ‘`-]", "", w)

def hfold(w):
    """the index form of a Hebrew word: no points, no geresh or gershayim"""
    return re.sub(r"[֑-ׇ\"'׳״]", "", w)

LATIN = re.compile(r"[^\W\d_]+(?:[’'ʿʾ-][^\W\d_]+)*", re.U)
HEB = re.compile(r"[א-ת֑-ׇ]+(?:[\"'׳״][א-ת֑-ׇ]+)*")

# French (and the odd English) elision: l’huile is huile, d’eau is eau, qu’il is il
ELIDE = re.compile(r"^(?:[ldjmnstc]|qu|jusqu|lorsqu|puisqu)[’']", re.I)

def words(text, lang):
    if lang == "he":
        return [w for w in (hfold(m) for m in HEB.findall(text)) if len(w) > 1]
    out = []
    for m in LATIN.findall(text):
        if re.search(r"[א-ת]", m): continue
        w = fold(ELIDE.sub("", m) if lang in ("fr", "en") else m)
        if len(w) > 1 or w in ("y", "o", "e", "a"): out.append(w)
        # a hyphenated word is also its parts, so "não judeu" finds não-judeu and "khatḥila" finds le-khatḥila
        # (the whole word stays, so "não-judeu" and "nãojudeu" still find it)
        if "-" in m:
            out += [p for p in (fold(x) for x in m.split("-")) if len(p) > 2 and p != w]
    return out

def surface(m):
    """how the word looks in the books (Ḥanuka), kept when it differs from its index form by more than case"""
    return unicodedata.normalize("NFC", m.lower())

# ---------- reading the books ----------
def load_js(path):
    s = open(path, encoding="utf8").read()
    s = s[s.index("(") + 1: s.rindex(")")]
    return json.loads(s)

def chapters():
    """{lang: {chapter id: [(section title, section text)]}}, sections in reading order"""
    out = {l: {} for l in LANGS}
    for f in sorted(glob.glob(os.path.join(HERE, "www", "en", "*.js"))):
        cid = os.path.basename(f)[:-3]; secs = load_js(f)
        out["en"][cid] = [(plain(s["title"]["rendered"]), plain(s["content"]["rendered"])) for s in sorted(secs, key=lambda s: s["slug"])]
    for f in sorted(glob.glob(os.path.join(HERE, "www", "books", "*.js"))):
        cid = os.path.basename(f)[:-3]
        if cid in out["en"]: continue
        d = load_js(f)
        out["en"][cid] = [(plain(s.get("title_en", "")), plain(s.get("body_en", "")) + " " + plain(json.dumps(s.get("notes_en") or "", ensure_ascii=False)))
                          for s in d["sections"]]
    for lang in ("es", "pt", "fr"):
        for f in sorted(glob.glob(os.path.join(HERE, "www", "xl", lang, "*.js"))):
            cid = os.path.basename(f)[:-3]; d = load_js(f)
            out[lang][cid] = [(plain(s.get("title", "")), plain(s.get("body", "")) + " " + " ".join(plain(n if isinstance(n, str) else json.dumps(n, ensure_ascii=False)) for n in s.get("notes") or []))
                              for s in d["sections"]]
    he = out["he"]
    for f in sorted(glob.glob(os.path.join(HERE, "src", "yhb-notes", "*.json"))):
        j = json.load(open(f, encoding="utf8")); cid = os.path.basename(f)[:5]
        he[cid] = [("", " ".join(plain(p) for p in v.get("paras", [])) + " " + " ".join(plain(n if isinstance(n, str) else json.dumps(n, ensure_ascii=False)) for n in (v.get("notes") or {}).values()))
                   for _, v in sorted(j.items())]
    for f in sorted(glob.glob(os.path.join(HERE, "work", "he", "*.json"))):
        j = json.load(open(f, encoding="utf8")); cid = os.path.basename(f)[:5]
        he[cid] = [(plain(s.get("title_he", "")), plain(s.get("body_he", "")) + " " + " ".join(plain(n.get("he", "")) for n in s.get("notes_he") or []))
                   for s in j.get("sections", [])]
    return out

# ---------- the word indexes ----------
def num(n):
    """a number as one character, or as '!' plus two characters (up to 91*91)"""
    if n < B - 1: return ALPHA[n + 1]
    return ALPHA[0] + ALPHA[n // B] + ALPHA[n % B]

def build_index(lang, chs):
    ids = sorted(chs)
    post = defaultdict(list)   # word -> [(chapter index, first section, count)]
    shown = defaultdict(Counter)
    lens = []
    for ci, cid in enumerate(ids):
        first, tf, n = {}, Counter(), 0
        for si, (title, text) in enumerate(chs[cid]):
            for part in (title, text):
                for mo in (HEB.finditer(part) if lang == "he" else LATIN.finditer(part)):
                    m = mo.group(0); ws = words(m, lang)
                    if not ws: continue
                    w = ws[0]; n += 1; tf[w] += 1; first.setdefault(w, si)
                    if lang != "he" and not re.search(r"(?:^|[.!?:;»”\"(\[])\s*$", part[max(0, mo.start() - 4): mo.start()]):
                        caps[lang][w][m[0].isupper()] += 1   # capitalised inside a sentence: a name (Pinjás, Itzjak)
                    if lang != "he":
                        sf = surface(m)
                        if sf.replace("’", "'") != w: shown[w][sf] += 1
        lens.append(n)
        for w, c in tf.items(): post[w].append((ci, first[w], c))
    order = sorted(post, key=lambda w: (-sum(c for _, _, c in post[w]), w))
    vocab, plist = [], []
    for w in order:
        s, prev = [], -1
        for ci, si, c in post[w]:
            b = 0 if c == 1 else 1 if c == 2 else 2 if c < 5 else 3   # how often, in four steps: BM25 tops out quickly anyway
            s.append(num(ci - prev - 1) + (ALPHA[si * 4 + b + 1] if si < 22 else ALPHA[0] + ALPHA[si] + ALPHA[b])); prev = ci
        plist.append("".join(s))
        sf = shown[w].most_common(1)
        vocab.append(w + ("|" + sf[0][0] if sf and fold(sf[0][0]) == w and sf[0][1] * 2 >= sum(shown[w].values()) else ""))
    if lang == "en":
        for w, c in shown.items():
            if c: known_shown[w] = c.most_common(1)[0][0]
    return {"lang": lang, "ids": ids, "len": lens, "words": "\n".join(vocab), "post": "\n".join(plist)}, post, ids

# ---------- the translation dictionary ----------
HE_PREFIX = re.compile(r"^(?:[ובכלמש]?ה|[ובכלמש]|וב|ול|ומ|וש|שב|של|שה|מה|וה)(?=..)")

def he_stem(w, known):
    if w in known: return w
    m = HE_PREFIX.match(w)
    if m and w[m.end():] in known: return w[m.end():]
    return w

def unit_words(text, lang, known=None):
    ws = [w for w in words(text, lang) if w not in STOP and len(w) > 2]
    if lang == "he" and known is not None: ws = [he_stem(w, known) for w in ws]
    return set(ws)

def llr(k11, k12, k21, k22):
    def h(*ks):
        n = sum(ks); return sum(k * math.log(k / n) for k in ks if k)
    return 2 * (h(k11, k12, k21, k22) - h(k11 + k12, k21 + k22) - h(k11 + k21, k12 + k22))

def align(a_units, b_units, min_c=3):
    """Dice and log-likelihood over aligned units (sections or titles): which words of B go with each word of A"""
    ca, cb, cab = Counter(), Counter(), Counter()
    for A, Bw in zip(a_units, b_units):
        ca.update(A); cb.update(Bw)
        for x in A:
            for y in Bw: cab[(x, y)] += 1
    N = len(a_units); best = defaultdict(list)
    for (x, y), c in cab.items():
        if c < min_c: continue
        dice = 2 * c / (ca[x] + cb[y])
        if dice < .3: continue
        g = llr(c, ca[x] - c, cb[y] - c, N - ca[x] - cb[y] + c)
        if g < 15: continue
        best[x].append((dice, g, y))
    out = {}
    for x, ys in best.items():
        ys.sort(reverse=True); top = ys[0][0]
        out[x] = [(y, round(d, 2)) for d, g, y in ys[:3] if d >= top * .7]
    return out

def build_dict(books, he_known):
    pairs = defaultdict(dict)   # (lang, word) -> {(lang, word): score}
    def add(la, a, lb, b, s):
        if a == b and la != "he" and lb != "he" and False: return
        k = pairs[(la, a)]; k[(lb, b)] = max(k.get((lb, b), 0), s)
        k = pairs[(lb, b)]; k[(la, a)] = max(k.get((la, a), 0), s)
    for lb in ("es", "pt", "fr", "he"):
        ta, tb, sa, sb = [], [], [], []
        for cid, secs in books[lb].items():
            en = books["en"].get(cid)
            if not en or len(en) != len(secs): continue
            for (et, ex), (bt, bx) in zip(en, secs):
                kb = he_known if lb == "he" else None
                if et and bt: ta.append(unit_words(et, "en")); tb.append(unit_words(bt, lb, kb))
                sa.append(unit_words(et + " " + ex, "en")); sb.append(unit_words(bt + " " + bx, lb, kb))
        for x, ys in align(ta, tb, 2).items():
            for y, d in ys: add("en", x, lb, y, min(1, d + .2))
        # section text: only each section's 40 rarest words take part (rare words carry the alignment, and it keeps this fast)
        def rare(units):
            df = Counter(w for u in units for w in u)
            return [set(sorted((w for w in u if df[w] >= 3), key=lambda w: (df[w], w))[:40]) for u in units]
        sa, sb = rare(sa), rare(sb)
        for x, ys in align(sa, sb, 4).items():
            for y, d in ys: add("en", x, lb, y, d)
        print(f"  en-{lb}: {len(ta)} title pairs, {len(sa)} section pairs", file=sys.stderr)
    # the study site's word-by-word glosses: Hebrew form -> English words
    for f in glob.glob(os.path.join(HERE, "work", "il", "*.json")):
        for sec in json.load(open(f, encoding="utf8")).values():
            for heb, row in sec.items():
                g = [w for w in words(row[1] if len(row) > 1 else "", "en") if w not in STOP and len(w) > 2]
                if len(g) == 1 and len(heb) > 1: add("he", hfold(heb), "en", g[0], .6)
    return pairs

def skel(w):
    """a rough consonant skeleton, only to tell a curated transliteration (shabat, pessah) from a translation (sabado)"""
    w = re.sub(r"sh|sch|ch|kh|j|x|ḥ", "h", fold(w)); w = re.sub(r"[ckq]", "k", w); w = re.sub(r"tz|ts|z", "z", w)
    w = re.sub(r"[aeiouyh]", "", w.replace("ph", "f").replace("v", "b").replace("w", "b"))
    return re.sub(r"(.)\1+", r"\1", w)[:3]

def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf8") as f: f.write(text)

# The list of chapters a word is in (its postings) is four fifths of an index, and a search needs only those of the few words
# it looks up, so they are written apart, in PARTS files by word number (word i in part i % PARTS): www/search/<lang>.js keeps
# the words and how long each word's list is, and www/search/<lang>/<n>.js the lists. A Hebrew search downloads about
# 300 KB instead of 1.2 MB (19 Dec 2026, the slow-phone check).
PARTS = 128
def b36(n):
    s = ""
    while True:
        n, r = divmod(n, 36); s = "0123456789abcdefghijklmnopqrstuvwxyz"[r] + s
        if not n: return s
def write_index(lang, idx):
    post = idx.pop("post").split("\n")
    idx["plen"] = ",".join(b36(len(x)) for x in post); idx["parts"] = PARTS
    # a build id, carried by the word list and every part: a part from another build is read against the wrong words, so
    # search.js reloads the word list when the two differ (a reader who searched just before a deploy)
    idx["b"] = hashlib.sha256("\n".join(post).encode("utf8") + idx["words"].encode("utf8")).hexdigest()[:8]
    write(os.path.join(OUT, lang + ".js"), "/* generated by tools/make_search_index.py: the words of every chapter, no text (where they are: " + lang + "/*.js) */\n"
          f"PEARLS_SEARCH.put({json.dumps(idx, ensure_ascii=False, separators=(',', ':'))});\n")
    d = os.path.join(OUT, lang)
    for f in glob.glob(os.path.join(d, "*.js")): os.remove(f)
    for b in range(PARTS):
        write(os.path.join(d, f"{b}.js"), f"PEARLS_SEARCH.part({json.dumps(lang)},{b},{json.dumps(chr(10).join(post[b::PARTS]))},{json.dumps(idx['b'])});\n")

def main():
    books = chapters()
    known = {}
    for lang in LANGS:
        idx, post, ids = build_index(lang, books[lang])
        known[lang] = post
        write_index(lang, idx)
        print(f"{lang}: {len(ids)} chapters, {len(post)} words, {sum(len(v) for v in post.values())} links, "
              f"{os.path.getsize(os.path.join(OUT, lang + '.js')) // 1024} KB", file=sys.stderr)
    pairs = build_dict(books, set(w for w, v in known["he"].items() if sum(c for _, _, c in v) >= 3))
    # curated concepts first (tools/search_concepts.tsv): every member counts as the word itself
    lines, curated_en = [], set()
    for row in open(os.path.join(HERE, "tools", "search_concepts.tsv"), encoding="utf8"):
        if not row.strip() or row.startswith("#"): continue
        mem = []
        for m in row.strip().split(" | "):
            l, w = (m[:2], m[3:]) if re.match(r"^(es|pt|fr|he):", m) else ("en", m)
            w = " ".join(hfold(x) if l == "he" else fold(ELIDE.sub("", x)) for x in w.split())
            mem.append((l, w, 100))
        have = {(l, w) for l, w, _ in mem}
        for l, w, _ in list(mem):   # bring in what the books taught us for the single English words
            if l == "en" and " " not in w:
                curated_en.add(w)
                for (lb, b), sc in sorted(pairs.get(("en", w), {}).items(), key=lambda kv: -kv[1]):
                    if sc >= .75 and (lb, b) not in have and sum(1 for x in mem if x[0] == lb) < 6: mem.append((lb, b, round(sc * 100))); have.add((lb, b))
        lines.append("*" + "|".join(f"{l}:{w}:{sc}" for l, w, sc in mem))   # * marks a curated concept
    n_cur = len(lines)
    for (la, a), ys in sorted(pairs.items()):
        if la != "en" or a in curated_en: continue
        keep, per = [], Counter()
        for (lb, b), sc in sorted(ys.items(), key=lambda kv: -kv[1]):
            if sc >= .6 and per[lb] < 3: keep.append(f"{lb}:{b}:{round(sc * 100)}"); per[lb] += 1
        if keep: lines.append(f"en:{a}:100|" + "|".join(keep))
    # Hebrew terms as the books spell them in Latin letters: a word like these is read as a transliteration, so its other
    # spellings count (a real English word like "milk" is not)
    terms = set()
    for line in open(os.path.join(HERE, "www", "pearls-lexicon-piper.tsv"), encoding="utf8"):
        if line.strip() and not line.startswith("#"): terms.add(fold(line.split("\t")[0]))
    try:
        for x in json.load(open(os.path.join(HERE, "tools", "data", "spelling-lemmas.json"), encoding="utf8")):
            for k in ("ours", "gaster", "london", "habura"): terms.add(fold(x.get(k, "")))
    except FileNotFoundError: pass
    for line in lines[:n_cur]:   # the curated concepts' own transliterations: the Hebrew term and its spellings, not its translations
        mem = [m.rsplit(":", 2) for m in line.lstrip("*").split("|")]
        head = mem[0][1]
        if " " in head: continue
        terms.add(head)
        for l, w, _ in mem[1:]:
            if l in ("es", "pt", "fr") and " " not in w and skel(w) == skel(head): terms.add(w)
    terms |= {w for w in known_shown if re.search(r"[ḥĥḳẓ]", known_shown[w])}
    # names: a word the books capitalise inside a sentence nearly every time (Pinḥas, Pinjás, Itzjak) is spelt by the
    # traditions' rules too, so Pinhos finds the Spanish Pinjás
    names = {w for l, ws in caps.items() for w, c in ws.items() if c[True] >= 3 and c[True] >= 9 * c[False] and len(w) > 2}
    terms |= names
    print(f"names: {len(names)}", file=sys.stderr)
    terms = sorted(t for t in terms if t and " " not in t)
    write(os.path.join(OUT, "dict.js"), "/* generated by tools/make_search_index.py from tools/search_concepts.tsv and the books' parallel sections */\n"
          f"PEARLS_SEARCH.dict({json.dumps(chr(10).join(lines), ensure_ascii=False)},{json.dumps(' '.join(terms), ensure_ascii=False)},{json.dumps(' '.join(sorted(names)), ensure_ascii=False)});\n")
    print(f"dict: {n_cur} curated concepts, {len(lines) - n_cur} learned, {len(terms)} Hebrew terms, {os.path.getsize(os.path.join(OUT, 'dict.js')) // 1024} KB", file=sys.stderr)

if __name__ == "__main__":
    main()
