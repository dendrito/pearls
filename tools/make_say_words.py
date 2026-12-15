"""Hebrew words the books spell with "ch" (Shulchan, berachah, Chodesh), for the AI voice.

Every voice reads "ch" as in "church", so www/pearls-say.js turns these words' ch into kh before they are spoken.
English words with ch (church, each, teacher) must stay as they are, so the list is made from the books' own text:
a word with ch that is rare in English (wordfreq) is taken as Hebrew, then the KEEP / DROP lists below correct it.
Writes www/say-words.js. Run again after new text arrives:  pip install wordfreq; python3 tools/make_say_words.py
"""
import glob, json, re, collections, os
from wordfreq import zipf_frequency

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# Hebrew words and names English also uses (so wordfreq rates them common): spoken with kh all the same
KEEP = """pesach mordechai challah chol chanukah baruch chaim chai bach chet menachem simcha chana micha malachi koach luach
lach chok chag chatan chesed melech nachman echad derech chumash pinchas tanach chiya chafetz chazal chazan rach mincha
chassidim chasidim chabad shechem chamar achar petach korach nachum chuppah yochanan yochai cholent halacha halachic
chemed lechaim chavel yechiel chagai simchah shachar mashiach chaver""".split()
# rare words that are not Hebrew: English, German, Greek, Polish, or a code word
DROP = """fetchpriority rabinovitch schick antiochus nebuchadnezzar reattach reattached reattaching detaching detaches blanched
matriarchs childlessness schnitzel soloveitchik soloveichik tikochinsky schneerson lubavitcher chapped kerchief synchronizes
chaperones earache vetch quiches choicest searcher drachma scheinberg torchlight chmielnicki schachter cherubim antechamber
bachelorhood bacharach exilarch crosshatch satchels hypochondriac painstch buchwald bleicher sennacherib chaldeans chaldean
wretchedness treacherously breisch cherubs entrenching lecherous enriches guttmacher chevrotains shortchanging shortchange
chatters chattered beseechingly beseeches chewables hirschprung blowtorch schenirer kitchenware itchiness cheapens
pentateuch auerbach orbach entrenchment teichtal daichovsky rogatchover sochatchov buchach kreplach jachnun malawach
nmerchants hachi antiochuss auerbachs bacchides berditchev butchach butchko chalaza chalkstones channelling chasten
chastises cheapen cheapened cheekful chicory choicer chosenness christianitys christianize churchs dichovsky enchanter exilarchs
interchanged lychee matchmakers monarchic monarchical nebuchadnezzars overcharging parachuting parchments porchs psychometric
rabinovitchs sennacheribs soloveitchiks stitchings symmachus tchorsh torchin tukachinsky unchaste watchfulness watchtowers
wichner woodchopper zolochiv zucchinis chayims""".split()
APOS = str.maketrans({"’": "", "'": ""})

def words():
    txt = ""
    for f in glob.glob(os.path.join(ROOT, "www/en/*.js")) + glob.glob(os.path.join(ROOT, "www/books/*.js")):
        txt += open(f, encoding="utf-8").read()
    txt = re.sub(r"<[^>]+>", " ", txt)
    return collections.Counter(w.translate(APOS).lower() for w in re.findall(r"(?<![A-Za-z])[A-Za-z’']*[Cc][Hh][A-Za-z’']*", txt))

def main():
    out = set(KEEP)
    for w in words():
        w = re.sub(r"s$", "", w) if w.endswith("s") and w[:-1] in out else w
        if w in DROP or len(w) < 3 or "sch" in w: continue
        if zipf_frequency(w, "en") < 2.5 and not re.search(r"(tch|ches|ched|cher|chers|chy)$", w): out.add(w)
    out -= set(DROP)
    js = ("/* Hebrew words the books spell with \"ch\" (Shulchan, berachah, Chodesh), lower case, apostrophes removed.\n"
          "   Made by tools/make_say_words.py from the books' own text; www/pearls-say.js says their ch as kh. */\n"
          f"window.PEARLS_SAY_CH = {json.dumps(sorted(out), ensure_ascii=False)};\n")
    open(os.path.join(ROOT, "www/say-words.js"), "w", encoding="utf-8").write(js)
    print(len(out), "words")

if __name__ == "__main__":
    main()
