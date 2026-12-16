"""Hebrew words the Portuguese translations spell with "ch" (halachá, berachá, Shulchan), for the Brazilian AI voices.

eSpeak's pt-br rules read "ch" as in "chegar" (sh), so the app turns these words' ch into r / rr, which Brazilian
Portuguese says from the throat ([x], like ח). Portuguese words with ch (chegar, chamado, fechar) must stay as they
are, so the list is made from the translations' own text: a word with ch that a Portuguese dictionary does not know is
taken as Hebrew, then the KEEP / DROP lists below correct it.
Writes www/say-words-pt.js. Run again after new text arrives:  pip install pyspellchecker; python3 tools/make_say_words_pt.py
"""
import glob, json, re, collections, os
from spellchecker import SpellChecker

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# Hebrew words and names that happen to be Portuguese words too (chupá, from chupar), or that the dictionary knows
KEEP = "chupá chupot bach pinchas rachel chagai chen chaguigá achav".split()
# not Hebrew: Portuguese the dictionary lacks, European names (Auerbach, Hirsch), Yiddish words said with sh, English
DROP = """auerbach schick rabinovitch hirsch kalischer soloveitchik guttmacher sultanovitch tikochinsky lubavitch butchach
schneerson dichovsky ídiche rachaduras teacher ketchup auschwitz michael""".split()

def words():
    txt = ""
    for f in glob.glob(os.path.join(ROOT, "www/xl/pt/*.js")):
        txt += open(f, encoding="utf-8").read()
    txt = re.sub(r"<[^>]+>", " ", txt)
    return collections.Counter(w.lower() for w in re.findall(r"[^\W\d_]*[Cc][Hh][^\W\d_]*", txt))

def main():
    pt = SpellChecker(language="pt")
    out = {w for w in words() if w not in pt} | set(KEEP)
    out -= set(DROP)
    js = ("/* Hebrew words the Portuguese translations spell with \"ch\": made by tools/make_say_words_pt.py, do not edit */\n"
          "window.PEARLS_SAY_PT = " + json.dumps({w: 1 for w in sorted(out)}, ensure_ascii=False, separators=(",", ":")) + ";\n")
    open(os.path.join(ROOT, "www/say-words-pt.js"), "w", encoding="utf-8").write(js)
    print(len(out), "words")

if __name__ == "__main__":
    main()
