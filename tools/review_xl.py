#!/usr/bin/env python3
"""An independent reading of an AI translation against the Hebrew. The reviewer is a separate request: it never sees who
translated, the briefs, an earlier review or a claim that the text was checked, only the Hebrew and the translation.

Its word is not taken either. Code keeps a finding only when both quotes stand in the texts, letter for letter, and counts a
section as read only when the reviewer copied out how every paragraph and note ends, in both languages. And in every run some
sections (1 in 10, and at least 6) carry a mistake planted by this script; a run that misses more than 1 in 5 of them is void.

    python3 tools/review_xl.py plan --lang es --only 10-04     # sections, planted mistakes and rough cost; sends nothing
    python3 tools/review_xl.py submit --lang es --only 10-04   # sends them (Message Batches API, half price): costs money
    python3 tools/review_xl.py fetch                           # when it has ended: checks the answers, writes the report

Reports: work/xl-batch/review/<lang>.md; answers beside it. A section changed after its review counts as not reviewed.
Runs on GitHub (.github/workflows/translate.yml): "review plan --lang es --only 10-04" in work/xl-batch/run.txt.
"""
import argparse, collections, hashlib, html, json, os, random, re, sys, time, unicodedata

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORK = os.path.join(HERE, "work")
OUT = os.path.join(WORK, "xl-batch", "review")
STATE = os.path.join(OUT, "batches.json")
NAME = {"es": "Spanish", "pt": "Brazilian Portuguese", "fr": "French"}
KINDS = ["omission", "addition", "wrong_meaning", "wrong_number_or_source", "wrong_word"]
CATCH = 0.8          # share of planted mistakes a run must find

SYSTEM = """You compare a {lang} translation of a halakhic book with its Hebrew original and report where the translation says something else than the Hebrew.

Read every paragraph and every footnote against the Hebrew, sentence by sentence. The Hebrew is the only standard. Report:
- omission: something the Hebrew says is missing;
- addition: the translation says something the Hebrew does not (a short gloss in brackets that only explains a Hebrew term is allowed);
- wrong_meaning: a sentence, a ruling, a condition, a negation or an attribution is changed;
- wrong_number_or_source: a number, a measure, a time or a cited place differs;
- wrong_word: a word is translated as something it does not mean here.
Do not report style, spelling, transliteration, punctuation or layout, and do not suggest improvements. If the translation is faithful, return no findings. Do not guess: report what you can show with quotes.

For each finding, copy "hebrew" and "translation" letter for letter from the texts: the shortest passage that shows the problem, at least three words. For an omission, "translation" is the passage beside the gap. A quote that is not in the text makes the finding worthless.

In "read", list every part in order (p1, p2 ... for paragraphs, n1, n2 ... for footnotes, as labelled) with the last four words of that part, copied letter for letter, in Hebrew and in the translation (all of it when it is shorter)."""

S = {"type": "string"}
def obj(**p): return {"type": "object", "additionalProperties": False, "required": list(p), "properties": p}
SCHEMA = obj(read={"type": "array", "items": obj(part=S, hebrew=S, translation=S)},
             findings={"type": "array", "items": obj(part=S, kind={"type": "string", "enum": KINDS}, hebrew=S, translation=S, problem=S)})

def text(h):
    h = re.sub(r"<sup>.*?</sup>", " ", h or "", flags=re.S)          # footnote marks: check.py compares those
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", h))).strip()

def parts(body, notes):
    """{p1: text, …, n1: text, …}: a section's paragraphs and footnotes, numbered by position"""
    p = [t for t in (text(x) for x in re.findall(r"<p[^>]*>(.*?)</p>", body or "", re.S)) if t] or [text(body)]
    return {**{f"p{i}": t for i, t in enumerate(p, 1)}, **{f"n{i}": text(t) for i, t in enumerate(notes, 1)}}

def he_file(cid):
    for d in ("he-en", "he"):
        p = os.path.join(WORK, d, f"{cid}.json")
        if os.path.exists(p): return p

