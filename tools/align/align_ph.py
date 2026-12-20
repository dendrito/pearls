#!/usr/bin/env python3
"""Word timings for Har Bracha's English recordings, so Follow along can mark the sentence being read.

Free and local, no API and no credits. The same three steps as Tebah's pipeline, with a ready-made English model
in place of Tebah's own trained one (Tebah had to train for cantillation; plain English speech has a public model):
  1. align  - torchaudio's MMS_FA forced aligner (wav2vec2, CC-BY-NC weights from Meta, used here for a free app)
              lines the section's own text up with its recording, word by word. A "*" token absorbs anything said
              that is not in the text (an opening announcement, a closing line).
  2. refine - a word never starts before the one before it ends; words the model could not place (numbers it can't
              spell, a Hebrew word) take a time in between their neighbours.
  3. audit  - every paragraph gets the model's mean confidence; weak ones are listed, so a person can listen to them.

Usage (on a machine that can reach ph.yhb.org.il and cdn1.yhb.org.il, e.g. the Mac):
  python3.12 -m venv ~/.pearls-align && ~/.pearls-align/bin/pip install torch torchaudio "numpy<2"
  (torch has no wheels for Python 3.13+ on Intel Macs, and none past 2.2.2 there; Python 3.11 or 3.12 works everywhere.
  torchaudio's MMS_FA exists from 2.1 on, so any version pip picks is fine.)
  ~/.pearls-align/bin/python tools/align/align_ph.py 01-04
Faster: PEARLS_ALIGN_DEVICE=mps uses the Mac's graphics chip; "--all" does every chapter in one run.
Writes work/align/01-04.json (timings + audit) and www/align/01-04.js (what the app loads), and updates
www/align/index.js. Audio is cached in work/align/audio/.
"""
import html, json, os, re, subprocess, sys, unicodedata, urllib.request, wave
from html.parser import HTMLParser

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
AUDIO = "https://cdn1.yhb.org.il/mp3/en/en-{id}-{ss}.mp3"
DROP_REFS = os.environ.get("KEEP_REFS") != "1"   # KEEP_REFS=1 if the reader does read the references aloud
DOUBT_BELOW = 0.2
UA = {"User-Agent": "Mozilla/5.0 (Macintosh) PearlsAlign/1.0"}

# ---------- text: the same paragraphs the app counts (speechParas / blocksIn in www/app.js) ----------
BLOCKS = {"p", "li", "h2", "h3", "h4"}
SKIP = {"sup", "script", "style"}
class Paras(HTMLParser):
    """Text of every p/li/h2/h3/h4, in document order, before the first <hr> (the notes), without sup/.fn/.footnotes."""
    def __init__(s):
        super().__init__(convert_charrefs=True); s.out = []; s.stack = []; s.skip = 0; s.stop = False
    def handle_starttag(s, tag, attrs):
        if s.stop: return
        if tag == "hr": s.stop = True; return
        cls = dict(attrs).get("class") or ""
        bad = tag in SKIP or re.search(r"\b(fn|footnotes)\b", cls)
        s.stack.append((tag, bool(bad)))
        if bad: s.skip += 1
        if tag in BLOCKS and not s.skip: s.out.append([""]); s.out[-1].append(len(s.stack))
    def handle_endtag(s, tag):
        if s.stop: return
        while s.stack:
            t, bad = s.stack.pop()
            if bad: s.skip -= 1
            if t == tag: break
    def handle_startendtag(s, tag, attrs):
        if tag == "hr": s.stop = True
    def handle_data(s, d):
        if s.stop or s.skip or not s.out: return
        s.out[-1][0] += d   # nested blocks (a p in a blockquote) each get their own entry, as querySelectorAll does

