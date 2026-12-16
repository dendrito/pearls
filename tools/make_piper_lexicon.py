#!/usr/bin/env python3
"""Make www/pearls-lexicon-piper.tsv: English respellings of the Hebrew words in the books, for Piper and the
device voices (they read through eSpeak's English rules, which say "berakha" as "be-RACK-a" and "Peninei" as
"PEN-eye-nye"). Kokoro has its own list and its sound-by-sound Hebrew, so it is not touched.

  pip install wordfreq ; apt install espeak-ng      # wordfreq tells English words apart; eSpeak checks every line
  python3 tools/make_piper_lexicon.py

Which words: from the bundled English (www/en, www/books), a word in italics, or with ḥ ĥ ’ and the like, or a
rare word that looks Hebrew; English words, contractions and EXCLUDE are left alone. How: the Sephardi way, one
syllable at a time, hyphenated (as in Estante's "Mo-sheh"): a = ah, e = eh, i = ee, o = oh, u = oo, ei = ay,
a sounded sheva (Shmuel -> Sheh-moo-el, Tzvi -> Tseh-vee), kh, ch and ḥ as h (as pearls-say.js does).
Spellings that eSpeak misreads are worked around (desh -> dehsh, reem -> rheem, closed er -> err). A word whose
respelling eSpeak would still spell out letter by letter is reported and left out. Fix a word by hand in OVERRIDES.
"""
import glob, json, re, subprocess, sys, unicodedata
from wordfreq import zipf_frequency as zipf

OVERRIDES = {"chaim": "Hah-yeem", "meir": "meh-eer", "kosheir": "koh-shehr"}
EXCLUDE = set("""ibid cit sephardic sephardim sephardi ashkenazic auerbach rotenberg schick weil guttmacher glatt graf
kibbutz kittel eger dirham akuma responsa vis-à-vis adonai talmud knesset vilna""".split())
ESTANTE = "www/voice/lexicon-piper.tsv"   # its words are left to it
OUT = "www/pearls-lexicon-piper.tsv"
V='aeiou'
def units(w):
    """tokenize transliteration into (type,text) units; type C/V/B(break)"""
    s=w
    out=[];i=0;L=s.lower()
    while i<len(L):
        c=L[i]
        if c in "’'ʼʿʾ-": out.append(('B','')); i+=1; continue
        for dg,rep in (('tzs','ts'),('tz','ts'),('ts','ts'),('sh','sh'),('kh','H'),('ch','H'),('ḥ','H'),('ĥ','H'),('ph','f'),('th','t')):
            if L.startswith(dg,i): out.append(('C',rep)); i+=len(dg); break
        else:
            if c in 'ei' and L.startswith('ei',i): out.append(('V','ay')); i+=2
            elif L.startswith('ai',i) and not L.startswith('aim',i) and not L.startswith('ain',i): out.append(('V','eye')); i+=2
            elif L.startswith('ay',i) and (i+2==len(L) or L[i+2] not in V): out.append(('V','eye')); i+=2
            elif L.startswith('oi',i): out.append(('V','oy')); i+=2
            elif c in V: out.append(('V',c)); i+=1
            elif c=='y' and i+1<len(L) and L[i+1] in V: out.append(('C','y')); i+=1
            elif c=='y': out.append(('V','i')); i+=1
            elif c=='ḳ': out.append(('C','k')); i+=1
            elif c.isalpha(): out.append(('C',c)); i+=1
            else: i+=1
    # merge doubled consonants
    m=[]
    for u in out:
        if m and u[0]=='C' and m[-1]==u: continue
        m.append(u)
    # final h after vowel is silent letter (Mishnah)
    if len(m)>=2 and m[-1]==('C','h') and m[-2][0]=='V': m=m[:-1]
    return m
