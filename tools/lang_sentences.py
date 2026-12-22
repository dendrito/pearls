#!/usr/bin/env python3
"""Every sentence the app ships, in the language it is filed under: a Spanish sentence in a Portuguese chapter, an English note
in a French one, Portuguese in the Spanish column of the interface words (Curió, 22 Dec 2026: "do that for other languages too
like spanish/portuguese"). tools/creep.py looks for single foreign words in our own translations; this reads whole sentences, and
also what creep.py never opens: Har Bracha's official texts, English, titles, terms, sayings, the interface.

    python3 tools/lang_sentences.py          # must end "sentences in another language: none"

Each sentence is scored against how common its words are in each language. One that was read and is right (a quotation, a
title in its own language) goes in work/glossary/sentences-ok.json with the reason. Needs: pip install wordfreq, and node."""
import collections, html, json, os, re, subprocess, sys
from functools import lru_cache
from multiprocessing import Pool
from wordfreq import zipf_frequency
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OK = os.path.join(ROOT, "work/glossary/sentences-ok.json")
LANGS = ("en", "es", "pt", "fr")
MIN_WORDS, MARGIN = 4, 0.3   # words really known in the other language; how much commoner they are there (log10)

# what the page gets, as [where, language, text] lines
DUMP = r"""
const fs = require("fs"), path = require("path"), vm = require("vm"), www = path.join(process.argv[1], "www"), out = [];
const put = (w, l, s) => { if (typeof s === "string" && s) out.push(JSON.stringify([w, l, s])); };
const run = (f, extra = {}) => { const b = { console, setTimeout() {}, document: { documentElement: { classList: { toggle() {} }, dataset: {} } }, ...extra }; b.window = b; vm.createContext(b); for (const x of [].concat(f)) vm.runInContext(fs.readFileSync(path.join(www, x), "utf8"), b); return b; };
const deep = (o, w, l, skip = /^(slug|link|id|lang|translator|href|go|source|he)$/) => { if (typeof o === "string") return put(w, l, o); if (o && typeof o === "object") for (const k in o) if (!skip.test(k)) deep(o[k], w, LANGS.includes(k) ? k : l, skip); };
const LANGS = ["en", "es", "pt", "fr"];
for (const l of ["es", "pt", "fr"]) for (const f of fs.readdirSync(path.join(www, "xl", l))) run(`xl/${l}/${f}`, { PH_BOOK_LOAD: o => deep(o, `${l}/${f.slice(0, 5)}`, l) });
for (const f of fs.readdirSync(path.join(www, "en"))) run(`en/${f}`, { PH_BOOK_LOAD: o => deep(o, `en/${f}`, "en") });
const X = run("xl/index.js").PH_XL; for (const c in X.ch) for (const l in X.ch[c]) if (LANGS.includes(l)) deep(X.ch[c][l], `title ${c}`, l);
const U = run(["ui-words.js"]); for (const r of U.PEARLS_UI_WORDS) LANGS.forEach((l, i) => put("interface", l, r[i]));
for (const r of U.PEARLS_UI_PATS) ["es", "pt", "fr"].forEach((l, i) => put("interface pattern", l, typeof r[i + 1] === "string" ? r[i + 1].replace(/\$\d/g, " ") : ""));
const T = run("terms.js").PEARLS_TERMS; for (const l of ["pt", "fr"]) for (const t of T.list(l)) deep(t, "Hebrew terms", l);
const S = run("sayings.js").PEARLS_SAYINGS; for (const l of LANGS) for (const r of S[l] || []) put("sayings", l, r[2]);
deep(run("titles-pt.js").PH_TITLES_PT, "titles", "pt");
process.stdout.write(out.join("\n"));
"""
@lru_cache(None)
def z(w, l): return zipf_frequency(w, l)
WORD = re.compile(r"[^\W\d_]+(?:[’'‘][^\W\d_]+)*")

def judge(row):
    where, lang, text = row
    text = html.unescape(re.sub(r"</?(?:i|b|em|strong|span|sup|a)\b[^>]*>", "", text)); found = []
    for block in re.split(r"<[^>]+>|\n", text):
        for s in re.split(r"(?<=[.!?…:;])[”»\"’)]*\s+(?=[“«\"(¿¡A-ZÀ-Ý])", block):
            ws = [w for i, w in enumerate(WORD.findall(s)) if (i == 0 or not w[0].isupper()) and ord(w[0]) < 0x250]
            ws = [p for w in ws for p in (re.split(r"[’']", w.lower()) if lang == "fr" or "’" in w else [w.lower()]) if p]
            if len(ws) < MIN_WORDS: continue
            n = {l: sum(z(w, l) for w in ws) / len(ws) for l in LANGS}; best = max(n, key=n.get)
            if best != lang and n[best] - n[lang] > MARGIN and sum(len(w) > 1 and z(w, best) > 3.2 for w in ws) >= max(MIN_WORDS, .6 * len(ws)):   # (transliterated Hebrew is known in neither)
                found.append((where, lang, best, round(n[best] - n[lang], 2), s.strip()[:300]))
    return len(text), found

if __name__ == "__main__":
    rows = [json.loads(l) for l in subprocess.run(["node", "-e", DUMP, ROOT], capture_output=True, text=True, check=True).stdout.splitlines()]
    ok = json.load(open(OK, encoding="utf-8")) if os.path.exists(OK) else {}
    with Pool() as p: res = p.map(judge, rows, chunksize=200)
    n = collections.Counter(r[1] for r in rows); chars = sum(r[0] for r in res)
    bad = [f for r in res for f in r[1] if f[4] not in ok]
    print(f"read {len(rows):,} texts, {chars / 1e6:.1f} million letters: " + ", ".join(f"{l} {n[l]:,}" for l in LANGS))
    for w, l, b, d, s in sorted(bad, key=lambda f: (f[1], f[2], -f[3])): print(f"  {l} reads as {b} (+{d}) {w}: {s}")
    print("sentences in another language:", len(bad) or "none"); sys.exit(bool(bad))