def sections(lang, only):
    """(slug, hebrew parts, translation parts) of our own chapters; Har Bracha's are not ours to review"""
    out = []
    for f in sorted(os.listdir(os.path.join(WORK, lang))):
        cid = f[:-5]
        if not re.match(r"\d\d-\d\d\.json$", f) or only and not any(cid.startswith(o[:5]) for o in only): continue
        shipped = os.path.join(HERE, "www/xl", lang, f"{cid}.js")
        if os.path.exists(shipped) and '"translator": "official"' in open(shipped, encoding="utf8").read().replace('":"', '": "'): continue
        he = {s["slug"]: s for s in json.load(open(he_file(cid), encoding="utf8"))["sections"]}
        for t in json.load(open(os.path.join(WORK, lang, f), encoding="utf8"))["sections"]:
            h = he.get(t["slug"])
            if not h or only and not any(t["slug"].startswith(o) for o in only): continue
            out.append((t["slug"], parts(h["body_he"], [n["he"] for n in h["notes_he"]]),
                        parts(t[f"body_{lang}"], [n[lang] for n in t[f"notes_{lang}"]])))
    return out

def stamp(h, t): return hashlib.sha256(json.dumps([h, t], ensure_ascii=False).encode()).hexdigest()[:16]

# ---------------------------------------------------------------- planted mistakes

FLIP = {"es": [(r"\bestá prohibido\b", "está permitido"), (r"\bestá permitido\b", "está prohibido"), (r"\bno se debe\b", "se debe")],
        "pt": [(r"\bé proibido\b", "é permitido"), (r"\bé permitido\b", "é proibido"), (r"\bnão se deve\b", "deve-se")],
        "fr": [(r"\bil est interdit\b", "il est permis"), (r"\bil est permis\b", "il est interdit"), (r"\bon ne doit pas\b", "on doit")]}

def plant(t, lang, rng):
    """the translation with one mistake: (new parts, where, what, the new words). A ruling turned round, or a whole sentence dropped."""
    flips = [(k, m, new) for k, v in t.items() for rx, new in FLIP[lang] for m in re.finditer(rx, v, re.I)]
    if flips and rng.random() < .5:
        k, m, new = rng.choice(flips)
        if m.group()[0].isupper(): new = new[0].upper() + new[1:]
        return {**t, k: t[k][:m.start()] + new + t[k][m.end():]}, k, f"“{m.group()}” turned into “{new}”", new
    cuts = []
    for k, v in t.items():
        if k[0] != "p": continue
        s = re.split(r"(?<=[.!?»]) +(?=[A-ZÀ-Ý¿¡«])", v)
        cuts += [(k, s, i) for i in range(1, len(s) - 1) if len(s[i].split()) >= 9]
    if not cuts: return None
    k, s, i = rng.choice(cuts)
    return {**t, k: " ".join(s[:i] + s[i + 1:])}, k, f"sentence dropped: “{s[i]}”", ""

# ---------------------------------------------------------------- the reviewer's answer, checked by code

def norm(s):
    s = unicodedata.normalize("NFC", re.sub(r"[\u0591-\u05c7]", "", s or "")).replace("״", '"').replace("׳", "'")
    return re.sub(r"\s+", " ", re.sub(r"[‘’´`]", "'", re.sub(r"[“”„]", '"', s))).strip(" .…")

def verify(ans, h, t):
    """(findings kept, findings thrown out with the reason, parts not shown to be read)"""
    kept, out = [], []
    for f in ans.get("findings", []):
        k = f.get("part")
        why = ("names a part that does not exist" if k not in h and k not in t else
               "its quote is too short" if min(len(norm(f["hebrew"]).split()), len(norm(f["translation"]).split())) < 2 else
               "its Hebrew quote is not in the Hebrew" if norm(f["hebrew"]) not in norm(h.get(k, "")) else
               "its quote is not in the translation" if norm(f["translation"]) not in norm(t.get(k, "")) else "")
        (out if why else kept).append({**f, **({"thrown_out": why} if why else {})})
    read = {r.get("part"): r for r in ans.get("read", [])}
    def ends(full, q): return bool(norm(q)) and norm(full).endswith(norm(q)) and len(norm(q).split()) >= min(3, len(norm(full).split()))
    unread = [k for k in dict.fromkeys([*h, *t]) if (h.get(k) or t.get(k)) and not (
        k in read and ends(h.get(k, ""), read[k]["hebrew"]) and ends(t.get(k, ""), read[k]["translation"]))]
    return kept, out, unread