VOW={'a':'ah','e':'eh','i':'ee','o':'oh','u':'oo','ay':'ay','eye':'eye','oy':'oy'}
CLOSED={'a':'ah','e':'e','i':'ee','o':'oh','u':'oo','ay':'ay','eye':'eye','oy':'oy'}
OK2={'bl','br','gl','gr','kl','kr','pl','pr','fl','fr','tr','dr','sk','sp','st','shl','shr','sl','sm','sn','sw','sv'}
def syll(m):
    # split at breaks into segments, then syllabify each
    segs=[[]]
    for u in m:
        if u[0]=='B':
            if segs[-1]: segs.append([])
        else: segs[-1].append(u)
    sy=[]
    for seg in segs:
        nuc=[k for k,u in enumerate(seg) if u[0]=='V']
        if not nuc:
            pend=[u[1] for u in seg]
            sy.append([pend,'e',[]])
            continue
        pieces=[]
        start=0
        for n,k in enumerate(nuc):
            nxt=nuc[n+1] if n+1<len(nuc) else None
            onset=[u[1] for u in seg[start:k]]
            if nxt is None: coda=[u[1] for u in seg[k+1:]]; start=len(seg)
            else:
                between=seg[k+1:nxt]
                if len(between)<=1: coda=[]; start=k+1
                else: coda=[between[0][1]]; start=k+2
            pieces.append([onset,seg[k][1],coda])
        sy+=pieces
    return sy
def spell_cons(c,final):
    if c=='H': return 'h'
    if c=='j': return 'j'
    if c=='c': return 'k'
    if c=='q': return 'k'
    if c=='g': return 'g'
    return c
def respell(w):
    sy=syll(units(w))
    out=[]
    for k,(on,v,co) in enumerate(sy):
        on=[spell_cons(c,False) for c in on]; co=[spell_cons(c,True) for c in co]
        pre=''
        if len(on)>=2 and ''.join(on) not in OK2:
            # Sephardi sheva na: sounded
            out.append(('gh' if on[0]=='g' else on[0])+'eh'); on=on[1:]
        o=''.join(on)
        if o=='g' : o='g'
        vv=(CLOSED if co else VOW)[v]
        if co and v=='e' and co[0]=='r': vv='e'; co=['rr']+co[1:]
        if co and v=='o' and co[0]=='r': vv='o'
        if v=='eye' and o: vv='ai'
        if co and v=='a' and o.endswith('g'): pass
        s=o+vv+''.join(co)
        if o.startswith('g') and vv[0] in 'eiy': s='gh'+s[1:]
        if s.endswith('ahs'): s=s[:-1]+'ss'
        if s=='desh': s='dehsh'
        if s=='es': s='ess'
        if o.endswith('r') and co and vv=='ee': s=s[:-len(vv)-len(''.join(co))]+'h'+vv+''.join(co)
        if v=='ay' and not o: s='eh'+s[2:]
        # a word-final open "ah" (berakha, Torah): Norman says a closing ɑː as "ar" (Curió, 16 Dec: beh-rah-har), so it ends on
        # the short "uh" (ʌ) instead, still an a and still stressed
        if k==len(sy)-1 and v=='a' and re.search(r'ahh?$',s) and co in ([],['h']):
            s=re.sub(r'ahh?$','uh',s)
            if s.startswith('ts') and out: out[-1]+='t'; s=s[1:]   # bay-tsuh is read "tsoo"; bayt-suh is not
        out.append(s)
    r='-'.join(out)
    return r[0].upper()+r[1:] if w[:1].isupper() else r

def words():
    W, IT = {}, {}
    def add(html):
        if not html: return
        for m in re.finditer(r"<(em|i)>([^<]{2,40})</\1>", html):
            for w in m.group(2).split():
                k = re.sub(r"^[^\w]+|[^\w]+$", "", w)
                if len(k) > 2: IT[k] = IT.get(k, 0) + 1
        text = re.sub(r"&[a-z#0-9]+;", " ", re.sub(r"<[^>]+>", " ", html))
        for w in re.split(r"[\s,.;:!?()\[\]“”\"]+", text):
            k = re.sub(r"^[^\w]+|[^\w]+$", "", w)
            if len(k) > 2 and re.fullmatch(r"[A-Za-zÀ-ɏḀ-ỿʿʾ'’-]+", k): W[k] = W.get(k, 0) + 1
    for f in sorted(glob.glob("www/en/*.js") + glob.glob("www/books/*.js")):
        s = open(f, encoding="utf-8").read()
        d = json.loads(s[s.index("(") + 1: s.rindex(")")])
        if isinstance(d, list):
            for x in d: add(x["content"]["rendered"]); add(x["title"]["rendered"])
        else:
            for x in d["sections"]: add(x.get("body_en")); add(x.get("title_en"))
    return W, IT