def paragraphs(content_html):
    p = Paras(); p.feed(content_html)
    return [re.sub(r"\s+", " ", t).strip() for t, _ in p.out]

ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split()
def say_num(n):
    if n < 20: return ONES[n]
    if n < 100: return TENS[n // 10] + ("" if n % 10 == 0 else " " + ONES[n % 10])
    if n < 1000: return ONES[n // 100] + " hundred" + ("" if n % 100 == 0 else " " + say_num(n % 100))
    if n < 1000000: return say_num(n // 1000) + " thousand" + ("" if n % 1000 == 0 else " " + say_num(n % 1000))
    return " ".join(ONES[int(c)] for c in str(n))

def spoken(token):
    """A word as the aligner can spell it: a-z and apostrophe. Numbers are spelled out. Empty = can't be placed."""
    t = unicodedata.normalize("NFKD", token.lower())
    t = "".join(c for c in t if not unicodedata.combining(c)).replace("’", "'").replace("‘", "'")
    t = re.sub(r"(\d+)(st|nd|rd|th)\b", r"\1", t)
    t = re.sub(r"\d+", lambda m: " " + say_num(int(m.group())) + " ", t)
    t = re.sub(r"[^a-z' ]", " ", t)
    return [w.strip("'") for w in t.split() if w.strip("'")]

# ---------- audio ----------
def fetch(url, path):
    if os.path.exists(path) and os.path.getsize(path) > 1000: return path
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=120) as r, open(path + ".part", "wb") as f: f.write(r.read())
    os.replace(path + ".part", path); return path

def to_wav16k(mp3, wav):
    if os.path.exists(wav): return wav
    for cmd in (["afconvert", "-f", "WAVE", "-d", "LEI16@16000", "-c", "1", mp3, wav],
                ["ffmpeg", "-loglevel", "error", "-y", "-i", mp3, "-ac", "1", "-ar", "16000", wav]):
        try: subprocess.run(cmd, check=True); return wav
        except (FileNotFoundError, subprocess.CalledProcessError): continue
    sys.exit("Need afconvert (macOS) or ffmpeg to decode the mp3.")

def read_wav(path):
    import numpy as np
    with wave.open(path) as w:
        assert w.getframerate() == 16000 and w.getnchannels() == 1
        return np.frombuffer(w.readframes(w.getnframes()), dtype="<i2").astype("float32") / 32768

# ---------- 1. align ----------
_M = {}
def model():
    if not _M:
        os.environ.setdefault("PYTORCH_ENABLE_MPS_FALLBACK", "1")   # an op the Mac's GPU lacks runs on the processor instead of failing
        import torch, torchaudio
        b = torchaudio.pipelines.MMS_FA
        dev = os.environ.get("PEARLS_ALIGN_DEVICE", "cpu")   # "mps" = the Mac's graphics chip; the result is the same, only faster
        _M.update(torch=torch, ta=torchaudio, b=b, dev=dev, m=b.get_model(with_star=True).eval().to(dev), d=b.get_dict(star="*"))
    return _M

def emissions(x):
    """Log-probabilities per 20 ms frame, in 30-second pieces (the model's memory grows with the square of the length)."""
    import numpy as np
    M = model(); torch = M["torch"]; sr = 16000; win, hop = 30 * sr, 28 * sr; dev = M["dev"]; BATCH = int(os.environ.get("PEARLS_ALIGN_BATCH", "1"))
    segs, starts = [], []
    for s in range(0, max(1, len(x)), hop):
        seg = x[s:s + win]
        if len(seg) < 400: break
        segs.append(seg); starts.append(s)
        if s + win >= len(x): break
    parts = [None] * len(segs)
    with torch.inference_mode():
        full = [i for i, g in enumerate(segs) if len(g) == win]
        for b in range(0, len(full), BATCH):   # whole 30-second pieces go through together; the short last one alone (no padding, so no change to its result)
            idx = full[b:b + BATCH]
            e, _ = M["m"](torch.from_numpy(np.stack([segs[i] for i in idx])).to(dev))
            for k, i in enumerate(idx): parts[i] = torch.log_softmax(e[k], -1).cpu()
        for i, g in enumerate(segs):
            if parts[i] is None:
                e, _ = M["m"](torch.from_numpy(g).unsqueeze(0).to(dev)); parts[i] = torch.log_softmax(e[0], -1).cpu()
    # stitch: keep each piece's frames up to the next piece's start, so the overlap is used once
    fps = 50; out = []
    for i, (e, s) in enumerate(zip(parts, starts)):
        keep = e.shape[0] if i == len(parts) - 1 else int((starts[i + 1] - s) / sr * fps)
        out.append(e[:keep])
    return torch.cat(out, 0)

def align(x, words):
    """words: list of spellable words. Returns [(start_s, end_s, score)] per word."""
    M = model(); torch, F = M["torch"], M["ta"].functional; d = M["d"]
    em = emissions(x)
    seq = ["*"] + [w for w in words] + ["*"]
    tok = [d[c] for w in seq for c in (w if w != "*" else "*")]
    tg = torch.tensor([tok], dtype=torch.int32)
    ali, sc = F.forced_align(em.unsqueeze(0), tg, blank=0)
    spans = F.merge_tokens(ali[0], sc[0].exp())
    ratio = len(x) / 16000 / em.shape[0]
    out, i = [], 0
    for w in seq:
        n = 1 if w == "*" else len(w); ws = spans[i:i + n]; i += n
        out.append((ws[0].start * ratio, ws[-1].end * ratio, sum(s.score for s in ws) / len(ws)))
    return out[1:-1]   # one row per word passed in, "*" included

# ---------- 2. refine + 3. audit, per section ----------
def section(id_, n, sec):
    title = re.sub(r"\[\d+\]", "", re.sub(r"^\d+\.\s*", "", html.unescape(re.sub(r"<[^>]+>", "", sec["title"]["rendered"]))))
    paras = paragraphs(sec["content"]["rendered"])
    ss = str(n).zfill(2)
    adir = os.path.join(ROOT, "work", "align", "audio"); os.makedirs(adir, exist_ok=True)
    mp3 = fetch(AUDIO.format(id=id_, ss=ss), os.path.join(adir, f"{id_}-{ss}.mp3"))
    x = read_wav(to_wav16k(mp3, mp3[:-4] + ".wav"))
    # every whitespace token of every paragraph (the app counts these), and the spellable words under each
    units = [(-1, title)] + list(enumerate(paras))
    toks = []   # (p, token_index, [spellable words]); "*" between paragraphs takes up pauses and anything unscripted
    for p, txt in units:
        # like the app's AI voice, leave out (…digits…) and […]: references are usually not read aloud
        quiet = re.sub(r"\([^()]*\d[^()]*\)|\[[^\]]*\]", lambda m: " " * len(m.group()), txt) if DROP_REFS else txt
        for k, m in enumerate(re.finditer(r"\S+", txt)): toks.append((p, k, spoken(quiet[m.start():m.end()])))
        toks.append((p, None, ["*"]))
    flat = [w for _, _, ws in toks for w in ws]
    if not flat: return None
    al = align(x, flat)
    # each token starts where its first spellable word starts; a token with none is placed between its neighbours
    starts, scores, j = [], [], 0
    for p, k, ws in toks:
        real = [w for w in ws if w != "*"]
        if real: starts.append(al[j][0]); scores.append(sum(a[2] for a in al[j:j + len(real)]) / len(real))
        else: starts.append(None); scores.append(None)
        j += len(ws)
    last = 0.0
    for i, s in enumerate(starts):   # refine: monotonic, gaps filled
        if s is None:
            nxt = next((starts[m] for m in range(i + 1, len(starts)) if starts[m] is not None), last)
            s = (last + nxt) / 2
        s = max(s, last); starts[i] = s; last = s
    out, audit = [], []
    for p, txt in units:
        idx = [i for i, t in enumerate(toks) if t[0] == p and t[1] is not None]
        if p < 0 or not idx: continue
        out.append([p, [round(starts[i] * 100) for i in idx]])
        sc = [scores[i] for i in idx if scores[i] is not None]
        mean = sum(sc) / len(sc) if sc else 0
        audit.append({"p": p, "words": len(idx), "score": round(mean, 3), "start": round(starts[idx[0]], 2), "text": txt[:80]})
    return {"title": title, "dur": round(len(x) / 16000, 2), "p": out, "audit": audit}

def main(id_):
    src = os.path.join(ROOT, "www", "en", f"{id_}.js")
    raw = open(src, encoding="utf-8").read()
    secs = json.loads(raw[raw.index("(") + 1: raw.rindex(")")])
    res = {}; failed = 0
    for n, sec in enumerate(secs, 1):
        print(f"{id_} section {n}/{len(secs)} …", flush=True)
        try: r = section(id_, n, sec)
        except Exception as e: print("   skipped:", e); failed += 1; continue
        if r: res[str(n)] = r
    if not res:
        sys.exit(f"\nNothing was timed for {id_}, so nothing was written. Fix the error above and run it again.")
    if failed and os.path.exists(os.path.join(ROOT, "www", "align", f"{id_}.js")):
        sys.exit(f"\n{failed} section(s) of {id_} failed, so the good file already there was left as it is.")
    os.makedirs(os.path.join(ROOT, "work", "align"), exist_ok=True)
    json.dump(res, open(os.path.join(ROOT, "work", "align", f"{id_}.json"), "w"), ensure_ascii=False, indent=1)
    wdir = os.path.join(ROOT, "www", "align"); os.makedirs(wdir, exist_ok=True)
    slim = {k: v["p"] for k, v in res.items()}
    open(os.path.join(wdir, f"{id_}.js"), "w").write(f"PEARLS_ALIGN_LOAD({json.dumps(id_)},{json.dumps(slim, separators=(',', ':'))});\n")
    ids = sorted(f[:-3] for f in os.listdir(wdir) if re.match(r"\d\d-\d\d\.js$", f))
    # sections whose mean confidence is under DOUBT_BELOW keep their timings in the file, but the app does not use them (it shows the
    # even estimate instead of a confident wrong word) until someone has listened: window.PEARLS_ALIGN_DOUBT, and docs/align-doubtful.md
    doubt = {}
    for f in sorted(os.listdir(os.path.join(ROOT, "work", "align"))):
        if not re.match(r"\d\d-\d\d\.json$", f): continue
        for n, v in json.load(open(os.path.join(ROOT, "work", "align", f))).items():
            a = v.get("audit") or []; w = sum(x["words"] for x in a)
            if w and sum(x["score"] * x["words"] for x in a) / w < DOUBT_BELOW: doubt.setdefault(f[:-5], []).append(int(n))
    open(os.path.join(wdir, "index.js"), "w").write(f"window.PEARLS_ALIGNED={json.dumps(ids)};\nwindow.PEARLS_ALIGN_DOUBT={json.dumps(doubt, separators=(',', ':'))};\n")
    if doubt: print("\nSections the app will not follow word by word until someone listens (mean score under %.2f): %s" % (DOUBT_BELOW, doubt))
    # audit
    print("\nAudit: paragraphs the model was least sure of (listen to these):")
    allp = [(k, a) for k, v in res.items() for a in v["audit"]]
    for k, a in sorted(allp, key=lambda z: z[1]["score"])[:8]:
        print(f"  section {k} paragraph {a['p'] + 1} at {a['start']:.1f}s  score {a['score']:.2f}  {a['text']}")
    tot = sum(a["words"] for _, a in allp); print(f"\n{len(res)} sections, {tot} words timed. Wrote www/align/{id_}.js")

if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if "--all" in sys.argv:   # every chapter with English text, skipping those already timed (--again redoes them); one process, the model loaded once
        args = sorted(f[:-3] for f in os.listdir(os.path.join(ROOT, "www", "en")) if re.match(r"\d\d-\d\d\.js$", f))
        if "--again" not in sys.argv: args = [a for a in args if not os.path.exists(os.path.join(ROOT, "www", "align", a + ".js"))]
    if not args: sys.exit(__doc__)
    for a in args:
        try: main(a)
        except SystemExit as e: print(f"{a}: {e}")   # one chapter without a usable recording does not stop the rest
        except Exception as e: print(f"{a}: skipped ({e})")