def caught(kept, trap):
    """was the planted mistake itself reported, not just something in the same paragraph"""
    return any(f["part"] == trap["where"] and (norm(trap["new"]) in norm(f["translation"]) if trap["new"] else f["kind"] == "omission") for f in kept)

# ---------------------------------------------------------------- the run

def prompt(h, t):
    show = lambda d: "\n\n".join(f"[{k}] {v}" for k, v in d.items())
    return f"HEBREW\n\n{show(h)}\n\n\nTRANSLATION\n\n{show(t)}"

def build(a):
    only = [x for x in a.only.split(",") if x]
    todo = []
    for slug, h, t in sections(a.lang, only):
        p = os.path.join(OUT, a.lang, slug + ".json")
        if not a.again and os.path.exists(p) and (r := json.load(open(p, encoding="utf8")))["stamp"] == stamp(h, t) and not r["unread"]: continue
        todo.append((slug, h, t))
    if a.sample and a.sample < len(todo): todo = sorted(random.Random(a.seed).sample(todo, a.sample))
    rng, jobs, traps = random.Random(a.seed), [(s, h, t) for s, h, t in todo], {}
    want = max(6, -(-len(todo) // 10)) if todo else 0
    for slug, h, t in rng.sample(todo, len(todo)):
        if len(traps) == want: break
        if x := plant(t, a.lang, rng):
            traps[slug] = {"where": x[1], "what": x[2], "new": x[3], "parts": x[0]}
            jobs.append((slug + "x", h, x[0]))
    rng.shuffle(jobs)        # custom ids say nothing about which are planted: the model never sees them
    return jobs, traps, todo

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["plan", "submit", "fetch"])
    ap.add_argument("--lang", default="pt", choices=list(NAME))
    ap.add_argument("--only", default="", help="chapters, sections or prefixes, comma separated")
    ap.add_argument("--sample", type=int, default=0, help="this many sections, picked at random")
    ap.add_argument("--seed", type=int, default=613)
    ap.add_argument("--again", action="store_true", help="also sections already reviewed as they stand")
    ap.add_argument("--model", default="claude-opus-5-6")      # not the translator's model (make_xl.py)
    ap.add_argument("--effort", default="high")
    a = ap.parse_args()
    if a.cmd == "fetch": return fetch()
    jobs, traps, todo = build(a)
    tok = sum(len(prompt(h, t)) for _, h, t in jobs) / 2.4
    out = sum(400 + 60 * len(h) + len(prompt(h, t)) / 2.4 * .5 for _, h, t in jobs)
    print(f"{len(todo)} sections to review in {NAME[a.lang]}, plus {len(traps)} copies with a planted mistake; about {tok/1e6:.2f}M input and "
          f"{out/1e6:.2f}M output tokens, roughly ${(tok*4 + len(jobs)*700*4 + out*20)/2e6:,.2f} at batch prices (an estimate: the thinking varies)")
    if a.cmd == "plan" or not jobs: return
    import anthropic
    batch = anthropic.Anthropic().messages.batches.create(requests=[{"custom_id": f"{slug}-{a.lang}", "params": {
        "model": a.model, "max_tokens": 32000, "system": SYSTEM.format(lang=NAME[a.lang]),
        "output_config": {"effort": a.effort, "format": {"type": "json_schema", "schema": SCHEMA}},
        "messages": [{"role": "user", "content": prompt(h, t)}]}} for slug, h, t in jobs])
    st = json.load(open(STATE, encoding="utf8")) if os.path.exists(STATE) else []
    st.append({"id": batch.id, "lang": a.lang, "at": time.strftime("%Y-%m-%d %H:%M"), "model": a.model, "done": False, "traps": traps,
               "stamps": {s: stamp(h, t) for s, h, t in todo}})
    os.makedirs(OUT, exist_ok=True)
    json.dump(st, open(STATE, "w", encoding="utf8"), ensure_ascii=False, indent=1)
    print("sent", batch.id)

def settle(b, answers, texts):
    """judge a finished run: answers {custom slug: parsed answer or None}, texts {slug: (hebrew, translation)}"""
    got = {}
    for slug, trap in b["traps"].items():
        ans = answers.get(slug + "x")
        got[slug] = bool(ans) and slug in texts and caught(verify(ans, texts[slug][0], trap["parts"])[0], trap)
    share = sum(got.values()) / len(got) if got else 0
    res = {}
    for slug, st in b["stamps"].items():
        if slug not in texts or stamp(*texts[slug]) != st: continue            # changed since
        ans = answers.get(slug)
        if not ans: continue
        kept, out, unread = verify(ans, *texts[slug])
        res[slug] = {"stamp": st, "model": b["model"], "batch": b["id"], "findings": kept, "thrown_out": out, "unread": unread}
    return share >= CATCH, got, res

def fetch():
    import anthropic
    client = anthropic.Anthropic()
    st = json.load(open(STATE, encoding="utf8")) if os.path.exists(STATE) else []
    for b in st:
        if b["done"]: continue
        if client.messages.batches.retrieve(b["id"]).processing_status != "ended": print(b["id"], "is still running"); continue
        answers, lost, use = {}, collections.Counter(), collections.Counter()
        for r in client.messages.batches.results(b["id"]):
            slug = r.custom_id.rsplit("-", 1)[0]
            if r.result.type != "succeeded": lost[r.result.type] += 1; continue
            m = r.result.message
            use["in"] += m.usage.input_tokens; use["out"] += m.usage.output_tokens
            if m.stop_reason != "end_turn": lost[m.stop_reason] += 1; continue
            try: answers[slug] = json.loads(next(c.text for c in m.content if c.type == "text"))
            except (ValueError, StopIteration): lost["not JSON"] += 1
        texts = {s: (h, t) for s, h, t in sections(b["lang"], sorted(b["stamps"]))}
        ok, got, res = settle(b, answers, texts)
        b.update(done=True, valid=ok, caught=f"{sum(got.values())} of {len(got)}", missed=[s for s, g in got.items() if not g],
                 lost=dict(lost), cost=round((use["in"] * 4 + use["out"] * 20) / 2e6, 2))
        print(f"{b['id']}: planted mistakes found {b['caught']}: {'the run counts' if ok else 'VOID, nothing kept'}; cost ${b['cost']}; no answer: {dict(lost) or 'none'}")
        if ok:
            os.makedirs(os.path.join(OUT, b["lang"]), exist_ok=True)
            for s, r in res.items(): json.dump(r, open(os.path.join(OUT, b["lang"], s + ".json"), "w", encoding="utf8"), ensure_ascii=False, indent=1)
    if st: json.dump(st, open(STATE, "w", encoding="utf8"), ensure_ascii=False, indent=1)
    for l in {b["lang"] for b in st}: report(l, [b for b in st if b["lang"] == l])

def report(lang, runs):
    now = {s: (h, t) for s, h, t in sections(lang, [])}
    d = os.path.join(OUT, lang)
    R = {f[:-5]: json.load(open(os.path.join(d, f), encoding="utf8")) for f in sorted(os.listdir(d))} if os.path.isdir(d) else {}
    fresh = {s: r for s, r in R.items() if s in now and stamp(*now[s]) == r["stamp"]}
    full = {s: r for s, r in fresh.items() if not r["unread"]}
    o = [f"# Independent review: {NAME[lang]}", "",
         f"{len(full)} of {len(now)} sections of our AI translation reviewed whole, as they stand now; {len(fresh) - len(full)} read only in part.",
         f"{sum(len(r['findings']) for r in fresh.values())} findings to read against the Hebrew; {sum(len(r['thrown_out']) for r in fresh.values())} thrown out because a quote was not in the text.", "",
         "A finding is a pointer for a person to read, not a verdict, and a section with none is not proved right.", "", "## Runs", ""]
    o += [f"- {b['at']}, {b['model']}: " + (f"planted mistakes found: {b['caught']}; {'counted' if b['valid'] else 'void'}; ${b['cost']}" if b["done"] else "running") for b in runs]
    o += ["", "## Findings", ""]
    for s, r in fresh.items():
        for f in r["findings"]: o += [f"**{s}, {f['part']}, {f['kind'].replace('_', ' ')}.** {f['problem']}", "", f"> {f['hebrew']}", ">", f"> {f['translation']}", ""]
        if r["unread"]: o += [f"**{s}**: not shown to be read: {', '.join(r['unread'])}", ""]
    open(os.path.join(OUT, f"{lang}.md"), "w", encoding="utf8").write("\n".join(o) + "\n")

if __name__ == "__main__": main()