def plain(w):
    return unicodedata.normalize("NFC", "".join(c for c in unicodedata.normalize("NFD", w) if not unicodedata.combining(c))).replace("’", "'")

def main():
    W, IT = words()
    agg = {}
    for w, c in W.items():
        w2 = re.sub(r"['’]s$", "", w)
        if not w2 or w2.isupper() or re.search(r"[a-z][A-Z]", w2) or len(w2) < 3: continue
        e = agg.setdefault(w2.lower(), {"c": 0, "it": 0}); e["c"] += c; e["it"] += IT.get(w, 0)
    eng = re.compile(r"(ically|ical|ic|ed|ing|ly|ion|ions|ness|ity|ous|ist|ists|ism|ize|izes|able|ful|ment|ments|ers|tion|ance|ence|ive|ize[ds]?)$")
    have = {l.split("\t")[0].lower() for l in open(ESTANTE, encoding="utf-8") if "\t" in l and not l.startswith("#")}
    rows = []
    for k, e in agg.items():
        if e["c"] < 4 or k in EXCLUDE or k in have: continue
        p = plain(k); na = p != k or "'" in p
        z = zipf(p.replace("-", " "), "en")
        hebish = bool(re.search(r"(sh|tz|kh|ch|^ha-|^be-|^le-|im$|ot$|ei$|a$|ah$|eh$)", p))
        if not (na or e["it"] >= 2 or (e["it"] >= 1 and z < 2) or (z < 1.2 and hebish and e["c"] >= 10)): continue
        if z >= 3.0 and not na: continue
        if "'" in p and zipf(p, "en") >= 2.5: continue
        if eng.search(p) and not na and e["it"] == 0: continue
        rows.append((e["c"], k, OVERRIDES.get(k) or respell(k)))
    rows.sort(reverse=True)
    ipa = subprocess.run(["espeak-ng", "-q", "-x", "--ipa", "-v", "en-us", "--stdin"], input="\n".join(r[2] + "." for r in rows),
                         capture_output=True, text=True).stdout.split("\n")
    lines, seen, dropped = [], set(), []
    for (c, k, v), i in zip(rows, ipa):
        if any(x in i for x in ("eɪtʃ", "ˌɛs", "dʒ", "θ", "iːˈɛ")): dropped.append(f"{k} -> {v} ({i.strip()})"); continue
        v = v[0].lower() + v[1:]   # the app capitalises it where the word is capitalised
        for key in (k, k.replace("’", "'")):
            if key not in seen: seen.add(key); lines.append(f"{key}\t{v}")
    with open(OUT, "w", encoding="utf-8") as f:
        f.write("# Pearls' respellings for Piper and the device voices, on top of Estante's voice/lexicon-piper.tsv (which ships\n"
                "# unmodified and wins where both have a word). Made by tools/make_piper_lexicon.py: Hebrew words in the books,\n"
                "# said the Sephardi way (a = ah, e = eh, i = ee, o = oh, u = oo, a sounded sheva), kh and a closing ḥ as k, an\n"
                "# opening ḥ as h (these voices have no guttural ḥ). Each line checked with eSpeak. Fix a word in OVERRIDES there.\n")
        f.write("\n".join(lines) + "\n")
    print(f"{len(lines)} lines in {OUT}; left out {len(dropped)}", *dropped, sep="\n")

if __name__ == "__main__":
    if len(sys.argv) > 1: [print(w, respell(w)) for w in sys.argv[1:]]
    else: main()
